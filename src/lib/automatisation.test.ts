import { describe, it, expect } from 'vitest';
import {
  parseOrderMeds, resolveStockItems, computeLabFlag, labReferenceFor, parseImagerieOrder, buildDispensationReceipt,
} from './automatisation';

describe('parseOrderMeds', () => {
  it('extrait les médicaments ligne par ligne', () => {
    const meds = parseOrderMeds('Paracétamol 500mg, 2 comprimés x 3/jour pendant 5 jours\nAmoxicilline 1g — 1 boîte');
    expect(meds).toHaveLength(2);
    expect(meds[0].name).toContain('Paracétamol');
    expect(meds[1].qty).toBe(1);
  });
  it('quantité par défaut = 1, pattern quantité reconnu', () => {
    const meds = parseOrderMeds('- Vitamine K1 injectable 2mg — 3 ampoules');
    expect(meds[0].qty).toBe(3);
    const solo = parseOrderMeds('SRO ( sachets )');
    expect(solo[0].qty).toBe(1);
  });
  it('ignore les lignes non-médicaments (en-têtes ordres labo/imagerie)', () => {
    const meds = parseOrderMeds('Analyses demandées :\n- Hémoglobine\nType: Échographie');
    expect(meds).toHaveLength(0);
  });
});

describe('resolveStockItems', () => {
  const stock = [
    { id: 'STK-PARACET', name: 'Paracétamol 500mg', quantity: 85, expiry: '2028-06-30' },
    { id: 'STK-SRO', name: 'SRO ( sachets )', quantity: 0, expiry: '2029-01-31' },
    { id: 'STK-ORS', name: 'ORS (SRO)', quantity: 2, expiry: '2029-01-31' },
    { id: 'STK-OCYT-A', name: 'Ocytocine 10 UI ampoule', quantity: 6, expiry: '2027-02-28' },
    { id: 'STK-OCYT-EXP', name: 'Ocytocine 5 UI/1ml injectable', quantity: 4, expiry: '2025-06-30' },
  ];

  it('matche un nom de stock exact → ok', () => {
    const r = resolveStockItems('Paracétamol 500mg, 2 comprimés', stock);
    expect(r[0].status).toBe('ok');
    expect(r[0].item?.id).toBe('STK-PARACET');
    expect(r[0].requestedQty).toBe(2);
  });
  it('résout l\'alias Doliprane → Paracétamol (nom divergent)', () => {
    const r = resolveStockItems('Doliprane 1000mg', [
      { id: 'X', name: 'Paracétamol 1000mg', quantity: 10, expiry: '2027-01-01' },
    ]);
    expect(r[0].status).toBe('ok');
    expect(r[0].item?.id).toBe('X');
  });
  it('quantité 0 → rupture', () => {
    const r = resolveStockItems('SRO ( sachets )', stock);
    expect(r[0].status).toBe('rupture');
  });
  it('stock partiel → insufficient', () => {
    const r = resolveStockItems('ORS (SRO) — 5 sachets', stock);
    expect(r[0].status).toBe('insufficient');
  });
  it('médicament absent du stock → introuvable', () => {
    const r = resolveStockItems('Insuline glargine', stock);
    expect(r[0].status).toBe('introuvable');
    expect(r[0].item).toBeUndefined();
  });
  it('choisit le lot FEFO (premier péremption) parmi les lots disponibles', () => {
    const r = resolveStockItems('Ocytocine 10 UI ampoule', stock);
    expect(r[0].item?.id).toBe('STK-OCYT-A'); // 2027 < lots expirés exclus du choix si disponibles
  });
});

describe('computeLabFlag', () => {
  it('valeur sous la borne min → low', () => {
    expect(computeLabFlag(6, 'Hémoglobine')).toBe('low');
  });
  it('valeur dans les bornes → normal', () => {
    expect(computeLabFlag(13.5, 'Hémoglobine')).toBe('normal');
  });
  it('valeur au-dessus du max → high', () => {
    expect(computeLabFlag(6.2, 'Glycémie à jeun')).toBe('high');
  });
  it('paramètre qualitatif ou inconnu → null (flag saisi manuellement)', () => {
    expect(computeLabFlag(1, 'Sérologie VIH')).toBeNull();
    expect(computeLabFlag(1, 'Paramètre inventé')).toBeNull();
  });
  it('labReferenceFor renvoie unité + plage du catalogue', () => {
    expect(labReferenceFor('Kalémie')).toEqual({ unit: 'mmol/L', range: '3.5 - 5.0' });
    expect(labReferenceFor('inconnu')).toBeNull();
  });
});

describe('parseImagerieOrder', () => {
  it('extrait Type + Région + Indication du champ details', () => {
    const info = parseImagerieOrder('Type: Échographie\nRégion: Abdomino-Pelvienne\nIndication Clinique: Douleurs abdominales');
    expect(info.title).toBe('Échographie — Abdomino-Pelvienne');
    expect(info.indication).toBe('Douleurs abdominales');
  });
  it('ordre sans Type → titre de repli', () => {
    expect(parseImagerieOrder('ordre libre').title).toBe('Examen d\'imagerie');
  });
});

describe('buildDispensationReceipt', () => {
  it('compose le reçu avec total des quantités', () => {
    const r = buildDispensationReceipt({
      orderId: 'ORD-1', patientName: 'Awa', patientId: 'P1',
      items: [{ name: 'Paracétamol 500mg', qty: 6 }, { name: 'SRO', qty: 2, unit: 'sachets' }],
      pharmacist: 'Pharma', hospitalName: 'Hôpital Demo',
    });
    expect(r.totalItems).toBe(8);
    expect(r.number).toBe('ORD-1');
    expect(r.date).toBeTruthy();
  });
});
