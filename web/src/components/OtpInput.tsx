import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'

/**
 * Six one-digit boxes for a one-time code.
 * - Typing a digit moves to the next box; the last digit submits automatically (onComplete).
 * - Backspace clears and moves back; arrow keys move between boxes.
 * - Pasting a code (or the phone's "one-time code" autofill) fills every box at once.
 */
export function OtpInput({
  value, onChange, onComplete, disabled, invalid, autoFocus = true, label = 'Verification code',
}: {
  value: string
  onChange: (v: string) => void
  onComplete?: (code: string) => void
  disabled?: boolean
  invalid?: boolean
  autoFocus?: boolean
  label?: string
}) {
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '')

  useEffect(() => {
    if (autoFocus && !disabled) boxes.current[Math.min(value.length, 5)]?.focus()
    // Focus only when the step appears, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus, disabled])

  // After a wrong code the boxes are cleared; put the cursor back in the first one.
  useEffect(() => {
    if (invalid && value === '') boxes.current[0]?.focus()
  }, [invalid, value])

  function setAt(i: number, d: string) {
    const next = (digits.slice(0, i).join('') + d + digits.slice(i + 1).join('')).replace(/\D/g, '').slice(0, 6)
    onChange(next)
    if (d && i < 5) boxes.current[i + 1]?.focus()
    if (next.length === 6) onComplete?.(next)
  }

  function onInput(i: number, raw: string) {
    const only = raw.replace(/\D/g, '')
    if (only.length > 1) {
      // Autofill or fast typing put several digits in one box: spread them out.
      const next = (digits.slice(0, i).join('') + only).slice(0, 6)
      onChange(next)
      boxes.current[Math.min(next.length, 5)]?.focus()
      if (next.length === 6) onComplete?.(next)
      return
    }
    setAt(i, only)
  }

  function onKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (digits[i]) {
        onChange(digits.slice(0, i).join(''))
      } else if (i > 0) {
        onChange(digits.slice(0, i - 1).join(''))
        boxes.current[i - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && i > 0) {
      e.preventDefault()
      boxes.current[i - 1]?.focus()
    } else if (e.key === 'ArrowRight' && i < 5) {
      e.preventDefault()
      boxes.current[i + 1]?.focus()
    }
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const code = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!code) return
    e.preventDefault()
    onChange(code)
    boxes.current[Math.min(code.length, 5)]?.focus()
    if (code.length === 6) onComplete?.(code)
  }

  return (
    <div className={`otp${invalid ? ' otp-invalid' : ''}`} role="group" aria-label={label}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { boxes.current[i] = el }}
          className={d ? 'filled' : undefined}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          pattern="[0-9]*"
          maxLength={i === 0 ? 6 : 1}
          aria-label={`Digit ${i + 1} of 6`}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          onChange={(e) => onInput(i, e.target.value)}
          onKeyDown={(e) => onKey(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  )
}
