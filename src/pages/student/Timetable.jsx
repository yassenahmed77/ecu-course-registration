// UC-05 View Timetable — DFD Process 4.1–4.2 (read D2, D3)
import { Link } from 'react-router-dom'
import { useApp } from '../../App.jsx'
import TimetableGrid from '../../components/TimetableGrid.jsx'

export default function Timetable() {
  const { profile, settings, enrollments } = useApp()
  const semester = settings.current_semester

  const enrolled = enrollments.filter((e) => e.status === 'enrolled' && e.sections && e.sections.semester === semester)
  const items = enrolled.map((e) => ({ section: e.sections, kind: 'enrolled' }))
  const totalCredits = enrolled.reduce((sum, e) => sum + e.sections.courses.credit_hours, 0)

  return (
    <div>
      <div className="page-header page-header-row">
        <div>
          <h1>Timetable</h1>
          <p>
            Weekly timetable for {profile.full_name} (ID {profile.student_code}), {semester}.
          </p>
        </div>
        {enrolled.length > 0 && (
          <button type="button" className="btn btn-secondary no-print" onClick={() => window.print()}>
            Print timetable
          </button>
        )}
      </div>

      <section className="card tt-card">
        {enrolled.length === 0 ? (
          <div className="empty">
            <p>You are not registered in any course yet.</p>
            <Link to="/student/browse" className="btn btn-secondary">
              Browse courses
            </Link>
          </div>
        ) : (
          <>
            <TimetableGrid items={items} />
            <p className="tt-total">
              <strong>Total: {totalCredits} credit hours</strong> in {enrolled.length} section
              {enrolled.length === 1 ? '' : 's'}
            </p>
          </>
        )}
      </section>
    </div>
  )
}
