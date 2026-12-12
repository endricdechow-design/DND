import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

/**
 * Rastplatz einer Runde (live): ist er offen, und was liegt dort?
 * items = [{ id, item_id, name, description, image_url, data, quantity, used, dropped_by_name }]
 */
export function useCamp(gameId) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [loaded, setLoaded] = useState(false)

  const reload = useCallback(async () => {
    if (!gameId) return
    const [{ data: camp }, { data: contents }] = await Promise.all([
      supabase.from('camps').select('open').eq('game_id', gameId).maybeSingle(),
      supabase.rpc('camp_contents', { p_game_id: gameId }),
    ])
    setOpen(!!camp?.open)
    setItems(contents ?? [])
    setLoaded(true)
  }, [gameId])

  useEffect(() => {
    if (!gameId) return
    reload()
    const channel = supabase
      .channel(`camp-${gameId}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'camps', filter: `game_id=eq.${gameId}` }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'camp_items', filter: `game_id=eq.${gameId}` }, reload)
      .subscribe()
    const interval = setInterval(reload, 15000) // Absicherung, falls die Live-Verbindung schläft
    window.addEventListener('dnd:game-log', reload)
    window.addEventListener('dnd:inventory-changed', reload)
    return () => {
      clearInterval(interval)
      window.removeEventListener('dnd:game-log', reload)
      window.removeEventListener('dnd:inventory-changed', reload)
      supabase.removeChannel(channel)
    }
  }, [gameId, reload])

  return { open, items, loaded, reload }
}

/** Andere Anzeigen (Inventar, Rastplatz) sollen neu laden */
export const inventoryChanged = () => window.dispatchEvent(new Event('dnd:inventory-changed'))
