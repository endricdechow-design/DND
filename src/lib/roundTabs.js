import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'

const LAST_GAME_KEY = 'dnd:last-game'

/** Zuletzt besuchte Runde merken (für „Letzte Runde“ in der unteren Leiste) */
export function rememberGame(gameId) {
  try {
    localStorage.setItem(LAST_GAME_KEY, gameId)
  } catch {
    // Speicher nicht verfügbar – nicht schlimm
  }
}

export function lastGameId() {
  try {
    return localStorage.getItem(LAST_GAME_KEY)
  } catch {
    return null
  }
}

/**
 * Bereiche einer Runde (Lobby, Held, Karte, Bibliothek, Hausregeln) – für die obere
 * Navigation am PC und die untere Leiste am Handy.
 */
export function useRoundTabs(gameId) {
  const { profile } = useAuth()
  const [myCharacterId, setMyCharacterId] = useState(null)

  useEffect(() => {
    if (!gameId) return
    let cancelled = false
    supabase
      .from('party_cards')
      .select('character_id')
      .eq('game_id', gameId)
      .eq('user_id', profile.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setMyCharacterId(data?.character_id ?? null)
      })
    return () => {
      cancelled = true
    }
  }, [gameId, profile.id])

  if (!gameId) return []
  return [
    { to: `/runde/${gameId}`, label: 'Lobby', icon: '🏰', end: true },
    ...(myCharacterId ? [{ to: `/runde/${gameId}/charakter/${myCharacterId}`, label: 'Mein Charakter', short: 'Held', icon: '🧝', end: false }] : []),
    { to: `/runde/${gameId}/karte`, label: 'Karte', icon: '🗺️', end: true },
    { to: `/runde/${gameId}/bibliothek`, label: 'Bibliothek', icon: '📚', end: true },
    { to: `/runde/${gameId}/hausregeln`, label: 'Hausregeln', icon: '🏠', end: true, desktopOnly: true },
  ]
}
