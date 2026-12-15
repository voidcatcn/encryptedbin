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
- Human verification: creating a clipboard requires Cloudflare Turnstile by default. The check fails closed while enabled without keys, and an administrator can turn it off in the console.
- TTL accepts `0` for clips that never expire.
- Seven languages: 简体中文, 繁體中文, English, 日本語, 한국어, Español, and Français. Browser language is detected automatically, the selected language is persisted, and API errors are localized through stable error codes.
- Administrator console: access policy, Turnstile toggle, default crypto parameters, expiry, payload limits, and a read-only account directory.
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

Turnstile is enabled by default. Without keys, clipboard creation is blocked until the administrator disables verification or runtime keys are configured. Create a gitignored `.dev.vars` file in the project root with Cloudflare's official test keys:

```dotenv
TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

These test keys always pass and work on `localhost` and `127.0.0.1`.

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

### 5. Set Worker runtime variables and secrets

After the first deployment, open the Worker's:

```text
Settings → Variables and Secrets
```

Add these runtime values:

```text
BOOTSTRAP_ADMIN_PASSWORD=<strong-password>
TURNSTILE_SITE_KEY=<Site Key from Turnstile>
TURNSTILE_SECRET_KEY=<Secret Key from Turnstile>
```

`TURNSTILE_SITE_KEY` can be a variable or secret, and `TURNSTILE_SECRET_KEY` must be a secret. `BOOTSTRAP_ADMIN_PASSWORD` is optional; set it before the first visit to avoid starting with the default password.

> These are Worker **runtime** variables and secrets, not Workers Builds **Build variables**. If Turnstile is not configured yet, its default behavior still blocks clipboard creation; an administrator can temporarily turn it off under **Console → Access policy**.

### 6. Open the site

On its first `/api/config` request, the Worker creates the tables and administrator automatically.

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
6. Writes `BOOTSTRAP_ADMIN_PASSWORD`, `TURNSTILE_SITE_KEY`, and `TURNSTILE_SECRET_KEY` as Worker Secrets when set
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

### Optional: configure Turnstile during CLI deploy

Get the Site Key and Secret Key from **Turnstile** in the Cloudflare dashboard, then set both variables. Set both or neither.

macOS / Linux:

```bash
TURNSTILE_SITE_KEY='<site-key>' TURNSTILE_SECRET_KEY='<secret-key>' npm run deploy
```

Windows PowerShell:

```powershell
$env:TURNSTILE_SITE_KEY = '<site-key>'
$env:TURNSTILE_SECRET_KEY = '<secret-key>'
npm run deploy
```

If omitted, Turnstile remains enabled in fail-closed mode and blocks clipboard creation until it is configured for the Worker or disabled in the admin console. You can also set the values manually:

```bash
npx wrangler secret put TURNSTILE_SITE_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
```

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
npm test
npm run check
npm run deploy:check
```

- `npm test`: round-trip and wrong-password coverage for Argon2id, scrypt, and PBKDF2 envelope encryption.
- `npm run check`: Vue and TypeScript build checks, Worker type checking, and a production build.
- `npm run deploy:check`: full build followed by a Wrangler dry-run of the one-command deploy script.

## Security Model

- Plaintext, clipboard passwords, and DEKs never enter Worker request bodies.
- The database stores only AES-GCM ciphertext, IVs, KDF parameters, wrapped DEKs, and irreversible account hashes.
- A wrong password is rejected by AES-GCM authentication; failed decryption never reveals plaintext.
- Sessions use HttpOnly, SameSite=Strict cookies. The database stores only SHA-256 hashes of session tokens.
- Expired clips are deleted lazily when accessed, avoiding extra Cron invocations. A TTL of `0` keeps clips indefinitely.
- Clipboard passwords are separate from account passwords. Account password hashes never derive clipboard decryption keys.
- When Turnstile is enabled, clipboard creation fails closed: the Worker calls Cloudflare `siteverify`, rejects missing or invalid tokens, enforces a 2048-character token limit and the `create_paste` action when returned, and returns `503` if verification is unavailable. The Turnstile script loads only on the creation view.

For the full security model, audit results, and residual risks, see [SECURITY.md](SECURITY.md).

## Directory

```text
shared/               Shared types, OWASP parameters, and validation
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
wrangler.jsonc        Workers Static Assets + D1 bindings
```

## License

MPL-2.0
