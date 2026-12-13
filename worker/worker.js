// 圣诞树留言箱 API — Cloudflare Worker + KV
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type,X-Key',
};
const BAD = ['傻逼','sb ','操你','fuck','习近平','法轮','台独','约炮','赌博','博彩','加微信','vx:','色情'];
const ORN = ['ball','star','bell','gift','candy','sock','heart','snow'];
const MAX_MSGS = 300;

const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
const rid = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join(''); };
async function sha(s) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const bad = (s) => { const l = s.toLowerCase(); return BAD.some(w => l.includes(w)) || /(https?:\/\/|www\.|\.com|\.cn)/i.test(s); };

async function limited(req, key, sec) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x';
  const u = `https://rl.local/${key}/${ip}`;
  const c = caches.default;
  if (await c.match(u)) return true;
  await c.put(u, new Response('1', { headers: { 'Cache-Control': `max-age=${sec}` } }));
  return false;
}

async function rebuild(env, id) {
  const out = []; let cursor;
  do {
    const r = await env.KV.list({ prefix: `m:${id}:`, cursor });
    for (const k of r.keys) if (k.metadata) out.push({ id: k.name.split(':')[2], ...k.metadata });
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  out.sort((a, b) => a.ts - b.ts);
  await env.KV.put(`c:${id}`, JSON.stringify(out));
  return out;
}
async function messages(env, id) {
  const c = await env.KV.get(`c:${id}`, 'json');
  return c || rebuild(env, id);
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const p = new URL(req.url).pathname.replace(/\/+$/, '').split('/').filter(Boolean);
    try {
      if (p[0] !== 'api') return json({ ok: true, name: 'xmas-tree' });

      // 创建树
      if (p[1] === 'tree' && p.length === 2 && req.method === 'POST') {
        if (await limited(req, 'new', 30)) return json({ error: '操作太快了，稍等半分钟再试' }, 429);
        const b = await req.json().catch(() => ({}));
        const name = clean(b.name, 12);
        if (!name) return json({ error: '给你的树起个名字吧' }, 400);
        if (bad(name)) return json({ error: '名字里有不合适的内容' }, 400);
        const id = rid(8), key = rid(16);
        await env.KV.put(`t:${id}`, JSON.stringify({ name, created: Date.now(), owner: await sha(key) }));
        return json({ id, key });
      }

      if (p[1] === 'tree' && p[2]) {
        const id = p[2].replace(/[^a-z0-9]/g, '').slice(0, 12);
        const tree = await env.KV.get(`t:${id}`, 'json');
        if (!tree) return json({ error: '这棵树不存在' }, 404);

        if (p.length === 3 && req.method === 'GET') {
          const isOwner = req.headers.get('X-Key') ? (await sha(req.headers.get('X-Key'))) === tree.owner : false;
          return json({ name: tree.name, created: tree.created, owner: isOwner, messages: await messages(env, id) });
        }

        if (p[3] === 'msg' && p.length === 4 && req.method === 'POST') {
          if (await limited(req, 'msg', 15)) return json({ error: '留言太快啦，15 秒后再挂一个吧' }, 429);
          const b = await req.json().catch(() => ({}));
          const nick = clean(b.nick, 10) || '匿名小鹿';
          const text = clean(b.text, 120);
          const orn = ORN.includes(b.orn) ? b.orn : 'ball';
          if (!text) return json({ error: '写点祝福吧' }, 400);
          if (bad(nick) || bad(text)) return json({ error: '内容里有不合适的词或链接，换个说法吧' }, 400);
          const cur = await messages(env, id);
          if (cur.length >= MAX_MSGS) return json({ error: '这棵树已经挂满啦' }, 400);
          const mid = Date.now().toString(36) + rid(4);
          const meta = { nick, text, orn, ts: Date.now() };
          await env.KV.put(`m:${id}:${mid}`, '1', { metadata: meta });
          cur.push({ id: mid, ...meta });
          await env.KV.put(`c:${id}`, JSON.stringify(cur));
          return json({ ok: true, id: mid });
        }

        if (p[3] === 'msg' && p[4] && req.method === 'DELETE') {
          const k = req.headers.get('X-Key') || '';
          if (!k || (await sha(k)) !== tree.owner) return json({ error: '只有树主可以删除' }, 403);
          await env.KV.delete(`m:${id}:${p[4].replace(/[^a-z0-9]/g, '')}`);
          const cur = (await messages(env, id)).filter(m => m.id !== p[4]);
          await env.KV.put(`c:${id}`, JSON.stringify(cur));
          return json({ ok: true });
        }
      }
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: '服务器开小差了，再试一次' }, 500);
    }
  },
};
