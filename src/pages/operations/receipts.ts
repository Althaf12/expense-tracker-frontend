import { uploadReceipt } from '../../api'
import type { AttachmentKind, Receipt } from '../../types/app'
import { compressImage, RECEIPT_MAX_BYTES } from '../../utils/image'

/** Shrinks a photo, checks the size, then uploads it. Throws with a message a person can act on. */
export async function attachReceipt(userId: string, expenseId: number | string, file: File, kind: AttachmentKind = 'RECEIPT'): Promise<Receipt> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf && !file.type.startsWith('image/')) throw new Error('Attach a photo or a PDF.')
  const blob = isPdf ? file : await compressImage(file)
  if (blob.size > RECEIPT_MAX_BYTES) {
    throw new Error(isPdf ? 'This PDF is over 1 MB. Attach a photo of it instead.' : 'This photo is still over 1 MB after shrinking it.')
  }
  const name = isPdf ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg'
  return uploadReceipt(userId, expenseId, blob, name, kind)
}
