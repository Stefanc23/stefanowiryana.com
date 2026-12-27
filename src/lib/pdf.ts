import 'server-only';

import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import type { Portfolio, ResumeSection } from './content';

const regular = join(
  process.cwd(),
  'node_modules/@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-Regular.woff',
);
const bold = join(
  process.cwd(),
  'node_modules/@ibm/plex-sans/fonts/complete/woff/IBMPlexSans-Bold.woff',
);
const serif = join(
  process.cwd(),
  'node_modules/@ibm/plex-serif/fonts/complete/woff/IBMPlexSerif-Bold.woff',
);
const ink = '#182331';
const gray = '#465769';

type Block = {
  title?: string;
  description?: string;
  body: string;
  bullets?: string[];
  link?: string;
};

function blocks(section: ResumeSection, data: Portfolio): Block[] {
  const { profile, career, projects, resume } = data;
  switch (section.source) {
    case 'summary':
      return [{ body: resume.summary || profile.bio }];
    case 'skills':
    case 'interests':
      return [
        {
          body:
            resume[section.source] ?? profile[section.source].join('   ·   '),
        },
      ];
    case 'career':
      return career
        .filter((role) => role.inResume)
        .map((role) => ({
          title: role.resumeCopy?.title ?? role.role + '  /  ' + role.company,
          description:
            role.resumeCopy?.description ??
            [role.period, role.location, role.type]
              .filter(Boolean)
              .join('    ·    '),
          body: role.resumeCopy?.body ?? role.summary,
          bullets: role.resumeCopy?.bullets ?? role.highlights,
        }));
    case 'projects':
      return projects
        .filter((project) => project.inResume)
        .map((project) => ({
          title:
            project.resumeCopy?.title ?? project.title + '  /  ' + project.year,
          description:
            project.resumeCopy?.description ?? project.stack.join('   ·   '),
          body: project.resumeCopy?.body ?? project.summary,
          link: project.link,
        }));
    case 'custom':
      return [{ body: section.body }];
  }
}

