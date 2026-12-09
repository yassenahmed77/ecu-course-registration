// UC-02 View Course Offerings — DFD Process 4.0 (read D2)
import { useEffect, useState } from 'react'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { DAYS, formatDays, formatTimeRange } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

export default function Browse() {
  const { profile, settings, enrollments, cart, addToCart } = useApp()
  const semester = settings.current_semester

  const [courses, setCourses] = useState([])
  const [sections, setSections] = useState([])
  const [seats, setSeats] = useState({})
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)

  // filters
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [day, setDay] = useState('')
  const [onlyCanTake, setOnlyCanTake] = useState(false)
  const [hideFull, setHideFull] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const [c, s, seatMap] = await Promise.all([
          api.getCourses(),
          api.getSections(semester, { publishedOnly: true }),
          api.getSeats(),
        ])
        setCourses(c)
        setSections(s)
        setSeats(seatMap)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoaded(true)
      }
    }
    load()
  }, [semester])

  const completed = profile.completed_courses || []
  const enrolledSectionIds = enrollments.filter((e) => e.status === 'enrolled').map((e) => e.section_id)
  const enrolledCourseCodes = enrollments
    .filter((e) => e.status === 'enrolled' && e.sections && e.sections.semester === semester)
    .map((e) => e.sections.course_code)

  const prereqsMet = (course) => course.prerequisites.every((p) => completed.includes(p))
  const seatOf = (s) => seats[s.id] || { capacity: s.capacity, taken: 0 }
  const isFull = (s) => seatOf(s).taken >= seatOf(s).capacity

  // Status shown in the last column for each section
  function statusOf(course, section) {
    if (completed.includes(course.code)) return 'Completed'
    if (enrolledSectionIds.includes(section.id) || enrolledCourseCodes.includes(course.code)) return 'Already enrolled'
    if (!prereqsMet(course)) return 'Missing prerequisite'
    if (isFull(section)) return 'Full'
    return 'Can register'
  }

  const departments = [...new Set(courses.map((c) => c.department))].sort()
  const text = search.trim().toLowerCase()

  // Courses that pass the filters, each with its visible sections
  const groups = courses
    .filter((c) => !text || c.code.toLowerCase().includes(text) || c.title.toLowerCase().includes(text))
    .filter((c) => !department || c.department === department)
    .filter((c) => !onlyCanTake || prereqsMet(c))
    .map((c) => ({
      course: c,
      sections: sections
        .filter((s) => s.course_code === c.code)
        .filter((s) => !day || s.days.includes(day))
        .filter((s) => !hideFull || !isFull(s)),
    }))
    .filter((g) => g.sections.length > 0)

  return (
    <div>
      <h1>Browse Courses</h1>
      <p className="page-desc">Sections offered in {semester}. Add sections to your cart, then go to Register to check and register.</p>

      {error && <Notice type="error">{error}</Notice>}

      <div className="filters">
        <div>
          <label htmlFor="search">Course code or title</label>
          <input id="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. CSC 2201" />
        </div>
        <div>
          <label htmlFor="dept">Department</label>
          <select id="dept" value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="day">Day</label>
          <select id="day" value={day} onChange={(e) => setDay(e.target.value)}>
            <option value="">Any day</option>
            {DAYS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="filter-checks">
          <label className="check">
            <input type="checkbox" checked={onlyCanTake} onChange={(e) => setOnlyCanTake(e.target.checked)} /> Only
            courses I can take
          </label>
          <label className="check">
            <input type="checkbox" checked={hideFull} onChange={(e) => setHideFull(e.target.checked)} /> Hide full sections
          </label>
        </div>
      </div>

      {loaded && groups.length === 0 && <p className="muted">No sections match these filters.</p>}

      {groups.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Section</th>
                <th>Instructor</th>
                <th>Days</th>
                <th>Time</th>
                <th>Room</th>
                <th className="num">Seats</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            {groups.map(({ course, sections: courseSections }) => (
              <tbody key={course.code}>
                <tr className="group-row">
                  <td colSpan={8}>
                    <strong>
                      {course.code} — {course.title}
                    </strong>{' '}
                    · {course.credit_hours} credit hours · Prerequisites:{' '}
                    {course.prerequisites.length ? course.prerequisites.join(', ') : 'None'}
                  </td>
                </tr>
                {courseSections.map((s) => {
                  const status = statusOf(course, s)
                  const seat = seatOf(s)
                  const inCart = cart.includes(s.id)
                  const canAdd = status !== 'Completed' && status !== 'Already enrolled'
                  return (
                    <tr key={s.id}>
                      <td>{s.id}</td>
                      <td>{s.instructor}</td>
                      <td>{formatDays(s.days)}</td>
                      <td className="nowrap">{formatTimeRange(s.start_time, s.end_time)}</td>
                      <td>{s.room}</td>
                      <td className="num nowrap">
                        {seat.taken} / {seat.capacity} {isFull(s) && <span className="error-text">Full</span>}
                      </td>
                      <td className={status === 'Can register' ? 'ok-text' : status === 'Full' ? 'error-text' : ''}>
                        {status}
                      </td>
                      <td className="nowrap">
                        {inCart ? (
                          <span className="muted">In cart</span>
                        ) : canAdd ? (
                          <button type="button" className="btn btn-small" onClick={() => addToCart(s.id)}>
                            Add to cart
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </div>
  )
}
