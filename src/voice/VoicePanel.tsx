import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowUp, LoaderCircle, Mic, Square } from 'lucide-react'
import type { SpeechProblem } from './speech'
import type { Speech } from './useSpeech'
import styles from './VoicePanel.module.css'

const PROBLEMS: Record<SpeechProblem, string> = {
  blocked: 'The microphone is blocked. Allow it for this site in your browser or phone settings, or type below.',
  'no-mic': 'No microphone was found. You can type below.',
  offline: 'Voice needs the internet on this device, and you seem to be offline. You can type below.',
  silent: 'Nothing was heard. Tap the microphone and try again.',
  unavailable: 'Voice could not start on this device. Try again, or type below.',
  failed: 'Voice stopped unexpectedly. Try again, or type below.',
}

interface Props {
  speech: Speech
  /** What to say next: an invitation, or a question about something missing */
  prompt: string
  /** The question needs an answer before anything can be saved */
  asking?: boolean
  examples?: ReactNode
  onSay(text: string): void
}

/**
 * The microphone, what it hears, and a line to type instead. The same file is in Expense Tracker and
 * Task Reminder. Change both; the colours come from --voice-* variables set by each app.
 */
export default function VoicePanel({ speech, prompt, asking = false, examples, onSay }: Props) {
  const [typed, setTyped] = useState('')
  const { status, plan, place, heard, problem } = speech
  const listening = status === 'listening'
  const busy = status === 'starting' || status === 'downloading' || status === 'checking'

  const send = (e: FormEvent) => {
    e.preventDefault()
    const text = typed.trim()
    if (!text) return
    setTyped('')
    onSay(text)
  }

  const line =
    status === 'listening'
      ? heard || 'Listening…'
      : status === 'starting'
        ? 'Opening the microphone…'
        : status === 'downloading'
          ? 'Getting voice ready on this device. This happens once and can take a minute…'
          : prompt

  return (
    <div className={styles.panel}>
      {status === 'asking' && plan ? (
        <div className={styles.choice}>
          <h3>How should voice work here?</h3>
          <p>Eternivity never receives your audio, only the words you save.</p>
          {plan.device !== 'none' && (
            <button type="button" className={styles.option} onClick={() => speech.choose('device')}>
              <strong>On this device</strong>
              <span>Audio stays here and works offline. Needs one language download, from the maker of your browser or phone.</span>
            </button>
          )}
          {plan.online && (
            <button type="button" className={styles.option} onClick={() => speech.choose('online')}>
              <strong>{plan.via === 'app' ? 'Your phone’s voice service' : 'Your browser’s voice service'}</strong>
              <span>
                Starts right away. Audio may be sent to the maker of your {plan.via === 'app' ? 'phone’s voice service' : 'browser'}, such as Google, Apple or
                Microsoft, to turn it into text.
              </span>
            </button>
          )}
          <p>Prefer not to? Type below instead.</p>
        </div>
      ) : (
        <div className={styles.stage}>
          {status !== 'unsupported' && (
            <button
              type="button"
              className={`${styles.mic} ${listening ? styles.live : ''}`}
              onClick={listening ? speech.stop : speech.start}
              disabled={busy}
              aria-label={listening ? 'Stop listening' : 'Start listening'}
            >
              {busy ? (
                <LoaderCircle size={26} strokeWidth={1.75} className={styles.spin} aria-hidden="true" />
              ) : listening ? (
                <Square size={20} strokeWidth={2} fill="currentColor" aria-hidden="true" />
              ) : (
                <Mic size={26} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          )}
          <p className={`${styles.line} ${listening && heard ? styles.heard : ''} ${asking && !listening ? styles.question : ''}`} aria-live="polite">
            {line}
          </p>
          {status === 'idle' && !problem && examples && <div className={styles.examples}>{examples}</div>}
          {status === 'unsupported' && (
            <p className={styles.small}>Voice is not available here. Type it the way you would say it, or use the microphone on your keyboard.</p>
          )}
          {problem && status === 'idle' && (
            <p className={styles.problem} role="alert">
              {PROBLEMS[problem]}
            </p>
          )}
        </div>
      )}

      <form className={styles.type} onSubmit={send}>
        <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type it" aria-label="Type it instead" maxLength={500} autoComplete="off" />
        <button type="submit" disabled={!typed.trim()} aria-label="Read what I typed">
          <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
        </button>
      </form>

      {place && status !== 'asking' && status !== 'unsupported' && (
        <p className={styles.small}>
          {place === 'device'
            ? 'Audio stays on this device.'
            : `Your ${plan?.via === 'app' ? 'phone’s' : 'browser’s'} voice service turns speech into text and may receive the audio. Eternivity does not.`}{' '}
          {place === 'device' && plan?.online && (
            <button type="button" className={styles.link} onClick={() => speech.choose('online')} disabled={busy || listening}>
              Not hearing you well? Use the online service, which receives the audio
            </button>
          )}
          {place === 'online' && plan && plan.device !== 'none' && (
            <button type="button" className={styles.link} onClick={() => speech.choose('device')} disabled={busy || listening}>
              Keep audio on this device
            </button>
          )}
        </p>
      )}
    </div>
  )
}
