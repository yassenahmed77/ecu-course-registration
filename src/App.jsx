// App: page routes, the auth guard (who may open which page) and the state
// shared by all pages: logged-in profile, settings, registration period,
// the student's enrollments and the registration cart.
import { Component, createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { supabase } from './lib/supabase.js'
import * as api from './lib/api.js'
import Layout from './components/Layout.jsx'
import Notice from './components/Notice.jsx'
import Login from './pages/Login.jsx'
import Browse from './pages/student/Browse.jsx'
import Register from './pages/student/Register.jsx'
import MyCourses from './pages/student/MyCourses.jsx'
import Timetable from './pages/student/Timetable.jsx'
import Profile from './pages/student/Profile.jsx'
import Courses from './pages/staff/Courses.jsx'
import Periods from './pages/staff/Periods.jsx'
import Reports from './pages/staff/Reports.jsx'
import AuditLog from './pages/staff/AuditLog.jsx'
import Team from './pages/Team.jsx'

// ---------- Shared state ----------
const AppContext = createContext(null)

// Any page can read the shared state with: const app = useApp()
export function useApp() {
  return useContext(AppContext)
}

// Where each role lands after login
export function homeFor(profile) {
  return profile && profile.role === 'staff' ? '/staff/courses' : '/student/browse'
}

function useAppState() {
  const [session, setSession] = useState(undefined) // undefined = still checking
  const [profile, setProfile] = useState(null)
  const [settings, setSettings] = useState(null)
  const [period, setPeriod] = useState(null)
  const [enrollments, setEnrollments] = useState([])
  const [cart, setCart] = useState([]) // list of section ids
  // id of the user whose data is loaded; differs from userId while loading
  const [loadedFor, setLoadedFor] = useState(undefined)
  const [loadError, setLoadError] = useState('')

  const userId = session ? session.user.id : null
  const cartKey = userId ? `ecu_cart_${userId}` : null

  // Follow login / logout
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession))
    return () => data.subscription.unsubscribe()
  }, [])

  // Settings + registration period of the current semester
  const reloadSettings = useCallback(async () => {
    const s = await api.getSettings()
    setSettings(s)
    setPeriod(s ? await api.getPeriod(s.current_semester) : null)
    return s
  }, [])

  // The student's enrollments (all statuses); returns the fresh list
  const reloadEnrollments = useCallback(async () => {
    const rows = await api.getMyEnrollments()
    setEnrollments(rows)
    return rows
  }, [])

  // Load everything for the logged-in user
  useEffect(() => {
    if (session === undefined) return
    if (!userId) {
      setProfile(null)
      setEnrollments([])
      setLoadedFor(null)
      return
    }
    let cancelled = false
    async function load() {
      setLoadError('')
      try {
        const p = await api.getMyProfile()
        if (p && !p.active) {
          await api.signOut() // inactive accounts are signed out again
          return
        }
        await reloadSettings()
        if (p && p.role === 'student') await reloadEnrollments()
        if (!cancelled) setProfile(p)
      } catch (err) {
        if (!cancelled) setLoadError(err.message)
      } finally {
        if (!cancelled) setLoadedFor(userId)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [session, userId, reloadSettings, reloadEnrollments])

  // The cart is saved in localStorage, one cart per user
  useEffect(() => {
    if (!cartKey) return setCart([])
    try {
      const saved = JSON.parse(localStorage.getItem(cartKey))
      setCart(Array.isArray(saved) ? [...new Set(saved)] : [])
    } catch {
      setCart([])
    }
  }, [cartKey])

  function saveCart(next) {
    setCart(next)
    if (cartKey) {
      try {
        localStorage.setItem(cartKey, JSON.stringify(next))
      } catch {
        // storage blocked: the cart still works until the page is refreshed
      }
    }
  }

  return {
    session,
    profile,
    settings,
    period,
    enrollments,
    cart,
    loading: session === undefined || loadedFor !== userId,
    loadError,
    reloadSettings,
    reloadEnrollments,
    // the same section is never added twice
    addToCart: (id) => !cart.includes(id) && saveCart([...cart, id]),
    // swap one section of a course for another section of the same course
    replaceInCart: (oldId, newId) => saveCart(cart.map((c) => (c === oldId ? newId : c)).filter((c, i, all) => all.indexOf(c) === i)),
    removeFromCart: (id) => saveCart(cart.filter((c) => c !== id)),
    clearCart: () => saveCart([]),
  }
}

// ---------- Auth guard ----------
// Not logged in -> /login. Wrong role -> own home page with a message.
function RequireRole({ role, children }) {
  const app = useApp()
  const location = useLocation()
  const { reloadSettings, reloadEnrollments } = app
  const ready = !app.loading && app.profile && app.profile.role === role

  // Fetch settings (demo date) and enrollments again on every page change, so
  // a date changed by staff applies without a hard refresh.
  useEffect(() => {
    if (!ready) return
    reloadSettings().catch(() => {})
    if (role === 'student') reloadEnrollments().catch(() => {})
  }, [ready, role, location.pathname, reloadSettings, reloadEnrollments])

  if (app.loading) return <p className="loading">Loading…</p>
  if (app.loadError) return <Notice type="error">Could not load your account: {app.loadError}</Notice>
  if (!app.session || !app.profile) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (app.profile.role !== role) {
    return <Navigate to={homeFor(app.profile)} replace state={{ notice: 'You do not have access to that page.' }} />
  }
  if (!app.settings) return <Notice type="error">System settings not found. Run supabase/2_seed.sql in Supabase.</Notice>
  return children
}

// "/" and unknown paths: send the user to the right place
function HomeRedirect() {
  const app = useApp()
  if (app.loading) return <p className="loading">Loading…</p>
  return <Navigate to={app.profile ? homeFor(app.profile) : '/login'} replace />
}

// If a page crashes, show a readable message instead of a blank page
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidUpdate(prevProps) {
    // navigating to another page clears the error
    if (prevProps.path !== this.props.path && this.state.error) this.setState({ error: null })
  }
  render() {
    if (this.state.error) {
      return <Notice type="error">Something went wrong on this page: {this.state.error.message}. Try reloading.</Notice>
    }
    return this.props.children
  }
}

function Guarded({ role, children }) {
  const location = useLocation()
  const page = <ErrorBoundary path={location.pathname}>{children}</ErrorBoundary>
  return role ? <RequireRole role={role}>{page}</RequireRole> : page
}

export default function App() {
  const app = useAppState()
  const student = (page) => <Guarded role="student">{page}</Guarded>
  const staff = (page) => <Guarded role="staff">{page}</Guarded>

  return (
    <AppContext.Provider value={app}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/login" element={<Guarded>{<Login />}</Guarded>} />
          <Route path="/team" element={<Guarded>{<Team />}</Guarded>} />

          <Route path="/student/browse" element={student(<Browse />)} />
          <Route path="/student/register" element={student(<Register />)} />
          <Route path="/student/my-courses" element={student(<MyCourses />)} />
          <Route path="/student/timetable" element={student(<Timetable />)} />
          <Route path="/student/profile" element={student(<Profile />)} />

          <Route path="/staff/courses" element={staff(<Courses />)} />
          <Route path="/staff/periods" element={staff(<Periods />)} />
          <Route path="/staff/reports" element={staff(<Reports />)} />
          <Route path="/staff/audit" element={staff(<AuditLog />)} />

          <Route path="*" element={<HomeRedirect />} />
        </Route>
      </Routes>
    </AppContext.Provider>
  )
}
