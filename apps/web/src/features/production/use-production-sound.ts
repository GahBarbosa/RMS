"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { productionAlerts, type ProductionItem } from "./production-rules";
const subscribe = (listener: () => void) => { window.addEventListener("storage", listener); window.addEventListener("rms-production-sound", listener); return () => { window.removeEventListener("storage", listener); window.removeEventListener("rms-production-sound", listener); }; };
function isMuted(key: string) { try { return localStorage.getItem(key) === "muted"; } catch { return false; } }
function play(context: AudioContext, cancellation: boolean, delay = 0) {
  const tones = cancellation ? [440, 330, 220] : [660, 880];
  tones.forEach((frequency, index) => {
    const oscillator = context.createOscillator(), gain = context.createGain();
    const start = context.currentTime + delay + index * .18;
    oscillator.type = cancellation ? "triangle" : "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(.16, start + .015);
    gain.gain.exponentialRampToValueAtTime(.001, start + .16);
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(start); oscillator.stop(start + .18);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  });
}
export function useProductionSound(area: string, items: ProductionItem[], loaded: boolean) {
  const key = `rms-production-sound:${area}:v1`;
  const muted = useSyncExternalStore(subscribe, () => isMuted(key), () => false);
  const fallbackMute = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const previous = useRef<ProductionItem[] | null>(null);
  const [ready, setReady] = useState(false);
  async function unlock() {
    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
      await context.resume();
      setReady(context.state === "running");
    } catch { setReady(false); }
  }
  useEffect(() => {
    const unlockOnTouch = () => { if (!isMuted(key) && !fallbackMute.current) void unlock(); };
    document.addEventListener("pointerdown", unlockOnTouch);
    document.addEventListener("keydown", unlockOnTouch);
    return () => { document.removeEventListener("pointerdown", unlockOnTouch); document.removeEventListener("keydown", unlockOnTouch); const context = audio.current; audio.current = null; if (context && context.state !== "closed") void context.close(); };
  }, [key]);
  useEffect(() => {
    if (!loaded) return;
    const alerts = productionAlerts(previous.current, items);
    previous.current = items;
    const context = audio.current;
    if (muted || fallbackMute.current || !context || context.state !== "running") return;
    if (alerts.cancellation) play(context, true);
    if (alerts.newOrder) play(context, false, alerts.cancellation ? .65 : 0);
  }, [items, loaded, muted]);
  const [temporaryMuted, setTemporaryMuted] = useState(false);
  function toggle() {
    const next = ready && !muted && !fallbackMute.current;
    try { localStorage.setItem(key, next ? "muted" : "enabled"); fallbackMute.current = false; setTemporaryMuted(false); window.dispatchEvent(new Event("rms-production-sound")); } catch { fallbackMute.current = next; setTemporaryMuted(next); }
    if (!next) void unlock();
  }
  return { muted: muted || temporaryMuted, ready, toggle };
}
