// Audit log (information requirement: who did what and when) — reads audit_log
import { useEffect, useState } from 'react'
import * as api from '../../lib/api.js'
import { formatDateTime } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

export default function AuditLog() {
  const [entries, setEntries] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [action, setAction] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .getAuditLog()
      .then(setEntries)
      .catch((err) => setError(err.message))
      .finally(() => setLoaded(true))
  }, [])

  const actions = [...new Set(entries.map((e) => e.action))].sort()
  const shown = entries.filter((e) => !action || e.action === action)

  return (
    <div>
      <div className="page-header">
        <h1>Audit Log</h1>
        <p>Logins, registrations, drops and changes to course data. Newest first.</p>
      </div>

      {error && <Notice type="error">{error}</Notice>}

      <section className="card">
        <div className="inline-form">
          <div className="field">
            <label htmlFor="a-action">Action</label>
            <select id="a-action" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">All actions</option>
              {actions.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <span className="muted small inline-count">{loaded ? `${shown.length} entries` : ''}</span>
        </div>

        {!loaded ? (
          <p className="loading">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="empty-inline">No entries yet. Actions such as logins and registrations will appear here.</p>
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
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
                    <td data-label="Time" className="nowrap">
                      {formatDateTime(e.at)}
                    </td>
                    <td data-label="User" className="break">
                      {e.actor_email}
                    </td>
                    <td data-label="Action">
                      <span className="badge badge-grey">{e.action}</span>
                    </td>
                    <td data-label="Details" className="break">
                      {e.details}
                    </td>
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
