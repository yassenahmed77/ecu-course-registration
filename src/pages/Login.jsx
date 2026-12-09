// UC-01 Authenticate User — DFD Process 1.0 (1.1–1.3)
import { useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { homeFor, useApp } from '../App.jsx'
import * as api from '../lib/api.js'
import Notice from '../components/Notice.jsx'

// The demo accounts are the project team (password 123456 for all)
const DEMO_ACCOUNTS = [
  ['raghad@ecu.edu.eg', 'Raghad Amer', 'Student Affairs'],
  ['youssef@ecu.edu.eg', 'Youssef Hassan', 'Student, Level 2'],
  ['safaa@ecu.edu.eg', 'Safaa Mohamed', 'Student, Level 1'],
  ['omar@ecu.edu.eg', 'Omar Mohamed', 'Student, Level 3'],
  ['mohamed@ecu.edu.eg', 'Mohamed Said', 'Student, Level 2'],
  ['zakaria@ecu.edu.eg', 'Zakaria Ahmed', 'Student, Level 1'],
]

export default function Login() {
  const app = useApp()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // a ref changes immediately (state only after re-render): blocks double clicks / double submits
  const busyRef = useRef(false)

  // Already logged in: go straight to the home page of the role
  if (!busy && !app.loading && app.session && app.profile) {
    return <Navigate to={homeFor(app.profile)} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (busyRef.current) return
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    busyRef.current = true
    setBusy(true)
    try {
      // 1.1 check email + password
      await api.signIn(email.trim(), password)
      // 1.2 read the account record (D1)
      const profile = await api.getMyProfile()
      if (!profile || !profile.active) {
        await api.signOut()
        setError('This account is inactive')
        busyRef.current = false
        setBusy(false)
        return
      }
      // 1.3 log the login and open the home page of the role
      await api.logAudit('LOGIN', `${profile.role} signed in`).catch(() => {})
      navigate(homeFor(profile), { replace: true })
    } catch (err) {
      setError(err.message)
      busyRef.current = false
      setBusy(false)
    }
  }

  function fillDemo(demoEmail) {
    setEmail(demoEmail)
    setPassword('123456')
    setError('')
  }

  return (
    <div className="login-wrap">
      <section className="card login-card">
        <h1>Sign in</h1>
        <p className="muted">Use your university email to access course registration.</p>

        {error && <Notice type="error">{error}</Notice>}

        <form onSubmit={handleSubmit} className="form" noValidate>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-block" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="login-link">
          <Link to="/team">About this project and team</Link>
        </p>
      </section>

      <section className="card demo-card">
        <h2>Demo accounts</h2>
        <p className="muted small">Password for all: 123456. Click an account to fill the form.</p>
        <ul className="demo-list">
          {DEMO_ACCOUNTS.map(([demoEmail, name, who]) => (
            <li key={demoEmail}>
              <button type="button" className="demo-item" onClick={() => fillDemo(demoEmail)}>
                <span>
                  <span className="demo-name">{name}</span>
                  <span className="demo-email">{demoEmail}</span>
                </span>
                <span className={`badge ${who === 'Student Affairs' ? 'badge-navy' : 'badge-grey'}`}>{who}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
