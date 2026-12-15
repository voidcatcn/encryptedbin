import type {
  AdminOverview,
  AdminSettings,
  AdminUserRow,
  AuthUser,
  ChangePasswordRequest,
  CreatePasteRequest,
  CreatePasteResponse,
  LoginRequest,
  PublicConfig,
  StoredPaste,
  UpdateAdminSettingsRequest,
} from '@shared/types'

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string = 'internal_error',
  ) {
    super(message)
    this.name = 'ApiClientError'
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    })
  } catch {
    throw new ApiClientError('Unable to reach the service', 0, 'network_error')
  }

  const data = (await response.json().catch(() => ({}))) as T & { error?: string; code?: string }
  if (!response.ok) {
    throw new ApiClientError(data.error || 'Request failed', response.status, data.code || 'internal_error')
  }
  return data
}

export const api = {
  getConfig: () => request<PublicConfig>('/api/config'),
  getMe: () => request<{ user: AuthUser | null }>('/api/auth/me'),
  login: (body: LoginRequest) =>
    request<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  register: (body: LoginRequest) =>
    request<{ user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => request<{ ok: true }>('/api/auth/logout', { method: 'POST' }),
  changePassword: (body: ChangePasswordRequest) =>
    request<{ user: AuthUser }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createPaste: (body: CreatePasteRequest) =>
    request<CreatePasteResponse>('/api/pastes', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getPaste: (id: string) =>
    request<StoredPaste>(`/api/pastes/${encodeURIComponent(id)}`),
  deletePaste: (id: string, deleteToken: string) =>
    request<{ ok: true }>(`/api/pastes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'X-Delete-Token': deleteToken },
    }),
  getAdminOverview: () => request<AdminOverview>('/api/admin/overview'),
  getAdminUsers: () => request<{ users: AdminUserRow[] }>('/api/admin/users'),
  getAdminSettings: () => request<AdminSettings>('/api/admin/settings'),
  updateAdminSettings: (settings: UpdateAdminSettingsRequest) =>
    request<AdminSettings>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),
}
