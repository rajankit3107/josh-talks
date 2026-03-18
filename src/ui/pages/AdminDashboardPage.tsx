import { useEffect, useMemo, useRef, useState } from 'react'
import { seedLocations } from '../../data/locations.seed'
import type { ContributorType, SubmissionRecord } from '../../domain/submission'
import { SubmissionStatus } from '../../domain/submission'
import {
  approveSubmission,
  type CoverageStats,
  getAllSubmissions,
  getCoverageStats,
  rejectSubmission,
  resetAllData,
} from '../../stores/submissions'
import { formatDateTime } from '../../utils/format'

type Filters = {
  state: string
  district: string
  status: SubmissionStatus | 'ALL'
  contributorType: ContributorType | 'ALL'
  fromDate: string
  toDate: string
}

export function AdminDashboardPage() {
  const locations = useMemo(() => seedLocations(), [])
  const states = useMemo(() => Object.keys(locations).sort(), [locations])

  const initialState = states[0] ?? ''
  const initialDistrict = initialState ? (locations[initialState]?.[0] ?? '') : ''

  const [filters, setFilters] = useState<Filters>({
    state: initialState,
    district: initialDistrict,
    status: 'ALL',
    contributorType: 'ALL',
    fromDate: '',
    toDate: '',
  })
  const districts = useMemo(() => (filters.state ? locations[filters.state] ?? [] : []), [locations, filters.state])

  const [items, setItems] = useState<SubmissionRecord[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [coverage, setCoverage] = useState<(CoverageStats & { targetPerVillage: number }) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [targetPerDistrict, setTargetPerDistrict] = useState<number>(1000)
  const [zoomUrl, setZoomUrl] = useState<string | null>(null)
  const queueRef = useRef<HTMLDivElement | null>(null)

  async function refresh() {
    const [subs, cov] = await Promise.all([getAllSubmissions(), getCoverageStats()])
    setItems(subs)
    setCoverage(cov)
    setSelectedId((prev) => prev ?? (subs[0]?.id ?? null))
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh()
  }, [])

  useEffect(() => {
    return () => {
      for (const it of items) {
        if (it.imageObjectUrl) URL.revokeObjectURL(it.imageObjectUrl)
      }
    }
  }, [items])

  const filtered = useMemo(() => {
    const fromMs = filters.fromDate ? new Date(`${filters.fromDate}T00:00:00`).getTime() : null
    const toMs = filters.toDate ? new Date(`${filters.toDate}T23:59:59`).getTime() : null
    const q = search.trim().toLowerCase()
    return items.filter((s) => {
      if (filters.state && s.location.state !== filters.state) return false
      if (filters.district && s.location.district !== filters.district) return false
      if (filters.status !== 'ALL' && s.status !== filters.status) return false
      if (filters.contributorType !== 'ALL' && s.contributorType !== filters.contributorType) return false
      if (fromMs !== null && s.createdAt < fromMs) return false
      if (toMs !== null && s.createdAt > toMs) return false
      if (q) {
        const hay = `${s.location.village} ${s.location.district} ${s.location.state} ${s.caption}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [items, filters, search])

  const selected = useMemo(() => filtered.find((f) => f.id === selectedId) ?? filtered[0] ?? null, [filtered, selectedId])

  const districtCoverage = useMemo(() => {
    const by = coverage?.byStateDistrict?.[filters.state] ?? {}
    const rows = Object.entries(by).map(([district, v]) => ({
      district,
      ...v,
      total: v.approved + v.pending + v.rejected + v.draft,
      progress: targetPerDistrict > 0 ? Math.min(1, v.approved / targetPerDistrict) : 0,
    }))
    rows.sort((a, b) => b.approved - a.approved)
    return rows
  }, [coverage, filters.state, targetPerDistrict])

  const analytics = useMemo(() => {
    const reasonCounts = new Map<string, number>()
    const typeCounts: Record<string, number> = { volunteer: 0, ngo_partner: 0, field_agent: 0 }
    for (const it of filtered) {
      if (it.contributorType in typeCounts) typeCounts[it.contributorType] += 1
      if (it.status === SubmissionStatus.REJECTED && it.review?.reason) {
        const key = it.review.reason.trim()
        if (key) reasonCounts.set(key, (reasonCounts.get(key) ?? 0) + 1)
      }
    }
    const topReasons = [...reasonCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
    return { typeCounts, topReasons }
  }, [filtered])

  async function onApprove(id: string) {
    setError(null)
    setNotice(null)
    await approveSubmission(id)
    setNotice('Approved.')
    await refresh()
  }

  async function onReject(id: string) {
    setError(null)
    setNotice(null)
    const reason = prompt('Rejection reason (e.g., blurry, irrelevant, wrong location):') ?? ''
    if (!reason.trim()) {
      setError('Rejection requires a reason.')
      return
    }
    await rejectSubmission(id, reason.trim())
    setNotice('Rejected.')
    await refresh()
  }

  async function onReset() {
    const ok = confirm('This will delete ALL local drafts/submissions on this device. Continue?')
    if (!ok) return
    await resetAllData()
    await refresh()
  }

  function onQueueKeyDown(e: React.KeyboardEvent) {
    if (filtered.length === 0) return
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()

    const idx = Math.max(
      0,
      filtered.findIndex((f) => f.id === (selected?.id ?? null)),
    )
    const nextIdx =
      e.key === 'ArrowDown' ? Math.min(filtered.length - 1, idx + 1) : Math.max(0, idx - 1)
    const next = filtered[nextIdx]
    if (!next) return
    setSelectedId(next.id)
  }

  function exportCsv() {
    if (filtered.length === 0) return
    const rows = filtered.map((s) => ({
      id: s.id,
      state: s.location.state,
      district: s.location.district,
      village: s.location.village,
      contributorType: s.contributorType,
      status: s.status,
      caption: s.caption,
      createdAt: new Date(s.createdAt).toISOString(),
      reviewReason: s.review?.reason ?? '',
    }))
    type Row = (typeof rows)[number]
    const header: (keyof Row)[] = [
      'id',
      'state',
      'district',
      'village',
      'contributorType',
      'status',
      'caption',
      'createdAt',
      'reviewReason',
    ]
    const csv = [header.join(','), ...rows.map((r) => header.map((k) => csvCell(r[k])).join(','))].join('\n')
    downloadText(`submissions_${filters.state}_${filters.district || 'all'}.csv`, csv, 'text/csv;charset=utf-8')
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="row spaceBetween wrap">
          <div>
            <h1 className="h1">Admin</h1>
            <p className="muted">Verify submissions and monitor district-wise coverage (device-local MVP).</p>
          </div>
          <button className="button button--danger button--ghost" onClick={() => void onReset()}>
            Reset local data
          </button>
        </div>

        {error ? <div className="alert alert--error">{error}</div> : null}
        {notice ? <div className="alert alert--ok">{notice}</div> : null}

        <div className="grid2">
          <div className="card card--inset">
            <h2 className="h2">Coverage</h2>
            {coverage ? (
              <div className="stack">
                <div className="row spaceBetween">
                  <div className="muted">Approved (all)</div>
                  <div className="strong">{coverage.approvedTotal}</div>
                </div>
                <div className="row spaceBetween">
                  <div className="muted">Pending (all)</div>
                  <div className="strong">{coverage.pendingTotal}</div>
                </div>
                <div className="row spaceBetween">
                  <div className="muted">Rejected (all)</div>
                  <div className="strong">{coverage.rejectedTotal}</div>
                </div>
                <div className="hr" />
                <div className="muted small">
                  Coverage is computed from items stored on this device.
                </div>
              </div>
            ) : (
              <div className="muted">Loading coverage…</div>
            )}
          </div>

          <div className="card card--inset">
            <div className="row spaceBetween wrap">
              <h2 className="h2">Filters</h2>
              <button className="button button--small button--ghost" onClick={exportCsv} disabled={filtered.length === 0}>
                Export CSV
              </button>
            </div>
            <div className="grid2">
              <label className="field">
                <div className="field__label">State</div>
                <select
                  className="input"
                  value={filters.state}
                  onChange={(e) => {
                    const nextState = e.target.value
                    const nextDistrict = (locations[nextState] ?? [])[0] ?? ''
                    setFilters((f) => ({ ...f, state: nextState, district: nextDistrict }))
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
                <select className="input" value={filters.district} onChange={(e) => setFilters((f) => ({ ...f, district: e.target.value }))}>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <div className="field__label">Status</div>
                <select
                  className="input"
                  value={filters.status}
                  onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value as Filters['status'] }))}
                >
                  <option value="ALL">All</option>
                  <option value={SubmissionStatus.PENDING_REVIEW}>Pending</option>
                  <option value={SubmissionStatus.APPROVED}>Approved</option>
                  <option value={SubmissionStatus.REJECTED}>Rejected</option>
                  <option value={SubmissionStatus.DRAFT}>Draft</option>
                </select>
              </label>

              <label className="field">
                <div className="field__label">Contributor type</div>
                <select
                  className="input"
                  value={filters.contributorType}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, contributorType: e.target.value as Filters['contributorType'] }))
                  }
                >
                  <option value="ALL">All</option>
                  <option value="volunteer">Individual volunteer</option>
                  <option value="ngo_partner">NGO partner</option>
                  <option value="field_agent">Field agent</option>
                </select>
              </label>

              <label className="field">
                <div className="field__label">Search (village/district/caption)</div>
                <input
                  className="input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="e.g., handpump, Durga Puja, Rohtak"
                />
              </label>

              <label className="field">
                <div className="field__label">From</div>
                <input
                  className="input"
                  type="date"
                  value={filters.fromDate}
                  onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
                />
              </label>

              <label className="field">
                <div className="field__label">To</div>
                <input
                  className="input"
                  type="date"
                  value={filters.toDate}
                  onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
                />
              </label>

              <label className="field">
                <div className="field__label">Target approved per district</div>
                <input
                  className="input"
                  type="number"
                  min={1}
                  step={50}
                  value={String(targetPerDistrict)}
                  onChange={(e) => setTargetPerDistrict(Math.max(1, Number(e.target.value) || 1))}
                />
                <div className="field__hint">Used only for progress bars in this dashboard.</div>
              </label>
            </div>
          </div>
        </div>
      </section>

      <section className="grid2">
        <div className="card">
          <div className="row spaceBetween">
            <h2 className="h2">District coverage (state: {filters.state || '—'})</h2>
            <div className="pill">{districtCoverage.length} districts</div>
          </div>
          {districtCoverage.length === 0 ? (
            <div className="muted">No coverage yet for this state (on this device).</div>
          ) : (
            <div className="table">
              <div className="table__row table__head">
                <div>District</div>
                <div>Approved</div>
                <div>Pending</div>
                <div>Rejected</div>
                <div>Progress</div>
              </div>
              {districtCoverage.map((r) => (
                <button
                  key={r.district}
                  className="table__row table__rowBtn"
                  onClick={() => setFilters((f) => ({ ...f, district: r.district }))}
                  title="Click to filter queue to this district"
                >
                  <div className="strong">{r.district}</div>
                  <div>{r.approved}</div>
                  <div className="muted">{r.pending}</div>
                  <div className="muted">{r.rejected}</div>
                  <div>
                    <div className="progress">
                      <div className="progress__bar" style={{ width: `${Math.round(r.progress * 100)}%` }} />
                    </div>
                    <div className="muted small">
                      {r.approved}/{targetPerDistrict}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="h2">Quick analytics (current filters)</h2>
          <div className="grid2">
            <div className="card card--inset">
              <div className="muted small">Contributor type</div>
              <div className="stack">
                <div className="row spaceBetween">
                  <div className="muted">Volunteer</div>
                  <div className="strong">{analytics.typeCounts.volunteer}</div>
                </div>
                <div className="row spaceBetween">
                  <div className="muted">NGO partner</div>
                  <div className="strong">{analytics.typeCounts.ngo_partner}</div>
                </div>
                <div className="row spaceBetween">
                  <div className="muted">Field agent</div>
                  <div className="strong">{analytics.typeCounts.field_agent}</div>
                </div>
              </div>
            </div>

            <div className="card card--inset">
              <div className="muted small">Top rejection reasons</div>
              {analytics.topReasons.length === 0 ? (
                <div className="muted small">No rejection reasons in this filtered view.</div>
              ) : (
                <div className="stack">
                  {analytics.topReasons.map(([reason, count]) => (
                    <div key={reason} className="row spaceBetween">
                      <div className="small">{reason}</div>
                      <div className="pill">{count}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="grid2">
        <div className="card">
          <div className="row spaceBetween">
            <h2 className="h2">Queue</h2>
            <div className="pill">{filtered.length} items</div>
          </div>

          {filtered.length === 0 ? (
            <div className="muted">No matching items.</div>
          ) : (
            <div className="listbox" ref={queueRef} tabIndex={0} onKeyDown={onQueueKeyDown} aria-label="Submission queue (use arrow keys)">
              {filtered.map((s) => (
                <button
                  key={s.id}
                  className={s.id === (selected?.id ?? null) ? 'listbox__item isActive' : 'listbox__item'}
                  onClick={() => setSelectedId(s.id)}
                >
                  <div className="row spaceBetween">
                    <div className="strong">{s.location.village}</div>
                    <span className={`badge badge--${badgeForStatus(s.status)}`}>{s.status}</span>
                  </div>
                  <div className="muted small">
                    {s.location.district}, {s.location.state} • {formatDateTime(s.createdAt)}
                  </div>
                  {s.status === SubmissionStatus.REJECTED && s.review?.reason ? (
                    <div className="small danger">Rejected: {s.review.reason}</div>
                  ) : null}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="row spaceBetween">
            <h2 className="h2">Review</h2>
            {selected ? <div className="pill">ID: {selected.id.slice(0, 8)}</div> : null}
          </div>

          {!selected ? (
            <div className="muted">Select an item to review.</div>
          ) : (
            <ReviewPanel
              item={selected}
              onApprove={() => void onApprove(selected.id)}
              onReject={() => void onReject(selected.id)}
              onZoom={() => setZoomUrl(selected.imageObjectUrl)}
            />
          )}
        </div>
      </section>

      {zoomUrl ? (
        <div className="modalOverlay" role="dialog" aria-modal="true" onClick={() => setZoomUrl(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row spaceBetween">
              <div className="strong">Image preview</div>
              <button className="button button--small button--ghost" onClick={() => setZoomUrl(null)}>
                Close
              </button>
            </div>
            <div className="modal__body">
              <img className="modal__img" src={zoomUrl} alt="Zoomed submission" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function ReviewPanel({
  item,
  onApprove,
  onReject,
  onZoom,
}: {
  item: SubmissionRecord
  onApprove: () => void
  onReject: () => void
  onZoom: () => void
}) {
  return (
    <div className="stack">
      <div className="muted small">
        {item.location.village}, {item.location.district}, {item.location.state}
      </div>
      <div
        className="preview preview--clickable"
        role="button"
        tabIndex={0}
        onClick={onZoom}
        onKeyDown={(e) => (e.key === 'Enter' ? onZoom() : null)}
      >
        <img src={item.imageObjectUrl} alt={item.caption} />
      </div>
      <div className="card card--inset">
        <div className="strong">Caption</div>
        <div className="small">{item.caption}</div>
      </div>
      <div className="row gap wrap">
        <button className="button" onClick={onApprove} disabled={item.status === SubmissionStatus.APPROVED}>
          Approve
        </button>
        <button className="button button--danger" onClick={onReject} disabled={item.status === SubmissionStatus.REJECTED}>
          Reject
        </button>
      </div>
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

function csvCell(value: unknown) {
  const s = String(value ?? '')
  const escaped = s.replaceAll('"', '""')
  return `"${escaped}"`
}

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

