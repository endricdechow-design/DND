import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Supabase-Zugangsdaten fehlen! Prüfe die Datei .env im Projektordner.')
}

// Kommt man über den Link aus der „Passwort vergessen“-Mail? (muss VOR createClient gelesen werden,
// weil der Client die Adresse danach aufräumt)
export const openedFromRecoveryLink = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash)

// Ging beim Link aus einer Mail etwas schief? (z. B. abgelaufen oder schon benutzt) – Supabase hängt
// den Fehler an die Adresse an; wir merken ihn uns für die Anmeldeseite
function readLinkError() {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1))
  const code = params.get('error_code') || params.get('error')
  if (!code) return null
  const text = (params.get('error_description') || '').toLowerCase()
  if (code === 'otp_expired' || text.includes('expired') || text.includes('invalid')) {
    return 'Der Link aus der E-Mail ist abgelaufen oder wurde schon benutzt. Fordere bitte über „Passwort vergessen?“ einen neuen an und tippe nur auf den neuesten Link.'
  }
  return `Der Link aus der E-Mail hat nicht funktioniert (${params.get('error_description') || code}). Fordere bitte einen neuen an.`
}
export const linkError = readLinkError()

export const supabase = createClient(supabaseUrl, supabaseKey)
