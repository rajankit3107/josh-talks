export type ContributorType = 'field_agent' | 'ngo_partner' | 'volunteer'

export type Location = {
  state: string
  district: string
  village: string
}

export const SubmissionStatus = {
  DRAFT: 'DRAFT',
  PENDING_REVIEW: 'PENDING_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const

export type SubmissionStatus = (typeof SubmissionStatus)[keyof typeof SubmissionStatus]

export type ReviewInfo = {
  reviewedAt: number
  reviewerId: string
  decision: 'APPROVE' | 'REJECT'
  reason?: string
}

export type SubmissionDraft = {
  id: string
  location: Location
  caption: string
  contributorType: ContributorType
  status: SubmissionStatus
  createdAt: number
  updatedAt: number
}

export type SubmissionRecord = SubmissionDraft & {
  imageObjectUrl: string
  review?: ReviewInfo
}

export const submissionCaptionGuidance =
  'Aim for a clear, specific caption: what is it, where is it, and why it matters. Avoid single-word captions.'

