import { describe, expect, it } from 'vitest';
import { checkZoneBranches, DEFAULT_SETTINGS, hoursSummary, openingStatus, rulesFor, telHref, validateSettings, type HoursSettings } from './settings';

// Morocco is UTC+1 (Africa/Casablanca) outside Ramadan; these dates are outside Ramadan 2026.
const at = (iso: string) => new Date(iso);
const hours: HoursSettings = {
  days: [
    { closed: true, open: '11:00', close: '23:00' }, // Sun
    { closed: false, open: '11:00', close: '23:00' }, // Mon
    { closed: false, open: '11:00', close: '23:00' },
    { closed: false, open: '11:00', close: '23:00' },
    { closed: false, open: '11:00', close: '23:00' },
    { closed: false, open: '11:00', close: '01:00' }, // Fri → Sat 01:00
    { closed: false, open: '12:00', close: '23:00' }, // Sat
  ],
};

describe('openingStatus', () => {
  it('is open during the day and closed before opening', () => {
    expect(openingStatus(hours, at('2026-11-30T12:00:00Z')).open).toBe(true); // Mon 13:00
    const early = openingStatus(hours, at('2026-11-30T08:00:00Z')); // Mon 09:00
    expect(early).toEqual({ open: false, label: 'Closed — opens today at 11:00 AM' });
  });

  it('keeps a late Friday open after midnight', () => {
    expect(openingStatus(hours, at('2026-12-04T23:30:00Z')).open).toBe(true); // Sat 00:30
    expect(openingStatus(hours, at('2026-12-05T00:30:00Z')).open).toBe(false); // Sat 01:30
  });

  it('skips closed days when saying when it next opens', () => {
    // Sat 23:30 → Sunday closed → Monday
    expect(openingStatus(hours, at('2026-12-05T22:30:00Z')).label).toBe('Closed — opens Monday at 11:00 AM');
  });
});

describe('hoursSummary', () => {
  it('groups days with the same hours, Monday first', () => {
    expect(hoursSummary(hours)[0]).toEqual({ days: 'Mon – Thu', time: '11:00 AM – 11:00 PM' });
    expect(hoursSummary(hours).at(-1)).toEqual({ days: 'Sun', time: 'Closed' });
  });
});

describe('validateSettings', () => {
  it('rejects bad contact details', () => {
    const r = validateSettings('contact', { phone: '12', email: 'x', instagram: 'instagram.com/x' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(3);
  });

  it('normalises delivery zones and gives them ids', () => {
    const r = validateSettings('delivery', {
      enabled: true,
      freeThreshold: 20000,
      etaMinutes: 40,
      zones: [{ name: 'Maârif', fee: 1500, minOrder: 5000, branchId: 'main' }],
    });
    expect(r.ok && r.value.zones[0]).toEqual({ id: 'z-maarif', name: 'Maârif', fee: 1500, minOrder: 5000, branchId: 'main', active: true });
  });

  it('rejects impossible hours and duplicate promo codes', () => {
    expect(validateSettings('hours', { days: [{ open: '25:00', close: '23:00' }] }).ok).toBe(false);
    const promos = validateSettings('promos', { codes: [{ code: 'HELLO', percent: 10 }, { code: 'hello', percent: 5 }] });
    expect(promos.ok).toBe(false);
  });

  it('flags zones whose branch was removed', () => {
    const zones = { ...DEFAULT_SETTINGS.delivery, zones: [{ id: 'z', name: 'Z', fee: 0, minOrder: 0, branchId: 'gone', active: true }] };
    expect(checkZoneBranches(zones, DEFAULT_SETTINGS.branches)).toHaveLength(1);
  });
});

describe('rulesFor / telHref', () => {
  it('uses the zone fee and minimum', () => {
    const r = rulesFor(DEFAULT_SETTINGS, { fee: 2000, minOrder: 8000 }, null);
    expect(r).toMatchObject({ deliveryFee: 2000, minOrder: 8000, promos: [] });
  });

  it('turns Moroccan numbers into international tel: links', () => {
    expect(telHref('06 25 21 84 43')).toBe('tel:+212625218443');
  });
});
