import { createHash } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from '@playwright/test';
import { seed } from '../src/lib/seed';

const [project] = seed.projects;
const projectPath = `/projects/${project.slug}`;
const { profile, career, projects, resume } = seed.labels;
const main = (page: Page) => page.getByRole('main');
const menu = (page: Page) =>
  page.getByRole('navigation', { name: 'Main menu' });
const welcome = (page: Page) =>
  page.getByRole('button', { name: 'Open portfolio' });
const sceneView = (page: Page) =>
  page.getByRole('button', { name: 'Scene view' });
const simpleView = (page: Page) =>
  page.getByRole('button', { name: 'Simple view' });
const rotate = (page: Page) =>
  page.getByRole('button', { name: 'Rotate 3D illustration' });

async function expectStaticProjectArt(page: Page) {
  await expect(rotate(page)).toHaveCount(0);
  const still = page.locator('.case-art img');
  await expect(still).toBeVisible();
  await expect(still).toHaveAttribute(
    'src',
    `/art/models/${project.visual}.webp`,
  );
  await expect
    .poll(() => still.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
}

async function openScene(page: Page) {
  await page.goto('/');
  await expect(main(page)).toHaveAttribute('data-mode', 'scene');
  await expect(simpleView(page)).toBeVisible();
}

test.describe('wide browser with touch and no hover', () => {
  test.use({ hasTouch: true, viewport: { width: 1568, height: 636 } });
  test('uses the desk and switches to the handheld scene at tablet size', async ({
    page,
  }) => {
    await openScene(page);
    const device = () =>
      main(page).evaluate((el) =>
        getComputedStyle(el).getPropertyValue('--device').trim(),
      );
    for (const [width, height] of [
      [1568, 636],
      [1280, 520],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await expect.poll(device).toBe('desktop');
      await expect(menu(page)).toBeVisible();
      await expect(welcome(page)).toBeHidden();
    }
    await page.setViewportSize({ width: 1194, height: 834 });
    await expect.poll(device).toBe('horizontal');
    await expect(welcome(page)).toBeVisible();
    await page.setViewportSize({ width: 1568, height: 636 });
    await expect.poll(device).toBe('desktop');
    await expect(menu(page)).toBeVisible();
  });
});

async function expectFullScreenMenu(page: Page) {
  await expect(menu(page)).toBeVisible();
  await expect(welcome(page)).toBeHidden();
  await expect
    .poll(async () => {
      const viewport = page.viewportSize()!;
      const bounds = await main(page).locator('.screen').boundingBox();
      return (
        bounds &&
        [bounds.x, bounds.y, bounds.width, bounds.height].every(
          (value, index) =>
            Math.abs(value - [0, 0, viewport.width, viewport.height][index]) <=
            1,
        )
      );
    })
    .toBe(true);
}

async function faultWebGL(
  page: Page,
  fault: 'missing' | 'throwing' | 'model-throw' | 'silk-throw',
) {
  await page.addInitScript((failure) => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      writable: true,
      value(this: HTMLCanvasElement, context: string, options?: unknown) {
        const affected =
          failure === 'model-throw'
            ? this.closest('.model')
            : failure === 'silk-throw'
              ? this.matches('.silk')
              : true;
        if (context === 'webgl2' && affected) {
          if (failure === 'missing') return null;
          throw new Error('WebGL2 context creation failed');
        }
        return Reflect.apply(getContext, this, [context, options]);
      },
    });
  }, fault);
}

