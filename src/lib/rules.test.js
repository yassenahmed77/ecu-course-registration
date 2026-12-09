// Tests for the timetable-clash rules (run with: npm test)
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkTimetableConflicts, sectionsOverlap, validateRegistration } from './rules.js'

// A section meeting on one day, e.g. sec('A-01', 'Sat', '09:00', '11:00')
const sec = (id, day, start, end, course_code = id.slice(0, -3)) => ({
  id,
  course_code,
  days: [day],
  start_time: `${start}:00`,
  end_time: `${end}:00`,
  room: 'R-1',
  instructor: 'Dr. Test',
  capacity: 30,
  status: 'published',
})

describe('sectionsOverlap', () => {
  it('same day, overlapping times -> clash', () => {
    expect(sectionsOverlap(sec('A-01', 'Sat', '09:00', '11:00'), sec('B-01', 'Sat', '10:00', '12:00'))).toBe(true)
  })

  it('same day, one ends 11:00 and the other starts 11:00 -> NOT a clash', () => {
    expect(sectionsOverlap(sec('A-01', 'Sat', '09:00', '11:00'), sec('B-01', 'Sat', '11:00', '13:00'))).toBe(false)
  })

  it('same day, 9:00–11:00 vs 11:15–13:15 -> NOT a clash', () => {
    expect(sectionsOverlap(sec('A-01', 'Sun', '09:00', '11:00'), sec('B-01', 'Sun', '11:15', '13:15'))).toBe(false)
  })

  it('different days, same time -> NOT a clash', () => {
    expect(sectionsOverlap(sec('A-01', 'Sat', '09:00', '11:00'), sec('B-01', 'Mon', '09:00', '11:00'))).toBe(false)
  })

  it('one section fully inside another -> clash (both orders)', () => {
    const outer = sec('A-01', 'Tue', '09:00', '13:00')
    const inner = sec('B-01', 'Tue', '10:00', '11:00')
    expect(sectionsOverlap(outer, inner)).toBe(true)
    expect(sectionsOverlap(inner, outer)).toBe(true)
  })

  it('identical times on the same day -> clash', () => {
    expect(sectionsOverlap(sec('A-01', 'Wed', '09:00', '11:00'), sec('B-01', 'Wed', '09:00', '11:00'))).toBe(true)
  })
})

describe('checkTimetableConflicts', () => {
  it('reports a clash between two SELECTED sections (not yet registered)', () => {
    const r = checkTimetableConflicts([sec('A-01', 'Sat', '09:00', '11:00'), sec('B-01', 'Sat', '10:00', '12:00')], [])
    expect(r.ok).toBe(false)
    expect(r.step).toBe('3.3')
  })

  it('reports a clash between a selected section and a registered one', () => {
    const r = checkTimetableConflicts([sec('A-01', 'Thu', '09:00', '11:00')], [sec('B-01', 'Thu', '10:30', '12:30')])
    expect(r.ok).toBe(false)
    expect(r.message).toContain('registered section B-01')
  })

  it('the message names both sections and the day / time', () => {
    const r = checkTimetableConflicts([sec('A-01', 'Sat', '09:00', '11:00'), sec('B-01', 'Sat', '09:00', '11:00')], [])
    expect(r.message).toBe('B-01 clashes with A-01 (Saturday 9:00 – 11:00 AM)')
  })

  it('no clashes -> ok with "No clashes"', () => {
    const r = checkTimetableConflicts([sec('A-01', 'Sat', '09:00', '11:00')], [sec('B-01', 'Sat', '11:15', '13:15')])
    expect(r).toMatchObject({ ok: true, message: 'No clashes' })
  })

  it('the same section on both lists is not a clash with itself', () => {
    const a = sec('A-01', 'Sat', '09:00', '11:00')
    expect(checkTimetableConflicts([a], [a]).ok).toBe(true)
  })

  it('reports every clashing pair', () => {
    const r = checkTimetableConflicts(
      [sec('A-01', 'Sat', '09:00', '11:00'), sec('B-01', 'Sat', '09:00', '11:00')],
      [sec('C-01', 'Sat', '10:00', '12:00')],
    )
    expect(r.message.split('; ')).toHaveLength(3)
  })
})

