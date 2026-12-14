import { describe, it, expect } from 'vitest';
import {
  ptmeOrders, prophylaxieNourrisson, PTME_BABY_SCHEDULE,
  pepWindowHours, SGBV_STEPS,
  dmpaNextDose, implantExpiryDate, PF_METHODS,
  infertilityFactor, detectOvulationShift,
  cervicalRecommendation, cervicalRescreenInterval,
  searchIcd10, ICD10_MATERNITY,
  robsonClassification,
  computeHmisIndicators,
} from './programmes';

describe('PTME', () => {
  it('VIH+ → 5 ordres auto-générés', () => {
    expect(ptmeOrders('pos')).toHaveLength(5);
  });
  it('VIH− → aucun ordre PTME', () => {
    expect(ptmeOrders('neg')).toHaveLength(0);
  });
  it('prophylaxie bébé : CV détectable → 12 sem', () => {
    expect(prophylaxieNourrisson(true, true)).toContain('12 semaines');
  });
  it('prophylaxie bébé : CV contrôlée + allaitement → 6 sem', () => {
    expect(prophylaxieNourrisson(false, true)).toContain('6 semaines');
  });
  it('calendrier PTME bébé : 5 tests', () => {
    expect(PTME_BABY_SCHEDULE).toHaveLength(5);
    expect(PTME_BABY_SCHEDULE[0].age).toBe('Naissance');
    expect(PTME_BABY_SCHEDULE[4].age).toBe('18 mois');
  });
});

describe('SGBV', () => {
  it('PEP 72 h : fenêtre calcule les heures restantes', () => {
    const now = Date.now();
    const dateViol = new Date(now - 24 * 3600000).toISOString();
    const hours = pepWindowHours(dateViol, now);
    expect(hours).toBeGreaterThanOrEqual(47);
    expect(hours).toBeLessThanOrEqual(49);
  });
  it('PEP > 72 h → fenêtre 0', () => {
    const dateViol = new Date(Date.now() - 96 * 3600000).toISOString();
    expect(pepWindowHours(dateViol)).toBe(0);
  });
  it('date invalide → null', () => {
    expect(pepWindowHours('invalid')).toBeNull();
  });
  it('7 steps SGBV', () => {
    expect(SGBV_STEPS).toHaveLength(7);
  });
});

describe('PF avancée', () => {
  it('DMPA rappel J+90', () => {
    expect(dmpaNextDose('2027-01-10')).toBe('2027-04-10');
  });
  it('Implant retrait à 5 ans', () => {
    expect(implantExpiryDate('2027-01-10', 5)).toBe('2032-01-09');
  });
  it('10 méthodes PF', () => {
    expect(PF_METHODS).toHaveLength(10);
  });
});

describe('Infertilité', () => {
  it('HSG bouchée → facteur tubaire', () => {
    expect(infertilityFactor({ dureeMois: 24, type: 'primaire', hsg: 'Bouchée bilatérale' })).toBe('Tubaire');
  });
  it('Spermogramme azoospermie → facteur masculin', () => {
    expect(infertilityFactor({ dureeMois: 24, type: 'primaire', spermogramme1: 'Azoospermie' })).toBe('Masculin');
  });
  it('bilan normal → à explorer', () => {
    expect(infertilityFactor({ dureeMois: 24, type: 'primaire' })).toBe('À explorer');
  });
  it('courbe monophasique → pas d\'ovulation détectée', () => {
    expect(detectOvulationShift([36.5, 36.5, 36.6, 36.5, 36.5, 36.6, 36.5, 36.5, 36.5, 36.6])).toBeNull();
  });
  it('courbe biphasique → ascension détectée au jour 6', () => {
    const temps = [36.4, 36.5, 36.4, 36.5, 36.4, 36.5, 37.0, 37.1, 37.0, 37.1];
    expect(detectOvulationShift(temps)).toBe(6);
  });
  it('série trop courte (< 9 mesures) → null', () => {
    expect(detectOvulationShift([36.5, 36.5, 36.5])).toBeNull();
  });
});

