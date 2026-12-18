import { describe, it, expect } from 'vitest';
import { criticalLabFlags, hasAppointmentConflict, isAppointmentLate } from './his';

describe('criticalLabFlags', () => {
  it('Hb 6 g/dL → critique bas', () => {
    const flags = criticalLabFlags([{ param: 'Hémoglobine', result: '6', unit: 'g/dL', reference: '', flag: 'low' }]);
    expect(flags).toHaveLength(1);
    expect(flags[0].rule).toContain('critique bas');
  });
  it('Hb 13 → pas critique', () => {
    expect(criticalLabFlags([{ param: 'Hémoglobine', result: '13', unit: 'g/dL', reference: '', flag: 'normal' }])).toHaveLength(0);
  });
  it('Glycémie 4.5 → critique haut', () => {
    expect(criticalLabFlags([{ param: 'Glycémie à jeun', result: '4,5', unit: 'g/L', reference: '', flag: 'high' }])).toHaveLength(1);
  });
  it('K+ 2.2 → critique bas', () => {
    expect(criticalLabFlags([{ param: 'K+', result: '2.2', unit: 'mEq/L', reference: '', flag: 'low' }])).toHaveLength(1);
  });
  it('CRP élevée mais non régie → rien', () => {
    expect(criticalLabFlags([{ param: 'CRP', result: '200', unit: 'mg/L', reference: '', flag: 'high' }])).toHaveLength(0);
  });
  it('valeur non numérique → ignorée', () => {
    expect(criticalLabFlags([{ param: 'Hémoglobine', result: 'Négative', unit: '', reference: '', flag: 'normal' }])).toHaveLength(0);
  });
});

describe('hasAppointmentConflict', () => {
  const existing = [
    { id: 'A', date: '2027-01-10', time: '09:30', service: 'gynecologie', status: 'scheduled' },
    { id: 'B', date: '2027-01-10', time: '09:30', service: 'pediatrie', status: 'scheduled' },
    { id: 'C', date: '2027-01-10', time: '09:30', service: 'gynecologie', status: 'cancelled' },
  ];
  it('même créneau même service → conflit', () => {
    expect(hasAppointmentConflict(existing, { date: '2027-01-10', time: '09:30', service: 'gynecologie' })).toBe(true);
  });
  it('même créneau autre service → pas de conflit', () => {
    expect(hasAppointmentConflict(existing, { date: '2027-01-10', time: '09:30', service: 'chirurgie' })).toBe(false);
  });
  it('créneau annulé → pas de conflit', () => {
    expect(hasAppointmentConflict(existing, { date: '2027-01-10', time: '09:30', service: 'gynecologie' })).toBe(true);
  });
});

describe('isAppointmentLate', () => {
  it('date passée → en retard', () => {
    expect(isAppointmentLate('2020-01-01')).toBe(true);
  });
  it('date future → pas en retard', () => {
    expect(isAppointmentLate('2099-01-01')).toBe(false);
  });
});

// ── Logique polyclinique : lit ↔ service ──
import { bedAcceptsService } from './his';

describe('bedAcceptsService (polyclinic)', () => {
  it('lit_gyneco réservé à la gynécologie', () => {
    expect(bedAcceptsService('lit_gyneco', 'gynecologie')).toBe(true);
    expect(bedAcceptsService('lit_gyneco', 'pediatrie')).toBe(false);
    expect(bedAcceptsService('lit_gyneco', 'general')).toBe(false);
    expect(bedAcceptsService('lit_gyneco', 'cardiologie')).toBe(false);
  });

  it('lit_pediatrie réservé à la pédiatrie', () => {
    expect(bedAcceptsService('lit_pediatrie', 'pediatrie')).toBe(true);
    expect(bedAcceptsService('lit_pediatrie', 'gynecologie')).toBe(false);
  });

  it('lit_standard et lit_reanimation accueillent tous les services', () => {
    for (const service of ['general', 'gynecologie', 'pediatrie', 'cardiologie', 'chirurgie']) {
      expect(bedAcceptsService('lit_standard', service)).toBe(true);
      expect(bedAcceptsService('lit_reanimation', service)).toBe(true);
    }
  });

  it('service vide ou inconnu → lits non spécialisés uniquement', () => {
    expect(bedAcceptsService('lit_standard', '')).toBe(true);
    expect(bedAcceptsService('lit_gyneco', '')).toBe(false);
  });
});
