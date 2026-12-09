// ALL registration rules (DFD Process 3.0). Pure functions: no React, no Supabase.
// Every check returns { step, label, ok, message } so the Register page can show
// them all in the ValidationChecklist.
//
// Times are 'HH:MM:SS' strings, so they can be compared directly as strings
// ('09:00:00' < '10:30:00' is true).
import { formatDate, formatDays, formatDaysLong, formatTimeRange, sortDays } from './format.js'

// ---------- 3.1 Registration window ----------
export function checkRegistrationWindow(period, today) {
  const step = '3.1'
  const label = 'Registration window'
  if (!period) {
    return { step, label, ok: false, message: 'No registration period is set for this semester' }
  }
  const ok = period.registration_open <= today && today <= period.registration_close
  const message = ok
    ? `Open until ${formatDate(period.registration_close)}`
    : `Registration is closed (opens ${formatDate(period.registration_open)}, closes ${formatDate(period.registration_close)})`
  return { step, label, ok, message }
}

// ---------- 3.2 Prerequisites ----------
// cartCourses = the course rows of the sections in the cart
export function checkPrerequisites(student, cartCourses) {
  const passed = student.completed_courses || []
  const problems = []
  for (const course of cartCourses) {
    const missing = (course.prerequisites || []).filter((p) => !passed.includes(p))
    if (missing.length > 0) problems.push(`${course.code} needs ${missing.join(' and ')}`)
  }
  return {
    step: '3.2',
    label: 'Prerequisites',
    ok: problems.length === 0,
    message: problems.length === 0 ? 'All prerequisites passed' : problems.join('; '),
  }
}

// ---------- 3.2 Duplicates: one section per course ----------
// Fails if: the course is already passed, the student already holds a section
// of the course, the same section is in the cart twice, or the cart holds two
// sections of the same course.
export function checkDuplicates(student, cartSections, enrolledSections) {
  const passed = student.completed_courses || []
  const problems = []
  const seenIds = []
  const seenCourses = []
  for (const s of cartSections) {
    if (passed.includes(s.course_code)) {
      problems.push(`${s.course_code} is already passed`)
    }
    const enrolled = enrolledSections.find((e) => e.course_code === s.course_code)
    if (enrolled && enrolled.id === s.id) {
      problems.push(`Already enrolled in ${s.id}`)
    } else if (enrolled) {
      problems.push(`You already have a section of ${s.course_code} (${enrolled.id})`)
    }
    if (seenIds.includes(s.id)) {
      problems.push(`${s.id} is selected twice`)
    } else if (seenCourses.includes(s.course_code)) {
      problems.push(`You selected two sections of ${s.course_code}`)
    }
    seenIds.push(s.id)
    seenCourses.push(s.course_code)
  }
  return {
    step: '3.2',
    label: 'One section per course',
    ok: problems.length === 0,
    message: problems.length === 0 ? 'No duplicate or passed courses' : problems.join('; '),
  }
}

// ---------- 3.2 Credit-hour limit ----------
export function checkCreditLimit(student, enrolledCredits, cartCredits) {
  const total = enrolledCredits + cartCredits
  const limit = student.credit_limit
  const ok = total <= limit // exactly at the limit is allowed
  return {
    step: '3.2',
    label: 'Credit-hour limit',
    ok,
    message: ok
      ? `${total} / ${limit} credit hours`
      : `${total} / ${limit} credit hours (limit exceeded by ${total - limit})`,
  }
}

// ---------- 3.3 Timetable conflicts ----------
// Two sections overlap if they share a day AND their times overlap.
export function sectionsOverlap(a, b) {
  const shareDay = a.days.some((d) => b.days.includes(d))
  return shareDay && a.start_time < b.end_time && b.start_time < a.end_time
}

