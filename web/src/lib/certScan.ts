/**
 * Reads a certificate PDF in the browser (the file never leaves the device for this step) and
 * suggests a licence number and dates. Only PDFs with real text work; a scanned photo has no text
 * to read. Every suggestion must be confirmed by the user: a wrong date is worse than none.
 */

export interface CertSuggestion {
  licenceNumber: string | null
  numberLabel: string | null
  issuedOn: string | null
  expiresOn: string | null
  /** Short quotes from the document showing where each suggestion came from. */
  evidence: { field: string; snippet: string }[]
  textFound: boolean
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7,
  aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
}

const pad = (n: number) => String(n).padStart(2, '0')
function valid(y: number, m: number, d: number): string | null {
  if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCMonth() === m - 1 ? `${y}-${pad(m)}-${pad(d)}` : null
}

/** Indian certificates write dates day first: 05/04/2027, 05-04-2027, 5 April 2027, 2027-04-05. */
const DATE_RE = /\b(\d{4})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b|\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})[,\s-]+(\d{4})\b|\b([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})\b/g

export function findDates(text: string): { iso: string; index: number; raw: string }[] {
  const out: { iso: string; index: number; raw: string }[] = []
  for (const m of text.matchAll(DATE_RE)) {
    let iso: string | null = null
    if (m[1]) iso = valid(+m[1], +m[2], +m[3])
    else if (m[4]) iso = valid(+m[6], +m[5], +m[4])
    else if (m[7]) { const mo = MONTHS[m[8].toLowerCase()]; iso = mo ? valid(+m[9], mo, +m[7]) : null }
    else if (m[10]) { const mo = MONTHS[m[10].toLowerCase()]; iso = mo ? valid(+m[12], mo, +m[11]) : null }
    if (iso) out.push({ iso, index: m.index ?? 0, raw: m[0] })
  }
  return out
}

const EXPIRY_WORDS = /(valid\s*(?:up\s*to|upto|till|until|through)|validity|expir(?:y|es|ing|ation)|date\s+of\s+expiry|renew(?:al)?\s+(?:due|date|by)|valid\s+to)/gi
const ISSUE_WORDS = /(date\s+of\s+(?:issue|registration|grant)|issued\s+on|issue\s+date|registration\s+date|date\s+of\s+incorporation|valid\s+from|w\.?e\.?f\.?|effective\s+from)/gi

const NUMBER_PATTERNS: { label: string; re: RegExp }[] = [
  { label: 'Udyam number', re: /\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b/i },
  { label: 'GSTIN', re: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/ },
  { label: 'FSSAI licence number', re: /\b[12]\d{13}\b/ },
  { label: 'IEC', re: /\bIEC(?:\s*(?:No\.?|Number|Code))?\s*[:-]?\s*([A-Z0-9]{10})\b/i },
  { label: 'Licence / registration number', re: /\b(?:licen[cs]e|registration|certificate|consent|reg\.?|cert\.?)\s*(?:no\.?|number|#)\s*[:.-]?\s*([A-Z0-9][A-Z0-9/\-.]{4,40})/i },
]

const snippet = (text: string, i: number, len = 70) => text.slice(Math.max(0, i - 20), i + len).replace(/\s+/g, ' ').trim()

/** Picks the date nearest after a keyword, within a short distance. */
function dateNear(text: string, words: RegExp, dates: ReturnType<typeof findDates>): { iso: string; at: number } | null {
  let best: { iso: string; at: number; gap: number } | null = null
  for (const w of text.matchAll(words)) {
    const end = (w.index ?? 0) + w[0].length
    for (const d of dates) {
      const gap = d.index - end
      if (gap >= 0 && gap <= 60 && (!best || gap < best.gap)) best = { iso: d.iso, at: w.index ?? 0, gap }
    }
  }
  return best ? { iso: best.iso, at: best.at } : null
}

export function suggestFromText(raw: string): CertSuggestion {
  const text = raw.replace(/\s+/g, ' ')
  const evidence: CertSuggestion['evidence'] = []
  let licenceNumber: string | null = null
  let numberLabel: string | null = null
  for (const p of NUMBER_PATTERNS) {
    const m = text.match(p.re)
    if (m) {
      licenceNumber = (m[1] ?? m[0]).replace(/[.,;:]+$/, '').toUpperCase()
      numberLabel = p.label
      evidence.push({ field: p.label, snippet: snippet(text, m.index ?? 0) })
      break
    }
  }
  const dates = findDates(text)
  const exp = dateNear(text, EXPIRY_WORDS, dates)
  const iss = dateNear(text, ISSUE_WORDS, dates)
  // An expiry before the issue date means we read something wrong: drop the expiry rather than guess.
  const expiresOn = exp && (!iss || exp.iso >= iss.iso) ? exp.iso : null
  if (exp && expiresOn) evidence.push({ field: 'Expiry date', snippet: snippet(text, exp.at) })
  if (iss) evidence.push({ field: 'Issue date', snippet: snippet(text, iss.at) })
  return { licenceNumber, numberLabel, issuedOn: iss?.iso ?? null, expiresOn, evidence, textFound: text.trim().length > 20 }
}

/** Extracts text from the first pages of a PDF with pdf.js, loaded only when needed. */
export async function scanCertificate(file: File): Promise<CertSuggestion> {
  const pdfjs = await import('pdfjs-dist')
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const parts: string[] = []
  for (let p = 1; p <= Math.min(doc.numPages, 3); p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    parts.push(content.items.map((i) => ('str' in i ? i.str : '')).join(' '))
  }
  await doc.loadingTask.destroy()
  return suggestFromText(parts.join('\n'))
}
