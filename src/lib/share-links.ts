export interface ShareLinksInput {
  origin: string
  id: string
  password: string
  publicKey: string
  allowDekShare: boolean
}

export interface ShareLinks {
  passwordEntryUrl: string | null
  directDekUrl: string | null
  directPasswordUrl: string | null
}

export function buildShareLinks(input: ShareLinksInput): ShareLinks {
  const base = new URL(input.origin)
  base.pathname = '/'
  base.searchParams.set('id', input.id)
  const baseUrl = base.toString()
  const hasPassword = Boolean(input.password)

  return {
    passwordEntryUrl: hasPassword ? baseUrl : null,
    directDekUrl: input.allowDekShare ? `${baseUrl}#k=${input.publicKey}` : null,
    directPasswordUrl: hasPassword
      ? `${baseUrl}&password=${encodeURIComponent(input.password)}`
      : null,
  }
}
