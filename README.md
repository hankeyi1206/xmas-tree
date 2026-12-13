# 🎄 圣诞树留言箱

种一棵属于自己的圣诞树，把链接发给好友，大家把祝福挂到树上，所有留言互相可见。

- 前端：GitHub Pages（`index.html`，单文件）
- 后端：Cloudflare Worker + KV（`worker/worker.js`），接口 `https://tree-api.mindmap.us.ci/api`
- 树主拥有专属链接（含密钥），可删除不合适的留言
- 内置敏感词与链接过滤、发言频率限制
