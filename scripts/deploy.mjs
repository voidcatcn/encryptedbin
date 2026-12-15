import { readFile, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import path from 'node:path'
import process from 'node:process'

const root = process.cwd()
const configPath = path.join(root, 'wrangler.jsonc')
const wranglerBin = path.join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js')
const dryRun = process.argv.includes('--dry-run')
const placeholderId = '00000000-0000-0000-0000-000000000000'
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

function log(message) {
  console.log(`[deploy] ${message}`)
}

function spawnProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      env: process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      ...options.spawn,
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', chunk => {
      const text = chunk.toString()
      stdout += text
      if (options.stream) process.stdout.write(text)
    })
    child.stderr.on('data', chunk => {
      const text = chunk.toString()
      stderr += text
      if (options.stream) process.stderr.write(text)
    })
    child.on('error', reject)
    child.on('close', code => {
      if (code === 0 || options.allowFailure) {
        resolve({ code, stdout, stderr, output: stdout + stderr })
        return
      }
      reject(new Error(stderr.trim() || stdout.trim() || `Command failed with exit code ${code}`))
    })
    if (options.input !== undefined) child.stdin.end(options.input)
    else child.stdin.end()
  })
}

function runWrangler(args, options = {}) {
  return spawnProcess(process.execPath, [wranglerBin, ...args], options)
}

async function runNpmScript(script) {
  if (process.env.npm_execpath) {
    return spawnProcess(process.execPath, [process.env.npm_execpath, 'run', script], { stream: true })
  }
  return spawnProcess('npm', ['run', script], {
    stream: true,
    spawn: { shell: process.platform === 'win32' },
  })
}

function isWranglerAuthError(output) {
  return /CLOUDFLARE_API_TOKEN|not authenticated|login|not logged in|authentication/iu.test(output)
}

async function listDatabases() {
  let result = await runWrangler(['d1', 'list', '--json'], { allowFailure: true })
  if (result.code !== 0 && isWranglerAuthError(result.output)) {
    if (!process.stdin.isTTY) {
      throw new Error('Wrangler is not authenticated. Set CLOUDFLARE_API_TOKEN or run: npx wrangler login')
    }
    log('Wrangler 未登录，正在打开 Cloudflare 登录流程…')
    await runWrangler(['login'], { stream: true })
    result = await runWrangler(['d1', 'list', '--json'], { allowFailure: true })
  }
  if (result.code !== 0) {
    throw new Error(result.stderr.trim() || result.stdout.trim() || 'Unable to list D1 databases')
  }

  const raw = result.stdout.trim()
  const start = raw.indexOf('[')
  const end = raw.lastIndexOf(']')
  if (start < 0 || end < start) {
    throw new Error(`Unexpected D1 list output:\n${raw}`)
  }

  const parsed = JSON.parse(raw.slice(start, end + 1))
  return Array.isArray(parsed) ? parsed : (parsed.result ?? parsed.databases ?? parsed.d1_databases ?? [])
}

async function ensureDatabase() {
  const config = JSON.parse(await readFile(configPath, 'utf8'))
  const binding = config.d1_databases?.[0]
  if (!binding) throw new Error('wrangler.jsonc is missing a D1 binding')

  const databaseName = process.env.D1_DATABASE_NAME || binding.database_name
  const configuredId = String(binding.database_id || '')

  if (uuidPattern.test(configuredId) && configuredId !== placeholderId) {
    log(`使用 wrangler.jsonc 中的 D1 ID：${configuredId}`)
    return config
  }

  log(`查找 D1 数据库：${databaseName}`)
  const databases = await listDatabases()
  const database = databases.find(item => item.name === databaseName || item.database_name === databaseName)
  let databaseId = database?.uuid ?? database?.database_id ?? database?.id

  if (!databaseId) {
    log(`D1 不存在，正在创建：${databaseName}`)
    const args = ['d1', 'create', databaseName]
    if (process.env.D1_LOCATION) args.push('--location', process.env.D1_LOCATION)
    const created = await runWrangler(args)
    databaseId = created.stdout.match(/database_id\s*[=:]\s*"?([0-9a-f-]{36})"?/iu)?.[1]
      ?? created.stdout.match(/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})/iu)?.[1]
    if (!databaseId) {
      throw new Error(`D1 was created but its ID could not be parsed:\n${created.stdout}`)
    }
  }

  binding.database_id = databaseId
  await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
  log(`已将 D1 ID 写入 wrangler.jsonc：${databaseId}`)
  return config
}

