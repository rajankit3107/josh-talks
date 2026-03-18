import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCoverageStats, getPendingCount } from '../../stores/submissions'

export function HomePage() {
  const [pending, setPending] = useState<number | null>(null)
  const [approved, setApproved] = useState<number | null>(null)
  const [rejected, setRejected] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [p, cov] = await Promise.all([getPendingCount(), getCoverageStats()])
      if (cancelled) return
      setPending(p)
      setApproved(cov.approvedTotal)
      setRejected(cov.rejectedTotal)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="stack">
      <section className="card card--hero">
        <div className="heroGrid">
          <div className="stack">
            <h1 className="h1">Collect location-verified images from every village.</h1>
            <p className="muted">
              Capture <strong>images + short descriptions</strong> with offline drafts, then verify
              quality and coverage in the admin dashboard.
            </p>

            <div className="row gap wrap">
              <Link className="button" to="/contribute">
                Start contributing
              </Link>
              <Link className="button button--ghost" to="/admin">
                Open admin dashboard
              </Link>
            </div>
          </div>

          <div className="stack">
            <div className="kpis">
              <div className="kpi">
                <div className="kpi__label">Pending review (local)</div>
                <div className="kpi__value">{pending ?? '—'}</div>
              </div>
              <div className="kpi">
                <div className="kpi__label">Approved (local)</div>
                <div className="kpi__value">{approved ?? '—'}</div>
              </div>
              <div className="kpi">
                <div className="kpi__label">Rejected (local)</div>
                <div className="kpi__value">{rejected ?? '—'}</div>
              </div>
              <div className="kpi">
                <div className="kpi__label">Offline-first</div>
                <div className="kpi__value">Yes</div>
              </div>
            </div>
            <div className="muted small">
              Stats reflect what’s stored on this device in MVP mode (IndexedDB).
            </div>
          </div>
        </div>
      </section>

      <section className="tileGrid">
        <Link className="tileLink" to="/contribute">
          <div className="tileLink__title">Contributor flow</div>
          <div className="tileLink__desc">
            Select district, capture/upload, write caption, save drafts offline, submit when ready.
          </div>
        </Link>
        <Link className="tileLink" to="/admin">
          <div className="tileLink__title">Admin verification</div>
          <div className="tileLink__desc">
            Filter by state/district/status/type/date and approve/reject with reasons.
          </div>
        </Link>
      </section>

      <section className="grid2">
        <div className="card">
          <h2 className="h2">What good data looks like</h2>
          <ul className="list">
            <li>Sharp, well-lit, relevant subject</li>
            <li>Caption explains what/where (local language allowed)</li>
            <li>Correct state/district + village</li>
          </ul>
        </div>
        <div className="card">
          <h2 className="h2">Why it matters</h2>
          <ul className="list">
            <li>Improves model understanding of Indian contexts</li>
            <li>Reduces rural/region bias in evaluation</li>
            <li>Builds coverage across districts systematically</li>
          </ul>
        </div>
      </section>
    </div>
  )
}

