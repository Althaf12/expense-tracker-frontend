/** Shared by both apps' engines: numbers said in words, and names that were heard slightly wrong. Change both copies. */

const ONES: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
}
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 }
const SCALES: Record<string, number> = {
  hundred: 100, thousand: 1000, lakh: 100_000, lakhs: 100_000, lac: 100_000, lacs: 100_000, million: 1_000_000,
  crore: 10_000_000, crores: 10_000_000,
}

/** Any number word, for use inside a regular expression */
export const NUMBER_WORD = `(?:${[...Object.keys(ONES), ...Object.keys(TENS)].sort((a, b) => b.length - a.length).join('|')})`

/**
 * Reads the number that starts at words[at]: "two hundred and fifty", "1.5 lakh", "2 thousand 500", and the
 * short way of saying hundreds, "two fifty". Returns its value and how many words it took, or null.
 */
function readNumber(words: string[], at: number): { value: number; length: number } | null {
  let total = 0
  let current: number | null = null
  let last: 'digits' | 'one' | 'teen' | 'tens' | 'scale' | null = null
  let i = at
  for (; i < words.length; i++) {
    const word = words[i].toLowerCase()
    if (word === 'and' && last === 'scale' && i + 1 < words.length && isNumberWord(words[i + 1])) continue
    if (word === 'a' && last === null && SCALES[words[i + 1]?.toLowerCase()]) continue
    if (/^\d+(?:\.\d+)?$/.test(word)) {
      if (current !== null && last !== 'scale') break
      current = (current ?? 0) + Number(word)
      last = 'digits'
    } else if (word in ONES) {
      const n = ONES[word]
      if (current === null || last === 'scale' || (last === 'tens' && n > 0 && n < 10)) current = (current ?? 0) + n
      else if (last === 'one' && n >= 10) current = current * 100 + n
      else break
      last = n < 10 ? 'one' : 'teen'
    } else if (word in TENS) {
      if (current === null || last === 'scale') current = (current ?? 0) + TENS[word]
      else if (last === 'one' && current > 0 && current < 10) current = current * 100 + TENS[word]
      else break
      last = 'tens'
    } else if (word in SCALES) {
      const scale = SCALES[word]
      if (scale === 100) current = (current ?? 1) * 100
      else {
        if (total > 0 && current === null) break
        total += (current ?? 1) * scale
        current = null
      }
      last = 'scale'
    } else break
  }
  if (last === null) return null
  return { value: Math.round((total + (current ?? 0)) * 100) / 100, length: i - at }
}

const isNumberWord = (word: string) => {
  const w = word.toLowerCase()
  return w in ONES || w in TENS || w in SCALES || /^\d+(?:\.\d+)?$/.test(w)
}

/**
 * "two hundred and fifty rupees" becomes "250 rupees". A small number on its own ("one coffee") stays a word
 * unless keepSmall is off.
 */
export function numbersToDigits(text: string, keepSmall = true): string {
  const words = text.replace(/(\d),(?=\d)/g, '$1').replace(/(\d)k\b/gi, '$1 thousand').split(/\s+/)
  const out: string[] = []
  for (let i = 0; i < words.length; ) {
    // A comma or full stop after a word ends the number, and stays
    const tail = /[,.;]$/
    let end = i
    while (end < words.length && !tail.test(words[end])) end++
    const slice = words.slice(i, Math.min(end + 1, words.length)).map((w) => w.replace(tail, ''))
    const found = readNumber(slice, 0)
    const small = found && found.length === 1 && slice[0].toLowerCase() in ONES && found.value < 10
    if (!found || (small && keepSmall && !/^(?:rupees?|rs|bucks)$/i.test(slice[1] ?? ''))) {
      out.push(words[i++])
      continue
    }
    const lastWord = words[i + found.length - 1]
    out.push(String(found.value) + (tail.exec(lastWord)?.[0] ?? ''))
    i += found.length
  }
  return out.join(' ')
}

const plain = (s: string) => s.toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** 1 for the same text, 0 for nothing in common: the share of letters that need no change */
export function likeness(a: string, b: string): number {
  const s = plain(a).replace(/ /g, '')
  const t = plain(b).replace(/ /g, '')
  if (!s || !t) return 0
  let row = Array.from({ length: t.length + 1 }, (_, i) => i)
  for (let i = 1; i <= s.length; i++) {
    const next = [i]
    for (let j = 1; j <= t.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1))
    }
    row = next
  }
  return 1 - row[t.length] / Math.max(s.length, t.length)
}

/** The known name that was most likely said: "eternity" finds "Eternivity". null when none is close. */
export function closest(said: string, known: readonly string[], least = 0.74): string | null {
  let best: string | null = null
  let score = 0
  for (const name of known) {
    const like = likeness(said, name)
    if (like > score) {
      best = name
      score = like
    }
  }
  return score >= least ? best : null
}

export const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
