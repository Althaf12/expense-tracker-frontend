/**
 * Turns the microphone into text with what the device already has; Eternivity never receives the audio.
 * In order: the Android app's own recogniser, the browser's recogniser on the device, and, only once the
 * user has agreed, the browser's (or phone's) online one.
 * The same file is in Expense Tracker and Task Reminder. Change both.
 */

/** Where the audio is turned into text: on this device, or by the browser maker's or phone's own service. */
export type Place = 'device' | 'online'

export interface SpeechPlan {
  via: 'app' | 'browser'
  lang: string
  /** ready: can start now. download: needs its one-time language download. none: not possible here. */
  device: 'ready' | 'download' | 'none'
  online: boolean
}

export type SpeechProblem = 'blocked' | 'no-mic' | 'offline' | 'silent' | 'unavailable' | 'failed'

export interface SpeechHandlers {
  /** The microphone is open */
  onListening(): void
  /** Everything heard so far in this turn */
  onText(text: string): void
  /** The turn is over; text is empty when nothing was understood */
  onEnd(text: string): void
  onProblem(problem: SpeechProblem): void
}

interface RecognitionResult {
  readonly length: number
  [index: number]: { transcript: string }
}

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  processLocally?: boolean
  onstart: (() => void) | null
  onresult: ((e: { results: ArrayLike<RecognitionResult> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

interface LocalOptions {
  langs: string[]
  processLocally: boolean
}

interface RecognitionClass {
  new (): Recognition
  available?(options: LocalOptions): Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
  install?(options: LocalOptions): Promise<boolean>
}

/** The parts of the Android app's bridge used here (eternivity-app, ShellPlugin and SpeechListener). */
interface AppBridge {
  isNativePlatform?(): boolean
  PluginHeaders?: { name: string; methods: { name: string }[] }[]
  nativePromise(plugin: string, method: string, options?: object): Promise<unknown>
  nativeCallback(plugin: string, method: string, options: object, callback: (data: AppEvent | null, error?: { code?: string }) => void): string
}

interface AppEvent {
  type: 'listening' | 'text' | 'end' | 'problem'
  text?: string
  problem?: SpeechProblem
}

const win = () => window as unknown as {
  SpeechRecognition?: RecognitionClass
  webkitSpeechRecognition?: RecognitionClass
  Capacitor?: AppBridge
}

/** The language to listen for: Indian English in India, otherwise the browser's own English. */
export function speechLanguage(
  browserLanguage = navigator.language,
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): string {
  if (timeZone === 'Asia/Kolkata' || timeZone === 'Asia/Calcutta') return 'en-IN'
  return /^en-/i.test(browserLanguage) ? browserLanguage : 'en-US'
}

/** What this device can do. null when there is no way to listen (an old app version, an unsupported browser). */
export async function planSpeech(): Promise<SpeechPlan | null> {
  const lang = speechLanguage()
  const app = win().Capacitor
  if (app?.isNativePlatform?.() || navigator.userAgent.includes('EternivityApp/')) {
    // The WebView has no recogniser of its own. App versions before voice entry lack the method.
    const known = app?.PluginHeaders?.find((p) => p.name === 'Shell')?.methods.some((m) => m.name === 'voiceListen')
    if (!app || !known) return null
    try {
      const info = (await app.nativePromise('Shell', 'voiceInfo', { lang })) as Pick<SpeechPlan, 'device' | 'online'>
      return info.device === 'none' && !info.online ? null : { via: 'app', lang, device: info.device, online: info.online }
    } catch {
      return null
    }
  }

  const Local = win().SpeechRecognition
  if (Local?.available) {
    // The user's English first, then American English, the one most devices offer
    for (const candidate of new Set([lang, 'en-US'])) {
      try {
        const state = await soon(Local.available({ langs: [candidate], processLocally: true }))
        if (state === 'unavailable') continue
        return { via: 'browser', lang: candidate, device: state === 'available' ? 'ready' : 'download', online: hasOnline() }
      } catch {
        break
      }
    }
  }
  return hasOnline() ? { via: 'browser', lang, device: 'none', online: true } : null
}

/** Rejects when a browser never answers, so the user isn't left waiting. */
const soon = <T,>(answer: Promise<T>): Promise<T> =>
  Promise.race([answer, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('No answer')), 3000))])

