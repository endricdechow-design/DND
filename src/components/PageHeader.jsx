/**
 * Einheitlicher, schlichter Seitenkopf (wie Startseite und Lobby):
 * kleine Zeile darüber, Titel, kurzer Untertitel, Knöpfe rechts bzw. darunter.
 */
export default function PageHeader({ icon, eyebrow, title, subtitle, children }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-500/80">{eyebrow}</p>}
        <h1 className="title mt-0.5 break-words text-3xl">
          {icon && <span aria-hidden>{icon} </span>}
          {title}
        </h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-stone-400">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  )
}