function readOptionalRuntimeSecrets() {
  const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD
  if (bootstrapPassword && (bootstrapPassword.length < 12 || bootstrapPassword.length > 128)) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD must contain 12–128 characters')
  }

  const turnstileSiteKey = process.env.TURNSTILE_SITE_KEY?.trim() || ''
  const turnstileSecretKey = process.env.TURNSTILE_SECRET_KEY?.trim() || ''
  if (Boolean(turnstileSiteKey) !== Boolean(turnstileSecretKey)) {
    throw new Error('Set both TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, or leave both unset')
  }

  return { bootstrapPassword, turnstileSiteKey, turnstileSecretKey }
}

async function putWorkerSecret(name, value) {
  log(`正在写入 ${name} Worker Secret…`)
  await runWrangler(['secret', 'put', name], { input: `${value}\n`, stream: true })
}

async function writeOptionalRuntimeSecrets(secrets) {
  if (secrets.bootstrapPassword) {
    await putWorkerSecret('BOOTSTRAP_ADMIN_PASSWORD', secrets.bootstrapPassword)
  } else {
    log('未设置 BOOTSTRAP_ADMIN_PASSWORD，将使用默认初始管理员密码并强制首次改密')
  }

  if (secrets.turnstileSiteKey) {
    await putWorkerSecret('TURNSTILE_SITE_KEY', secrets.turnstileSiteKey)
    await putWorkerSecret('TURNSTILE_SECRET_KEY', secrets.turnstileSecretKey)
  } else {
    log('未设置 Turnstile 密钥；人机验证保持默认开启并会阻止创建，可在控制台关闭或稍后配置 Worker 运行时变量')
  }
}

async function triggerFirstBoot(deploymentOutput) {
  const urls = [...deploymentOutput.matchAll(/https:\/\/[^\s]+\.workers\.dev/giu)].map(match => match[0])
  if (urls.length === 0) {
    log('未从部署输出中识别 workers.dev 地址，跳过首次初始化检查')
    return
  }

  const baseUrl = urls[urls.length - 1].replace(/[),.]+$/u, '')
  let lastError
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/api/config`)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      log(`首次初始化完成：${baseUrl}`)
      return
    } catch (error) {
      lastError = error
      await new Promise(resolve => setTimeout(resolve, 1500))
    }
  }
  log(`部署成功，但首次初始化检查未通过：${lastError instanceof Error ? lastError.message : String(lastError)}`)
}

async function main() {
  log(dryRun ? '开始部署检查（不会创建 D1 或上传）' : '开始一键部署')
  const runtimeSecrets = readOptionalRuntimeSecrets()

  if (!dryRun) await ensureDatabase()

  log('构建前端与静态资源…')
  await runNpmScript('build')

  if (dryRun) {
    log('执行 Wrangler dry-run…')
    await runWrangler(['deploy', '--dry-run', '--outdir', 'dist-worker'], { stream: true })
    log('部署检查通过')
    return
  }

  log('上传 Worker 与静态资源…')
  const deployment = await runWrangler(['deploy'], { stream: true })
  await writeOptionalRuntimeSecrets(runtimeSecrets)
  await triggerFirstBoot(deployment.output)
  log('部署完成。首次打开站点或访问 /api/config 会自动完成数据库初始化。')
}

main().catch(error => {
  console.error(`[deploy] 失败：${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
