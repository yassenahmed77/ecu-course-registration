// Audit log (information requirement: who did what and when) — reads audit_log
import { useEffect, useState } from 'react'
import * as api from '../../lib/api.js'
import { formatDateTime } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

export default function AuditLog() {
  const [entries, setEntries] = useState([])
  const [action, setAction] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .getAuditLog()
      .then(setEntries)
      .catch((err) => setError(err.message))
  }, [])

  const actions = [...new Set(entries.map((e) => e.action))].sort()
  const shown = entries.filter((e) => !action || e.action === action)

  return (
    <div>
      <h1>Audit Log</h1>
      <p className="page-desc">Logins, registrations, drops and changes to course data. Newest first.</p>

      {error && <Notice type="error">{error}</Notice>}

      <div className="inline-form">
        <div>
          <label htmlFor="a-action">Action</label>
          <select id="a-action" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All actions</option>
            {actions.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <span className="muted">{shown.length} entries</span>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Time</th>
              <th>User</th>
              <th>Action</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => (
              <tr key={e.id}>
                <td className="nowrap">{formatDateTime(e.at)}</td>
                <td>{e.actor_email}</td>
                <td className="nowrap">{e.action}</td>
                <td>{e.details}</td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">
                  No entries.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
