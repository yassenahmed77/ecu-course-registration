// My Profile — read-only view of the student's record (D1) and this semester (D2, D3)
// Shows only data the system really stores: no GPA, grades or photos.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { formatDays, formatLevel, formatTimeRange } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

export default function Profile() {
  const { profile, settings, enrollments, session } = useApp()
  const semester = settings.current_semester
  const [courses, setCourses] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .getCourses()
      .then(setCourses)
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true))
  }, [])

  const passedCodes = profile.completed_courses || []
  const passed = passedCodes.map((code) => courses.find((c) => c.code === code) || { code, title: '—', credit_hours: 0 })
  const passedHours = passed.reduce((sum, c) => sum + c.credit_hours, 0)
  const current = enrollments.filter((e) => e.status === 'enrolled' && e.sections && e.sections.semester === semester)

  const info = [
    ['Full name', profile.full_name],
    ['University ID', profile.student_code || '—'],
    ['Email', profile.email || session.user.email],
    ['Program', profile.program || '—'],
    ['Level', formatLevel(profile.level) || '—'],
    ['Credit-hour limit', `${profile.credit_limit} credit hours per semester`],
    ['Account status', profile.active ? 'Active' : 'Inactive'],
  ]

  return (
    <div>
      <div className="page-header">
        <h1>My Profile</h1>
        <p>Your academic record as stored by Student Affairs. Contact Student Affairs to correct anything.</p>
      </div>

      {error && <Notice type="error">{error}</Notice>}

      <div className="profile-grid">
        <section className="card">
          <h2>Personal information</h2>
          <dl className="info-list">
            {info.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Passed courses</h2>
            {passedCodes.length > 0 && loaded && <span className="badge badge-grey">{passedHours} credit hours passed</span>}
          </div>
          {!loaded ? (
            <p className="loading">Loading…</p>
          ) : passed.length === 0 ? (
            <p className="empty-inline">No passed courses yet.</p>
          ) : (
            <div className="table-wrap">
              {/* only 3 short columns: stays a normal table on phones too */}
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Title</th>
                    <th className="num">Credit hours</th>
                  </tr>
                </thead>
                <tbody>
                  {passed.map((c) => (
                    <tr key={c.code}>
                      <td data-label="Code" className="nowrap">
                        {c.code}
                      </td>
                      <td data-label="Title">{c.title}</td>
                      <td data-label="Credit hours" className="num">
                        {c.credit_hours}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2}>Total passed</td>
                    <td className="num">{passedHours}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>This semester ({semester})</h2>
          {current.length > 0 && (
            <Link to="/student/timetable" className="btn btn-small btn-secondary">
              View timetable
            </Link>
          )}
        </div>
        {current.length === 0 ? (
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
                  <th>Days</th>
                  <th>Time</th>
                  <th>Room</th>
                </tr>
              </thead>
              <tbody>
                {current.map((e) => (
                  <tr key={e.id}>
                    <td data-label="Section" className="nowrap">
                      <strong>{e.section_id}</strong>
                    </td>
                    <td data-label="Course">{e.sections.courses.title}</td>
                    <td data-label="Days">{formatDays(e.sections.days)}</td>
                    <td data-label="Time" className="nowrap">
                      {formatTimeRange(e.sections.start_time, e.sections.end_time)}
                    </td>
                    <td data-label="Room">{e.sections.room}</td>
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
