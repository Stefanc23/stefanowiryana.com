/* eslint-disable @next/next/no-img-element -- ImageResponse renders native image elements. */
import 'server-only';

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { forScreen } from './content';
import { locateSegments } from './routes';
import { cardSize, pageSeo, siteOrigin } from './seo';
import { published, publishedArtwork } from './store';

const background = '#121518';
const root = process.cwd();
const nook = join(root, 'public/art/readingNook.webp');

function plex(weight: 'Regular' | 'Bold') {
  return readFile(
    join(
      root,
      'node_modules/@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-' +
        weight +
        '.woff',
    ),
  );
}

async function publishedImage(path?: string) {
  if (path === '/art/stefano.webp')
    return join(root, 'public/art/stefano.webp');
  if (!path?.startsWith('/media/')) return undefined;
  const bytes = await publishedArtwork(path.slice('/media/'.length));
  return bytes ? Buffer.from(bytes) : undefined;
}

const pngData = (data: Buffer) =>
  'data:image/png;base64,' + data.toString('base64');

export async function portfolioCard(segments?: string[]) {
  const content = forScreen(await published());
  const route = locateSegments(segments, content);
  if (route.invalid) return new Response(null, { status: 404 });

  const { profile, labels } = content;
  const { project, panel } = route;
  const { heading } = pageSeo(content, route, siteOrigin());
  const home = !panel;
  const subtitle = project?.category ?? profile.role;
  const artwork = await publishedImage(
    project?.image || (panel === 'profile' ? profile.photo : ''),
  );
  const projectArtwork =
    artwork ||
    (project
      ? join(root, 'public/art/models/' + project.visual + '.webp')
      : undefined);
  const [art, logo, regular, bold] = await Promise.all([
    project
      ? sharp(projectArtwork ?? nook)
          .resize(516, 500, { fit: 'contain', background: '#00000000' })
          .png()
          .toBuffer()
      : sharp(artwork ?? nook)
          .resize(630, 630)
          .png()
          .toBuffer(),
    sharp(join(root, 'public/logo.png')).resize(200).png().toBuffer(),
    plex('Regular'),
    plex('Bold'),
  ]);

  const headingLength = Array.from(heading).length;
  const headingSize =
    headingLength > 54
      ? 46
      : headingLength > 28
        ? 58
        : headingLength > 18
          ? 68
          : 82;
  const overlay = {
    display: 'flex',
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  } as const;

  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        position: 'relative',
        width: '100%',
        height: '100%',
        alignItems: 'center',
        background,
        fontFamily: 'Plex',
        color: '#fff7ee',
      }}
    >
      {project && (
        <div
          style={{
            ...overlay,
            backgroundImage:
              'radial-gradient(ellipse at 78% 50%, #473024 0%, #1d1d21 41%, #121518 70%)',
          }}
        />
      )}
      <img
        style={{
          position: 'absolute',
          top: project ? 65 : 0,
          right: project ? 32 : 0,
        }}
        src={pngData(art)}
        width={project ? 516 : 630}
        height={project ? 500 : 630}
        alt=""
      />
      {!project && (
        <div
          style={{
            ...overlay,
            backgroundImage:
              'linear-gradient(90deg, #121518 42%, rgba(18, 21, 24, .92) 48%, rgba(18, 21, 24, 0) 65%)',
          }}
        />
      )}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: 508,
          marginLeft: 68,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 19 }}>
          <img
            src={pngData(logo)}
            width={home ? 112 : 88}
            height={home ? 112 : 88}
            alt=""
          />
          {!home && (
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: '#e9d9cd',
                wordBreak: 'break-word',
              }}
            >
              {project
                ? profile.displayName + ' / ' + labels.projects
                : profile.displayName}
            </div>
          )}
        </div>
        <div
          style={{
            fontSize: headingSize,
            letterSpacing: '-0.04em',
            lineHeight: 1.04,
            fontWeight: 700,
            marginTop: 25,
            wordBreak: 'break-word',
          }}
        >
          {heading}
        </div>
        <div
          style={{
            fontSize: subtitle.length > 42 ? 28 : 34,
            lineHeight: 1.25,
            color: '#ff955c',
            marginTop: 24,
            wordBreak: 'break-word',
          }}
        >
          {subtitle}
        </div>
      </div>
    </div>,
    {
      ...cardSize,
      fonts: [
        { name: 'Plex', data: regular, weight: 400 },
        { name: 'Plex', data: bold, weight: 700 },
      ],
      headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' },
    },
  );
}