test('desktop keyboard opens the menu, moves focus and returns with Escape', async ({
  page,
}) => {
  await openScene(page);
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/profile');
  await expect(page.getByRole('region', { name: profile })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
  const profileLink = menu(page).getByRole('link', { name: profile });
  const careerLink = menu(page).getByRole('link', { name: career });
  const projectsLink = menu(page).getByRole('link', { name: projects });
  await expect(profileLink).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(
    menu(page).getByRole('link', { name: `Preview ${resume} (PDF, new tab)` }),
  ).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(profileLink).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(careerLink).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(projectsLink).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(careerLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/career');
  await expect(page.getByRole('region', { name: career })).toBeFocused();
  await expect(
    page.getByRole('heading', { name: career, level: 1 }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
  await expect(careerLink).toBeFocused();
});

test('project navigation preserves history and restores focus to the originating row', async ({
  page,
}) => {
  await openScene(page);
  await menu(page).getByRole('link', { name: projects }).click();
  const projectRow = page.getByRole('link', {
    name: new RegExp(project.title),
  });
  await projectRow.click();
  await expect(page).toHaveURL(projectPath);
  await expect(page.getByRole('region', { name: project.title })).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL('/projects');
  await expect(projectRow).toBeFocused();
  await page.goForward();
  await expect(page).toHaveURL(projectPath);
  await expect(
    page.getByRole('heading', { name: project.title, level: 1 }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/projects');
  await expect(projectRow).toBeFocused();
});

test('previews a PDF in a new tab and exposes sound, motion and display controls', async ({
  page,
}) => {
  await openScene(page);
  await page.getByRole('button', { name: 'Pause motion' }).click();
  await expect(main(page)).toHaveAttribute('data-paused', 'true');
  const companion = page.locator('.companion');
  await page.locator('.pet').click();
  await expect(companion).toHaveAttribute('data-state', 'petted');
  await expect(companion).toHaveAttribute('data-state', 'resting');
  await expect(main(page)).toHaveAttribute('data-paused', 'true');
  await page.getByRole('button', { name: 'Play motion' }).click();
  await expect(main(page)).toHaveAttribute('data-paused', 'false');

  const sound = page.getByRole('button', { name: 'Sound', exact: true });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');

  const [preview] = await Promise.all([
    page.context().waitForEvent('page'),
    menu(page)
      .getByRole('link', { name: `Preview ${resume} (PDF, new tab)` })
      .click(),
  ]);
  await expect(preview).toHaveURL(/\/resume$/);
  const pdf = await page.request.get('/resume');
  expect(pdf.headers()['content-disposition']).toBe(
    `inline; filename="${seed.resume.filename}"`,
  );
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
  await preview.close();
  await page.getByRole('button', { name: 'Expand display' }).click();
  await expect(page.locator('.companion')).toHaveAttribute(
    'data-perch',
    'monitor',
    { timeout: 15000 },
  );
  await expect(menu(page)).toBeVisible();
  const sky = page.locator('.environment canvas');
  const frame = () => sky.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const initial = await frame();
  await expect.poll(async () => (await frame()) !== initial).toBe(true);
  await page.getByRole('button', { name: 'Restore display' }).click();
  await expect(main(page)).toHaveAttribute('data-expanded', 'false');
  await expect(page.locator('.companion')).toHaveAttribute(
    'data-perch',
    'desk',
    { timeout: 15000 },
  );
});

test('the upper-right simplified view opens a full-screen menu and persists until restored', async ({
  page,
}) => {
  await openScene(page);
  const bounds = await simpleView(page).boundingBox();
  expect(bounds?.x).toBeGreaterThan(page.viewportSize()!.width / 2);
  expect(bounds?.y).toBeLessThan(page.viewportSize()!.height / 4);
  await simpleView(page).click();
  await expect(main(page)).toHaveAttribute('data-mode', 'simple');
  await expectFullScreenMenu(page);
  await page.reload();
  await expect(main(page)).toHaveAttribute('data-mode', 'simple');
  await expectFullScreenMenu(page);

  await menu(page).getByRole('link', { name: projects }).click();
  await page.getByRole('link', { name: new RegExp(project.title) }).click();
  await expect(
    page.getByRole('heading', { name: project.title, level: 1 }),
  ).toBeVisible();
  await expectStaticProjectArt(page);
  await page.getByRole('link', { name: 'Home' }).click();
  await sceneView(page).click();
  await expect(simpleView(page)).toBeVisible();
  await page.reload();
  await expect(main(page)).toHaveAttribute('data-mode', 'scene');
});

test.describe('GPU-free screenshot', () => {
  test.use({ userAgent: 'Mozilla/5.0 HeadlessChrome/134.0 Vercel-Screenshot' });
  test('shows the static room and functional menu', async ({ page }) => {
    await faultWebGL(page, 'missing');
    await page.goto('/');
    await expect(main(page)).toHaveAttribute('data-mode', 'preview');
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('.environment')).toHaveCSS(
      'background-image',
      /study.webp/,
    );
    await expect
      .poll(() =>
        page
          .locator('.companion')
          .evaluate((el) => getComputedStyle(el, '::before').backgroundImage),
      )
      .toContain('emberwing-rest.webp');
    expect(
      await page
        .locator('.companion')
        .evaluate((el) => getComputedStyle(el, '::before').visibility),
    ).toBe('visible');
  });
});

test.describe('ordinary browser without graphics', () => {
  test.use({ userAgent: devices['Desktop Chrome'].userAgent });
  for (const fault of ['missing', 'throwing'] as const) {
    test(`the full-screen portfolio remains usable with ${fault} WebGL2`, async ({
      page,
    }) => {
      await faultWebGL(page, fault);
      await page.goto('/');
      await expect(main(page)).toHaveAttribute('data-mode', 'unsupported');
      await expectFullScreenMenu(page);
      await expect(page.locator('.silk')).not.toHaveAttribute(
        'data-ready',
        'true',
      );
      await expect(page.locator('.silk')).toHaveCSS(
        'background-image',
        /silk\.webp/,
      );
      await sceneView(page).click();
      await expect(page.getByRole('status')).toContainText('3D is unavailable');
      await expectFullScreenMenu(page);
      await menu(page).getByRole('link', { name: profile }).click();
      await expect(page).toHaveURL('/profile');
      await expect(
        page.getByRole('heading', { name: seed.profile.name, level: 1 }),
      ).toBeVisible();
    });
  }
});
test('an unavailable character mesh opens the full-screen menu', async ({
  page,
}) => {
  await page.route('**/art/emberwing.glb', (route) =>
    route.fulfill({ status: 503 }),
  );
  await page.goto('/');
  await expect(main(page)).toHaveAttribute('data-mode', 'unsupported', {
    timeout: 15000,
  });
  await expectFullScreenMenu(page);
  await expect(page.locator('.companion')).toHaveCount(0);
});

test('a direct project link stays readable when its 3D canvas fails to initialize', async ({
  page,
}) => {
  await faultWebGL(page, 'model-throw');
  await page.goto(projectPath);
  await expect(main(page)).toHaveAttribute('data-mode', 'unsupported');
  await expect(
    page.getByRole('heading', { name: project.title, level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(project.summary, { exact: true })).toBeVisible();
  await expectStaticProjectArt(page);
});

test('a failed silk context leaves the full-screen menu and static silk in place', async ({
  page,
}) => {
  await faultWebGL(page, 'silk-throw');
  await page.goto('/');
  await expect(main(page)).toHaveAttribute('data-mode', 'unsupported');
  await expectFullScreenMenu(page);
  await expect(page.locator('.silk')).not.toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.silk')).toHaveCSS(
    'background-image',
    /silk\.webp/,
  );
});

test('a project stays readable after loss of its running WebGL context', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(projectPath);
  const model = rotate(page);
  await expect(model).toBeEnabled({ timeout: 15_000 });
  const lost = await model
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) => {
      const extension = canvas
        .getContext('webgl2')
        ?.getExtension('WEBGL_lose_context');
      extension?.loseContext();
      return Boolean(extension);
    });
  expect(lost).toBe(true);
  await expect(main(page)).toHaveAttribute('data-mode', 'unsupported');
  await expectStaticProjectArt(page);
  await expect(
    page.getByRole('heading', { name: project.title, level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(project.summary, { exact: true })).toBeVisible();
});

test('an exception in a running model frame switches to the static project art', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(projectPath);
  const model = rotate(page);
  await expect(model).toBeEnabled({ timeout: 15_000 });
  await model.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const context = canvas.getContext('webgl2')!;
    const fail = () => {
      throw new Error('Project illustration draw failed');
    };
    context.drawElements = fail;
    context.drawArrays = fail;
  });
  await model.press('ArrowRight');
  await expect(main(page)).toHaveAttribute('data-mode', 'unsupported');
  await expectStaticProjectArt(page);
});

function renderedImage(canvas: Locator) {
  return canvas
    .evaluate((node: HTMLCanvasElement) => node.toDataURL())
    .then((image) => createHash('sha256').update(image).digest('hex'));
}

async function retainModelFrames(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      writable: true,
      value(this: HTMLCanvasElement, context: string, options?: object) {
        // Retain the model framebuffer so we can compare it independently of focus and hover styling.
        const settings =
          context === 'webgl2' && this.closest('.model')
            ? { ...options, preserveDrawingBuffer: true }
            : options;
        return Reflect.apply(getContext, this, [context, settings]);
      },
    });
  });
}

