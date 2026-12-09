// UC-06 Manage Course Data (courses & sections) — DFD Process 2.0 (2.1–2.3)
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { validateCourse, validateSection } from '../../lib/rules.js'
import { DAYS, formatDays, formatTimeRange, normalizeTime } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

const EMPTY_COURSE = { code: '', title: '', credit_hours: 3, prerequisites: [], description: '' }
const EMPTY_SECTION = {
  course_code: '',
  number: '',
  instructor: '',
  days: [],
  start_time: '',
  end_time: '',
  room: '',
  capacity: 30,
  status: 'draft',
}

// The database still needs a department for each course; the UI no longer
// shows it, so a new course gets one from its code prefix.
const DEPARTMENT_BY_PREFIX = {
  CSC: 'Computer Science',
  INF: 'Information Systems',
  MTH: 'Mathematics',
  PHY: 'Physics',
  ENG: 'Languages',
}
function departmentFor(code) {
  return DEPARTMENT_BY_PREFIX[code.split(' ')[0]] || 'General'
}

const STATUS_BADGE = { published: 'badge-green', draft: 'badge-amber', inactive: 'badge-grey' }

export default function Courses() {
  const { settings } = useApp()
  const semester = settings.current_semester

  const [courses, setCourses] = useState([])
  const [sections, setSections] = useState([])
  const [seats, setSeats] = useState({})
  const [loaded, setLoaded] = useState(false)
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  // a ref changes immediately (state only after re-render): blocks double clicks / double submits
  const busyRef = useRef(false)

  // course form: null = hidden; editingCourse = code of the course being edited
  const [courseForm, setCourseForm] = useState(null)
  const [editingCourse, setEditingCourse] = useState(null)
  // section form: same idea
  const [sectionForm, setSectionForm] = useState(null)
  const [editingSection, setEditingSection] = useState(null)

  async function load() {
    try {
      const [c, s, seatMap] = await Promise.all([api.getCourses(), api.getSections(semester), api.getSeats()])
      setCourses(c)
      setSections(s)
      setSeats(seatMap)
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      setLoaded(true)
    }
  }

  useEffect(() => {
    load()
  }, [semester]) // eslint-disable-line react-hooks/exhaustive-deps

  const takenIn = (id) => (seats[id] ? seats[id].taken : 0)

  // ---------- Courses ----------
  function openCourseForm(course) {
    window.scrollTo({ top: 0, behavior: 'smooth' }) // the form opens at the top of the page
    setNotice(null)
    setSectionForm(null)
    setEditingCourse(course ? course.code : null)
    setCourseForm(course ? { ...course, description: course.description || '' } : { ...EMPTY_COURSE })
  }

  function toggleCoursePrereq(code) {
    const list = courseForm.prerequisites
    setCourseForm({
      ...courseForm,
      prerequisites: list.includes(code) ? list.filter((p) => p !== code) : [...list, code],
    })
  }

  async function handleSaveCourse(event) {
    event.preventDefault()
    if (busyRef.current) return
    const form = { ...courseForm, code: courseForm.code.trim().toUpperCase().replace(/\s+/g, ' ') }
    const errors = validateCourse(form, courses, !editingCourse)
    if (errors.length > 0) {
      setNotice({ type: 'error', text: errors.join('. ') + '.' })
      return
    }
    const existing = courses.find((c) => c.code === form.code)
    const course = {
      code: form.code,
      title: form.title.trim(),
      credit_hours: Number(form.credit_hours),
      department: existing ? existing.department : departmentFor(form.code),
      prerequisites: form.prerequisites,
      description: form.description.trim(),
    }
    busyRef.current = true
    setBusy(true)
    try {
      await api.saveCourse(course)
      await api.logAudit('COURSE_SAVE', `${course.code} ${course.title}`).catch(() => {})
      setNotice({ type: 'success', text: `Course ${course.code} saved.` })
      setCourseForm(null)
      await load()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  // ---------- Sections ----------
  function openSectionForm(section) {
    window.scrollTo({ top: 0, behavior: 'smooth' }) // the form opens at the top of the page
    setNotice(null)
    setCourseForm(null)
    if (section) {
      setEditingSection(section.id)
      setSectionForm({
        ...section,
        number: section.id.split('-').pop(),
        start_time: section.start_time.slice(0, 5),
        end_time: section.end_time.slice(0, 5),
      })
    } else {
      setEditingSection(null)
      setSectionForm({ ...EMPTY_SECTION, course_code: courses[0] ? courses[0].code : '' })
    }
  }

  function toggleSectionDay(day) {
    const list = sectionForm.days
    setSectionForm({ ...sectionForm, days: list.includes(day) ? list.filter((d) => d !== day) : [...list, day] })
  }

  async function handleSaveSection(event) {
    event.preventDefault()
    if (busyRef.current) return
    const f = sectionForm
    const section = {
      id: editingSection || `${f.course_code}-${f.number.trim()}`,
      course_code: f.course_code,
      semester,
      instructor: f.instructor.trim(),
      days: DAYS.filter((d) => f.days.includes(d)),
      start_time: normalizeTime(f.start_time),
      end_time: normalizeTime(f.end_time),
      room: f.room.trim(),
      capacity: Number(f.capacity),
      status: f.status,
    }
    const errors = validateSection(section, sections, takenIn(section.id), !editingSection)
    if (errors.length > 0) {
      setNotice({ type: 'error', text: errors.join('. ') + '.' })
      return
    }
    busyRef.current = true
    setBusy(true)
    try {
      await api.saveSection(section)
      await api.logAudit('SECTION_SAVE', `${section.id} (${section.status})`).catch(() => {})
      setNotice({ type: 'success', text: `Section ${section.id} saved.` })
      setSectionForm(null)
      await load()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  async function handleStatus(section, status) {
    if (busyRef.current) return
    setNotice(null)
    // publishing an inactive section uses its room again: check for clashes first
    if (status === 'published') {
      const errors = validateSection({ ...section, status }, sections, takenIn(section.id), false)
      if (errors.length > 0) {
        setNotice({ type: 'error', text: errors.join('. ') + '.' })
        return
      }
    }
    busyRef.current = true
    setBusy(true)
    try {
      await api.setSectionStatus(section.id, status)
      await api.logAudit('SECTION_STATUS', `${section.id} -> ${status}`).catch(() => {})
      setNotice({ type: 'success', text: `Section ${section.id} is now ${status}.` })
      await load()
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
        <h1>Courses &amp; Sections</h1>
        <p>Maintain the course catalogue and the sections offered in {semester}.</p>
      </div>

      {notice && <Notice type={notice.type}>{notice.text}</Notice>}

      {/* ---------- Course form ---------- */}
      {courseForm && (
        <form className="card form" onSubmit={handleSaveCourse} noValidate>
          <h2>{editingCourse ? `Edit course ${editingCourse}` : 'Add course'}</h2>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="c-code">Course code</label>
              <input
                id="c-code"
                value={courseForm.code}
                disabled={Boolean(editingCourse)}
                placeholder="e.g. CSC 1100"
                onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="c-title">Title</label>
              <input id="c-title" value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="c-hours">Credit hours</label>
              <input
                id="c-hours"
                type="number"
                min="1"
                inputMode="numeric"
                value={courseForm.credit_hours}
                onChange={(e) => setCourseForm({ ...courseForm, credit_hours: e.target.value })}
              />
            </div>
          </div>
          <fieldset>
            <legend>Prerequisites</legend>
            <div className="check-list">
              {courses
                .filter((c) => c.code !== courseForm.code)
                .map((c) => (
                  <label key={c.code} className="check">
                    <input
                      type="checkbox"
                      checked={courseForm.prerequisites.includes(c.code)}
                      onChange={() => toggleCoursePrereq(c.code)}
                    />
                    {c.code}
                  </label>
                ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="c-desc">Description</label>
            <textarea
              id="c-desc"
              rows={2}
              value={courseForm.description}
              onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
            />
          </div>
          <div className="button-row">
            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Saving…' : 'Save course'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setCourseForm(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ---------- Section form ---------- */}
      {sectionForm && (
        <form className="card form" onSubmit={handleSaveSection} noValidate>
          <h2>{editingSection ? `Edit section ${editingSection}` : 'Add section'}</h2>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="s-course">Course</label>
              <select
                id="s-course"
                value={sectionForm.course_code}
                disabled={Boolean(editingSection)}
                onChange={(e) => setSectionForm({ ...sectionForm, course_code: e.target.value })}
              >
                {courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="s-num">Section number</label>
              <input
                id="s-num"
                value={sectionForm.number}
                disabled={Boolean(editingSection)}
                placeholder="e.g. 03"
                onChange={(e) => setSectionForm({ ...sectionForm, number: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-instr">Instructor</label>
              <input
                id="s-instr"
                value={sectionForm.instructor}
                onChange={(e) => setSectionForm({ ...sectionForm, instructor: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-room">Room</label>
              <input id="s-room" value={sectionForm.room} onChange={(e) => setSectionForm({ ...sectionForm, room: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="s-start">Start time</label>
              <input
                id="s-start"
                type="time"
                value={sectionForm.start_time}
                onChange={(e) => setSectionForm({ ...sectionForm, start_time: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-end">End time</label>
              <input
                id="s-end"
                type="time"
                value={sectionForm.end_time}
                onChange={(e) => setSectionForm({ ...sectionForm, end_time: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-cap">Capacity</label>
              <input
                id="s-cap"
                type="number"
                min="1"
                inputMode="numeric"
                value={sectionForm.capacity}
                onChange={(e) => setSectionForm({ ...sectionForm, capacity: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="s-status">Status</label>
              <select
                id="s-status"
                value={sectionForm.status}
                onChange={(e) => setSectionForm({ ...sectionForm, status: e.target.value })}
              >
                <option value="draft">Draft (hidden from students)</option>
                <option value="published">Published</option>
                <option value="inactive">Inactive (hidden from students)</option>
              </select>
            </div>
          </div>
          <fieldset>
            <legend>Days</legend>
            <div className="check-list">
              {DAYS.map((d) => (
                <label key={d} className="check">
                  <input type="checkbox" checked={sectionForm.days.includes(d)} onChange={() => toggleSectionDay(d)} />
                  {d}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="button-row">
            <button type="submit" className="btn" disabled={busy}>
              {busy ? 'Saving…' : 'Save section'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setSectionForm(null)} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* ---------- Courses table ---------- */}
      <section className="card">
        <div className="card-head">
          <h2>Courses</h2>
          <button type="button" className="btn btn-small" onClick={() => openCourseForm(null)} disabled={busy}>
            Add course
          </button>
        </div>
        {!loaded ? (
          <p className="loading">Loading…</p>
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Title</th>
                  <th className="num">Credit hours</th>
                  <th>Prerequisites</th>
                  <th className="actions-col"></th>
                </tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c.code}>
                    <td data-label="Code" className="nowrap">
                      <strong>{c.code}</strong>
                    </td>
                    <td data-label="Title">{c.title}</td>
                    <td data-label="Credit hours" className="num">
                      {c.credit_hours}
                    </td>
                    <td data-label="Prerequisites">{c.prerequisites.length ? c.prerequisites.join(', ') : '—'}</td>
                    <td data-label="" className="actions-cell">
                      <button
                        type="button"
                        className="btn btn-small btn-secondary"
                        onClick={() => openCourseForm(c)}
                        disabled={busy}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---------- Sections table ---------- */}
      <section className="card">
        <div className="card-head">
          <h2>Sections — {semester}</h2>
          <button type="button" className="btn btn-small" onClick={() => openSectionForm(null)} disabled={busy}>
            Add section
          </button>
        </div>
        {!loaded ? (
          <p className="loading">Loading…</p>
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Instructor</th>
                  <th>Days</th>
                  <th>Time</th>
                  <th>Room</th>
                  <th className="num">Taken / cap.</th>
                  <th>Status</th>
                  <th className="actions-col"></th>
                </tr>
              </thead>
              <tbody>
                {sections.map((s) => (
                  <tr key={s.id} className={s.status === 'inactive' ? 'row-muted' : ''}>
                    <td data-label="Section" className="nowrap">
                      <strong>{s.id}</strong>
                      <div className="muted small">{courses.find((c) => c.code === s.course_code)?.title}</div>
                    </td>
                    <td data-label="Instructor">{s.instructor}</td>
                    <td data-label="Days">{formatDays(s.days)}</td>
                    <td data-label="Time" className="nowrap">
                      {formatTimeRange(s.start_time, s.end_time)}
                    </td>
                    <td data-label="Room">{s.room}</td>
                    <td data-label="Taken / capacity" className="num">
                      {takenIn(s.id)} / {s.capacity}
                    </td>
                    <td data-label="Status">
                      <span className={`badge ${STATUS_BADGE[s.status]}`}>{s.status}</span>
                    </td>
                    <td data-label="" className="actions-cell">
                      <div className="button-row button-row-tight">
                        <button
                          type="button"
                          className="btn btn-small btn-secondary"
                          onClick={() => openSectionForm(s)}
                          disabled={busy}
                        >
                          Edit
                        </button>
                        {s.status !== 'published' && (
                          <button
                            type="button"
                            className="btn btn-small"
                            onClick={() => handleStatus(s, 'published')}
                            disabled={busy}
                          >
                            Publish
                          </button>
                        )}
                        {s.status !== 'inactive' && (
                          <button
                            type="button"
                            className="btn btn-small btn-danger"
                            onClick={() => handleStatus(s, 'inactive')}
                            disabled={busy}
                          >
                            Deactivate
                          </button>
                        )}
                      </div>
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
