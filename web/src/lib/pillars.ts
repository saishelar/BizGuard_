import { BadgeCheck, FileCheck2, Landmark, type LucideIcon } from 'lucide-react'
import type { Role } from './api'

/**
 * BizGuard's three main features. Every app screen sits under one of them,
 * so the header menu and the Overview cards are built from this list.
 * An item without `to` is planned and shows a "Soon" chip.
 */
export interface PillarItem {
  label: string
  sub: string
  to?: string
  /** Only these roles see the item. Omit for everyone. */
  roles?: Role[]
  /** These roles do not see the item. */
  hideFor?: Role[]
}

export interface Pillar {
  key: 'compliance' | 'schemes' | 'licenses'
  label: string
  title: string
  blurb: string
  icon: LucideIcon
  items: PillarItem[]
}

export const PILLARS: Pillar[] = [
  {
    key: 'compliance',
    label: 'Compliance',
    title: 'Compliance & readiness',
    blurb: 'See which frameworks may apply, back them with proof and track your readiness score.',
    icon: FileCheck2,
    items: [
      { label: 'Applicability', sub: 'What may apply to your business, with reasons', to: '/app/applicability', hideFor: ['ADMIN'] },
      { label: 'Frameworks', sub: 'Requirements in each framework', to: '/app/library' },
      { label: 'DPDP law', sub: 'Digital Personal Data Protection Act, in plain words', to: '/dpdp' },
      { label: 'Evidence', sub: 'Upload and link your proof' },
      { label: 'Gaps & readiness', sub: 'Weighted score with the formula shown' },
      { label: 'Tasks', sub: 'Turn gaps into owned, dated work' },
      { label: 'Rules library', sub: 'Manage applicability rules', to: '/app/admin', roles: ['ADMIN'] },
    ],
  },
  {
    key: 'schemes',
    label: 'Schemes',
    title: 'Government scheme intelligence',
    blurb: 'Find government schemes you may be eligible for, with a pass or fail reason for each criterion.',
    icon: Landmark,
    items: [
      { label: 'Scheme matching', sub: 'Schemes that may fit your profile' },
      { label: 'Eligibility reasons', sub: 'Which criteria pass and which fail' },
      { label: 'Application readiness', sub: 'Documents you still need to apply' },
    ],
  },
  {
    key: 'licenses',
    label: 'Licenses',
    title: 'Licenses & registrations',
    blurb: 'Keep Udyam, GST, PAN and other licences in one place and see what is due for renewal.',
    icon: BadgeCheck,
    items: [
      { label: 'Registrations checklist', sub: 'Udyam, GST, PAN and licences as applicable' },
      { label: 'Licence register', sub: 'Numbers, issue and expiry dates, documents' },
      { label: 'Renewals & deadlines', sub: 'What is due next, with reminders' },
    ],
  },
]

export function visibleItems(p: Pillar, role: Role): PillarItem[] {
  return p.items.filter((i) => (!i.roles || i.roles.includes(role)) && !i.hideFor?.includes(role))
}
