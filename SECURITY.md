# Security

## 安全模型

EncryptedBin 使用浏览器端信封加密：

- 随机 256-bit DEK 加密正文
- AES-256-GCM 提供机密性与完整性
- Argon2id、scrypt 或 PBKDF2-SHA-256 派生密码 KEK
- 服务端仅保存密文、IV、盐、包装后的 DEK 和不可逆账号哈希
- 无密码链接不把密码放入 URL，打开后由用户输入
- 直接分享链接持有即访问
- 创建剪贴板默认要求 Cloudflare Turnstile 人机验证；凭据由管理员在控制台填写，验证由 Worker 服务端完成
- 版本化 HTTP API `/api/v1` 的创建操作使用单次 SHA-256 工作量证明，或在 Turnstile 启用且已配置时提交 Turnstile token；仍只接收客户端本地加密后的信封

## 已实施防护

- 登录、注册、修改密码和创建剪贴板均有服务端限流
- 创建剪贴板默认要求 Cloudflare Turnstile；Worker 调用 `siteverify`，校验 token 长度、`success` 与可选的 `create_paste` action，并设置 8 秒超时
- Turnstile 采用失败关闭：开启但未在控制台填写 Site Key 或 Secret Key、token 缺失或无效、验证服务不可用时均拒绝创建
- Turnstile Site Key 与 Secret Key 保存在 D1 中；Secret Key 仅用于 Worker 服务端 `siteverify`，管理 API 永不回显
- Turnstile 脚本仅在创建页按需加载；CSP 仅放行 `https://challenges.cloudflare.com` 所需的脚本、连接与 iframe 来源
- 静态嵌入式组件 `/embed/turnstile.js` 通过 DOM API 与 `textContent` 渲染；显式 `site-key` 时无需 Worker 调用
- 跨域 `/api/config` 仅公开 Site Key、功能开关和限制，并允许无凭据 CORS 读取；`/embed/*` 设置跨域资源策略与静态缓存
- `/api/v1/pastes` 要求单次 SHA-256 PoW：前 18 位为 0、5 分钟过期、通过后原子删除；获取挑战与创建均有限流
- `pow_challenges` 仅保存随机挑战、难度和过期时间；PoW 校验在 D1 中原子消费挑战，重复提交与错误 nonce 均无法创建剪贴板
- `/api/v1/pastes` 也接受 Turnstile token；Turnstile 启用且配置时由 Worker 调用 `siteverify`，不信任客户端 token
- API 路径校验 Turnstile 时不发送请求方 IP 作为 `remoteip`，允许前端获取 token 后由后端转发验证
- `/api/v1` 与网页端共用加密信封校验，Worker 不接收明文、剪贴板密码或 DEK
- 登录密码在进入昂贵 KDF 前限制最大长度
- 状态变更请求校验 `Origin` 和 `Sec-Fetch-Site`
- JSON API 强制校验 `Content-Type`
- 会话使用 HttpOnly、SameSite=Strict Cookie，数据库仅保存令牌哈希
- 删除令牌和 Argon2id 哈希使用固定时间比较
- 安全响应头：CSP、HSTS、X-Frame-Options、CORP、nosniff
- 管理员初始密码支持通过 `BOOTSTRAP_ADMIN_PASSWORD` 覆盖
- 管理员首次登录强制修改密码
- D1 查询全部使用 prepared statements
- 生产依赖审计：`shadcn-vue` 作为构建期工具放在 `devDependencies`，`npm audit --omit=dev --audit-level=high` 当前为 0 漏洞

## 部署建议

首次部署前，强烈建议覆盖默认管理员密码：

```bash
npx wrangler secret put BOOTSTRAP_ADMIN_PASSWORD
```

该变量只在空数据库首次初始化时读取。未设置时仍使用项目要求的默认密码 `rPHLX*71`，并在首次登录后强制修改。

要启用 Cloudflare Turnstile，在 Dashboard 的 Turnstile 中创建站点并添加生产域名。然后登录部署好的站点，进入 **控制台 → 访问策略**，在 Turnstile 凭据区域填写 **Site Key** 与 **Secret Key** 并保存。

