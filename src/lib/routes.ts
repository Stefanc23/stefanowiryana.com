import type { ScreenContent } from './content';

export const panels = ['profile', 'career', 'projects'] as const;
export type Panel = (typeof panels)[number];

export function locate(path: string, content: ScreenContent) {
  if (path === '/') return locateSegments([], content);
  try {
    return locateSegments(
      path.startsWith('/')
        ? path.slice(1).split('/').map(decodeURIComponent)
        : [''],
      content,
    );
  } catch {
    return locateSegments([''], content);
  }
}

export function locateSegments(
  segments: readonly string[] = [],
  content: ScreenContent,
) {
  const [key, slug] = segments;
  const panel = panels.find((value) => value === key);
  const project =
    panel === 'projects' && slug
      ? content.projects.find((p) => p.slug === slug)
      : undefined;
  const invalid =
    (segments.length > 0 && !panel) ||
    (segments.length > 1 && !project) ||
    segments.length > 2;
  return {
    ...(invalid
      ? ({ invalid: true, path: null } as const)
      : ({ invalid: false, path: '/' + segments.join('/') } as const)),
    panel,
    project,
    title: [
      project?.title ?? (panel && content.labels[panel]),
      content.profile.displayName,
      !panel && content.profile.role,
    ]
      .filter(Boolean)
      .join(' — '),
    parent: project ? '/projects' : '/',
  };
}

export type PublicRoute = Extract<
  ReturnType<typeof locateSegments>,
  { invalid: false }
>;
