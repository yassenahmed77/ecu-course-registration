// Small helpers for showing times, days and dates. No React, no Supabase.

// Days of the week used everywhere in the system, in this order.
export const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu']

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// "09:00" or "09:00:00" -> "09:00:00" (the database stores times with seconds)
export function normalizeTime(t) {
  if (!t) return ''
  return t.length === 5 ? t + ':00' : t
}

// "09:00:00" -> "9:00 AM", "14:15:00" -> "2:15 PM"
export function formatTime(t) {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
}

// "Sat" -> "Saturday"
export const DAY_NAMES = {
  Sat: 'Saturday',
  Sun: 'Sunday',
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
}

// "09:00:00", "11:00:00" -> "9:00 – 11:00 AM"   (same half of the day: suffix once)
// "11:15:00", "13:15:00" -> "11:15 AM – 1:15 PM"
export function formatTimeRange(start, end) {
  const a = formatTime(start)
  const b = formatTime(end)
  if (!a || !b) return a || b
  if (a.slice(-2) === b.slice(-2)) return `${a.slice(0, -3)} – ${b}`
  return `${a} – ${b}`
}

// ['Sat'] -> "Saturday"; ['Sat', 'Mon'] -> "Saturday, Monday" (old two-day sections)
export function formatDaysLong(days) {
  return sortDays(days)
    .map((d) => DAY_NAMES[d] || d)
    .join(', ')
}

// ['Mon', 'Sat'] -> "Sat, Mon" (always in the Sat → Thu order)
export function formatDays(days) {
  return sortDays(days).join(', ')
}

export function sortDays(days) {
  return [...(days || [])].sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b))
}

// "2027-01-15" -> "15 Jan 2027"
export function formatDate(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

// A full timestamp -> "5 Jan 2027, 10:32" in the user's local time
export function formatDateTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hh}:${mm}`
}

// The real date today as "YYYY-MM-DD" (local time, not UTC)
export function realToday() {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

// "Today" in the app = the demo date set by staff, otherwise the real date.
// Every page uses this one helper so staff can move time during the presentation.
export function getToday(settings) {
  return (settings && settings.demo_today) || realToday()
}

// Whole days from date a to date b (both "YYYY-MM-DD"); negative if b is before a
export function daysBetween(a, b) {
  const toUtc = (iso) => {
    const [y, m, d] = iso.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(b) - toUtc(a)) / 86400000)
}

// Search text: lower case, no spaces, no dashes.
// "CSC 2201", "csc2201" and "csc-2201" all become "csc2201".
export function normalizeSearch(text) {
  return String(text || '').toLowerCase().replace(/[\s-]+/g, '')
}

// true if the course code OR title contains the search text
export function courseMatches(course, search) {
  const q = normalizeSearch(search)
  if (!q) return true
  return normalizeSearch(course.code).includes(q) || normalizeSearch(course.title).includes(q)
}

// 2 -> "Level 2 (Second year)"
const YEARS = ['First', 'Second', 'Third', 'Fourth', 'Fifth']
export function formatLevel(level) {
  if (!level) return ''
  const year = YEARS[level - 1]
  return year ? `Level ${level} (${year} year)` : `Level ${level}`
}

// "Youssef Hassan" -> "YH"
export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

// "CSC 2201-01" -> "01"
export function sectionNumber(id) {
  return String(id).split('-').pop()
}
