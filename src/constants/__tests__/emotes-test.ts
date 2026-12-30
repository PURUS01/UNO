import { describe, expect, it } from '@jest/globals';

import { AllEmotes, cleanEmotes, DefaultEmotes, WHEEL_SIZE } from '@/constants/emotes';

describe('emotes', () => {
  it('has unique ids and names, and every emote has poses', () => {
    const ids = AllEmotes.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(AllEmotes.map((e) => e.name)).size).toBe(ids.length);
    for (const e of AllEmotes) {
      expect(e.poses.length).toBeGreaterThan(0);
      expect(e.step).toBeGreaterThan(0);
    }
  });

  it('has more emotes than fit on the wheel', () => {
    expect(AllEmotes.length).toBeGreaterThan(WHEEL_SIZE);
  });

  it('has a full default wheel of known emotes', () => {
    expect(DefaultEmotes).toHaveLength(WHEEL_SIZE);
    expect(cleanEmotes(DefaultEmotes)).toEqual(DefaultEmotes);
  });

  it('cleans saved wheels', () => {
    expect(cleanEmotes('nope')).toEqual([]);
    expect(cleanEmotes(['wave', 'HACK', 7, 'wave', 'dab'])).toEqual(['wave', 'dab']);
    expect(cleanEmotes(AllEmotes.map((e) => e.id))).toHaveLength(WHEEL_SIZE);
  });
});
