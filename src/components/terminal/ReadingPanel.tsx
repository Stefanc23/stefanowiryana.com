import Image from 'next/image';
import { ArrowRight, ArrowUpRight, ChevronDown, MapPin } from 'lucide-react';
import type { ScreenContent } from '@/lib/content';
import { useRef, useEffect } from 'react';
import { type Panel } from '@/lib/routes';
import { Contacts, ScreenLink } from './links';
import { portraitSource } from './portrait';
import { ProjectArt } from './ProjectArt';

type Project = ScreenContent['projects'][number];

function Tags({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="tags">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

function ProfileView({ profile }: { profile: ScreenContent['profile'] }) {
  return (
    <article className={'profile-view' + (profile.photo ? ' with-photo' : '')}>
      {profile.photo && (
        <div className="portrait">
          <Image
            src={portraitSource(profile.photo)}
            alt={profile.name}
            width={540}
            height={810}
            loading="lazy"
            decoding="async"
            unoptimized
          />
        </div>
      )}
      <div>
        <h1>{profile.name}</h1>
        <p className="location">
          <MapPin />
          {profile.location}
        </p>
        <p className="copy">{profile.bio}</p>
        {profile.skills.length > 0 && (
          <>
            <h2>Skills</h2>
            <Tags items={profile.skills} />
          </>
        )}
        {profile.interests.length > 0 && (
          <>
            <h2>Interests</h2>
            <p>{profile.interests.join(' · ')}</p>
          </>
        )}
        <Contacts profile={profile} full />
      </div>
    </article>
  );
}

function Career({ content }: { content: ScreenContent }) {
  return (
    <article className="career-view">
      <h1>{content.labels.career}</h1>
      {content.career.length === 0 && <p>No roles listed yet.</p>}
      {content.career.map((job, index) => (
        <details key={index} open={index === 0}>
          <summary>
            <span className="period">{job.period}</span>
            <span className="position">
              {job.role}
              <span>{job.company}</span>
            </span>
            <ChevronDown aria-hidden />
          </summary>
          <div className="role-details">
            <p className="location">
              {[job.location, job.type].filter(Boolean).join(' · ')}
            </p>
            <p className="copy">{job.summary}</p>
            {job.highlights.length > 0 && (
              <ul>
                {job.highlights.map((highlight, i) => (
                  <li key={i}>{highlight}</li>
                ))}
              </ul>
            )}
          </div>
        </details>
      ))}
    </article>
  );
}

function Projects({ content }: { content: ScreenContent }) {
  return (
    <article className="projects-view">
      <h1>{content.labels.projects}</h1>
      {content.projects.length === 0 && <p>No projects listed yet.</p>}
      {content.projects.map((project) => {
        return (
          <ScreenLink
            className="project-row"
            key={project.slug}
            data-slug={project.slug}
            href={'/projects/' + project.slug}
          >
            <Image
              src={project.image || '/art/models/' + project.visual + '.webp'}
              alt=""
              width={72}
              height={72}
              className={
                project.image ? 'project-thumb custom' : 'project-thumb'
              }
              unoptimized={Boolean(project.image)}
            />
            <span className="project-name">{project.title}</span>
            <span className="project-category">{project.category}</span>
            <span className="year">{project.year}</span>
            <ArrowUpRight aria-hidden />
          </ScreenLink>
        );
      })}
    </article>
  );
}

function ProjectView({
  project,
  content,
  paused,
}: {
  project: Project;
  content: ScreenContent;
  paused: boolean;
}) {
  const next =
    content.projects[
      (content.projects.indexOf(project) + 1) % content.projects.length
    ];
  return (
    <article className="case-study">
      <div className="case-text">
        <span className="period">
          {project.category} · {project.year}
        </span>
        <h1>{project.title}</h1>
        <p>{project.summary}</p>
        <Tags items={project.stack} />
        {project.details && <p className="copy">{project.details}</p>}
        <div className="project-actions">
          {project.link && (
            <a href={project.link} target="_blank" rel="noreferrer">
              {project.linkLabel || 'View project'} <ArrowUpRight />
            </a>
          )}
          {next && next !== project && (
            <ScreenLink href={'/projects/' + next.slug}>
              Next project <ArrowRight />
            </ScreenLink>
          )}
        </div>
      </div>
      {project.image ? (
        <div className="case-art uploaded">
          <Image
            src={project.image}
            alt=""
            width={720}
            height={540}
            unoptimized
          />
        </div>
      ) : (
        <ProjectArt visual={project.visual} paused={paused} />
      )}
    </article>
  );
}

export function ReadingPanel({
  content,
  panel,
  project,
  paused,
}: {
  content: ScreenContent;
  panel: Panel;
  paused: boolean;
  project?: Project;
}) {
  const reader = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = reader.current;
    if (!el) return;
    const sync = () => {
      const ratio = el.clientHeight / Math.max(1, el.scrollHeight);
      const top = el.scrollTop / Math.max(1, el.scrollHeight);
      el.parentElement?.style.setProperty('--thumb-height', 100 * ratio + '%');
      el.parentElement?.style.setProperty('--thumb-top', 100 * top + '%');
      el.dataset.more = String(
        el.scrollHeight - el.scrollTop > el.clientHeight + 3,
      );
      el.dataset.overflow = String(el.scrollHeight - el.clientHeight > 3);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    const article = el.querySelector('article');
    if (article) observer.observe(article);
    el.addEventListener('scroll', sync, { passive: true });
    sync();
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', sync);
    };
  }, []);
  return (
    <div className="reading">
      <div
        ref={reader}
        data-reading
        tabIndex={0}
        aria-label={project?.title || content.labels[panel]}
        role="region"
        className="reader"
      >
        {panel === 'profile' && <ProfileView profile={content.profile} />}
        {panel === 'career' && <Career content={content} />}
        {panel === 'projects' &&
          (project ? (
            <ProjectView project={project} content={content} paused={paused} />
          ) : (
            <Projects content={content} />
          ))}
      </div>
      <div aria-hidden className="read-progress">
        <span />
      </div>
    </div>
  );
}
