/** Receipt photos are shrunk in the browser before upload: at most 1600 px on the long side, JPEG at 0.75. */
export const RECEIPT_MAX_SIDE = 1600
export const RECEIPT_QUALITY = 0.75
export const RECEIPT_MAX_BYTES = 1024 * 1024

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const long = Math.max(width, height)
  if (long <= max) return { width, height }
  const scale = max / long
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export function shouldCompress(type: string): boolean {
  return type.startsWith('image/')
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('This photo could not be read. Try a JPEG or PNG.'))
    }
    img.src = url
  })
}

/** A smaller JPEG for photos; PDFs and anything else come back unchanged. */
export async function compressImage(file: File): Promise<Blob> {
  if (!shouldCompress(file.type)) return file
  const img = await loadImage(file)
  const size = fitWithin(img.naturalWidth, img.naturalHeight, RECEIPT_MAX_SIDE)
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  // JPEG has no transparency: paint white first so transparent PNGs do not turn black
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, size.width, size.height)
  ctx.drawImage(img, 0, 0, size.width, size.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', RECEIPT_QUALITY))
  if (!blob) return file
  return blob.size < file.size ? blob : file
}
