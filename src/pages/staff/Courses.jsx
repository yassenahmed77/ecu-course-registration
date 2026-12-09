// UC-06 Manage Course Data (courses & sections) — DFD Process 2.0 (2.1–2.3)
import { useEffect, useState } from 'react'
import { useApp } from '../../App.jsx'
import * as api from '../../lib/api.js'
import { validateCourse, validateSection } from '../../lib/rules.js'
import { DAYS, formatDays, formatTimeRange, normalizeTime } from '../../lib/format.js'
import Notice from '../../components/Notice.jsx'

const EMPTY_COURSE = { code: '', title: '', credit_hours: 3, department: '', prerequisites: [], description: '' }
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

export default function Courses() {
  const { settings } = useApp()
  const semester = settings.current_semester

  const [courses, setCourses] = useState([])
  const [sections, setSections] = useState([])
  const [seats, setSeats] = useState({})
  const [notice, setNotice] = useState(null)

  // course form: null = hidden; editing = code of the course being edited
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
    }
  }

  useEffect(() => {
    load()
  }, [semester])

  const takenIn = (id) => (seats[id] ? seats[id].taken : 0)

  // ---------- Courses ----------
  function openCourseForm(course) {
    setNotice(null)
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
    const errors = validateCourse(courseForm, courses, !editingCourse)
    if (errors.length > 0) {
      setNotice({ type: 'error', text: errors.join('. ') + '.' })
      return
    }
    const course = {
      code: courseForm.code.trim(),
      title: courseForm.title.trim(),
      credit_hours: Number(courseForm.credit_hours),
      department: courseForm.department.trim(),
      prerequisites: courseForm.prerequisites,
      description: courseForm.description.trim(),
    }
    try {
      await api.saveCourse(course)
      await api.logAudit('COURSE_SAVE', `${course.code} ${course.title}`).catch(() => {})
      setNotice({ type: 'success', text: `Course ${course.code} saved.` })
      setCourseForm(null)
      await load()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  // ---------- Sections ----------
  function openSectionForm(section) {
    setNotice(null)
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
    try {
      await api.saveSection(section)
      await api.logAudit('SECTION_SAVE', `${section.id} (${section.status})`).catch(() => {})
      setNotice({ type: 'success', text: `Section ${section.id} saved.` })
      setSectionForm(null)
      await load()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  async function handleStatus(section, status) {
    setNotice(null)
    // publishing an inactive section uses its room again: check for clashes first
    if (status === 'published') {
      const errors = validateSection({ ...section, status }, sections, takenIn(section.id), false)
      if (errors.length > 0) {
        setNotice({ type: 'error', text: errors.join('. ') + '.' })
        return
      }
    }
    try {
      await api.setSectionStatus(section.id, status)
      await api.logAudit('SECTION_STATUS', `${section.id} -> ${status}`).catch(() => {})
      setNotice({ type: 'success', text: `Section ${section.id} is now ${status}.` })
      await load()
    } catch (err) {
      setNotice({ type: 'error', text: err.message })
    }
  }

  return (
    <div>
      <h1>Courses &amp; Sections</h1>
      <p className="page-desc">Maintain the course catalogue and the sections offered in {semester}.</p>

      {notice && <Notice type={notice.type}>{notice.text}</Notice>}

      {/* ---------- Courses ---------- */}
      <div className="section-head">
        <h2>Courses</h2>
        <button type="button" className="btn btn-small" onClick={() => openCourseForm(null)}>
          Add course
        </button>
      </div>

      {courseForm && (
        <form className="form panel" onSubmit={handleSaveCourse}>
          <h3>{editingCourse ? `Edit course ${editingCourse}` : 'Add course'}</h3>
          <div className="form-grid">
            <div>
              <label htmlFor="c-code">Course code</label>
              <input
                id="c-code"
                value={courseForm.code}
                disabled={Boolean(editingCourse)}
                placeholder="e.g. CSC 1100"
                onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="c-title">Title</label>
              <input id="c-title" value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} />
            </div>
            <div>
              <label htmlFor="c-hours">Credit hours</label>
              <input
                id="c-hours"
                type="number"
                min="1"
                value={courseForm.credit_hours}
                onChange={(e) => setCourseForm({ ...courseForm, credit_hours: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="c-dept">Department</label>
              <input
                id="c-dept"
                list="departments"
                value={courseForm.department}
                onChange={(e) => setCourseForm({ ...courseForm, department: e.target.value })}
              />
              <datalist id="departments">
                {[...new Set(courses.map((c) => c.department))].map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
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
                    />{' '}
                    {c.code}
                  </label>
                ))}
            </div>
          </fieldset>
          <label htmlFor="c-desc">Description</label>
          <textarea
            id="c-desc"
            rows={2}
            value={courseForm.description}
            onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
          />
          <div className="form-actions">
            <button type="submit" className="btn">
              Save course
            </button>{' '}
            <button type="button" className="btn btn-secondary" onClick={() => setCourseForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Title</th>
              <th className="num">Credit hours</th>
              <th>Department</th>
              <th>Prerequisites</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.code}>
                <td className="nowrap">{c.code}</td>
                <td>{c.title}</td>
                <td className="num">{c.credit_hours}</td>
                <td>{c.department}</td>
                <td>{c.prerequisites.length ? c.prerequisites.join(', ') : '—'}</td>
                <td>
                  <button type="button" className="btn btn-small btn-secondary" onClick={() => openCourseForm(c)}>
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ---------- Sections ---------- */}
      <div className="section-head">
        <h2>Sections — {semester}</h2>
        <button type="button" className="btn btn-small" onClick={() => openSectionForm(null)}>
          Add section
        </button>
      </div>

      {sectionForm && (
        <form className="form panel" onSubmit={handleSaveSection}>
          <h3>{editingSection ? `Edit section ${editingSection}` : 'Add section'}</h3>
          <div className="form-grid">
            <div>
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
            <div>
              <label htmlFor="s-num">Section number</label>
              <input
                id="s-num"
                value={sectionForm.number}
                disabled={Boolean(editingSection)}
                placeholder="e.g. 03"
                onChange={(e) => setSectionForm({ ...sectionForm, number: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="s-instr">Instructor</label>
              <input
                id="s-instr"
                value={sectionForm.instructor}
                onChange={(e) => setSectionForm({ ...sectionForm, instructor: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="s-room">Room</label>
              <input id="s-room" value={sectionForm.room} onChange={(e) => setSectionForm({ ...sectionForm, room: e.target.value })} />
            </div>
            <div>
              <label htmlFor="s-start">Start time</label>
              <input
                id="s-start"
                type="time"
                value={sectionForm.start_time}
                onChange={(e) => setSectionForm({ ...sectionForm, start_time: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="s-end">End time</label>
              <input
                id="s-end"
                type="time"
                value={sectionForm.end_time}
                onChange={(e) => setSectionForm({ ...sectionForm, end_time: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="s-cap">Capacity</label>
              <input
                id="s-cap"
                type="number"
                min="1"
                value={sectionForm.capacity}
                onChange={(e) => setSectionForm({ ...sectionForm, capacity: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="s-status">Status</label>
              <select
                id="s-status"
                value={sectionForm.status}
                onChange={(e) => setSectionForm({ ...sectionForm, status: e.target.value })}
              >
                <option value="draft">draft</option>
                <option value="published">published</option>
                <option value="inactive">inactive</option>
              </select>
            </div>
          </div>
          <fieldset>
            <legend>Days</legend>
            <div className="check-list">
              {DAYS.map((d) => (
                <label key={d} className="check">
                  <input type="checkbox" checked={sectionForm.days.includes(d)} onChange={() => toggleSectionDay(d)} /> {d}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="form-actions">
            <button type="submit" className="btn">
              Save section
            </button>{' '}
            <button type="button" className="btn btn-secondary" onClick={() => setSectionForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Course</th>
              <th>Instructor</th>
              <th>Days</th>
              <th>Time</th>
              <th>Room</th>
              <th className="num">Taken / capacity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((s) => (
              <tr key={s.id} className={s.status === 'inactive' ? 'muted' : ''}>
                <td className="nowrap">{s.id}</td>
                <td>{courses.find((c) => c.code === s.course_code)?.title}</td>
                <td>{s.instructor}</td>
                <td>{formatDays(s.days)}</td>
                <td className="nowrap">{formatTimeRange(s.start_time, s.end_time)}</td>
                <td>{s.room}</td>
                <td className="num">
                  {takenIn(s.id)} / {s.capacity}
                </td>
                <td>{s.status}</td>
                <td className="nowrap">
                  <button type="button" className="btn btn-small btn-secondary" onClick={() => openSectionForm(s)}>
                    Edit
                  </button>{' '}
                  {s.status !== 'published' && (
                    <button type="button" className="btn btn-small" onClick={() => handleStatus(s, 'published')}>
                      Publish
                    </button>
                  )}{' '}
                  {s.status !== 'inactive' && (
                    <button type="button" className="btn btn-small btn-danger" onClick={() => handleStatus(s, 'inactive')}>
                      Deactivate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
