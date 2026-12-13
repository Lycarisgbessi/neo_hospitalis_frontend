import { describe, it, expect } from 'vitest';
import {
  parseTension,
  computeCpnAlerts,
  computeAccouchementAlerts,
  computeDpaFromDdr,
  computeSaFromDdr,
  nextVatDose,
  buildPartogramme,
  checkPartogrammeAlert,
} from './maternite';

describe('parseTension', () => {
  it('parse 150/100', () => {
    expect(parseTension('150/100')).toEqual({ systolic: 150, diastolic: 100 });
  });
  it('tolère les espaces', () => {
    expect(parseTension('12 sur 8')).toBeNull();
    expect(parseTension('160 / 110')).toEqual({ systolic: 160, diastolic: 110 });
  });
  it('invalide → null', () => {
    expect(parseTension('')).toBeNull();
    expect(parseTension('abc')).toBeNull();
    expect(parseTension('999/999')).toBeNull();
  });
});

describe('computeCpnAlerts', () => {
  it('BCF 92 → critique bradycardie', () => {
    const a = computeCpnAlerts({ bcf: '92' });
    expect(a.some(x => x.code === 'BCF_LOW' && x.level === 'critical')).toBe(true);
  });
  it('BCF 148 → aucune alerte', () => {
    expect(computeCpnAlerts({ bcf: '148' })).toHaveLength(0);
  });
  it('BCF 170 → critique tachycardie', () => {
    expect(computeCpnAlerts({ bcf: 170 }).some(x => x.code === 'BCF_HIGH')).toBe(true);
  });
  it('TA 160/110 → prééclampsie grave critique', () => {
    const a = computeCpnAlerts({ tension: '160/110' });
    expect(a.some(x => x.code === 'TA_SEVERE')).toBe(true);
  });
  it('TA 150/100 + protéinurie ++ → prééclampsie critique', () => {
    const a = computeCpnAlerts({ tension: '150/100', proteines: '++' });
    expect(a.some(x => x.code === 'PRE_ECLAMPSIA' && x.level === 'critical')).toBe(true);
  });
  it('TA normale + protéinurie + → warning seul', () => {
    const a = computeCpnAlerts({ tension: '110/70', proteines: '+' });
    expect(a.every(x => x.level === 'warning')).toBe(true);
    expect(a.some(x => x.code === 'PROTEINURIA')).toBe(true);
  });
  it('MAF diminués → critique', () => {
    expect(computeCpnAlerts({ maf: 'Diminués depuis 24h' }).some(x => x.code === 'MAF_LOW')).toBe(true);
  });
  it('protéinurie négative → pas d\'alerte', () => {
    expect(computeCpnAlerts({ proteines: 'négatif' })).toHaveLength(0);
  });
});

describe('computeAccouchementAlerts', () => {
  it('HPP délivrance 800 ml → critique', () => {
    const a = computeAccouchementAlerts({ delivrance: 'hémorragie 800 ml, globe de sécurité' });
    expect(a.some(x => x.code === 'HPP' && x.level === 'critical')).toBe(true);
  });
  it('Apgar 4-6 → critique réanimation', () => {
    expect(computeAccouchementAlerts({ apgar: '4-6' }).some(x => x.code === 'APGAR_LOW')).toBe(true);
  });
  it('Apgar 9-10 → pas d\'alerte', () => {
    expect(computeAccouchementAlerts({ apgar: '9-10' })).toHaveLength(0);
  });
  it('Poids 1800 g → warning faible poids', () => {
    expect(computeAccouchementAlerts({ poidsNouveauNe: '1800' }).some(x => x.code === 'LOW_BIRTH_WEIGHT')).toBe(true);
  });
  it('Poids 3250 g → pas d\'alerte poids', () => {
    expect(computeAccouchementAlerts({ poidsNouveauNe: '3250' }).some(x => x.code === 'LOW_BIRTH_WEIGHT')).toBe(false);
  });
  it('ATCD césarienne → warning utérus cicatriciel', () => {
    expect(computeAccouchementAlerts({ atcdChirurgicaux: 'Césarienne 2022' }).some(x => x.code === 'UTERUS_SCAR')).toBe(true);
  });
  it('Dilatation 9 → info salle prête', () => {
    expect(computeAccouchementAlerts({ dilatation: '9' }).some(x => x.code === 'DILATATION_ADVANCED')).toBe(true);
  });
  it('Membranes teintées → méconium', () => {
    expect(computeAccouchementAlerts({ membranes: 'Teinté (Méconial)' }).some(x => x.code === 'MECONIUM')).toBe(true);
  });
});

describe('DPA / SA', () => {
  it('DPA = DDR + 280 jours', () => {
    expect(computeDpaFromDdr('2026-08-10')).toBe('2027-05-17');
  });
  it('DDR invalide → null', () => {
    expect(computeDpaFromDdr('invalide')).toBeNull();
  });
  it('SA plausible → texte SA + jours', () => {
    const sa = computeSaFromDdr(new Date(Date.now() - 84 * 86400000).toISOString().slice(0, 10));
    expect(sa).toContain('12 SA');
  });
});

describe('VAT', () => {
  it('aucune dose → VAT 1 due', () => {
    expect(nextVatDose([])).toEqual({ next: 'VAT 1', complete: false, late: false });
  });
  it('4 doses → VAT 5 due', () => {
    const doses = ['VAT 1', 'VAT 2', 'VAT 3', 'VAT 4'].map((d, i) => ({ dose: d as never, date: `2026-0${i + 1}-01` }));
    expect(nextVatDose(doses).next).toBe('VAT 5');
  });
  it('5 doses → immunisée à vie', () => {
    const doses = ['VAT 1', 'VAT 2', 'VAT 3', 'VAT 4', 'VAT 5'].map((d, i) => ({ dose: d as never, date: `2026-0${i + 1}-01` }));
    expect(nextVatDose(doses).complete).toBe(true);
  });
});

describe('Partogramme OMS', () => {
  it('points triés chronologiquement', () => {
    const pts = buildPartogramme([
      { date: '2026-12-13T08:00', specialtyData: { dilatation: '4' } },
      { date: '2026-12-13T06:00', specialtyData: { dilatation: '2' } },
      { date: '2026-12-13T10:00', specialtyData: { dilatation: '8' } },
    ]);
    expect(pts.map(p => p.dilatation)).toEqual([2, 4, 8]);
  });
  it('stagnation → alerte ligne OMS', () => {
    const alert = checkPartogrammeAlert([
      { time: '2026-12-13T06:00', dilatation: 5 },
      { time: '2026-12-13T12:00', dilatation: 5.5 },
    ]);
    expect(alert).toContain('ligne d\'alerte');
  });
  it('progression normale → pas d\'alerte', () => {
    const alert = checkPartogrammeAlert([
      { time: '2026-12-13T06:00', dilatation: 5 },
      { time: '2026-12-13T09:00', dilatation: 8 },
    ]);
    expect(alert).toBeNull();
  });
});
