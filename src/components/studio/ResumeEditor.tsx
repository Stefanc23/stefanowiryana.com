import { FileSearch } from 'lucide-react';
import { sources, type Portfolio, type ResumeSection } from '@/lib/content';
import type { EditorProps } from './ContentEditor';
import { Collection, Field, Group, Toggle } from './Fields';

type Template = Portfolio['resume'];
const sourceNames = {
  summary: 'Profile summary',
  skills: 'Skills',
  interests: 'Interests',
  career: 'Selected roles',
  projects: 'Selected projects',
  custom: 'Custom text',
};

export function ResumeEditor({
  data,
  update,
  initialIndex,
  preview,
}: EditorProps & { preview: () => void }) {
  const { resume: r, profile } = data;
  const patch = (value: Partial<Template>) =>
    update({ resume: { ...r, ...value } });
  const roles = data.career.filter((item) => item.inResume).length;
  const projects = data.projects.filter((item) => item.inResume).length;
  return (
    <>
      <Group title="Template">
        <div className="template-picker">
          {(['modern', 'classic'] as const).map((style) => (
            <button
              key={style}
              aria-pressed={r.style === style}
              onClick={() => patch({ style })}
            >
              <span
                className={'paper ' + style}
                style={{ color: r.color }}
                aria-hidden
              >
                <i />
                <strong>Aa</strong>
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>
                {style === 'modern' ? 'Modern' : 'Classic'}
                <small>
                  {style === 'modern'
                    ? 'Left-aligned, sans serif'
                    : 'Centered, serif headings'}
                </small>
              </span>
            </button>
          ))}
        </div>
        <div className="trio">
          <Field
            label="Paper size"
            value={r.paper}
            onChange={(paper) => patch({ paper: paper as Template['paper'] })}
            options={[
              { label: 'A4', value: 'A4' },
              { label: 'US Letter', value: 'LETTER' },
            ]}
          />
          <Field
            label="Body size"
            value={String(r.size)}
            onChange={(size) => patch({ size: Number(size) })}
            options={Array.from({ length: 9 }, (_, i) => ({
              label: 9 + i * 0.5 + ' pt',
              value: String(9 + i * 0.5),
            }))}
          />
          <label className="edit-field">
            Accent color
            <span className="color-field">
              <input
                type="color"
                value={r.color}
                onChange={(e) => patch({ color: e.target.value })}
              />
              <span>{r.color}</span>
            </span>
          </label>
        </div>
        <Field
          label="Download filename"
          value={r.filename}
          onChange={(filename) => patch({ filename })}
          required
          max={90}
          hint="Use letters, numbers, spaces, dots, underscores or hyphens and end with .pdf."
        />
        <button className="action preview-file" onClick={preview}>
          <FileSearch />
          Generate preview
        </button>
      </Group>
      <Group
        title="Résumé header"
        hint="Leave a field blank to use your public profile. Overrides appear only in the PDF."
      >
        <Field
          label="Name on résumé"
          value={r.name}
          onChange={(name) => patch({ name })}
          placeholder={profile.name}
          max={120}
        />
        <Field
          label="Headline"
          value={r.headline}
          onChange={(headline) => patch({ headline })}
          placeholder={profile.role}
          max={120}
        />
        <Field
          label="Résumé summary"
          value={r.summary}
          onChange={(summary) => patch({ summary })}
          rows={5}
          max={1600}
          placeholder={profile.bio}
        />
        <Toggle
          label="Include email and social links"
          checked={r.showContact}
          onChange={(showContact) => patch({ showContact })}
        />
      </Group>
      <Group
        title="Sections"
        hint={
          roles +
          ' of ' +
          data.career.length +
          ' roles and ' +
          projects +
          ' of ' +
          data.projects.length +
          ' projects selected. Adjust these in Career and Projects. Sections without content are omitted.'
        }
      >
        <Collection<ResumeSection>
          name="section"
          items={r.sections}
          setItems={(sections) => patch({ sections })}
          max={18}
          initialIndex={initialIndex}
          create={() => ({
            title: '',
            source: 'custom',
            body: '',
            visible: true,
          })}
          describe={(section) => [
            section.title,
            sourceNames[section.source] + (section.visible ? '' : ' · Hidden'),
          ]}
          render={(section, edit) => (
            <>
              <Field
                label="Section title"
                value={section.title}
                onChange={(title) => edit({ title })}
                required
                max={56}
              />
              <Field
                label="Content source"
                value={section.source}
                onChange={(source) =>
                  edit({ source: source as ResumeSection['source'] })
                }
                options={sources.map((value) => ({
                  value,
                  label: sourceNames[value],
                }))}
              />
              {section.source === 'custom' && (
                <Field
                  label="Section text"
                  value={section.body}
                  onChange={(body) => edit({ body })}
                  rows={6}
                  max={4400}
                />
              )}
              <Toggle
                label="Show this section"
                checked={section.visible}
                onChange={(visible) => edit({ visible })}
              />
            </>
          )}
        />
      </Group>
      <button className="action preview-file" onClick={preview}>
        <FileSearch />
        Generate preview
      </button>
    </>
  );
}
