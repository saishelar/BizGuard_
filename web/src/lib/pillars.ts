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
      { label: 'CERT-In rules', sub: 'Cyber security directions, rules and guidelines, in plain words', to: '/cert-in' },
      { label: 'Evidence & readiness', sub: 'Upload proof and see the weighted score', to: '/app/evidence', hideFor: ['ADMIN'] },
      { label: 'Tasks', sub: 'Gaps, renewals and team work, with owners and dates', to: '/app/tasks', hideFor: ['ADMIN'] },
      { label: 'Rules library', sub: 'Manage applicability rules', to: '/app/admin', roles: ['ADMIN'] },
    ],
  },
  {
    key: 'schemes',
    label: 'Schemes',
    title: 'Government scheme intelligence',
    blurb: 'Find central and state schemes you may be eligible for, with a reason for every check, the documents and the official link.',
    icon: Landmark,
    items: [
      { label: 'Scheme finder', sub: 'Central and state schemes matched to your profile, with reasons', to: '/app/schemes' },
      { label: 'Schemes by state', sub: 'Browse schemes in all 28 states and 8 union territories', to: '/app/schemes/states' },
      { label: 'My applications', sub: 'Saved schemes, documents ready and next dates', to: '/app/schemes/tracker', hideFor: ['ADMIN'] },
      { label: 'Eligibility questions', sub: 'A few optional answers that settle more checks', to: '/app/schemes/quiz', roles: ['OWNER', 'COMPLIANCE_MANAGER'] },
    ],
  },
  {
    key: 'licenses',
    label: 'Licenses',
    title: 'Licenses & registrations',
    blurb: 'Keep Udyam, GST, PAN and other licences in one place and see what is due for renewal.',
    icon: BadgeCheck,
    items: [
      { label: 'Licences overview', sub: 'Readiness, renewals and what to do next', to: '/app/licences', hideFor: ['ADMIN'] },
      { label: 'Set up my business', sub: 'Answer a few questions to find likely licences', to: '/app/licences/setup', hideFor: ['ADMIN', 'CONSULTANT'] },
      { label: 'What do I need?', sub: 'Udyam, GST, PAN and licences, with reasons', to: '/app/licences/needs', hideFor: ['ADMIN'] },
      { label: 'Licence register', sub: 'Numbers, issue and expiry dates, documents', to: '/app/licences/register', hideFor: ['ADMIN'] },
      { label: 'Application tracker', sub: 'Drag licences through application stages', to: '/app/licences/board', hideFor: ['ADMIN'] },
      { label: 'Renewals calendar', sub: 'Expiries, reminders and deadlines in one view', to: '/app/licences/calendar', hideFor: ['ADMIN'] },
      { label: 'Expansion planner', sub: 'See what a new state or activity would add', to: '/app/licences/planner', roles: ['OWNER', 'COMPLIANCE_MANAGER'] },
      { label: 'Licence report', sub: 'One-page summary to print or save as PDF', to: '/app/licences/report', hideFor: ['ADMIN'] },
      { label: 'Licence data', sub: 'Requirements, rules and source checks', to: '/app/admin/licences', roles: ['ADMIN'] },
    ],
  },
]

export function visibleItems(p: Pillar, role: Role): PillarItem[] {
  return p.items.filter((i) => (!i.roles || i.roles.includes(role)) && !i.hideFor?.includes(role))
}
