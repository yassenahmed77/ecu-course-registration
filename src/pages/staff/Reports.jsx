// UC-07 View Enrollment Reports — DFD Process 4.2 (read D2, D3)
// Privacy: this page shows counts only, never student names.
import { useEffect, useState } from 'react'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import Notice from '../../components/Notice.jsx'

const COLUMNS = [
  ['id', 'Section', false],
  ['instructor', 'Instructor', false],
  ['taken', 'Enrolled', true],
  ['capacity', 'Capacity', true],
  ['fill', 'Fill %', true],
]

export default function Reports() {
  const { settings } = useApp()
  const semester = settings.current_semester

  const [courses, setCourses] = useState([])
  const [sections, setSections] = useState([])
  const [seats, setSeats] = useState({})
  const [enrollments, setEnrollments] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [courseFilter, setCourseFilter] = useState('')
  const [sortKey, setSortKey] = useState('id')
  const [sortAsc, setSortAsc] = useState(true)

  useEffect(() => {
    Promise.all([api.getCourses(), api.getSections(semester), api.getSeats(), api.getAllEnrollments()])
      .then(([c, s, seatMap, e]) => {
        setCourses(c)
        // drafts are not offered to students, so they are not in the report
        setSections(s.filter((x) => x.status !== 'draft'))
        setSeats(seatMap)
        setEnrollments(e)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true))
  }, [semester])

  // One row per section
  const allRows = sections.map((s) => {
    const taken = seats[s.id] ? seats[s.id].taken : 0
    const course = courses.find((c) => c.code === s.course_code)
    return {
      id: s.id,
      course: s.course_code,
      title: course ? course.title : '',
      instructor: s.instructor,
      taken,
      capacity: s.capacity,
      fill: Math.round((taken / s.capacity) * 100),
    }
  })

  const rows = allRows
    .filter((r) => !courseFilter || r.course === courseFilter)
    .sort((a, b) => {
      const x = a[sortKey]
      const y = b[sortKey]
      const order = x < y ? -1 : x > y ? 1 : 0
      return sortAsc ? order : -order
    })

  // Summary numbers (for the filtered sections)
  const sectionIds = rows.map((r) => r.id)
  const active = enrollments.filter((e) => e.status === 'enrolled' && sectionIds.includes(e.section_id))
  const totalEnrollments = active.length
  const studentsRegistered = new Set(active.map((e) => e.student_id)).size
  const sectionsFull = rows.filter((r) => r.taken >= r.capacity).length
  const averageFill = rows.length ? Math.round(rows.reduce((sum, r) => sum + r.fill, 0) / rows.length) : 0

  function sortBy(key) {
    if (key === sortKey) setSortAsc(!sortAsc)
    else {
      setSortKey(key)
      setSortAsc(true)
    }
  }

  // Build the CSV text in JavaScript and download it as a file
  function exportCsv() {
    const quote = (v) => `"${String(v).replace(/"/g, '""')}"`
    const lines = [['Course', 'Title', 'Section', 'Instructor', 'Enrolled', 'Capacity', 'Fill %'].map(quote).join(',')]
    for (const r of rows) {
      lines.push([r.course, r.title, r.id, r.instructor, r.taken, r.capacity, r.fill].map(quote).join(','))
    }
    const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `enrollment-report-${semester.replace(/\s+/g, '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <div className="page-header">
        <h1>Enrollment Reports</h1>
        <p>Seat usage per section for {semester}. Counts only — no student names are shown.</p>
      </div>

      {error && <Notice type="error">{error}</Notice>}

      <div className="stats">
        <div className="card stat">
          <div className="stat-label">Total enrollments</div>
          <div className="stat-value">{loaded ? totalEnrollments : '–'}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Students registered</div>
          <div className="stat-value">{loaded ? studentsRegistered : '–'}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Sections complete</div>
          <div className="stat-value">{loaded ? sectionsFull : '–'}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Average seat fill</div>
          <div className="stat-value">{loaded ? `${averageFill}%` : '–'}</div>
        </div>
      </div>

      <section className="card">
        <div className="inline-form">
          <div className="field">
            <label htmlFor="r-course">Course</label>
            <select id="r-course" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="r-sort">Sort by</label>
            <select
              id="r-sort"
              value={`${sortKey}:${sortAsc ? 'asc' : 'desc'}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(':')
                setSortKey(key)
                setSortAsc(dir === 'asc')
              }}
            >
              {COLUMNS.map(([key, label]) => [
                <option key={key + 'a'} value={`${key}:asc`}>
                  {label} (ascending)
                </option>,
                <option key={key + 'd'} value={`${key}:desc`}>
                  {label} (descending)
                </option>,
              ])}
            </select>
          </div>
          <div className="button-row">
            <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={!loaded || rows.length === 0}>
              Export CSV
            </button>
          </div>
        </div>

        {!loaded ? (
          <p className="loading">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="empty-inline">No sections to report.</p>
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  {COLUMNS.map(([key, label, numeric]) => (
                    <th
                      key={key}
                      className={`sortable ${numeric ? 'num' : ''}`}
                      onClick={() => sortBy(key)}
                      aria-sort={sortKey === key ? (sortAsc ? 'ascending' : 'descending') : 'none'}
                    >
                      {label}
                      <span className="sort-mark">{sortKey === key ? (sortAsc ? ' ▲' : ' ▼') : ''}</span>
                    </th>
                  ))}
                  <th className="bar-col">Seat fill</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Section" className="nowrap">
                      <strong>{r.id}</strong>
                      <div className="muted small">{r.title}</div>
                    </td>
                    <td data-label="Instructor">{r.instructor}</td>
                    <td data-label="Enrolled" className="num">
                      {r.taken}
                    </td>
                    <td data-label="Capacity" className="num">
                      {r.capacity}
                    </td>
                    <td data-label="Fill %" className="num">
                      {r.fill}%
                    </td>
                    <td data-label="Seat fill" className="bar-cell">
                      <div className="bar-track">
                        <div
                          className={`bar ${r.fill >= 95 ? 'bar-high' : ''}`}
                          style={{ width: `${Math.min(r.fill, 100)}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
