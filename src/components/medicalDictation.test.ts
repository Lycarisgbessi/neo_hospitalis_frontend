import { describe, it, expect } from 'vitest';
import { parseOrders, formatMedication, DictatedMedication } from './MedicalDictation';

describe('formatMedication', () => {
  it('formate un médicament complet', () => {
    const m: DictatedMedication = {
      medicament: 'Paracétamol',
      dosage: '1000mg',
      forme: 'comprimé',
      frequence: '1 matin 1 soir',
      duree: '5 jours',
      instructions: 'au cours du repas',
    };
    const out = formatMedication(m);
    expect(out).toContain('Paracétamol 1000mg comprimé');
    expect(out).toContain('1 matin 1 soir pendant 5 jours');
    expect(out).toContain('(au cours du repas)');
  });

  it('gère un médicament avec seul le nom', () => {
    expect(formatMedication({ medicament: 'Aspirine' })).toBe('Aspirine');
  });

  it('omets les sections vides', () => {
    const out = formatMedication({ medicament: 'Ibuprofène', dosage: '400mg' });
    expect(out).toBe('Ibuprofène 400mg');
    expect(out).not.toContain('(');
  });
});

describe('parseOrders', () => {
  it('parse une ordonnance structurée complète', () => {
    const r = parseOrders({
      ordonnance: [
        { medicament: 'Amoxicilline', dosage: '1g', forme: 'gélule', frequence: '2/jour', duree: '7 jours', instructions: 'à jeun' },
      ],
    });
    expect(r.medications).toHaveLength(1);
    expect(r.medications[0]).toEqual({
      medicament: 'Amoxicilline', dosage: '1g', forme: 'gélule',
      frequence: '2/jour', duree: '7 jours', instructions: 'à jeun',
    });
  });

  it('accepte les clés alternatives (nom, posologie, duree_traitement, observations)', () => {
    const r = parseOrders({
      ordonnance: [{ nom: 'Doliprane', posologie: '3/jour', duree_traitement: '5 jours', observations: 'si douleur' }],
    });
    expect(r.medications[0].medicament).toBe('Doliprane');
    expect(r.medications[0].frequence).toBe('3/jour');
    expect(r.medications[0].duree).toBe('5 jours');
    expect(r.medications[0].instructions).toBe('si douleur');
  });

  it('accepte les médicaments en chaînes simples', () => {
    const r = parseOrders({ ordonnance: ['Paracétamol', ' Ibuprofène ', ''] });
    expect(r.medications).toHaveLength(2);
    expect(r.medications[0].medicament).toBe('Paracétamol');
    expect(r.medications[1].medicament).toBe('Ibuprofène');
  });

  it('parse les analyses laboratoire en ignorant les vides', () => {
    const r = parseOrders({ laboratoire: ['NFS', '  ', 'Goutte épaisse'] });
    expect(r.labTests).toEqual(['NFS', 'Goutte épaisse']);
  });

  it('parse l\'imagerie objet et chaîne', () => {
    const r = parseOrders({
      imagerie: [
        { type: 'Échographie', region: 'abdomen', indication: 'douleur' },
        'Radiographie Thorax',
      ],
    });
    expect(r.imagingExams).toHaveLength(2);
    expect(r.imagingExams[0]).toEqual({ type: 'Échographie', region: 'abdomen', indication: 'douleur' });
    expect(r.imagingExams[1]).toEqual({ type: 'Radiographie Thorax' });
  });

  it('parse les soins infirmiers', () => {
    const r = parseOrders({ soins_infirmiers: ['Pansement quotidien', ''] });
    expect(r.nursingCare).toEqual(['Pansement quotidien']);
  });

  it('retourne des listes vides pour un objet sans actes', () => {
    const r = parseOrders({ champs: { motif: 'x' } });
    expect(r).toEqual({ medications: [], labTests: [], imagingExams: [], nursingCare: [] });
  });

  it('ignore les médicaments objets sans nom', () => {
    const r = parseOrders({ ordonnance: [{ dosage: '1g' }] });
    expect(r.medications).toHaveLength(0);
  });
});
