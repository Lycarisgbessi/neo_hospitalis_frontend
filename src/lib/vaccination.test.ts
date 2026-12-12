import { describe, it, expect } from 'vitest';
import { buildVaccinationCalendar, nextVaccinesSummary, countLateDoses, PEV_CALENDAR } from './vaccination';
import { findCatalogDrug } from '../components/PrescriptionBuilder';

describe('buildVaccinationCalendar', () => {
  it('nouveau-né : BCG dû, tout le reste à venir', () => {
    const rows = buildVaccinationCalendar(0, {});
    const bcg = rows.find(r => r.id === 'bcgPolio0')!;
    expect(bcg.status).toBe('late'); // dû à la naissance, non reçu
    expect(rows.find(r => r.id === 'penta1')!.status).toBe('upcoming');
  });

  it('enfant de 2 ans sans vaccins : doses attendues en retard', () => {
    const rows = buildVaccinationCalendar(2, {});
    expect(rows.find(r => r.id === 'penta3')!.status).toBe('late');
    expect(rows.find(r => r.id === 'rrFj')!.status).toBe('late'); // 9 mois < 24 mois
    expect(countLateDoses(rows)).toBeGreaterThan(0);
  });

  it('doses cochées marquées reçues', () => {
    const rows = buildVaccinationCalendar(1, { bcgPolio0: true, penta1: true, penta2: true, penta3: true });
    expect(rows.find(r => r.id === 'penta3')!.status).toBe('received');
    // À 1 an : restent en retard rotavirus, pneumocoque, RR+FJ, vitamine A, déparasitage
    expect(countLateDoses(rows)).toBe(5);
  });

  it('Vitamine A hors borne après 5 ans', () => {
    const rows = buildVaccinationCalendar(7, {});
    expect(rows.find(r => r.id === 'vitamineA')!.status).toBe('n-a');
  });

  it('les champs non-booléens (string) ne comptent pas comme reçus', () => {
    const rows = buildVaccinationCalendar(2, { bcgPolio0: 'Oui' as unknown as boolean });
    expect(rows.find(r => r.id === 'bcgPolio0')!.status).toBe('late');
  });
});

describe('nextVaccinesSummary', () => {
  it('signale rattrapage et à venir (nouveau-né)', () => {
    const rows = buildVaccinationCalendar(0, {});
    const summary = nextVaccinesSummary(rows);
    expect(summary).toContain('Rattrapage');
    expect(summary).toContain('À venir');
  });

  it('chaîne vide si aucun vaccin concerné', () => {
    const rows = buildVaccinationCalendar(30, Object.fromEntries(PEV_CALENDAR.map(d => [d.id, true])));
    expect(nextVaccinesSummary(rows)).toBe('');
  });
});

describe('findCatalogDrug', () => {
  it('correspondance exacte', () => {
    expect(findCatalogDrug('Paracétamol 500mg')?.price).toBe(50);
  });

  it('correspondance partielle insensible à la casse', () => {
    expect(findCatalogDrug('amoxicilline')?.unit).toBe('gélule');
    expect(findCatalogDrug('AMOXICILLINE 1G')).not.toBeNull();
  });

  it('inconnu → null', () => {
    expect(findCatalogDrug('Médicament inexistant')).toBeNull();
    expect(findCatalogDrug('')).toBeNull();
  });
});
