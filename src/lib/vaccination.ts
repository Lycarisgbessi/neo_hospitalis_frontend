/**
 * Fix #13 : calendrier vaccinal PEV (Programme Élargi de Vaccination — Guinée)
 * calculé automatiquement selon l'âge de l'enfant.
 *
 * L'application capture l'âge en années entières ; le calendrier est donc
 * exprimé par tranche d'âge. Les doses « attendues » par tranche sont
 * comparées aux vaccins cochés par le praticien pour produire un statut
 * (à jour / rattrapage nécessaire) et une recommandation de rendez-vous.
 */

export interface VaccinationDose {
  /** Libellé du vaccin ou de l'association (identique aux cases du carnet PEV). */
  id: string;
  label: string;
  /** Âge normatif d'administration, en mois. */
  ageMonths: number;
  /** Tranche d'âge lisible (ex. « Naissance », « 6 semaines », « 9 mois »). */
  period: string;
}

/** Calendrier PEV de référence (schéma guinéen). */
export const PEV_CALENDAR: VaccinationDose[] = [
  { id: 'bcgPolio0', label: 'BCG & Polio 0', ageMonths: 0, period: 'Naissance' },
  { id: 'penta1', label: 'Penta 1 + Polio 1', ageMonths: 1.5, period: '6 semaines' },
  { id: 'penta2', label: 'Penta 2 + Polio 2', ageMonths: 2.5, period: '10 semaines' },
  { id: 'penta3', label: 'Penta 3 + Polio 3', ageMonths: 3.5, period: '14 semaines' },
  { id: 'rotavirus', label: 'Rotavirus (Rota 1,2,3)', ageMonths: 3, period: '6-14 semaines' },
  { id: 'pneumocoque', label: 'Pneumocoque (PCV)', ageMonths: 3, period: '6 semaines + rappels' },
  { id: 'rrFj', label: 'RR + FJ (9 mois)', ageMonths: 9, period: '9 mois' },
  { id: 'vitamineA', label: 'Vitamine A', ageMonths: 6, period: '6 mois puis 2×/an jusqu\'à 5 ans' },
  { id: 'deparasitage', label: 'Déparasitage', ageMonths: 12, period: '1 an puis 2×/an' },
];

export interface CalendarRow extends VaccinationDose {
  /** Dose attendue à l'âge actuel de l'enfant (due ou en retard). */
  due: boolean;
  /** Dose encore à venir (âge inférieur à la tranche du vaccin). */
  upcoming: boolean;
  /** Statut de la dose : 'received' | 'late' | 'upcoming' | 'n-a'. */
  status: 'received' | 'late' | 'upcoming' | 'n-a';
}

/**
 * Calcule le calendrier vaccinal d'un enfant :
 * - `received` : dose cochée dans le bilan du praticien ;
 * - `late`     : dose attendue à cet âge mais non cochée (rattrapage) ;
 * - `upcoming` : dose future (tranche d'âge pas encore atteinte) ;
 * - `n-a`      : hors borne d'âge du vaccin (ex. Vitamine A après 5 ans).
 */
export function buildVaccinationCalendar(
  ageYears: number,
  received: Record<string, boolean | string | undefined>
): CalendarRow[] {
  const ageMonths = Math.max(0, ageYears) * 12;
  return PEV_CALENDAR.map(dose => {
    const due = ageMonths >= dose.ageMonths;
    // Bornes supérieures : doses « campagne » qui s'arrêtent après un âge.
    if (dose.id === 'vitamineA' && ageMonths > 60) return { ...dose, due: false, upcoming: false, status: 'n-a' as const };
    if (dose.id === 'deparasitage' && ageMonths > 180) return { ...dose, due: false, upcoming: false, status: 'n-a' as const };
    if (received[dose.id] === true) return { ...dose, due, upcoming: !due, status: 'received' as const };
    if (due) return { ...dose, due: true, upcoming: false, status: 'late' as const };
    return { ...dose, due: false, upcoming: true, status: 'upcoming' as const };
  });
}

/** Prochaines doses à venir (texte de rendez-vous, champ « prochains vaccins »). */
export function nextVaccinesSummary(rows: CalendarRow[]): string {
  const late = rows.filter(r => r.status === 'late');
  const upcoming = rows.filter(r => r.status === 'upcoming');
  const parts: string[] = [];
  if (late.length) parts.push(`Rattrapage : ${late.map(r => `${r.label} (${r.period})`).join(', ')}`);
  if (upcoming.length) parts.push(`À venir : ${upcoming.map(r => `${r.label} à ${r.period}`).join(', ')}`);
  return parts.join(' — ');
}

/** Nombre de doses en retard (indicateur carnet non à jour). */
export const countLateDoses = (rows: CalendarRow[]): number => rows.filter(r => r.status === 'late').length;
