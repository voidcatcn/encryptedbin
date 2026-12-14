import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'

const configPath = process.env.WRANGLER_CONFIG_PATH || path.join(process.cwd(), 'wrangler.jsonc')
const databaseId = process.env.D1_DATABASE_ID?.trim()
const databaseName = process.env.D1_DATABASE_NAME?.trim()
const placeholderId = '00000000-0000-0000-0000-000000000000'
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu

function fail(message) {
  console.error(`[dashboard] ${message}`)
  process.exitCode = 1
}

async function main() {
  const config = JSON.parse(await readFile(configPath, 'utf8'))
  const binding = config.d1_databases?.[0]
  if (!binding) throw new Error('wrangler.jsonc is missing a D1 binding')

  const effectiveId = databaseId || String(binding.database_id || '')
  if (!uuidPattern.test(effectiveId) || effectiveId === placeholderId) {
    throw new Error('Set D1_DATABASE_ID in Workers Builds environment variables, or put a real database_id in wrangler.jsonc')
  }

  binding.database_id = effectiveId
  if (databaseName) binding.database_name = databaseName

  await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8')
  console.log(`[dashboard] D1 binding prepared: ${binding.database_name} / ${effectiveId}`)
}

main().catch(error => fail(error instanceof Error ? error.message : String(error)))
