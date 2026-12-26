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
      title: 'Portfolio Terminal',
      category: 'Web development',
      year: '2026',
      visual: 'terminal',
      summary:
        'A personal portfolio inside a working virtual computer, with a content editor and a résumé generator.',
      details:
        'The desktop and handheld terminals share a single interface. Each section has its own address, so a visitor can open a project directly or navigate with the keyboard.\n\nThe editor stores one set of career records. Publishing a change updates both the site and the downloadable document.',
      stack: ['Next.js', 'Three.js', 'TypeScript', 'libSQL'],
      link: 'https://github.com/Stefanc23/stefanowiryana.com',
      linkLabel: 'View repository',
      image: '',
      inResume: true,
    },
    {
      slug: 'briefing-bench',
      title: 'Briefing Bench',
      category: 'Artificial intelligence',
      year: '2026',
      visual: 'chip',
      summary:
        'A writing tool that turns rough discovery notes into a one-page workshop brief.',
      details:
        'The first draft answers four questions. What hurts? What limits the options? What would count as proof? What decision can the team make today?\n\nAn assistant organizes the notes. The author reviews each block and exports the approved text for a workshop.',
      stack: ['TypeScript', 'Next.js', 'AI-assisted drafting'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'segmented-home-fabric',
      title: 'Segmented Home Fabric',
      category: 'Homelab',
      year: '2025',
      visual: 'network',
      summary:
        'A home network with separate zones for everyday devices, published services and experiments.',
      details:
        'I gave each zone an explicit set of network permissions and its own DNS view. Remote access lands in a dedicated network with a limited set of destinations.\n\nI can use the lab to demonstrate segmentation and check a change against the expected traffic paths.',
      stack: [
        'Network segmentation',
        'Firewall policy',
        'DNS',
        'Remote access',
      ],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'identity-bench',
      title: 'Identity Bench',
      category: 'Security',
      year: '2025',
      visual: 'key',
      summary:
        'A small sign-in lab for testing how identity and device policies affect access to applications.',
      details:
        'Two test applications share an identity provider. I can change one condition at a time and show how a session expires, a user gets an MFA prompt or an unmanaged device loses access.',
      stack: ['OIDC', 'MFA', 'Device posture'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'compute-atelier',
      title: 'Compute Atelier',
      category: 'Homelab',
      year: '2025',
      visual: 'server',
      summary:
        'A virtualization host for running and restoring small services in the lab.',
      details:
        'Long-lived systems run in virtual machines. Smaller tools run in containers. Each workload has its own network zone, monitoring and a backup destination. A restore exercise checks the recovery steps.',
      stack: ['Virtualization', 'Containers', 'Backups', 'Metrics'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'delivery-rehearsal-lab',
      title: 'Delivery Rehearsal Lab',
      category: 'Security',
      year: '2026',
      visual: 'shield',
      summary:
        'A repeatable environment for demonstrating internet and private application access with Zscaler.',
      details:
        'The lab brings a branch network, a private application and an identity provider into one test environment. Each walkthrough starts with a known policy and ends with a reset, ready for the next demonstration.',
      stack: [
        'Zscaler Internet Access',
        'Zscaler Private Access',
        'Lab automation',
      ],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'internet-access-proof',
      title: 'Internet Access Proof',
      category: 'Security',
      year: '2025',
      visual: 'network',
      summary:
        'A pilot plan for checking traffic forwarding and inspection before a wider deployment.',
      details:
        'The plan identifies the pilot users and applications, records which traffic stays local and defines how to validate each policy. The result is a short decision record for the next rollout phase.',
      stack: ['Zscaler Internet Access', 'Traffic forwarding', 'Policy design'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'private-access-rollout',
      title: 'Private Access Rollout',
      category: 'Security',
      year: '2025',
      visual: 'shield',
      summary:
        'A phased approach to granting access to private applications based on user identity and device posture.',
      details:
        'Each application gets an owner, a connector path and a rollback plan. Testing starts with a small group and expands after the application owner verifies the experience.',
      stack: ['Zscaler Private Access', 'Identity', 'Device posture'],
      link: '',
      linkLabel: '',
      image: '',
      inResume: false,
    },
    {
      slug: 'emberwing',
      title: 'Emberwing',
      category: 'Interaction design',
      year: '2026',
      visual: 'chip',
      summary:
        'A small animated dragon that greeted visitors on the previous version of this portfolio.',
      details:
        'A sprite sheet stores the idle and greeting frames. Hover and keyboard focus trigger a short wave. A still frame takes its place when a visitor requests less motion.',
      stack: ['Sprite animation', 'Next.js', 'Accessibility'],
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
