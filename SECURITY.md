# Security

## 安全模型

EncryptedBin 使用浏览器端信封加密：

- 随机 256-bit DEK 加密正文
- AES-256-GCM 提供机密性与完整性
- Argon2id、scrypt 或 PBKDF2-SHA-256 派生密码 KEK
- 服务端仅保存密文、IV、盐、包装后的 DEK 和不可逆账号哈希
- 无密码链接不把密码放入 URL，打开后由用户输入
- 直接分享链接持有即访问

## 已实施防护

- 登录、注册、修改密码和创建剪贴板均有服务端限流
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

可在 Cloudflare 边缘额外配置 WAF、Turnstile 或 Rate Limiting 规则，以抵御分布式攻击。

## 已知边界与残余风险

- 密码直接分享把密码放入查询参数，可能进入浏览器历史或 CDN 访问日志
- DEK 直接分享不显示密码，但任何持有链接的人都能解密
- 若未覆盖初始管理员密码，首次改密前使用公开默认凭据
- 开放注册或游客创建后，分布式来源仍可能通过多个 IP 绕过应用层限流
- 项目不提供 MFA、密码找回或邮箱验证
- Worker 只负责密文与账号鉴权，不提供密钥恢复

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
