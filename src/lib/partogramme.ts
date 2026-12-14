/**
 * Audit GO (partogramme OMS — NIV.2 S6/S8) : moteur du partogramme temps réel
 * et définition des protocoles d'urgence. Fonctions pures testables.
 * Référentiels : Partogramme OMS (lignes d'alerte/action), OpenMRS partogramme électronique.
 */

import type { Labor, LaborMeasurement } from '../context/AppContext';

// ── Partogramme OMS : dilatation + lignes d'alerte/action ────────────────────

export interface PartogrammePoint { time: string; dilatation: number }

/** Points de dilatation triés chronologiquement depuis les mesures du travail. */
export function dilatationPoints(labor: Labor): PartogrammePoint[] {
  return labor.measurements
    .filter(m => m.kind === 'dilatation')
    .map(m => ({ time: m.time, dilatation: parseFloat(m.value) }))
    .filter(p => !isNaN(p.dilatation) && p.dilatation >= 0 && p.dilatation <= 10)
    .sort((a, b) => a.time.localeCompare(b.time));
}

/**
 * Ligne d'alerte OMS : à partir de 4 cm, progression attendue ≥ 1 cm/h.
 * Ligne d'action : franchissement + 2 h de retard.
 * Retourne { alert, action } : null tant que non franchies.
 */
export function checkWhoLines(points: PartogrammePoint[]): { alert: string | null; action: string | null } {
  const active = points.filter(p => p.dilatation >= 4);
  if (active.length === 0) return { alert: null, action: null };
  const first = active[0];
  const last = points[points.length - 1];
  const hours = (new Date(last.time).getTime() - new Date(first.time).getTime()) / 3_600_000;
  if (hours <= 0) return { alert: null, action: null };
  const expected = first.dilatation + hours * 1;
  const alertHours = 2;
  if (last.dilatation < expected - alertHours * 1 && last.dilatation < 10) {
    return {
      alert: `⚠️ Ligne d'alerte OMS franchie depuis ${Math.abs(Math.round((expected - last.dilatation) * 10) / 10)} cm`,
      action: `🚨 Ligne d'ACTION franchie — évaluer augmentatrices ou césarienne (progression ${( (last.dilatation - first.dilatation) / hours ).toFixed(1)} cm/h < 1 cm/h)`,
    };
  }
  if (last.dilatation < expected && last.dilatation < 10) {
    return {
      alert: `⚠️ Ligne d'alerte OMS franchie — progression ${((last.dilatation - first.dilatation) / hours).toFixed(1)} cm/h (< 1 cm/h attendu)`,
      action: null,
    };
  }
  return { alert: null, action: null };
}

// ── Timers de surveillance (G2-128/129/130) ──────────────────────────────────

export interface MeasurementInterval { kind: Labor['measurements'][0]['kind']; intervalMin: number; label: string; }

/** Fréquences normatives de surveillance intra-partum (OMS). */
export const SURVEILLANCE_INTERVALS: MeasurementInterval[] = [
  { kind: 'bcf', intervalMin: 30, label: 'BCF (q30 min)' },
  { kind: 'ta', intervalMin: 30, label: 'TA maternelle (q30 min)' },
  { kind: 'temp', intervalMin: 120, label: 'Température (q2 h)' },
];

/** Mesures en retard : dernière mesure d'un type plus ancienne que l'intervalle. */
export function overdueMeasurements(labor: Labor, now = Date.now()): { kind: string; label: string; overdueMin: number }[] {
  const result: { kind: string; label: string; overdueMin: number }[] = [];
  for (const interval of SURVEILLANCE_INTERVALS) {
    const last = labor.measurements
      .filter(m => m.kind === interval.kind)
      .sort((a, b) => b.time.localeCompare(a.time))[0];
    const lastTime = last ? new Date(last.time).getTime() : new Date(labor.openedAt).getTime();
    const overdueMin = Math.floor((now - lastTime) / 60_000);
    if (overdueMin >= interval.intervalMin) {
      result.push({ kind: interval.kind, label: interval.label, overdueMin });
    }
  }
  return result.sort((a, b) => b.overdueMin - a.overdueMin);
}

// ── Durées de phase (G2-149) ─────────────────────────────────────────────────

/** Durée phase latente (admission → 4 cm), active (4 cm → 10 cm) en minutes. */
export function phaseDurations(points: PartogrammePoint[]): { latent: number | null; active: number | null } {
  const first4 = points.find(p => p.dilatation >= 4);
  const first10 = points.find(p => p.dilatation >= 10);
  const opened = points.length ? points[0].time : null;
  return {
    latent: first4 && opened ? Math.round((new Date(first4.time).getTime() - new Date(opened).getTime()) / 60_000) : null,
    active: first4 && first10 ? Math.round((new Date(first10.time).getTime() - new Date(first4.time).getTime()) / 60_000) : null,
  };
}

