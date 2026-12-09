import { describe, expect, it } from 'vitest'
import type { CryptoParams, EncryptionAlgorithm } from '@shared/crypto'
import type { StoredPaste } from '@shared/types'
import { decryptPasteWithKey, decryptPasteWithPassword, encryptPaste } from './crypto'

const plaintext = '浮浮酱的零知识测试：https://example.com/?token=secret-42'
const password = 'correct horse battery staple'

const cases: Array<{ algorithm: EncryptionAlgorithm; params: CryptoParams }> = [
  {
    algorithm: 'argon2id',
    params: { memoryKiB: 8_192, iterations: 1, parallelism: 1 },
  },
  {
    algorithm: 'scrypt',
    params: { costN: 16_384, blockSize: 8, parallelism: 1 },
  },
  {
    algorithm: 'aes256',
    params: { iterations: 100_000 },
  },
]

describe('paste envelope encryption', () => {
  for (const testCase of cases) {
    it(`round-trips ${testCase.algorithm} through both key modes`, async () => {
      const encrypted = await encryptPaste(plaintext, password, testCase.algorithm, testCase.params)
      expect(encrypted.hasPassword).toBe(true)
      expect(encrypted.passwordEnvelope?.algorithm).toBe(testCase.algorithm)
      expect(encrypted.ciphertext).not.toContain('浮浮酱')

      const stored: StoredPaste = {
        id: 'test-paste',
        ciphertext: encrypted.ciphertext,
        contentIv: encrypted.contentIv,
        hasPassword: true,
        passwordEnvelope: encrypted.passwordEnvelope,
        createdAt: Date.now(),
        expiresAt: Date.now() + 60_000,
      }

      await expect(decryptPasteWithKey(stored, encrypted.publicLinkKey)).resolves.toBe(plaintext)
      await expect(decryptPasteWithPassword(stored, password)).resolves.toBe(plaintext)
      await expect(decryptPasteWithPassword(stored, 'wrong password')).rejects.toThrow('密码不正确')
    })
  }

  it('supports a passwordless paste without sending the key in metadata', async () => {
    const encrypted = await encryptPaste(plaintext, '', 'argon2id', cases[0].params)
    expect(encrypted.hasPassword).toBe(false)
    expect(encrypted.passwordEnvelope).toBeNull()

    const stored: StoredPaste = {
      id: 'public-paste',
      ciphertext: encrypted.ciphertext,
      contentIv: encrypted.contentIv,
      hasPassword: false,
      passwordEnvelope: null,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    }

    await expect(decryptPasteWithKey(stored, encrypted.publicLinkKey)).resolves.toBe(plaintext)
    expect(JSON.stringify(stored)).not.toContain(encrypted.publicLinkKey)
  })
})
