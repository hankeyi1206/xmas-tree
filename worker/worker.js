// 圣诞树留言墙 API v2 — Cloudflare Worker + Durable Object (SQLite)
// 隐私：密码在浏览器端先做 PBKDF2(15万次)，服务端再加盐 SHA-256 存储；
// 会话令牌只存哈希；不记录 IP；私密/匿名信息不会下发给无权查看的人。
import { DurableObject } from 'cloudflare:workers';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Admin-Key',
  'Access-Control-Max-Age': '86400',
};
const BAD = ['傻逼','操你','草泥马','fuck','习近平','共产党','法轮','台独','六四','约炮','赌博','博彩','加微信','加v','色情','裸聊','代孕','枪支','毒品'];
const ORN = ['ball','star','bell','gift','candy','sock','heart','snow','deer','santa'];
const STICKERS = ['🎅','🤶','🦌','⛄','🎄','🎁','🔔','🌟','❄️','🍪','🥛','🧸','🐻‍❄️','🐧','🍰','🥂','💌','💝','🫶','🥰','😘','🤗','😆','🥹','😭','🤡','🙏','👻','🐱','🐶'];
const REACTS = ['❤️','🥰','🥹','😂','🤗','🙏','🎁','🫶'];
const SESSION_DAYS = 30;
// 3D 树定制配置（与前端 js/tree3d.js 的 SCHEMA 同步）：n=数值[min,max] i=整数 b=布尔 c=#rrggbb e=枚举 s=枚举子集(非空)
const DECO = {
  shape: { style: ['e', ['classic', 'slim', 'round', 'spiral', 'lowpoly']], height: ['n', .6, 1.6], width: ['n', .5, 1.6], tiers: ['i', 3, 9], sharp: ['n', 0, 1], density: ['n', .2, 1], trunkW: ['n', .5, 2], trunkH: ['n', .5, 2], snow: ['n', 0, 1] },
  color: { needle: ['c'], needle2: ['c'], grad: ['b'], trunk: ['c'], snow: ['c'] },
  light: { on: ['b'], mode: ['e', ['warm', 'multi', 'mono', 'grad']], c1: ['c'], c2: ['c'], bright: ['n', 0, 2], blink: ['e', ['steady', 'breath', 'twinkle', 'chase', 'random']], density: ['n', .2, 1] },
  orn: { palette: ['e', ['classic', 'ice', 'pink', 'gold', 'neon', 'rainbow', 'custom']], c1: ['c'], c2: ['c'], density: ['n', 0, 1], size: ['n', .5, 1.6], mat: ['e', ['gloss', 'matte', 'metal', 'glass']], types: ['s', ['ball', 'star', 'candy', 'snowflake', 'bell', 'gift']] },
  top: { type: ['e', ['star', 'snowflake', 'halo', 'bow', 'moon', 'none']], color: ['c'], glow: ['n', 0, 2] },
  scene: { bg: ['e', ['night', 'aurora', 'forest', 'fireplace', 'solid']], bgColor: ['c'], snow: ['n', 0, 1], gifts: ['i', 0, 12], giftPalette: ['e', ['classic', 'ice', 'pink', 'gold', 'neon', 'rainbow']], yaw: ['i', -180, 180], pitch: ['i', -10, 40], zoom: ['n', .7, 1.4], spin: ['n', 0, 2] },
};
// 严格校验：必须是完整对象、不能有多余字段、每个值类型和范围都对；返回规整后的对象或错误字符串
function checkDeco(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return '配置格式不对';
  if (JSON.stringify(d).length > 2000) return '配置太长了';
  const keys = Object.keys(d).filter(k => k !== 'v');
  if (d.v !== 1) return '配置版本不对';
  if (keys.length !== Object.keys(DECO).length || keys.some(k => !DECO[k])) return '配置字段不对';
  const out = { v: 1 };
  for (const g in DECO) {
    const o = d[g]; if (!o || typeof o !== 'object' || Array.isArray(o)) return '配置缺少 ' + g;
    const ks = Object.keys(o); if (ks.length !== Object.keys(DECO[g]).length || ks.some(k => !DECO[g][k])) return '配置字段不对：' + g;
    out[g] = {};
    for (const k in DECO[g]) {
      const v = o[k], [t, a, b] = DECO[g][k], bad = '配置取值不对：' + g + '.' + k;
      if (t === 'n') { if (typeof v !== 'number' || !Number.isFinite(v) || v < a || v > b) return bad; out[g][k] = Math.round(v * 1000) / 1000; }
      else if (t === 'i') { if (!Number.isInteger(v) || v < a || v > b) return bad; out[g][k] = v; }
      else if (t === 'b') { if (typeof v !== 'boolean') return bad; out[g][k] = v; }
      else if (t === 'c') { if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) return bad; out[g][k] = v.toLowerCase(); }
      else if (t === 'e') { if (!a.includes(v)) return bad; out[g][k] = v; }
      else if (t === 's') { if (!Array.isArray(v) || !v.length || v.length > a.length || v.some(x => !a.includes(x)) || new Set(v).size !== v.length) return bad; out[g][k] = v.slice(); }
    }
  }
  return out;
}
const MAX_MSGS = 500;

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const rand = (n, abc = 'abcdefghijkmnpqrstuvwxyz23456789') => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => abc[b % abc.length]).join(''); };
async function sha(s) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const cleanMulti = (s, n) => String(s ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const bad = (s) => { const l = s.toLowerCase().replace(/\s/g, ''); return BAD.some(w => l.includes(w)) || /(https?:|www\.|\.(com|cn|net|top|xyz)\b|\d{7,})/i.test(l); };
const xmasUnlock = () => { const n = new Date(); let y = n.getUTCFullYear(); let t = Date.UTC(y, 11, 24, 12); if (Date.now() > t + 8 * 86400e3) t = Date.UTC(y + 1, 11, 24, 12); return t; };

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api')) return json({ ok: true, name: 'xmas-tree v2' });
    const stub = env.DB.get(env.DB.idFromName('main'));
    return stub.fetch(req);
  },
};

