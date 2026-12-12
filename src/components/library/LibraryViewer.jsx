import { useState } from 'react'
import ItemActions from './ItemActions'
import NumberField from '../NumberField'
import { supabase } from '../../lib/supabase'
import { translateError } from '../../lib/errors'
import { inventoryChanged } from '../../lib/useCamp'
import { displayType, rarity } from '../../data/library'
import { formatPrice } from '../../lib/money'

/**
 * Detailansicht eines Eintrags (für Spieler und als Vorschau).
 * canUse: Gegenstand liegt im eigenen Inventar → Knöpfe (verbrauchen/gebraucht, geben, Rastplatz)
 * onUsed(text): nach einer dieser Aktionen (Text = kurze Erfolgsmeldung)
 * groupTake: Gegenstand liegt im Gruppeninventar („für alle freigeschaltet“) → Spieler kann sich etwas nehmen
 */
export default function LibraryViewer({ item, quantity = 1, used = 0, canUse = false, onUsed, groupTake = false }) {
  const type = displayType(item)
  const r = item.type === 'item' ? rarity(item.data?.rarity) : null

  return (
    <div className="space-y-4">
      <div className="pr-8">
        <p className="text-sm text-stone-500">
          {type.icon} {type.name}
          {r && <span className={`ml-1 ${r.color}`}>· {r.name}</span>}
        </p>
        <h2 className="title break-words text-2xl sm:text-3xl">{item.name}</h2>
        <div className="mt-1 flex flex-wrap gap-2 text-sm">
          {item.data?.stat && <span className="rounded bg-stone-800 px-2 py-0.5 text-amber-200">{item.data.stat}</span>}
          {quantity > 1 && <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-200">{groupTake ? 'In deinem Inventar' : 'Anzahl'}: {quantity}</span>}
          {item.data?.weight > 0 && (
            <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-300">
              ⚖️ {String(item.data.weight).replace('.', ',')} kg{quantity > 1 ? ' pro Stück' : ''}
            </span>
          )}
          {item.data?.price > 0 && (
            <span className="rounded bg-stone-800 px-2 py-0.5 text-yellow-200">
              💰 {formatPrice(item.data.price)}{quantity > 1 ? ' pro Stück' : ''}
            </span>
          )}
        </div>
        {item.type === 'effect' && item.data?.duration && <p className="text-sm text-amber-300">⏳ Dauer: {item.data.duration}</p>}
      </div>
      {item.image_url && (
        <div className="space-y-1">
          <img src={item.image_url} alt={item.name} className="max-h-[60vh] w-full rounded-xl bg-stone-900 object-contain" />
          <a href={item.image_url} target="_blank" rel="noreferrer" className="text-sm text-amber-400 hover:text-amber-300">
            🔍 In voller Größe öffnen
          </a>
        </div>
      )}
      {item.description ? (
        <p className="whitespace-pre-wrap text-stone-300">{item.description}</p>
      ) : (
        !item.image_url && <p className="text-sm text-stone-500">Keine Beschreibung.</p>
      )}

      {groupTake && item.type === 'item' && <GroupTake item={item} onDone={onUsed} />}

      {canUse && item.type === 'item' && (
        <ItemActions item={item} quantity={quantity} used={used} gameId={item.game_id} onDone={onUsed} />
      )}
    </div>
  )
}

// Aus dem Gruppeninventar nehmen (ohne Spielleiter)
function GroupTake({ item, onDone }) {
  const stock = item.group_quantity ?? 1
  const [count, setCount] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function take() {
    setBusy(true)
    setError('')
    const { error } = await supabase.rpc('take_group_item', { p_item_id: item.id, p_quantity: count })
    setBusy(false)
    if (error) return setError(translateError(error.message))
    inventoryChanged()
    onDone?.(`🎒 „${item.name}“${count > 1 ? ` ×${count}` : ''} aus dem Gruppeninventar genommen – jetzt in deinem Inventar.`)
  }

  return (
    <div className="space-y-3 rounded-xl border border-emerald-800/60 bg-emerald-950/20 p-4">
      <p className="text-sm text-stone-300">
        👥 Liegt im <b className="text-emerald-200">Gruppeninventar</b>{stock > 1 ? ` – noch ${stock} Stück` : ''}. Jeder darf sich etwas nehmen.
      </p>
      {error && <p className="alert-error">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {stock > 1 && (
          <>
            <label htmlFor="groupTakeQty" className="text-sm text-stone-400">Anzahl</label>
            <NumberField id="groupTakeQty" className="input w-24 py-2 text-center" value={count} onChange={setCount} min={1} max={stock} />
          </>
        )}
        <button type="button" className="btn-primary flex-1 whitespace-nowrap sm:flex-none" onClick={take} disabled={busy}>
          {busy ? 'Nehme …' : '🎒 Ins Inventar nehmen'}
        </button>
      </div>
    </div>
  )
}
