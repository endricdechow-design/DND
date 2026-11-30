import { Link } from 'react-router'

/**
 * Schmale Listenzeile (wie in einer Kontaktliste): Symbol/Bild · Titel + Untertitel · rechts etwas.
 * Mit `to` ein Link, mit `onClick` ein Knopf, sonst nur Anzeige.
 * Mehrere Zeilen in <List> verpacken.
 */
export default function ListRow({ icon, title, subtitle, right, to, onClick, highlight = false, children }) {
  const content = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-stone-100">{title}</span>
        {subtitle && <span className={`block truncate text-xs ${highlight ? 'text-emerald-300' : 'text-stone-500'}`}>{subtitle}</span>}
        {children}
      </span>
      {right ?? ((to || onClick) && <span className="text-stone-600" aria-hidden>›</span>)}
    </>
  )
  const cls = 'flex w-full items-center gap-3 px-4 py-3 text-left transition'
  if (to) return <Link to={to} className={`${cls} hover:bg-stone-800/60`}>{content}</Link>
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} hover:bg-stone-800/60`}>{content}</button>
  return <div className={cls}>{content}</div>
}

/** Rahmen für mehrere ListRows */
export function List({ children, className = '' }) {
  return <ul className={`divide-y divide-stone-800 overflow-hidden rounded-xl border border-stone-800 bg-stone-900/60 ${className}`}>{children}</ul>
}

/** Rundes Symbol für ListRows ohne Bild */
export function RowIcon({ children, tone = 'stone' }) {
  const tones = { stone: 'bg-stone-800', amber: 'bg-amber-900/50', violet: 'bg-violet-900/50', emerald: 'bg-emerald-900/50' }
  return (
    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg ${tones[tone] ?? tones.stone}`} aria-hidden>
      {children}
    </span>
  )
}
