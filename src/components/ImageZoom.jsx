import { useEffect } from 'react'
import { createPortal } from 'react-dom'

/** Bild groß über allem anzeigen – antippen oder Esc schließt */
export default function ImageZoom({ src, alt = '', onClose }) {
  useEffect(() => {
    // Esc schließt nur das Bild, nicht auch noch das Fenster darunter
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-label={alt || 'Bild'}
    >
      <img src={src} alt={alt} className="max-h-[85vh] w-full max-w-lg rounded-2xl border border-stone-700 object-contain shadow-2xl" />
      <button type="button" className="absolute right-4 top-4 rounded-full bg-stone-900/80 px-3 py-1.5 text-stone-200" aria-label="Schließen">✕</button>
    </div>,
    document.body
  )
}
