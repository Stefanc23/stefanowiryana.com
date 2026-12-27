import { ChevronDown } from 'lucide-react';
import {
  seoDescriptionLimit,
  seoTitleLimit,
  visuals,
  type Portfolio,
  type Project,
  type Role,
  type SeoOverrides,
} from '@/lib/content';
import {
  Artwork,
  Collection,
  Field,
  Group,
  ListField,
  Toggle,
  type Uploader,
} from './Fields';

export type EditorProps = {
  data: Portfolio;
  update: (patch: Partial<Portfolio>) => void;
  upload: Uploader;
  initialIndex?: number;
};

function SearchFields({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: SeoOverrides;
  onChange: (value: SeoOverrides) => void;
}) {
  return (
    <details className="entry">
      <summary className="entry-select">
        <ChevronDown aria-hidden />
        <strong>{label}</strong>
      </summary>
      <div className="edit-fields">
        <Field
          label="Page title"
          value={value?.title ?? ''}
          onChange={(title) => onChange({ ...value, title })}
          max={seoTitleLimit}
          hint="Shown in browser tabs, search results, and shared links."
        />
        <Field
          label="Search description"
          value={value?.description ?? ''}
          onChange={(description) => onChange({ ...value, description })}
          max={seoDescriptionLimit}
          rows={2}
          hint="Leave blank to use a description from the page."
        />
      </div>
    </details>
  );
}

const searchPages = [
  ['home', 'Home page'],
  ['profile', 'Profile page'],
  ['career', 'Career page'],
  ['projects', 'Project index'],
] as const;

export function ProfileEditor({
  data: { profile: p, labels },
  update,
  upload,
}: EditorProps) {
  const patch = (value: Partial<typeof p>) =>
    update({ profile: { ...p, ...value } });
  return (
    <>
      <Group title="Identity">
        <Artwork
          label="portrait"
          url={p.photo}
          upload={upload}
          onChange={(photo) => patch({ photo })}
        />
        <div className="pair">
          <Field
            label="Full name"
            value={p.name}
            onChange={(name) => patch({ name })}
            required
            max={86}
          />
          <Field
            label="Display name"
            value={p.displayName}
            onChange={(displayName) => patch({ displayName })}
            required
            max={40}
          />
        </div>
        <Field
          label="Professional title"
          value={p.role}
          onChange={(role) => patch({ role })}
          required
          max={72}
        />
        <Field
          label="Biography"
          rows={6}
          value={p.bio}
          onChange={(bio) => patch({ bio })}
          required
          max={2600}
        />
        <ListField
          label="Skills"
          value={p.skills}
          onChange={(skills) => patch({ skills })}
        />
        <ListField
          label="Interests"
          value={p.interests}
          onChange={(interests) => patch({ interests })}
        />
      </Group>
      <Group title="Location and clock">
        <Field
          label="Location"
          value={p.location}
          onChange={(location) => patch({ location })}
          required
          max={80}
        />
        <div className="pair">
          <Field
            label="Clock label"
            value={p.city}
            onChange={(city) => patch({ city })}
            required
            max={24}
          />
          <Field
            label="Time zone"
            value={p.timeZone}
            onChange={(timeZone) => patch({ timeZone })}
            required
            max={80}
            hint="Use a name such as Asia/Jakarta."
          />
        </div>
      </Group>
      <Group
        title="Contact links"
        hint="Leave a field empty to hide its link. These details are public when published."
      >
        <Field
          label="Email address"
          type="email"
          value={p.email}
          onChange={(email) => patch({ email })}
          max={160}
        />
        <Field
          label="LinkedIn URL"
          type="url"
          value={p.linkedin}
          onChange={(linkedin) => patch({ linkedin })}
          max={512}
        />
        <Field
          label="GitHub URL"
          type="url"
          value={p.github}
          onChange={(github) => patch({ github })}
          max={512}
        />
        {(
          [
            ['instagram', 'Instagram'],
            ['x', 'X'],
            ['youtube', 'YouTube'],
            ['facebook', 'Facebook'],
            ['tiktok', 'TikTok'],
          ] as const
        ).map(([key, name]) => (
          <Field
            key={key}
            label={name + ' URL'}
            type="url"
            value={p[key] ?? ''}
            onChange={(url) => patch({ [key]: url })}
            max={512}
          />
        ))}
      </Group>
      <Group title="Menu labels">
        <div className="pair">
          {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
            <Field
              key={key}
              label={
                {
                  profile: 'Profile',
                  career: 'Career',
                  projects: 'Projects',
                  resume: 'Résumé',
                }[key] + ' label'
              }
              value={labels[key]}
              onChange={(value) =>
                update({ labels: { ...labels, [key]: value } })
              }
              required
              max={22}
            />
          ))}
        </div>
      </Group>
      <Group
        title="Search and sharing"
        hint="Optional overrides for search results and link previews. Blank fields use the published page content."
      >
        {searchPages.map(([key, label]) => (
          <SearchFields
            key={key}
            label={label}
            value={p.seo?.[key]}
            onChange={(value) => patch({ seo: { ...p.seo, [key]: value } })}
          />
        ))}
      </Group>
    </>
  );
}

