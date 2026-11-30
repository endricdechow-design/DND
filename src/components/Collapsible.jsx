import { useState } from 'react'

/**
 * Aufklappbarer Bereich (Karte mit Überschrift). Startet zugeklappt,
 * außer forceOpen (z. B. während einer Suche) oder defaultOpen ist gesetzt.
 */
export default function Collapsible({ title, count, hint, defaultOpen = false, forceOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen)
  const isOpen = forceOpen || open
  return (
    <section className="overflow-hidden rounded-xl border border-stone-800 bg-stone-900/60">
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-800/60"
      >
        <span className="min-w-0 flex-1">
          <span className="font-semibold text-stone-100">{title}</span>
          {count != null && <span className="ml-2 rounded-full bg-stone-800 px-2 py-0.5 text-xs font-semibold text-stone-300">{count}</span>}
          {hint && <span className="block text-sm text-stone-500">{hint}</span>}
        </span>
        <span className={`text-xl text-stone-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden>⌄</span>
      </button>
      {isOpen && <div className="border-t border-stone-800 p-4">{children}</div>}
    </section>
  )
}
