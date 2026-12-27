import { z } from 'zod';

const text = (max = 120) => z.string().trim().min(1, 'Required').max(max);
const optionalText = (max = 120) => z.string().trim().max(max);
const tags = z.array(text(64)).max(36);
const webAddress = z.union([
  z.literal(''),
  z.url({ protocol: /^https$/ }).max(512),
]);
const image = z.union([
  z.literal(''),
  z.literal('/art/stefano.webp'),
  z.string().regex(/^\/media\/[a-f0-9]{64}$/),
]);

export const visuals = [
  'terminal',
  'zero-trust',
  'rack',
  'automation',
  'bricks',
  'network',
  'shield',
  'chip',
  'server',
  'key',
] as const;
export const sources = [
  'summary',
  'career',
  'skills',
  'projects',
  'interests',
  'custom',
] as const;
export const seoTitleLimit = 100;
export const seoDescriptionLimit = 180;

const seo = z.object({
  title: optionalText(seoTitleLimit).optional(),
  description: optionalText(seoDescriptionLimit).optional(),
});

export type SeoOverrides = z.infer<typeof seo>;

const resumeCopy = z
  .object({
    title: optionalText(256).optional(),
    description: optionalText(3000).optional(),
    body: optionalText(2000).optional(),
    bullets: z.array(text(420)).max(12).optional(),
  })
  .optional();

const role = z.object({
  role: text(),
  company: text(),
  period: text(60),
  location: optionalText(),
  type: optionalText(60),
  summary: text(1600),
  highlights: z.array(text(420)).max(12),
  resumeCopy,
  inResume: z.boolean(),
});

const project = z.object({
  slug: text(80).regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'Use lowercase words separated by hyphens',
  ),
  title: text(90),
  year: text(30),
  category: text(48),
  summary: text(420),
  details: optionalText(4800),
  stack: tags,
  link: webAddress,
  linkLabel: optionalText(40),
  visual: z.enum(visuals),
  image,
  resumeCopy,
  inResume: z.boolean(),
  seo: seo.optional(),
});

const section = z.object({
  title: text(56),
  source: z.enum(sources),
  visible: z.boolean(),
  body: optionalText(4400),
});

const template = z
  .object({
    filename: text(90).regex(
      /^[\w-][\w .-]*\.pdf$/i,
      'Enter a simple filename ending in .pdf',
    ),
    style: z.enum(['modern', 'classic', 'compact', 'editorial']),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    paper: z.enum(['A4', 'LETTER']),
    size: z.number().min(9).max(13),
    showContact: z.boolean(),
    name: optionalText(),
    headline: optionalText(),
    summary: optionalText(2600),
    skills: optionalText(3000).optional(),
    interests: optionalText(3000).optional(),
    sections: z.array(section).min(1).max(18),
  })
  .refine((t) => t.sections.some((s) => s.visible), {
    message: 'Enable a section',
    path: ['sections'],
  });

export const portfolioSchema = z.object({
  profile: z.object({
    name: text(86),
    displayName: text(40),
    role: text(72),
    location: text(80),
    city: text(24),
    timeZone: text(80).refine((timeZone) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone });
        return true;
      } catch {
        return false;
      }
    }, 'Use a time zone such as Asia/Jakarta'),
    bio: text(2600),
    interests: tags,
    skills: tags,
    photo: image,
    email: z.union([z.literal(''), z.email().max(160)]),
    github: webAddress,
    linkedin: webAddress,
    instagram: webAddress.optional(),
    x: webAddress.optional(),
    youtube: webAddress.optional(),
    facebook: webAddress.optional(),
    tiktok: webAddress.optional(),
    seo: z
      .object({
        home: seo.optional(),
        profile: seo.optional(),
        career: seo.optional(),
        projects: seo.optional(),
      })
      .optional(),
  }),
  labels: z.object({
    profile: text(22),
    career: text(22),
    projects: text(22),
    resume: text(22),
  }),
  career: z.array(role).max(60),
  projects: z
    .array(project)
    .max(80)
    .superRefine((projects, context) => {
      const seen = new Set<string>();
      projects.forEach(({ slug }, index) => {
        if (seen.has(slug)) {
          context.addIssue({
            code: 'custom',
            path: [index, 'slug'],
            message: 'Each project needs its own address',
          });
        }
        seen.add(slug);
      });
    }),
  resume: template,
});

export type Portfolio = z.infer<typeof portfolioSchema>;
export type Project = z.infer<typeof project>;
export type Role = z.infer<typeof role>;
export type ResumeSection = z.infer<typeof section>;
export type Profile = Portfolio['profile'];

// Keep résumé-only text, layout preferences and draft flags off the public page.
export function forScreen(data: Portfolio) {
  return {
    profile: data.profile,
    labels: data.labels,
    career: data.career.map(
      ({ role, company, period, location, type, summary, highlights }) => ({
        role,
        company,
        period,
        location,
        type,
        summary,
        highlights,
      }),
    ),
    projects: data.projects.map(
      ({
        slug,
        title,
        year,
        category,
        summary,
        details,
        stack,
        link,
        linkLabel,
        visual,
        image,
        seo,
      }) => ({
        slug,
        title,
        year,
        category,
        summary,
        details,
        stack,
        link,
        linkLabel,
        visual,
        image,
        seo,
      }),
    ),
  };
}

export type ScreenContent = ReturnType<typeof forScreen>;
