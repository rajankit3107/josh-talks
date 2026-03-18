import { openDB } from 'idb'
import { SubmissionStatus } from '../domain/submission'
import type { ContributorType, Location, ReviewInfo, SubmissionDraft, SubmissionRecord } from '../domain/submission'

const DB_NAME = 'jt_india_image_collection'
const DB_VERSION = 1

const STORE = {
  drafts: 'drafts',
  blobs: 'blobs',
} as const

type DraftRow = SubmissionDraft
type BlobRow = { id: string; image: Blob }

export type CoverageStats = {
  approvedTotal: number
  pendingTotal: number
  rejectedTotal: number
  draftTotal: number
  byStateDistrict: Record<string, Record<string, { approved: number; pending: number; rejected: number; draft: number }>>
}

export function getConnectivity() {
  return { isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true }
}

function id() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id_${Math.random().toString(16).slice(2)}_${Date.now()}`
}

async function db() {
  return await openDB(DB_NAME, DB_VERSION, {
    upgrade(upgradeDb) {
      if (!upgradeDb.objectStoreNames.contains(STORE.drafts)) {
        const s = upgradeDb.createObjectStore(STORE.drafts, { keyPath: 'id' })
        s.createIndex('status', 'status')
        s.createIndex('updatedAt', 'updatedAt')
        s.createIndex('createdAt', 'createdAt')
        s.createIndex('state', 'location.state')
        s.createIndex('stateDistrict', ['location.state', 'location.district'])
      }
      if (!upgradeDb.objectStoreNames.contains(STORE.blobs)) {
        upgradeDb.createObjectStore(STORE.blobs, { keyPath: 'id' })
      }
    },
  })
}

export async function createDraft(input: {
  location: Location
  caption: string
  imageBlob: Blob
  contributorType: ContributorType
}) {
  const now = Date.now()
  const draft: DraftRow = {
    id: id(),
    location: input.location,
    caption: input.caption,
    contributorType: input.contributorType,
    status: SubmissionStatus.DRAFT,
    createdAt: now,
    updatedAt: now,
  }
  const d = await db()
  const tx = d.transaction([STORE.drafts, STORE.blobs], 'readwrite')
  await Promise.all([
    tx.objectStore(STORE.drafts).put(draft),
    tx.objectStore(STORE.blobs).put({ id: draft.id, image: input.imageBlob } satisfies BlobRow),
    tx.done,
  ])
  return draft.id
}

export async function getAllDrafts(): Promise<SubmissionDraft[]> {
  const d = await db()
  const all = (await d.getAll(STORE.drafts)) as DraftRow[]
  return all.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getPendingCount() {
  const d = await db()
  const index = d.transaction(STORE.drafts).store.index('status')
  const pending = (await index.getAll(SubmissionStatus.PENDING_REVIEW)) as DraftRow[]
  return pending.length
}

export async function queueSubmitDraft(draftId: string) {
  const d = await db()
  const row = (await d.get(STORE.drafts, draftId)) as DraftRow | undefined
  if (!row) return
  row.status = SubmissionStatus.PENDING_REVIEW
  row.updatedAt = Date.now()
  await d.put(STORE.drafts, row)
}

export async function removeDraft(draftId: string) {
  const d = await db()
  const tx = d.transaction([STORE.drafts, STORE.blobs], 'readwrite')
  await Promise.all([tx.objectStore(STORE.drafts).delete(draftId), tx.objectStore(STORE.blobs).delete(draftId), tx.done])
}

export async function getAllSubmissions(): Promise<SubmissionRecord[]> {
  const d = await db()
  const all = (await d.getAll(STORE.drafts)) as DraftRow[]
  const blobs = (await d.getAll(STORE.blobs)) as BlobRow[]
  const blobById = new Map(blobs.map((b) => [b.id, b.image]))

  const sorted = all.sort((a, b) => b.createdAt - a.createdAt)
  return sorted.map((row) => {
    const image = blobById.get(row.id)
    const url = image ? URL.createObjectURL(image) : ''
    return { ...row, imageObjectUrl: url } satisfies SubmissionRecord
  })
}

export async function approveSubmission(id: string) {
  const d = await db()
  const row = (await d.get(STORE.drafts, id)) as (DraftRow & { review?: ReviewInfo }) | undefined
  if (!row) return
  row.status = SubmissionStatus.APPROVED
  row.updatedAt = Date.now()
  row.review = {
    reviewedAt: Date.now(),
    reviewerId: 'admin',
    decision: 'APPROVE',
  }
  await d.put(STORE.drafts, row)
}

export async function rejectSubmission(id: string, reason: string) {
  const d = await db()
  const row = (await d.get(STORE.drafts, id)) as (DraftRow & { review?: ReviewInfo }) | undefined
  if (!row) return
  row.status = SubmissionStatus.REJECTED
  row.updatedAt = Date.now()
  row.review = {
    reviewedAt: Date.now(),
    reviewerId: 'admin',
    decision: 'REJECT',
    reason,
  }
  await d.put(STORE.drafts, row)
}

export async function getCoverageStats(targetPerVillage = 1000): Promise<CoverageStats & { targetPerVillage: number }> {
  const d = await db()
  const all = (await d.getAll(STORE.drafts)) as (DraftRow & { review?: ReviewInfo })[]

  const stats: CoverageStats & { targetPerVillage: number } = {
    targetPerVillage,
    approvedTotal: 0,
    pendingTotal: 0,
    rejectedTotal: 0,
    draftTotal: 0,
    byStateDistrict: {},
  }

  for (const s of all) {
    const state = s.location.state
    const district = s.location.district
    stats.byStateDistrict[state] ??= {}
    stats.byStateDistrict[state][district] ??= { approved: 0, pending: 0, rejected: 0, draft: 0 }

    const bucket = stats.byStateDistrict[state][district]
    switch (s.status) {
      case SubmissionStatus.APPROVED:
        stats.approvedTotal += 1
        bucket.approved += 1
        break
      case SubmissionStatus.PENDING_REVIEW:
        stats.pendingTotal += 1
        bucket.pending += 1
        break
      case SubmissionStatus.REJECTED:
        stats.rejectedTotal += 1
        bucket.rejected += 1
        break
      case SubmissionStatus.DRAFT:
      default:
        stats.draftTotal += 1
        bucket.draft += 1
        break
    }
  }

  return stats
}

export async function resetAllData() {
  const d = await db()
  const tx = d.transaction([STORE.drafts, STORE.blobs], 'readwrite')
  await Promise.all([tx.objectStore(STORE.drafts).clear(), tx.objectStore(STORE.blobs).clear(), tx.done])
}