/** Firefox recognises speech on the device only; the others also have an online service. */
const hasOnline = () => !!(win().SpeechRecognition ?? win().webkitSpeechRecognition) && !/firefox/i.test(navigator.userAgent)

/** Fetches the language for on-device use, once. */
export async function downloadLanguage(plan: SpeechPlan): Promise<boolean> {
  try {
    if (plan.via === 'app') {
      const done = (await win().Capacitor!.nativePromise('Shell', 'voiceDownload', { lang: plan.lang })) as { done: boolean }
      return done.done
    }
    return (await win().SpeechRecognition?.install?.({ langs: [plan.lang], processLocally: true })) ?? false
  } catch {
    return false
  }
}

/** A pause this long after the last word ends the turn */
const PAUSE_MS = 2500
const LONGEST_MS = 60_000

/** Listens for one turn. Returns a function that ends it early and keeps what was heard. */
export function listen(plan: SpeechPlan, place: Place, handlers: SpeechHandlers): () => void {
  return plan.via === 'app' ? listenInApp(plan, place, handlers) : listenInBrowser(plan, place, handlers)
}

function listenInApp(plan: SpeechPlan, place: Place, handlers: SpeechHandlers): () => void {
  const app = win().Capacitor!
  app.nativeCallback('Shell', 'voiceListen', { lang: plan.lang, onDevice: place === 'device' }, (event, error) => {
    if (error || !event) handlers.onProblem(error?.code === 'BLOCKED' ? 'blocked' : 'failed')
    else if (event.type === 'listening') handlers.onListening()
    else if (event.type === 'text') handlers.onText(event.text ?? '')
    else if (event.type === 'end') handlers.onEnd((event.text ?? '').trim())
    else handlers.onProblem(event.problem ?? 'failed')
  })
  return () => void app.nativePromise('Shell', 'voiceStop').catch(() => {})
}

const PROBLEMS: Record<string, SpeechProblem> = {
  'not-allowed': 'blocked',
  'service-not-allowed': 'unavailable',
  'language-not-supported': 'unavailable',
  'audio-capture': 'no-mic',
  network: 'offline',
}

function listenInBrowser(plan: SpeechPlan, place: Place, handlers: SpeechHandlers): () => void {
  const Recogniser = (win().SpeechRecognition ?? win().webkitSpeechRecognition)!
  const recogniser = new Recogniser()
  recogniser.lang = plan.lang
  recogniser.interimResults = true
  // Phone browsers repeat words in continuous mode and stop by themselves at a pause
  recogniser.continuous = !/android|iphone|ipad|ipod/i.test(navigator.userAgent) && navigator.maxTouchPoints < 5
  if ('processLocally' in recogniser) recogniser.processLocally = place === 'device'

  let text = ''
  let over = false
  let pause: number | undefined
  const longest = window.setTimeout(() => recogniser.stop(), LONGEST_MS)
  const finish = (report: () => void) => {
    if (over) return
    over = true
    window.clearTimeout(pause)
    window.clearTimeout(longest)
    report()
  }

  recogniser.onstart = () => handlers.onListening()
  recogniser.onresult = (e) => {
    text = Array.from(e.results, (r) => r[0].transcript.trim()).filter(Boolean).join(' ')
    if (over) return
    handlers.onText(text)
    window.clearTimeout(pause)
    pause = window.setTimeout(() => recogniser.stop(), PAUSE_MS)
  }
  recogniser.onerror = (e) => {
    if (e.error === 'aborted') finish(() => handlers.onEnd(text))
    else if (e.error === 'no-speech') finish(() => handlers.onProblem('silent'))
    else finish(() => handlers.onProblem(PROBLEMS[e.error] ?? 'failed'))
  }
  recogniser.onend = () => finish(() => (text ? handlers.onEnd(text) : handlers.onProblem('silent')))
  try {
    recogniser.start()
  } catch {
    finish(() => handlers.onProblem('failed'))
  }
  return () => {
    try {
      recogniser.stop()
    } catch {
      // it had already ended
    }
  }
}
