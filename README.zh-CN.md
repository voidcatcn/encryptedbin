# EncryptedBin

[English](README.md) | 简体中文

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
- 人机验证：创建剪贴板默认要求 Cloudflare Turnstile。开启但未在控制台填写凭据时为失败关闭，管理员可在控制台配置 Site Key 与 Secret Key 或关闭。
- 版本化 HTTP API（`/api/v1`）：客户端在本地加密后，可使用单次 SHA-256 工作量证明，或在 Turnstile 启用时提交 Turnstile token，创建、读取或删除剪贴板。详见 [API.zh-CN.md](API.zh-CN.md)。
- 嵌入式 Cloudflare Turnstile 组件：零依赖的 `<encryptedbin-turnstile>` 自定义元素，位于 `/embed/turnstile.js`，可用于普通表单或作为 API token 来源。详见 [API.zh-CN.md](API.zh-CN.md#嵌入式-turnstile-组件)。
- TTL 可设置为 `0`，表示永不过期。
- 多语言：简体中文、繁體中文、English、日本語、한국어、Español、Français。自动检测浏览器语言，可在导航栏切换并持久化选择；API 错误使用稳定错误码按当前语言显示。
- 管理员控制台：访问策略、Turnstile 开关与凭据、默认加密参数、过期时间、容量上限、只读账号目录。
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

## HTTP API

`/api/v1` 为脚本和服务端集成提供版本化接口，同时保持零知识模型：客户端在本地加密，只上送 AES-GCM 密文和信封参数。

- `GET /api/v1/config`
- `POST /api/v1/pow/challenge`
- `POST /api/v1/pastes`：提交 PoW 解，或在 Turnstile 启用时提交 Turnstile token
- `GET /api/v1/pastes/:id`
- `DELETE /api/v1/pastes/:id`：需要 `X-Delete-Token`、所属账号或管理员会话

网页端继续使用 Cloudflare Turnstile。需要嵌入其他页面时，可加载 `/embed/turnstile.js` 静态组件。请求格式、PoW 算法、嵌入组件 API、CSP 指引、错误码和可运行的 Node.js 示例见 [API.zh-CN.md](API.zh-CN.md)。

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

### 本地 Turnstile 测试

人机验证默认开启。在管理员控制台保存 Site Key 与 Secret Key 之前，创建剪贴板会被阻止。本地测试可登录管理员账号，进入 **控制台 → 访问策略**，填入 Cloudflare 官方测试密钥：

```text
Site Key: 1x00000000000000000000AA
Secret Key: 1x0000000000000000000000000000000AA
```

这组测试密钥始终通过，并可在 `localhost` 与 `127.0.0.1` 使用；不需要配置环境变量。

## 方式一：Cloudflare Dashboard / Workers Builds

适合希望由 Cloudflare 在每次推送后自动构建和部署的场景。

### 1. 创建 D1 数据库

在 Cloudflare Dashboard 进入：

```text
Storage & Databases
→ D1 SQL Database
→ Create database
```

创建：

```text
Database name: encryptedbin-db
```

复制该数据库的 **Database ID**。

### 2. 连接 Git 仓库

进入 Workers & Pages，创建 Worker 并连接 GitHub/GitLab 仓库。

Worker 名称必须是：

```text
encryptedbin
```

该名称需要与 `wrangler.jsonc` 中的 `name` 一致。

### 3. 配置 Workers Builds

在构建配置中填写：

```text
Production branch: main
Root directory: /
Build command: npm ci && npm run dashboard:prepare && npm run build
Deploy command: npx wrangler deploy
```

在 **Build variables and secrets** 中添加：

```text
D1_DATABASE_ID=<Dashboard 中复制的 Database ID>
```

可选：

```text
D1_DATABASE_NAME=encryptedbin-db
```

生产环境和 Preview 环境都建议配置这些变量。

`dashboard:prepare` 会在构建容器中把 `D1_DATABASE_ID` 写入临时 Wrangler 配置，部署时自动创建 D1 Binding，不需要手动提交真实 ID。

### 4. 创建 Turnstile 站点

在 Cloudflare Dashboard 进入 **Turnstile → Add widget**，添加 Worker 的生产环境域名，然后复制 **Site Key** 与 **Secret Key**。

### 5. 设置运行时管理员 Secret

首次部署完成后，在 Worker 的：

```text
Settings → Variables and Secrets
```

添加运行时 Secret：

```text
BOOTSTRAP_ADMIN_PASSWORD=<强密码>
```

建议在首次访问站点前完成，以避免使用默认初始密码。若不设置，仍使用默认密码 `rPHLX*71`，首次登录后强制修改。

### 6. 打开站点并配置 Turnstile

Worker 首次收到 `/api/config` 请求时会自动建表并创建管理员。使用管理员登录并完成首次改密后，进入 **控制台 → 访问策略**，在 Turnstile 凭据区域填写并保存 **Site Key** 与 **Secret Key**。

人机验证默认开启；在保存凭据或关闭开关前，创建剪贴板会被阻止。凭据保存在 D1 中，不通过 Worker 环境变量配置；Secret Key 保存后不会回显给浏览器。

> 如果数据库已经初始化过，之后修改 `BOOTSTRAP_ADMIN_PASSWORD` 不会重置管理员密码。

---

## 方式二：本地 CLI 一键部署

### 1. 安装依赖

```bash
npm install
```

### 2. 登录 Cloudflare（只需一次）

```bash
npx wrangler login
```

CI 环境可直接设置：

```bash
CLOUDFLARE_API_TOKEN=your_token
```

### 3. 部署

```bash
npm run deploy
```

脚本会自动完成：

1. 查找名为 `encryptedbin-db` 的 D1 数据库
2. 不存在时自动创建
3. 将真实的 `database_id` 写回 `wrangler.jsonc`
4. 构建前端与静态资源
5. 上传 Worker 和静态资源
6. 如果设置了 `BOOTSTRAP_ADMIN_PASSWORD`，自动写入 Worker Secret
7. 访问部署地址的 `/api/config`，触发首次数据库初始化

### 可选：覆盖初始管理员密码

macOS / Linux：

```bash
BOOTSTRAP_ADMIN_PASSWORD='Use-A-Strong-Password-2026!' npm run deploy
```

Windows PowerShell：

```powershell
$env:BOOTSTRAP_ADMIN_PASSWORD = 'Use-A-Strong-Password-2026!'
npm run deploy
```

未设置时使用默认密码 `rPHLX*71`，首次登录会强制修改。

### 部署后配置 Turnstile

Turnstile 凭据在管理员控制台管理，不需要设置 Worker 环境变量。部署后登录管理员账号，进入 **控制台 → 访问策略**，填写 Site Key 与 Secret Key 并保存；未配置前，人机验证保持默认开启并阻止创建。

### 部署前检查

```bash
npm run deploy:check
```

该命令只构建并执行 Wrangler dry-run，不会创建 D1 或上传。

### 高级用法

如果 `wrangler.jsonc` 已经有正确的 `database_id`，也可以直接运行：

```bash
npm run deploy:raw
```

D1 表结构和默认设置会在首次请求时自动创建，无需手动执行迁移。

## 验证

```bash
npm audit --omit=dev --audit-level=high --registry=https://registry.npmjs.org
npm test
npm run check
npm run deploy:check
```

- `npm audit --omit=dev --audit-level=high`：生产依赖安全审计（正式版准备时为 0 漏洞）。
- `npm test`：信封加密往返、错误密码、PoW 辅助函数、分享链接与多语言键一致性测试。
- `npm run check`：Vue/TypeScript 构建检查 + Worker 类型检查 + 生产构建。
- `npm run deploy:check`：完整构建并执行一键部署脚本的 Wrangler dry-run。

GitHub Actions 会在推送到 `main` 和 Pull Request 时执行生产依赖审计、测试、类型检查、独立脚本语法检查与 Worker dry-run。`shadcn-vue` 仅为构建期依赖，放在 `devDependencies`。

## 正式环境准备

在向真实用户开放前：

- [ ] 使用生产 D1 ID 部署，或在 Workers Builds 中配置 `D1_DATABASE_ID`。
- [ ] 在首次请求前设置 `BOOTSTRAP_ADMIN_PASSWORD`，登录后立即修改密码。
- [ ] 在 **控制台 → 访问策略** 复核开放注册、游客创建、无密码/DEK 分享、TTL、容量上限和 Turnstile。
- [ ] 创建 Turnstile 站点并添加生产域名，在控制台保存 **Site Key** 与 **Secret Key**；不要把 Turnstile 凭据写入环境变量。
- [ ] 配置带 HTTPS 的自定义域名；启用 Turnstile 时确认 `/api/config` 返回 `turnstileConfigured: true`。
- [ ] 保持 Workers Logs/Traces 开启，并按需叠加 Cloudflare WAF 与 Rate Limiting。
- [ ] 配置 D1 备份/导出，并阅读 [SECURITY.md](SECURITY.md) 中的残余风险与密钥轮换说明。
- [ ] 部署前运行上面的验证命令。

## 安全模型

- 明文、剪贴板密码、DEK 不进入 Worker 请求体。
- 数据库只保存 AES-GCM 密文、IV、KDF 参数、包装后的 DEK 和不可逆账号哈希。
- 密码错误由 AES-GCM 认证失败暴露，解密失败不会泄露明文。
- 会话使用 HttpOnly、SameSite=Strict Cookie；数据库只保存会话令牌的 SHA-256 哈希。
- 过期剪贴板采用访问时惰性删除，避免额外 Cron 调用消耗额度；TTL 为 `0` 时永久保留。
- 剪贴板密码不是账号密码；账号 Password Hash 与剪贴板解密密钥完全分离。
- 开启 Turnstile 时，创建剪贴板采用失败关闭：Worker 读取保存在 D1 中的凭据并调用 Cloudflare `siteverify`，拒绝缺失或无效 token，限制 token 最长 2048 字符，若响应包含 `action` 则必须为 `create_paste`；未填写凭据或验证服务不可用时返回 `503`。Secret Key 不会通过 API 返回浏览器，Turnstile 脚本只在创建页按需加载。
- `/api/v1` 创建接口要求单次 SHA-256 工作量证明（前 18 位为 0、五分钟过期），或在 Turnstile 启用且已配置时提交有效 Turnstile token；只接受已加密信封，Worker 不接收明文或剪贴板密码。

## 目录

```text
shared/               前后端共享的类型、OWASP 参数、PoW 辅助函数与校验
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
public/embed/turnstile.js  嵌入式 Turnstile Web Component
wrangler.jsonc        Workers Static Assets + D1 绑定
examples/api-client.mjs  Node.js 本地加密 + PoW API 示例
API.md / API.zh-CN.md HTTP API 文档
```

## License

MPL-2.0
