/**
 * Refonte flux — fonctions pures d'automatisation des postes exécutants
 * (pharmacie, laboratoire, imagerie). Références : ISO 15189 pour le labo.
 *
 * Principe : tout ce qui peut être déduit automatiquement (correspondance
 * ordre ↔ stock, unités, références normales, flags, titre d'examen) est
 * calculé ici — les intervenants ne saisissent que les valeurs cliniques.
 */
import { LAB_REFERENCE_RANGES } from '../context/AppContext';

// ── PHARMACIE ────────────────────────────────────────────────────────────────

export interface ParsedMed {
  raw: string;
  name: string;
  qty: number;
}

/**
 * Parse les lignes d'un ordre pharmacie (1 ligne = 1 médicament). Extrait la
 * quantité si le texte porte un pattern « N unité(s)|boîte(s)|comprimé(s)|flacon(s)|ampoule(s)|sachet(s) »,
 * sinon 1. Les mentions de posologie (x/jour, pendant N jours) sont ignorées.
 */
export function parseOrderMeds(details: string): ParsedMed[] {
  // Un ordre labo/imagerie n'est pas une ordonnance — rien à résoudre en stock.
  if (/Analyses demandées|Indication Clinique/i.test(details)) return [];
  return details.split('\n')
    .map(l => l.replace(/^[-•*\s]+/, '').trim())
    .filter(l => l.length > 2 && !/^(Type|Région)/i.test(l))
    .map(raw => {
      const qtyMatch = raw.match(/(\d+)\s*(unit[ée]s?|bo[îi]tes?|comprim[ée]s?|flacons?|ampoules?|sachets?)/i);
      // Nom débarrassé du suffixe de quantité (« , 2 comprimés », « — 3 ampoules »)
      const name = raw.replace(/\s*[,;—-]?\s*\d+\s*(unit[ée]s?|bo[îi]tes?|comprim[ée]s?|flacons?|ampoules?|sachets?)[^,;]*$/i, '').replace(/\s+/g, ' ').trim();
      return { raw, name: name || raw, qty: qtyMatch ? parseInt(qtyMatch[1], 10) : 1 };
    });
}

/** Alias de correspondance entre les libellés courants et les noms de stock. */
export const DRUG_ALIASES: Record<string, string> = {
  'doliprane 1000mg': 'Paracétamol 1000mg',
  'doliprane 500mg': 'Paracétamol 500mg',
  'ors (sro)': 'SRO ( sachets )',
  'sro': 'SRO ( sachets )',
  'sro sachets': 'SRO ( sachets )',
  'vitamine k1 injectable 2mg': 'Vitamine K injectable',
  'vitamine k1': 'Vitamine K injectable',
  'artéméther-luméfantrine 20/120': 'Artémether-Luméfantrine',
  'artemether-lumefantrine': 'Artémether-Luméfantrine',
};

/** Normalise un nom pour la comparaison (accents, unités, casse, espaces). */
export function normalizeName(v: string): string {
  return v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/milligrammes?/g, 'mg').replace(/microgrammes?/g, 'µg')
    .replace(/\s+/g, ' ').trim();
}

export interface StockResolution<T extends { id: string; name: string; quantity: number; expiry?: string }> {
  item?: T;
  requestedQty: number;
  status: 'ok' | 'insufficient' | 'rupture' | 'introuvable';
}

/**
 * Résout un ordre pharmacie contre le stock : chaque ligne est matchée au lot
 * FEFO (premier périmé, premier sorti) portant le même nom (normalisé + alias).
 * status : ok (stock couvre la quantité), insufficient (couverture partielle),
 * rupture (quantité 0), introuvable (aucun lot de ce nom).
 */
