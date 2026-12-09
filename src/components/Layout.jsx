// Page frame used by every page: top bar (logo, nav, user), the summary card
// for students / staff, the page itself (<Outlet />) and the footer.
// Under 768px the nav collapses into a "Menu" button with a full-width dropdown.
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../App.jsx'
import * as api from '../lib/api.js'
import { checkRegistrationWindow } from '../lib/rules.js'
import { formatDate, formatLevel, getToday, initials } from '../lib/format.js'
import Notice from './Notice.jsx'

const STUDENT_LINKS = [
  ['/student/browse', 'Browse Courses'],
  ['/student/register', 'Register'],
  ['/student/my-courses', 'My Courses'],
  ['/student/timetable', 'Timetable'],
  ['/student/profile', 'My Profile'],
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

// Summary card at the top of every student page
function StudentCard() {
  const { profile, settings, period, enrollments } = useApp()
  const semester = settings.current_semester
  const current = enrollments.filter((e) => e.status === 'enrolled' && e.sections && e.sections.semester === semester)
  const credits = current.reduce((sum, e) => sum + (e.sections.courses ? e.sections.courses.credit_hours : 0), 0)
  const regWindow = checkRegistrationWindow(period, getToday(settings))
  const percent = Math.min(100, Math.round((credits / profile.credit_limit) * 100))

  return (
    <section className="card summary" aria-label="Student summary">
      <div className="summary-person">
        <div className="avatar" aria-hidden="true">
          {initials(profile.full_name)}
        </div>
        <div>
          <div className="summary-name">{profile.full_name}</div>
          {/* each part stays on one line; the line may wrap between parts */}
          <div className="muted small">
            <span className="nowrap">ID {profile.student_code || '—'}</span> ·{' '}
            <span className="nowrap">{profile.program}</span> ·{' '}
            <span className="nowrap">{formatLevel(profile.level).split(' (')[0]}</span>
          </div>
        </div>
      </div>
      <div className="summary-stats">
        <div className="mini-stat">
          <div className="mini-label">Registered</div>
          <div className="mini-value">
            {credits} / {profile.credit_limit} credit hours
          </div>
          <div className="progress" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${percent}%` }} />
          </div>
        </div>
        <div className="mini-stat">
          <div className="mini-label">Courses this semester</div>
          <div className="mini-value">{current.length}</div>
        </div>
        <div className="mini-stat">
          <div className="mini-label">{semester} registration</div>
          <div className="mini-value">
            {regWindow.ok ? (
              <span className="badge badge-green">Open until {formatDate(period.registration_close)}</span>
            ) : (
              <span className="badge badge-red">Closed</span>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

// Summary card at the top of every staff page
function StaffCard() {
  const { profile, settings } = useApp()
  return (
    <section className="card summary" aria-label="Staff summary">
      <div className="summary-person">
        <div className="avatar" aria-hidden="true">
          {initials(profile.full_name)}
        </div>
        <div>
          <div className="summary-name">{profile.full_name}</div>
          <div className="muted small">Student Affairs</div>
        </div>
      </div>
      <div className="summary-stats">
        <div className="mini-stat">
          <div className="mini-label">Current semester</div>
          <div className="mini-value">{settings.current_semester}</div>
        </div>
        <div className="mini-stat">
          <div className="mini-label">Today in the system</div>
          <div className="mini-value">
            {formatDate(getToday(settings))}{' '}
            {settings.demo_today && <span className="badge badge-amber">Demo date</span>}
          </div>
        </div>
      </div>
    </section>
  )
}

export default function Layout() {
  const app = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const profile = app.session && !app.loading ? app.profile : null

  // close the mobile menu after navigating
  useEffect(() => setMenuOpen(false), [location.pathname])

  let links = PUBLIC_LINKS
  if (profile) links = profile.role === 'staff' ? STAFF_LINKS : STUDENT_LINKS

  async function handleSignOut() {
    await api.signOut().catch(() => {})
    navigate('/login')
  }

  const role = profile ? (profile.role === 'staff' ? 'Student Affairs' : 'Student') : ''
  const showStudentCard = profile && profile.role === 'student' && location.pathname.startsWith('/student') && app.settings
  const showStaffCard = profile && profile.role === 'staff' && location.pathname.startsWith('/staff') && app.settings
  // message passed by the route guard, e.g. "You do not have access to that page."
  const flash = location.state && location.state.notice

  const navLinks = links.map(([to, label]) => (
    <NavLink key={to} to={to} className="nav-link">
      {label}
      {to === '/student/register' && app.cart.length > 0 && <span className="count">{app.cart.length}</span>}
    </NavLink>
  ))

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to={profile ? (profile.role === 'staff' ? '/staff/courses' : '/student/browse') : '/login'} className="brand">
            <span className="brand-mark">ECU</span>
            <span className="brand-text">Course Registration</span>
          </Link>

          <nav className="nav-desktop" aria-label="Main">
            {navLinks}
          </nav>

          <div className="user-desktop">
            {profile ? (
              <>
                <div className="user-text">
                  <div className="user-name">{profile.full_name}</div>
                  <div className="user-role">{role}</div>
                </div>
                <button type="button" className="btn btn-ghost btn-small" onClick={handleSignOut}>
                  Sign out
                </button>
              </>
            ) : null}
          </div>

          <button
            type="button"
            className="menu-button"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span className="menu-icon" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-menu" className="mobile-menu">
            {profile && (
              <div className="mobile-user">
                <div className="avatar avatar-small" aria-hidden="true">
                  {initials(profile.full_name)}
                </div>
                <div>
                  <div className="user-name">{profile.full_name}</div>
                  <div className="user-role">{role}</div>
                </div>
              </div>
            )}
            <nav aria-label="Main (mobile)">{navLinks}</nav>
            {profile && (
              <button type="button" className="btn btn-secondary btn-block" onClick={handleSignOut}>
                Sign out
              </button>
            )}
          </div>
        )}
      </header>

      <div className="content">
        {flash && <Notice type="warning">{flash}</Notice>}
        {showStudentCard && <StudentCard />}
        {showStaffCard && <StaffCard />}
        <main>
          <Outlet />
        </main>
      </div>

      <footer className="footer">
        <div className="footer-inner">
          <div>© 2027 Egyptian Chinese University · Faculty of Computers and Information Systems · INF 2101 Project</div>
          <div>
            Developed by Raghad Amer, Safaa Mohamed, Mohamed Said, Youssef Hassan, Omar Mohamed, Zakaria Ahmed · TA: Retaj
            Abdelrhman Qasem · <Link to="/team">Project team</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
