/**
 * The invitation link carries two things: the token, which the server knows and looks the
 * invitation up by, and the secret that opens the account key, which the server must never see.
 * The secret goes in the fragment (`#k=…`): browsers do not send it in any request.
 */

const SECRET_PATTERN = /^[0-9a-f]{64}$/
const STORAGE_PREFIX = 'invitation_secret:'

/** The same life as the invitation itself (24 h on the server). */
export const INVITATION_SECRET_MAX_AGE_MS = 24 * 60 * 60 * 1000

type SecretStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function buildInvitationLink(origin: string, token: string, secret: string): string {
  return `${origin}/invite/${token}#k=${secret}`
}

/** The secret in a location hash, or null if there is none or it was cut when copied. */
export function secretFromHash(hash: string): string | null {
  const secret = new URLSearchParams(hash.replace(/^#/, '')).get('k')
  return secret && SECRET_PATTERN.test(secret) ? secret : null
}

/**
 * Keeps the secret in this browser while the visitor signs in, registers or unlocks: those steps
 * leave the page, and the fragment must not travel in their `redirect` parameter, which does reach
 * the server.
 */
export function saveInvitationSecret(
  storage: SecretStorage,
  token: string,
  secret: string,
  now = Date.now()
): void {
  storage.setItem(STORAGE_PREFIX + token, JSON.stringify({ secret, savedAt: now }))
}

export function loadInvitationSecret(
  storage: SecretStorage,
  token: string,
  now = Date.now()
): string | null {
  const stored = storage.getItem(STORAGE_PREFIX + token)
  if (!stored) return null
  try {
    const { secret, savedAt } = JSON.parse(stored) as { secret: string; savedAt: number }
    if (SECRET_PATTERN.test(secret) && now - savedAt <= INVITATION_SECRET_MAX_AGE_MS) return secret
  } catch {
    // Unreadable entry: dropped below
  }
  storage.removeItem(STORAGE_PREFIX + token)
  return null
}

export function forgetInvitationSecret(storage: SecretStorage, token: string): void {
  storage.removeItem(STORAGE_PREFIX + token)
}
