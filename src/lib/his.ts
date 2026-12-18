/**
 * Audit HIS : valeurs critiques de biologie (normes de notification immédiate) +
 * conflits de rendez-vous. Fonctions pures testables.
 */
import { LabResultRow } from '../context/AppContext';

/**
 * Valeurs critiques par paramètre (seuils cliniques standard).
 * Un résultat hors de ces bornes exige une notification immédiate du prescripteur.
 */
const CRITICAL_RULES: { match: RegExp; low?: number; high?: number; label: string }[] = [
  { match: /h[ée]moglobine|hbn?$/i, low: 7, high: 20, label: 'Hémoglobine' },
  { match: /glyc[ée]mie/i, low: 0.5, high: 4, label: 'Glycémie' },
  { match: /k\+|potassium/i, low: 2.5, high: 6, label: 'Potassium' },
  { match: /na\+|sodium|sodium/i, low: 120, high: 160, label: 'Sodium' },
  { match: /cr[ée]atinine/i, high: 300, label: 'Créatinine (µmol/L)' },
  { match: /plaquette/i, low: 50, high: 1000, label: 'Plaquettes' },
];

export interface CriticalLabFlag { param: string; value: string; rule: string; }

/** Détecte les valeurs critiques parmi les lignes de résultats. */
export function criticalLabFlags(rows: LabResultRow[]): CriticalLabFlag[] {
  const flags: CriticalLabFlag[] = [];
  for (const row of rows) {
    const value = parseFloat(row.result.replace(',', '.'));
    if (isNaN(value)) continue;
    const rule = CRITICAL_RULES.find(r => r.match.test(row.param));
    if (!rule) continue;
    if (rule.low !== undefined && value < rule.low) {
      flags.push({ param: row.param, value: row.result, rule: `${rule.label} < ${rule.low} (critique bas)` });
    } else if (rule.high !== undefined && value > rule.high) {
      flags.push({ param: row.param, value: row.result, rule: `${rule.label} > ${rule.high} (critique haut)` });
    }
  }
  return flags;
}

/** Conflit de rendez-vous : même créneau (date+heure) déjà occupé pour le même service. */
export function hasAppointmentConflict(
  existing: { id: string; date: string; time: string; service: string; status: string }[],
  candidate: { date: string; time: string; service: string }
): boolean {
  return existing.some(a =>
    a.status === 'scheduled' &&
    a.date === candidate.date &&
    a.time === candidate.time &&
    a.service === candidate.service
  );
}

/** Un rendez-vous planifié est-il en retard (date déjà passée) ? */
export function isAppointmentLate(date: string): boolean {
  const today = new Date().toISOString().slice(0, 10);
  return date < today;
}

// ── Logique polyclinique : cohérence type de lit ↔ service d'hospitalisation ──

/** Type de lit (mapping structurel avec Bed['type']). */
export type BedTypeLike = 'lit_standard' | 'lit_gyneco' | 'lit_pediatrie' | 'lit_reanimation';

/**
 * Un lit de ce type peut-il accueillir un patient hospitalisé de ce service ?
 * Norme polyclinique : lit_gyneco → gynécologie/maternité uniquement ;
 * lit_pediatrie → pédiatrie uniquement ; lit_standard et lit_reanimation
 * (urgences/vigilance) accueillent tous les services.
 */
export function bedAcceptsService(bedType: BedTypeLike, targetService: string): boolean {
  const service = (targetService || '').trim().toLowerCase();
  if (bedType === 'lit_gyneco') return service === 'gynecologie';
  if (bedType === 'lit_pediatrie') return service === 'pediatrie';
  return true; // lit_standard / lit_reanimation
}
