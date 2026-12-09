// Shows the result of every registration check (DFD 3.1–3.3) plus the final
// save step (DFD 3.4). Used on the Register page.
//   checks:      array of { step, label, ok, message } from rules.js
//   saved:       true if the enrollment was saved
//   saveMessage: extra text for the save row when nothing was saved
export default function ValidationChecklist({ checks, saved, saveMessage }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th style={{ width: 60 }}>Step</th>
            <th>Check</th>
            <th style={{ width: 80 }}>Result</th>
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((c, i) => (
            <tr key={i}>
              <td>{c.step}</td>
              <td>{c.label}</td>
              <td className={c.ok ? 'ok-text' : 'error-text'}>{c.ok ? 'Passed' : 'Failed'}</td>
              <td>{c.message}</td>
            </tr>
          ))}
          <tr>
            <td>3.4</td>
            <td>Save enrollment</td>
            <td className={saved ? 'ok-text' : 'error-text'}>{saved ? 'Saved' : 'Not saved'}</td>
            <td>{saved ? 'All selected sections were registered.' : saveMessage}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
