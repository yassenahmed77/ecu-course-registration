// UC-01 Authenticate User — DFD Process 1.0 (1.1–1.3)
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { homeFor, useApp } from '../App.jsx'
import * as api from '../lib/api.js'
import Notice from '../components/Notice.jsx'

const DEMO_ACCOUNTS = [
  ['ahmed@ecu.edu.eg', 'Student — Ahmed Mostafa'],
  ['mariam@ecu.edu.eg', 'Student — Mariam Khaled'],
  ['omar@ecu.edu.eg', 'Student — Omar Tamer'],
  ['affairs@ecu.edu.eg', 'Student Affairs'],
]

export default function Login() {
  const app = useApp()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Already logged in: go straight to the home page of the role
  if (!busy && !app.loading && app.session && app.profile) {
    return <Navigate to={homeFor(app.profile)} replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      // 1.1 check email + password
      await api.signIn(email.trim(), password)
      // 1.2 read the account record (D1)
      const profile = await api.getMyProfile()
      if (!profile || !profile.active) {
        await api.signOut()
        setError('This account is inactive')
        setBusy(false)
        return
      }
      // 1.3 log the login and open the home page of the role
      await api.logAudit('LOGIN', `${profile.role} signed in`).catch(() => {})
      navigate(homeFor(profile), { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  function fillDemo(demoEmail) {
    setEmail(demoEmail)
    setPassword('demo1234')
    setError('')
  }

  return (
    <div className="login">
      <h1>Sign in</h1>
      <p className="page-desc">Use your university email and password to access course registration.</p>

      {error && <Notice type="error">{error}</Notice>}

      <form onSubmit={handleSubmit} className="form">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <div className="form-actions">
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </div>
      </form>

      <p>
        <Link to="/team">About this project and team</Link>
      </p>

      <div className="demo-box">
        <strong>Demo accounts (password: demo1234)</strong>
        <ul>
          {DEMO_ACCOUNTS.map(([demoEmail, who]) => (
            <li key={demoEmail}>
              <button type="button" className="link-button" onClick={() => fillDemo(demoEmail)}>
                {demoEmail}
              </button>{' '}
              <span className="muted">({who})</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
