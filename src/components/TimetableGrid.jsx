// Weekly timetable. Columns Sat → Thu, one row per distinct start time.
// On screens under 700px the CSS hides the grid and shows a list grouped by day.
//
// items: [{ section, title, kind: 'enrolled' | 'cart', clash: boolean }]
import { DAYS, formatTime, formatTimeRange } from '../lib/format.js'

// "CSC 2201-01" -> section number "01"
function sectionNumber(id) {
  return id.split('-').pop()
}

function Block({ item }) {
  const s = item.section
  const classes = ['tt-block', item.kind === 'cart' ? 'tt-cart' : 'tt-enrolled', item.clash ? 'tt-clash' : '']
  return (
    <div className={classes.join(' ')}>
      <strong>{s.course_code}</strong> <span>Sec. {sectionNumber(s.id)}</span>
      <br />
      {s.room} · {formatTimeRange(s.start_time, s.end_time)}
      {item.kind === 'cart' && <div className="tt-tag">In cart</div>}
      {item.clash && <div className="tt-tag error-text">Clash</div>}
    </div>
  )
}

export default function TimetableGrid({ items, emptyText = 'No sections to show.' }) {
  if (items.length === 0) return <p className="muted">{emptyText}</p>

  // distinct start times, sorted ('09:00:00' < '10:45:00' as strings)
  const startTimes = [...new Set(items.map((i) => i.section.start_time))].sort()
  const at = (day, time) => items.filter((i) => i.section.days.includes(day) && i.section.start_time === time)
  const onDay = (day) =>
    items
      .filter((i) => i.section.days.includes(day))
      .sort((a, b) => (a.section.start_time < b.section.start_time ? -1 : 1))

  return (
    <div>
      {/* Grid (wide screens and print) */}
      <div className="table-wrap tt-grid">
        <table className="table timetable">
          <thead>
            <tr>
              <th style={{ width: 80 }}>Time</th>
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
                      <Block key={item.section.id + item.kind} item={item} />
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* List grouped by day (screens under 700px) */}
      <div className="tt-list">
        {DAYS.filter((d) => onDay(d).length > 0).map((day) => (
          <div key={day} className="tt-day">
            <h3>{day}</h3>
            {onDay(day).map((item) => (
              <Block key={item.section.id + item.kind} item={item} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
