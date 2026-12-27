import { useCallback, useEffect, useRef, useState } from 'react';
import type { Profile } from '@/lib/content';

export function LocalTime({ profile }: { profile: Profile }) {
  const [time, setTime] = useState('--:--');
  useEffect(() => {
    const format = Intl.DateTimeFormat('en-GB', {
      timeZone: profile.timeZone,
      hour: '2-digit',
      minute: '2-digit',
    });
    const update = () => setTime(format.format(Date.now()));
    update();
    const timer = setInterval(update, 10000);
    return () => clearInterval(timer);
  }, [profile.timeZone]);
  return (
    <span className="local-time">
      <span className="status-light" />
      <span className="city">{profile.city}</span> <time>{time}</time>
    </span>
  );
}

type Cue = 'wind' | 'page' | 'purr';

const defaults = { ambience: 65, effects: 65, enabled: false };
type Mix = typeof defaults;
const storageKey = 'sw-sound-v1';
function createRoom(mix: Mix) {
  const context = new AudioContext();
  const ambience = context.createGain(),
    effects = context.createGain();
  ambience.connect(context.destination);
  effects.connect(context.destination);
  ambience.gain.value = mix.ambience / 100;
  effects.gain.value = mix.effects / 100;
  const controller = new AbortController();
  const buffers = new Map<Cue, Promise<AudioBuffer>>();
  const playing = new Map<Cue, AudioBufferSourceNode>();
  function load(cue: Cue) {
    const existing = buffers.get(cue);
    if (existing) return existing;
    const buffer = fetch('/audio/' + cue + '.mp3', {
      signal: controller.signal,
    })
      .then((response) => response.arrayBuffer())
      .then((data) => context.decodeAudioData(data));
    buffers.set(cue, buffer);
    return buffer;
  }
  async function play(cue: Cue) {
    const buffer = await load(cue);
    if (controller.signal.aborted) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = cue === 'wind';
    const level = { wind: 1, page: 0.85, purr: 1 }[cue];
    if (source.loop) {
      // Skip the MP3 encoder padding around the crossfaded 22.8-second loop.
      source.loopStart = buffer.duration > 22.82 ? 1105 / 48000 : 0;
      source.loopEnd = source.loopStart + 22.8;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(level, context.currentTime + 0.25);
    } else gain.gain.value = level;
    source.connect(gain).connect(source.loop ? ambience : effects);
    playing.get(cue)?.stop();
    playing.set(cue, source);
    source.start();
  }
  function visibility() {
    if (document.hidden) void context.suspend();
    else void context.resume();
  }
  document.addEventListener('visibilitychange', visibility);
  return {
    async start() {
      await context.resume();
      await Promise.all([play('wind'), load('page'), load('purr')]);
    },
    adjust(value: Mix) {
      ambience.gain.setTargetAtTime(
        value.ambience / 100,
        context.currentTime,
        0.015,
      );
      effects.gain.setTargetAtTime(
        value.effects / 100,
        context.currentTime,
        0.015,
      );
    },
    play,
    close() {
      controller.abort();
      document.removeEventListener('visibilitychange', visibility);
      void context.close();
    },
  };
}

export function useRoomSound() {
  const room = useRef<ReturnType<typeof createRoom> | null>(null);
  const [mix, setMix] = useState(defaults);
  const [activeSound, setActiveSound] = useState(false);
  const [failed, setFailed] = useState(false);
  const start = useCallback(async (value: Mix) => {
    if (room.current) return;
    setFailed(false);
    let active;
    try {
      active = createRoom(value);
      room.current = active;
      setActiveSound(true);
      await active.start();
    } catch {
      if (active && room.current !== active) return;
      active?.close();
      room.current = null;
      setMix((old) => ({ ...old, enabled: false }));
      setActiveSound(false);
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
        if (
          typeof saved?.enabled === 'boolean' &&
          [saved.ambience, saved.effects].every(
            (n) => Number.isInteger(n) && n >= 0 && n <= 100,
          )
        )
          setMix(saved);
      } catch {
        /* Storage is optional. */
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      room.current?.close();
      room.current = null;
    };
  }, []);
  useEffect(() => {
    if (!mix.enabled || room.current) return;
    // Browsers may require a fresh gesture after navigation.
    const resume = (event: Event) => {
      if (
        event.target instanceof Element &&
        event.target.closest('.sound-mixer')
      )
        return;
      void start(mix);
    };
    window.addEventListener('pointerdown', resume, true);
    window.addEventListener('keydown', resume, true);
    return () => {
      window.removeEventListener('pointerdown', resume, true);
      window.removeEventListener('keydown', resume, true);
    };
  }, [mix, start]);
  function update(value: Mix) {
    setMix(value);
    try {
      localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* Private browsing. */
    }
    if (!value.enabled) {
      setActiveSound(false);
      room.current?.close();
      room.current = null;
    } else if (room.current) room.current.adjust(value);
    else void start(value);
  }
  const play = useCallback((cue: 'page' | 'purr') => {
    void room.current?.play(cue).catch(() => {});
  }, []);
  return {
    mix,
    enabled: activeSound,
    failed,
    play,
    toggle: () =>
      update({
        ...mix,
        enabled: !activeSound,
        ...(!activeSound && !mix.ambience && !mix.effects
          ? { ambience: defaults.ambience, effects: defaults.effects }
          : {}),
      }),
    adjust: (channel: 'ambience' | 'effects', level: number) =>
      update({
        ...mix,
        [channel]: level,
        enabled:
          level > 0 ||
          (activeSound &&
            mix[channel === 'effects' ? 'ambience' : 'effects'] > 0),
      }),
  };
}
