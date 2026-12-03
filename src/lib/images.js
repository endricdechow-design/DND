import { supabase } from './supabase'

const MAX_FILE_SIZE = 15 * 1024 * 1024 // vor dem Verkleinern: max. 15 MB

/**
 * Verkleinert ein Bild auf höchstens maxSize × maxSize Pixel (als WebP),
 * damit Uploads schnell gehen und wenig Speicher brauchen.
 */
export async function resizeImage(file, maxSize = 512) {
  if (!file.type.startsWith('image/')) throw new Error('Bitte wähle eine Bilddatei aus (JPG, PNG, WebP …).')
  if (file.size > MAX_FILE_SIZE) throw new Error('Das Bild ist zu groß (max. 15 MB).')

  const canvas = await drawScaled(file, maxSize)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Das Bild konnte nicht verarbeitet werden.'))),
      'image/webp',
      0.85
    )
  })
}

const UNREADABLE =
  'Dieses Bild kann das Gerät nicht öffnen – meist ist es extrem groß (sehr viele Pixel) oder kein echtes JPG/PNG. ' +
  'Tipp: Bild vorher verkleinern (z. B. auf 4000 Pixel Breite) oder am Laptop hochladen.'

/**
 * Bild öffnen und verkleinert auf ein Canvas zeichnen.
 * Handys scheitern bei riesigen Bildern (z. B. 10.000 × 10.000 Pixel) gern am
 * vollen Öffnen – deshalb mehrere Wege nacheinander, vom schnellsten zum sparsamsten.
 */
async function drawScaled(file, maxSize) {
  const toCanvas = (source, w, h) => {
    const scale = Math.min(1, maxSize / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas
  }

  // 1) Normaler Weg
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = toCanvas(bitmap, bitmap.width, bitmap.height)
    bitmap.close?.()
    return canvas
  } catch {
    // weiter mit Weg 2
  }

  // 2) Über ein <img> öffnen (Größe lesen) und direkt verkleinert entpacken lassen
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error(UNREADABLE))
      el.src = url
    })
    const w = img.naturalWidth
    const h = img.naturalHeight
    if (!w || !h) throw new Error(UNREADABLE)
    const scale = Math.min(1, maxSize / Math.max(w, h))
    try {
      const bitmap = await createImageBitmap(file, {
        resizeWidth: Math.max(1, Math.round(w * scale)),
        resizeHeight: Math.max(1, Math.round(h * scale)),
        resizeQuality: 'high',
      })
      const canvas = toCanvas(bitmap, bitmap.width, bitmap.height)
      bitmap.close?.()
      return canvas
    } catch {
      // 3) Letzter Versuch: das <img> direkt zeichnen
      try {
        return toCanvas(img, w, h)
      } catch {
        throw new Error(UNREADABLE)
      }
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Bild verkleinern, hochladen und die öffentliche Adresse zurückgeben */
export async function uploadImage({ bucket, pathWithoutExtension, file, maxSize }) {
  const blob = await resizeImage(file, maxSize)
  const extension = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : 'png'
  const path = `${pathWithoutExtension}.${extension}`
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: blob.type })
  if (error) throw error
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

/** Bild anhand seiner öffentlichen Adresse löschen (Fehler werden ignoriert – nur Aufräumen) */
export async function removeImage(bucket, publicUrl) {
  const marker = `/object/public/${bucket}/`
  const index = publicUrl?.indexOf(marker) ?? -1
  if (index === -1) return
  const path = decodeURIComponent(publicUrl.slice(index + marker.length))
  await supabase.storage.from(bucket).remove([path])
}
