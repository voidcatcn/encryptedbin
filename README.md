# EncryptedBin

English | [简体中文](README.zh-CN.md)

A zero-knowledge encrypted clipboard. Content is encrypted in the browser with **AES-256-GCM**. The Cloudflare Worker stores only ciphertext, encryption metadata, and account data, so it cannot decrypt clipboard content.

Frontend: Vue 3 + TypeScript + shadcn/vue (preset `a1kzyc4`), Fraunces / Manrope / JetBrains Mono  
Backend: Cloudflare Workers Static Assets + D1

## Features

- Static-first delivery: pages, fonts, and assets are served directly by Cloudflare static assets. Only `/api/*` requests invoke the Worker.
- Envelope encryption: a random 256-bit DEK encrypts the content. Passwords only wrap that DEK.
- Three password derivation options:
  - Argon2id: OWASP recommendation `19 MiB / t=2 / p=1`
  - scrypt: OWASP recommendation `N=2^17 / r=8 / p=1`
  - AES-256-GCM + PBKDF2-SHA-256: OWASP recommendation `600,000` iterations
- Password-protected clips: a URL without a password asks the recipient for the clipboard password. Direct sharing supports both a DEK fragment and a query-parameter password.
- DEK direct share: the random key lives in the URL fragment (`#k=...`), is never sent to the server, and never appears as a password in the link.
- Password direct share: the password lives in the query string, so anyone holding the link can open it. The client removes the password from the address bar immediately after decryption.
- Public registration, guest creation, and DEK direct sharing can all be toggled by an administrator. New deployments start with registration and guest creation disabled.
- Human verification: creating a clipboard requires Cloudflare Turnstile by default. The check fails closed while enabled without credentials; an administrator can configure the Site Key and Secret Key in the console or turn it off.
- Versioned HTTP API (`/api/v1`): clients encrypt locally and create, read, or delete pastes using either a single-use SHA-256 proof-of-work challenge or a Turnstile token when enabled. See [API.md](API.md).
- Embeddable Cloudflare Turnstile component: a dependency-free `<encryptedbin-turnstile>` element served at `/embed/turnstile.js`, usable in forms or as an API token source. See [API.md](API.md#embeddable-turnstile-component).
- TTL accepts `0` for clips that never expire.
- Seven languages: 简体中文, 繁體中文, English, 日本語, 한국어, Español, and Français. Browser language is detected automatically, the selected language is persisted, and API errors are localized through stable error codes.
- Administrator console: access policy, Turnstile toggle and credentials, default crypto parameters, expiry, payload limits, and a read-only account directory.
- First deployment creates an administrator automatically:
  - Username: `admin`
  - Initial password: `rPHLX*71`
  - The first login must change the password. Administrator APIs stay locked until it is changed.
- Account passwords use one-way Argon2id hashes. Account IDs and usernames are immutable.

## Share Link Formats

Passwordless URL link (no password in the URL; prompts when opened):

```text
https://example.com/?id=<paste-id>
```

- Used for clips protected by a clipboard password.
- The page asks for the password, derives the KEK in the browser, and unwraps the DEK.
- The Worker API never receives the clipboard password.

Direct share · DEK (decrypts immediately; does not reveal the password):

```text
https://example.com/?id=<paste-id>#k=<random-dek>
```

- The random DEK stays in the fragment and is never sent to the server in an HTTP request.
- Anyone holding the link can decrypt without entering a password. Treat the link as an access credential.

Direct share · password (decrypts immediately; exposes the password):

```text
https://example.com/?id=<paste-id>&password=<paste-password>
```

- The password is in the query string and is visible to anyone holding the link.
- The client removes it from the address bar immediately after decryption.
- The initial static navigation can expose query parameters to CDN or access logs. Avoid sharing this link through untrusted channels.

## HTTP API

The versioned API under `/api/v1` is available for scripts and server-side integrations while keeping the zero-knowledge model: clients encrypt locally and send only AES-GCM ciphertext and envelope metadata.

- `GET /api/v1/config`
- `POST /api/v1/pow/challenge`
- `POST /api/v1/pastes` — requires a solved PoW challenge or a Turnstile token when enabled
- `GET /api/v1/pastes/:id`
- `DELETE /api/v1/pastes/:id` — requires `X-Delete-Token` or an owner/administrator session

The web UI continues to use Cloudflare Turnstile. Embeddable pages can load the static component from `/embed/turnstile.js`. See [API.md](API.md) for payload formats, the PoW algorithm, the embedded component API, CSP guidance, error codes, and a runnable Node.js example.

## Local Development

Requires Node.js `^20.19.0 || >=22.12.0`.

```bash
npm install
npm run dev:full
```

- Frontend: `http://127.0.0.1:5173`
- Worker: `http://127.0.0.1:8787`
- Vite proxies `/api` to the local Worker.
- Local D1 state is stored under `.wrangler/state`.

You can also run the services separately:

```bash
npm run dev:api
npm run dev
```

### Local Turnstile testing

Turnstile is enabled by default. Until a Site Key and Secret Key are saved in the admin console, clipboard creation is blocked. For local testing, sign in as `admin`, open **Console → Access policy**, and enter Cloudflare's official test keys:

```text
Site Key: 1x00000000000000000000AA
Secret Key: 1x0000000000000000000000000000000AA
```

These test keys always pass and work on `localhost` and `127.0.0.1`. No environment variables are required.

## Option 1: Cloudflare Dashboard / Workers Builds

Use this path when Cloudflare should build and deploy the Worker after every push.

### 1. Create a D1 database

In the Cloudflare dashboard, open:

```text
Storage & Databases
→ D1 SQL Database
→ Create database
```

Create:

```text
Database name: encryptedbin-db
```

Copy the **Database ID**.

### 2. Connect a Git repository

Open Workers & Pages, create a Worker, and connect a GitHub or GitLab repository.

The Worker name must be:

```text
encryptedbin
```

It must match the `name` in `wrangler.jsonc`.

### 3. Configure Workers Builds

Set these build settings:

```text
Production branch: main
Root directory: /
Build command: npm ci && npm run dashboard:prepare && npm run build
Deploy command: npx wrangler deploy
```

Add this build variable under **Build variables and secrets**:

```text
D1_DATABASE_ID=<Database ID copied from the dashboard>
```

Optional:

```text
D1_DATABASE_NAME=encryptedbin-db
```

Configure these variables for both Production and Preview environments.

`dashboard:prepare` writes `D1_DATABASE_ID` into the temporary Wrangler configuration inside the build container. The deploy step creates the D1 binding automatically, so the real database ID does not need to be committed to the repository.

### 4. Create a Turnstile widget

In the Cloudflare dashboard, open **Turnstile → Add widget**, add the Worker's production hostname, and copy the **Site Key** and **Secret Key**.

### 5. Set the runtime administrator Secret

After the first deployment, open the Worker's:

```text
Settings → Variables and Secrets
```

Add a runtime Secret:

```text
BOOTSTRAP_ADMIN_PASSWORD=<strong-password>
```

Set it before the first visit to avoid starting with the default password. If it is omitted, the default password `rPHLX*71` is still used and must be changed on first login.

### 6. Open the site and configure Turnstile

On its first `/api/config` request, the Worker creates the tables and administrator automatically. Sign in as the administrator, change the initial password, then open **Console → Access policy** and save the Turnstile **Site Key** and **Secret Key** in the credential fields.

Turnstile is enabled by default and blocks clipboard creation until those credentials are saved or the toggle is turned off. Credentials are stored in D1, not in Worker environment variables, and the Secret Key is never returned to the browser after saving.

> If the database has already been initialized, changing `BOOTSTRAP_ADMIN_PASSWORD` later does not reset the administrator password.

---

## Option 2: Local CLI One-Command Deploy

### 1. Install dependencies

```bash
npm install
```

### 2. Log in to Cloudflare once

```bash
npx wrangler login
```

For CI, set `CLOUDFLARE_API_TOKEN` instead:

```bash
CLOUDFLARE_API_TOKEN=your_token
```

### 3. Deploy

```bash
npm run deploy
```

The script automatically:

1. Finds the `encryptedbin-db` D1 database
2. Creates it if it does not exist
3. Writes the real `database_id` back to `wrangler.jsonc`
4. Builds the frontend and static assets
5. Uploads the Worker and static assets
6. Writes `BOOTSTRAP_ADMIN_PASSWORD` as a Worker Secret when set
7. Requests `/api/config` at the deployed URL to trigger first-run database initialization

### Optional: override the initial administrator password

macOS / Linux:

```bash
BOOTSTRAP_ADMIN_PASSWORD='Use-A-Strong-Password-2026!' npm run deploy
```

Windows PowerShell:

```powershell
$env:BOOTSTRAP_ADMIN_PASSWORD = 'Use-A-Strong-Password-2026!'
npm run deploy
```

Without this variable, the default password `rPHLX*71` is used and must be changed on first login.

### Configure Turnstile after deployment

Turnstile credentials are managed in the administrator console, not through Worker environment variables. After deploying, sign in as the administrator, open **Console → Access policy**, enter the **Site Key** and **Secret Key**, and save. Until then, Turnstile remains enabled and blocks clipboard creation.

### Pre-deployment check

```bash
npm run deploy:check
```

This command only builds and runs a Wrangler dry-run. It does not create D1 resources or upload anything.

### Advanced usage

If `wrangler.jsonc` already contains the correct `database_id`, run:

```bash
npm run deploy:raw
```

D1 tables and default settings are created automatically on the first request. No manual migration is required.

## Validation

```bash
npm audit --omit=dev --audit-level=high --registry=https://registry.npmjs.org
npm test
npm run check
npm run deploy:check
```

- `npm audit --omit=dev --audit-level=high`: production dependency audit (0 vulnerabilities at release preparation).
- `npm test`: round-trip, wrong-password, PoW helper, share-link, and locale parity coverage.
- `npm run check`: Vue and TypeScript build checks, Worker type checking, and a production build.
- `npm run deploy:check`: full build followed by a Wrangler dry-run of the one-command deploy script.

GitHub Actions runs the production dependency audit, tests, type-check/build, standalone script checks, and Worker dry-run on pushes to `main` and pull requests. `shadcn-vue` is a build-time dependency kept in `devDependencies`.

## Production Readiness

Before exposing a deployment to real users:

- [ ] Deploy with the production D1 ID, or set `D1_DATABASE_ID` in Workers Builds.
- [ ] Set `BOOTSTRAP_ADMIN_PASSWORD` before the first request, then sign in and change the password.
- [ ] Review **Console → Access policy**: registration, guest creation, passwordless/DEK sharing, TTL, payload limit, and Turnstile.
- [ ] Create a Turnstile widget, add production hostnames, and save **Site Key** / **Secret Key** in the console. Do not put Turnstile credentials in environment variables.
- [ ] Use a custom domain with HTTPS and verify `/api/config` reports `turnstileConfigured: true` when Turnstile is required.
- [ ] Keep Workers Logs/Traces enabled and add Cloudflare WAF / Rate Limiting as appropriate.
- [ ] Configure D1 backups/exports and review [SECURITY.md](SECURITY.md) residual risks and key rotation steps.
- [ ] Run the validation commands above before deploying.

## Security Model

- Plaintext, clipboard passwords, and DEKs never enter Worker request bodies.
- The database stores only AES-GCM ciphertext, IVs, KDF parameters, wrapped DEKs, and irreversible account hashes.
- A wrong password is rejected by AES-GCM authentication; failed decryption never reveals plaintext.
- Sessions use HttpOnly, SameSite=Strict cookies. The database stores only SHA-256 hashes of session tokens.
- Expired clips are deleted lazily when accessed, avoiding extra Cron invocations. A TTL of `0` keeps clips indefinitely.
- Clipboard passwords are separate from account passwords. Account password hashes never derive clipboard decryption keys.
- When Turnstile is enabled, clipboard creation fails closed: the Worker reads the credentials stored in D1, calls Cloudflare `siteverify`, rejects missing or invalid tokens, enforces a 2048-character token limit and the `create_paste` action when returned, and returns `503` if credentials are missing or verification is unavailable. The Secret Key is never returned by the API, and the Turnstile script loads only on the creation view.
- The `/api/v1` creation API requires a single-use SHA-256 proof-of-work challenge with 18 leading zero bits and a five-minute expiry, or a Turnstile token when Turnstile is enabled and configured. It accepts only encrypted envelopes and never receives plaintext or clipboard passwords.

For the full security model, audit results, and residual risks, see [SECURITY.md](SECURITY.md).

## Directory

```text
shared/               Shared types, OWASP parameters, PoW helpers, and validation
src/                  Vue frontend
  lib/crypto.ts       Browser-side envelope encryption
  lib/api.ts          Worker API client
  components/         Pages and shadcn/vue UI
worker/               Cloudflare Worker
  api.ts              API routes
  db.ts               D1, Argon2id account hashing, and sessions
  schema.ts           Automatic schema creation and initialization
  migrations/         D1 migrations
public/_headers       Static security response headers
public/embed/turnstile.js  Embeddable Turnstile Web Component
wrangler.jsonc        Workers Static Assets + D1 bindings
examples/api-client.mjs  Node.js local-encryption + PoW API example
API.md / API.zh-CN.md HTTP API reference
```

## License

MPL-2.0
