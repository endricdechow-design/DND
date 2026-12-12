import ItemActions from './ItemActions'
import { displayType, rarity } from '../../data/library'
import { formatPrice } from '../../lib/money'

/**
 * Detailansicht eines Eintrags (für Spieler und als Vorschau).
 * canUse: Gegenstand liegt im eigenen Inventar → Knöpfe (verbrauchen/gebraucht, geben, Rastplatz)
 * onUsed(text): nach einer dieser Aktionen (Text = kurze Erfolgsmeldung)
 * groupOnly: Spieler sieht einen Gegenstand, der nur "für alle freigeschaltet" ist (gehört niemandem)
 */
export default function LibraryViewer({ item, quantity = 1, used = 0, canUse = false, onUsed, groupOnly = false }) {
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
          {quantity > 1 && <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-200">Anzahl: {quantity}</span>}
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

      {groupOnly && item.type === 'item' && (
        <p className="rounded-lg border border-stone-700 bg-stone-950/50 px-4 py-3 text-sm text-stone-400">
          👥 Diesen Gegenstand hat der Spielleiter für die ganze Gruppe freigeschaltet – er liegt in niemandes Inventar.
          Damit du ihn <b className="text-stone-200">benutzen</b> kannst, muss der Spielleiter ihn dir über „🎁 Geben“ zuteilen.
        </p>
      )}

      {canUse && item.type === 'item' && (
        <ItemActions item={item} quantity={quantity} used={used} gameId={item.game_id} onDone={onUsed} />
      )}
    </div>
  )
}
