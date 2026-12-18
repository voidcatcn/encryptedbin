# EncryptedBin HTTP API

EncryptedBin exposes a versioned JSON API under `/api/v1` with the same zero-knowledge model as the web app: clients encrypt content locally, and the Worker only receives ciphertext and envelope metadata.

The web UI uses Cloudflare Turnstile for `POST /api/pastes`. Programmatic creation through `POST /api/v1/pastes` supports either a single-use SHA-256 proof-of-work (PoW) challenge or a Cloudflare Turnstile token when Turnstile is enabled in the admin console.

## Base URL

Use the deployed origin, for example `https://your-domain.example`. Local development defaults to `http://127.0.0.1:8787`.

The API is intended for server-side, CLI, and same-origin clients. Cross-origin browser requests are not allowed.

## Access policy

- Challenge issuance and creation follow the existing `guestPasteEnabled` setting. When guest creation is disabled, sign in with `POST /api/auth/login` and send the resulting `eb_session` cookie.
- Reading a paste with its ID is public.
- Deleting a paste requires its `X-Delete-Token`, an owner session, or an administrator session.
- `GET /api/v1/config` returns the public limits and policies, including `maxPasteBytes`, `pasteTtlHours`, and supported crypto defaults.

## Proof of work

### Request a challenge

```http
POST /api/v1/pow/challenge
```

No request body is required. When guest creation is disabled, authenticate first or the endpoint returns `403 guest_paste_disabled`. Example response (`201 Created`):

```json
{
  "challengeId": "5GfQh7qA7bYQ0dKw8uXvY2mP",
  "challenge": "hR2xUf9b8N1vK7mQ3cX6tL0pW4sZ8aJ5",
  "algorithm": "sha256",
  "difficultyBits": 18,
  "expiresAt": 1760000300000
}
```

To solve the challenge:

1. Choose a decimal `nonce` string with 1 to 20 digits, such as `"0"`, `"1"`, and so on.
2. Compute `SHA-256` over the UTF-8 bytes of `challenge + ":" + nonce`.
3. The proof is valid when the first `difficultyBits` bits of the 32-byte digest are all zero, most-significant-bit first.

Each challenge is valid for five minutes and is deleted atomically after a valid proof is accepted. A challenge is single-use; replaying it returns `403 pow_challenge_invalid`. Submitting an incorrect nonce returns `403 pow_failed` and does not consume the challenge.

Challenge issuance and paste creation are rate-limited to 60 attempts per hour per client IP (or account subject).

## Create a paste

```http
POST /api/v1/pastes
Content-Type: application/json
```

