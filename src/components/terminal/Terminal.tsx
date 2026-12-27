'use client';

import { preload } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BriefcaseBusiness,
  ChevronRight,
  CornerDownLeft,
  ExternalLink,
  FileText,
  Folder,
  Maximize,
  Minimize,
  Pause,
  Play,
  UserRound,
  Volume2,
  VolumeX,
  X,
  Box,
  RectangleHorizontal,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { ScreenContent } from '@/lib/content';
import { locate, panels } from '@/lib/routes';

import { LocalTime, useRoomSound } from './controls';
import { Contacts, previewPath, ScreenLink } from './links';
import { ReadingPanel } from './ReadingPanel';
import { SectionPager } from './SectionPager';
import { portraitSource } from './portrait';
import { Study } from './Study';
import { Emberwing } from './Emberwing';
import { Silk } from './Silk';
import { Graphics, useSceneMode } from './scene-mode';

const icons = {
  profile: UserRound,
  career: BriefcaseBusiness,
  projects: Folder,
  resume: FileText,
};
function ViewButton({
  simple = false,
  onClick,
}: {
  simple?: boolean;
  onClick: () => void;
}) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setCompact(true), 1000);
    return () => window.clearTimeout(timer);
  }, []);
  const label = simple ? 'Scene view' : 'Simple view';
  return (
    <button
      className={simple ? 'restore-scene' : 'view-preference'}
      data-compact={compact}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {simple ? <Box /> : <RectangleHorizontal />}
      <span>{label}</span>
    </button>
  );
}

const shortcuts = [...panels, 'resume'] as const;

function Menu({
  content,
  preview,
}: {
  content: ScreenContent;
  preview: boolean;
}) {
  const warmPortrait = () => {
    if (!preview && content.profile.photo)
      preload(portraitSource(content.profile.photo), { as: 'image' });
  };
  return (
    <nav aria-label="Main menu" className="menu">
      {shortcuts.map((item) => {
        const Icon = icons[item];
        const inner = (
          <>
            <ChevronRight aria-hidden className="pointer" strokeWidth={2.6} />
            <Icon aria-hidden className="item-icon" />
            <span>{content.labels[item]}</span>
            {item === 'resume' && (
              <ExternalLink aria-hidden className="down-icon" />
            )}
          </>
        );
        return item === 'resume' ? (
          <a
            key={item}
            href={preview ? '/api/studio/pdf' : '/resume'}
            aria-label={'Preview ' + content.labels.resume + ' (PDF, new tab)'}
            target="_blank"
            rel="noopener noreferrer"
          >
            {inner}
          </a>
        ) : (
          <ScreenLink
            key={item}
            href={'/' + item}
            onPointerEnter={item === 'profile' ? warmPortrait : undefined}
            onFocus={item === 'profile' ? warmPortrait : undefined}
          >
            {inner}
          </ScreenLink>
        );
      })}
    </nav>
  );
}

function Home({
  content,
  preview,
}: {
  content: ScreenContent;
  preview: boolean;
}) {
  const { profile } = content;
  return (
    <section className="home-view" aria-labelledby="home-title">
      <div className="intro">
        <h1
          id="home-title"
          className={profile.displayName.length > 19 ? 'long-name' : ''}
        >
          {profile.displayName}
        </h1>
        <p>
          {profile.role === 'Security Solution Engineer' ? (
            <>
              <span
                className="role-reveal"
                onPointerMove={({
                  currentTarget,
                  clientX,
                  clientY,
                  pointerType,
                }) => {
                  if (pointerType === 'touch') return;
                  const rect = currentTarget.getBoundingClientRect();
                  currentTarget.style.setProperty(
                    '--reveal-x',
                    clientX - rect.left + 'px',
                  );
                  currentTarget.style.setProperty(
                    '--reveal-y',
                    clientY - rect.top + 'px',
                  );
                  currentTarget.dataset.revealing = 'true';
                }}
                onPointerLeave={({ currentTarget }) =>
                  delete currentTarget.dataset.revealing
                }
              >
                <span className="role-prefix">Security Solution</span>
                <span aria-hidden="true" className="role-alternate">
                  Gen AI Prompt
                </span>
              </span>{' '}
              Engineer
            </>
          ) : (
            profile.role
          )}
        </p>
        <Menu content={content} preview={preview} />
      </div>
    </section>
  );
}