export function CareerEditor({ data, update, initialIndex }: EditorProps) {
  return (
    <Collection<Role>
      name="role"
      items={data.career}
      setItems={(career) => update({ career })}
      max={60}
      initialIndex={initialIndex}
      create={() => ({
        role: '',
        company: '',
        period: '',
        location: '',
        type: '',
        summary: '',
        highlights: [],
        inResume: true,
      })}
      describe={(role) => [
        role.role,
        [role.company, role.period].filter(Boolean).join(' · '),
      ]}
      render={(job, patch) => (
        <>
          <div className="pair">
            <Field
              label="Job title"
              value={job.role}
              onChange={(role) => patch({ role })}
              required
              max={120}
            />
            <Field
              label="Company"
              value={job.company}
              onChange={(company) => patch({ company })}
              required
              max={120}
            />
            <Field
              label="Dates"
              value={job.period}
              onChange={(period) => patch({ period })}
              placeholder="Apr 2024 – Present"
              required
              max={60}
            />
            <Field
              label="Employment type"
              value={job.type}
              onChange={(type) => patch({ type })}
              placeholder="Full-time"
              max={60}
            />
          </div>
          <Field
            label="Location"
            value={job.location}
            onChange={(location) => patch({ location })}
            max={120}
          />
          <Field
            label="Role summary"
            rows={4}
            value={job.summary}
            onChange={(summary) => patch({ summary })}
            required
            max={1600}
          />
          <ListField
            label="Highlights"
            value={job.highlights}
            onChange={(highlights) => patch({ highlights })}
            lines
          />
          <Toggle
            label="Include this role in the résumé"
            checked={job.inResume}
            onChange={(inResume) => patch({ inResume })}
          />
        </>
      )}
    />
  );
}

const visualNames = {
  terminal: 'Workstation',
  network: 'Network',
  key: 'Key',
  server: 'Server stack',
  'zero-trust': 'Zero trust · identity shield',
  rack: 'Homelab · rack cabinet',
  automation: 'Automation · gear train',
  bricks: 'Side projects · brick box',
  chip: 'Processor',
  shield: 'Shield',
};
const address = (title: string) =>
  title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '');

export function ProjectsEditor({
  data,
  update,
  upload,
  initialIndex,
}: EditorProps) {
  return (
    <Collection<Project>
      name="project"
      items={data.projects}
      setItems={(projects) => update({ projects })}
      max={80}
      initialIndex={initialIndex}
      create={() => ({
        title: '',
        slug: '',
        category: '',
        year: '',
        summary: '',
        details: '',
        link: '',
        linkLabel: '',
        image: '',
        stack: [],
        visual: 'terminal',
        inResume: false,
      })}
      describe={(item) => [
        item.title,
        [item.category, item.year].filter(Boolean).join(' · '),
      ]}
      render={(p, patch) => (
        <>
          <Field
            label="Project title"
            value={p.title}
            required
            max={90}
            onChange={(title) => patch({ title })}
            onBlur={() => {
              if (!p.slug) patch({ slug: address(p.title) });
            }}
          />
          <Field
            label="Page address"
            value={p.slug}
            onChange={(slug) => patch({ slug })}
            max={80}
            required
            hint={
              '/projects/' +
              (p.slug || 'project-name') +
              ' · Changing a published address breaks its existing links.'
            }
          />
          <div className="pair">
            <Field
              label="Category"
              value={p.category}
              onChange={(category) => patch({ category })}
              max={48}
              required
            />
            <Field
              label="Year"
              value={p.year}
              onChange={(year) => patch({ year })}
              max={30}
              required
            />
          </div>
          <Field
            label="Project summary"
            value={p.summary}
            onChange={(summary) => patch({ summary })}
            max={420}
            rows={3}
            required
          />
          <Field
            label="Details"
            rows={6}
            value={p.details}
            onChange={(details) => patch({ details })}
            max={4800}
          />
          <ListField
            label="Technologies"
            value={p.stack}
            onChange={(stack) => patch({ stack })}
          />
          <div className="pair">
            <Field
              label="External URL"
              type="url"
              value={p.link}
              onChange={(link) => patch({ link })}
              placeholder="https://"
              max={512}
            />
            <Field
              label="Link text"
              value={p.linkLabel}
              onChange={(linkLabel) => patch({ linkLabel })}
              max={40}
              placeholder="View project"
            />
          </div>
          <Field
            label="3D illustration"
            value={p.visual}
            options={visuals.map((value) => ({
              value,
              label: visualNames[value],
            }))}
            onChange={(visual) =>
              patch({ visual: visual as Project['visual'] })
            }
            hint="An uploaded image takes the place of the illustration."
          />
          <Artwork
            label="cover"
            url={p.image}
            onChange={(image) => patch({ image })}
            upload={upload}
          />
          <SearchFields
            label="Search and sharing"
            value={p.seo}
            onChange={(seo) => patch({ seo })}
          />
          <Toggle
            label="Include this project in the résumé"
            checked={p.inResume}
            onChange={(inResume) => patch({ inResume })}
          />
        </>
      )}
    />
  );
}
