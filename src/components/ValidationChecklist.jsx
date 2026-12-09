// Shows the result of every registration check (DFD 3.1–3.3) plus the final
// save step (DFD 3.4). Used on the Register page.
//   checks:      array of { step, label, ok, message } from rules.js
//   saved:       true if the enrollment was saved
//   saveMessage: extra text for the save row when nothing was saved
export default function ValidationChecklist({ checks, saved, saveMessage }) {
  const rows = [
    ...checks,
    {
      step: '3.4',
      label: 'Save enrollment',
      ok: saved,
      message: saved ? 'All selected sections were registered.' : saveMessage,
      saveRow: true,
    },
  ]
  return (
    <div className="table-wrap">
      <table className="table table-stack checklist">
        <thead>
          <tr>
            <th style={{ width: 56 }}>Step</th>
            <th>Check</th>
            <th style={{ width: 100 }}>Result</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c, i) => (
            <tr key={i}>
              <td data-label="Step">{c.step}</td>
              <td data-label="Check">
                <strong>{c.label}</strong>
              </td>
              <td data-label="Result">
                {c.ok ? (
                  <span className="badge badge-green">{c.saveRow ? 'Saved' : 'Passed'}</span>
                ) : (
                  <span className="badge badge-red">{c.saveRow ? 'Not saved' : 'Failed'}</span>
                )}
              </td>
              <td data-label="Details">{c.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
