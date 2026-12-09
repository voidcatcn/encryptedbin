export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

const baseHeaders = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(baseHeaders)
  new Headers(init.headers).forEach((value, key) => headers.set(key, value))
  return new Response(JSON.stringify(data), { ...init, headers })
}

export async function readJson<T>(request: Request, maxBytes: number): Promise<T> {
  const contentLength = Number(request.headers.get('Content-Length') ?? '0')
  if (contentLength > maxBytes) {
    throw new HttpError(413, '请求体过大')
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new HttpError(413, '请求体过大')
  }

  try {
    return JSON.parse(text) as T
  } catch {
    throw new HttpError(400, '请求格式无效')
  }
}

export function setSessionCookie(request: Request, token: string): string {
  const secure = new URL(request.url).protocol === 'https:'
  return [
    `eb_session=${token}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=43200',
    secure ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ')
}

export function clearSessionCookie(request: Request): string {
  const secure = new URL(request.url).protocol === 'https:'
  return [
    'eb_session=',
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
    secure ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ')
}

export function assertMethod(request: Request, method: string): void {
  if (request.method !== method) {
    throw new HttpError(405, '请求方法不受支持')
  }
}

export function decodeBase64Url(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/u.test(value)) {
    throw new HttpError(400, '密文编码无效')
  }
  const padding = (4 - (value.length % 4)) % 4
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat(padding)
  let binary: string
  try {
    binary = atob(base64)
  } catch {
    throw new HttpError(400, '密文编码无效')
  }
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}
