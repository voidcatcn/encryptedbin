# Security

## 安全模型

EncryptedBin 使用浏览器端信封加密：

- 随机 256-bit DEK 加密正文
- AES-256-GCM 提供机密性与完整性
- Argon2id、scrypt 或 PBKDF2-SHA-256 派生密码 KEK
- 服务端仅保存密文、IV、盐、包装后的 DEK 和不可逆账号哈希
- 无密码链接不把密码放入 URL，打开后由用户输入
- 直接分享链接持有即访问
- 创建剪贴板默认要求 Cloudflare Turnstile 人机验证；验证由 Worker 服务端完成

## 已实施防护

- 登录、注册、修改密码和创建剪贴板均有服务端限流
- 创建剪贴板默认要求 Cloudflare Turnstile；Worker 调用 `siteverify`，校验 token 长度、`success` 与可选的 `create_paste` action，并设置 8 秒超时
- Turnstile 采用失败关闭：开启但未配置运行时密钥、token 缺失或无效、验证服务不可用时均拒绝创建
- Turnstile 脚本仅在创建页按需加载；CSP 仅放行 `https://challenges.cloudflare.com` 所需的脚本、连接与 iframe 来源
- 登录密码在进入昂贵 KDF 前限制最大长度
- 状态变更请求校验 `Origin` 和 `Sec-Fetch-Site`
- JSON API 强制校验 `Content-Type`
- 会话使用 HttpOnly、SameSite=Strict Cookie，数据库仅保存令牌哈希
- 删除令牌和 Argon2id 哈希使用固定时间比较
- 安全响应头：CSP、HSTS、X-Frame-Options、CORP、nosniff
- 管理员初始密码支持通过 `BOOTSTRAP_ADMIN_PASSWORD` 覆盖
- 管理员首次登录强制修改密码
- D1 查询全部使用 prepared statements

## 部署建议

首次部署前，强烈建议覆盖默认管理员密码：

```bash
npx wrangler secret put BOOTSTRAP_ADMIN_PASSWORD
```

该变量只在空数据库首次初始化时读取。未设置时仍使用项目要求的默认密码 `rPHLX*71`，并在首次登录后强制修改。

要启用 Cloudflare Turnstile，在 Dashboard 的 Turnstile 中创建站点并添加生产域名，然后把以下两个值写入 Worker 的 **Settings → Variables and Secrets**：

```text
TURNSTILE_SITE_KEY=<Site Key>
TURNSTILE_SECRET_KEY=<Secret Key>
```

也可以在 CLI 中写入：

```bash
npx wrangler secret put TURNSTILE_SITE_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
```

这两个值是 Worker 运行时变量/Secret，不是 Workers Builds 的构建变量。人机验证默认开启；未配置密钥时创建剪贴板会被阻止。如暂时不启用，可由管理员在控制台的访问策略中关闭。

除内置 Turnstile 外，可在 Cloudflare 边缘额外配置 WAF 与 Rate Limiting 规则，以抵御分布式攻击。

## 已知边界与残余风险

- 密码直接分享把密码放入查询参数，可能进入浏览器历史或 CDN 访问日志
- DEK 直接分享不显示密码，但任何持有链接的人都能解密
- 若未覆盖初始管理员密码，首次改密前使用公开默认凭据
- 开放注册或游客创建后，分布式来源仍可能通过多个 IP 绕过应用层限流
- 启用 Turnstile 时，访客浏览器会连接 Cloudflare 验证服务并可能上传网络与浏览器环境信号；这不会改变剪贴板的零知识存储模型
- 关闭 Turnstile 后，创建接口仅剩应用层限流，无法完全阻止分布式自动化请求
- 项目不提供 MFA、密码找回或邮箱验证
- Worker 只负责密文与账号鉴权，不提供密钥恢复

## 2026-12-15 本地安全回归

已在本地授权环境验证：

- 全新数据库默认 `turnstileEnabled=true`，开放注册与游客创建仍默认关闭
- 开启 Turnstile 但未配置运行时密钥时，提交任意 token 均返回 `503 turnstile_not_configured`，不会写入剪贴板
- 管理员控制台可关闭 Turnstile；关闭后创建与读取剪贴板成功，重新开启后恢复失败关闭
- 官方测试密钥下，缺失或超过 2048 字符的 token 返回 `403 turnstile_failed`；真实 `siteverify` 成功路径可创建剪贴板，始终失败的 Secret 被拒绝为 `403 turnstile_failed`
- 未配置密钥时创建页显示提示并禁用提交，且不加载 `challenges.cloudflare.com` 脚本；配置后在 CSP 下正常渲染 Turnstile，桌面与 390px 窄屏无横向溢出，浏览器端创建返回 `201`
- Worker 懒升级后执行 D1 migrations 不再触发重复列错误；先执行 migrations 再启动 Worker 也能自动补齐 `settings.turnstile_enabled`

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

## 安全报告

请勿在生产站点测试未授权攻击。报告问题时请提供：

- 受影响版本或提交
- 复现步骤
- 影响说明
- 建议修复方式

安全问题应通过私密渠道联系仓库维护者。
