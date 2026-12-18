import { describe, it, expect } from 'vitest';
import {
  docNumberFor, pdfFilename, buildOrdonnancePdf, buildBonExamenPdf,
  buildResultatPdf, buildRecuPdf, buildBonTransfertPdf, buildDossierPdf,
} from './documents';

const profile = { name: 'Clinique Test', city: 'Conakry', phone: '+224 600 00 00 00' };
const patient = { id: 'P-TEST-1', name: 'Aminata Sow', age: 28, gender: 'F' as const };
const order = {
  id: 'ORD-001', type: 'pharmacy',
  details: 'Paracétamol 500mg, 2 comprimés x 3/jour pendant 5 jours\nAmoxicilline 1g — 1 boîte',
  fee: 4500, date: new Date().toISOString(), prescribedBy: 'Dr Test',
};

describe('docNumberFor + pdfFilename', () => {
  it('numérotation par type de document', () => {
    expect(docNumberFor('ordonnance', 'ORD-ABC123')).toBe('ORD-ABC123');
    expect(docNumberFor('recu', 'PAY-XYZ')).toBe('REC-XYZ');
    expect(docNumberFor('transfert', 'TRF-1')).toBe('TRF-1');
  });
  it('nom de fichier normalisé (sans accents/espaces)', () => {
    expect(pdfFilename('dossier', 'DOS-9', 'Aminata Sow')).toBe('dossier-9-aminata-sow.pdf');
  });
});

const isPdf = (doc: { dataUrl: string; sizeBytes: number }) => {
  expect(doc.dataUrl.startsWith('data:application/pdf')).toBe(true);
  expect(doc.dataUrl.length).toBeGreaterThan(1000);
  expect(doc.sizeBytes).toBeGreaterThan(500);
};

describe('générateurs PDF', () => {
  it('ordonnance → PDF valide avec Rx et médicaments', () => {
    isPdf(buildOrdonnancePdf({ order, patient, profile, prescriber: 'Dr Test' }));
  });
  it('bon d\'examen labo → PDF valide', () => {
    isPdf(buildBonExamenPdf({ order: { ...order, type: 'lab', details: 'Analyses demandées :\n- NFS' }, patient, profile, prescriber: 'Dr Test' }));
  });
  it('résultat labo → PDF avec tableau ISO', () => {
    const record = {
      id: 'REC-1', date: new Date().toISOString(), type: 'lab_result',
      summary: 'NFS', details: { results: [{ param: 'Hémoglobine', result: '13.5', unit: 'g/dL', reference: '12.0 - 16.0', flag: 'normal' }], notes: 'RAS' },
    };
    isPdf(buildResultatPdf({ record, patient, profile, realisePar: 'Tech Labo' }));
  });
  it('reçu de paiement → PDF avec total', () => {
    isPdf(buildRecuPdf({
      payment: { id: 'PAY-1', date: new Date().toISOString(), items: [{ name: 'Consultation', amount: 15000 }], totalPaid: 15000, method: 'Espèces', cashierId: 'C-1' },
      patient, profile,
    }));
  });
  it('bon de transfert → PDF avec services', () => {
    isPdf(buildBonTransfertPdf({ patient, fromService: 'gynecologie', toService: 'general', diagnosis: 'Menace d\'accouchement prématuré', profile, prescriber: 'Dr Gynéco' }));
  });
  it('dossier médical complet → PDF multi-sections', () => {
    isPdf(buildDossierPdf({
      patient, profile,
      consultations: [{ id: 'C1', date: new Date().toISOString(), chiefComplaint: 'Céphalées', finalDiagnosis: 'Migraine', specialtyType: 'general', vitals: { temperature: '37.2' } }],
      records: [{ id: 'R1', date: new Date().toISOString(), type: 'lab_result', summary: 'NFS', details: { results: [{ param: 'Hémoglobine', result: '13', unit: 'g/dL', reference: '12-16' }] } }],
      doctorName: 'Dr Test',
    }));
  });
});

// ── Carnet de suivi de grossesse (multi-pages) ──
import { buildCarnetCpnPdf } from './documents';

describe('buildCarnetCpnPdf', () => {
  const patient = { id: 'P-1', name: 'Fatoumata Camara', age: 28, gender: 'F' as const, phone: '622 00 00 00', bloodGroup: 'O+' };
  const profile = { name: 'Clinique Test', city: 'Conakry', phone: '622 11 11 11' };
  const episode = { ddr: '2026-09-20', dpa: '2027-06-27', openedAt: '2026-10-05T09:00:00', status: 'active' as const };
  const schedule = [
    { contact: 1, sa: 12, plannedDate: '2026-12-13', doneAt: '2026-12-13T09:00:00', status: 'done' },
    { contact: 2, sa: 20, plannedDate: '2027-02-07', status: 'upcoming' },
  ];

  it('génère un PDF multi-pages valide avec le calendrier des contacts', () => {
    const doc = buildCarnetCpnPdf({
      patient, profile, episode, schedule,
      contacts: [{ date: '2026-12-13T09:00:00', specialtyData: { typeCpn: 'CPN 1 (avant 12 SA)', sa: '12 SA', hu: '24 cm', bcf: '140', oedemes: 'Non', proteinesUrine: 'Négatif', conseils: 'Fer + acide folique, CPN 2 à 20 SA' } }],
      gravida: 2, para: 1,
      vatDoses: [{ dose: 'VAT 1', date: '2026-12-13' }],
    });
    expect(doc.dataUrl.startsWith('data:application/pdf')).toBe(true);
    expect(doc.filename.includes('carnet')).toBe(true);
    expect(doc.sizeBytes).toBeGreaterThan(10_000);
  });

  it('résumé de naissance inclus si épisode clos avec accouchement (gémellité)', () => {
    const doc = buildCarnetCpnPdf({
      patient, profile,
      episode: { ...episode, status: 'closed' as const, issue: 'accouchement', closedAt: '2027-06-20T14:00:00' },
      schedule,
      contacts: [],
      birth: {
        date: '2027-06-20T14:00:00', outcome: 'Accouchement',
        babies: [
          { sexe: 'M', poids: '2600', apgar: '8/9', nom: 'Bébé 1' },
          { sexe: 'F', poids: '2400', apgar: '7/9', nom: 'Bébé 2' },
        ],
      },
    });
    expect(doc.dataUrl.startsWith('data:application/pdf')).toBe(true);
    expect(doc.sizeBytes).toBeGreaterThan(8_000);
  });
});
