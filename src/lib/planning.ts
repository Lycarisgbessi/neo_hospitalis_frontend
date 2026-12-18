/**
 * Planning de gardes 24/7 — logique pure du planning maternité.
 * Modèle : hasAppointmentConflict (lib/his.ts). Tous les types sont structurellement
 * compatibles avec le Garde du contexte (aucune importation circulaire).
 */

export type ShiftKind = 'jour' | 'nuit' | 'garde_24h';

export const SHIFT_LABELS: Record<ShiftKind, string> = {
  jour: 'Jour (07h–19h)',
  nuit: 'Nuit (19h–07h)',
  garde_24h: 'Garde 24 h (07h→07h)',
};

export interface GardeLike {
  id: string;
  staffId: string;
  staffName: string;
  role: string;
  date: string; // 'YYYY-MM-DD'
  shift: ShiftKind;
  status: 'planifie' | 'effectue' | 'absent';
}

/** Conflit : même staff déjà planifié ce jour-là (une garde 24 h couvre jour ET nuit). */
export function hasShiftConflict(
  gardes: GardeLike[],
  { staffId, date, shift }: { staffId: string; date: string; shift: ShiftKind }
): boolean {
  const sameDay = gardes.filter(g => g.staffId === staffId && g.date === date && g.status !== 'absent');
  if (sameDay.length === 0) return false;
  if (shift === 'garde_24h' || sameDay.some(g => g.shift === 'garde_24h')) return true;
  return sameDay.some(g => g.shift === shift);
}

/** Les shifts couverts par une garde (une garde 24 h = jour + nuit). */
function covers(shift: ShiftKind): ('jour' | 'nuit')[] {
  return shift === 'garde_24h' ? ['jour', 'nuit'] : [shift];
}

export interface RoleCoverage {
  medecin: number;
  sage_femme: number;
  infirmier: number;
  autre: number;
}

export interface DayCoverage {
  jour: RoleCoverage;
  nuit: RoleCoverage;
  alarmes: string[]; // norme maternité : nuit avec sage-femme + couverture médicale
}

const emptyCoverage = (): RoleCoverage => ({ medecin: 0, sage_femme: 0, infirmier: 0, autre: 0 });

/** Couverture d'une date (planifié + effectué — les absents ne comptent pas). */
export function coverageForDate(gardes: GardeLike[], date: string): DayCoverage {
  const cov: DayCoverage = { jour: emptyCoverage(), nuit: emptyCoverage(), alarmes: [] };
  for (const g of gardes) {
    if (g.date !== date || g.status === 'absent') continue;
    const roleKey = g.role === 'medecin' || g.role === 'sage_femme' || g.role === 'infirmier' ? g.role : 'autre';
    for (const shift of covers(g.shift)) cov[shift][roleKey] += 1;
  }
  if (cov.nuit.sage_femme === 0) cov.alarmes.push('Nuit sans sage-femme — maternité non couverte');
  if (cov.jour.sage_femme === 0) cov.alarmes.push('Journée sans sage-femme');
  if (cov.nuit.medecin === 0 && cov.jour.medecin === 0) cov.alarmes.push('Aucun médecin planifié sur ce jour');
  return cov;
}

/** 'YYYY-MM-DD' est-il un week-end (samedi/dimanche) ? */
export function isWeekend(date: string): boolean {
  const d = new Date(date + 'T00:00:00');
  const day = d.getUTCDay();
  return day === 0 || day === 6;
}

export interface StaffSummary {
  staffId: string;
  staffName: string;
  role: string;
  jour: number;
  nuit: number;
  garde24h: number;
  weekend: number;
  effectuees: number;
  absences: number;
}

/** Résumé mensuel par staff (base des primes de garde). */
export function monthSummary(gardes: GardeLike[], month: string): StaffSummary[] {
  const byStaff = new Map<string, StaffSummary>();
  for (const g of gardes) {
    if (!g.date.startsWith(month)) continue;
    let s = byStaff.get(g.staffId);
    if (!s) {
      s = { staffId: g.staffId, staffName: g.staffName, role: g.role, jour: 0, nuit: 0, garde24h: 0, weekend: 0, effectuees: 0, absences: 0 };
      byStaff.set(g.staffId, s);
    }
    if (g.shift === 'jour') s.jour += 1;
    else if (g.shift === 'nuit') s.nuit += 1;
    else s.garde24h += 1;
    if (isWeekend(g.date)) s.weekend += 1;
    if (g.status === 'effectue') s.effectuees += 1;
    if (g.status === 'absent') s.absences += 1;
  }
  return [...byStaff.values()].sort((a, b) => b.jour + b.nuit + b.garde24h - (a.jour + a.nuit + a.garde24h));
}

/** Liste des dates d'une semaine (lundi → dimanche) contenant l'anchor 'YYYY-MM-DD'. */
export function weekDates(anchor: string): string[] {
  const d = new Date(anchor + 'T00:00:00');
  const offset = (d.getUTCDay() + 6) % 7; // lundi = 0
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - offset);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + i);
    return day.toISOString().slice(0, 10);
  });
}