export class TreeDB extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.env = env;
    this.rl = new Map();
    this.sql.exec(`CREATE TABLE IF NOT EXISTS users(uid TEXT PRIMARY KEY, uname TEXT UNIQUE, nick TEXT, salt TEXT, hash TEXT, tree TEXT, created INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sessions(th TEXT PRIMARY KEY, uid TEXT, exp INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS trees(code TEXT PRIMARY KEY, owner TEXT, name TEXT, unlock_at INTEGER, wall_private INTEGER, created INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS msgs(id TEXT PRIMARY KEY, tree TEXT, author TEXT, anon INTEGER, vis INTEGER, nick TEXT, text TEXT, tags TEXT, sticker TEXT, orn TEXT, ts INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY, uname TEXT, kind TEXT, text TEXT, contact TEXT, msg TEXT, ts INTEGER, done INTEGER DEFAULT 0, reply TEXT)`);
    try { this.sql.exec(`ALTER TABLE msgs ADD COLUMN react TEXT`); } catch (e) { /* 已存在 */ }
    try { this.sql.exec(`ALTER TABLE trees ADD COLUMN deco TEXT`); } catch (e) { /* 已存在 */ }
    this.sql.exec(`CREATE INDEX IF NOT EXISTS msgs_tree ON msgs(tree)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS msgs_author ON msgs(author)`);
  }
  one(q, ...a) { const r = this.sql.exec(q, ...a).toArray(); return r[0] || null; }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  limit(key, ms, max = 1) {
    const now = Date.now(); const arr = (this.rl.get(key) || []).filter(t => now - t < ms);
    if (arr.length >= max) return true; arr.push(now); this.rl.set(key, arr);
    if (this.rl.size > 5000) this.rl.clear();
    return false;
  }
  async me(req) {
    const a = req.headers.get('Authorization') || ''; const tok = a.startsWith('Bearer ') ? a.slice(7) : '';
    if (!tok || tok.length > 80) return null;
    const s = this.one(`SELECT uid, exp FROM sessions WHERE th=?`, await sha(tok));
    if (!s || s.exp < Date.now()) return null;
    return this.one(`SELECT * FROM users WHERE uid=?`, s.uid);
  }
  async newSession(uid) {
    const tok = rand(40);
    this.sql.exec(`DELETE FROM sessions WHERE exp<?`, Date.now());
    this.sql.exec(`INSERT INTO sessions VALUES(?,?,?)`, await sha(tok), uid, Date.now() + SESSION_DAYS * 86400e3);
    return tok;
  }
  meOut(u) {
    const t = this.one(`SELECT * FROM trees WHERE code=?`, u.tree);
    return { uname: u.uname, nick: u.nick, tree: u.tree, treeName: t?.name, unlockAt: t?.unlock_at || 0, wallPrivate: !!t?.wall_private };
  }
  view(m, t, viewer) {
    const mine = !!viewer && m.author === viewer;
    const owner = !!viewer && t.owner === viewer;
    const unlocked = !t.unlock_at || Date.now() >= t.unlock_at;
    const canRead = mine || (unlocked && (owner || (m.vis === 0 && !t.wall_private)));
    const o = { id: m.id, orn: m.orn, ts: m.ts, mine, priv: m.vis === 1, locked: !canRead };
    if (canRead && m.react) o.react = m.react;
    if (canRead) Object.assign(o, { text: m.text, tags: JSON.parse(m.tags || '[]'), sticker: m.sticker, nick: m.anon ? '匿名的朋友' : m.nick, anon: !!m.anon });
    return o;
  }

  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname.replace(/\/+$/, '').split('/').filter(Boolean).slice(1); // 去掉 api
    const M = req.method;
    const body = M === 'GET' || M === 'DELETE' ? {} : await req.json().catch(() => ({}));
    const ip = req.headers.get('CF-Connecting-IP') || 'x'; // 只在内存里做频率限制，不落库
    try {
      // ---- 维护模式（带自动过期，防止忘记关闭）----
      const mt = this.one(`SELECT v FROM meta WHERE k='maint'`);
      let maint = mt ? JSON.parse(mt.v) : null;
      if (maint && maint.until < Date.now()) { this.sql.exec(`DELETE FROM meta WHERE k='maint'`); maint = null; }
      if (p[0] === 'status') return json({ ok: true, maintenance: !!maint, msg: maint?.msg || '', until: maint?.until || 0 });
      if (maint && M !== 'GET' && p[0] !== 'admin') return json({ error: maint.msg || '网站正在维护中，请稍后再试', maintenance: true }, 503);
      // ---- 账号 ----
      if (p[0] === 'register' && M === 'POST') {
        if (this.limit('reg:' + ip, 600e3, 5)) return json({ error: '注册太频繁，请稍后再试' }, 429);
        const uname = clean(body.uname, 16).toLowerCase();
        const nick = clean(body.nick, 10);
        if (!/^[a-z0-9_]{3,16}$/.test(uname)) return json({ error: '账号需 3-16 位字母、数字或下划线' }, 400);
        if (!nick) return json({ error: '起一个昵称吧' }, 400);
        if (bad(nick) || bad(uname)) return json({ error: '昵称或账号里有不合适的内容' }, 400);
        if (!/^[0-9a-f]{64}$/.test(body.pw || '')) return json({ error: '密码格式错误' }, 400);
        if (this.one(`SELECT uid FROM users WHERE uname=?`, uname)) return json({ error: '这个账号已经被注册了' }, 409);
        const uid = rand(12), salt = rand(16);
        let code; do { code = rand(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'); } while (this.one(`SELECT code FROM trees WHERE code=?`, code));
        this.sql.exec(`INSERT INTO users VALUES(?,?,?,?,?,?,?)`, uid, uname, nick, salt, await sha(salt + body.pw), code, Date.now());
        this.sql.exec(`INSERT INTO trees(code,owner,name,unlock_at,wall_private,created) VALUES(?,?,?,?,?,?)`, code, uid, nick + '的圣诞树', body.unlockNow ? 0 : xmasUnlock(), 0, Date.now());
        const u = this.one(`SELECT * FROM users WHERE uid=?`, uid);
        return json({ token: await this.newSession(uid), me: this.meOut(u) });
      }
      if (p[0] === 'login' && M === 'POST') {
        const uname = clean(body.uname, 16).toLowerCase();
        if (this.limit('login:' + ip, 300e3, 10) || this.limit('login:' + uname, 300e3, 8)) return json({ error: '尝试次数太多，请 5 分钟后再试' }, 429);
        const u = this.one(`SELECT * FROM users WHERE uname=?`, uname);
        if (!u || !/^[0-9a-f]{64}$/.test(body.pw || '') || (await sha(u.salt + body.pw)) !== u.hash) return json({ error: '账号或密码不对' }, 401);
        if (!this.one(`SELECT code FROM trees WHERE code=?`, u.tree)) this.sql.exec(`INSERT INTO trees(code,owner,name,unlock_at,wall_private,created) VALUES(?,?,?,?,?,?)`, u.tree, u.uid, u.nick + '的圣诞树', xmasUnlock(), 0, Date.now()); // 自愈：有账号没树
        return json({ token: await this.newSession(u.uid), me: this.meOut(u) });
      }
      const u = await this.me(req);
      if (p[0] === 'logout' && M === 'POST') {
        const a = (req.headers.get('Authorization') || '').slice(7);
        if (a) this.sql.exec(`DELETE FROM sessions WHERE th=?`, await sha(a));
        return json({ ok: true });
      }
      if (p[0] === 'me') {
        if (!u) return json({ error: '请先登录' }, 401);
        if (p[1] === 'deco' && M === 'POST') { // 树主保存 3D 定制配置；deco:null = 恢复默认
          if (this.limit('deco:' + u.uid, 5e3, 3)) return json({ error: '保存得太快啦，稍等几秒' }, 429);
          if (body.deco === null) { this.sql.exec(`UPDATE trees SET deco=NULL WHERE code=?`, u.tree); return json({ ok: true, deco: null }); }
          const d = checkDeco(body.deco); if (typeof d === 'string') return json({ error: d }, 400);
          this.sql.exec(`UPDATE trees SET deco=? WHERE code=?`, JSON.stringify(d), u.tree);
          return json({ ok: true, deco: d });
        }
        if (M === 'GET') return json({ me: this.meOut(u) });
        if (M === 'PATCH') {
          if (body.nick !== undefined) {
            const nick = clean(body.nick, 10); if (!nick || bad(nick)) return json({ error: '昵称不合适' }, 400);
            this.sql.exec(`UPDATE users SET nick=? WHERE uid=?`, nick, u.uid);
          }
          const t = this.one(`SELECT * FROM trees WHERE code=?`, u.tree);
          if (body.treeName !== undefined) {
            const n = clean(body.treeName, 14); if (!n || bad(n)) return json({ error: '树名不合适' }, 400);
            this.sql.exec(`UPDATE trees SET name=? WHERE code=?`, n, t.code);
          }
          if (body.unlock === 'now') this.sql.exec(`UPDATE trees SET unlock_at=0 WHERE code=?`, t.code);
          if (body.unlock === 'xmas') this.sql.exec(`UPDATE trees SET unlock_at=? WHERE code=?`, xmasUnlock(), t.code);
          if (body.wallPrivate !== undefined) this.sql.exec(`UPDATE trees SET wall_private=? WHERE code=?`, body.wallPrivate ? 1 : 0, t.code);
          return json({ me: this.meOut(this.one(`SELECT * FROM users WHERE uid=?`, u.uid)) });
        }
        if (p[1] === 'delete' && M === 'POST') {
          if ((await sha(u.salt + (body.pw || ''))) !== u.hash) return json({ error: '密码不对' }, 401);
          this.sql.exec(`DELETE FROM msgs WHERE tree=? OR author=?`, u.tree, u.uid);
          this.sql.exec(`DELETE FROM trees WHERE code=?`, u.tree);
          this.sql.exec(`DELETE FROM sessions WHERE uid=?`, u.uid);
          this.sql.exec(`DELETE FROM users WHERE uid=?`, u.uid);
          return json({ ok: true });
        }
      }
      if (p[0] === 'sent' && M === 'GET') {
        if (!u) return json({ error: '请先登录' }, 401);
        const rows = this.all(`SELECT m.*, t.name AS tname, t.code AS tcode FROM msgs m JOIN trees t ON t.code=m.tree WHERE m.author=? ORDER BY m.ts DESC LIMIT 200`, u.uid);
        return json({ sent: rows.map(m => ({ id: m.id, tree: m.tcode, treeName: m.tname, text: m.text, tags: JSON.parse(m.tags || '[]'), sticker: m.sticker, orn: m.orn, anon: !!m.anon, priv: m.vis === 1, ts: m.ts, react: m.react || '' })) });
      }

      // ---- 树 ----
      if (p[0] === 'tree' && p[1]) {
        const code = p[1].toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
        const t = this.one(`SELECT * FROM trees WHERE code=?`, code);
        if (!t) return json({ error: '没有找到这个树号' }, 404);
        if (p.length === 2 && M === 'GET') {
          if (this.limit('view:' + ip, 60e3, 60)) return json({ error: '刷新太快了' }, 429);
          const owner = this.one(`SELECT nick FROM users WHERE uid=?`, t.owner);
          const rows = this.all(`SELECT * FROM msgs WHERE tree=? ORDER BY ts`, code);
          return json({ code, name: t.name, ownerNick: owner?.nick || '', isOwner: !!u && u.uid === t.owner, unlockAt: t.unlock_at || 0, now: Date.now(), wallPrivate: !!t.wall_private, deco: t.deco ? JSON.parse(t.deco) : null, messages: rows.map(m => this.view(m, t, u?.uid)) });
        }
        if (p[2] === 'msg' && M === 'POST') {
          if (!u) return json({ error: '登录后才能挂祝福哦' }, 401);
          if (this.limit('msg:' + u.uid, 10e3, 1) || this.limit('msgd:' + u.uid, 86400e3, 80)) return json({ error: '挂得太快啦，稍等几秒' }, 429);
          const text = cleanMulti(body.text, 200);
          if (!text) return json({ error: '写点祝福吧' }, 400);
          const tags = (Array.isArray(body.tags) ? body.tags : []).map(x => clean(x, 8).replace(/^#/, '')).filter(Boolean).slice(0, 4);
          if (bad(text) || tags.some(bad)) return json({ error: '内容里有不合适的词、链接或号码，换个说法吧' }, 400);
          const n = this.one(`SELECT COUNT(*) AS c FROM msgs WHERE tree=?`, code).c;
          if (n >= MAX_MSGS) return json({ error: '这棵树已经挂满啦' }, 400);
          const id = Date.now().toString(36) + rand(5);
          const sticker = STICKERS.includes(body.sticker) ? body.sticker : '';
          const orn = ORN.includes(body.orn) ? body.orn : 'ball';
          this.sql.exec(`INSERT INTO msgs(id,tree,author,anon,vis,nick,text,tags,sticker,orn,ts) VALUES(?,?,?,?,?,?,?,?,?,?,?)`, id, code, u.uid, body.anon ? 1 : 0, body.priv ? 1 : 0, u.nick, text, JSON.stringify(tags), sticker, orn, Date.now());
          return json({ ok: true, msg: this.view(this.one(`SELECT * FROM msgs WHERE id=?`, id), t, u.uid) });
        }
      }
      if (p[0] === 'msg' && p[1] && p[2] === 'react' && M === 'POST') {
        if (!u) return json({ error: '请先登录' }, 401);
        if (this.limit('react:' + u.uid, 2e3, 3)) return json({ error: '点得太快啦' }, 429);
        const m = this.one(`SELECT m.id, t.owner FROM msgs m JOIN trees t ON t.code=m.tree WHERE m.id=?`, p[1]);
        if (!m) return json({ error: '留言不存在' }, 404);
        if (m.owner !== u.uid) return json({ error: '只有树主可以回礼' }, 403);
        const e = REACTS.includes(body.emoji) ? body.emoji : '';
        this.sql.exec(`UPDATE msgs SET react=? WHERE id=?`, e, p[1]);
        return json({ ok: true, react: e });
      }
      if (p[0] === 'msg' && p[1] && M === 'DELETE') {
        if (!u) return json({ error: '请先登录' }, 401);
        const m = this.one(`SELECT m.author, t.owner FROM msgs m JOIN trees t ON t.code=m.tree WHERE m.id=?`, p[1]);
        if (!m) return json({ error: '留言不存在' }, 404);
        if (m.author !== u.uid && m.owner !== u.uid) return json({ error: '只有树主或作者可以删除' }, 403);
        this.sql.exec(`DELETE FROM msgs WHERE id=?`, p[1]);
        return json({ ok: true });
      }
      // ---- 反馈信箱 ----
      if (p[0] === 'feedback' && M === 'POST') {
        if (this.limit('fb:' + ip, 600e3, 5)) return json({ error: '反馈太频繁了，稍后再试' }, 429);
        const text = cleanMulti(body.text, 500); if (!text) return json({ error: '写点内容吧' }, 400);
        const kind = ['建议', 'Bug', '举报', '其他'].includes(body.kind) ? body.kind : '其他';
        const msg = clean(body.msg, 24).replace(/[^a-z0-9]/g, '');
        this.sql.exec(`INSERT INTO feedback(id,uname,kind,text,contact,msg,ts) VALUES(?,?,?,?,?,?,?)`, Date.now().toString(36) + rand(4), u?.uname || '', kind, text, clean(body.contact, 40), msg, Date.now());
        return json({ ok: true });
      }
      if (p[0] === 'admin') {
        const key = req.headers.get('X-Admin-Key') || '';
        if (!this.env.ADMIN_KEY || key !== this.env.ADMIN_KEY) return json({ error: 'forbidden' }, 403);
        if (p[1] === 'maintenance' && M === 'POST') {
          if (body.on) { const v = { msg: clean(body.msg, 60) || '网站正在维护中，几分钟后恢复，可以正常浏览', until: Date.now() + Math.min(Number(body.minutes) || 20, 180) * 60e3 }; this.sql.exec(`INSERT OR REPLACE INTO meta(k,v) VALUES('maint',?)`, JSON.stringify(v)); return json({ ok: true, ...v }); }
          this.sql.exec(`DELETE FROM meta WHERE k='maint'`); return json({ ok: true, off: true });
        }
        if (p[1] === 'orphans' && M === 'GET') return json({ orphans: this.all(`SELECT u.uname, u.created FROM users u LEFT JOIN trees t ON t.code=u.tree WHERE t.code IS NULL`) });
        if (p[1] === 'stats') return json({ users: this.one(`SELECT COUNT(*) c FROM users`).c, trees: this.one(`SELECT COUNT(*) c FROM trees`).c, msgs: this.one(`SELECT COUNT(*) c FROM msgs`).c, msgs24h: this.one(`SELECT COUNT(*) c FROM msgs WHERE ts>?`, Date.now() - 86400e3).c, feedbackOpen: this.one(`SELECT COUNT(*) c FROM feedback WHERE done=0`).c, dbBytes: this.ctx.storage.sql.databaseSize });
        if (p[1] === 'feedback' && M === 'GET') {
          const all = url.searchParams.get('all') === '1';
          const rows = this.all(`SELECT * FROM feedback ${all ? '' : 'WHERE done=0'} ORDER BY ts DESC LIMIT 200`);
          rows.forEach(r => { if (r.msg) { const m = this.one(`SELECT m.text,m.tree,m.ts,a.uname author FROM msgs m LEFT JOIN users a ON a.uid=m.author WHERE m.id=?`, r.msg); r.reported = m || 'deleted'; } });
          return json({ feedback: rows });
        }
        if (p[1] === 'feedback' && p[2] && M === 'POST') { this.sql.exec(`UPDATE feedback SET done=1, reply=? WHERE id=?`, clean(body.note, 300), p[2]); return json({ ok: true }); }
        if (p[1] === 'msg' && p[2] && M === 'DELETE') { this.sql.exec(`DELETE FROM msgs WHERE id=?`, p[2]); return json({ ok: true }); }
        if (p[1] === 'scan' && M === 'GET') {
          const since = Number(url.searchParams.get('since') || Date.now() - 86400e3);
          const rows = this.all(`SELECT m.id,m.tree,m.text,m.tags,m.ts,a.uname author FROM msgs m LEFT JOIN users a ON a.uid=m.author WHERE m.ts>? ORDER BY m.ts LIMIT 500`, since);
          return json({ flagged: rows.filter(r => bad(r.text) || bad(r.tags || '')), count: rows.length });
        }
        if (p[1] === 'user' && p[2] && M === 'DELETE') {
          const v = this.one(`SELECT * FROM users WHERE uname=?`, p[2]); if (!v) return json({ error: 'no user' }, 404);
          this.sql.exec(`DELETE FROM msgs WHERE tree=? OR author=?`, v.tree, v.uid); this.sql.exec(`DELETE FROM trees WHERE code=?`, v.tree);
          this.sql.exec(`DELETE FROM sessions WHERE uid=?`, v.uid); this.sql.exec(`DELETE FROM users WHERE uid=?`, v.uid); return json({ ok: true });
        }
      }
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: '服务器开小差了，再试一次' }, 500);
    }
  }
}