```json
{
  "ciphertext": "base64url(AES-256-GCM ciphertext + 16-byte auth tag)",
  "contentIv": "base64url(12-byte IV)",
  "hasPassword": true,
  "passwordEnvelope": {
    "wrappedKey": "base64url(32-byte DEK + 16-byte auth tag)",
    "wrapIv": "base64url(12-byte IV)",
    "salt": "base64url(16-byte salt)",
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

To use Turnstile instead of PoW, omit `pow` and provide a token from the embedded widget or an official Turnstile widget configured with action `create_paste`:

```json
{
  "ciphertext": "base64url(AES-256-GCM ciphertext + 16-byte auth tag)",
  "contentIv": "base64url(12-byte IV)",
  "hasPassword": false,
  "passwordEnvelope": null,
  "turnstileToken": "<turnstile-token>"
}
```

Provide at least one verification method. When Turnstile is enabled and configured, a supplied `turnstileToken` is verified first with Cloudflare `siteverify`. When Turnstile is disabled, a token-only request returns `403 turnstile_disabled`; use PoW instead. Sending neither returns `400 verification_required`.

- For a passwordless paste, send `"hasPassword": false` and `"passwordEnvelope": null`. The server must have passwordless pastes enabled.
- Supported password algorithms are `argon2id`, `scrypt`, and `aes256`, with the same parameter limits as the web UI.
- The Worker validates envelope sizes and KDF parameters but never decrypts content.
- The response is `201 Created`:

```json
{
  "id": "YbV9TSP2speNhS-8xJtOWA",
  "deleteToken": "one-time-delete-secret",
  "expiresAt": 1760604800000
}
```

`expiresAt` is `0` when the paste never expires.

## Read a paste

```http
GET /api/v1/pastes/{id}
```

Returns `200 OK` with the encrypted paste record (`ciphertext`, `contentIv`, `hasPassword`, `passwordEnvelope`, `createdAt`, and `expiresAt`). Responses are `404 paste_not_found` or `410 paste_expired` when appropriate.

## Delete a paste

```http
DELETE /api/v1/pastes/{id}
X-Delete-Token: <deleteToken>
```

Returns `200 OK` with `{ "ok": true }`. Without the delete token, an owner session, or an administrator session, the response is `403 delete_forbidden`.

## Errors

Errors use a stable JSON shape:

```json
{
  "error": "pow_failed",
  "code": "pow_failed"
}
```

Verification codes:

- `400 verification_required`: neither `pow` nor `turnstileToken` was supplied.
- `400 invalid_pow_solution`: missing or malformed `pow` object, challenge ID, or nonce.
- `403 pow_failed`: the digest does not satisfy the challenge difficulty.
- `403 pow_challenge_invalid`: the challenge is unknown, expired, or already used.
- `403 turnstile_failed`: Cloudflare rejected the Turnstile token.
- `403 turnstile_disabled`: a Turnstile token was sent while Turnstile is disabled; use PoW instead.
- `503 turnstile_not_configured`: Turnstile is enabled but Site Key / Secret Key have not been saved in the console.
- `503 turnstile_unavailable`: Cloudflare verification is temporarily unreachable or timed out.
- `429 rate_limited`: too many requests; the response includes `Retry-After`.

## Embeddable Turnstile component

`/embed/turnstile.js` is a dependency-free classic script that registers the `<encryptedbin-turnstile>` custom element. It loads Cloudflare Turnstile explicitly and works in a regular form or as a token source for `/api/v1/pastes`.

```html
<script src="https://your-domain.example/embed/turnstile.js" defer></script>

<form method="post">
  <encryptedbin-turnstile
    site-key="<Turnstile Site Key>"
    theme="auto"
    unavailable-text="Verification is unavailable."
  ></encryptedbin-turnstile>
  <button type="submit">Continue</button>
</form>
```

- Pass `site-key` to keep an embed fully static without calling `/api/config`. Omit it to resolve the public Site Key from `/api/config` on the script origin (or from `config-url`). Cross-origin config requests are allowed with CORS.
- Attributes: `config-url`, `action` (default `create_paste`), `theme` (`auto`, `light`, `dark`), `language` (Turnstile language or `auto`), `size` (`normal`, `compact`, `flexible`), `name` (hidden input name, default `cf-turnstile-response`), and `unavailable-text`.
- Properties and methods: `element.token` returns the current token; `element.reset()` clears it and resets the widget.
- Events: `encryptedbin:verified` (`detail.token`), `encryptedbin:expired`, and `encryptedbin:error` (`detail.code`).
- The token is also written to a hidden input in light DOM so standard form submissions include it.
- Add each embedding page hostname to the Turnstile widget's allowed hostnames in the Cloudflare dashboard.
- A typical host-page CSP is:

```text
script-src 'self' https://challenges.cloudflare.com https://your-domain.example;
frame-src https://challenges.cloudflare.com;
connect-src 'self' https://challenges.cloudflare.com https://your-domain.example;
```

On a same-origin page, `'self'` covers the EncryptedBin origin. Forward the verified token from your backend as `turnstileToken` when calling `POST /api/v1/pastes`.

## Example client

A dependency-free Node.js example is included at `examples/api-client.mjs`. It encrypts locally, solves the PoW challenge, creates a paste, and prints share links. It never sends plaintext or a clipboard password to the Worker.

macOS / Linux:

```bash
ENCRYPTEDBIN_URL='http://127.0.0.1:8787' \
ENCRYPTEDBIN_CONTENT='a secret for the recipient' \
node examples/api-client.mjs
```

Windows PowerShell:

```powershell
$env:ENCRYPTEDBIN_URL = 'http://127.0.0.1:8787'
$env:ENCRYPTEDBIN_CONTENT = 'a secret for the recipient'
node examples/api-client.mjs
```

Optional environment variables:

- `ENCRYPTEDBIN_PASSWORD`: protect the paste with a clipboard password (the example uses PBKDF2-SHA-256 with 600,000 iterations and AES-256-GCM).
- `ENCRYPTEDBIN_COOKIE`: send an existing `eb_session` cookie when guest creation is disabled.