// The same document renderer powers public downloads and private previews.
// PDFKit handles line breaking for long, editor-authored paragraphs.
export async function renderPdf(data: Portfolio) {
  const { resume, profile } = data;
  const name = resume.name || profile.name;
  const heading = resume.headline || profile.role;
  const classic = resume.style === 'classic';
  const compact = resume.style === 'compact';
  const editorial = resume.style === 'editorial';
  const accent = resume.color;
  const margin = compact ? 32 : classic ? 48 : 42;
  const size = resume.size;
  const doc = new PDFDocument({
    size: resume.paper,
    bufferPages: true,
    margin,
    font: regular,
    info: { Title: name + ' — ' + heading, Author: name, Subject: 'Résumé' },
  });
  const parts: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (part: Buffer) => parts.push(part));
    doc.once('end', () => resolve(Buffer.concat(parts)));
    doc.once('error', reject);
  });
  doc.registerFont('body', regular);
  doc.registerFont('bold', bold);
  doc.registerFont('display', classic || editorial ? serif : bold);

  const width = doc.page.width - 2 * margin;
  const bodyGap = size * (compact ? 0.04 : 0.18);
  const style = (font: string, pt: number, color: string) =>
    doc.font(font).fontSize(pt).fillColor(color);
  const gap = (amount: number) => {
    doc.y += amount;
  };
  const reserve = (height: number) => {
    if (doc.y > margin && doc.y + height > doc.page.height - margin)
      doc.addPage();
  };
  const rule = (y: number, color: string, thickness: number) =>
    doc.rect(margin, y, width, thickness).fill(color);
  const headingAlignment = classic ? 'center' : 'left';
  if (editorial) {
    doc.on('pageAdded', () => doc.rect(0, 0, 9, doc.page.height).fill(accent));
    doc.rect(0, 0, 9, doc.page.height).fill(accent);
  } else if (!classic && !compact) {
    doc.rect(margin, margin, 41, 4).fill(accent);
    gap(10);
  }
  style(
    'display',
    compact ? 21 : editorial ? 31 : classic ? 27 : 28,
    editorial ? accent : ink,
  ).text(name, margin, doc.y, {
    width,
    align: headingAlignment,
  });
  style('body', 14, accent).text(heading, margin, doc.y, {
    width,
    align: headingAlignment,
  });
  gap(6);

  const links = [
    { text: profile.location, url: '' },
    ...(resume.showContact
      ? [
          { text: profile.email, url: 'mailto:' + profile.email },
          { text: profile.linkedin ? 'LinkedIn' : '', url: profile.linkedin },
          { text: profile.github ? 'GitHub' : '', url: profile.github },
        ]
      : []),
  ].filter((item) => item.text);
  style('body', size - 0.3, gray);
  const separator = '    ·    ';
  const linkWidth = doc.widthOfString(
    links.map((item) => item.text).join(separator),
  );
  let x = classic ? margin + Math.max(0, (width - linkWidth) / 2) : margin;
  for (const item of links) {
    const length = doc.widthOfString(item.text);
    if (x + length > margin + width + 0.01 && x > margin) {
      gap(doc.currentLineHeight() + 3);
      x = margin;
    }
    const y = doc.y;
    const link = item.url || undefined;
    if (length > width) {
      doc.text(item.text, margin, y, { width, link });
      x = margin;
    } else {
      if (x > margin && item !== links[0]) {
        doc.text(separator, x - doc.widthOfString(separator), y, {
          lineBreak: false,
        });
      }
      doc.text(item.text, x, y, {
        lineBreak: false,
        link,
        underline: Boolean(link),
      });
      x += length + doc.widthOfString(separator);
    }
  }
  gap(doc.currentLineHeight() + 5);
  if (classic || compact) rule(doc.y + 4, accent, 1);

  function blockHeight(block: Block) {
    let h = 0;
    if (block.title)
      h +=
        style('bold', size + 1, ink).heightOfString(block.title, { width }) + 1;
    if (block.description)
      h +=
        style('body', size - 0.7, gray).heightOfString(block.description, {
          width,
        }) + 3;
    h += style('body', size, gray).heightOfString(block.body, {
      width,
      lineGap: bodyGap,
    });
    for (const item of block.bullets ?? [])
      h +=
        doc.heightOfString('•  ' + item, {
          width: width - 10,
          lineGap: bodyGap,
        }) + 1;
    return h;
  }

  for (const section of resume.sections) {
    if (!section.visible) continue;
    const items = blocks(section, data).filter(
      (item) => item.body.trim() || item.title || item.bullets?.length,
    );
    if (!items.length) continue;
    const title =
      classic || editorial ? section.title : section.title.toUpperCase();
    const fontSize = editorial ? size + 4 : classic ? size + 3 : size + 0.4;
    const tracking = classic || editorial ? 0 : 1.1;
    const headerHeight = style('display', fontSize, accent).heightOfString(
      title,
      { width, characterSpacing: tracking },
    );
    reserve(25 + headerHeight + Math.min(blockHeight(items[0]), 230));
    if (doc.y !== margin) gap(compact ? 8 : 12);
    style('display', fontSize, accent).text(title, margin, doc.y, {
      width,
      characterSpacing: tracking,
    });
    if (resume.style === 'modern') rule(doc.y + 2, '#ccd2d5', 0.65);
    gap(compact ? 2 : classic || editorial ? 5 : 9);
    for (const [index, block] of items.entries()) {
      if (index > 0) {
        reserve(10 + Math.min(blockHeight(block), 300));
        if (doc.y !== margin) gap(compact ? 5 : 9);
      }
      if (block.title) {
        style('bold', size + 1, ink).text(block.title, margin, doc.y, {
          width,
          link: block.link || undefined,
        });
        gap(1);
      }
      if (block.description) {
        style('body', size - 0.7, gray).text(block.description, margin, doc.y, {
          width,
        });
        gap(3);
      }
      style('body', size, ink).text(block.body, margin, doc.y, {
        width,
        lineGap: bodyGap,
      });
      for (const bullet of block.bullets ?? []) {
        gap(1);
        doc.text('•  ' + bullet, margin + 10, doc.y, {
          width: width - 10,
          lineGap: bodyGap,
        });
      }
    }
  }

  const { count } = doc.bufferedPageRange();
  if (count > 1) {
    for (let i = 0; i < count; i++) {
      doc.switchToPage(i);
      const page = i + 1 + ' / ' + count;
      style('body', 9, gray).text(
        page,
        margin + width - doc.widthOfString(page),
        doc.page.height - 28,
        { lineBreak: false },
      );
    }
  }
  doc.end();
  return finished;
}

export async function pdfResponse(data: Portfolio, inline = false) {
  const bytes = await renderPdf(data);
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(bytes.length),
      'Content-Disposition':
        (inline ? 'inline' : 'attachment') +
        '; filename="' +
        data.resume.filename +
        '"',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
