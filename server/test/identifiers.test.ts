import { describe, expect, it } from 'vitest';
import { gstinMatchesPan, isValidGstin, isValidPan, isValidUdyam } from '../src/engine/identifiers.js';

describe('identifier format checks (FR6, T6)', () => {
  it('PAN', () => {
    expect(isValidPan('ABCDE1234F')).toBe(true);
    expect(isValidPan(' abcde1234f ')).toBe(true);
    expect(isValidPan('ABCD1234F')).toBe(false);
    expect(isValidPan('ABCDE12345')).toBe(false);
  });

  it('GSTIN', () => {
    expect(isValidGstin('27ABCDE1234F1Z5')).toBe(true);
    expect(isValidGstin('27ABCDE1234F1X5')).toBe(false);
    expect(isValidGstin('ABCDE1234F')).toBe(false);
    expect(gstinMatchesPan('27ABCDE1234F1Z5', 'ABCDE1234F')).toBe(true);
    expect(gstinMatchesPan('27ABCDE1234F1Z5', 'ZZZZZ9999Z')).toBe(false);
  });

  it('Udyam', () => {
    expect(isValidUdyam('UDYAM-MH-01-0001234')).toBe(true);
    expect(isValidUdyam('UDYAM-MH-1-0001234')).toBe(false);
    expect(isValidUdyam('MH-01-0001234')).toBe(false);
  });
});
