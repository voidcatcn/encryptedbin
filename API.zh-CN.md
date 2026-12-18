# EncryptedBin HTTP API

EncryptedBin 在 `/api/v1` 下提供版本化 JSON API。它与网页端保持相同的零知识模型：客户端在本地加密，Worker 只接收密文和信封参数。

网页端创建剪贴板仍然使用 Cloudflare Turnstile；通过 `POST /api/v1/pastes` 的编程创建支持单次 SHA-256 工作量证明（PoW），也支持在控制台启用 Turnstile 后提交 Cloudflare Turnstile token。

## 基础地址

使用部署后的站点地址，例如 `https://your-domain.example`。本地开发默认是 `http://127.0.0.1:8787`。

API 面向服务端、CLI 和同源客户端，不允许跨域浏览器请求。

## 访问策略

- 获取挑战和创建接口都遵守现有的 `guestPasteEnabled` 设置。关闭游客创建时，先通过 `POST /api/auth/login` 登录，并在请求中携带返回的 `eb_session` Cookie。
- 持有剪贴板 ID 即可公开读取密文记录。
- 删除剪贴板需要 `X-Delete-Token`、所属账号会话或管理员会话。
- `GET /api/v1/config` 返回公开限制与策略，包括 `maxPasteBytes`、`pasteTtlHours` 和默认加密参数。

## 工作量证明

### 获取挑战

```http
POST /api/v1/pow/challenge
```

不需要请求体。关闭游客创建且未登录时返回 `403 guest_paste_disabled`。成功响应为 `201 Created`：

```json
{
  "challengeId": "5GfQh7qA7bYQ0dKw8uXvY2mP",
  "challenge": "hR2xUf9b8N1vK7mQ3cX6tL0pW4sZ8aJ5",
  "algorithm": "sha256",
  "difficultyBits": 18,
  "expiresAt": 1760000300000
}
```

求解方式：

1. 选择 1–20 位十进制字符串 `nonce`，例如 `"0"`、`"1"`。
2. 对 UTF-8 编码的 `challenge + ":" + nonce` 计算 `SHA-256`。
3. 当 32 字节摘要的前 `difficultyBits` 位（从最高位开始）全部为 0 时，证明有效。

挑战有效期为五分钟；通过验证后会被原子删除，不能复用。重复提交返回 `403 pow_challenge_invalid`；提交错误 nonce 返回 `403 pow_failed`，且不会消耗挑战。

获取挑战与创建剪贴板均按客户端 IP（或账号主体）限制为每小时 60 次。

## 创建剪贴板

```http
POST /api/v1/pastes
Content-Type: application/json
```

```json
{
  "ciphertext": "base64url(AES-256-GCM 密文 + 16 字节认证标签)",
  "contentIv": "base64url(12 字节 IV)",
  "hasPassword": true,
  "passwordEnvelope": {
    "wrappedKey": "base64url(32 字节 DEK + 16 字节认证标签)",
    "wrapIv": "base64url(12 字节 IV)",
    "salt": "base64url(16 字节盐)",
    "algorithm": "aes256",
    "kdfParams": {
      "iterations": 600000
    }
  },
  "pow": {
    "challengeId": "5GfQh7qA7bYQ0dKw8uXvY2mP",
    "nonce": "1842"
  }
}
```

改用 Turnstile 时省略 `pow`，提交来自嵌入组件或配置了 `action: create_paste` 的 Turnstile 组件的 token：

```json
{
  "ciphertext": "base64url(AES-256-GCM 密文 + 16 字节认证标签)",
  "contentIv": "base64url(12 字节 IV)",
  "hasPassword": false,
  "passwordEnvelope": null,
  "turnstileToken": "<turnstile-token>"
}
```

至少提供一种验证方式。Turnstile 已启用且已配置时，提交的 `turnstileToken` 会先通过 Cloudflare `siteverify` 校验；Turnstile 已关闭时，仅提交 token 返回 `403 turnstile_disabled`，请改用 PoW；两者都未提供返回 `400 verification_required`。

- 无密码剪贴板请发送 `"hasPassword": false` 和 `"passwordEnvelope": null`，服务端必须开启无密码剪贴板。
- 支持 `argon2id`、`scrypt`、`aes256` 三种密码派生方案，参数范围与网页端一致。
- Worker 只校验信封长度和 KDF 参数，不会解密内容。
- 成功响应为 `201 Created`：

```json
{
  "id": "YbV9TSP2speNhS-8xJtOWA",
  "deleteToken": "一次性删除密钥",
  "expiresAt": 1760604800000
}
```

`expiresAt` 为 `0` 表示永不过期。

## 读取剪贴板

