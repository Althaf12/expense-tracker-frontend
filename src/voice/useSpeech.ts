import { useCallback, useEffect, useRef, useState } from 'react'
import { downloadLanguage, listen, planSpeech, type Place, type SpeechPlan, type SpeechProblem } from './speech'

/** What the user chose on this device. "online" is also their consent to the browser's or phone's service. */
const CHOICE_KEY = 'voice-place'

function savedChoice(): Place | null {
  try {
    const value = localStorage.getItem(CHOICE_KEY)
    return value === 'device' || value === 'online' ? value : null
  } catch {
    return null
  }
}

export type SpeechStatus = 'checking' | 'unsupported' | 'idle' | 'asking' | 'downloading' | 'starting' | 'listening'

export interface Speech {
  status: SpeechStatus
  plan: SpeechPlan | null
  /** Where the next turn is recognised; null until the user has chosen */
  place: Place | null
  /** What has been heard so far in this turn */
  heard: string
  problem: SpeechProblem | null
  start(): void
  stop(): void
  /** Records the choice of place and starts listening */
  choose(place: Place): void
}

/** The same file is in Expense Tracker and Task Reminder. Change both. */
export function useSpeech(onDone: (text: string) => void): Speech {
  const [plan, setPlan] = useState<SpeechPlan | null>(null)
  const [status, setStatus] = useState<SpeechStatus>('checking')
  const [choice, setChoice] = useState<Place | null>(savedChoice)
  const [heard, setHeard] = useState('')
  const [problem, setProblem] = useState<SpeechProblem | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const alive = useRef(true)
  const done = useRef(onDone)

  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    alive.current = true
    void planSpeech().then((found) => {
      if (!alive.current) return
      setPlan(found)
      setStatus(found ? 'idle' : 'unsupported')
    })
    return () => {
      alive.current = false
      stopRef.current?.()
    }
  }, [])

  // On the device needs no permission beyond the microphone's; online needs the user's agreement first
  const place: Place | null = !plan
    ? null
    : choice === 'online' && plan.online
      ? 'online'
      : plan.device === 'ready' || (plan.device === 'download' && choice === 'device')
        ? 'device'
        : null

  const run = useCallback(async (where: Place, from: SpeechPlan) => {
    setHeard('')
    setProblem(null)
    if (where === 'device' && from.device === 'download') {
      setStatus('downloading')
      const ready = await downloadLanguage(from)
      if (!alive.current) return
      // After the download the browser may want a fresh tap before it opens the microphone
      setPlan({ ...from, device: ready ? 'ready' : from.online ? 'none' : 'download' })
      setStatus('idle')
      if (!ready) setProblem('unavailable')
      return
    }
    setStatus('starting')
    const over = () => {
      stopRef.current = null
      if (alive.current) setStatus('idle')
    }
    stopRef.current = listen(from, where, {
      onListening: () => alive.current && setStatus('listening'),
      onText: (text) => alive.current && setHeard(text),
      onEnd: (text) => {
        over()
        if (!alive.current) return
        setHeard('')
        if (text) done.current(text)
      },
      onProblem: (what) => {
        over()
        if (!alive.current) return
        setHeard('')
        setProblem(what)
        // The device said it could and then could not: offer the other way next time
        if (what === 'unavailable' && where === 'device') setPlan({ ...from, device: 'none' })
      },
    })
  }, [])

  const start = useCallback(() => {
    if (!plan) return
    if (place) void run(place, plan)
    else setStatus('asking')
  }, [plan, place, run])

  const stop = useCallback(() => stopRef.current?.(), [])

  const choose = useCallback(
    (where: Place) => {
      setChoice(where)
      try {
        localStorage.setItem(CHOICE_KEY, where)
      } catch {
        // private mode: asked again next time
      }
      if (plan) void run(where, plan)
    },
    [plan, run],
  )

  return { status, plan, place, heard, problem, start, stop, choose }
}
