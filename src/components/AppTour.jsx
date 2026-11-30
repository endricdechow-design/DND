import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { TOUR_STEPS } from '../data/tour'

const SEEN_KEY = 'dnd:tour-seen'

/** Rundgang von überall öffnen: openTour() */
// oxlint-disable-next-line react/only-export-components
export const openTour = () => window.dispatchEvent(new Event('dnd:tour'))

/**
 * App-Rundgang als Bildergeschichte. Öffnet sich beim allerersten Besuch von selbst,
 * danach über „❓“ oben rechts oder das Profil-Menü.
 */
export default function AppTour() {
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState(null) // null = Auswahl, 'player' | 'gm'
  const [index, setIndex] = useState(0)
  const touch = useRef(null)

  // Öffnen auf Zuruf + beim ersten Besuch automatisch
  useEffect(() => {
    const show = () => {
      setRole(null)
      setIndex(0)
      setOpen(true)
    }
    window.addEventListener('dnd:tour', show)
    let seen = true
    try {
      seen = Boolean(localStorage.getItem(SEEN_KEY))
    } catch {
      seen = true // ohne Speicher lieber nicht jedes Mal öffnen
    }
    if (!seen) show()
    return () => window.removeEventListener('dnd:tour', show)
  }, [])

  // Spieler: nur die allgemeinen Seiten; Spielleiter: alle (Reihenfolge wie in data/tour.js)
  const list = role ? TOUR_STEPS.filter((s) => s.for === 'all' || role === 'gm') : []
  const step = list[index]
  const last = index === list.length - 1

  function close() {
    setOpen(false)
    try {
      localStorage.setItem(SEEN_KEY, '1')
    } catch {
      // egal
    }
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape') close()
      if (!role) return
      if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, list.length - 1))
      if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0))
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  })

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-label="App-Rundgang">
      <div
        className="confirm-pop relative flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-amber-800/60 bg-gradient-to-b from-stone-900 to-stone-950 shadow-2xl shadow-black"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current == null || !role) return
          const dx = e.changedTouches[0].clientX - touch.current
          if (dx < -50) setIndex((i) => Math.min(i + 1, list.length - 1))
          if (dx > 50) setIndex((i) => Math.max(i - 1, 0))
          touch.current = null
        }}
      >
        <button type="button" onClick={close} className="absolute right-3 top-3 z-10 rounded-full bg-stone-950/70 px-2.5 py-1 text-stone-400 hover:text-stone-100" aria-label="Rundgang schließen">
          ✕
        </button>

        {!role ? (
          // ---------- Auswahl ----------
          <div className="space-y-5 p-6 text-center">
            <p className="text-6xl" aria-hidden>🐉</p>
            <div>
              <h2 className="title text-2xl">Kurzer Rundgang durch die App</h2>
              <p className="mt-1 text-sm text-stone-400">In 2 Minuten weißt du, wo alles ist. Wie spielst du?</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" className="rounded-xl border border-violet-700 bg-violet-950/40 p-4 transition hover:border-violet-400" onClick={() => setRole('player')}>
                <span className="block text-3xl" aria-hidden>🗡️</span>
                <span className="mt-1 block font-display text-lg font-bold text-violet-100">Ich spiele</span>
                <span className="block text-xs text-stone-400">Held, Bogen, Inventar, Karte</span>
              </button>
              <button type="button" className="rounded-xl border border-amber-700 bg-amber-950/30 p-4 transition hover:border-amber-400" onClick={() => setRole('gm')}>
                <span className="block text-3xl" aria-hidden>📜</span>
                <span className="mt-1 block font-display text-lg font-bold text-amber-100">Ich leite</span>
                <span className="block text-xs text-stone-400">alles für Spieler + Spielleiter-Werkzeuge</span>
              </button>
            </div>
            <button type="button" className="text-sm text-stone-500 hover:text-stone-300" onClick={close}>Später ansehen</button>
          </div>
        ) : (
          // ---------- Seite ----------
          <>
            {step.image ? (
              <div className="flex shrink-0 justify-center bg-black/40 px-4 pt-4">
                <img
                  key={step.image}
                  src={`/tour/${step.image}.jpg`}
                  alt=""
                  className="max-h-[38vh] w-auto rounded-t-xl border border-b-0 border-stone-700 object-contain object-top shadow-xl sm:max-h-[42vh]"
                />
              </div>
            ) : (
              <div className="flex shrink-0 items-center justify-center bg-gradient-to-b from-amber-950/40 to-transparent py-8 text-7xl" aria-hidden>
                {step.icon}
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-500/80">
                {step.for === 'gm' ? 'Spielleiter · ' : ''}Schritt {index + 1} von {list.length}
              </p>
              <h2 className="title mt-1 text-2xl">
                {step.image && <span aria-hidden>{step.icon} </span>}
                {step.title}
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-stone-300">
                {step.points.map((p) => (
                  <li key={p} className="flex gap-2">
                    <span className="mt-0.5 text-amber-500" aria-hidden>▸</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="shrink-0 border-t border-stone-800 p-3">
              <div className="mb-3 flex justify-center gap-1.5" aria-hidden>
                {list.map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    tabIndex={-1}
                    onClick={() => setIndex(i)}
                    className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-amber-400' : 'w-1.5 bg-stone-700'}`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn-ghost justify-center py-2.5" onClick={() => (index ? setIndex(index - 1) : setRole(null))}>
                  ← Zurück
                </button>
                <button type="button" className="btn-primary" onClick={() => (last ? close() : setIndex(index + 1))}>
                  {last ? "Los geht's 🎲" : 'Weiter →'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  )
}
