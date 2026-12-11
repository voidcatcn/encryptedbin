export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message = code,
    public readonly headers?: HeadersInit,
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
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy': 'same-origin',
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(baseHeaders)
  new Headers(init.headers).forEach((value, key) => headers.set(key, value))
  return new Response(JSON.stringify(data), { ...init, headers })
}

export async function readJson<T>(request: Request, maxBytes: number): Promise<T> {
  const contentType = request.headers.get('Content-Type')?.split(';', 1)[0]?.trim().toLowerCase()
  if (contentType !== 'application/json') {
    throw new HttpError(415, 'unsupported_media_type')
  }

  const contentLength = Number(request.headers.get('Content-Length') ?? '0')
  if (contentLength > maxBytes) {
    throw new HttpError(413, 'body_too_large')
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    throw new HttpError(413, 'body_too_large')
  }

  try {
    return JSON.parse(text) as T
  } catch {
    throw new HttpError(400, 'invalid_json')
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
    throw new HttpError(405, 'method_not_allowed')
  }
}

export function decodeBase64Url(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/u.test(value)) {
    throw new HttpError(400, 'invalid_ciphertext_encoding')
  }
  const padding = (4 - (value.length % 4)) % 4
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat(padding)
  let binary: string
  try {
    binary = atob(base64)
  } catch {
    throw new HttpError(400, 'invalid_ciphertext_encoding')
  }
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}