// "Saturday 9:00 – 11:00 AM" — the shared day(s) and the time both sections are in class
export function clashWhen(a, b) {
  const days = sortDays(a.days.filter((d) => b.days.includes(d)))
  const start = a.start_time > b.start_time ? a.start_time : b.start_time
  const end = a.end_time < b.end_time ? a.end_time : b.end_time
  return `${formatDaysLong(days)} ${formatTimeRange(start, end)}`
}

export function checkTimetableConflicts(cartSections, enrolledSections) {
  const problems = []
  // cart vs. sections the student is already enrolled in
  for (const c of cartSections) {
    for (const e of enrolledSections) {
      if (c.id !== e.id && sectionsOverlap(c, e)) {
        problems.push(`${c.id} clashes with your registered section ${e.id} (${clashWhen(c, e)})`)
      }
    }
  }
  // cart vs. cart (each pair once; the later one is named first)
  for (let i = 0; i < cartSections.length; i++) {
    for (let j = i + 1; j < cartSections.length; j++) {
      const a = cartSections[i]
      const b = cartSections[j]
      if (a.id !== b.id && sectionsOverlap(a, b)) {
        problems.push(`${b.id} clashes with ${a.id} (${clashWhen(a, b)})`)
      }
    }
  }
  return {
    step: '3.3',
    label: 'Timetable conflicts',
    ok: problems.length === 0,
    message: problems.length === 0 ? 'No clashes' : problems.join('; '),
  }
}

// ---------- 3.3 Seat availability ----------
// seats = { 'CSC 1100-01': { capacity: 40, taken: 34 }, ... }
// Checked again here even though the UI disables full ("Complete") sections:
// someone may take the last seat while the page is open.
export function isComplete(seat) {
  return seat.taken >= seat.capacity
}

export function checkCapacity(cartSections, seats) {
  const problems = []
  for (const s of cartSections) {
    const seat = seats[s.id] || { capacity: s.capacity, taken: 0 }
    if (isComplete(seat)) {
      problems.push(`${s.id} is complete (${seat.taken} / ${seat.capacity})`)
    }
  }
  return {
    step: '3.3',
    label: 'Seat availability',
    ok: problems.length === 0,
    message: problems.length === 0 ? 'Seats available in all selected sections' : problems.join('; '),
  }
}

// ---------- Run every check (does NOT stop at the first failure) ----------
export function validateRegistration({ student, period, today, cartSections, enrolledSections, coursesByCode, seats }) {
  const creditsOf = (sections) =>
    sections.reduce((sum, s) => sum + (coursesByCode[s.course_code]?.credit_hours || 0), 0)

  const cartCourses = cartSections.map((s) => coursesByCode[s.course_code]).filter(Boolean)

  const checks = [
    checkRegistrationWindow(period, today),
    checkPrerequisites(student, cartCourses),
    checkDuplicates(student, cartSections, enrolledSections),
    checkCreditLimit(student, creditsOf(enrolledSections), creditsOf(cartSections)),
    checkTimetableConflicts(cartSections, enrolledSections),
    checkCapacity(cartSections, seats),
  ]
  return { ok: checks.every((c) => c.ok), checks }
}

