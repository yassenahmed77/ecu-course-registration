// UC-04 Drop Courses — DFD Process 3.0 (update D3)
import { useState } from 'react'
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

  const thisSemester = enrollments.filter((e) => e.sections && e.sections.semester === semester)
  const enrolled = thisSemester.filter((e) => e.status === 'enrolled')
  const dropped = thisSemester.filter((e) => e.status === 'dropped')

  async function handleDrop() {
    const enrollment = confirming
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
      <h1>My Courses</h1>
      <p className="page-desc">Sections you are registered in for {semester}. You can drop a section until the drop deadline.</p>

      {notice && <Notice type={notice.type}>{notice.text}</Notice>}
      <p className={drop.ok ? '' : 'error-text'}>{deadlineText}</p>

      {enrolled.length === 0 ? (
        <p className="muted">You are not registered in any section this semester.</p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Section</th>
                <th>Course</th>
                <th className="num">Credit hours</th>
                <th>Instructor</th>
                <th>Days</th>
                <th>Time</th>
                <th>Room</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {enrolled.map((e) => (
                <tr key={e.id}>
                  <td className="nowrap">{e.section_id}</td>
                  <td>{e.sections.courses.title}</td>
                  <td className="num">{e.sections.courses.credit_hours}</td>
                  <td>{e.sections.instructor}</td>
                  <td>{formatDays(e.sections.days)}</td>
                  <td className="nowrap">{formatTimeRange(e.sections.start_time, e.sections.end_time)}</td>
                  <td>{e.sections.room}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-small btn-danger"
                      disabled={!drop.ok || busy}
                      title={drop.ok ? '' : 'Drop deadline has passed'}
                      onClick={() => setConfirming(e)}
                    >
                      Drop
                    </button>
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
          <button type="button" className="btn btn-danger" onClick={handleDrop} disabled={busy}>
            {busy ? 'Dropping…' : 'Yes, drop this section'}
          </button>{' '}
          <button type="button" className="btn btn-secondary" onClick={() => setConfirming(null)} disabled={busy}>
            Cancel
          </button>
        </div>
      )}

      <h2>Dropped this semester</h2>
      {dropped.length === 0 ? (
        <p className="muted">None.</p>
      ) : (
        <ul className="dropped-list">
          {dropped.map((e) => (
            <li key={e.id}>
              {e.section_id} — {e.sections.courses.title} (dropped {formatDateTime(e.dropped_at)})
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
