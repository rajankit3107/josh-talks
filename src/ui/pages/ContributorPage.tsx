import { useEffect, useMemo, useRef, useState } from 'react'
import { z } from 'zod'
import { seedLocations } from '../../data/locations.seed'
import type { SubmissionDraft } from '../../domain/submission'
import type { ContributorType } from '../../domain/submission'
import { SubmissionStatus, submissionCaptionGuidance } from '../../domain/submission'
import {
  createDraft,
  getAllDrafts,
  getConnectivity,
  getPendingCount,
  queueSubmitDraft,
  removeDraft,
} from '../../stores/submissions'
import { formatDateTime } from '../../utils/format'

const LocationSchema = z.object({
  state: z.string().min(2),
  district: z.string().min(2),
  village: z.string().min(2),
})

const DraftInputSchema = z.object({
  state: z.string().min(2, 'Select a state'),
  district: z.string().min(2, 'Select a district'),
  village: z.string().min(2, 'Enter a village'),
  caption: z.string().min(10, 'Write at least 10 characters').max(240),
})

export function ContributorPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const locations = useMemo(() => seedLocations(), [])
  const states = useMemo(() => Object.keys(locations).sort(), [locations])

  const [stateName, setStateName] = useState(states[0] ?? '')
  const districts = useMemo(() => (stateName ? locations[stateName] ?? [] : []), [locations, stateName])
  const [districtName, setDistrictName] = useState(districts[0] ?? '')
  const [village, setVillage] = useState('')
  const [contributorType, setContributorType] = useState<ContributorType>('volunteer')
  const [caption, setCaption] = useState('')
  const [imageBlob, setImageBlob] = useState<Blob | null>(null)
  const imagePreviewUrl = useMemo(() => (imageBlob ? URL.createObjectURL(imageBlob) : null), [imageBlob])

  const [drafts, setDrafts] = useState<SubmissionDraft[]>([])
  const [pendingCount, setPendingCount] = useState(0)
  const [connectivity, setConnectivity] = useState(getConnectivity())
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function refreshLists() {
    const [allDrafts, pending] = await Promise.all([getAllDrafts(), getPendingCount()])
    setDrafts(allDrafts)
    setPendingCount(pending)
  }

  useEffect(() => {
    const onOnline = () => setConnectivity(getConnectivity())
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOnline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOnline)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshLists()
  }, [])

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl)
    }
  }, [imagePreviewUrl])

  async function onPickFile(file: File | null) {
    setError(null)
    setNotice(null)
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.')
      return
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Image is too large. Please keep it under 12MB.')
      return
    }
    setImageBlob(file)
  }

  async function onSaveDraft() {
    setError(null)
    setNotice(null)

    const input = DraftInputSchema.safeParse({
      state: stateName,
      district: districtName,
      village,
      caption,
    })
    if (!input.success) {
      setError(input.error.issues[0]?.message ?? 'Please check your inputs.')
      return
    }
    if (!imageBlob) {
      setError('Add an image (capture or upload) before saving.')
      return
    }

    const location = LocationSchema.parse({
      state: input.data.state,
      district: input.data.district,
      village: input.data.village,
    })

    await createDraft({
      location,
      caption: input.data.caption.trim(),
      imageBlob,
      contributorType,
    })
    setNotice('Saved as a draft on this device.')
    setVillage('')
    setCaption('')
    setImageBlob(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    await refreshLists()
  }

  async function onSubmitNow() {
    setError(null)
    setNotice(null)

    if (!connectivity.isOnline) {
      setError('You appear offline. Save as draft and sync when online.')
      return
    }
    await onSaveDraft()
    // Mark newest draft as queued for review (simulated submit).
    const allDrafts = await getAllDrafts()
    const newest = allDrafts[0]
    if (!newest) return
    await queueSubmitDraft(newest.id)
    setNotice('Submitted. It will appear as pending in Admin for verification.')
    await refreshLists()
  }

  async function onQueueDraft(id: string) {
    setError(null)
    setNotice(null)
    await queueSubmitDraft(id)
    setNotice('Draft queued for review (pending).')
    await refreshLists()
  }

  async function onDeleteDraft(id: string) {
    setError(null)
    setNotice(null)
    await removeDraft(id)
    await refreshLists()
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="row spaceBetween wrap">
          <div>
            <h1 className="h1">Contributor</h1>
            <p className="muted">
              Minimal steps, works offline, multilingual captions supported. Status:{' '}
              <strong>{connectivity.isOnline ? 'Online' : 'Offline'}</strong>
            </p>
          </div>
          <div className="pill">
            Pending submissions: <strong>{pendingCount}</strong>
          </div>
        </div>

        {error ? <div className="alert alert--error">{error}</div> : null}
        {notice ? <div className="alert alert--ok">{notice}</div> : null}

        <div className="grid2">
          <div className="stack">
            <label className="field">
              <div className="field__label">State</div>
              <select
                className="input"
                value={stateName}
                onChange={(e) => {
                  const nextState = e.target.value
                  const nextDistricts = locations[nextState] ?? []
                  setStateName(nextState)
                  setDistrictName(nextDistricts[0] ?? '')
                }}
              >
                {states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <div className="field__label">District</div>
              <select
                className="input"
                value={districtName}
                onChange={(e) => setDistrictName(e.target.value)}
                disabled={!stateName}
              >
                {districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <div className="field__label">Village</div>
              <input
                className="input"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="e.g., Kheri, Madla, or local name"
                autoCapitalize="words"
                inputMode="text"
              />
              <div className="field__hint">We store the village string as-entered for now (MVP).</div>
            </label>

            <label className="field">
              <div className="field__label">Contributor type</div>
              <select
                className="input"
                value={contributorType}
                onChange={(e) => setContributorType(e.target.value as ContributorType)}
              >
                <option value="volunteer">Individual volunteer</option>
                <option value="ngo_partner">NGO partner</option>
                <option value="field_agent">Field agent</option>
              </select>
            </label>
          </div>

          <div className="stack">
            <div className="field">
              <div className="field__label">Photo</div>
              <div className="row gap wrap">
                <input
                  ref={fileInputRef}
                  className="input"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="field__hint">
                On mobile, this will offer the camera. Works with low-end devices.
              </div>

              {imagePreviewUrl ? (
                <div className="preview">
                  <img src={imagePreviewUrl} alt="Selected preview" />
                </div>
              ) : (
                <div className="preview preview--empty">No photo selected yet.</div>
              )}
            </div>

            <label className="field">
              <div className="field__label">Short description</div>
              <textarea
                className="input"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Describe what’s in the image (what/where/why it matters)."
                rows={4}
              />
              <div className="field__hint">{submissionCaptionGuidance}</div>
            </label>
          </div>
        </div>

        <div className="row gap wrap">
          <button className="button button--ghost" onClick={() => void onSaveDraft()}>
            Save draft (offline-safe)
          </button>
          <button className="button" onClick={() => void onSubmitNow()}>
            Submit now
          </button>
        </div>
      </section>

      <section className="card">
        <div className="row spaceBetween wrap">
          <div>
            <h2 className="h2">Drafts on this device</h2>
            <p className="muted">
              Drafts are stored locally. You can queue them for admin review (pending).
            </p>
          </div>
        </div>

        {drafts.length === 0 ? (
          <div className="muted">No drafts yet.</div>
        ) : (
          <div className="table">
            <div className="table__row table__head">
              <div>Location</div>
              <div>Caption</div>
              <div>Status</div>
              <div>Updated</div>
              <div></div>
            </div>
            {drafts.map((d) => (
              <div key={d.id} className="table__row">
                <div>
                  <div className="strong">{d.location.village}</div>
                  <div className="muted small">
                    {d.location.district}, {d.location.state}
                  </div>
                </div>
                <div className="small">{d.caption}</div>
                <div>
                  <span className={`badge badge--${badgeForStatus(d.status)}`}>{d.status}</span>
                </div>
                <div className="muted small">{formatDateTime(d.updatedAt)}</div>
                <div className="row gap">
                  {d.status === SubmissionStatus.DRAFT ? (
                    <button className="button button--small" onClick={() => void onQueueDraft(d.id)}>
                      Queue
                    </button>
                  ) : null}
                  <button className="button button--small button--danger" onClick={() => void onDeleteDraft(d.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function badgeForStatus(status: SubmissionStatus) {
  switch (status) {
    case SubmissionStatus.DRAFT:
      return 'muted'
    case SubmissionStatus.PENDING_REVIEW:
      return 'warn'
    case SubmissionStatus.APPROVED:
      return 'ok'
    case SubmissionStatus.REJECTED:
      return 'danger'
    default:
      return 'muted'
  }
}

