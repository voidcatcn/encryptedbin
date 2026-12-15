import type {
  CryptoDefaults,
  EncryptionAlgorithm,
  Argon2idParams,
  Pbkdf2Params,
  ScryptParams,
} from './crypto'

export type UserRole = 'admin' | 'user'

export interface PublicConfig {
  registrationEnabled: boolean
  guestPasteEnabled: boolean
  passwordlessPasteEnabled: boolean
  maxPasteBytes: number
  pasteTtlHours: number
  defaultAlgorithm: EncryptionAlgorithm
  cryptoDefaults: CryptoDefaults
  turnstileEnabled: boolean
  turnstileSiteKey: string | null
  turnstileConfigured: boolean
}

export interface AdminSettings extends PublicConfig {
  updatedAt: number
}

export interface UpdateAdminSettingsRequest extends AdminSettings {
  turnstileSecretKey?: string
}

export interface AuthUser {
  id: string
  username: string
  role: UserRole
  forcePasswordChange: boolean
  createdAt: number
}

export interface PasswordEnvelope {
  wrappedKey: string
  wrapIv: string
  salt: string
  algorithm: EncryptionAlgorithm
  kdfParams: Argon2idParams | ScryptParams | Pbkdf2Params
}

export interface StoredPaste {
  id: string
  ciphertext: string
  contentIv: string
  hasPassword: boolean
  passwordEnvelope: PasswordEnvelope | null
  createdAt: number
  expiresAt: number
}

export interface CreatePasteRequest {
  ciphertext: string
  contentIv: string
  hasPassword: boolean
  passwordEnvelope: PasswordEnvelope | null
  turnstileToken?: string
}

export interface CreatePasteResponse {
  id: string
  deleteToken: string
  expiresAt: number
}

export interface AdminOverview {
  users: number
  pastes: number
  activePastes: number
  encryptedBytes: number
  expiringSoon: number
}

export interface AdminUserRow {
  id: string
  username: string
  role: UserRole
  forcePasswordChange: boolean
  createdAt: number
  updatedAt: number
}

export interface ApiErrorBody {
  error: string
  code: string
}

export interface LoginRequest {
  username: string
  password: string
}

export interface LoginResponse {
  user: AuthUser
}

export interface RegisterRequest extends LoginRequest {}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}