test('each featured model has a reversible action distinct from drag rotation', async ({
  page,
}) => {
  test.setTimeout(90000);
  await retainModelFrames(page);
  const labels = [
    'Show study',
    'Scan print',
    'Extend tray',
    'Run workflow',
    'Build heart',
  ];
  expect(seed.projects).toHaveLength(labels.length);
  for (const [i, entry] of seed.projects.entries()) {
    await page.goto('/projects/' + entry.slug);
    const button = rotate(page);
    await expect(button).toBeEnabled({ timeout: 15000 });
    const action = page.locator('.model-action');
    await expect(action).toHaveText(labels[i]);
    const canvas = button.locator('canvas');
    const resting = await renderedImage(canvas);
    await button.click();
    await expect(action).not.toHaveText(labels[i]);
    await expect.poll(() => renderedImage(canvas)).not.toBe(resting);
    await action.press('Enter');
    await expect.poll(() => renderedImage(canvas)).toBe(resting);
    await button.dragTo(button, {
      sourcePosition: { x: 30, y: 60 },
      targetPosition: { x: 95, y: 60 },
    });
    await expect(action).toHaveText(labels[i]);
    await expect.poll(() => renderedImage(canvas)).not.toBe(resting);
  }
});

test('the deep-linked project model renders manual rotation with reduced motion', async ({
  page,
}) => {
  await retainModelFrames(page);
  await page.goto(projectPath);
  await expect(
    page.getByRole('heading', { name: project.title, level: 1 }),
  ).toBeVisible();
  const model = rotate(page);
  await expect(model).toBeEnabled({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeHidden();
  const canvas = model.locator('canvas');
  const still = await renderedImage(canvas);
  expect(await renderedImage(canvas)).toBe(still);
  await model.press('ArrowRight');
  await expect.poll(() => renderedImage(canvas)).not.toBe(still);
  const rotated = await renderedImage(canvas);
  await model.click();
  await expect.poll(() => renderedImage(canvas)).not.toBe(rotated);
  await model.press('Home');
  await expect.poll(() => renderedImage(canvas)).toBe(still);
});

test('Emberwing rests until woken and responds to a held stroke', async ({
  page,
}) => {
  await openScene(page);
  const companion = main(page).locator('.companion');
  await expect(companion).toHaveAttribute('data-state', 'resting', {
    timeout: 15_000,
  });
  await page.getByRole('button', { name: 'Wake Emberwing' }).click();
  await expect(companion).toHaveAttribute('data-state', 'awake');
  const pet = page.getByRole('button', { name: 'Pet Emberwing' });
  const bounds = await pet.boundingBox();
  expect(bounds).not.toBeNull();
  const { x, y, width, height } = bounds!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 10, y + height / 2, { steps: 4 });
  await expect(companion).toHaveAttribute('data-state', 'petted');
  await page.mouse.up();
});

test('Emberwing can wake automatically after a quiet interval', async ({
  page,
}) => {
  await page.clock.install();
  await openScene(page);
  const companion = main(page).locator('.companion');
  await expect(companion).toHaveAttribute('data-state', 'resting', {
    timeout: 15_000,
  });
  await page.clock.fastForward(39_000);
  await expect(companion).toHaveAttribute('data-state', 'awake');
});

for (const device of [
  'Pixel 7',
  'Pixel 7 landscape',
  'iPad Mini',
  'iPad Mini landscape',
] as const) {
  test.describe(device, () => {
    const { viewport, deviceScaleFactor, isMobile, hasTouch, userAgent } =
      devices[device];
    test.use({
      viewport,
      deviceScaleFactor,
      isMobile,
      hasTouch,
      userAgent,
      reducedMotion: 'reduce',
    });

    test('swipes between sections, tracks a held drag and cancels a short swipe', async ({
      page,
    }) => {
      await openScene(page);
      await welcome(page).tap();
      const client = await page.context().newCDPSession(page);
      async function swipe(
        from: Locator,
        dx: number,
        dy: number,
        checkDrag = false,
      ) {
        const box = (await from.boundingBox())!;
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        });
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x + dx, y: y + dy }],
        });
        if (checkDrag) {
          const track = page.locator('.section-track');
          await expect(
            page.locator('.section-neighbor .profile-view'),
          ).toHaveCount(1);
          await expect
            .poll(async () => Math.round((await track.boundingBox())!.x))
            .toBeCloseTo(dx, -1);
          await expect(page).toHaveURL('/career');
        }
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchEnd',
          touchPoints: [],
        });
      }
      await expect(menu(page)).toBeVisible();
      const row = (name: string) => menu(page).getByRole('link', { name });
      await swipe(row(profile), 0, -64);
      await expect(row(career)).toBeFocused();
      const section = async (path: string, name: string) => {
        await expect(page).toHaveURL(path);
        await expect(
          page.getByRole('region', { name, exact: true }),
        ).toBeFocused();
      };
      await swipe(row(career), -88, 0);
      await section('/career', career);
      const reader = page.locator('.section-track > .reading .reader');
      await swipe(reader, 30, 1, true);
      await expect(page.locator('.section-neighbor')).toHaveCount(0);
      await section('/career', career);
      await swipe(reader, 100, 4, true);
      await section('/profile', profile);
      await expect(page.locator('.portrait img')).toHaveJSProperty(
        'complete',
        true,
      );
      await swipe(reader, -110, 5);
      await section('/career', career);
      await swipe(reader, -110, 3);
      await section('/projects', projects);
      await swipe(reader, 110, 2);
      await section('/career', career);
      await page.locator('[data-back]').tap();
      await expect(menu(page)).toBeVisible();
      await expect(row(career)).toBeFocused();
    });

    test('opens the handheld menu with touch', async ({ page }) => {
      await openScene(page);
      await expect(menu(page)).toBeHidden();
      await expect(welcome(page)).toBeVisible();
      await welcome(page).tap();
      await expect(menu(page)).toBeVisible();
      await menu(page).getByRole('link', { name: projects }).tap();
      await expect(page).toHaveURL('/projects');
      await expect(
        page.getByRole('heading', { name: projects, level: 1 }),
      ).toBeVisible();
    });

    if (device === 'Pixel 7') {
      test('a direct profile link returns to the open menu', async ({
        page,
      }) => {
        await page.goto('/profile');
        await expect(main(page)).toHaveAttribute('data-mode', 'scene');
        await page.locator('[data-back]').tap();
        await expect(menu(page)).toBeVisible();
        await expect(welcome(page)).toBeHidden();
      });
      test('tap wakes and pets Emberwing with reduced motion', async ({
        page,
      }) => {
        await openScene(page);
        const companion = main(page).locator('.companion');
        await expect(companion).toHaveAttribute('data-state', 'resting', {
          timeout: 15_000,
        });
        await page.getByRole('button', { name: 'Wake Emberwing' }).tap();
        await expect(companion).toHaveAttribute('data-state', 'awake');
        await page.getByRole('button', { name: 'Pet Emberwing' }).tap();
        await expect(companion).toHaveAttribute('data-state', 'petted');
      });
    }
  });
}

