// UC-07 View Enrollment Reports — DFD Process 4.2 (read D2, D3)
// Privacy: this page shows counts only, never student names.
import { useEffect, useState } from 'react'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import Notice from '../../components/Notice.jsx'

const COLUMNS = [
  ['course', 'Course', false],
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
  const [error, setError] = useState('')
  const [department, setDepartment] = useState('')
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
  }, [semester])

  const courseOf = (code) => courses.find((c) => c.code === code)

  // One row per section
  const allRows = sections.map((s) => {
    const taken = seats[s.id] ? seats[s.id].taken : 0
    const course = courseOf(s.course_code)
    return {
      id: s.id,
      course: s.course_code,
      title: course ? course.title : '',
      department: course ? course.department : '',
      instructor: s.instructor,
      taken,
      capacity: s.capacity,
      fill: Math.round((taken / s.capacity) * 100),
    }
  })

  const rows = allRows
    .filter((r) => !department || r.department === department)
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

  const departments = [...new Set(courses.map((c) => c.department))].sort()

  return (
    <div>
      <h1>Enrollment Reports</h1>
      <p className="page-desc">Seat usage per section for {semester}. Counts only — no student names are shown.</p>

      {error && <Notice type="error">{error}</Notice>}

      <div className="stats">
        <div className="stat">
          <div className="stat-value">{totalEnrollments}</div>
          <div className="stat-label">Total enrollments</div>
        </div>
        <div className="stat">
          <div className="stat-value">{studentsRegistered}</div>
          <div className="stat-label">Students registered</div>
        </div>
        <div className="stat">
          <div className="stat-value">{sectionsFull}</div>
          <div className="stat-label">Sections full</div>
        </div>
        <div className="stat">
          <div className="stat-value">{averageFill}%</div>
          <div className="stat-label">Average seat fill</div>
        </div>
      </div>

      <div className="inline-form">
        <div>
          <label htmlFor="r-dept">Department</label>
          <select id="r-dept" value={department} onChange={(e) => setDepartment(e.target.value)}>
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <button type="button" className="btn btn-secondary" onClick={exportCsv}>
          Export CSV
        </button>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              {COLUMNS.map(([key, label, numeric]) => (
                <th key={key} className={`sortable ${numeric ? 'num' : ''}`} onClick={() => sortBy(key)}>
                  {label}
                  {sortKey === key ? (sortAsc ? ' ▲' : ' ▼') : ''}
                </th>
              ))}
              <th style={{ width: '25%' }}>Seat fill</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="nowrap">{r.course}</td>
                <td className="nowrap">{r.id}</td>
                <td>{r.instructor}</td>
                <td className="num">{r.taken}</td>
                <td className="num">{r.capacity}</td>
                <td className="num">{r.fill}%</td>
                <td>
                  <div className="bar-track">
                    <div className={`bar ${r.fill >= 95 ? 'bar-high' : ''}`} style={{ width: `${Math.min(r.fill, 100)}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