describe('Oncologie gynéco', () => {
  it('IVA+ → cryothérapie immédiate', () => {
    expect(cervicalRecommendation('iva_pos')).toContain('Cryothérapie');
  });
  it('Pap HSIL → colposcopie urgente', () => {
    expect(cervicalRecommendation('pap_hsil')).toContain('URGENTE');
  });
  it('IVA− → re-screening 3 ans', () => {
    expect(cervicalRescreenInterval('iva_neg')).toBe(3);
  });
  it('IVA+ → pas de re-screening (traitement)', () => {
    expect(cervicalRescreenInterval('iva_pos')).toBeNull();
  });
});

describe('ICD-10', () => {
  it('recherche par code O14', () => {
    const results = searchIcd10('O14');
    expect(results).toHaveLength(1);
    expect(results[0].label).toContain('Prééclampsie');
  });
  it('recherche par libellé prééclampsie', () => {
    const results = searchIcd10('prééclampsie');
    expect(results.length).toBeGreaterThanOrEqual(2);
  });
  it('recherche vide → vide', () => {
    expect(searchIcd10('')).toHaveLength(0);
  });
  it('registre ≥ 40 codes maternité', () => {
    expect(ICD10_MATERNITY.length).toBeGreaterThanOrEqual(40);
  });
});

describe('Robson', () => {
  it('nullipare, singleton, céphalique, terme, spontané → groupe 1', () => {
    expect(robsonClassification({ nullipare: true, singleton: true, cephalique: true, transverse: false, terme: true, spontane: true, césarienneAvantTravail: false, precedentesCesariennes: 0 })).toBe(1);
  });
  it('multipare → groupe 3', () => {
    expect(robsonClassification({ nullipare: false, singleton: true, cephalique: true, transverse: false, terme: true, spontane: true, césarienneAvantTravail: false, precedentesCesariennes: 0 })).toBe(3);
  });
  it('césarienne antérieure → groupe 5', () => {
    expect(robsonClassification({ nullipare: false, singleton: true, cephalique: true, transverse: false, terme: true, spontane: true, césarienneAvantTravail: false, precedentesCesariennes: 1 })).toBe(5);
  });
  it('siège à terme → groupe 6', () => {
    expect(robsonClassification({ nullipare: true, singleton: true, cephalique: false, transverse: false, terme: true, spontane: true, césarienneAvantTravail: false, precedentesCesariennes: 0 })).toBe(6);
  });
  it('gémellaire → groupe 8', () => {
    expect(robsonClassification({ nullipare: true, singleton: false, cephalique: true, transverse: false, terme: true, spontane: true, césarienneAvantTravail: false, precedentesCesariennes: 0 })).toBe(8);
  });
  it('transverse → groupe 9', () => {
    expect(robsonClassification({ nullipare: true, singleton: true, cephalique: false, transverse: true, terme: true, spontane: true, césarienneAvantTravail: false, precedentesCesariennes: 0 })).toBe(9);
  });
});

describe('HMIS', () => {
  const data = {
    anc1Count: 50, anc4Count: 30, anc8Count: 15,
    deliveriesVb: 80, deliveriesCs: 12,
    stillbirths: 3, maternalDeaths: 1, pphCases: 5,
    transfusions: 8, totalWomen1549: 400,
    activePregnancies: 25, bedsMaternite: 12, bedsOccupied: 8,
  };
  it('12 indicateurs calculés', () => {
    expect(computeHmisIndicators(data)).toHaveLength(12);
  });
  it('taux de césarienne = 13%', () => {
    const hmis = computeHmisIndicators(data);
    const cs = hmis.find(i => i.key === 'cs_rate');
    expect(cs?.value).toBe(13);
  });
  it('taux d\'occupation = 67%', () => {
    const hmis = computeHmisIndicators(data);
    const occ = hmis.find(i => i.key === 'occupancy');
    expect(occ?.value).toBe(67);
  });
  it('mortalité fœtale en ‰', () => {
    const hmis = computeHmisIndicators(data);
    const sb = hmis.find(i => i.key === 'stillbirth');
    expect(sb?.value).toBe(33);
  });
});
