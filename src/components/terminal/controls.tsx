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

type Cue = 'study' | 'switch' | 'open' | 'purr';

function createRoom() {
  const context = new AudioContext();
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
    source.loop = cue === 'study';
    const level = { study: 0.8, open: 0.68, switch: 0.68, purr: 0.85 }[cue];
    if (source.loop) {
      // Skip the MP3 encoder padding around the crossfaded 23.8-second loop.
      source.loopStart = buffer.duration > 23.82 ? 1105 / 48000 : 0;
      source.loopEnd = source.loopStart + 23.8;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(level, context.currentTime + 1.2);
    } else gain.gain.value = level;
    source.connect(gain).connect(context.destination);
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
      await Promise.all([
        play('open'),
        play('study'),
        load('switch'),
        load('purr'),
      ]);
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
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(
    () => () => {
      room.current?.close();
      room.current = null;
    },
    [],
  );
  const play = useCallback((cue: Exclude<Cue, 'study'>) => {
    void room.current?.play(cue).catch(() => {});
  }, []);
  async function toggle() {
    if (room.current) {
      room.current.close();
      room.current = null;
      setEnabled(false);
      return;
    }
    setFailed(false);
    let active;
    try {
      active = createRoom();
      room.current = active;
      setEnabled(true);
      await active.start();
    } catch {
      if (active && room.current !== active) return;
      active?.close();
      room.current = null;
      setEnabled(false);
      setFailed(true);
    }
  }
  return { enabled, failed, toggle, play };
}