Turnstile 凭据保存在 D1 中，不需要配置 Worker 环境变量，也不会通过 API 返回 Secret Key。人机验证默认开启；未填写凭据时创建剪贴板会被阻止。如暂时不启用，可由管理员在控制台关闭。

除内置 Turnstile 外，可在 Cloudflare 边缘额外配置 WAF 与 Rate Limiting 规则，以抵御分布式攻击。

## 已知边界与残余风险

- 密码直接分享把密码放入查询参数，可能进入浏览器历史或 CDN 访问日志
- DEK 直接分享不显示密码，但任何持有链接的人都能解密
- 若未覆盖初始管理员密码，首次改密前使用公开默认凭据
- 开放注册或游客创建后，分布式来源仍可能通过多个 IP 绕过应用层限流
- 启用 Turnstile 时，访客浏览器会连接 Cloudflare 验证服务并可能上传网络与浏览器环境信号；这不会改变剪贴板的零知识存储模型
- 关闭 Turnstile 后，创建接口仅剩应用层限流，无法完全阻止分布式自动化请求
- Turnstile Secret Key 存储在 D1 中供 Worker 读取；若数据库数据泄露，应在 Cloudflare Turnstile 控制台轮换密钥，再在管理员控制台更新
- PoW 不是身份认证，拥有大量算力的攻击者仍可批量求解；它用于提高 API 自动化滥用成本，并与限流配合
- 嵌入式组件使用显式 `site-key` 时不会读取控制台 Turnstile 开关；Turnstile 关闭后提交 token 会被 API 以 `403 turnstile_disabled` 拒绝
- 在其他域名嵌入组件时，必须把宿主页面域名加入 Cloudflare Turnstile 站点允许的域名列表
- 项目不提供 MFA、密码找回或邮箱验证
- Worker 只负责密文与账号鉴权，不提供密钥恢复

## 2026-12-18 本地安全回归

已在本地授权环境验证：

- 跨站携带 `Sec-Fetch-Site: cross-site` 请求 `/api/config` 返回 `200`，仅公开站点配置，并包含 `Access-Control-Allow-Origin: *` 与单一 `Cross-Origin-Resource-Policy: cross-origin`
- 主站 `/` 仍返回单一 `Cross-Origin-Resource-Policy: same-origin`，不受嵌入组件规则影响
- `/embed/turnstile.js` 返回单一 `CORP: cross-origin`、`ACAO: *` 与静态缓存头
- 跨源页面加载 `/embed/turnstile.js` 后，`<encryptedbin-turnstile>` 自动读取配置并完成 Turnstile 验证；显式 `site-key` 模式不请求 `/api/config`
- 组件 `element.token` 与隐藏输入 `cf-turnstile-response` 同步，普通表单可包含该字段；组件 token 提交到 `POST /api/v1/pastes` 返回 `201`
- API 未提供 `pow` 或 `turnstileToken` 返回 `400 verification_required`
- Turnstile 启用且已配置时，API 提交测试 token 通过真实 `siteverify` 创建剪贴板；失败密钥返回 `403 turnstile_failed`，未配置返回 `503 turnstile_not_configured`
- Turnstile 关闭时仅提交 token 返回 `403 turnstile_disabled`；PoW 在 Turnstile 开启或关闭时都可创建剪贴板
- 网页端 `POST /api/pastes` 继续使用 Turnstile 并创建成功
- 5 个测试文件、14 项自动化测试通过；生产构建、Worker dry-run 与静态脚本语法检查通过

## 2026-12-16 本地安全回归

已在本地授权环境验证：