export function resolveStockItems<T extends { id: string; name: string; quantity: number; expiry?: string }>(
  details: string,
  stock: T[],
  today = new Date().toISOString().slice(0, 10),
): StockResolution<T>[] {
  // Les lots EXPIRÉS sont indisponibles à la délivrance ( FEFO = premier
  // périmé parmi les lots VALIDES seulement ).
  const available = stock.map(s => ({ ...s, quantity: s.expiry && s.expiry <= today ? 0 : s.quantity }));
  return parseOrderMeds(details).map(med => {
    // Résolution par ordre de précision : nom direct exact → inclusion du
    // premier mot significatif → alias (divergences de nommage stock/catalogue).
    const candidates = [med.name, DRUG_ALIASES[normalizeName(med.name)] ?? ''].filter(Boolean).map(normalizeName);
    let lots: T[] = [];
    for (const target of candidates) {
      lots = available.filter(s => normalizeName(s.name) === target);
      if (lots.length > 0) break;
      const firstWord = target.split(' ')[0];
      if (firstWord.length >= 3) {
        lots = available.filter(s => normalizeName(s.name).includes(firstWord));
        if (lots.length > 0) break;
      }
    }
    if (lots.length === 0) return { requestedQty: med.qty, status: 'introuvable' as const };
    // FEFO : lots par péremption croissante (les expirés en dernier recours)
    const sorted = [...lots].sort((a, b) => (a.expiry ?? '9999').localeCompare(b.expiry ?? '9999'));
    const item = sorted.find(s => s.quantity > 0) ?? sorted[0];
    return {
      item,
      requestedQty: med.qty,
      status: item.quantity <= 0 ? 'rupture' as const : item.quantity < med.qty ? 'insufficient' as const : 'ok' as const,
    };
  });
}

/** Génère les données du reçu de dispensation (impression côté pharmacie). */
export function buildDispensationReceipt(input: {
  orderId: string;
  patientName: string;
  patientId: string;
  items: { name: string; qty: number; unit?: string }[];
  pharmacist: string;
  hospitalName: string;
  observations?: string;
}) {
  return {
    number: input.orderId,
    date: new Date().toISOString(),
    ...input,
    totalItems: input.items.reduce((a, i) => a + i.qty, 0),
  };
}

// ── LABORATOIRE ──────────────────────────────────────────────────────────────

export type LabFlag = 'low' | 'normal' | 'high' | null;

/**
 * Calcule le flag ISO 15189 depuis les bornes min/max du catalogue
 * LAB_REFERENCE_RANGES. Retourne null si le paramètre est inconnu ou qualitatif
 * (pas de bornes numériques — flags saisis par le technicien).
 */
export function computeLabFlag(value: number, param: string): LabFlag {
  const ref = LAB_REFERENCE_RANGES[param.trim()];
  if (!ref || ref.min === undefined || ref.max === undefined) return null;
  if (value < ref.min) return 'low';
  if (value > ref.max) return 'high';
  return 'normal';
}

/** Référence + unité d'un paramètre du catalogue (affichage auto, non éditable). */
export function labReferenceFor(param: string): { unit: string; range: string } | null {
  const ref = LAB_REFERENCE_RANGES[param.trim()];
  return ref ? { unit: ref.unit, range: ref.range } : null;
}

// ── IMAGERIE ─────────────────────────────────────────────────────────────────

export interface ImagerieOrderInfo {
  title: string;
  region: string;
  indication: string;
}

/** Parse le champ details d'un ordre imagerie ('Type: ...\nRégion: ...\nIndication Clinique: ...'). */
export function parseImagerieOrder(details: string): ImagerieOrderInfo {
  const grab = (re: RegExp) => details.match(re)?.[1]?.trim() ?? '';
  const type = grab(/Type\s*:\s*(.+)/i);
  const region = grab(/R[ée]gion\s*:\s*(.+)/i);
  const indication = grab(/Indication(?:\s+Clinique)?\s*:\s*([\s\S]*?)(?:\n(?=Type:|R[ée]gion:)|$)/i);
  return {
    title: [type, region].filter(Boolean).join(' — ') || 'Examen d\'imagerie',
    region,
    indication,
  };
}
