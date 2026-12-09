// Project & Team page (public, no login needed) — project facts and traceability to the analysis
import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { FACTS, PROJECT, TEAM, TRACEABILITY } from '../data/team.js'

export default function Team() {
  return (
    <div>
      <div className="page-header">
        <h1>{PROJECT.title}</h1>
        <p>{PROJECT.subtitle}</p>
      </div>

      <section className="card">
        <h2>Project Team</h2>
        <div className="table-wrap">
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Name</th>
                <th>Student ID</th>
                <th>Role</th>
                <th>Responsibilities</th>
                <th>Demo login</th>
              </tr>
            </thead>
            <tbody>
              {TEAM.map((m) => (
                <tr key={m.id}>
                  <td data-label="Name" className="nowrap">
                    <strong>{m.name}</strong>
                  </td>
                  <td data-label="Student ID">{m.id}</td>
                  <td data-label="Role">{m.role}</td>
                  <td data-label="Responsibilities">{m.responsibilities}</td>
                  <td data-label="Demo login" className="break">
                    {m.email}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small table-note">
          Teaching Assistant: {PROJECT.teachingAssistant} · Demo password: 123456 · Raghad Amer signs in as Student Affairs
          staff, the others as students.
        </p>
      </section>

      <section className="card">
        <h2>Project at a glance</h2>
        <dl className="info-list info-list-wide">
          {FACTS.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card">
        <h2>How the prototype maps to the analysis</h2>
        <div className="table-wrap">
          <table className="table table-stack">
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
                  <td data-label="Page">
                    {row.pages.map(([label, to], i) => (
                      <Fragment key={to}>
                        {i > 0 && ', '}
                        <Link to={to}>{label}</Link>
                      </Fragment>
                    ))}
                  </td>
                  <td data-label="Use case">{row.useCase}</td>
                  <td data-label="DFD process">{row.dfd}</td>
                  <td data-label="Data stores">{row.stores}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
