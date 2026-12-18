// Generated from src/game/seating.ts by scripts/sync-engine.mjs. Do not edit.
/**
 * Seat math for the round table.
 *
 * Seats are numbered 0..total-1 in turn order. Every phone rotates the table so its own
 * player sits at the bottom; the others follow clockwise in real turn order.
 */

export type Direction = 1 | -1;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;

/** 0 = you, 1 = the player after you (clockwise), and so on. */
export function relativeSeat(seat: number, mySeat: number, total: number): number {
  return (seat - mySeat + total) % total;
}

/** The seat that plays `steps` turns after `seat` in the current direction. */
export function nextSeat(seat: number, dir: Direction, total: number, steps = 1): number {
  return (((seat + dir * steps) % total) + total) % total;
}

/** Angle in radians in screen coordinates (y grows downwards), so π/2 is the bottom. */
export function seatAngle(relative: number, total: number): number {
  return Math.PI / 2 + relative * ((2 * Math.PI) / total);
}

export type Oval = { cx: number; cy: number; rx: number; ry: number };

/** Centre point of a seat on the oval. */
export function seatPoint(relative: number, total: number, oval: Oval): { x: number; y: number } {
  const a = seatAngle(relative, total);
  return { x: oval.cx + oval.rx * Math.cos(a), y: oval.cy + oval.ry * Math.sin(a) };
}

/** Avatars shrink as the table fills up. */
export function avatarSizeFor(total: number): number {
  if (total <= 4) return 58;
  if (total <= 6) return 50;
  if (total <= 8) return 44;
  return 38;
}
