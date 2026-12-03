import { ArrowRight, GripVertical, KanbanSquare } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/context'
import { ErrorScreen, fullPageError } from '../../components/ErrorScreen'
import { LoadError } from '../../components/Feedback'
import { HexPattern } from '../../components/Honeycomb'
import { ExpiryBadge, LicenceDisclaimer } from '../../components/LicenceBits'
import { useTitle } from '../../components/hooks'
import { useReveal } from '../../components/motion'
import { api } from '../../lib/api'
import { toast } from '../../lib/feedback'
import { LEVEL_LABEL, STATUS_LABEL, type LicenceItem } from '../../lib/licences'
import { useOverview } from './LicencesHome'
import { LoadingScreen } from '../../components/LoadingScreen'
import { Dropdown } from '../../components/form/Dropdown'

/** Board columns. Dropping a card sets the first status of its column. */
const COLUMNS: { key: string; title: string; hint: string; statuses: string[] }[] = [
  { key: 'start', title: 'To start', hint: 'Not started yet', statuses: ['NOT_STARTED', 'REQUIRED', 'POTENTIALLY_APPLICABLE'] },
  { key: 'docs', title: 'Collecting documents', hint: 'Gathering what the application needs', statuses: ['DOCUMENTS_COLLECTED'] },
  { key: 'submitted', title: 'Submitted', hint: 'Application filed', statuses: ['SUBMITTED'] },
  { key: 'review', title: 'Under review', hint: 'With the authority', statuses: ['UNDER_REVIEW'] },
  { key: 'done', title: 'Approved / active', hint: 'You hold it', statuses: ['APPROVED', 'ACTIVE'] },
  { key: 'attention', title: 'Needs attention', hint: 'Renewal, expired or rejected', statuses: ['RENEWAL_IN_PROGRESS', 'RENEWAL_DUE', 'EXPIRED', 'REJECTED'] },
]
const columnOf = (status: string) => COLUMNS.find((c) => c.statuses.includes(status))?.key ?? 'start'

/** Application tracker: tracked licences as cards you drag (or move with the menu) between stages. */
export function LicenceBoard() {
  useTitle('Application tracker')
  const { me } = useAuth()
  const canEdit = me?.user.role === 'OWNER' || me?.user.role === 'COMPLIANCE_MANAGER'
  const { data, error, load } = useOverview()
  const [items, setItems] = useState<LicenceItem[]>([])
  const [over, setOver] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)
  useReveal(root, [data])

  useEffect(() => { if (data) setItems(data.items.filter((i) => i.instance)) }, [data])

  async function move(code: string, col: string) {
    const item = items.find((i) => i.code === code)
    const target = COLUMNS.find((c) => c.key === col)
    if (!item?.instance || !target || columnOf(item.instance.status) === col) return
    const status = target.statuses[0]
    const before = items
    setItems((list) => list.map((i) => (i.code === code ? { ...i, instance: { ...i.instance!, status, storedStatus: status } } : i)))
    try {
      await api(`/licences/${item.instance.id}`, { method: 'PUT', body: JSON.stringify({ status }) })
      toast.success(`Moved to ${target.title}`, item.name)
    } catch (err) {
      setItems(before)
      toast.fromError(err, { what: 'move the licence' })
    }
  }

  const onDrop = (col: string) => (e: DragEvent) => {
    e.preventDefault()
    const code = e.dataTransfer.getData('text/plain')
    setOver(null)
    setDragging(null)
    if (code) void move(code, col)
  }

  const fatal = fullPageError(error)
  if (fatal) return <ErrorScreen config={fatal} onRetry={load} />

  return (
    <div ref={root} className="lic-page">
      <div className="page-head">
        <div>
          <h1>Application tracker</h1>
          <p>Every licence you track, by where its application stands. {canEdit ? 'Drag a card to another column, or use its Move menu.' : 'Only owners and compliance managers can move cards.'}</p>
        </div>
        <Link className="btn btn-secondary btn-sm" to="/app/licences/register">Open register <ArrowRight size={16} /></Link>
      </div>

      {!!error && <LoadError error={error} what="your licences" onRetry={load} />}
      {!data && !error && <LoadingScreen inline label="Loading the tracker" sub="Sorting your applications by stage" />}

      {data && items.length === 0 && (
        <div className="card empty">
          <HexPattern />
          <div className="icon-tile"><KanbanSquare size={20} /></div>
          <p>Nothing to track yet. Choose Track on a licence in "What do I need?" and it appears here.</p>
          <Link className="btn btn-primary btn-sm" to="/app/licences/needs">What do I need? <ArrowRight size={16} /></Link>
        </div>
      )}

      {data && items.length > 0 && (
        <div className="lic-board" role="list" aria-label="Application stages">
          {COLUMNS.map((c) => {
            const cards = items.filter((i) => columnOf(i.instance!.status) === c.key)
            return (
              <section key={c.key} role="listitem" aria-labelledby={`col-${c.key}`} data-reveal
                className={`lic-col c-${c.key}${over === c.key ? ' over' : ''}${dragging ? ' droppable' : ''}`}
                onDragOver={canEdit ? (e) => { e.preventDefault(); setOver(c.key) } : undefined}
                onDragLeave={canEdit ? () => setOver((o) => (o === c.key ? null : o)) : undefined}
                onDrop={canEdit ? onDrop(c.key) : undefined}>
                <header className="lic-col-head">
                  <h2 id={`col-${c.key}`}>{c.title}</h2>
                  <span className="lic-col-n">{cards.length}</span>
                  <p>{c.hint}</p>
                </header>
                <ul className="lic-col-list">
                  {cards.map((i) => {
                    const inst = i.instance!
                    return (
                      <li key={i.code} className={`lic-card${dragging === i.code ? ' dragging' : ''}`} draggable={canEdit}
                        onDragStart={(e) => { e.dataTransfer.setData('text/plain', i.code); e.dataTransfer.effectAllowed = 'move'; setDragging(i.code) }}
                        onDragEnd={() => { setDragging(null); setOver(null) }}>
                        {canEdit && <GripVertical size={15} className="lic-card-grip" aria-hidden="true" />}
                        <Link to={`/app/licences/r/${i.code}`} className="lic-card-name">{i.name}</Link>
                        <small>{i.authority?.name ?? '–'} · {LEVEL_LABEL[i.level]}</small>
                        <span className="lic-card-status">{STATUS_LABEL[inst.status] ?? inst.status}</span>
                        {inst.docsRequired > 0 && (
                          <span className="lic-card-docs" title={`${inst.docsDone} of ${inst.docsRequired} documents`}>
                            <i style={{ width: `${Math.round((inst.docsDone / inst.docsRequired) * 100)}%` }} />
                          </span>
                        )}
                        {inst.expiresOn && <ExpiryBadge state={inst.expiry.state} daysLeft={inst.expiry.daysLeft} />}
                        {canEdit && (
                          <Dropdown compact hideLabel className="lic-card-move" id={`mv-${i.code}`} label={`Move ${i.name} to`} value="" placeholder="Move to…"
                            onChange={(v) => void move(i.code, v)} options={COLUMNS.filter((x) => x.key !== c.key).map((x) => ({ value: x.key, label: x.title }))} />
                        )}
                      </li>
                    )
                  })}
                  {cards.length === 0 && <li className="lic-col-empty">{dragging ? 'Drop here' : 'Nothing here'}</li>}
                </ul>
              </section>
            )
          })}
        </div>
      )}
      <LicenceDisclaimer />
    </div>
  )
}
