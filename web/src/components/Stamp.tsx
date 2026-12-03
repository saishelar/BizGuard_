import { ShieldCheck } from 'lucide-react'

/** A rubber-stamp style "Verified" mark that thumps onto the page. */
export function Stamp({ text = 'Verified' }: { text?: string }) {
  return (
    <div className="stamp-wrap" role="status" aria-live="polite">
      <span className="stamp"><ShieldCheck size={22} aria-hidden="true" /> {text}</span>
    </div>
  )
}
