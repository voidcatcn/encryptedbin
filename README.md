# EncryptedBin

一个零知识加密剪贴板。正文在浏览器里使用 **AES-256-GCM** 加密，Cloudflare Worker 只保存密文、加密参数和账号数据，无法解密剪贴板内容。

前端：Vue 3 + TypeScript + shadcn/vue（preset `a1kzyc4`），Fraunces / Manrope / JetBrains Mono  
后端：Cloudflare Workers Static Assets + D1

## 功能

- 完全静态优先：页面、字体与资源由 Cloudflare 静态资源直接返回，只有 `/api/*` 请求触发 Worker。
- 信封加密：随机 256-bit DEK 加密正文；密码只用于包装 DEK。
- 三种密码派生方案：
  - Argon2id：OWASP 推荐 `19 MiB / t=2 / p=1`
  - scrypt：OWASP 推荐 `N=2^17 / r=8 / p=1`
  - AES-256-GCM + PBKDF2-SHA-256：OWASP 推荐 `600,000` 次迭代
- 支持密码剪贴板：URL 不含密码时，打开后必须输入剪贴板密码；直接分享支持 DEK fragment 和查询参数密码两种入口。
- DEK 直接分享：随机密钥位于 URL fragment（`#k=...`），不会发送给服务器，也不会在链接中显示密码。
- 密码直接分享：密码位于查询参数，持有链接即可打开；客户端解密后立即从地址栏移除密码。
- 开放注册、游客创建、DEK 直接分享均可由管理员开关，新部署默认关闭注册与游客创建。
- TTL 可设置为 `0`，表示永不过期。
- 多语言：简体中文、繁體中文、English、日本語、한국어、Español、Français。自动检测浏览器语言，可在导航栏切换并持久化选择；API 错误使用稳定错误码按当前语言显示。
- 管理员控制台：访问策略、默认加密参数、过期时间、容量上限、只读账号目录。
- 首次部署自动创建管理员：
  - 用户名：`admin`
  - 初始密码：`rPHLX*71`
  - 首次登录强制更改密码，更改前管理员 API 保持锁定。
- 账号密码使用 Argon2id 单向哈希；账号 ID 与用户名不可变。

## 链接格式

无密码链接（URL 不含密码，打开后输入密码）：

```text
https://example.com/?id=<paste-id>
```

- 适用于设置了剪贴板密码的内容。
- 页面会要求输入密码，并在浏览器内派生 KEK、解包 DEK。
- Worker API 从不接收剪贴板密码。

直接分享 · DEK（打开即解密，不显示密码）：

```text
https://example.com/?id=<paste-id>#k=<random-dek>
```

- 随机 DEK 位于 fragment，不会随 HTTP 请求发送给服务器。
- 链接持有者无需输入密码即可解密，请视为访问凭证。

直接分享 · 密码（打开即解密，密码可见）：

```text
https://example.com/?id=<paste-id>&password=<paste-password>
```

- 密码位于查询参数，持有链接的人可以直接看到。
- 客户端解密后会立即从地址栏移除密码。
- 初始静态导航可能让 CDN/访问日志看到查询参数，请避免通过不安全渠道分享。

## 本地开发

要求 Node.js `^20.19.0 || >=22.12.0`。

```bash
npm install
npm run dev:full
```

- 前端：`http://127.0.0.1:5173`
- Worker：`http://127.0.0.1:8787`
- Vite 会把 `/api` 代理到本地 Worker。
- 本地 D1 状态位于 `.wrangler/state`。

也可以分别运行：

```bash
npm run dev:api
npm run dev
```

## 部署到 Cloudflare

1. 登录 Wrangler：

```bash
npx wrangler login
```

2. 创建 D1 数据库：

```bash
npx wrangler d1 create encryptedbin-db
```

3. 将命令输出的 `database_id` 填入 `wrangler.jsonc`，替换占位值：

```json
"database_id": "你的 D1 database id"
```

4. 可选但推荐：在首次部署前覆盖默认管理员密码：

```bash
npx wrangler secret put BOOTSTRAP_ADMIN_PASSWORD
```

未设置时使用默认密码 `rPHLX*71`，首次登录仍会强制修改。

5. 构建并部署：

```bash
npm run deploy
```

Worker 在首次 `/api/config` 请求时会自动建表、写入默认设置并创建初始管理员账号。也可以提前执行迁移：

```bash
npm run db:migrate:remote
```

6. 打开部署地址，使用初始管理员账号登录并立即修改密码。

> 初始密码只在首次初始化时使用。密码修改后不会保留默认凭据。账号身份不可变，丢失管理员密码需要在 D1 中进行受控恢复。

## 验证

```bash
npm test
npm run check
npm run build:worker
```

- `npm test`：Argon2id、scrypt、PBKDF2 三种信封加密的往返与错误密码测试。
- `npm run check`：Vue/TypeScript 构建检查 + Worker 类型检查 + 生产构建。
- `npm run build:worker`：Wrangler 打包 dry-run。

## 安全模型

- 明文、剪贴板密码、DEK 不进入 Worker 请求体。
- 数据库只保存 AES-GCM 密文、IV、KDF 参数、包装后的 DEK 和不可逆账号哈希。
- 密码错误由 AES-GCM 认证失败暴露，解密失败不会泄露明文。
- 会话使用 HttpOnly、SameSite=Strict Cookie；数据库只保存会话令牌的 SHA-256 哈希。
- 过期剪贴板采用访问时惰性删除，避免额外 Cron 调用消耗额度；TTL 为 `0` 时永久保留。
- 剪贴板密码不是账号密码；账号 Password Hash 与剪贴板解密密钥完全分离。

## 目录

```text
shared/               前后端共享的类型、OWASP 参数与校验
src/                  Vue 前端
  lib/crypto.ts       浏览器端信封加密
  lib/api.ts          Worker API 客户端
  components/         页面与 shadcn/vue UI
worker/                Cloudflare Worker
  api.ts              API 路由
  db.ts               D1、Argon2id 账号哈希、会话
  schema.ts           自动建表与初始化
  migrations/         D1 migration
public/_headers       静态安全响应头
wrangler.jsonc        Workers Static Assets + D1 绑定
```

## License

MPL-2.0
