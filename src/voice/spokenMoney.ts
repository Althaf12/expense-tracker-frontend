import { matchCategory } from './guessCategory'
import { capitalise, NUMBER_WORD, numbersToDigits } from './spokenText'

/**
 * The built-in engine that turns a spoken sentence into expenses and income. It is a set of rules that runs in the
 * page: no server, no AI service. "Spent 250 on groceries and 100 on auto yesterday" gives two expenses, both dated
 * yesterday. An amount, a name or a category that was not said is left empty, for the caller to ask about.
 */

export type EntryKind = 'expense' | 'income'

export interface SpokenEntry {
  kind: EntryKind
  /** What it was for, or where the income came from; empty when not said */
  name: string
  amount: number | null
  /** YYYY-MM-DD; today when no day was said */
  date: string
  dateSaid: boolean
  /** One of the user's categories, if they named it */
  category: string | null
  /** A category they named that does not exist */
  unknownCategory: string | null
}

export interface MoneyContext {
  now?: Date
  /** The page it was said on */
  kind?: EntryKind
  categories?: readonly string[]
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth',
  'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth', 'twenty first', 'twenty second', 'twenty third',
  'twenty fourth', 'twenty fifth', 'twenty sixth', 'twenty seventh', 'twenty eighth', 'twenty ninth', 'thirtieth', 'thirty first']
const ORDINAL = new RegExp(`\\b(${[...ORDINALS].reverse().join('|').replace(/ /g, '[ -]')})\\b(?=\\s+(?:of\\s+)?(?:${MONTH.slice(1, -1)})\\b|\\s*$|\\s+(?:i|we|for|spent|paid)\\b)`, 'gi')

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Each date said is swapped for one of these characters, so its numbers are not taken for money */
const DATE_BASE = 0xe100
const DATE_MARK = /[\uE100-\uE1FF]/
/** Stands where the amount was */
const SUM = '\uE000'

