// Kleiner Hinweis, dass man in dieser Runde der Spielleiter ist (schlicht, nimmt wenig Platz)
export default function GameMasterBanner({ children }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border-l-2 border-amber-500 bg-amber-950/20 px-3 py-2 text-sm text-amber-100/80">
      <span aria-hidden>📜</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
