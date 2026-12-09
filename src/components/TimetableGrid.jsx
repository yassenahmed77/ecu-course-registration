// Weekly timetable (calendar grid) — the same grid on every screen size.
// Columns Sat → Thu, one row per distinct start time found in the data
// (with the current seed: 9:00, 11:15 and 13:30).
// Each course gets one soft colour from a fixed 8-colour palette.
//
// Tapping / clicking a class shows its details in the panel under the grid;
// on a computer, hovering with the mouse shows them too.
//
// items: [{ section, kind: 'enrolled' | 'cart', clash: boolean, title?: string }]
//   section.courses.title (or item.title) is the course title shown in the details.
import { useState } from 'react'
import { DAYS, DAY_NAMES, formatDaysLong, formatTime, formatTimeRange, sectionNumber } from '../lib/format.js'

const PALETTE_SIZE = 8

// Same course -> same colour (colours are assigned in course-code order)
function colourIndexes(items) {
  const codes = [...new Set(items.map((i) => i.section.course_code))].sort()
  return Object.fromEntries(codes.map((code, i) => [code, i % PALETTE_SIZE]))
}

const keyOf = (item) => `${item.section.id}:${item.kind}`
const titleOf = (item) => item.title || item.section.courses?.title || ''

// "13:30:00" -> "13:30" (compact row label on phones)
const time24 = (t) => String(t || '').slice(0, 5).replace(/^0/, '')

function Block({ item, colour, active, onSelect, onHover }) {
  const s = item.section
  const classes = [
    'tt-block',
    `tt-c${colour}`,
    item.kind === 'cart' ? 'tt-cart' : '',
    item.clash ? 'tt-clash' : '',
    active ? 'tt-active' : '',
  ]
  const state = [item.kind === 'cart' ? 'selected, not registered yet' : 'registered', item.clash ? 'clash' : '']
    .filter(Boolean)
    .join(', ')
  return (
    <button
      type="button"
      className={classes.join(' ')}
      aria-pressed={active}
      aria-label={`${s.id}, ${formatDaysLong(s.days)} ${formatTimeRange(s.start_time, s.end_time)}, room ${s.room}, ${state}. Show details`}
      onClick={() => onSelect(keyOf(item))}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(keyOf(item))}
      onPointerLeave={(e) => e.pointerType === 'mouse' && onHover(null)}
    >
      <span className="tt-code">
        {s.course_code}
        <span className="tt-sec"> · {sectionNumber(s.id)}</span>
      </span>
      <span className="tt-meta tt-wide-only">{formatTimeRange(s.start_time, s.end_time)}</span>
      <span className="tt-room">{s.room}</span>
      {(item.kind === 'cart' || item.clash) && (
        <span className="tt-tags tt-wide-only">
          {item.kind === 'cart' && <span className="tt-tag">Selected</span>}
          {item.clash && <span className="tt-tag tt-tag-clash">Clash</span>}
        </span>
      )}
    </button>
  )
}

function Details({ item, pinned, onClose }) {
  if (!item) {
    return <p className="tt-details-hint">Tap a class (or point at it with the mouse) to see its details.</p>
  }
  const s = item.section
  const title = titleOf(item)
  return (
    <div className="tt-details-body">
      <div className="tt-details-head">
        <div>
          <strong>{s.course_code}</strong>
          {title && <span className="muted-title"> — {title}</span>}
        </div>
        {pinned && (
          <button type="button" className="btn btn-small btn-secondary" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      <dl className="tt-details-list">
        <div>
          <dt>Section</dt>
          <dd>{s.id}</dd>
        </div>
        <div>
          <dt>Instructor</dt>
          <dd>{s.instructor}</dd>
        </div>
        <div>
          <dt>Day</dt>
          <dd>{formatDaysLong(s.days)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatTimeRange(s.start_time, s.end_time)}</dd>
        </div>
        <div>
          <dt>Room</dt>
          <dd>{s.room}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            {item.kind === 'cart' ? 'Selected (not registered yet)' : 'Registered'}
            {item.clash && <span className="error-text"> · Time clash</span>}
          </dd>
        </div>
      </dl>
    </div>
  )
}

export default function TimetableGrid({ items, emptyText = 'No sections to show.' }) {
  const [pinnedKey, setPinnedKey] = useState(null) // tapped / clicked
  const [hoverKey, setHoverKey] = useState(null) // mouse over (computers only)

  if (items.length === 0) return <p className="empty">{emptyText}</p>

  const colours = colourIndexes(items)
  // distinct start times, sorted ('09:00:00' < '11:15:00' as strings)
  const startTimes = [...new Set(items.map((i) => i.section.start_time))].sort()
  const at = (day, time) => items.filter((i) => i.section.days.includes(day) && i.section.start_time === time)

  const shownKey = hoverKey || pinnedKey
  const shown = items.find((i) => keyOf(i) === shownKey)
  const pinned = Boolean(pinnedKey) && items.some((i) => keyOf(i) === pinnedKey) && !hoverKey
  const select = (key) => setPinnedKey(key === pinnedKey ? null : key)

  return (
    <div className="timetable">
      {/* scrolls sideways inside its own box only if it ever gets too narrow; the page never does */}
      <div className="tt-grid">
        <table>
          <thead>
            <tr>
              <th className="tt-time-head">
                <span className="sr-only">Time</span>
              </th>
              {DAYS.map((d) => (
                <th key={d} scope="col">
                  <span className="day-long">{DAY_NAMES[d]}</span>
                  <span className="day-short">{d}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {startTimes.map((time) => (
              <tr key={time}>
                <th scope="row" className="tt-time">
                  <span className="day-long">{formatTime(time)}</span>
                  <span className="day-short">{time24(time)}</span>
                </th>
                {DAYS.map((day) => (
                  <td key={day}>
                    {at(day, time).map((item) => (
                      <Block
                        key={keyOf(item)}
                        item={item}
                        colour={colours[item.section.course_code]}
                        active={keyOf(item) === shownKey}
                        onSelect={select}
                        onHover={setHoverKey}
                      />
                    ))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="tt-details no-print" aria-live="polite">
        <Details item={shown} pinned={pinned} onClose={() => setPinnedKey(null)} />
      </div>
    </div>
  )
}