/** Money is recorded after the fact, so a day without a year or week is the last one, not the next. */
function takeDates(text: string, now: Date): { text: string; dates: Date[] } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dates: Date[] = []
  const put = (d: Date) => {
    dates.push(d)
    return ` ${String.fromCharCode(DATE_BASE + dates.length - 1)} `
  }
  const dayOf = (day: number, month: number, year?: number): Date | null => {
    let d = new Date(year ?? today.getFullYear(), month, day)
    if (d.getMonth() !== month) return null
    if (year === undefined && d.getTime() > plusDays(today, 31).getTime()) d = new Date(d.getFullYear() - 1, month, day)
    return d
  }
  let t = text
    .replace(ORDINAL, (w) => `${ORDINALS.indexOf(w.toLowerCase().replace('-', ' ')) + 1}th`)
    // Clock times are not kept: an expense has a day only
    .replace(/\b(?:at|around|about|by)?\s*\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?\s?m\b\.?/gi, ' ')
    .replace(/\b(?:at|around)\s+\d{1,2}(?::\d{2}|\s*o['’]?\s?clock)\b/gi, ' ')

  t = t.replace(/\b(?:the\s+)?day before yesterday\b/gi, () => put(plusDays(today, -2)))
  t = t.replace(/\b(?:the\s+)?day after tomorrow\b/gi, () => put(plusDays(today, 2)))
  t = t.replace(/\byesterday(?:'s)?(?:\s+(?:morning|afternoon|evening|night))?\b|\blast night\b/gi, () => put(plusDays(today, -1)))
  t = t.replace(/\btomorrow(?:\s+(?:morning|afternoon|evening|night))?\b/gi, () => put(plusDays(today, 1)))
  t = t.replace(/\btoday(?:'s)?(?:\s+(?:morning|afternoon|evening|night))?\b|\bthis (?:morning|afternoon|evening)\b|\btonight\b|\bjust now\b|\bright now\b/gi, () => put(today))
  t = t.replace(new RegExp(`\\b(\\d{1,3}|an?|${NUMBER_WORD})\\s+(day|week)s?\\s+(?:ago|back|before)\\b`, 'gi'), (_, n: string, unit: string) => {
    const count = /^an?$/i.test(n) ? 1 : Number(numbersToDigits(n, false))
    return put(plusDays(today, -count * (unit.toLowerCase() === 'week' ? 7 : 1)))
  })
  t = t.replace(new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b(?:,?\\s+(20\\d{2})\\b)?`, 'gi'), (all, day: string, month: string, year?: string) => {
    const d = dayOf(Number(day), MONTHS.indexOf(month.slice(0, 3).toLowerCase()), year ? Number(year) : undefined)
    return d ? put(d) : all
  })
  t = t.replace(new RegExp(`\\b(?:on\\s+)?${MONTH}\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:rupees|rs|bucks|₹))(?:,?\\s+(20\\d{2})\\b)?`, 'gi'), (all, month: string, day: string, year?: string) => {
    const d = dayOf(Number(day), MONTHS.indexOf(month.slice(0, 3).toLowerCase()), year ? Number(year) : undefined)
    return d ? put(d) : all
  })
  t = t.replace(/\b(?:on\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g, (all, day: string, month: string, year?: string) => {
    const d = Number(month) <= 12 ? dayOf(Number(day), Number(month) - 1, year ? Number(year.length === 2 ? `20${year}` : year) : undefined) : null
    return d ? put(d) : all
  })
  t = t.replace(/\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)(?:\s+of this month)?\b/gi, (all, day: string) => {
    const n = Number(day)
    if (n < 1 || n > 31) return all
    let month = new Date(today.getFullYear(), today.getMonth() - (n > today.getDate() ? 1 : 0), 1)
    while (new Date(month.getFullYear(), month.getMonth(), n).getMonth() !== month.getMonth()) month = new Date(month.getFullYear(), month.getMonth() - 1, 1)
    return put(new Date(month.getFullYear(), month.getMonth(), n))
  })
  // "on Monday", "last Friday", or a day at the start or end; "the Sunday market" stays a name
  t = t.replace(new RegExp(`(^\\s*|\\b(?:(?:on|last|this|this past)\\s+)+)(${WEEKDAYS.join('|')})(?:\\s+(?:morning|afternoon|evening|night))?\\b|\\b(${WEEKDAYS.join('|')})(?=[\\s.,]*$)`, 'gi'), (_, lead: string | undefined, a: string | undefined, b: string | undefined) => {
    let back = (today.getDay() - WEEKDAYS.indexOf((a ?? b)!.toLowerCase()) + 7) % 7
    if (back === 0 && /last|past/i.test(lead ?? '')) back = 7
    return put(plusDays(today, -back))
  })
  return { text: t, dates }
}

const UNITS = '(?:kgs?|kilos?|kilograms?|grams?|gms?|g|lit(?:re|er)s?|l|ml|pieces?|pcs|packets?|packs?|bottles?|boxes|dozens?|people|persons?|members|friends|months?|years?|days?|weeks?|hours?|minutes?|nights?|tickets?|items?|plates?|cups?|times|km|percent|%)'
const CURRENCY = '(?:₹|rs\\.?|inr|rupees?|rupay|\\$|€|£)'
const CURRENCY_AFTER = '(?:₹|rs\\b\\.?|inr\\b|rupees?\\b|rupay\\b|bucks\\b|dollars?\\b|/-)'

interface Sum {
  value: number
  at: number
  end: number
  /** 3 has a currency, 2 follows a money word, 1 is a bare number, 0 looks like a count */
  sure: number
}

const BREAK = /[,;\uE200]|\.(?!\d)|\b(?:and|then|also|plus)\b/gi

/** The numbers that are money. A count ("3 shirts for 900") gives way to a surer number near it. */
function findSums(text: string): Sum[] {
  const all: Sum[] = []
  const number = new RegExp(`(${CURRENCY}\\s*)?(\\d+(?:\\.\\d+)?)(?:\\s*(${CURRENCY_AFTER}))?(?:\\s+(?:and\\s+)?(\\d{1,2})\\s+pais[ae])?`, 'gi')
  for (const m of text.matchAll(number)) {
    const value = Number(m[2]) + (m[4] ? Number(m[4]) / 100 : 0)
    const before = text.slice(0, m.index)
    const after = text.slice(m.index + m[0].length)
    if (/[\p{L}\d]$/u.test(before)) continue
    let sure = 1
    if (m[1] || m[3]) sure = 3
    else if (new RegExp(`^\\s*${UNITS}(?![\\p{L}])`, 'iu').test(after) || /^[\p{L}]/u.test(after)) sure = 0
    else if (value < 50 && /^\s+(?!was|is|as|this)[a-z]+s\b/i.test(after)) sure = 0
    else if (/\b(?:spent|paid|gave|for|of|cost|costs|costing|worth|received|earned|got|amount|amount is|is|was|total|me)\s*$/i.test(before)) sure = 2
    else if (value < 10) sure = 0
    if (value > 0) all.push({ value, at: m.index, end: m.index + m[0].length, sure })
  }
  if (all.length < 2) return all

  const cuts = [...text.matchAll(BREAK)].map((m) => m.index)
  const part = (s: Sum) => cuts.filter((c) => c < s.at).length
  const kept = all.filter((s) => {
    const near = all.filter((o) => part(o) === part(s))
    return s.sure > 0 && s.sure === Math.max(...near.map((o) => o.sure))
  })
  return kept.length ? kept : [all.reduce((a, b) => (b.value > a.value ? b : a))]
}

const LEAD_IN = /^[\s,.;]*(?:(?:please|hey|hi|ok|okay|so|um+|uh+|well|and|then|also|plus|now|can you|could you|i want to|i(?:'d| would) like to)[\s,]+)*/i
const COMMAND = /^(?:add|record|note(?: down)?|log|create|enter|put|save|make)\b(?:\s+(?:me|down|in))?(?:\s+(?:an?|the|new|another|one|my|more))*(?:\s+(?:expenses?|incomes?|entry|entries|spending|payment|transaction)\b)*(?:\s*:)?(?:\s+(?:called|named|titled|for|of|as|on|is|from)\b)*/i
const VERB = /\b(?:(?:i|we)(?:'ve| have| had)?\s+)?(?:just\s+|also\s+)?(?:spent|spend|paid|pay|gave|bought|buy|purchased|ordered|got|received|earned|made|credited|deposited|transferred)\b/i

const EXPENSE_SAID = /\b(?:spent|spend|paid(?! me\b| to me\b)|bought|purchased|ordered|gave(?! me\b)|expenses?)\b/i
const INCOME_SAID = /\b(?:incomes?(?! tax)|received|earned|credited|deposited|got paid|paid (?:to )?me|gave me|sent me|refund(?:ed)?|cash ?back)\b/i
const INCOME_NAME = /\b(?:salary|stipend|bonus|freelanc\w*|dividend|commission|pension|interest)\b/i

function kindOf(text: string): EntryKind | null {
  if (INCOME_SAID.test(text)) return 'income'
  if (EXPENSE_SAID.test(text)) return 'expense'
  if (INCOME_NAME.test(text) || new RegExp(`\\bgot\\s+${SUM}\\s+from\\b`, 'i').test(text)) return 'income'
  return null
}

const FRONT = /^(?:(?:incomes?(?! tax)|expenses?|for|on|to|at|of|in|as|from|is|was|were|worth|costs?|costing|by|with|i|we|me|the|a|an|my|our|some|and|also|then|it|it's|that|this|rupees|only|total|amount|around|about|name|called|source|money|cash|entry)(?![\p{L}'-])[\s,.:]*)+/iu
const BACK = /(?:[\s,.:]+(?:for|on|to|at|of|in|as|from|is|was|were|worth|costs?|costing|by|with|me|the|a|an|my|and|also|then|it|that|which|rupees|only|total|amount|around|about|has been|been|got|entry))+$/i

function trimName(s: string): string {
  let t = s.replace(/\s+/g, ' ').trim()
  for (let previous = ''; previous !== t; ) {
    previous = t
    t = t.replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(FRONT, '').replace(BACK, '')
  }
  return /^(?:for|on|to|at|of|in|as|from|is|was|by|with|me|the|a|an|my|and|also|then|it|got|i|we)$/i.test(t) ? '' : t
}

/** What is left around the amount once the verbs are gone: "bought shoes for SUM from Bata" is "shoes from Bata". */
function nameOf(text: string): string {
  const cleaned = text
    .replace(LEAD_IN, '')
    .replace(COMMAND, ' ')
    .replace(/\b(?:the\s+)?(?:amount|price|cost)\s+(?:is|was|of|as)?\s*(?=\uE000)/gi, ' ')
    .replace(/\b(?:name|source)\s+(?:is|as)\b/gi, ' ')
    .replace(VERB, ' ')
    .replace(/\b(?:was |is |got |has been |have been )?(?:credited|deposited|received|paid|spent)\b(?:\s+(?:in|into|to)\s+(?:my\s+|the\s+)?(?:bank\s+)?account)?/gi, ' ')
    .replace(/\bas (?:an? )?(?:expense|income)\b/gi, ' ')
  const [left = '', ...right] = cleaned.split(SUM)
  const before = trimName(left)
  const tail = right.join(' ').replace(/\s+/g, ' ').trim()
  if (!before) return trimName(tail)
  const after = tail.replace(/^(?:on|of|as|and|in|only|rupees)\s+/i, '').replace(BACK, '').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '')
  return trimName(/^(?:for|from|at|to|with|on|in)?$/i.test(after) ? before : `${before} ${after}`)
}

const STOP = `(?=\\s*(?:[,.;\\uE000\\uE100-\\uE1FF]|\\b(?:and|for|on|amount|date|dated|name|at|of|rupees|rs|then|also|\\d)|$))`

/** Takes the category out of the words, if one was named. */
function takeCategory(text: string, categories: readonly string[]): { text: string; category: string | null; unknown: string | null } {
  // "in the food category"
  const first = /(?:^|\s)(?:and\s+)?(?:under|in|into|to|for|with|as)\s+(?:(?:the|my|a)\s+)?((?:(?!(?:under|in|into|the|category|a|my|for|on|to)\b)[\p{L}&'-]+\s+){1,3})category\b(?!\s+(?:is|as|called|named)\b)/iu
  // "category food", "under the category of food"
  const second = new RegExp(`(?:^|\\s|,)(?:(?:and|under|in|into|to|for|with|the|a|its|as)\\s+)*category\\b\\s*:?\\s*(?:(?:is|as|of|called|named|to|should be)\\s+)*([\\p{L}&'-]+(?:\\s+(?:and\\s+|&\\s+)?[\\p{L}&'-]+){0,3}?)${STOP}`, 'iu')
  for (const pattern of [second, first]) {
    const m = pattern.exec(text)
    if (!m) continue
    const said = m[1].trim()
    const found = matchCategory(said, categories)
    return { text: `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`, category: found, unknown: found ? null : capitalise(said) }
  }
  // "under food", when it is one of theirs
  const under = new RegExp(`(?:^|\\s)under\\s+(?:the\\s+)?([\\p{L}&'-]+(?:\\s+(?:and\\s+|&\\s+)?[\\p{L}&'-]+)?)${STOP}`, 'iu').exec(text)
  const found = under && matchCategory(under[1], categories)
  if (under && found) return { text: `${text.slice(0, under.index)} ${text.slice(under.index + under[0].length)}`, category: found, unknown: null }
  return { text, category: null, unknown: null }
}

const NEW_ENTRY = /(?:[,;.]\s*|\b(?:and|then|also|plus)\s+)+(?:(?:i|we)\s+(?:also\s+)?)?(?:also\s+)?(?=(?:spent|paid|bought|purchased|ordered|gave|got|received|earned|add|another)\b)/gi

/** Where one entry ends and the next begins, given the words between their amounts. */
function splitPoint(between: string, amountFirst: boolean): number {
  const verbs = [...between.matchAll(NEW_ENTRY)]
  if (verbs.length) return verbs[verbs.length - 1].index
  const stop = /[.;](?!\d)/.exec(between)
  if (stop) return stop.index
  const breaks = [...between.matchAll(BREAK)]
  if (breaks.length) return amountFirst ? breaks[breaks.length - 1].index : breaks[0].index
  return amountFirst ? between.length : 0
}

/** Every expense and income in what was said. */
export function parseSpokenMoney(said: string, context: MoneyContext = {}): SpokenEntry[] {
  const now = context.now ?? new Date()
  const categories = context.categories ?? []
  if (!said.trim()) return []
  const dated = takeDates(said.replace(/[“”"]/g, ''), now)
  // "Food and Dining" is one name, not two entries
  let text = dated.text
  for (const name of categories) {
    if (!/&|\band\b/i.test(name)) continue
    const parts = name.split(/\s*(?:&|\band\b)\s*/i).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    text = text.replace(new RegExp(`\\b${parts.join('\\s+(?:and|&)\\s+')}\\b`, 'gi'), parts[0])
  }
  text = numbersToDigits(text)

  const sums = findSums(text)
  const parts: { words: string; amount: number | null }[] = []
  if (!sums.length) parts.push({ words: text, amount: null })
  else {
    const amountFirst = !nameOf(text.slice(0, sums[0].at) + SUM)
    let from = 0
    sums.forEach((sum, i) => {
      const next = sums[i + 1]
      const to = next ? sum.end + splitPoint(text.slice(sum.end, next.at), amountFirst) : text.length
      parts.push({ words: `${text.slice(from, sum.at)} ${SUM} ${text.slice(sum.end, to)}`, amount: sum.value })
      from = to
    })
  }

  let kind: EntryKind | null = null
  const entries = parts.map(({ words, amount }) => {
    const mark = DATE_MARK.exec(words)
    const date = mark ? dated.dates[mark[0].charCodeAt(0) - DATE_BASE] : null
    const bare = words.replace(/\b(?:dated?|date is|date as|on)\s*(?=[\uE100-\uE1FF])/gi, ' ').replace(/[\uE100-\uE1FF]/g, ' ')
    const { text: rest, category, unknown } = takeCategory(bare, categories)
    kind = kindOf(rest) ?? kind
    return { kind: kind ?? context.kind ?? 'expense', name: capitalise(nameOf(rest)).slice(0, 100), amount, date, category, unknownCategory: unknown }
  })

  // A day said once is for all of them: "250 on groceries and 100 on auto yesterday"
  return entries
    .map((entry, i) => {
      const date = entry.date ?? entries.slice(0, i).reverse().find((e) => e.date)?.date ?? entries.slice(i + 1).find((e) => e.date)?.date ?? null
      const own = entry.kind === 'income' ? { category: null, unknownCategory: null } : {}
      return { ...entry, ...own, date: isoDate(date ?? now), dateSaid: date !== null }
    })
    .filter((e) => e.amount !== null || e.name || e.category || e.unknownCategory || e.dateSaid)
}

const CORRECTION = /^(?:(?:no|sorry|actually|oh|wait|it's|it is|it was)[\s,]+)*(?:(?:make|change|set|move|put)\s+(?:it|this|that|the (?:amount|date|category|name))?\s*(?:(?:to|for|on|as|under|in)\s+)*)?/i

/**
 * The answer to a question about an entry ("How much was it?"), or a change to it ("make it 300", "yesterday").
 * Returns the entry with the new details, or null when the words are an entry of their own.
 */
export function amendEntry(entry: SpokenEntry, said: string, asked: 'amount' | 'name' | 'category' | null, context: MoneyContext = {}): SpokenEntry | null {
  const categories = context.categories ?? []
  const words = said.trim().replace(/[.?!]+$/, '')
  const correction = CORRECTION.exec(words)![0]
  const answer = words.slice(correction.length).trim()
  // "Five" is a number when the question was how much
  const rest = asked === 'amount' ? numbersToDigits(answer, false) : answer

  if (asked === 'category' || /\bcategory\b|^under\b/i.test(words)) {
    const spoken = rest.replace(/^(?:(?:under|in|the|category|is|as|to)\s+)+/i, '').replace(/\s+category$/i, '')
    const category = matchCategory(spoken, categories)
    if (category) return { ...entry, category, unknownCategory: null }
    if (asked === 'category' && !/\d/.test(spoken)) return { ...entry, unknownCategory: capitalise(spoken) }
  }

  const found = parseSpokenMoney(rest, { ...context, kind: entry.kind })
  if (found.length !== 1) return null
  const [next] = found
  if (asked === 'name' && next.name && (next.amount === null || entry.amount === null)) {
    return { ...entry, name: next.name, amount: next.amount ?? entry.amount, ...(next.dateSaid ? { date: next.date, dateSaid: true } : {}) }
  }
  // Its own name and amount make it another entry
  if (next.name && entry.name) return null
  return {
    ...entry,
    name: entry.name || next.name,
    amount: next.amount ?? entry.amount,
    category: next.category ?? entry.category,
    unknownCategory: next.unknownCategory ?? entry.unknownCategory,
    ...(next.dateSaid ? { date: next.date, dateSaid: true } : {}),
  }
}
