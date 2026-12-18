import { describe, it, expect } from 'vitest';
import { hasShiftConflict, coverageForDate, monthSummary, weekDates, isWeekend } from './planning';
import type { GardeLike } from './planning';

const g = (over: Partial<GardeLike>): GardeLike => ({
  id: 'GRD-x', staffId: 'S1', staffName: 'Dr A', role: 'sage_femme',
  date: '2026-12-01', shift: 'jour', status: 'planifie', ...over,
});

describe('hasShiftConflict', () => {
  it('aucun conflit sur jour libre', () => {
    expect(hasShiftConflict([g({})], { staffId: 'S2', date: '2026-12-01', shift: 'nuit' })).toBe(false);
    expect(hasShiftConflict([g({})], { staffId: 'S1', date: '2026-12-02', shift: 'nuit' })).toBe(false);
  });

  it('conflit même staff même jour même shift', () => {
    expect(hasShiftConflict([g({})], { staffId: 'S1', date: '2026-12-01', shift: 'jour' })).toBe(true);
  });

  it('garde 24 h couvre jour ET nuit', () => {
    const h24 = [g({ shift: 'garde_24h' })];
    expect(hasShiftConflict(h24, { staffId: 'S1', date: '2026-12-01', shift: 'jour' })).toBe(true);
    expect(hasShiftConflict(h24, { staffId: 'S1', date: '2026-12-01', shift: 'nuit' })).toBe(true);
    expect(hasShiftConflict(h24, { staffId: 'S1', date: '2026-12-01', shift: 'garde_24h' })).toBe(true);
    // un autre staff peut prendre la nuit
    expect(hasShiftConflict(h24, { staffId: 'S2', date: '2026-12-01', shift: 'nuit' })).toBe(false);
  });

  it('jour + nuit le même jour = autorisé si pas de 24h', () => {
    const two = [g({ shift: 'jour' }), g({ id: 'GRD-y', shift: 'nuit' })];
    expect(hasShiftConflict(two, { staffId: 'S1', date: '2026-12-01', shift: 'garde_24h' })).toBe(true);
  });

  it('absence non comptée comme conflit', () => {
    expect(hasShiftConflict([g({ status: 'absent' })], { staffId: 'S1', date: '2026-12-01', shift: 'jour' })).toBe(false);
  });
});

describe('coverageForDate', () => {
  it('compte les rôles par shift', () => {
    const cov = coverageForDate([
      g({ staffId: 'S1', role: 'sage_femme', shift: 'jour' }),
      g({ staffId: 'S2', role: 'sage_femme', shift: 'nuit' }),
      g({ staffId: 'S3', role: 'medecin', shift: 'nuit' }),
      g({ staffId: 'S4', role: 'infirmier', shift: 'garde_24h' }),
    ], '2026-12-01');
    expect(cov.jour.sage_femme).toBe(1);
    expect(cov.nuit.sage_femme).toBe(1);
    expect(cov.nuit.medecin).toBe(1);
    // la garde 24 h infirmier couvre jour + nuit
    expect(cov.jour.infirmier).toBe(1);
    expect(cov.nuit.infirmier).toBe(1);
    expect(cov.alarmes).toEqual([]);
  });

  it('alarme : nuit sans sage-femme', () => {
    const cov = coverageForDate([g({ role: 'medecin', shift: 'nuit' })], '2026-12-01');
    expect(cov.alarmes.some(a => a.includes('Nuit sans sage-femme'))).toBe(true);
  });

  it('alarme : aucun médecin sur le jour', () => {
    const cov = coverageForDate([g({ role: 'sage_femme', shift: 'jour' })], '2026-12-01');
    expect(cov.alarmes.some(a => a.includes('Aucun médecin'))).toBe(true);
  });

  it('les absents ne comptent pas dans la couverture', () => {
    const cov = coverageForDate([g({ status: 'absent', shift: 'nuit' })], '2026-12-01');
    expect(cov.nuit.sage_femme).toBe(0);
    expect(cov.alarmes.length).toBeGreaterThan(0);
  });
});

describe('monthSummary', () => {
  it('agrège par staff et filtre le mois', () => {
    const summary = monthSummary([
      g({ shift: 'jour', date: '2026-12-01' }),
      g({ id: '2', shift: 'nuit', date: '2026-12-05', status: 'effectue' }),
      g({ id: '3', shift: 'garde_24h', date: '2026-12-06', status: 'absent' }), // dimanche
      g({ id: '4', shift: 'jour', date: '2026-11-30' }), // autre mois — exclu
    ], '2026-12');
    expect(summary).toHaveLength(1);
    const s = summary[0];
    expect(s.jour).toBe(1);
    expect(s.nuit).toBe(1);
    expect(s.garde24h).toBe(1);
    expect(s.weekend).toBe(2); // 2026-12-05 samedi + 2026-12-06 dimanche
    expect(s.effectuees).toBe(1);
    expect(s.absences).toBe(1);
  });

  it('trie par volume total décroissant', () => {
    const summary = monthSummary([
      g({ staffId: 'A', shift: 'jour', date: '2026-12-01' }),
      g({ staffId: 'B', shift: 'jour', date: '2026-12-01' }),
      g({ staffId: 'B', shift: 'nuit', date: '2026-12-02' }),
      g({ staffId: 'B', shift: 'nuit', date: '2026-12-03' }),
    ], '2026-12');
    expect(summary[0].staffId).toBe('B');
  });
});

describe('weekDates + isWeekend', () => {
  it('semaine lundi → dimanche', () => {
    const w = weekDates('2026-12-03'); // jeudi
    expect(w[0]).toBe('2026-11-30'); // lundi
    expect(w[6]).toBe('2026-12-06'); // dimanche
    expect(w).toHaveLength(7);
  });

  it('week-end samedi/dimanche', () => {
    expect(isWeekend('2026-12-05')).toBe(true);  // samedi
    expect(isWeekend('2026-12-06')).toBe(true);  // dimanche
    expect(isWeekend('2026-12-03')).toBe(false); // jeudi
  });
});
