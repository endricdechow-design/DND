import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import { translateError } from './errors'
import { initiativeOrder } from './tokens'

/**
 * Figuren + Kampf einer Runde: laden, live halten, ändern.
 * tokens sind „angereichert“: Helden bekommen Bild, Klasse, Lebensbalken und Zustände
 * aus ihrer Gruppenkarte, Monster/NSCs einen Prozentwert aus hp_current/hp_max.
 */
export function useTokens(gameId) {
  const [rows, setRows] = useState([])
  const [cards, setCards] = useState([])
  const [combat, setCombat] = useState(null)
  const [error, setError] = useState('')
  const channelRef = useRef(null)

  const reload = useCallback(async () => {
    const [{ data: t, error: e1 }, { data: c }, { data: cs }] = await Promise.all([
      supabase.from('map_tokens').select('*').eq('game_id', gameId).order('created_at'),
      supabase.from('party_cards').select('character_id, user_id, name, race, level, avatar_url, class, hp_percent, conditions').eq('game_id', gameId),
      supabase.from('combat_state').select('*').eq('game_id', gameId).maybeSingle(),
    ])
    // Fehlt die Tabelle noch (Migration 015 nicht ausgeführt), einfach ohne Figuren weitermachen
    if (e1 && !/does not exist|schema cache/i.test(e1.message)) setError(translateError(e1.message))
    setRows(t ?? [])
    setCards(c ?? [])
    setCombat(cs ?? null)
  }, [gameId])

  useEffect(() => {
    reload()
    const channel = supabase
      .channel(`tokens-${gameId}`)
      .on('broadcast', { event: 'changed' }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'map_tokens', filter: `game_id=eq.${gameId}` }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'combat_state', filter: `game_id=eq.${gameId}` }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'party_cards', filter: `game_id=eq.${gameId}` }, reload)
      .subscribe()
    channelRef.current = channel
    // Absicherung, falls die Live-Verbindung schläft (z. B. versteckte Figuren)
    const interval = setInterval(reload, 10000)
    const onVisible = () => document.visibilityState === 'visible' && reload()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
      channelRef.current = null
    }
  }, [gameId, reload])

  // Andere Geräte (auch Spieler, deren Figur versteckt wurde) sofort neu laden lassen
  const notify = () => channelRef.current?.send({ type: 'broadcast', event: 'changed', payload: {} })

  const tokens = rows.map((t) => {
    const card = t.character_id ? cards.find((c) => c.character_id === t.character_id) : null
    return {
      ...t,
      image_url: t.image_url ?? card?.avatar_url ?? null,
      class: card?.class ?? null,
      ownerId: card?.user_id ?? null,
      hp_percent:
        t.kind === 'hero' ? card?.hp_percent ?? null : t.hp_max > 0 ? Math.round((100 * Math.max(0, t.hp_current ?? 0)) / t.hp_max) : null,
      conditions: t.kind === 'hero' ? card?.conditions ?? [] : t.conditions ?? [],
    }
  })

  const run = async (promise) => {
    const { error } = await promise
    if (error) setError(translateError(error.message))
    else setError('')
    await reload()
    notify()
    return !error
  }

  const patchLocal = (id, patch) => setRows((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)))

  return {
    tokens,
    heroes: cards, // alle Helden der Runde (aus den Gruppenkarten)
    combat,
    error,
    reload,
    move: (token, x, y) => {
      patchLocal(token.id, { x, y })
      return run(supabase.rpc('move_token', { p_token_id: token.id, p_x: x, p_y: y }))
    },
    setInitiative: (token, value) => {
      patchLocal(token.id, { initiative: value })
      return run(supabase.rpc('set_initiative', { p_token_id: token.id, p_value: value }))
    },
    // --- nur Spielleiter ---
    add: (list) => run(supabase.from('map_tokens').insert(list.map((t) => ({ game_id: gameId, ...t })))),
    update: (token, patch) => {
      patchLocal(token.id, patch)
      return run(supabase.from('map_tokens').update(patch).eq('id', token.id))
    },
    remove: (token) => run(supabase.from('map_tokens').delete().eq('id', token.id)),
    startCombat: () =>
      run(supabase.from('combat_state').upsert({ game_id: gameId, active: true, round: 1, current_token_id: null })),
    nextTurn: (mapId) => {
      // Besiegte Monster/NSCs (0 TP) werden übersprungen, Helden nie
      const order = initiativeOrder(tokens.filter((t) => t.map_id === mapId && (t.kind === 'hero' || (t.hp_percent ?? 1) > 0)))
      if (!order.length) return Promise.resolve(false)
      const index = order.findIndex((t) => t.id === combat?.current_token_id)
      const next = order[(index + 1) % order.length]
      const newRound = index !== -1 && index + 1 >= order.length ? (combat?.round ?? 1) + 1 : combat?.round ?? 1
      return run(supabase.from('combat_state').update({ current_token_id: next.id, round: newRound }).eq('game_id', gameId))
    },
    endCombat: async () => {
      await supabase.from('map_tokens').update({ initiative: null }).eq('game_id', gameId).not('initiative', 'is', null)
      return run(supabase.from('combat_state').update({ active: false, round: 1, current_token_id: null }).eq('game_id', gameId))
    },
  }
}
