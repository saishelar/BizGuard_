import { describe, expect, it } from 'vitest';
import { isServiceUnavailable } from '../src/middleware/errors.js';

describe('outage detection for the 503 page', () => {
  it('treats unreachable Supabase or database as unavailable', () => {
    expect(isServiceUnavailable({ message: 'TypeError: fetch failed', details: 'Error: connect ECONNREFUSED 127.0.0.1:54321' })).toBe(true);
    expect(isServiceUnavailable(new TypeError('fetch failed'))).toBe(true);
    expect(isServiceUnavailable({ code: 'PGRST001', message: 'Database client error' })).toBe(true);
  });

  it('leaves ordinary errors as 500', () => {
    expect(isServiceUnavailable(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isServiceUnavailable({ code: '23505', message: 'duplicate key value' })).toBe(false);
    expect(isServiceUnavailable({ code: 'PGRST116', message: 'no rows' })).toBe(false);
    expect(isServiceUnavailable(null)).toBe(false);
  });
});
