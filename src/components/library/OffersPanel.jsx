import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { translateError } from '../../lib/errors'
import { inventoryChanged } from '../../lib/useCamp'

/**
 * Gegenstände, die Mitspieler mir geben wollen (annehmen/ablehnen),
 * und meine eigenen offenen Angebote (zurückziehen). Live.
 */
export default function OffersPanel({ gameId }) {
  const { profile } = useAuth()
  const [offers, setOffers] = useState([])
  const [names, setNames] = useState({})
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    const [{ data }, { data: cards }] = await Promise.all([
      supabase.from('item_offers').select('*').eq('game_id', gameId).eq('status', 'pending')
        .or(`from_user.eq.${profile.id},to_user.eq.${profile.id}`).order('created_at'),
      supabase.from('party_cards').select('user_id, name').eq('game_id', gameId),
    ])
    setOffers(data ?? [])
    setNames(Object.fromEntries((cards ?? []).map((c) => [c.user_id, c.name])))
  }, [gameId, profile.id])

  useEffect(() => {
    load()
    const channel = supabase
      .channel(`offers-${profile.id}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'item_offers', filter: `to_user=eq.${profile.id}` }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'item_offers', filter: `from_user=eq.${profile.id}` }, load)
      .subscribe()
    const interval = setInterval(load, 15000)
    window.addEventListener('dnd:game-log', load)
    window.addEventListener('dnd:inventory-changed', load)
    return () => {
      clearInterval(interval)
      window.removeEventListener('dnd:game-log', load)
      window.removeEventListener('dnd:inventory-changed', load)
      supabase.removeChannel(channel)
    }
  }, [load, profile.id])

  async function act(offer, fn, args, text) {
    setBusy(offer.id)
    setError('')
    const { error } = await supabase.rpc(fn, args)
    setBusy(null)
    if (error) return setError(translateError(error.message))
    setNotice(text)
    inventoryChanged()
    load()
  }

  const incoming = offers.filter((o) => o.to_user === profile.id)
  const outgoing = offers.filter((o) => o.from_user === profile.id)
  if (!incoming.length && !outgoing.length && !notice && !error) return null
  const label = (o) => `„${o.item_name}“${o.quantity > 1 ? ` ×${o.quantity}` : ''}`

  return (
    <div className="space-y-2">
      {error && <p className="alert-error">{error}</p>}
      {notice && <p className="alert-info">{notice}</p>}
      {incoming.map((o) => (
        <div key={o.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-violet-700/70 bg-violet-950/30 px-3 py-2.5">
          <p className="min-w-0 basis-full text-sm text-stone-200 sm:basis-0 sm:flex-1">
            🤝 <b className="text-violet-200">{names[o.from_user] ?? 'Ein Mitspieler'}</b> möchte dir <b className="text-amber-200">{label(o)}</b> geben.
          </p>
          <div className="flex w-full gap-2 sm:w-auto [&>button]:flex-1 sm:[&>button]:flex-none">
            <button type="button" className="btn-ghost px-3 py-1.5 text-sm" disabled={busy === o.id}
              onClick={() => act(o, 'answer_item_offer', { p_offer_id: o.id, p_accept: false }, `${label(o)} abgelehnt – es geht zurück.`)}>
              Ablehnen
            </button>
            <button type="button" className="btn-primary px-3 py-1.5 text-sm" disabled={busy === o.id}
              onClick={() => act(o, 'answer_item_offer', { p_offer_id: o.id, p_accept: true }, `🎒 ${label(o)} ist jetzt in deinem Inventar.`)}>
              ✓ Annehmen
            </button>
          </div>
        </div>
      ))}
      {outgoing.map((o) => (
        <div key={o.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-stone-700 px-3 py-2 text-sm">
          <p className="min-w-0 flex-1 text-stone-400">
            ⏳ {label(o)} an <b className="text-stone-200">{names[o.to_user] ?? 'Mitspieler'}</b> – wartet auf Annahme
          </p>
          <button type="button" className="btn-ghost px-3 py-1 text-sm" disabled={busy === o.id}
            onClick={() => act(o, 'cancel_item_offer', { p_offer_id: o.id }, `${label(o)} zurückgeholt.`)}>
            Zurückholen
          </button>
        </div>
      ))}
    </div>
  )
}
