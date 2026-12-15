'use client';

import './otp-key.css'
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { spring } from './lib/tokens'
import { alpha } from './lib/color'
import { Mechanism } from './Mechanism'
import { Shatter } from './Shatter'
import { Verified } from './Verified'
import { AlertIcon, ArrowIcon, CrossIcon, KeyIcon, UnlockedIcon } from './icons'
import { Mech } from './choreography'
import { BLADE_TOP, BODY_H, BODY_TOP, LOCK_CX, LOCK_CY, MECH_H, MECH_W, SLOT_COUNT, SLOT_H, SLOT_TOP, SLOT_W, WINDOW, bodyX, cx, slotX } from './layout'

export interface OtpKeyHandle {
  focus(): void
  reset(): void
}

export interface OtpKeyProps {
  ref?: Ref<OtpKeyHandle>
  email: string
  onVerify: (code: string) => Promise<{ ok: boolean; error?: string }>
  onVerified: () => void
  onResend?: () => Promise<void>
  onBack?: () => void
  resendCooldown?: number
  theme?: 'light' | 'dark'
  accent?: string
  particles?: boolean
}

type Stage = 'entry' | 'verifying' | 'success' | 'verified' | 'failure' | 'retry'

const GREEN = '#4cc38a'
const RED = '#e5484d'
/** Seconds between the code being complete and the lock forming (time to see the last cut). */
const AUTO_SUBMIT = 0.28

const swap = {
  initial: { opacity: 0, y: 10, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -10, filter: 'blur(6px)', transition: { duration: 0.2, delay: 0 } },
  transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const },
}

