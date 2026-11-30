import { useEffect } from 'react'
import { NavLink } from 'react-router'
import { rememberGame, useRoundTabs } from '../lib/roundTabs'

/**
 * Schnellnavigation innerhalb einer Runde (am PC oben auf der Seite).
 * Am Handy übernimmt die feste Leiste unten (BottomNav im Layout) – überall gleich.
 */
export default function GameNav({ gameId }) {
  const tabs = useRoundTabs(gameId)

  // Für „Letzte Runde“ in der unteren Leiste merken
  useEffect(() => rememberGame(gameId), [gameId])

  return (
    <nav className="hidden flex-wrap items-center gap-2 sm:flex" aria-label="Bereiche der Runde">
      <NavLink to="/" className="rounded-full px-3 py-2 text-sm text-stone-500 transition hover:text-amber-200" title="Alle Runden">
        ← Runden
      </NavLink>
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `rounded-full border px-4 py-2 text-sm font-medium transition ${
              isActive
                ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                : 'border-stone-700 bg-stone-950/40 text-stone-300 hover:border-amber-600 hover:text-amber-200'
            }`
          }
        >
          <span aria-hidden>{tab.icon}</span> {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