test('public pages have no axe WCAG A/AA violations', async ({ page }) => {
  test.setTimeout(75_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const audit = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect
      .soft(
        violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map((node) => node.target),
        })),
        name,
      )
      .toEqual([]);
  };
  await openScene(page);
  await audit('Desktop menu');
  await simpleView(page).click();
  await expect(menu(page)).toBeVisible();
  await audit('Simplified menu');
  for (const path of ['/profile', '/career', '/projects', projectPath]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await audit(path);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('retains readable pages and working links', async ({ page }) => {
    await page.goto('/');
    await expectFullScreenMenu(page);
    await expect(
      page.getByRole('heading', { name: seed.profile.displayName, level: 1 }),
    ).toBeVisible();
    await menu(page).getByRole('link', { name: projects }).click();
    await page.getByRole('link', { name: new RegExp(project.title) }).click();
    await expect(page).toHaveURL(projectPath);
    await expect(
      page.getByRole('heading', { name: project.title, level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText(project.summary, { exact: true }),
    ).toBeVisible();
    await expectStaticProjectArt(page);
  });
});

test('keyboard focus wins over a parked pointer and LinkedIn opens the profile', async ({
  page,
}) => {
  await openScene(page);
  const links = menu(page).locator('a');
  await links.first().hover();
  await page.keyboard.press('ArrowDown');
  await expect(links.nth(1)).toBeFocused();
  await expect(links.nth(1)).toHaveCSS('outline-style', 'none');
  await expect(links.first().locator('.pointer')).toHaveCSS('opacity', '0');
  await expect(links.nth(1).locator('.pointer')).toHaveCSS('opacity', '1');
  const url = 'https://linkedin.com/in/stefanowiryana';
  await page.route(url, (route) => route.fulfill({ body: 'profile' }));
  await page.getByRole('link', { name: 'LinkedIn' }).click();
  await expect(page).toHaveURL(url);
});

test('view labels collapse and expand without shifting the toolbar', async ({
  page,
}) => {
  await openScene(page);
  for (const button of [simpleView(page), sceneView(page)]) {
    await page.mouse.move(10, 300);
    await expect(button).toBeVisible();
    const sound = page.getByRole('button', { name: 'Sound', exact: true });
    const x = (await sound.boundingBox())!.x;
    await expect
      .poll(async () => (await button.boundingBox())!.width)
      .toBeLessThan(55);
    await button.hover();
    await expect
      .poll(async () => (await button.boundingBox())!.width)
      .toBeGreaterThan(110);
    expect((await sound.boundingBox())!.x).toBeCloseTo(x, 1);
    await button.click();
  }
});

test('focused navigation plays one page turn per section change', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop && this.context.state === 'running')
        performance.mark('effect');
      return start.apply(this, args);
    };
  });
  await openScene(page);
  const sound = page.getByRole('button', { name: 'Sound', exact: true });
  await sound.click();
  await page.mouse.move(1, 1);
  const count = () =>
    page.evaluate(() => performance.getEntriesByName('effect').length);
  await menu(page).getByRole('link', { name: profile }).click();
  await expect.poll(count).toBe(1);
  const tabs = page.getByRole('navigation', { name: 'Portfolio' });
  await tabs.getByRole('link', { name: career }).click();
  await expect.poll(count).toBe(2);
  await tabs.getByRole('link', { name: projects }).press('Enter');
  await expect.poll(count).toBe(3);
  await page.keyboard.press('Escape');
  await expect.poll(count).toBe(4);
});
