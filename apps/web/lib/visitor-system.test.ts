import { describe, expect, it } from 'vitest';
import { installerFor, systemFrom } from './visitor-system';

const SAFARI_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

describe('systemFrom', () => {
  it.each([
    ['a Mac', SAFARI_MAC, 0, 'mac'],
    ['an iPad asking for desktop pages', SAFARI_MAC, 5, 'phone'],
    ['Windows with a touch screen', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0', 10, 'windows'],
    ['Ubuntu', 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 0, 'linux'],
    ['Android, which also says Linux', 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0 Mobile Safari/537.36', 5, 'phone'],
    ['an iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148', 5, 'phone'],
    ['something else', 'curl/8', 0, 'unknown'],
  ])('recognises %s', (_, userAgent, touchPoints, expected) => {
    expect(systemFrom(userAgent, touchPoints)).toBe(expected);
  });
});

describe('installerFor', () => {
  it('offers a Mac with Intel nothing, because there is no version for it', () => {
    expect(installerFor({ system: 'mac', intel: false })).toBe('mac-arm64');
    expect(installerFor({ system: 'mac', intel: true })).toBeNull();
  });
  it('offers nothing for phones', () => {
    expect(installerFor({ system: 'phone', intel: false })).toBeNull();
  });
});
