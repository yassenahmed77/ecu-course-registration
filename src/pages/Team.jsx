// Project & Team page (public, no login needed) — project facts and traceability to the analysis
import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { FACTS, PROJECT, TEAM, TRACEABILITY } from '../data/team.js'

export default function Team() {
  return (
    <div>
      <h1>{PROJECT.title}</h1>
      <p className="page-desc">{PROJECT.subtitle}</p>

      <h2>Project Team</h2>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Student ID</th>
              <th>Role</th>
              <th>Responsibilities</th>
            </tr>
          </thead>
          <tbody>
            {TEAM.map((m) => (
              <tr key={m.id}>
                <td className="nowrap">{m.name}</td>
                <td>{m.id}</td>
                <td>{m.role}</td>
                <td>{m.responsibilities}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Teaching Assistant: {PROJECT.teachingAssistant}</p>

      <h2>Project at a glance</h2>
      <div className="table-wrap">
        <table className="table">
          <tbody>
            {FACTS.map(([label, value]) => (
              <tr key={label}>
                <th scope="row" style={{ width: 200 }}>
                  {label}
                </th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>How the prototype maps to the analysis</h2>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Page</th>
              <th>Use case</th>
              <th>DFD process</th>
              <th>Data stores</th>
            </tr>
          </thead>
          <tbody>
            {TRACEABILITY.map((row) => (
              <tr key={row.useCase + row.pages[0][0]}>
                <td>
                  {row.pages.map(([label, to], i) => (
                    <Fragment key={to}>
                      {i > 0 && ', '}
                      <Link to={to}>{label}</Link>
                    </Fragment>
                  ))}
                </td>
                <td>{row.useCase}</td>
                <td>{row.dfd}</td>
                <td>{row.stores}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