export function OtpKey({
  ref,
  email,
  onVerify,
  onVerified,
  onResend,
  onBack,
  resendCooldown = 0,
  theme = 'dark',
  accent = '#4f8df5',
  particles = true,
}: OtpKeyProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const mechRef = useRef<Mech | null>(null)
  const reduce = useReducedMotion() ?? false

  const [code, setCode] = useState('')
  const [stage, setStage] = useState<Stage>('entry')
  const [focused, setFocused] = useState(false)
  const [errorText, setErrorText] = useState('Wrong code · check your email')

  const codeRef = useRef(code)
  const stageRef = useRef(stage)
  codeRef.current = code
  stageRef.current = stage
  const runRef = useRef(0)
  const timers = useRef<gsap.core.Animation[]>([])
  const enterDelay = useRef<number[]>(Array(SLOT_COUNT).fill(0))

  const editable = stage === 'entry' || stage === 'retry'
  const later = (sec: number, fn: () => void) => {
    const t = gsap.delayedCall(sec, fn)
    timers.current.push(t)
    return t
  }
  const parts = (p: string) => Array.from(rootRef.current?.querySelectorAll<HTMLElement>(`[data-part="${p}"]`) ?? [])

  useLayoutEffect(() => {
    const mech = new Mech(rootRef.current!, { particles, reduce })
    mechRef.current = mech
    mech.resetAll()
    gsap.set(rootRef.current?.querySelector('[data-part="key"]') ?? null, { x: 170 })
    const t = gsap.delayedCall(0.12, () => {
      mechRef.current?.keyIn(170)
      focusInput()
    })
    return () => {
      t.kill()
      timers.current.forEach((a) => a.kill())
      mech.killAll()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => mechRef.current?.setOptions({ particles, reduce }), [particles, reduce])

  function applyCode(next: string, opts: { silent?: boolean } = {}) {
    const mech = mechRef.current
    const prev = codeRef.current
    const clean = next.replace(/\D/g, '').slice(0, SLOT_COUNT)
    const batch = clean.length - prev.length > 1
    for (let i = prev.length; i < clean.length; i++) {
      const delay = batch ? (i - prev.length) * 0.07 : 0
      enterDelay.current[i] = delay
      mech?.cut(i, Number(clean[i]), delay)
    }
    if (!opts.silent) for (let i = clean.length; i < prev.length; i++) mech?.uncut(i)
    for (let i = 0; i < Math.min(prev.length, clean.length); i++) if (prev[i] !== clean[i]) mech?.cut(i, Number(clean[i]))
    codeRef.current = clean
    setCode(clean)
    if (clean.length === SLOT_COUNT && prev.length < SLOT_COUNT && !opts.silent) {
      later(AUTO_SUBMIT + (batch ? 0.07 * (clean.length - prev.length) : 0), () => void submit())
    }
  }

  async function submit() {
    const current = codeRef.current
    const mech = mechRef.current
    if (!mech || current.length < SLOT_COUNT || !(stageRef.current === 'entry' || stageRef.current === 'retry')) return
    const run = ++runRef.current
    stageRef.current = 'verifying'
    setStage('verifying')
    inputRef.current?.blur()
    setFocused(false)
    mech.fuse()
    let testing: gsap.core.Animation | null = null
    const startTest = later(0.86, () => (testing = mech.testing()))

    let res: { ok: boolean; error?: string } = { ok: false, error: 'Verification failed' }
    try {
      res = await onVerify(current)
    } catch (err: any) {
      res = { ok: false, error: err?.message || 'Verification failed' }
    }
    if (run !== runRef.current) return
    startTest.kill()
    ;(testing as gsap.core.Animation | null)?.kill()

    if (res.ok) {
      setStage('success')
      mech.success(() => {
        setStage('verified')
        later(0.65, () => onVerified())
      })
    } else {
      setErrorText(res.error || 'Wrong code · check your email')
      mech.failure({
        onFailure: () => setStage('failure'),
        onClearOne: () => applyCode(codeRef.current.slice(0, -1)),
        onRetry: () => {
          setStage('retry')
          focusInput()
        },
      })
    }
  }

  function focusInput() {
    setFocused(true)
    inputRef.current?.focus({ preventScroll: true })
  }

  function reset() {
    runRef.current++
    timers.current.forEach((a) => a.kill())
    timers.current = []
    parts('flight').forEach((f) => (f.innerHTML = ''))
    mechRef.current?.resetAll()
    codeRef.current = ''
    setCode('')
    setStage('entry')
    stageRef.current = 'entry'
  }

  useImperativeHandle(ref, () => ({
    focus: focusInput,
    reset,
  }))

  const active = Math.min(code.length, SLOT_COUNT - 1)
  const showRing = focused && editable && code.length < SLOT_COUNT
  const tone = stage === 'verified' || stage === 'success' ? GREEN : stage === 'failure' ? RED : accent

  const copy =
    stage === 'verified'
      ? { title: 'Verified!', sub: 'Setting up your HarshEdits account…' }
      : stage === 'failure' || stage === 'retry'
      ? { title: 'That key didn’t fit', sub: 'Check your email code and try again.' }
      : { title: 'Enter your code', sub: `We sent 6 digits to ${email}` }

  const status: 'hint' | 'testing' | 'error' | 'verified' =
    stage === 'verified' ? 'verified' : stage === 'failure' || stage === 'retry' ? 'error' : stage === 'verifying' || stage === 'success' ? 'testing' : 'hint'

  return (
    <div
      ref={rootRef}
      className="sl-okey"
      data-theme={theme}
      data-stage={stage}
      style={{ '--accent': accent } as CSSProperties}
      role="group"
      aria-labelledby="sl-okey-title"
    >
      <div className="sl-okey__card">
        <div className="text-center">
          <div className="relative h-[28px]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.h2 key={copy.title} id="sl-okey-title" className="sl-okey__title absolute inset-x-0" {...swap}>
                {copy.title}
              </motion.h2>
            </AnimatePresence>
          </div>
          <div className="relative mt-1 h-[20px]">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p key={copy.sub} className="sl-okey__sub absolute inset-x-0 truncate px-2" {...swap} transition={{ ...swap.transition, delay: 0.05 }}>
                {copy.sub}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        {/* ---------- the mechanism ---------- */}
        <div data-part="mech-shake" className="relative mx-auto mt-10" style={{ width: MECH_W, height: MECH_H }}>
          <div data-part="mech-bump" className="absolute inset-0">
            <div data-part="mech-fit" className="absolute inset-0" style={{ transformOrigin: `${LOCK_CX}px ${LOCK_CY}px` }}>
              <Mechanism accent={accent} />

              {Array.from({ length: SLOT_COUNT }, (_, i) => (
                <span key={i} data-part="cut-glow" className="sl-okey__cut-glow" style={{ left: cx(i) - 28, top: BLADE_TOP + 4 - 28 }} />
              ))}

              <div className="absolute inset-0" onPointerDown={() => editable && focusInput()}>
                {Array.from({ length: SLOT_COUNT }, (_, i) => (
                  <div
                    key={i}
                    data-part="slot"
                    className="sl-okey__slot"
                    style={{ left: slotX(i), top: SLOT_TOP, width: SLOT_W, height: SLOT_H }}
                  >
                    <div data-part="digit-box" className="sl-okey__digit-box">
                      <AnimatePresence initial={false}>
                        {code[i] && (
                          <motion.span
                            key={`${i}-${code[i]}`}
                            className="sl-okey__digit"
                            initial={{ y: -16, opacity: 0, scale: 1.5, filter: 'blur(4px)' }}
                            animate={{ y: 0, opacity: 1, scale: 1, filter: 'blur(0px)' }}
                            exit={{ y: 40, opacity: 0, scale: 0.7, rotate: i % 2 ? 14 : -14, filter: 'blur(3px)', transition: { duration: 0.32, delay: 0, ease: 'easeIn' } }}
                            transition={{ ...spring.bouncy, delay: enterDelay.current[i] ?? 0 }}
                          >
                            {code[i]}
                          </motion.span>
                        )}
                      </AnimatePresence>
                      {showRing && i === code.length && <Caret accent={accent} />}
                    </div>
                  </div>
                ))}

                {Array.from({ length: SLOT_COUNT - 1 }, (_, i) => (
                  <span key={i} data-part="seam" className="sl-okey__seam" style={{ left: bodyX(i + 1) - 1, top: BODY_TOP, height: BODY_H }} />
                ))}

                <div
                  data-part="frame"
                  className="sl-okey__frame"
                  style={{ left: WINDOW.x, top: WINDOW.y, width: WINDOW.w, height: WINDOW.h, borderRadius: WINDOW.r }}
                />

                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute left-0 rounded-[14px]"
                  style={{ top: SLOT_TOP, width: SLOT_W, height: SLOT_H }}
                  initial={false}
                  animate={{
                    x: slotX(active),
                    opacity: showRing ? 1 : 0,
                    scale: showRing ? 1 : 0.92,
                    boxShadow: `0 0 0 2px ${accent}, 0 0 0 6px ${alpha(accent, 0.18)}, 0 8px 22px -6px ${alpha(accent, 0.55)}`,
                  }}
                  transition={{ x: spring.snappy, opacity: { duration: 0.2 }, scale: spring.snappy }}
                />

                <input
                  ref={inputRef}
                  className="sl-okey__input"
                  style={{ top: SLOT_TOP, height: SLOT_H }}
                  value={code}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={SLOT_COUNT}
                  disabled={!editable}
                  aria-label="6-digit verification code"
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onChange={(e) => applyCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void submit()
                  }}
                />
              </div>

              <Shatter />

              <div aria-hidden className="pointer-events-none absolute inset-0">
                {Array.from({ length: 64 }, (_, i) => (
                  <span key={i} data-part="spark" className="sl-okey__spark" />
                ))}
              </div>
            </div>

            <Verified />
          </div>
        </div>

        {/* ---------- status ---------- */}
        <div className="relative mt-3 h-[20px] text-center text-[12.5px]" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            {status === 'hint' && (
              <motion.div key="hint" className="sl-okey__status absolute inset-x-0" {...swap}>
                <KeyIcon size={14} strokeWidth={2.3} style={{ color: accent }} />
                Every digit cuts your key
              </motion.div>
            )}
            {status === 'testing' && (
              <motion.div key="testing" className="sl-okey__status absolute inset-x-0" {...swap}>
                Testing your key…
              </motion.div>
            )}
            {status === 'error' && (
              <motion.div key="error" className="sl-okey__status sl-okey__status--err absolute inset-x-0 truncate px-2" {...swap} transition={{ ...swap.transition, delay: 0.3 }}>
                <AlertIcon size={14} strokeWidth={2.4} />
                {errorText}
              </motion.div>
            )}
            {status === 'verified' && (
              <motion.div key="verified" className="sl-okey__status absolute inset-x-0" {...swap} transition={{ ...swap.transition, delay: 0.2 }}>
                <UnlockedIcon size={14} strokeWidth={2.3} style={{ color: GREEN }} />
                Perfect fit · email verified
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ---------- action ---------- */}
        <motion.button
          type="button"
          className="sl-okey__btn"
          disabled={!(stage === 'verified' || (editable && code.length === SLOT_COUNT))}
          onClick={() => (stage === 'verified' ? onVerified() : void submit())}
          initial={false}
          animate={{
            backgroundColor: tone,
            opacity: stage === 'verified' || stage === 'verifying' || stage === 'success' || stage === 'failure' || code.length === SLOT_COUNT ? 1 : 0.4,
            boxShadow: `0 1px 2px rgba(0,0,0,0.2), 0 12px 26px -10px ${alpha(tone, 0.75)}`,
          }}
          transition={{ duration: 0.35 }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {editable && (
              <motion.span key="verify" className="relative" {...fade}>
                Verify &amp; create account
              </motion.span>
            )}
            {(stage === 'verifying' || stage === 'success') && (
              <motion.span key="spin" className="relative flex items-center gap-2" {...fade}>
                <Spinner />
                Verifying
              </motion.span>
            )}
            {stage === 'failure' && (
              <motion.span key="fail" className="relative flex items-center gap-1.5" {...fade}>
                <CrossIcon size={18} strokeWidth={3} />
                Didn’t fit
              </motion.span>
            )}
            {stage === 'verified' && (
              <motion.span key="go" className="relative flex items-center gap-2" {...fade} transition={{ duration: 0.3, delay: 0.06 }}>
                Continue
                <ArrowIcon size={18} strokeWidth={2.6} />
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>

        <div className="sl-okey__resend flex items-center justify-between text-xs pt-1">
          {onBack ? (
            <button type="button" disabled={!editable} onClick={onBack}>
              ← Change email
            </button>
          ) : <span />}
          {onResend && (
            <button
              type="button"
              disabled={!editable || resendCooldown > 0}
              onClick={() => void onResend()}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
            </button>
          )}
        </div>
      </div>

      <div data-part="flight" aria-hidden className="pointer-events-none absolute inset-0" />
    </div>
  )
}

const fade = {
  initial: { opacity: 0, scale: 0.7, filter: 'blur(3px)' },
  animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
  exit: { opacity: 0, scale: 0.7, transition: { duration: 0.12, delay: 0 } },
  transition: { duration: 0.22 },
}

function Caret({ accent }: { accent: string }) {
  return (
    <motion.span
      aria-hidden
      className="absolute left-1/2 top-1/2 rounded-full"
      style={{ width: 2.5, height: 24, marginLeft: -1.25, marginTop: -12, background: accent }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [1, 1, 0, 0, 1] }}
      transition={{ duration: 1.05, times: [0, 0.45, 0.55, 0.92, 1], repeat: Infinity, ease: 'easeInOut' }}
    />
  )
}

function Spinner() {
  return (
    <motion.svg width="18" height="18" viewBox="0 0 26 26" animate={{ rotate: [0, 360] }} transition={{ duration: 0.8, ease: 'linear', repeat: Infinity }}>
      <circle cx="13" cy="13" r="10" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="3.4" />
      <circle cx="13" cy="13" r="10" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" pathLength={1} strokeDasharray="0.28 1" />
    </motion.svg>
  )
}
