import { useState } from 'react';
import { FileSearch } from 'lucide-react';
import { sources, type Portfolio, type ResumeSection } from '@/lib/content';
import type { EditorProps } from './ContentEditor';
import { Collection, Field, Group, Toggle, ListField } from './Fields';

const layouts = {
  modern: ['Modern', 'Clean sans serif with ruled sections'],
  classic: ['Classic', 'Centered with serif headings'],
  compact: ['Compact', 'Tighter margins and spacing'],
  editorial: ['Editorial', 'Serif titles and a colored spine'],
} as const;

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
  const [editing, setEditing] = useState('');
  const roles = data.career.filter((item) => item.inResume).length;
  const projects = data.projects.filter((item) => item.inResume).length;
  return (
    <>
      <Group
        title="Choose a template"
        hint="Each layout uses your current content. Switch designs without losing your edits."
      >
        <div className="template-picker">
          {(Object.keys(layouts) as Template['style'][]).map((style) => (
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
                <strong>
                  {(r.name || profile.name)
                    .split(/\s+/)
                    .map((word) => word[0])
                    .filter(Boolean)
                    .slice(0, 2)
                    .join('')}
                </strong>
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>
                {layouts[style][0]}
                <small>{layouts[style][1]}</small>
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
        hint="Fields start with your profile. Edits here only affect the PDF. Clear a header field to use your profile again."
      >
        <Field
          label="Name on résumé"
          value={editing === 'name' ? r.name : r.name || profile.name}
          onBlur={() => setEditing('')}
          onChange={(name) => {
            setEditing('name');
            patch({ name });
          }}
          placeholder={profile.name}
          max={120}
        />
        <Field
          label="Headline"
          value={
            editing === 'headline' ? r.headline : r.headline || profile.role
          }
          onBlur={() => setEditing('')}
          onChange={(headline) => {
            setEditing('headline');
            patch({ headline });
          }}
          placeholder={profile.role}
          max={120}
        />
        <Field
          label="Résumé summary"
          value={editing === 'summary' ? r.summary : r.summary || profile.bio}
          onBlur={() => setEditing('')}
          onChange={(summary) => {
            setEditing('summary');
            patch({ summary });
          }}
          rows={5}
          max={2600}
          placeholder={profile.bio}
        />
        <button
          className="action"
          onClick={() => patch({ name: '', headline: '', summary: '' })}
        >
          Use profile header
        </button>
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
          ' projects selected. Expand a section to edit the résumé copy or select entries. Empty sections are omitted.'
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
              {(section.source === 'skills' ||
                section.source === 'interests') && (
                <Field
                  label="Résumé list"
                  value={
                    r[section.source] ?? profile[section.source].join('   ·   ')
                  }
                  rows={3}
                  max={3000}
                  onChange={(value) => patch({ [section.source]: value })}
                />
              )}
              {(section.source === 'skills' ||
                section.source === 'interests') && (
                <button
                  className="action"
                  onClick={() => patch({ [section.source]: undefined })}
                >
                  Use profile list
                </button>
              )}
              {(section.source === 'career' ||
                section.source === 'projects') && (
                <ResumeEntries
                  source={section.source}
                  data={data}
                  update={update}
                />
              )}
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

function ResumeEntries({
  source,
  data,
  update,
}: Pick<EditorProps, 'data' | 'update'> & { source: 'career' | 'projects' }) {
  const items = data[source];
  const [reset, setReset] = useState(0);
  return (
    <div className="resume-entries">
      <p>Choose what to include. Changes to the wording stay in the résumé.</p>
      {items.map((item, i) => {
        const copy = item.resumeCopy;
        const title =
          'role' in item
            ? item.role + '  /  ' + item.company
            : item.title + '  /  ' + item.year;
        const meta =
          'role' in item
            ? [item.period, item.location, item.type]
                .filter(Boolean)
                .join('    ·    ')
            : item.stack.join('   ·   ');
        function change(
          patch: Pick<Partial<typeof item>, 'resumeCopy' | 'inResume'>,
        ) {
          update({
            [source]: items.map((entry, j) =>
              i === j ? { ...entry, ...patch } : entry,
            ),
          });
        }
        const customize = (value: NonNullable<typeof copy>) =>
          change({ resumeCopy: { ...copy, ...value } });
        return (
          <div className="resume-item" key={i}>
            <Toggle
              label={title}
              checked={item.inResume}
              onChange={(inResume) => change({ inResume })}
            />
            {item.inResume && (
              <details>
                <summary>
                  {copy ? 'Edit tailored copy' : 'Edit résumé copy'}
                </summary>
                <div className="edit-fields">
                  <Field
                    label="Entry heading"
                    value={copy?.title ?? title}
                    max={256}
                    onChange={(title) => customize({ title })}
                  />
                  <Field
                    label="Entry details"
                    value={copy?.description ?? meta}
                    max={3000}
                    onChange={(description) => customize({ description })}
                  />
                  <Field
                    label="Entry description"
                    rows={4}
                    max={2000}
                    value={copy?.body ?? item.summary}
                    onChange={(body) => customize({ body })}
                  />
                  {'role' in item && (
                    <ListField
                      key={reset}
                      label="Achievements"
                      lines
                      value={copy?.bullets ?? item.highlights}
                      onChange={(bullets) => customize({ bullets })}
                    />
                  )}
                  <button
                    className="action"
                    disabled={!copy}
                    onClick={() => {
                      setReset(reset + 1);
                      change({ resumeCopy: undefined });
                    }}
                  >
                    Use portfolio copy
                  </button>
                </div>
              </details>
            )}
          </div>
        );
      })}
      {!items.length && (
        <p>
          Add entries in {source === 'career' ? 'Career' : 'Projects'} to
          populate this section.
        </p>
      )}
    </div>
  );
}
