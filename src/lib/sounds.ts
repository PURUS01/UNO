import * as Speech from 'expo-speech';

import { kv } from '@/lib/platform/kv';

const KEY = 'sounds';

/** Whether the game speaks announcements like "Thadz, UNO!". On unless the player turned it off. */
export function soundsOn(): boolean {
  try {
    return kv.get(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundsOn(on: boolean): void {
  try {
    kv.set(KEY, on ? 'on' : 'off');
  } catch {
    // Not saved; the switch still works until the app restarts.
  }
  if (!on) Speech.stop().catch(() => {});
}

/** Says that a player is down to one card: "Thadz, UNO!", or just "UNO!" for yourself. */
export function announceUno(name: string | null): void {
  if (!soundsOn()) return;
  try {
    Speech.stop().catch(() => {});
    Speech.speak(name ? `${name}, UNO!` : 'UNO!', { rate: 1.05, pitch: 1.15 });
  } catch {
    // Speech is a bonus; never let it break the game.
  }
}
