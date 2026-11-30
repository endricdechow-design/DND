import { useEffect } from 'react'
import { NavLink, matchPath, useLocation } from 'react-router'
import { lastGameId, useRoundTabs } from '../lib/roundTabs'

/**
 * Feste Leiste am unteren Rand (nur am Handy) – auf jeder Seite:
 * in einer Runde deren Bereiche, sonst Start · Letzte Runde · Kompendium · Werkstatt.
 */
export default function BottomNav() {
  const { pathname } = useLocation()
  const gameId = matchPath('/runde/:gameId/*', pathname)?.params.gameId ?? null
  const roundTabs = useRoundTabs(gameId)

  // Schwebende Knöpfe (Feedback, Einblendungen) rutschen über die Leiste
  useEffect(() => {
    document.body.dataset.bottomNav = '1'
    return () => {
      delete document.body.dataset.bottomNav
    }
  }, [])

  const last = gameId ? null : lastGameId()
  const tabs = gameId
    ? [{ to: '/', label: 'Runden', icon: '🏠', end: true }, ...roundTabs.filter((t) => !t.desktopOnly)]
    : [
        { to: '/', label: 'Start', icon: '🏠', end: true },
        ...(last ? [{ to: `/runde/${last}`, label: 'Letzte Runde', short: 'Runde', icon: '🏰', end: false }] : []),
        { to: '/kompendium', label: 'Kompendium', icon: '📖', end: true },
        { to: '/werkstatt', label: 'Werkstatt', icon: '🛠️', end: false },
      ]

  return (
    <nav
      className="bottom-nav fixed inset-x-0 bottom-0 z-40 border-t border-amber-900/40 bg-stone-950 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgb(0_0_0/0.5)] sm:hidden"
      aria-label="Hauptnavigation"
    >
      <div className="mx-auto flex max-w-md">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 px-1 pb-1.5 pt-1.5 text-[11px] font-medium transition ${
                isActive ? 'text-amber-300' : 'text-stone-500 active:text-stone-300'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className={`flex h-7 w-12 items-center justify-center rounded-full text-xl transition ${isActive ? 'bg-amber-500/20' : ''}`} aria-hidden>
                  {tab.icon}
                </span>
                <span className="truncate">{tab.short ?? tab.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