// ---------- The real demo seed (supabase/2_seed.sql) ----------
// Section rows are read from the SQL file so these tests follow the seed.
function seedSections() {
  const sql = readFileSync(new URL('../../supabase/2_seed.sql', import.meta.url), 'utf8')
  const row =
    /\('([A-Z]{3} \d{4}-\d{2})', '([A-Z]{3} \d{4})', '[^']+', '([^']+)',\s*'\{([^}]*)\}', '(\d\d:\d\d)', '(\d\d:\d\d)', '([^']+)',\s*(\d+), '(\w+)'\)/g
  const out = {}
  for (const m of sql.matchAll(row)) {
    out[m[1]] = {
      id: m[1],
      course_code: m[2],
      instructor: m[3],
      days: m[4].split(','),
      start_time: `${m[5]}:00`,
      end_time: `${m[6]}:00`,
      room: m[7],
      capacity: Number(m[8]),
      status: m[9],
    }
  }
  return out
}

describe('demo seed: one day per section', () => {
  const S = seedSections()

  it('every section meets exactly one day a week for 2 hours', () => {
    const all = Object.values(S)
    expect(all.length).toBeGreaterThan(15)
    for (const s of all) {
      expect(s.days).toHaveLength(1)
      const [sh, sm] = s.start_time.split(':').map(Number)
      const [eh, em] = s.end_time.split(':').map(Number)
      expect(eh * 60 + em - (sh * 60 + sm)).toBe(120)
    }
  })

  // Youssef is registered in CSC 2201-01 and MTH 1201-02 (3_demo_users.sql)
  const youssef = {
    completed_courses: ['CSC 1100', 'CSC 1200', 'MTH 1101', 'ENG 1101', 'PHY 1101'],
    credit_limit: 18,
  }
  const registered = () => [S['CSC 2201-01'], S['MTH 1201-02']]

  it('Youssef selecting CSC 2301-02 + INF 2101-01 (both Saturday 9:00) -> conflict', () => {
    const r = checkTimetableConflicts([S['CSC 2301-02'], S['INF 2101-01']], registered())
    expect(r.ok).toBe(false)
    expect(r.message).toBe('INF 2101-01 clashes with CSC 2301-02 (Saturday 9:00 – 11:00 AM)')
  })

  it('swapping to INF 2101-02 (Thursday 11:15) -> no conflict with MTH 1201-02 (Thursday 9:00–11:00)', () => {
    expect(S['INF 2101-02'].days).toEqual(['Thu'])
    expect(S['MTH 1201-02'].days).toEqual(['Thu'])
    const r = checkTimetableConflicts([S['CSC 2301-02'], S['INF 2101-02']], registered())
    expect(r).toMatchObject({ ok: true, message: 'No clashes' })
  })

  it('the swapped selection passes every registration check', () => {
    const course = (code, prerequisites = []) => ({ code, credit_hours: 3, prerequisites })
    const { ok, checks } = validateRegistration({
      student: youssef,
      period: { registration_open: '2027-01-01', registration_close: '2027-01-15', drop_deadline: '2027-02-05' },
      today: '2027-01-05',
      cartSections: [S['CSC 2301-02'], S['INF 2101-02']],
      enrolledSections: registered(),
      coursesByCode: {
        'CSC 2201': course('CSC 2201', ['CSC 1200']),
        'CSC 2301': course('CSC 2301', ['CSC 1200']),
        'INF 2101': course('INF 2101'),
        'MTH 1201': course('MTH 1201'),
      },
      seats: { 'CSC 2301-02': { capacity: 30, taken: 9 }, 'INF 2101-02': { capacity: 40, taken: 22 } },
    })
    expect(checks.filter((c) => !c.ok)).toEqual([])
    expect(ok).toBe(true)
  })
})
