// ALL database calls live here: one small async function per action.
// Each function throws an Error if Supabase returns an error, so pages can
// show the message in a Notice.
import { supabase } from './supabase.js'

// Turn a database / network error into a sentence a student can understand
export function friendlyError(message = '') {
  const full = message.match(/Section (.+) is full/)
  if (full) return `Section ${full[1]} became complete (no seats left) while you were registering. Nothing was registered.`
  if (message.includes('one_active_enrollment_per_section')) return 'You are already enrolled in one of these sections.'
  if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
    return 'Cannot reach the server. Check your internet connection and try again.'
  }
  if (message.toLowerCase().includes('jwt')) return 'Your session has expired. Please sign in again.'
  if (message.includes('row-level security')) return 'You are not allowed to make this change.'
  return message || 'Something went wrong. Please try again.'
}

// Throw the Supabase error (if any), otherwise return the data
function check({ data, error }) {
  if (error) throw new Error(friendlyError(error.message))
  return data
}

// The logged-in user from the locally stored session (no network call)
async function currentUser() {
  const { data } = await supabase.auth.getSession()
  return data.session ? data.session.user : null
}

// ---------- UC-01 Authenticate user (DFD 1.0) ----------
export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error('Incorrect email or password')
  return data.user
}

export async function signOut() {
  check(await supabase.auth.signOut())
}

// D1: the profile row of the logged-in user
export async function getMyProfile() {
  const user = await currentUser()
  if (!user) return null
  return check(await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle())
}

// ---------- D2: settings, periods, courses, sections ----------
export async function getSettings() {
  return check(await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle())
}

export async function getPeriod(semester) {
  return check(await supabase.from('registration_periods').select('*').eq('semester', semester).maybeSingle())
}

export async function getCourses() {
  return check(await supabase.from('courses').select('*').order('code'))
}

export async function getSections(semester, { publishedOnly = false } = {}) {
  let query = supabase.from('sections').select('*').eq('semester', semester).order('id')
  if (publishedOnly) query = query.eq('status', 'published')
  return check(await query)
}

// Seat counts for every section, as { 'CSC 1100-01': { capacity, taken } }.
// Comes from the section_seats view: numbers only, no student names.
export async function getSeats() {
  const rows = check(await supabase.from('section_seats').select('*'))
  const seats = {}
  for (const r of rows) seats[r.section_id] = { capacity: r.capacity, taken: r.taken }
  return seats
}

// ---------- D3: enrollments of the logged-in student ----------
// Each row includes its section and that section's course.
export async function getMyEnrollments() {
  const user = await currentUser()
  if (!user) return []
  return check(
    await supabase
      .from('enrollments')
      .select('*, sections(*, courses(*))')
      .eq('student_id', user.id)
      .order('created_at')
  )
}

// UC-03 / DFD 3.4: save ALL selected sections in ONE insert.
// The database runs it as one statement, so either every row is saved or none
// is (for example the check_capacity trigger rejects the whole insert if one
// section became full). No partial enrollment.
export async function enroll(studentId, sectionIds) {
  const rows = sectionIds.map((sectionId) => ({ student_id: studentId, section_id: sectionId, status: 'enrolled' }))
  return check(await supabase.from('enrollments').insert(rows).select())
}

// UC-04: dropping keeps the row (for history) and marks it as dropped
export async function dropEnrollment(enrollmentId) {
  return check(
    await supabase
      .from('enrollments')
      .update({ status: 'dropped', dropped_at: new Date().toISOString() })
      .eq('id', enrollmentId)
      .select()
  )
}

// ---------- UC-06 Manage course data (staff, DFD 2.0) ----------
export async function saveCourse(course) {
  return check(await supabase.from('courses').upsert(course).select())
}

export async function saveSection(section) {
  return check(await supabase.from('sections').upsert(section).select())
}

export async function setSectionStatus(id, status) {
  return check(await supabase.from('sections').update({ status }).eq('id', id).select())
}

export async function savePeriod(period) {
  return check(await supabase.from('registration_periods').upsert(period).select())
}

// date = 'YYYY-MM-DD', or null to go back to the real date
export async function setDemoToday(date) {
  return check(await supabase.from('app_settings').update({ demo_today: date }).eq('id', 1).select())
}

// ---------- UC-07 Reports (staff) ----------
// Only ids and statuses: the reports never show student names.
export async function getAllEnrollments() {
  return check(await supabase.from('enrollments').select('id, student_id, section_id, status, created_at'))
}

// ---------- Audit log ----------
export async function getAuditLog() {
  return check(await supabase.from('audit_log').select('*').order('at', { ascending: false }).limit(500))
}

export async function logAudit(action, details = '') {
  const user = await currentUser()
  if (!user) return
  check(
    await supabase.from('audit_log').insert({
      actor_id: user.id,
      actor_email: user.email,
      action,
      details,
    })
  )
}
