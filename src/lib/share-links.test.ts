import { describe, expect, it } from 'vitest'
import { buildShareLinks } from './share-links'

describe('share link generation', () => {
  it('creates password-entry, DEK and password direct-share links', () => {
    const links = buildShareLinks({
      origin: 'https://example.com',
      id: 'paste_1',
      password: 'a password & more',
      publicKey: 'dek_value',
      allowDekShare: true,
    })

    expect(links.passwordEntryUrl).toBe('https://example.com/?id=paste_1')
    expect(links.directDekUrl).toBe('https://example.com/?id=paste_1#k=dek_value')
    expect(links.directPasswordUrl).toBe('https://example.com/?id=paste_1&password=a%20password%20%26%20more')
  })

  it('does not expose a password-entry link for a passwordless paste', () => {
    const links = buildShareLinks({
      origin: 'https://example.com',
      id: 'paste_2',
      password: '',
      publicKey: 'dek_value',
      allowDekShare: true,
    })

    expect(links.passwordEntryUrl).toBeNull()
    expect(links.directDekUrl).toBe('https://example.com/?id=paste_2#k=dek_value')
    expect(links.directPasswordUrl).toBeNull()
  })

  it('honors the DEK direct-share policy', () => {
    const links = buildShareLinks({
      origin: 'https://example.com',
      id: 'paste_3',
      password: 'secret',
      publicKey: 'dek_value',
      allowDekShare: false,
    })

    expect(links.passwordEntryUrl).toBe('https://example.com/?id=paste_3')
    expect(links.directDekUrl).toBeNull()
    expect(links.directPasswordUrl).toBe('https://example.com/?id=paste_3&password=secret')
  })
})