- `POST /api/v1/pow/challenge` 返回 18 位难度的单次 SHA-256 挑战，有效期约 5 分钟
- 缺少或格式错误的 `pow` 返回 `400 invalid_pow_solution`
- 错误 nonce 返回 `403 pow_failed`，且不会消耗挑战；同一挑战随后用正确 nonce 可以创建剪贴板
- 正确 PoW 创建返回 `201`；重复使用同一挑战返回 `403 pow_challenge_invalid`
- 未知挑战返回 `403 pow_challenge_invalid`；缺少 `Content-Type: application/json` 返回 `415`
- `GET /api/v1/pastes/:id` 可读取密文；缺少删除令牌返回 `403 delete_forbidden`，正确 `X-Delete-Token` 返回 `200` 且随后读取返回 `404`
- 网页端 `POST /api/pastes` 在 Turnstile 启用且未配置时仍返回 `503 turnstile_not_configured`，不会因请求携带 PoW 字段而绕过
- 关闭游客创建后，匿名获取挑战与 API 创建均返回 `403 guest_paste_disabled`；携带管理员会话可获取挑战并完成 PoW 创建
- 示例客户端完成本地 AES-256-GCM 信封加密、PoW 求解和 API 创建；无密码剪贴板通过 DEK fragment、有密码剪贴板通过密码入口均可在网页端正确解密，关闭游客创建时可通过 `ENCRYPTEDBIN_COOKIE` 完成鉴权创建
- schema 4 数据库自动升级到 schema 5 并创建 `pow_challenges` 表；`0004_pow_challenges.sql` 可重复应用

## 2026-12-15 本地安全回归

已在本地授权环境验证：

- 全新数据库默认 `turnstileEnabled=true`，开放注册与游客创建仍默认关闭
- 开启 Turnstile 但未在控制台填写 Site Key 与 Secret Key 时，提交任意 token 均返回 `503 turnstile_not_configured`，不会写入剪贴板
- 管理员控制台可保存、替换或清空 Turnstile 凭据；设置响应与公开配置不包含 Secret Key，Site Key 通过公开配置提供给创建页
- 相同 Site Key 下留空 Secret 会保留原 Secret；更改 Site Key 且不提供新 Secret 时旧 Secret 被清除，避免错配
- 官方测试密钥下，缺失或超过 2048 字符的 token 返回 `403 turnstile_failed`；真实 `siteverify` 成功路径可创建剪贴板，始终失败的 Secret 被拒绝为 `403 turnstile_failed`
- 未配置凭据时创建页显示提示并禁用提交，且不加载 `challenges.cloudflare.com` 脚本；配置后在 CSP 下正常渲染 Turnstile，桌面与 390px 窄屏无横向溢出，浏览器端创建返回 `201`
- Worker 懒升级后执行 D1 migrations 不再触发重复列错误；旧 schema 3 数据库可自动补齐 `settings.turnstile_enabled`、`settings.turnstile_site_key` 与 `settings.turnstile_secret_key`

## 2026-12-11 本地安全回归

已在本地授权环境验证：

- 跨站 Origin 登录请求返回 `403`
- 非 JSON Content-Type 返回 `415`
- 4096 字符密码在进入 KDF 前返回 `400`
- 同一来源连续错误登录第 11 次开始返回 `429` 与 `Retry-After`
- 错误删除令牌返回 `403`，正确令牌返回 `200`
- API 与静态页面均包含 HSTS、CSP、X-Frame-Options、CORP 等响应头
- 旧版 schema `1` 可自动升级到 schema `2` 并创建限流表
- `BOOTSTRAP_ADMIN_PASSWORD` 覆盖后，默认密码登录失败，覆盖密码登录成功

## 正式版准备检查

- `npm audit --omit=dev --audit-level=high` 返回 0 个生产依赖漏洞
- `shadcn-vue` 已从 `dependencies` 移至 `devDependencies`，其 CLI 及传递依赖不进入生产依赖审计
- GitHub Actions CI 执行生产依赖审计、测试、类型检查/构建、独立脚本语法检查与 Worker dry-run
- schema v5 自动升级、migrations、Turnstile、PoW、嵌入式组件与多语言回归均已通过

## 安全报告

请勿在生产站点测试未授权攻击。报告问题时请提供：

- 受影响版本或提交
- 复现步骤
- 影响说明
- 建议修复方式

安全问题应通过私密渠道联系仓库维护者。
