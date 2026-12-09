// Page frame used by every page: red top bar, header, navy nav bar, breadcrumb,
// student information strip, the page itself (<Outlet />) and the footer.
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../App.jsx'
import * as api from '../lib/api.js'
import { checkRegistrationWindow } from '../lib/rules.js'
import { formatDate, getToday } from '../lib/format.js'
import Notice from './Notice.jsx'

const STUDENT_LINKS = [
  ['/student/browse', 'Browse Courses'],
  ['/student/register', 'Register'],
  ['/student/my-courses', 'My Courses'],
  ['/student/timetable', 'Timetable'],
  ['/team', 'Project Team'],
]

const STAFF_LINKS = [
  ['/staff/courses', 'Courses & Sections'],
  ['/staff/periods', 'Registration Period'],
  ['/staff/reports', 'Reports'],
  ['/staff/audit', 'Audit Log'],
  ['/team', 'Project Team'],
]

const PUBLIC_LINKS = [
  ['/login', 'Sign in'],
  ['/team', 'Project Team'],
]

// Breadcrumb text for each page
const CRUMBS = {
  '/login': ['Sign in'],
  '/team': ['Project Team'],
  '/student/browse': ['Registration', 'Browse Courses'],
  '/student/register': ['Registration', 'Register Courses'],
  '/student/my-courses': ['Registration', 'My Courses'],
  '/student/timetable': ['Registration', 'Timetable'],
  '/staff/courses': ['Course Management', 'Courses & Sections'],
  '/staff/periods': ['Course Management', 'Registration Period'],
  '/staff/reports': ['Reports', 'Enrollment Reports'],
  '/staff/audit': ['Reports', 'Audit Log'],
}

// One line under the nav on every student page
function StudentStrip() {
  const { profile, settings, period, enrollments } = useApp()
  const semester = settings ? settings.current_semester : ''
  const current = enrollments.filter((e) => e.status === 'enrolled' && e.sections && e.sections.semester === semester)
  const credits = current.reduce((sum, e) => sum + (e.sections.courses ? e.sections.courses.credit_hours : 0), 0)
  const regWindow = checkRegistrationWindow(period, getToday(settings))

  return (
    <div className="student-strip">
      {profile.full_name} · ID {profile.student_code || '—'} · {profile.program}, Level {profile.level} · Registered:{' '}
      {credits} / {profile.credit_limit} credit hours · {semester} registration:{' '}
      {regWindow.ok ? (
        <span>OPEN until {formatDate(period.registration_close)}</span>
      ) : (
        <span className="error-text">CLOSED</span>
      )}
    </div>
  )
}

export default function Layout() {
  const app = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const profile = app.session ? app.profile : null
  const isStudentPage = location.pathname.startsWith('/student')

  let links = PUBLIC_LINKS
  if (profile) links = profile.role === 'staff' ? STAFF_LINKS : STUDENT_LINKS

  async function handleSignOut(event) {
    event.preventDefault()
    await api.signOut()
    navigate('/login')
  }

  const crumbs = CRUMBS[location.pathname] || []
  // message passed by the route guard, e.g. "You do not have access to that page."
  const flash = location.state && location.state.notice

  return (
    <div className="page">
      <div className="top-bar" />
      <header className="header">
        <div className="header-inner">
          <div>
            <div className="logo">Egyptian Chinese University</div>
            <div className="subtitle">Faculty of Computers and Information Systems — Student Registration Portal</div>
          </div>
          <div className="header-user">
            {profile ? (
              <>
                <span>{profile.full_name}</span>
                <span className="muted"> · {profile.role === 'staff' ? 'Student Affairs' : 'Student'} · </span>
                <a href="/login" onClick={handleSignOut}>
                  Sign out
                </a>
              </>
            ) : (
              <Link to="/login">Sign in</Link>
            )}
          </div>
        </div>
      </header>

      <nav className="nav">
        <div className="nav-inner">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to}>
              {label}
              {to === '/student/register' && app.cart.length > 0 ? ` (${app.cart.length})` : ''}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="content">
        <div className="breadcrumb">{['Home', ...crumbs].join(' / ')}</div>
        {profile && profile.role === 'student' && isStudentPage && <StudentStrip />}
        {flash && <Notice type="warning">{flash}</Notice>}
        <main>
          <Outlet />
        </main>
      </div>

      <footer className="footer">
        <div className="footer-inner">
          © 2027 Egyptian Chinese University · Faculty of Computers and Information Systems · INF 2101 Project
          <br />
          Developed by Raghad Amer, Safaa Mohamed, Mohamed Said, Youssef Hassan, Omar Mohamed, Zakaria Ahmed · TA: Retaj
          Abdelrhman Qasem · <Link to="/team">Project team</Link>
        </div>
      </footer>
    </div>
  )
}
