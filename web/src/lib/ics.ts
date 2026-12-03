import type { CalendarEvent } from './licences'

/** Text escaping for iCalendar (RFC 5545): backslash, semicolon, comma and newlines. */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const ymd = (iso: string) => iso.replace(/-/g, '')
const nextDay = (iso: string) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10) }

/** Long lines are folded at 75 octets, as calendar apps expect. */
function fold(line: string): string {
  const out: string[] = []
  let rest = line
  while (rest.length > 74) { out.push(rest.slice(0, 74)); rest = ' ' + rest.slice(74) }
  out.push(rest)
  return out.join('\r\n')
}

/**
 * Builds an .ics file of licence and task dates as all-day events. Reminders are left out as
 * separate events; instead each expiry carries alarms 30 and 7 days before.
 */
export function buildIcs(events: CalendarEvent[], origin: string): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BizGuard//Licences//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:BizGuard deadlines']
  for (const e of events) {
    if (e.kind === 'RENEWAL_REMINDER') continue
    lines.push('BEGIN:VEVENT',
      `UID:${esc(e.id)}@bizguard`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(e.date)}`,
      `DTEND;VALUE=DATE:${ymd(nextDay(e.date))}`,
      `SUMMARY:${esc(e.title)}`,
      `DESCRIPTION:${esc([e.detail, 'From BizGuard. Check official sources before acting.'].filter(Boolean).join(' · '))}`,
      ...(e.link ? [`URL:${origin}${e.link}`] : []),
      'TRANSP:TRANSPARENT')
    if (e.kind === 'LICENCE_EXPIRY') {
      for (const days of [30, 7]) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-P${days}D`, 'END:VALARM')
    }
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

export function downloadIcs(text: string, fileName = 'bizguard-deadlines.ics') {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
