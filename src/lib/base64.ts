export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '')
}

export function base64UrlToBytes(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/u.test(value)) throw new Error('密钥编码无效')
  const padding = (4 - (value.length % 4)) % 4
  const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat(padding))
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return copy.buffer
}

export function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value)
}
