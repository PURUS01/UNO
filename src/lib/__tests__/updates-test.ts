import { describe, expect, it } from '@jest/globals';

import { compareVersions, parseSums } from '@/lib/updates';

describe('parseSums', () => {
  const hash = 'A'.repeat(64);

  it('reads sha256sum lines, in either mode, as lowercase', () => {
    expect(parseSums(`${hash}  UNO.apk\n${'b'.repeat(64)} *other.apk\n`)).toEqual({
      'UNO.apk': 'a'.repeat(64),
      'other.apk': 'b'.repeat(64),
    });
  });

  it('ignores anything that is not a checksum line', () => {
    expect(parseSums(`not a sum\r\n${'c'.repeat(10)}  short.apk\r\n`)).toEqual({});
  });
});

describe('compareVersions', () => {
  it('finds the newer version', () => {
    expect(compareVersions('1.0.1', '1.0.0')).toBeGreaterThan(0);
    expect(compareVersions('1.2.0', '1.10.0')).toBeLessThan(0);
    expect(compareVersions('2.0.0', '1.9.9')).toBeGreaterThan(0);
  });

  it('treats equal versions and a "v" prefix as the same', () => {
    expect(compareVersions('v1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.0', '1.0.0')).toBe(0);
  });
});
