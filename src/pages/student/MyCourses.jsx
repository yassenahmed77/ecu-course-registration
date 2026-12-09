// UC-04 Drop Courses — DFD Process 3.0 (update D3)
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { canDrop } from '../../lib/rules.js'
import { daysBetween, formatDate, formatDateTime, formatDays, formatTimeRange, getToday } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

export default function MyCourses() {
  const { settings, period, enrollments, reloadEnrollments } = useApp()
  const semester = settings.current_semester
  const today = getToday(settings)
  const drop = canDrop(period, today)

  const [confirming, setConfirming] = useState(null) // the enrollment waiting for confirmation
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  // a ref changes immediately (state only after re-render): blocks double clicks / double submits
  const busyRef = useRef(false)

  const thisSemester = enrollments.filter((e) => e.sections && e.sections.semester === semester)
  const enrolled = thisSemester.filter((e) => e.status === 'enrolled')
  const dropped = thisSemester.filter((e) => e.status === 'dropped')

  async function handleDrop() {
    if (busyRef.current) return
    const enrollment = confirming
    busyRef.current = true
    setBusy(true)
    setNotice(null)
    try {
      await api.dropEnrollment(enrollment.id)
      await api.logAudit('DROP', `Section: ${enrollment.section_id}`).catch(() => {})
      await reloadEnrollments()
      setNotice({ type: 'success', text: `Dropped ${enrollment.section_id} — ${enrollment.sections.courses.title}.` })
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setConfirming(null)
      busyRef.current = false
      setBusy(false)
    }
  }

  // "Drop deadline: 5 Feb 2027 (27 days left)"
  let deadlineText = 'No drop deadline is set.'
  if (period) {
    const left = daysBetween(today, period.drop_deadline)
    deadlineText = drop.ok
      ? `Drop deadline: ${formatDate(period.drop_deadline)} (${left === 0 ? 'last day today' : `${left} day${left === 1 ? '' : 's'} left`})`
      : `Drop deadline: ${formatDate(period.drop_deadline)} — Drop deadline has passed`
  }

  return (
    <div>
      <div className="page-header">
        <h1>My Courses</h1>
        <p>Sections you are registered in for {semester}. You can drop a section until the drop deadline.</p>
      </div>

      {notice && <Notice type={notice.type}>{notice.text}</Notice>}

      <section className="card">
        <div className="card-head">
          <h2>Registered sections</h2>
          <span className={`badge ${drop.ok ? 'badge-grey' : 'badge-red'}`}>{deadlineText}</span>
        </div>

        {enrolled.length === 0 ? (
          <div className="empty">
            <p>You are not registered in any course yet.</p>
            <Link to="/student/browse" className="btn btn-secondary">
              Browse courses
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Course</th>
                  <th className="num">Hours</th>
                  <th>Instructor</th>
                  <th>Days</th>
                  <th>Time</th>
                  <th>Room</th>
                  <th className="actions-col"></th>
                </tr>
              </thead>
              <tbody>
                {enrolled.map((e) => (
                  <tr key={e.id}>
                    <td data-label="Section" className="nowrap">
                      <strong>{e.section_id}</strong>
                    </td>
                    <td data-label="Course">{e.sections.courses.title}</td>
                    <td data-label="Credit hours" className="num">
                      {e.sections.courses.credit_hours}
                    </td>
                    <td data-label="Instructor">{e.sections.instructor}</td>
                    <td data-label="Days">{formatDays(e.sections.days)}</td>
                    <td data-label="Time" className="nowrap">
                      {formatTimeRange(e.sections.start_time, e.sections.end_time)}
                    </td>
                    <td data-label="Room">{e.sections.room}</td>
                    <td data-label="" className="actions-cell">
                      <button
                        type="button"
                        className="btn btn-small btn-danger"
                        disabled={!drop.ok || busy}
                        onClick={() => setConfirming(e)}
                      >
                        Drop
                      </button>
                      {!drop.ok && <div className="hint">Drop deadline has passed</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Inline confirmation panel (instead of window.confirm) */}
        {confirming && (
          <div className="confirm-box">
            <p>
              Drop <strong>{confirming.section_id}</strong> — {confirming.sections.courses.title}? Your seat will be given
              up.
            </p>
            <div className="button-row">
              <button type="button" className="btn btn-danger-solid" onClick={handleDrop} disabled={busy}>
                {busy ? 'Dropping…' : 'Yes, drop this section'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setConfirming(null)} disabled={busy}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Dropped this semester</h2>
        {dropped.length === 0 ? (
          <p className="empty-inline">None.</p>
        ) : (
          <ul className="dropped-list">
            {dropped.map((e) => (
              <li key={e.id}>
                {e.section_id} — {e.sections.courses.title}{' '}
                <span className="muted small">(dropped {formatDateTime(e.dropped_at)})</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
