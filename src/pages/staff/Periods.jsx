// UC-06 Manage Course Data (registration period + demo date) — DFD Process 2.0 (2.3, update D2)
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { formatDate, getToday } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

export default function Periods() {
  const { settings, period, reloadSettings } = useApp()
  const semester = settings.current_semester

  const [form, setForm] = useState({ registration_open: '', registration_close: '', drop_deadline: '' })
  const [demoDate, setDemoDate] = useState(settings.demo_today || '')
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  // a ref changes immediately (state only after re-render): blocks double clicks / double submits
  const busyRef = useRef(false)

  // Fill the form with the saved period
  useEffect(() => {
    if (period) {
      setForm({
        registration_open: period.registration_open,
        registration_close: period.registration_close,
        drop_deadline: period.drop_deadline,
      })
    }
  }, [period])

  async function handleSavePeriod(event) {
    event.preventDefault()
    if (busyRef.current) return
    const errors = []
    if (!form.registration_open || !form.registration_close || !form.drop_deadline) errors.push('All three dates are required')
    else {
      if (form.registration_open > form.registration_close) errors.push('The open date must be on or before the close date')
      if (form.drop_deadline < form.registration_open) errors.push('The drop deadline cannot be before the open date')
    }
    if (errors.length > 0) {
      setNotice({ type: 'error', text: errors.join('. ') + '.' })
      return
    }
    busyRef.current = true
    setBusy(true)
    try {
      await api.savePeriod({ semester, ...form })
      await api
        .logAudit(
          'PERIOD_SAVE',
          `${semester}: open ${form.registration_open}, close ${form.registration_close}, drop ${form.drop_deadline}`
        )
        .catch(() => {})
      await reloadSettings()
      setNotice({ type: 'success', text: `Registration period for ${semester} saved.` })
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  // date = 'YYYY-MM-DD' or null (= use the real date)
  async function handleDemoDate(date) {
    if (busyRef.current) return
    if (date === '') {
      setNotice({ type: 'error', text: 'Choose a date first.' })
      return
    }
    busyRef.current = true
    setBusy(true)
    try {
      await api.setDemoToday(date)
      await api.logAudit('DEMO_DATE', date ? `Demo date set to ${date}` : 'Back to the real date').catch(() => {})
      await reloadSettings()
      if (!date) setDemoDate('')
      setNotice({ type: 'success', text: date ? `Demo date set to ${formatDate(date)}.` : 'The system now uses the real date.' })
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Registration Period</h1>
        <p>Set the registration window and drop deadline for {semester}.</p>
      </div>

      {notice && <Notice type={notice.type}>{notice.text}</Notice>}

      <form className="card form" onSubmit={handleSavePeriod} noValidate>
        <h2>{semester}</h2>
        <div className="form-grid form-grid-3">
          <div className="field">
            <label htmlFor="p-open">Registration opens</label>
            <input
              id="p-open"
              type="date"
              value={form.registration_open}
              onChange={(e) => setForm({ ...form, registration_open: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="p-close">Registration closes</label>
            <input
              id="p-close"
              type="date"
              value={form.registration_close}
              onChange={(e) => setForm({ ...form, registration_close: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="p-drop">Drop deadline</label>
            <input
              id="p-drop"
              type="date"
              value={form.drop_deadline}
              onChange={(e) => setForm({ ...form, drop_deadline: e.target.value })}
            />
          </div>
        </div>
        <div className="button-row">
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Saving…' : 'Save period'}
          </button>
        </div>
      </form>

      <section className="card">
        <h2>Demo date (for the presentation)</h2>
        <p>
          The system currently treats today as <strong>{formatDate(getToday(settings))}</strong>
          {settings.demo_today ? ' (demo date).' : ' (real date).'}
        </p>
        <div className="inline-form">
          <div className="field">
            <label htmlFor="demo-date">Demo date</label>
            <input id="demo-date" type="date" value={demoDate} onChange={(e) => setDemoDate(e.target.value)} />
          </div>
          <div className="button-row">
            <button type="button" className="btn" onClick={() => handleDemoDate(demoDate)} disabled={busy}>
              Set
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => handleDemoDate(null)} disabled={busy}>
              Use real date
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}
