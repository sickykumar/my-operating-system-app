import { describe, it, expect } from 'vitest';
import windowsHello from '../electron/windowsHello.js';

describe('windowsHello PIN hashing', () => {
  it('hashes and verifies matching PINs using scrypt + timingSafeEqual', () => {
    const stored = windowsHello.hashPin('987654');
    expect(stored).toContain(':');
    expect(windowsHello.verifyPinHash('987654', stored)).toBe(true);
    expect(windowsHello.verifyPinHash('111111', stored)).toBe(false);
  });

  it('rejects malformed or empty stored hashes safely', () => {
    expect(windowsHello.verifyPinHash('1234', null)).toBe(false);
    expect(windowsHello.verifyPinHash('1234', 'invalidhash')).toBe(false);
  });
});
