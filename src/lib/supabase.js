import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Supabase-Zugangsdaten fehlen! Prüfe die Datei .env im Projektordner.')
}

// Kommt man über den Link aus der „Passwort vergessen“-Mail? (muss VOR createClient gelesen werden,
// weil der Client die Adresse danach aufräumt)
export const openedFromRecoveryLink = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash)

export const supabase = createClient(supabaseUrl, supabaseKey)
