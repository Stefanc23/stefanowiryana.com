import type { Portfolio } from './content';

// Used only on first run. Publishing in Studio takes precedence over these examples.
export const seed: Portfolio = {
  profile: {
    name: 'Stefano Christian Wiryana',
    displayName: 'Stefano Wiryana',
    role: 'Security Solution Engineer',
    location: 'Jakarta, Indonesia',
    city: 'Jakarta',
    timeZone: 'Asia/Jakarta',
    photo: '/art/stefano.webp',
    bio: 'I help teams decide how to protect their applications and data. At Central Data Technology, I take security projects from the first customer workshop through proof of concept, rollout and support.\n\nI started out building web and mobile software. I still write code, especially when a small tool can simplify a task I do every day.',
    skills: [
      'Zscaler',
      'Okta',
      'Cloud security',
      'Identity & access',
      'Solution design',
      'TypeScript',
      'React',
      'Next.js',
    ],
    interests: [
      'Cybersecurity',
      'Artificial intelligence',
      'Financial markets',
    ],
    email: 'stefanowiryana@gmail.com',
    linkedin: 'https://www.linkedin.com/in/stefanowiryana',
    github: 'https://github.com/Stefanc23',
    instagram: 'https://www.instagram.com/stfn.cw/',
  },
  labels: {
    profile: 'Profile',
    career: 'Career',
    projects: 'Projects',
    resume: 'Résumé',
  },
  career: [
    {
      role: 'Solution Delivery Engineer',
      company: 'PT. Central Data Technology',
      period: 'Apr 2024 – Present',
      location: 'South Jakarta, Indonesia',
      type: 'Full-time',
      summary:
        'I lead customer demos and proofs of concept for Zscaler and Okta, then help teams configure, deploy and maintain their security services.',
      highlights: [
        'Zscaler Certified Sales Engineer and Delivery Specialist',
        'Okta Presales accreditation',
      ],
      inResume: true,
    },
    {
      role: 'Programmer',
      company: 'Polytron',
      period: 'Mar 2022 – Feb 2023',
      location: 'Kudus, Indonesia',
      type: 'Internship',
      summary:
        'I built web applications for project tracking, software licensing and SAP reporting. I integrated them with the information system that employees already used.',
      highlights: [],
      inResume: true,
    },
    {
      role: 'Mobile & Software Engineer',
      company: 'NHS England',
      period: 'Sep 2021 – Dec 2021',
      location: 'Remote',
      type: 'Internship',
      summary:
        'I developed a care home app during a four-month international internship with NHS England, PT. Inovasi Telematika Nusantara and the Royal European Internship Council.',
      highlights: [],
      inResume: true,
    },
  ],
  projects: [
    {
      slug: 'portfolio-forge',
      title: 'Portfolio Site',
      category: 'Web development',
      year: '2026',
      visual: 'terminal',
      summary:
        'An interactive portfolio set in a study at sunset. The computer on the desk is the interface, and Emberwing keeps you company as you explore.',
      details:
        'I built the site around a change of perspective. On a desktop you lean in toward the monitor. On a phone or tablet you pick up the device. Each section has its own link, and a simpler view keeps the same content accessible without WebGL.\n\nI edit the site in Studio, where the same project and career entries also feed a downloadable résumé.',
      stack: ['Next.js', 'Three.js', 'TypeScript', 'Turso'],
      link: 'https://github.com/Stefanc23/stefanowiryana.com',
      linkLabel: 'View repository',
      image: '',
      inResume: true,
    },
    {
      slug: 'zscaler-poc-deployments',
      title: 'Zscaler POC & Deployments',
      category: 'Zero trust',
      year: '2025–26',
      visual: 'zero-trust',
      summary:
        'I help security teams test Zscaler Internet Access and Private Access against the applications and workflows their users rely on.',
      details:
        'A proof of concept starts with a few concrete questions. Can a managed laptop reach the right private application? What happens when the same user switches to an unmanaged device?\n\nI work through traffic forwarding, inspection and access policies with the team. We compare the results with the agreed criteria, then plan a phased rollout with checks and a rollback path for each group.',
      stack: ['ZIA', 'ZPA', 'Identity', 'Device posture', 'Policy design'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'proxmox-homelab',
      title: 'Proxmox Homelab',
      category: 'Infrastructure',
      year: '2025',
      visual: 'rack',
      summary:
        'A home lab where I can build a small network, deploy a service, break it and practice bringing it back.',
      details:
        'Proxmox lets me run long-lived virtual machines alongside lightweight containers. I separate workloads into network zones so I can experiment with routing and access rules without disturbing everyday services.\n\nOne of my favorite tests is restoring a service into a clean environment. It quickly reveals which configuration files, dependencies or recovery steps I forgot to document.',
      stack: ['Proxmox VE', 'Linux', 'LXC', 'Virtual machines', 'Backups'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'zscaler-api-automation',
      title: 'Zscaler API Automation Platform',
      category: 'Automation',
      year: '2026',
      visual: 'automation',
      summary:
        'A console that turns recurring Zscaler administration and reporting tasks into repeatable workflows across managed environments.',
      details:
        'I built this around the questions that come up during a policy review. Which rules are enabled? In what order do they apply? What changed since the last review?\n\nThe console brings policy data together through the Zscaler APIs. It keeps rule order and related conditions intact when exporting a report, so the team can review the same information on screen or in a spreadsheet.',
      stack: ['Zscaler APIs', 'Next.js', 'TypeScript', 'Excel', 'PDF'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'side-projects',
      title: 'Misc Side Projects',
      category: 'Experiments',
      year: 'Various',
      visual: 'bricks',
      summary:
        'A collection of smaller builds from different years, including personal finance tools, mobile prototypes and experiments with AI.',
      details:
        'Most started with something I wanted to do a little more easily, like making sense of a month of transactions or turning workshop notes into a useful brief.\n\nI keep the pieces that worked. A chart, a validation rule or a small interaction often finds its way into a quite different project later.',
      stack: ['Web apps', 'Mobile', 'Personal finance', 'AI'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
  ],
  resume: {
    filename: 'Stefano-Wiryana-Resume.pdf',
    style: 'modern',
    paper: 'A4',
    color: '#b34816',
    size: 10.5,
    showContact: true,
    name: '',
    headline: '',
    summary:
      'Security solution engineer with a background in web and mobile development. I help teams evaluate and deploy cloud security and identity services, from the first workshop through ongoing support.',
    sections: [
      { title: 'Profile', source: 'summary', visible: true, body: '' },
      { title: 'Experience', source: 'career', visible: true, body: '' },
      { title: 'Skills', source: 'skills', visible: true, body: '' },
      {
        title: 'Selected projects',
        source: 'projects',
        visible: true,
        body: '',
      },
      { title: 'Interests', source: 'interests', visible: false, body: '' },
    ],
  },
};
