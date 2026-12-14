import { describe, it, expect } from 'vitest';
import {
  plannedContactDate,
  saFromDate,
  buildContactSchedule,
  countDoneContacts,
  nextContact,
  EPISODE_ISSUE_LABELS,
  WHO_CONTACTS_SA,
} from './pregnancy';

const DPA = '2027-05-17'; // fixe

describe('plannedContactDate', () => {
  it('SA 12 → DPA − 196 jours (28 sem)', () => {
    expect(plannedContactDate(DPA, 12)).toBe('2026-11-02');
  });
  it('SA 40 → DPA elle-même', () => {
    expect(plannedContactDate(DPA, 40)).toBe(DPA);
  });
  it('DPA invalide → null', () => {
    expect(plannedContactDate('x', 12)).toBeNull();
  });
});

describe('saFromDate', () => {
  it('à la DPA → 40 SA', () => {
    expect(saFromDate(DPA, '2027-05-17')).toBe(40);
  });
  it('28 jours avant la DPA → 36 SA', () => {
    expect(saFromDate(DPA, '2027-04-19')).toBe(36);
  });
});

describe('buildContactSchedule (8 contacts OMS 2016)', () => {
  const DPA_FUTUR = '2027-06-01';
  const todayIso = new Date().toISOString().slice(0, 10);

  it('8 contacts aux SA normatives 12/20/26/30/34/36/38/40', () => {
    const schedule = buildContactSchedule(DPA_FUTUR, []);
    expect(schedule.map(r => r.sa)).toEqual([12, 20, 26, 30, 34, 36, 38, 40]);
    expect(schedule.map(r => r.contact)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('CPN enregistrée à la SA du contact → done', () => {
    // DPA 2027-06-01 → contact SA 12 le 2026-11-17 ; CPN le même jour
    const schedule = buildContactSchedule(DPA_FUTUR, [
      { date: '2026-11-17', specialtyType: 'cpn', specialtyData: { sa: '12 SA' } },
    ]);
    expect(schedule[0].status).toBe('done');
    expect(schedule[0].doneAt).toBe('2026-11-17');
    expect(countDoneContacts(schedule)).toBe(1);
  });

  it('CPN à ± 2 SA du contact compte comme honorée', () => {
    const schedule = buildContactSchedule(DPA_FUTUR, [
      { date: '2026-11-20', specialtyType: 'cpn', specialtyData: { sa: '13 SA' } },
    ]);
    expect(schedule[0].status).toBe('done');
  });

  it('contact dont la date prévue est dépassée de ≥ 14 j → late', () => {
    // Contact SA 12 = 2026-11-17 : si aujourd'hui est après le 2026-12-01 → late
    const schedule = buildContactSchedule('2026-06-01', []); // DPA passée → tous les contacts passés
    const lateCount = schedule.filter(r => r.status === 'late').length;
    expect(lateCount).toBeGreaterThanOrEqual(6);
  });

  it('contact futur → upcoming', () => {
    const schedule = buildContactSchedule('2027-12-01', []);
    const upcoming = schedule.filter(r => r.status === 'upcoming');
    expect(upcoming.length).toBe(8);
  });

  it('nextContact renvoie le premier non honoré', () => {
    const schedule = buildContactSchedule('2027-06-01', []);
    expect(nextContact(schedule)?.contact).toBe(1);
  });

  it('compteur X/8 (G2-055)', () => {
    const schedule = buildContactSchedule(DPA_FUTUR, [
      { date: '2026-11-17', specialtyType: 'cpn', specialtyData: { sa: '12 SA' } },
      { date: '2027-01-15', specialtyType: 'cpn', specialtyData: { sa: '20 SA' } },
    ]);
    expect(countDoneContacts(schedule)).toBe(2);
    expect(`${countDoneContacts(schedule)}/8`).toBe('2/8');
  });

  it('chaque contact a une date planifiée calculée', () => {
    const schedule = buildContactSchedule(DPA_FUTUR, []);
    schedule.forEach(r => expect(r.plannedDate).not.toBeNull());
    // contacts croissants dans le temps
    const dates = schedule.map(r => r.plannedDate as string);
    expect([...dates].sort()).toEqual(dates);
  });

  it('WHO_CONTACTS_SA = 8 contacts', () => {
    expect(WHO_CONTACTS_SA).toHaveLength(8);
  });
});

describe('EPISODE_ISSUE_LABELS', () => {
  it('issues codées complètes', () => {
    expect(Object.keys(EPISODE_ISSUE_LABELS)).toEqual(['accouchement', 'avortement', 'geu', 'mfiu', 'transfert']);
  });
});
