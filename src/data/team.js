// Static project information shown on the Project & Team page (/team).
// Edit this file to change names, roles or project facts.

export const PROJECT = {
  title: 'University Course Registration System',
  subtitle:
    'System Analysis and Design [INF 2101] · Faculty of Computers and Information Systems · Egyptian Chinese University · Academic Year 2026/2027',
  teachingAssistant: 'Retaj Abdelrhman Qasem',
}

// email = the member's demo login (password 123456). Raghad is the staff account.
export const TEAM = [
  { name: 'Raghad Amer', email: 'raghad@ecu.edu.eg', id: '692501047', role: 'Project Manager', responsibilities: 'Schedule, budget, milestones and risk monitoring' },
  { name: 'Safaa Mohamed', email: 'safaa@ecu.edu.eg', id: '692500563', role: 'Functional Lead', responsibilities: 'Confirming academic rules and stakeholder needs' },
  { name: 'Mohamed Said', email: 'mohamed@ecu.edu.eg', id: '692500724', role: 'Systems Analyst', responsibilities: 'Requirements, use cases and DFDs' },
  { name: 'Youssef Hassan', email: 'youssef@ecu.edu.eg', id: '692501281', role: 'Technical Lead', responsibilities: 'Architecture, database, security and integration' },
  { name: 'Omar Mohamed', email: 'omar@ecu.edu.eg', id: '692501283', role: 'Developer / Tester', responsibilities: 'Prototype, validation tests and documentation' },
  { name: 'Zakaria Ahmed', email: 'zakaria@ecu.edu.eg', id: '692500821', role: 'Programmer / Tester', responsibilities: 'Registration rules, concurrency and acceptance tests' },
]

// "Project at a glance" — [label, value]
export const FACTS = [
  ['Methodology', 'Waterfall, 100 calendar days (13 Oct 2026 – 20 Jan 2027)'],
  ['Development cost', '$24,000 · Operating cost: $4,000 / year'],
  ['Tangible benefits', '$18,000 / year'],
  ['ROI (3 years)', '50% · Break-even: 1.71 years'],
  ['Feasibility decision', 'Proceed (conditional on integration testing and management approval)'],
  ['Users', 'Students, Student Affairs Staff'],
  ['Data stores', 'D1 Accounts & Academic Records, D2 Course Offerings & Rules, D3 Enrollment Records'],
]

// Traceability: page -> use case -> DFD process -> data stores (same as README)
export const TRACEABILITY = [
  { pages: [['Login', '/login']], useCase: 'UC-01 Authenticate User', dfd: '1.0 (1.1–1.3)', stores: 'D1' },
  { pages: [['Browse Courses', '/student/browse']], useCase: 'UC-02 View Course Offerings', dfd: '4.0 read', stores: 'D2' },
  { pages: [['Register', '/student/register']], useCase: 'UC-03 Register Courses', dfd: '3.0 (3.1–3.4)', stores: 'D1, D2, D3' },
  { pages: [['My Courses', '/student/my-courses']], useCase: 'UC-04 Drop Courses', dfd: '3.0', stores: 'D2, D3' },
  { pages: [['Timetable', '/student/timetable']], useCase: 'UC-05 View Timetable', dfd: '4.1–4.2', stores: 'D2, D3' },
  {
    pages: [
      ['Courses & Sections', '/staff/courses'],
      ['Registration Period', '/staff/periods'],
    ],
    useCase: 'UC-06 Manage Course Data',
    dfd: '2.0 (2.1–2.3)',
    stores: 'D2',
  },
  { pages: [['Reports', '/staff/reports']], useCase: 'UC-07 View Enrollment Reports', dfd: '4.2', stores: 'D2, D3' },
]
