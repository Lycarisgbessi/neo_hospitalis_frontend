/**
 * P1 — Épisodes de grossesse & modèle ANC OMS 2016 (8 contacts).
 * Référentiels : WHO ANC 2016 (contacts à 12/20/26/30/34/36/38/40 SA),
 * OpenMRS Programs (grossesse = épisode daté avec issue).
 * Fonctions pures testables.
 */

/** Contacts normatifs du modèle OMS 2016 (en SA). */
export const WHO_CONTACTS_SA = [12, 20, 26, 30, 34, 36, 38, 40] as const;

export type EpisodeIssue = 'accouchement' | 'avortement' | 'geu' | 'mfiu' | 'transfert';

export const EPISODE_ISSUE_LABELS: Record<EpisodeIssue, string> = {
  accouchement: 'Accouchement',
  avortement: 'Avortement',
  geu: 'Grossesse extra-utérine',
  mfiu: 'Mort fœtale in utero',
  transfert: 'Transfert / perdu de vue',
};

export interface PregnancyEpisodeLike {
  id: string;
  patientId: string;
  openedAt: string;
  dpa?: string;
  status: 'active' | 'closed';
  issue?: EpisodeIssue;
  closedAt?: string;
  birthPlan?: { lieu?: string; transport?: string; accompagnant?: string; donneurSang?: string; donneurSangGroupe?: string };
  linkedBabyIds: string[];
}

/** Interface minimale d'un contact CPN enregistré (consultation specialtyType cpn/suivi). */
export interface CpnContactLike {
  date: string;
  specialtyType?: string;
  specialtyData?: Record<string, unknown>;
}

// ── Calculs de dates ─────────────────────────────────────────────────────────

/** Date prévue d'un contact : DPA − (40 − SA) × 7 jours. */
export function plannedContactDate(dpa: string, sa: number): string | null {
  const d = new Date(dpa);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getTime() - (40 - sa) * 7 * 86_400_000).toISOString().slice(0, 10);
}

/** SA estimée à une date donnée depuis la DPA (40 − jours restants / 7). */
export function saFromDate(dpa: string, date: string): number | null {
  const dp = new Date(dpa).getTime();
  const dt = new Date(date).getTime();
  if (isNaN(dp) || isNaN(dt)) return null;
  const weeks = 40 - Math.floor((dp - dt) / (7 * 86_400_000));
  return weeks;
}

// ── Calendrier des 8 contacts ────────────────────────────────────────────────

export type ContactStatus = 'done' | 'late' | 'upcoming';

export interface ContactScheduleRow {
  contact: number;
  sa: number;
  plannedDate: string | null;
  /** CPN enregistrée à ce contact (sa correspondante ± 1,5 sem). */
  doneAt?: string;
  status: ContactStatus;
}

/** SA d'un contact CPN enregistré (parsed depuis specialtyData.sa 'ex: 24 SA'). */
function cpnSa(contact: CpnContactLike): number | null {
  const sa = contact.specialtyData?.sa;
  if (typeof sa !== 'string') return null;
  const m = sa.match(/(\d{1,2})\s*SA/i);
  return m ? parseInt(m[1]) : null;
}

/**
 * Construit le calendrier personnel des 8 contacts OMS d'un épisode :
 * - `done`   : CPN enregistrée dont la SA correspond (± 2 SA) au contact ;
 * - `late`   : date prévue dépassée et contact non honoré (≥ 2 sem de retard) ;
 * - `upcoming` : à venir.
 */
export function buildContactSchedule(
  dpa: string,
  cpnContacts: CpnContactLike[]
): ContactScheduleRow[] {
  const saRecords = cpnContacts
    .map(c => ({ date: c.date, sa: cpnSa(c) }))
    .filter((c): c is { date: string; sa: number } => c.sa !== null);
  const today = new Date().toISOString().slice(0, 10);

  return WHO_CONTACTS_SA.map((sa, idx) => {
    const plannedDate = plannedContactDate(dpa, sa);
    // CPN honorée : une CPN enregistrée dont la SA est dans ± 2 SA du contact
    const matched = saRecords.find(r => Math.abs(r.sa - sa) <= 2);
    let status: ContactStatus;
    if (matched) {
      status = 'done';
    } else if (plannedDate && plannedDate <= today) {
      // En retard si la date prévue est passée de plus de 14 jours (tolérance 2 sem)
      const lateDate = new Date(plannedDate).getTime() + 14 * 86_400_000;
      status = Date.now() > lateDate ? 'late' : 'upcoming';
    } else {
      status = 'upcoming';
    }
    return {
      contact: idx + 1,
      sa,
      plannedDate,
      doneAt: matched?.date,
      status,
    };
  });
}

/** Compteur de contacts honorés (indicateur X/8 — G2-055). */
export function countDoneContacts(schedule: ContactScheduleRow[]): number {
  return schedule.filter(r => r.status === 'done').length;
}

/** Prochain contact à venir (non honoré, le plus proche). */
export function nextContact(schedule: ContactScheduleRow[]): ContactScheduleRow | null {
  return schedule.find(r => r.status === 'upcoming' || r.status === 'late') ?? null;
}

// ── Perdues de vue (PDLV — G2-024) ───────────────────────────────────────────

export interface LostToFollowUp {
  patientId: string;
  patientName: string;
  episodeId: string;
  contact: number;
  sa: number;
  /** Retard en jours depuis la date prévue. */
  lateDays: number;
  plannedDate: string;
}

/**
 * Patients avec un épisode actif dont un contact OMS est en retard ≥ 14 jours
 * (partenaires perdues de vue — à relancer via ASC).
 */
export function lostToFollowUp(
  episodes: PregnancyEpisodeLike[],
  patients: { id: string; name: string }[]
): LostToFollowUp[] {
  const result: LostToFollowUp[] = [];
  for (const ep of episodes) {
    if (ep.status !== 'active') continue;
    const patient = patients.find(p => p.id === ep.patientId);
    if (!patient) continue;
    if (!ep.dpa) continue;
    // Sans les CPN en main, on signale les épisodes actifs dont la DPA est passée
    // de plus de 42 jours (grossesse terminée sans clôture) OU dont l'épisode
    // a été ouvert il y a plus de 60 jours sans clôture (pas de suivi récent).
    const daysSinceOpen = Math.floor((Date.now() - new Date(ep.openedAt).getTime()) / 86_400_000);
    const dpaPassed = ep.dpa < new Date().toISOString().slice(0, 10);
    const dpaOverdueDays = dpaPassed ? Math.floor((Date.now() - new Date(ep.dpa).getTime()) / 86_400_000) : 0;
    if (daysSinceOpen > 60 || dpaOverdueDays > 42) {
      result.push({
        patientId: ep.patientId,
        patientName: patient.name,
        episodeId: ep.id,
        contact: 0,
        sa: saFromDate(ep.dpa, new Date().toISOString().slice(0, 10)) ?? 0,
        lateDays: Math.max(daysSinceOpen - 60, dpaOverdueDays - 42),
        plannedDate: ep.dpa,
      });
    }
  }
  return result.sort((a, b) => b.lateDays - a.lateDays);
}
