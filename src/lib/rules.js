// ALL registration rules (DFD Process 3.0). Pure functions: no React, no Supabase.
// Every check returns { step, label, ok, message } so the Register page can show
// them all in the ValidationChecklist.
//
// Times are 'HH:MM:SS' strings, so they can be compared directly as strings
// ('09:00:00' < '10:30:00' is true).
import { formatDate, formatDays, formatTime, sortDays } from './format.js'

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
  const completed = student.completed_courses || []
  const problems = []
  for (const course of cartCourses) {
    const missing = (course.prerequisites || []).filter((p) => !completed.includes(p))
    if (missing.length > 0) problems.push(`${course.code} needs ${missing.join(' and ')}`)
  }
  return {
    step: '3.2',
    label: 'Prerequisites',
    ok: problems.length === 0,
    message: problems.length === 0 ? 'All prerequisites completed' : problems.join('; '),
  }
}

// ---------- 3.2 Duplicate / completed courses ----------
export function checkDuplicates(student, cartSections, enrolledSections) {
  const completed = student.completed_courses || []
  const problems = []
  const seenInCart = []
  for (const s of cartSections) {
    if (completed.includes(s.course_code)) {
      problems.push(`${s.course_code} is already completed`)
    }
    const enrolled = enrolledSections.find((e) => e.course_code === s.course_code)
    if (enrolled) {
      problems.push(`Already enrolled in ${s.course_code} (${enrolled.id})`)
    }
    if (seenInCart.includes(s.course_code)) {
      problems.push(`Cart has two sections of ${s.course_code}`)
    }
    seenInCart.push(s.course_code)
  }
  return {
    step: '3.2',
    label: 'Duplicate / completed courses',
    ok: problems.length === 0,
    message: problems.length === 0 ? 'No duplicate or completed courses' : problems.join('; '),
  }
}

// ---------- 3.2 Credit-hour limit ----------
export function checkCreditLimit(student, enrolledCredits, cartCredits) {
  const total = enrolledCredits + cartCredits
  const limit = student.credit_limit
  const ok = total <= limit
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

// "Sat, Mon 9:00 AM" — the shared days and the time the clash starts
function clashWhen(a, b) {
  const days = sortDays(a.days.filter((d) => b.days.includes(d)))
  const start = a.start_time > b.start_time ? a.start_time : b.start_time
  return `${formatDays(days)} ${formatTime(start)}`
}

export function checkTimetableConflicts(cartSections, enrolledSections) {
  const problems = []
  // cart vs. sections the student is already enrolled in
  for (const c of cartSections) {
    for (const e of enrolledSections) {
      if (sectionsOverlap(c, e)) {
        problems.push(`${c.id} clashes with your current section ${e.id} (${clashWhen(c, e)})`)
      }
    }
  }
  // cart vs. cart (each pair once; the later one is named first)
  for (let i = 0; i < cartSections.length; i++) {
    for (let j = i + 1; j < cartSections.length; j++) {
      const a = cartSections[i]
      const b = cartSections[j]
      if (sectionsOverlap(a, b)) {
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
export function checkCapacity(cartSections, seats) {
  const problems = []
  for (const s of cartSections) {
    const seat = seats[s.id] || { capacity: s.capacity, taken: 0 }
    if (seat.taken >= seat.capacity) {
      problems.push(`${s.id} is full (${seat.taken} / ${seat.capacity})`)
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

// course = { code, title, credit_hours, department, prerequisites }
// isNew: true when adding (the code must not exist yet)
export function validateCourse(course, existingCourses, isNew) {
  const errors = []
  if (!course.code.trim()) errors.push('Course code is required')
  if (!course.title.trim()) errors.push('Title is required')
  if (!course.department.trim()) errors.push('Department is required')
  if (!(Number(course.credit_hours) >= 1)) errors.push('Credit hours must be at least 1')
  if (isNew && existingCourses.some((c) => c.code === course.code.trim())) {
    errors.push(`Course ${course.code.trim()} already exists`)
  }
  if (course.prerequisites.includes(course.code.trim())) errors.push('A course cannot be its own prerequisite')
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
  if (section.days.length === 0) errors.push('Choose at least one day')
  if (!section.start_time || !section.end_time) errors.push('Start and end time are required')
  else if (!(section.start_time < section.end_time)) errors.push('Start time must be before end time')
  if (!(Number(section.capacity) >= 1)) errors.push('Capacity must be at least 1')
  else if (Number(section.capacity) < taken) {
    errors.push(`Capacity cannot be below the ${taken} seats already taken`)
  }
  if (isNew && otherSections.some((s) => s.id === section.id)) errors.push(`Section ${section.id} already exists`)

  // Same room, same day, overlapping time (inactive sections do not use the room)
  if (section.room.trim() && section.start_time && section.end_time && section.status !== 'inactive') {
    for (const other of otherSections) {
      if (other.id === section.id || other.status === 'inactive') continue
      if (other.room.trim().toLowerCase() === section.room.trim().toLowerCase() && sectionsOverlap(section, other)) {
        const days = sortDays(section.days.filter((d) => other.days.includes(d)))
        errors.push(`Room ${section.room.trim()} is already used by ${other.id} on ${formatDays(days)} at that time`)
      }
    }
  }
  return errors
}
