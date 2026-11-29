/**
 * Single source of truth for every piece of content on the site.
 * Edit this file only -- components read from here.
 */

export interface SkillGroup {
  /** Field name as it should appear inside the Go struct. */
  field: string
  /** Go type rendered to the right of the field name. */
  type: string
  values: string[]
}

export interface Job {
  company: string
  role: string
  period: string
  location: string
  stack: string[]
  highlights: string[]
}

export interface Project {
  name: string
  tagline: string
  description: string
  stack: string[]
  url?: string
  repo?: string
  metric?: string
}

export interface SocialLink {
  label: string
  value: string
  href: string
  /** Shown in the terminal `contact` output. */
  key: string
}

export const profile = {
  name: 'Rajdeep Sarkar',
  role: 'Golang Engineer',
  yearsExperience: 4,
  headline:
    'Software engineer building multi-module ERP systems in Go, with PostgreSQL and REST APIs at the centre of the work.',
  location: 'Bashundhara R/A, Dhaka, Bangladesh',
  availability: 'Open to backend and Golang roles',
  summary: [
    'Software engineer with four years of production Go at Satcom IT Ltd, building the backend of a',
    'multi-module ERP: role-based access control, payroll, retail sales and procurement.',
    'Day to day that means RESTful API design with Gin and GORM, PostgreSQL schema and query work,',
    'secure authentication with JWT and argon2id, and end-to-end API testing in Postman.',
    'I am hard working, a quick learner, and comfortable under pressure.',
  ].join(' '),
  pitch: [
    'Most of my work sits between an HTTP contract and a query plan.',
    'Indexing, joins, normalisation and transactions: the parts that decide whether a module scales.',
  ],
} as const

export const skills: SkillGroup[] = [
  {
    field: 'Languages',
    type: '[]string',
    values: ['Golang', 'SQL', 'C#'],
  },
  {
    field: 'Frameworks',
    type: '[]string',
    values: ['Gin', 'GORM', '.NET Core', 'EF Core'],
  },
  {
    field: 'Databases',
    type: '[]string',
    values: ['PostgreSQL', 'MySQL'],
  },
  {
    field: 'APIs',
    type: '[]string',
    values: ['REST', 'JWT auth', 'SMTP / gomail', 'Postman'],
  },
  {
    field: 'VersionControl',
    type: '[]string',
    values: ['Git', 'GitHub', 'GitLab'],
  },
  {
    field: 'Tools',
    type: '[]string',
    values: ['Visual Studio Code', 'Google Colab', 'Trello', 'Postman'],
  },
  {
    field: 'Other',
    type: '[]string',
    values: ['FileZilla', 'PuTTY', 'LaTeX', 'Overleaf'],
  },
]

export const experience: Job[] = [
  {
    company: 'Satcom IT Ltd',
    role: 'Software Engineer',
    period: 'September 2021 — Present',
    location: 'Bashundhara, Dhaka',
    stack: ['Golang', 'Gin', 'GORM', 'PostgreSQL', '.NET', 'Postman'],
    highlights: [
      'Software development and testing with Golang and .NET across a multi-module ERP product.',
      'Built role-based access management: super admins, invitation-based employee onboarding, per-module permissions, JWT authentication and argon2id password hashing.',
      'Delivered the payroll suite end to end, covering salary structures, CPF loans, advances, arrears and increments, festival bonuses, salary sheets and audit reports.',
      'Built the retail module for purchase and sale of electronics tracked by serial and IMEI, with cash, card, BEFTN, credit and mobile-banking payments.',
      'Optimised ERP queries through indexing, joins, table normalisation and transaction management.',
      'Tested the procurement and payroll APIs in Postman, covering purchases, reports, salary processing and employee management.',
    ],
  },
]

