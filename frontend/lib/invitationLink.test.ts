import { describe, expect, it } from 'vitest'
import {
  buildInvitationLink,
  forgetInvitationSecret,
  loadInvitationSecret,
  saveInvitationSecret,
  secretFromHash,
} from './invitationLink'

const TOKEN = 'a'.repeat(64)
const SECRET = '0123456789abcdef'.repeat(4)
const HOUR = 60 * 60 * 1000

function makeStorage() {
  const map = new Map<string, string>()
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  }
}

describe('invitation link', () => {
  it('puts the secret only in the fragment, the part browsers never send', () => {
    const url = new URL(buildInvitationLink('https://app.example', TOKEN, SECRET))
    expect(url.pathname).toBe(`/invite/${TOKEN}`)
    expect(url.search).toBe('')
    expect(url.pathname + url.search).not.toContain(SECRET)
    expect(secretFromHash(url.hash)).toBe(SECRET)
  })

  it.each(['', '#', '#k=', `#k=${SECRET.slice(0, 40)}`, `#k=${'z'.repeat(64)}`, `#x=${SECRET}`])(
    'finds no secret in %j',
    (hash) => {
      expect(secretFromHash(hash)).toBeNull()
    }
  )
})

describe('invitation secret kept while signing in', () => {
  it('comes back for its own token only', () => {
    const storage = makeStorage()
    saveInvitationSecret(storage, TOKEN, SECRET)
    expect(loadInvitationSecret(storage, TOKEN)).toBe(SECRET)
    expect(loadInvitationSecret(storage, 'b'.repeat(64))).toBeNull()
  })

  it('is dropped after 24 hours', () => {
    const storage = makeStorage()
    saveInvitationSecret(storage, TOKEN, SECRET, 0)
    expect(loadInvitationSecret(storage, TOKEN, 23 * HOUR)).toBe(SECRET)
    expect(loadInvitationSecret(storage, TOKEN, 25 * HOUR)).toBeNull()
    expect(storage.map.size).toBe(0)
  })

  it('is dropped once used, and when it cannot be read', () => {
    const storage = makeStorage()
    saveInvitationSecret(storage, TOKEN, SECRET)
    forgetInvitationSecret(storage, TOKEN)
    expect(loadInvitationSecret(storage, TOKEN)).toBeNull()

    saveInvitationSecret(storage, TOKEN, SECRET)
    for (const key of storage.map.keys()) storage.map.set(key, 'not json')
    expect(loadInvitationSecret(storage, TOKEN)).toBeNull()
    expect(storage.map.size).toBe(0)
  })
})