function Welcome({
  content,
  open,
}: {
  content: ScreenContent;
  open: () => void;
}) {
  return (
    <button
      type="button"
      className="welcome"
      onClick={open}
      aria-label="Open portfolio"
    >
      <span className="welcome-bar">
        <Image src="/logo.png" width={128} height={128} alt="" />
        <LocalTime profile={content.profile} />
      </span>
      <span className="welcome-text">
        <strong>{content.profile.displayName}</strong>
        <span>{content.profile.role}</span>
      </span>
      <span className="enter-label">
        Open portfolio <ArrowRight aria-hidden />
      </span>
    </button>
  );
}

export function Terminal({ content }: { content: ScreenContent }) {
  const path = usePathname();
  const preview = path.startsWith(previewPath);
  const pathname = preview ? path.slice(previewPath.length) || '/' : path;
  const { panel, parent, title, project } = locate(pathname, content);
  const [zoom, setExpanded] = useState(false);
  const view = useSceneMode();
  const expanded = view.simple || zoom;
  const [paused, setPaused] = useState(false);
  const sound = useRoomSound();
  const play = sound.play;
  const screen = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const portrait = useRef<HTMLImageElement | null>(null);
  const photo = portraitSource(content.profile.photo);
  useEffect(() => {
    if (!photo || preview) return;
    // Defer the decode until the room can paint. Keep it warm across panel remounts.
    function warm() {
      const image = new window.Image();
      image.fetchPriority = 'low';
      image.src = photo;
      portrait.current = image;
      void image.decode().catch(() => {
        if (portrait.current === image) portrait.current = null;
      });
    }
    const idle = typeof requestIdleCallback === 'function';
    const id = idle
      ? requestIdleCallback(warm, { timeout: 1200 })
      : window.setTimeout(warm, 400);
    return () => {
      if (idle) cancelIdleCallback(id);
      else window.clearTimeout(id);
      portrait.current = null;
    };
  }, [photo, preview]);
  const previous = useRef(pathname);
  const previousProject = useRef('');
  const expandedBefore = useRef(false);

  useEffect(() => {
    if (expandedBefore.current !== expanded && !panel) {
      screen.current
        ?.querySelector<HTMLElement>(expanded ? '.menu a' : '.welcome')
        ?.focus({ preventScroll: true });
    }
    expandedBefore.current = expanded;
  }, [expanded, panel]);

  useEffect(() => {
    if (preview) document.title = 'Preview / ' + title;
    const node = screen.current;
    if (previous.current !== pathname && node) {
      play('page');
      const last = previous.current.split('/')[1];
      const backToList =
        panel === 'projects' && !project && previousProject.current;
      const next = backToList
        ? node.querySelector<HTMLElement>(
            '[data-slug="' + previousProject.current + '"]',
          )
        : panel
          ? node.querySelector<HTMLElement>('[data-reading]')
          : node.querySelector<HTMLElement>('.menu a[href$="/' + last + '"]');
      next?.focus({ preventScroll: true });
      if (backToList) next?.scrollIntoView({ block: 'nearest' });
      previous.current = pathname;
    }
    previousProject.current = project?.slug || '';
  }, [panel, project, pathname, title, preview, play]);

  useEffect(() => {
    const root = screen.current;
    function keydown(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement) return;
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        !root
      )
        return;
      if (event.key === 'Escape') {
        event.preventDefault();
        if (panel) root.querySelector<HTMLElement>('[data-back]')?.click();
        else if (expanded) setExpanded(false);
        return;
      }
      if (panel) return;
      const welcome = root.querySelector<HTMLButtonElement>('.welcome');
      if (welcome?.offsetWidth) {
        if (event.key === 'Enter' && document.activeElement === document.body)
          welcome.click();
        return;
      }
      const links = Array.from(
        root.querySelectorAll<HTMLAnchorElement>('.menu a'),
      );
      const current = links.findIndex(
        (link) => link === document.activeElement,
      );
      const forward = ['ArrowDown', 'ArrowRight'].includes(event.key);
      const backward = ['ArrowUp', 'ArrowLeft'].includes(event.key);
      if (forward || backward) {
        event.preventDefault();
        const index =
          (Math.max(0, current) + (forward ? 1 : -1) + links.length) %
          links.length;
        links[index]?.focus({ preventScroll: true });
      } else if (
        event.key === 'Enter' &&
        document.activeElement === document.body
      ) {
        event.preventDefault();
        links[0]?.click();
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [panel, expanded]);

  return (
    <Graphics.Provider
      value={{ enabled: view.mode === 'scene', failed: view.failed }}
    >
      <main
        className="terminal"
        data-reading-mode={Boolean(panel)}
        data-expanded={expanded}
        data-mode={view.mode}
        data-simple={view.simple}
        data-paused={paused}
        onClickCapture={(e) => {
          const target = e.target as Element;
          if (target.closest('.pet')) play('purr');
          else if (
            target.closest(
              '.menu a[target],.welcome,.expand,.view-preference,.restore-scene',
            )
          )
            play('page');
          if (
            panel &&
            !expanded &&
            target.closest('a')?.getAttribute('href') ===
              (preview ? previewPath : '/') &&
            getComputedStyle(e.currentTarget)
              .getPropertyValue('--device')
              .trim() !== 'desktop'
          )
            setExpanded(true);
        }}
      >
        {!expanded && !panel && <ViewButton onClick={view.toggle} />}
        {view.message && (
          <div className="view-notice" role="status">
            3D is unavailable in this browser. You can still explore the full
            portfolio here.
          </div>
        )}
        <div className="machine">
          {!view.simple && <Study paused={paused} />}
          {!view.simple && (
            <Emberwing focused={Boolean(panel) || expanded} paused={paused} />
          )}
          <div
            className="screen"
            ref={screen}
            onTouchStart={(event) => {
              swipe.current = null;
              if (event.touches.length !== 1 || (panel ? !project : !expanded))
                return;
              const target = event.target as Element;
              if (
                !target.closest('.home-view, .reader') ||
                target.closest('button, input, canvas, .case-art')
              )
                return;
              if (
                getComputedStyle(event.currentTarget)
                  .getPropertyValue('--device')
                  .trim() === 'desktop'
              )
                return;
              const touch = event.touches[0];
              swipe.current = { x: touch.clientX, y: touch.clientY };
            }}
            onTouchCancel={() => {
              swipe.current = null;
            }}
            onTouchEnd={(event) => {
              const from = swipe.current;
              swipe.current = null;
              if (!from || event.touches.length) return;
              const touch = event.changedTouches[0];
              const x = touch.clientX - from.x,
                y = touch.clientY - from.y;
              const root = event.currentTarget;
              const horizontal = Math.abs(x) > Math.max(54, Math.abs(y) * 1.6);
              if (panel) {
                if (horizontal && x > 0)
                  root.querySelector<HTMLElement>('[data-back]')?.click();
                return;
              }
              const items = Array.from(
                root.querySelectorAll<HTMLAnchorElement>('.menu a'),
              );
              if (!items.length) return;
              const index = Math.max(
                0,
                items.findIndex((item) => item === document.activeElement),
              );
              if (Math.abs(y) > Math.max(38, Math.abs(x) * 1.6)) {
                items[
                  (index + (y < 0 ? 1 : -1) + items.length) % items.length
                ].focus({ preventScroll: true });
              } else if (horizontal && x < 0) {
                const row =
                  (event.target as Element).closest<HTMLAnchorElement>(
                    '.menu a',
                  ) ?? items[index];
                if (!row.target) row.click();
                else row.focus({ preventScroll: true });
              }
            }}
          >
            {!panel && <Silk paused={paused} />}
            {!expanded && !panel && (
              <>
                <Welcome content={content} open={() => setExpanded(true)} />
                <button
                  className="scene-motion"
                  onClick={() => setPaused((v) => !v)}
                  aria-label={paused ? 'Play motion' : 'Pause motion'}
                >
                  {paused ? <Play /> : <Pause />}
                </button>
              </>
            )}
            <header className="system-bar">
              <ScreenLink href="/" className="brand" aria-label="Home">
                <Image
                  src="/logo.png"
                  width={128}
                  height={128}
                  alt=""
                  preload
                />
              </ScreenLink>
              {preview && (
                <Link
                  href="/studio"
                  title="Return to Studio"
                  className="draft-badge"
                >
                  Draft
                </Link>
              )}
              {panel && (
                <nav className="tabs" aria-label="Portfolio">
                  {panels.map((key) => (
                    <ScreenLink
                      key={key}
                      href={'/' + key}
                      aria-current={key === panel ? 'page' : undefined}
                    >
                      {content.labels[key]}
                    </ScreenLink>
                  ))}
                </nav>
              )}
              <div className="system-tools">
                <LocalTime profile={content.profile} />
                <div className="sound-mixer">
                  <button
                    title={
                      sound.failed
                        ? 'Audio unavailable. Click to retry'
                        : sound.enabled
                          ? 'Mute ambience and effects'
                          : 'Enable ambience and effects'
                    }
                    onClick={sound.toggle}
                    aria-pressed={sound.enabled}
                    aria-label="Sound"
                  >
                    {sound.enabled ? <Volume2 /> : <VolumeX />}
                  </button>
                  <div className="volume-panel">
                    {(['ambience', 'effects'] as const).map((channel) => (
                      <label key={channel}>
                        {channel === 'ambience' ? 'Ambience' : 'Sound effects'}
                        <span>{sound.mix[channel]}%</span>
                        <input
                          type="range"
                          aria-label={
                            channel === 'ambience'
                              ? 'Ambience'
                              : 'Sound effects'
                          }
                          value={sound.mix[channel]}
                          onChange={(event) =>
                            sound.adjust(channel, event.target.valueAsNumber)
                          }
                        />
                      </label>
                    ))}
                  </div>
                </div>
                {!view.simple && (
                  <button
                    className="motion"
                    onClick={() => setPaused((v) => !v)}
                    aria-label={paused ? 'Play motion' : 'Pause motion'}
                    title={paused ? 'Play motion' : 'Pause motion'}
                  >
                    {paused ? <Play /> : <Pause />}
                  </button>
                )}
                {view.simple ? (
                  <div className="scene-slot">
                    <ViewButton
                      simple
                      onClick={() => {
                        setExpanded(false);
                        view.toggle();
                      }}
                    />
                  </div>
                ) : (
                  <button
                    className="expand"
                    aria-label={expanded ? 'Restore display' : 'Expand display'}
                    title={expanded ? 'Restore display' : 'Expand display'}
                    onClick={() => setExpanded((v) => !v)}
                  >
                    {expanded ? <Minimize /> : <Maximize />}
                  </button>
                )}
                {panel && (
                  <ScreenLink
                    href="/"
                    className="close"
                    title="Close"
                    aria-label="Close section"
                  >
                    <X />
                  </ScreenLink>
                )}
              </div>
            </header>
            {panel && !project ? (
              <SectionPager
                content={content}
                panel={panel}
                paused={paused}
                key={pathname}
              />
            ) : panel ? (
              <ReadingPanel
                content={content}
                panel={panel}
                project={project}
                paused={paused}
                key={pathname}
              />
            ) : (
              <Home content={content} preview={preview} />
            )}
            <footer className="status-bar">
              {panel ? (
                <ScreenLink href={parent} className="back" data-back>
                  <ArrowLeft />{' '}
                  {project ? content.labels.projects : 'Back to menu'}{' '}
                  <kbd>esc</kbd>
                </ScreenLink>
              ) : (
                <>
                  <div className="key-hints" aria-hidden>
                    <kbd>
                      <ArrowUp />
                    </kbd>
                    <kbd>
                      <ArrowDown />
                    </kbd>{' '}
                    Navigate
                    <kbd>
                      <CornerDownLeft />
                    </kbd>{' '}
                    Open
                  </div>
                  <span className="mobile-hint">
                    {content.profile.location}
                  </span>
                </>
              )}
              <Contacts profile={content.profile} />
            </footer>
          </div>
        </div>
      </main>
    </Graphics.Provider>
  );
}
