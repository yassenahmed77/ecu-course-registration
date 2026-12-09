// App: page routes, the auth guard (who may open which page) and the state
// shared by all pages: logged-in profile, settings, registration period,
// the student's enrollments and the registration cart.
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { supabase } from './lib/supabase.js'
import * as api from './lib/api.js'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Browse from './pages/student/Browse.jsx'
import Register from './pages/student/Register.jsx'
import MyCourses from './pages/student/MyCourses.jsx'
import Timetable from './pages/student/Timetable.jsx'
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
      setCart(JSON.parse(localStorage.getItem(cartKey)) || [])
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
    addToCart: (id) => !cart.includes(id) && saveCart([...cart, id]),
    removeFromCart: (id) => saveCart(cart.filter((c) => c !== id)),
    clearCart: () => saveCart([]),
  }
}

// ---------- Auth guard ----------
// Not logged in -> /login. Wrong role -> own home page with a message.
function RequireRole({ role, children }) {
  const app = useApp()
  const location = useLocation()
  if (app.loading) return <p className="muted">Loading…</p>
  if (app.loadError) return <p className="error-text">Could not load your account: {app.loadError}</p>
  if (!app.session || !app.profile) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!app.settings) return <p className="error-text">System settings not found. Run supabase/2_seed.sql in Supabase.</p>
  if (app.profile.role !== role) {
    return <Navigate to={homeFor(app.profile)} replace state={{ notice: 'You do not have access to that page.' }} />
  }
  return children
}

// "/" and unknown paths: send the user to the right place
function HomeRedirect() {
  const app = useApp()
  if (app.loading) return <p className="muted">Loading…</p>
  return <Navigate to={app.profile ? homeFor(app.profile) : '/login'} replace />
}

export default function App() {
  const app = useAppState()
  const student = (page) => <RequireRole role="student">{page}</RequireRole>
  const staff = (page) => <RequireRole role="staff">{page}</RequireRole>

  return (
    <AppContext.Provider value={app}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/team" element={<Team />} />

          <Route path="/student/browse" element={student(<Browse />)} />
          <Route path="/student/register" element={student(<Register />)} />
          <Route path="/student/my-courses" element={student(<MyCourses />)} />
          <Route path="/student/timetable" element={student(<Timetable />)} />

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
