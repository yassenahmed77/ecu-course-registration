// UC-03 Register Courses — DFD Process 3.0 (3.1–3.4)
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { sectionsOverlap, validateRegistration } from '../../lib/rules.js'
import { getToday } from '../../lib/format.js'
import Schedule from '../../components/Schedule.jsx'
import Notice from '../../components/Notice.jsx'
import ValidationChecklist from '../../components/ValidationChecklist.jsx'
import TimetableGrid from '../../components/TimetableGrid.jsx'

// Enrolled sections of this semester, as plain section rows
function currentSections(enrollments, semester) {
  return enrollments
    .filter((e) => e.status === 'enrolled' && e.sections && e.sections.semester === semester)
    .map((e) => e.sections)
}

export default function Register() {
  const { profile, settings, period, enrollments, cart, removeFromCart, clearCart, reloadEnrollments, reloadSettings } =
    useApp()
  const semester = settings.current_semester

  const [courses, setCourses] = useState([])
  const [sections, setSections] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // a ref changes immediately (state only after re-render): blocks double clicks / double submits
  const busyRef = useRef(false)
  // result of the last "Check and register": { checks, saved, saveMessage, notice }
  const [result, setResult] = useState(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([api.getCourses(), api.getSections(semester, { publishedOnly: true })])
      .then(([c, s]) => {
        if (cancelled) return
        setCourses(c)
        setSections(s)
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoaded(true))
    return () => {
      cancelled = true
    }
  }, [semester])

  const coursesByCode = Object.fromEntries(courses.map((c) => [c.code, c]))
  const creditsOf = (list) => list.reduce((sum, s) => sum + (coursesByCode[s.course_code]?.credit_hours || 0), 0)

  const cartSections = cart.map((id) => sections.find((s) => s.id === id)).filter(Boolean)
  const enrolledSections = currentSections(enrollments, semester)
  const enrolledCredits = creditsOf(enrolledSections)
  const cartCredits = creditsOf(cartSections)
  const total = enrolledCredits + cartCredits

  // Timetable preview: enrolled + cart, clashing blocks get a red border
  const previewItems = [
    ...enrolledSections.map((s) => ({ section: s, kind: 'enrolled' })),
    ...cartSections.map((s) => ({ section: s, kind: 'cart' })),
  ].map((item, i, all) => ({
    ...item,
    title: coursesByCode[item.section.course_code]?.title,
    clash: all.some((other, j) => j !== i && sectionsOverlap(item.section, other.section)),
  }))

  function handleRemove(id) {
    removeFromCart(id)
    setResult(null)
  }

  async function handleCheckAndRegister() {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError('')
    setResult(null)
    try {
      // 1. Fresh data: seats, enrollments and the (demo) date may have changed
      const [seats, freshEnrollments, freshSettings] = await Promise.all([
        api.getSeats(),
        reloadEnrollments(),
        reloadSettings(),
      ])
      const freshPeriod = await api.getPeriod(freshSettings.current_semester)
      const enrolledNow = currentSections(freshEnrollments, semester)
      const today = getToday(freshSettings)

      // 2. Run every rule (3.1–3.3)
      const { ok, checks } = validateRegistration({
        student: profile,
        period: freshPeriod,
        today,
        cartSections,
        enrolledSections: enrolledNow,
        coursesByCode,
        seats,
      })
      const sectionList = cartSections.map((s) => s.id).join(', ')

      // 4. Any check failed: nothing is saved
      if (!ok) {
        const reasons = checks
          .filter((c) => !c.ok)
          .map((c) => `${c.label}: ${c.message}`)
          .join(' | ')
        await api.logAudit('REGISTER_REJECTED', `Sections: ${sectionList}. ${reasons}`).catch(() => {})
        setResult({ checks, saved: false, saveMessage: 'Not saved — fix the failed checks above. Nothing was registered.' })
        return
      }

      // 3. All checks passed: 3.4 save all sections in one insert
      try {
        await api.enroll(profile.id, cartSections.map((s) => s.id))
      } catch (err) {
        // e.g. someone took the last seat a moment ago
        await api.logAudit('REGISTER_REJECTED', `Sections: ${sectionList}. Database: ${err.message}`).catch(() => {})
        setResult({
          checks,
          saved: false,
          saveMessage: err.message,
          notice: { type: 'error', text: err.message },
        })
        return
      }

      const count = cartSections.length
      const credits = creditsOf(cartSections)
      await api.logAudit('REGISTER', `Sections: ${sectionList} (${credits} credit hours)`).catch(() => {})
      clearCart()
      await reloadEnrollments()
      setResult({
        checks,
        saved: true,
        notice: {
          type: 'success',
          text: `Registered ${count} section${count === 1 ? '' : 's'} (${credits} credit hours).`,
        },
      })
    } catch (err) {
      setError(err.message)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Register Courses</h1>
        <p>Review your selected sections, then check and register. All sections are saved together or none are.</p>
      </div>

      {error && <Notice type="error">{error}</Notice>}
      {result && result.notice && (
        <Notice
          type={result.notice.type}
          action={
            result.saved ? (
              <Link to="/student/timetable" className="btn btn-small btn-secondary">
                View timetable
              </Link>
            ) : null
          }
        >
          {result.notice.text}
        </Notice>
      )}

      <div className="register-layout">
        <section className="card register-cart">
          <h2>Selected sections</h2>
          {!loaded ? (
            <p className="loading">Loading…</p>
          ) : cartSections.length === 0 ? (
            <div className="empty">
              <p>You haven't selected any sections yet — browse courses and click Select section.</p>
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
                    <th className="num">Hours</th>
                    <th>Schedule</th>
                    <th className="actions-col"></th>
                  </tr>
                </thead>
                <tbody>
                  {cartSections.map((s) => (
                    <tr key={s.id}>
                      <td data-label="Section">
                        <strong className="nowrap">{s.id}</strong>
                        <div className="muted small">{coursesByCode[s.course_code]?.title}</div>
                      </td>
                      <td data-label="Credit hours" className="num">
                        {coursesByCode[s.course_code]?.credit_hours}
                      </td>
                      <td data-label="Schedule">
                        <Schedule section={s} />
                      </td>
                      <td data-label="" className="actions-cell">
                        <button
                          type="button"
                          className="btn btn-small btn-secondary"
                          disabled={busy}
                          onClick={() => handleRemove(s.id)}
                          aria-label={`Remove ${s.id}`}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="credit-sum">
            <span>
              Registered: {enrolledCredits} h + Selected: {cartCredits} h
            </span>
            <strong className={total > profile.credit_limit ? 'error-text' : ''}>
              = {total} / {profile.credit_limit} credit hours
            </strong>
          </div>

          <button
            type="button"
            className="btn btn-primary-action"
            onClick={handleCheckAndRegister}
            disabled={busy || !loaded || cartSections.length === 0}
          >
            {busy ? 'Checking…' : 'Check and register'}
          </button>
        </section>

        {result && (
          <section className="card register-checks">
            <h2>Registration checks</h2>
            <ValidationChecklist checks={result.checks} saved={result.saved} saveMessage={result.saveMessage} />
          </section>
        )}

        <section className="card register-preview tt-card">
          <h2>Timetable preview</h2>
          <div className="legend-row">
            <span>
              <span className="legend legend-enrolled" /> Registered (colour = course)
            </span>
            <span>
              <span className="legend legend-cart" /> Selected (not registered yet)
            </span>
            <span>
              <span className="legend legend-clash" /> Clash
            </span>
          </div>
          <TimetableGrid items={previewItems} emptyText="Nothing to show yet." />
        </section>
      </div>
    </div>
  )
}
