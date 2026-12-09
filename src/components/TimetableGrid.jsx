// Weekly timetable. Columns Sat → Thu, one row per distinct start time.
// On screens under 768px the CSS hides the grid and shows a list grouped by day.
// Each course gets one soft colour from a fixed 8-colour palette.
//
// items: [{ section, kind: 'enrolled' | 'cart', clash: boolean }]
import { DAYS, formatTime, formatTimeRange, sectionNumber } from '../lib/format.js'

const PALETTE_SIZE = 8

// Same course -> same colour (colours are assigned in course-code order)
function colourIndexes(items) {
  const codes = [...new Set(items.map((i) => i.section.course_code))].sort()
  return Object.fromEntries(codes.map((code, i) => [code, i % PALETTE_SIZE]))
}

function Block({ item, colour }) {
  const s = item.section
  const classes = ['tt-block', `tt-c${colour}`, item.kind === 'cart' ? 'tt-cart' : '', item.clash ? 'tt-clash' : '']
  return (
    <div className={classes.join(' ')}>
      <div className="tt-code">
        {s.course_code} <span className="tt-sec">· {sectionNumber(s.id)}</span>
      </div>
      <div className="tt-meta">
        {formatTimeRange(s.start_time, s.end_time)}
        <br />
        Room {s.room}
      </div>
      {(item.kind === 'cart' || item.clash) && (
        <div className="tt-tags">
          {item.kind === 'cart' && <span className="tt-tag">In cart</span>}
          {item.clash && <span className="tt-tag tt-tag-clash">Clash</span>}
        </div>
      )}
    </div>
  )
}

export default function TimetableGrid({ items, emptyText = 'No sections to show.' }) {
  if (items.length === 0) return <p className="empty">{emptyText}</p>

  const colours = colourIndexes(items)
  // distinct start times, sorted ('09:00:00' < '10:45:00' as strings)
  const startTimes = [...new Set(items.map((i) => i.section.start_time))].sort()
  const at = (day, time) => items.filter((i) => i.section.days.includes(day) && i.section.start_time === time)
  const onDay = (day) =>
    items
      .filter((i) => i.section.days.includes(day))
      .sort((a, b) => (a.section.start_time < b.section.start_time ? -1 : 1))

  return (
    <div className="timetable">
      {/* Grid (wide screens and print) */}
      <div className="tt-grid">
        <table>
          <thead>
            <tr>
              <th className="tt-time-head">Time</th>
              {DAYS.map((d) => (
                <th key={d}>{d}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {startTimes.map((time) => (
              <tr key={time}>
                <td className="tt-time">{formatTime(time)}</td>
                {DAYS.map((day) => (
                  <td key={day}>
                    {at(day, time).map((item) => (
                      <Block key={item.section.id + item.kind} item={item} colour={colours[item.section.course_code]} />
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* List grouped by day (screens under 768px) */}
      <div className="tt-list">
        {DAYS.filter((d) => onDay(d).length > 0).map((day) => (
          <div key={day} className="tt-day">
            <div className="tt-day-name">{day}</div>
            {onDay(day).map((item) => (
              <Block key={item.section.id + item.kind} item={item} colour={colours[item.section.course_code]} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