// ---------- What the Browse page shows for one section ----------
// Returns:
//   label:  'Passed' | 'Enrolled' | 'Selected' | 'Missing prerequisite' | 'Complete' | 'Available'
//   action: 'add' | 'replace' | 'remove' | null   (which button to show)
//   note:   why the button is disabled, or '' if it is not
//   replaces: id of the cart section that 'replace' swaps out
// "Complete" means the section is full (taken >= capacity).
export function sectionStatus({ student, course, section, seat, enrolledSections, cartSections }) {
  const passed = (student.completed_courses || []).includes(course.code)
  const full = isComplete(seat)
  const enrolledSame = enrolledSections.find((e) => e.id === section.id)
  const enrolledOther = enrolledSections.find((e) => e.course_code === course.code && e.id !== section.id)
  const inCart = cartSections.some((c) => c.id === section.id)
  const cartOther = cartSections.find((c) => c.course_code === course.code && c.id !== section.id)
  const prereqsMet = (course.prerequisites || []).every((p) => (student.completed_courses || []).includes(p))

  if (passed) return { label: 'Passed', action: null, note: 'You already passed this course' }
  if (enrolledSame) return { label: 'Enrolled', action: null, note: '' }
  if (inCart) return { label: 'Selected', action: 'remove', note: '' }

  const label = !prereqsMet ? 'Missing prerequisite' : full ? 'Complete' : 'Available'
  if (enrolledOther) return { label, action: 'add', note: 'You already have a section of this course' }
  if (full) return { label, action: cartOther ? 'replace' : 'add', note: 'This section is complete (no seats left)' }
  if (cartOther) return { label, action: 'replace', note: '', replaces: cartOther.id }
  // Missing prerequisite can still be added: the Register checks explain why it fails
  return { label, action: 'add', note: '' }
}

// ---------- UC-04 Drop: allowed until the drop deadline (inclusive) ----------
export function canDrop(period, today) {
  if (!period) return { ok: false, message: 'No registration period is set for this semester' }
  const ok = today <= period.drop_deadline
  return {
    ok,
    message: ok ? `Drop deadline: ${formatDate(period.drop_deadline)}` : 'Drop deadline has passed',
  }
}

// =====================================================================
// UC-06 Manage course data — DFD 2.2 Validate course / section data (staff)
// These return a list of error messages; an empty list means "OK to save".
// =====================================================================

// course = { code, title, credit_hours, prerequisites }
// isNew: true when adding (the code must not exist yet)
export function validateCourse(course, existingCourses, isNew) {
  const errors = []
  const code = course.code.trim()
  if (!code) errors.push('Course code is required')
  else if (!/^[A-Z]{2,4} \d{4}$/.test(code)) errors.push('Course code must look like "CSC 1100"')
  if (!course.title.trim()) errors.push('Title is required')
  if (!(Number(course.credit_hours) >= 1)) errors.push('Credit hours must be at least 1')
  if (isNew && existingCourses.some((c) => c.code === code)) errors.push(`Course ${code} already exists`)
  if (course.prerequisites.includes(code)) errors.push('A course cannot be its own prerequisite')
  return errors
}

// section = full section row (times as 'HH:MM:SS'); otherSections = the
// semester's sections; taken = seats already taken in this section.
export function validateSection(section, otherSections, taken, isNew) {
  const errors = []
  if (!section.course_code) errors.push('Course is required')
  if (!section.id.split('-').pop()) errors.push('Section number is required')
  if (!section.instructor.trim()) errors.push('Instructor is required')
  if (!section.room.trim()) errors.push('Room is required')
  if (section.days.length === 0) errors.push('Choose a day')
  if (!section.start_time || !section.end_time) errors.push('Start and end time are required')
  else if (!(section.start_time < section.end_time)) errors.push('Start time must be before end time')
  if (!(Number(section.capacity) >= 1)) errors.push('Capacity must be at least 1')
  else if (Number(section.capacity) < taken) {
    errors.push(`Capacity cannot be below the ${taken} seats already taken`)
  }
  if (isNew && otherSections.some((s) => s.id === section.id)) errors.push(`Section ${section.id} already exists`)

  // Same room, same day, overlapping time (inactive sections do not use the room)
  if (section.room.trim() && section.start_time && section.end_time && section.status !== 'inactive' && section.days.length) {
    for (const other of otherSections) {
      if (other.id === section.id || other.status === 'inactive') continue
      if (other.room.trim().toLowerCase() === section.room.trim().toLowerCase() && sectionsOverlap(section, other)) {
        const days = sortDays(section.days.filter((d) => other.days.includes(d)))
        errors.push(`Room ${section.room.trim()} is already used by ${other.id} on ${formatDaysLong(days)} at that time`)
      }
    }
  }
  return errors
}
