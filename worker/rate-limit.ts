export interface RateLimitOptions {
  maxAttempts: number
  windowSeconds: number
  blockSeconds: number
}

export interface RateLimitDecision {
  allowed: boolean
  retryAfterSeconds: number
}

interface RateLimitRow {
  window_start: number
  attempts: number
  blocked_until: number
}

export async function enforceRateLimit(
  db: D1Database,
  bucketKey: string,
  options: RateLimitOptions,
): Promise<RateLimitDecision> {
  const now = Date.now()
  const windowMs = options.windowSeconds * 1000
  const blockMs = options.blockSeconds * 1000
  const row = await db
    .prepare('SELECT window_start, attempts, blocked_until FROM rate_limits WHERE bucket_key = ?')
    .bind(bucketKey)
    .first<RateLimitRow>()

  if (row && row.blocked_until > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((row.blocked_until - now) / 1000)),
    }
  }

  if (!row || now - row.window_start >= windowMs) {
    await db
      .prepare(
        `INSERT INTO rate_limits (bucket_key, window_start, attempts, blocked_until)
         VALUES (?, ?, 1, 0)
         ON CONFLICT(bucket_key) DO UPDATE SET
           window_start = excluded.window_start,
           attempts = 1,
           blocked_until = 0`,
      )
      .bind(bucketKey, now)
      .run()
    return { allowed: true, retryAfterSeconds: 0 }
  }

  const attempts = row.attempts + 1
  if (attempts > options.maxAttempts) {
    const blockedUntil = now + blockMs
    await db
      .prepare('UPDATE rate_limits SET attempts = ?, blocked_until = ? WHERE bucket_key = ?')
      .bind(attempts, blockedUntil, bucketKey)
      .run()
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(blockMs / 1000)),
    }
  }

  await db
    .prepare('UPDATE rate_limits SET attempts = ? WHERE bucket_key = ?')
    .bind(attempts, bucketKey)
    .run()
  return { allowed: true, retryAfterSeconds: 0 }
}
