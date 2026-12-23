import { closest, likeness } from './spokenText'

/**
 * Finds the user's own category for an expense: from what they said, from the same expense before, or from
 * everyday words ("petrol" is transport). Everything is on the page; nothing is looked up.
 */

export interface PastExpense {
  name: string
  category: string
}

/** What people buy, and the category names that would hold it, best first. */
const GROUPS: { words: RegExp; names: RegExp[] }[] = [
  { words: /\b(grocer(?:y|ies)|vegetables?|veggies|fruits?|milk|bread|eggs?|rice|atta|flour|dal|curd|paneer|chicken|mutton|fish|meat|oil|ration|kirana|big ?basket|blinkit|zepto|instamart|d ?mart|supermarket)\b/i, names: [/grocer|supermarket|kitchen|ration/i, /food|dining|meal/i, /house|home/i] },
  { words: /\b(lunch|dinner|breakfast|snacks?|tea|chai|coffee|juice|restaurant|cafe|canteen|tiffin|food|meals?|biryani|pizza|burgers?|dosa|idli|samosas?|ice ?cream|sweets|bakery|cakes?|swiggy|zomato|eatsure|dominos?|mcdonald'?s|kfc|starbucks)\b/i, names: [/dining|restaurant|eating|eat out/i, /food|meal|snack/i, /grocer/i] },
  { words: /\b(petrol|diesel|fuel|cng|gas station|uber|ola|rapido|auto|rickshaw|cab|taxi|bus|metro|train|parking|toll|fast ?tag|bike service|car service|car wash|puncture)\b/i, names: [/transport|commut/i, /fuel|petrol|vehicle|car\b|bike/i, /travel/i] },
  { words: /\b(flights?|air ?tickets?|airport|hotel|hostel|oyo|airbnb|trip|tour|holiday|vacation|visa|luggage|irctc)\b/i, names: [/travel|trip|holiday|vacation/i, /transport/i] },
  { words: /\b(clothes|clothing|shirts?|t ?shirts?|jeans|trousers?|pants|dress(?:es)?|sarees?|kurtas?|shoes?|sandals|slippers|bags?|watch|amazon|flipkart|myntra|ajio|meesho|nykaa|mall|electronics|laptop|headphones?|earphones|charger|furniture)\b/i, names: [/shop|cloth|apparel|fashion/i, /personal/i] },
  { words: /\b(rent)\b/i, names: [/rent/i, /hous|home/i, /utilit|bill/i] },
  { words: /\b(electricity|current bill|power bill|water bill|gas bill|gas cylinder|cylinder|lpg|internet|wi-?fi|broadband|recharged?|mobile bill|phone bill|post ?paid|pre ?paid|jio|airtel|dth|tata play|maintenance|society|bills?)\b/i, names: [/utilit|bill/i, /recharge|phone|internet/i, /house|home/i] },
  { words: /\b(medicines?|tablets?|doctor|hospital|clinic|pharmacy|chemist|medical|dentist|dental|lab test|blood test|scan|x-?ray|gym|yoga|fitness|apollo|pharmeasy|1mg|spectacles|glasses)\b/i, names: [/health|medic|doctor/i, /fitness|gym|wellness/i, /personal/i] },
  { words: /\b(movies?|cinema|film|netflix|prime video|hotstar|spotify|youtube premium|bookmyshow|concert|games?|gaming|party|bowling|amusement park|outing)\b/i, names: [/entertain|movie|fun|leisure/i, /subscription/i] },
  { words: /\b(school|college|tuition|course|class(?:es)?|books?|notebooks?|stationery|pens?|exam|coaching|udemy|coursera|fees)\b/i, names: [/educat|school|learn|book|stud/i] },
  { words: /\b(hair ?cut|salon|barber|spa|parlou?r|shaving|shampoo|soap|cosmetics|make ?up|laundry|dry cleaning)\b/i, names: [/personal|groom|beauty|care/i, /health/i, /shop/i] },
  { words: /\b(maid|cook|driver|servant|watchman|house ?help|plumber|electrician|carpenter|cleaning|repair)\b/i, names: [/house|home|domestic|maid|maintenance/i, /utilit|bill/i] },
  { words: /\b(credit card|card bill|card payment)\b/i, names: [/credit card|card/i, /bill|loan|debt/i] },
  { words: /\b(emi|loan)\b/i, names: [/emi|loan|debt/i, /bill/i] },
  { words: /\b(insurance|premium|lic|policy)\b/i, names: [/insur/i, /bill/i] },
  { words: /\b(sip|mutual funds?|stocks?|shares|gold|fixed deposit|fd|ppf|investments?)\b/i, names: [/invest|saving/i] },
  { words: /\b(gifts?|presents?|donation|charity|zakat|temple|mosque|church)\b/i, names: [/gift|donat|charit/i] },
]

const stems = (s: string) =>
  s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 2 && !['and', 'the', 'for', 'bill', 'other', 'others', 'misc'].includes(w))
    .map((w) => w.replace(/ies$/, 'y').replace(/s$/, ''))

/** The category named out loud: "food" finds "Food & Dining", "transport" finds "Transportation". */
export function matchCategory(said: string, categories: readonly string[]): string | null {
  const exact = closest(said, categories, 0.8)
  if (exact) return exact
  const words = stems(said)
  if (!words.length) return null
  const byWord = categories.find((c) => stems(c).some((s) => words.some((w) => s === w || (w.length > 3 && s.startsWith(w)) || (s.length > 3 && w.startsWith(s)) || likeness(s, w) >= 0.8)))
  return byWord ?? fromGroups(said, categories)
}

function fromGroups(text: string, categories: readonly string[]): string | null {
  for (const group of GROUPS) {
    if (!group.words.test(text)) continue
    for (const pattern of group.names) {
      const found = categories.find((c) => pattern.test(c))
      if (found) return found
    }
  }
  return null
}

export function guessCategory(name: string, categories: readonly string[], past: readonly PastExpense[] = []): string | null {
  if (!name.trim()) return null
  const before = past.find((p) => likeness(p.name, name) >= 0.85 && categories.includes(p.category))
  if (before) return before.category
  const words = stems(name)
  const byWord = categories.find((c) => stems(c).some((s) => words.includes(s)))
  return byWord ?? fromGroups(name, categories)
}