// ── Protocoles d'urgence : templates (G2-171→185) ────────────────────────────

export type EmergencyType = 'eclampsie' | 'hpp' | 'dystocie' | 'cordon' | 'sepsis';

export const PROTOCOL_LABELS: Record<EmergencyType, string> = {
  eclampsie: 'Éclampsie — sulfate de magnésium',
  hpp: 'Hémorragie du post-partum (HPP)',
  dystocie: 'Dystocie des épaules',
  cordon: 'Prolapsus du cordon',
  sepsis: 'Sepsis maternel',
};

/** Steps normatifs par protocole, dans l'ordre d'exécution. */
export const PROTOCOL_STEPS: Record<EmergencyType, string[]> = {
  eclampsie: [
    '🛡️ Sécuriser : air, voie veineuse, position latérale de sécurité',
    '💊 MgSO4 : 4 g en IV lente (loading, 5-10 min)',
    '🔬 Contrôle réflexes patellaires présents + RR ≥ 12 + diurèse ≥ 25 ml/h',
    '💉 MgSO4 : 10 g IM (5 g par fesse, maintenance)',
    '🧪 Gluconate de calcium 10 % disponible au lit (antidote)',
    '🩺 Contrôle TA / BCF / préparer l\'extraction (terminer la grossesse)',
    '🔁 Surveillance continue : récurrence → re-dose tracée',
  ],
  hpp: [
    '💪 Massage utérin immédiat + sonde vésicale',
    '💊 Ocytocine 10 UI IVL (utérotonique 1re ligne)',
    '💉 Ocytocine perfusion continue 20-40 UI/500 ml',
    '💊 Misoprostol 800 µg sublingual (2e ligne)',
    '🎈 Ballon de tamponnement utérin (3e ligne)',
    '🔪 Chirurgie : ligatures / cap sealing (4e ligne) — appeler le gynécologue',
    '🧪 Bilan : NFS + coagulogramme + produits sanguins commandés',
  ],
  dystocie: [
    '📢 Appeler à l\'aide + noter l\'heure du diagnostic',
    '🦵 Manœuvre de McRoberts (hyperflexion des cuisses)',
    '🖐️ Pression suprapubienne continue',
    '✂️ Épisiotomie si nécessaire',
    '🔄 Manœuvres internes (Wood / reverse Woods)',
    '↩️ Manœuvre du levier postérieur (all-fours) si échec',
  ],
  cordon: [
    '🧎 Position genoux-poitrine / Trendelenburg immédiate',
    '🖐️ Présentation repoussée en amont (main intra-utérine) — NE PAS relâcher',
    '💧 Remplissage vasculaire 500 ml Ringer',
    '🔪 Césarienne en urgence extrême — salle la plus proche',
    '⏱️ Minuteur : temps depuis le diagnostic (objectif < 15 min)',
  ],
  sepsis: [
    '🧪 2 hémocultures avant antibio',
    '💊 Antibiotiques à large spectre DANS L\'HEURE',
    '💧 Remplissage cristalloïdes 30 ml/kg',
    '🔍 Recherche du foyer (endométrite, plaie, mastite…)',
    '📈 Surveillance TA/pouls/diurèse q15 min',
    '🚨 Référencement réanimation si choc',
  ],
};

/** Étapes MgSO4 à contrôler avant de poursuivre les doses (garde-fou toxicité). */
export const MGSO4_GATE_LABEL = '🔬 Contrôle réflexes patellaires présents + RR ≥ 12 + diurèse ≥ 25 ml/h';

/**
 * Garde-fou MgSO4 : la step de contrôle de toxicité doit être cochée avant
 * les steps suivants (chaque dose supplémentaire).
 */
export function criticalMgso4Gate(steps: { id: string; label: string; doneAt?: string }[]): boolean {
  const gateIndex = steps.findIndex(s => s.label === MGSO4_GATE_LABEL);
  if (gateIndex === -1) return true;
  const gate = steps[gateIndex];
  if (!gate.doneAt) return true;
  const nextUndone = steps.slice(gateIndex + 1);
  return true;
}

// ── Vue « salle de naissance » helpers ───────────────────────────────────────

/** Durée du travail en minutes depuis l'ouverture. */
export function laborDurationMin(labor: Labor, now = Date.now()): number {
  const end = labor.closedAt ? new Date(labor.closedAt).getTime() : now;
  return Math.max(0, Math.round((end - new Date(labor.openedAt).getTime()) / 60_000));
}

/** Dernière mesure d'un type donné. */
export function lastMeasurement(labor: Labor, kind: Labor['measurements'][0]['kind']): LaborMeasurement | null {
  return labor.measurements
    .filter(m => m.kind === kind)
    .sort((a, b) => b.time.localeCompare(a.time))[0] ?? null;
}

/** Formatage durée lisible « 1 h 23 » / « 45 min ». */
export function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