export const projects: Project[] = [
  {
    name: 'Role Based Access Management',
    tagline: 'Permissions across a multi-module ERP',
    description:
      'Super admins hold full access while employees are restricted by role. Admins onboard employees, who unlock specific modules once they accept an invitation. JWT secures authentication and argon2id hashes credentials, with admin-level modules closed to regular staff.',
    stack: ['Golang', 'Gin', 'GORM', 'argon2id', 'JWT'],
    metric: 'ERP core',
  },
  {
    name: 'Email Alert Manager',
    tagline: 'Transactional email over SMTP, in Go',
    description:
      'A user-specific email system covering initial password setup, OTP delivery and password recovery for registered members, keeping authentication and account management flows secure.',
    stack: ['Golang', 'Gin', 'GORM', 'SMTP', 'gomail'],
    metric: 'auth flows',
  },
  {
    name: 'Payroll Management Suite',
    tagline: 'Salary processing from structure to audit',
    description:
      'Handles employee details, salary structures and active or inactive salary states. Covers CPF loans, salary advances, loan pay schedules and installment pauses, plus arrears, increments, salary preparation and bank forwarding. Also manages festival bonuses, early loan settlements, salary sheets, PF vouchers and reports for auditing.',
    stack: ['Golang', 'Gin', 'GORM', 'PostgreSQL'],
    metric: 'payroll',
  },
  {
    name: 'Retail Management System',
    tagline: 'Electronics sales tracked by serial and IMEI',
    description:
      'Manages purchase and sale of electronic products, handling items identified by serial number or IMEI depending on product type. Supports cash, card, BEFTN, credit and mobile banking, with credit purchases payable later and discounts applied at sale.',
    stack: ['Golang', 'Gin', 'GORM', 'PostgreSQL'],
    metric: 'retail / POS',
  },
  {
    name: 'ERP Query Optimisation',
    tagline: 'Making the slow paths fast',
    description:
      'Query optimisation across the ERP using GORM, focused on indexing, joins, table normalisation and transaction management, improving performance and keeping data handling efficient.',
    stack: ['Golang', 'GORM', 'PostgreSQL'],
    metric: 'performance',
  },
  {
    name: 'API Testing with Postman',
    tagline: 'Full coverage of procurement and payroll',
    description:
      'End-to-end API testing for the procurement and payroll modules, covering product purchases, reports, salary processing and employee management.',
    stack: ['Postman', 'REST'],
    metric: 'QA',
  },
]

export const education = [
  {
    school: 'American International University-Bangladesh',
    degree: 'BSc in Computer Science & Engineering',
    period: '2021',
    note: 'CGPA 3.30 out of 4.00',
  },
  {
    school: 'Cambrian School & College, Dhaka',
    degree: 'Higher Secondary Certificate',
    period: '2016',
    note: 'GPA 4.67 out of 5.00',
  },
  {
    school: 'Ashuganj Power Station Co. Ltd High School',
    degree: 'Secondary School Certificate',
    period: '2014',
    note: 'GPA 4.44 out of 5.00',
  },
]

/**
 * Referees' phone numbers and email addresses are deliberately left out of the
 * public site. Share them privately when an employer asks.
 */
export const references = [
  { name: 'Prottoy Roy', title: 'Sr. Software Engineer, Sumations Bangladesh' },
  { name: 'Muhammad Zafir Alvi', title: 'Sr. Software Engineer, Satcom IT Ltd' },
]

export const socials: SocialLink[] = [
  { key: 'email', label: 'Email', value: 'rajapscl@gmail.com', href: 'mailto:rajapscl@gmail.com' },
  { key: 'phone', label: 'Phone', value: '+880 1791 647333', href: 'tel:+8801791647333' },
  {
    key: 'github',
    label: 'GitHub',
    value: 'github.com/Rdsarkar',
    href: 'https://github.com/Rdsarkar',
  },
  { key: 'location', label: 'Location', value: 'Dhaka, Bangladesh', href: 'https://maps.google.com/?q=Bashundhara+R/A+Dhaka' },
  { key: 'resume', label: 'Résumé', value: '/resume.pdf', href: '/resume.pdf' },
]

export const seo = {
  title: 'Rajdeep Sarkar — Golang Engineer',
  description:
    'Rajdeep Sarkar is a Golang engineer in Dhaka with four years building multi-module ERP backends: RESTful APIs with Gin and GORM, PostgreSQL, and role-based access control. Interactive terminal CV.',
  url: 'https://rdsarkar.com',
  image: '/og.png',
}

/** Lines of the fake `go run rajdeep.go` boot sequence. */
export const bootSequence: { text: string; delay: number; tone?: 'cmd' | 'dim' | 'ok' | 'warn' | 'accent' }[] = [
  { text: '$ go version', delay: 220, tone: 'cmd' },
  { text: 'go version go1.23.4 linux/amd64', delay: 160, tone: 'dim' },
  { text: '$ go run rajdeep.go', delay: 300, tone: 'cmd' },
  { text: 'go: downloading github.com/gin-gonic/gin v1.10.0', delay: 170, tone: 'dim' },
  { text: 'go: downloading gorm.io/gorm v1.25.12', delay: 120, tone: 'dim' },
  { text: 'go: downloading gorm.io/driver/postgres v1.5.9', delay: 120, tone: 'dim' },
  { text: '# compiling cv/internal/skills', delay: 150, tone: 'dim' },
  { text: '# compiling cv/internal/experience', delay: 110, tone: 'dim' },
  { text: '# compiling cv/internal/projects', delay: 110, tone: 'dim' },
  { text: 'build succeeded in 0.42s', delay: 180, tone: 'ok' },
  { text: 'INFO  postgres connected        host=localhost db=rajdeep', delay: 140, tone: 'dim' },
  { text: 'INFO  auth ready                jwt=on argon2id=on', delay: 140, tone: 'dim' },
  { text: 'INFO  routes registered         count=7', delay: 140, tone: 'dim' },
  { text: 'Server listening on :8080', delay: 260, tone: 'accent' },
]
