// UC-02 View Course Offerings — DFD Process 4.0 (read D2)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { sectionStatus } from '../../lib/rules.js'
import { DAYS, courseMatches, formatDays, formatTimeRange } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

const BADGE = {
  Available: 'badge-green',
  Complete: 'badge-red',
  'Missing prerequisite': 'badge-amber',
  Enrolled: 'badge-navy',
  'In cart': 'badge-navy',
  Passed: 'badge-grey',
}

const NO_FILTERS = { search: '', course: '', day: '', onlyCanTake: false, hideComplete: false }

export default function Browse() {
  const { profile, settings, enrollments, cart, addToCart, removeFromCart, replaceInCart } = useApp()
  const semester = settings.current_semester

  const [courses, setCourses] = useState([])
  const [sections, setSections] = useState([])
  const [seats, setSeats] = useState({})
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [filters, setFilters] = useState(NO_FILTERS)
  // { from, to } while the student confirms swapping a section in the cart
  const [replacing, setReplacing] = useState(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([api.getCourses(), api.getSections(semester, { publishedOnly: true }), api.getSeats()])
      .then(([c, s, seatMap]) => {
        if (cancelled) return
        setCourses(c)
        setSections(s)
        setSeats(seatMap)
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoaded(true))
    return () => {
      cancelled = true
    }
  }, [semester])

  const setFilter = (name, value) => setFilters({ ...filters, [name]: value })
  const passed = profile.completed_courses || []
  const enrolledSections = enrollments
    .filter((e) => e.status === 'enrolled' && e.sections && e.sections.semester === semester)
    .map((e) => e.sections)
  const cartSections = cart.map((id) => sections.find((s) => s.id === id)).filter(Boolean)
  const seatOf = (s) => seats[s.id] || { capacity: s.capacity, taken: 0 }
  const canTake = (c) => !passed.includes(c.code) && c.prerequisites.every((p) => passed.includes(p))

  // Courses that pass the filters, each with its visible sections
  const groups = courses
    .filter((c) => courseMatches(c, filters.search))
    .filter((c) => !filters.course || c.code === filters.course)
    .filter((c) => !filters.onlyCanTake || canTake(c))
    .map((c) => ({
      course: c,
      sections: sections
        .filter((s) => s.course_code === c.code)
        .filter((s) => !filters.day || s.days.includes(filters.day))
        .filter((s) => !filters.hideComplete || seatOf(s).taken < seatOf(s).capacity),
    }))
    .filter((g) => g.sections.length > 0)

  function handleAction(status, section) {
    setNotice('')
    if (status.action === 'add') {
      addToCart(section.id)
      setNotice(`${section.id} added to your cart.`)
    } else if (status.action === 'remove') {
      removeFromCart(section.id)
    } else if (status.action === 'replace') {
      setReplacing({ from: status.replaces, to: section.id })
    }
  }

  function confirmReplace() {
    replaceInCart(replacing.from, replacing.to)
    setNotice(`Replaced ${replacing.from} with ${replacing.to} in your cart.`)
    setReplacing(null)
  }

  return (
    <div>
      <div className="page-header">
        <h1>Browse Courses</h1>
        <p>Sections offered in {semester}. Add one section per course to your cart, then check and register.</p>
      </div>

      {error && <Notice type="error">{error}</Notice>}
      {notice && (
        <Notice
          type="success"
          action={
            <Link to="/student/register" className="btn btn-small">
              Go to cart ({cart.length})
            </Link>
          }
        >
          {notice}
        </Notice>
      )}

      <div className="card filters">
        <div className="field field-wide">
          <label htmlFor="search">Search</label>
          <input
            id="search"
            type="search"
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            placeholder="Code or title, e.g. csc2201"
          />
        </div>
        <div className="field">
          <label htmlFor="course">Course</label>
          <select id="course" value={filters.course} onChange={(e) => setFilter('course', e.target.value)}>
            <option value="">All courses</option>
            {courses.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="day">Day</label>
          <select id="day" value={filters.day} onChange={(e) => setFilter('day', e.target.value)}>
            <option value="">Any day</option>
            {DAYS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="field filter-checks">
          <label className="check">
            <input type="checkbox" checked={filters.onlyCanTake} onChange={(e) => setFilter('onlyCanTake', e.target.checked)} />
            Only courses I can take
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={filters.hideComplete}
              onChange={(e) => setFilter('hideComplete', e.target.checked)}
            />
            Hide complete sections
          </label>
        </div>
      </div>

      {!loaded && <p className="loading">Loading courses…</p>}

      {loaded && !error && groups.length === 0 && (
        <div className="card empty-card">
          <p>No courses match your search.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setFilters(NO_FILTERS)}>
            Clear filters
          </button>
        </div>
      )}

      {groups.map(({ course, sections: courseSections }) => (
        <section key={course.code} className="card course-card">
          <div className="course-head">
            <div>
              <h2>
                {course.code} <span className="muted-title">— {course.title}</span>
              </h2>
              <div className="muted small">
                {course.credit_hours} credit hours · Prerequisites:{' '}
                {course.prerequisites.length ? course.prerequisites.join(', ') : 'None'}
              </div>
            </div>
          </div>

          {replacing && courseSections.some((s) => s.id === replacing.to) && (
            <div className="confirm-box">
              <p>
                Replace <strong>{replacing.from}</strong> with <strong>{replacing.to}</strong>?
              </p>
              <div className="button-row">
                <button type="button" className="btn" onClick={confirmReplace}>
                  Replace
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setReplacing(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>Instructor</th>
                  <th>Schedule</th>
                  <th>Room</th>
                  <th className="num">Seats</th>
                  <th>Status</th>
                  <th className="actions-col"></th>
                </tr>
              </thead>
              <tbody>
                {courseSections.map((s) => {
                  const seat = seatOf(s)
                  const status = sectionStatus({ student: profile, course, section: s, seat, enrolledSections, cartSections })
                  return (
                    <tr key={s.id}>
                      <td data-label="Section" className="nowrap">
                        <strong>{s.id}</strong>
                      </td>
                      <td data-label="Instructor">{s.instructor}</td>
                      <td data-label="Schedule">
                        <div>{formatDays(s.days)}</div>
                        <div className="nowrap">{formatTimeRange(s.start_time, s.end_time)}</div>
                      </td>
                      <td data-label="Room" className="nowrap">
                        {s.room}
                      </td>
                      <td data-label="Seats" className="num nowrap">
                        {seat.taken} / {seat.capacity}
                      </td>
                      <td data-label="Status">
                        <span className={`badge ${BADGE[status.label]}`}>{status.label}</span>
                      </td>
                      <td data-label="" className="actions-cell">
                        {status.action && (
                          <button
                            type="button"
                            className={`btn btn-small ${status.action === 'add' ? '' : 'btn-secondary'}`}
                            disabled={Boolean(status.note)}
                            onClick={() => handleAction(status, s)}
                          >
                            {status.action === 'add' ? 'Add to cart' : status.action === 'remove' ? 'Remove' : 'Replace'}
                          </button>
                        )}
                        {status.note && <div className="hint">{status.note}</div>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  )
}
