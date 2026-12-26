import { useEffect, useRef, useState } from 'react';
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

// A short switch click, synthesized only after the visitor enables audio.
export function useSwitchSound() {
  const audio = useRef<AudioContext | null>(null);
  const [enabled, setEnabled] = useState(false);
  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );
  function click(active = enabled) {
    if (!active || typeof AudioContext === 'undefined') return;
    const context = (audio.current ??= new AudioContext());
    if (context.state === 'suspended') void context.resume();
    const osc = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, start);
    osc.frequency.exponentialRampToValueAtTime(180, start + 0.042);
    gain.gain.setValueAtTime(0.046, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.052);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + 0.055);
  }
  return {
    enabled,
    click,
    toggle: () => {
      if (!enabled) click(true);
      setEnabled(!enabled);
    },
  };
}