```http
GET /api/v1/pastes/{id}
```

返回 `200 OK` 和加密记录（`ciphertext`、`contentIv`、`hasPassword`、`passwordEnvelope`、`createdAt`、`expiresAt`）。不存在时返回 `404 paste_not_found`，过期时返回 `410 paste_expired`。

## 删除剪贴板

```http
DELETE /api/v1/pastes/{id}
X-Delete-Token: <deleteToken>
```

返回 `200 OK` 和 `{ "ok": true }`。缺少删除令牌、所属账号会话或管理员会话时返回 `403 delete_forbidden`。

## 错误格式

错误统一使用稳定 JSON：

```json
{
  "error": "pow_failed",
  "code": "pow_failed"
}
```

验证相关错误码：

- `400 verification_required`：没有提供 `pow` 或 `turnstileToken`。
- `400 invalid_pow_solution`：缺少或格式错误 `pow`、挑战 ID 或 nonce。
- `403 pow_failed`：摘要不满足难度要求。
- `403 pow_challenge_invalid`：挑战不存在、已过期或已经使用。
- `403 turnstile_failed`：Cloudflare 拒绝了 Turnstile token。
- `403 turnstile_disabled`：Turnstile 已关闭，却提交了 token；请改用 PoW。
- `503 turnstile_not_configured`：Turnstile 已启用，但尚未在控制台填写 Site Key / Secret Key。
- `503 turnstile_unavailable`：Cloudflare 验证服务暂时无法连接或超时。
- `429 rate_limited`：请求过于频繁，响应包含 `Retry-After`。

## 嵌入式 Turnstile 组件

`/embed/turnstile.js` 是零依赖经典脚本，用于注册 `<encryptedbin-turnstile>` 自定义元素。它会显式加载 Cloudflare Turnstile，可直接嵌入普通表单，也可作为 `/api/v1/pastes` 的 token 来源。

```html
<script src="https://your-domain.example/embed/turnstile.js" defer></script>

<form method="post">
  <encryptedbin-turnstile
    site-key="<Turnstile Site Key>"
    theme="auto"
    unavailable-text="验证暂时不可用。"
  ></encryptedbin-turnstile>
  <button type="submit">继续</button>
</form>
```

- 设置 `site-key` 后组件完全静态，不会请求 `/api/config`；省略时从脚本所在域名的 `/api/config`（或 `config-url`）自动读取公开 Site Key。跨域配置请求已通过 CORS 放行。
- 属性：`config-url`、`action`（默认 `create_paste`）、`theme`（`auto`、`light`、`dark`）、`language`（Turnstile 语言或 `auto`）、`size`（`normal`、`compact`、`flexible`）、`name`（隐藏输入名，默认 `cf-turnstile-response`）、`unavailable-text`。
- 属性与方法：`element.token` 返回当前 token，`element.reset()` 会清空 token 并重置组件。
- 事件：`encryptedbin:verified`（`detail.token`）、`encryptedbin:expired`、`encryptedbin:error`（`detail.code`）。
- token 同时写入 Light DOM 的隐藏输入，普通表单提交会一并携带。
- 需要把每个嵌入页面的域名添加到 Cloudflare Dashboard 中 Turnstile 站点允许的域名列表。
- 宿主页面常用 CSP：

```text
script-src 'self' https://challenges.cloudflare.com https://your-domain.example;
frame-src https://challenges.cloudflare.com;
connect-src 'self' https://challenges.cloudflare.com https://your-domain.example;
```

同源页面可直接用 `'self'`。验证完成后，由你的后端在调用 `POST /api/v1/pastes` 时把 token 作为 `turnstileToken` 提交。

## 示例客户端

仓库提供零依赖 Node.js 示例 `examples/api-client.mjs`：在本地加密、完成 PoW、创建剪贴板并输出分享链接，不会把明文或剪贴板密码发送给 Worker。

macOS / Linux：

```bash
ENCRYPTEDBIN_URL='http://127.0.0.1:8787' \
ENCRYPTEDBIN_CONTENT='给收件人的秘密' \
node examples/api-client.mjs
```

Windows PowerShell：

```powershell
$env:ENCRYPTEDBIN_URL = 'http://127.0.0.1:8787'
$env:ENCRYPTEDBIN_CONTENT = '给收件人的秘密'
node examples/api-client.mjs
```

可选环境变量：

- `ENCRYPTEDBIN_PASSWORD`：设置剪贴板密码；示例使用 PBKDF2-SHA-256 600,000 次迭代和 AES-256-GCM。
- `ENCRYPTEDBIN_COOKIE`：关闭游客创建时，传入已有的 `eb_session` Cookie。
