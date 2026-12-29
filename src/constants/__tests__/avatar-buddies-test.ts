import { describe, expect, it } from '@jest/globals';

import { AvatarBuddies, buddyFor } from '@/constants/avatar-buddies';
import { AllAvatarColors } from '@/constants/theme';

describe('avatar buddies', () => {
  it('each buddy has its own color, which the server accepts', () => {
    const colors = AvatarBuddies.map((b) => b.color.toLowerCase());
    expect(new Set(colors).size).toBe(colors.length);
    for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('no buddy color is also a plain avatar color (that player would turn into a buddy)', () => {
    const plain = new Set(AllAvatarColors.map((c) => c.toLowerCase()));
    for (const b of AvatarBuddies) expect(plain.has(b.color.toLowerCase())).toBe(false);
  });

  it('finds a buddy from a saved color in any letter case', () => {
    expect(buddyFor('#f0a35e')?.name).toBe('Puppy');
    expect(buddyFor('#F0A35E')?.emoji).toBe('🐶');
    expect(buddyFor(AllAvatarColors[0])).toBeUndefined();
  });
});
