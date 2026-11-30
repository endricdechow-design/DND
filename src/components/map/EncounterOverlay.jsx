import { useState } from 'react'
import { createPortal } from 'react-dom'
import EncounterEditor from './EncounterEditor'

/** Großes Fenster für Begegnungen einer Karte (Werkstatt) */
export default function EncounterOverlay({ title, encounters: initial, onSave, onClose }) {
  const [encounters, setEncounters] = useState(initial ?? [])
  return createPortal(
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-stone-950/95 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="mx-auto max-w-2xl space-y-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="title text-2xl">⚔️ Begegnungen</h2>
            <p className="text-sm text-stone-400">{title} – im Spiel stellst du sie mit einem Tipp auf die Karte.</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={onClose}>Abbrechen</button>
            <button type="button" className="btn-primary" onClick={() => onSave(encounters)}>✓ Übernehmen</button>
          </div>
        </div>
        <EncounterEditor encounters={encounters} onChange={setEncounters} />
      </div>
    </div>,
    document.body
  )
}
