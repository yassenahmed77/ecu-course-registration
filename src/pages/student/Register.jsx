// UC-03 Register Courses — DFD Process 3.0 (3.1–3.4)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { sectionsOverlap, validateRegistration } from '../../lib/rules.js'
import { formatDays, formatTimeRange, getToday } from '../../lib/format.js'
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
  const { profile, settings, period, enrollments, cart, removeFromCart, clearCart, reloadEnrollments } = useApp()
  const semester = settings.current_semester

  const [courses, setCourses] = useState([])
  const [sections, setSections] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // result of the last "Check and register": { checks, saved, saveMessage, notice }
  const [result, setResult] = useState(null)

  useEffect(() => {
    Promise.all([api.getCourses(), api.getSections(semester, { publishedOnly: true })])
      .then(([c, s]) => {
        setCourses(c)
        setSections(s)
      })
      .catch((err) => setError(err.message))
  }, [semester])

  const coursesByCode = Object.fromEntries(courses.map((c) => [c.code, c]))
  const creditsOf = (list) => list.reduce((sum, s) => sum + (coursesByCode[s.course_code]?.credit_hours || 0), 0)

  const cartSections = cart.map((id) => sections.find((s) => s.id === id)).filter(Boolean)
  const enrolledSections = currentSections(enrollments, semester)
  const enrolledCredits = creditsOf(enrolledSections)
  const cartCredits = creditsOf(cartSections)

  // Timetable preview: enrolled + cart, clashing blocks get a red border
  const previewItems = [
    ...enrolledSections.map((s) => ({ section: s, kind: 'enrolled' })),
    ...cartSections.map((s) => ({ section: s, kind: 'cart' })),
  ].map((item, i, all) => ({
    ...item,
    clash: all.some((other, j) => j !== i && sectionsOverlap(item.section, other.section)),
  }))

  function handleRemove(id) {
    removeFromCart(id)
    setResult(null)
  }

  async function handleCheckAndRegister() {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      // 1. Fresh data: seats may have changed since the page was opened
      const [seats, freshEnrollments] = await Promise.all([api.getSeats(), reloadEnrollments()])
      const enrolledNow = currentSections(freshEnrollments, semester)
      const today = getToday(settings)

      // 2. Run every rule (3.1–3.3)
      const { ok, checks } = validateRegistration({
        student: profile,
        period,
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
        // e.g. someone took the last seat a moment ago ("Section MTH 1201-01 is full")
        await api.logAudit('REGISTER_REJECTED', `Sections: ${sectionList}. Database: ${err.message}`).catch(() => {})
        setResult({
          checks,
          saved: false,
          saveMessage: `Not saved — ${err.message}. Nothing was registered.`,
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
      setBusy(false)
    }
  }

  return (
    <div>
      <h1>Register Courses</h1>
      <p className="page-desc">Review your registration cart, then check and register. All sections are saved together or none are.</p>

      {error && <Notice type="error">{error}</Notice>}
      {result && result.notice && <Notice type={result.notice.type}>{result.notice.text}</Notice>}

      <div className="two-col">
        <section>
          <h2>Registration cart</h2>
          {cartSections.length === 0 ? (
            <p className="muted">
              Your cart is empty. <Link to="/student/browse">Browse courses</Link> to add sections.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Section</th>
                    <th>Course</th>
                    <th className="num">Credit hours</th>
                    <th>Days / time</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {cartSections.map((s) => (
                    <tr key={s.id}>
                      <td className="nowrap">{s.id}</td>
                      <td>{coursesByCode[s.course_code]?.title}</td>
                      <td className="num">{coursesByCode[s.course_code]?.credit_hours}</td>
                      <td>
                        {formatDays(s.days)}
                        <br />
                        <span className="nowrap">{formatTimeRange(s.start_time, s.end_time)}</span>
                      </td>
                      <td>
                        <button type="button" className="btn btn-small btn-secondary" onClick={() => handleRemove(s.id)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p>
            Current: {enrolledCredits} h + Cart: {cartCredits} h = {enrolledCredits + cartCredits} / {profile.credit_limit}{' '}
            credit hours
          </p>

          <button
            type="button"
            className="btn"
            onClick={handleCheckAndRegister}
            disabled={busy || cartSections.length === 0}
          >
            {busy ? 'Checking…' : 'Check and register'}
          </button>
        </section>

        <section>
          <h2>Timetable preview</h2>
          <p className="muted small">
            <span className="legend legend-enrolled" /> Registered &nbsp; <span className="legend legend-cart" /> In cart
            &nbsp; <span className="legend legend-clash" /> Clash
          </p>
          <TimetableGrid items={previewItems} emptyText="Nothing to show yet." />
        </section>
      </div>

      {result && (
        <section>
          <h2>Registration checks</h2>
          <ValidationChecklist checks={result.checks} saved={result.saved} saveMessage={result.saveMessage} />
        </section>
      )}
    </div>
  )
}
