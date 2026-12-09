// "Saturday · 9:00 – 11:00 AM · B-205"
// Full day name on wide screens, short name ("Sat") on phones (switched in CSS).
import { formatDays, formatDaysLong, formatTimeRange } from '../lib/format.js'

export default function Schedule({ section, showRoom = true }) {
  return (
    <span className="schedule">
      <span className="day-long">{formatDaysLong(section.days)}</span>
      <span className="day-short">{formatDays(section.days)}</span>
      <span className="sep"> · </span>
      <span className="nowrap">{formatTimeRange(section.start_time, section.end_time)}</span>
      {showRoom && section.room && (
        <>
          <span className="sep"> · </span>
          <span className="nowrap">{section.room}</span>
        </>
      )}
    </span>
  )
}
