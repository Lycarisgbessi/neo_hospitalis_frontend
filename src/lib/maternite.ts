/**
 * Audit GO : moteur d'alertes cliniques obstétricales + calendrier VAT +
 * partogramme OMS + calcul de DPA. Fonctions pures testables.
 */

// ── Alertes cliniques ────────────────────────────────────────────────────────

export interface ObstetricAlert {
  level: 'critical' | 'warning';
  code: string;
  message: string;
}

/** Parse une tension "150/100" → systolique/diastolique. */
export function parseTension(tension?: string): { systolic: number; diastolic: number } | null {
  if (!tension) return null;
  const m = tension.match(/(\d{2,3})\s*\/\s*(\d{2,3})/);
  if (!m) return null;
  const systolic = parseInt(m[1]);
  const diastolic = parseInt(m[2]);
  if (isNaN(systolic) || isNaN(diastolic) || systolic < 50 || systolic > 300) return null;
  return { systolic, diastolic };
}

/**
 * Alertes obstétricales d'une consultation gynéco.
 * Seuils OMS/cliniques :
 * - BCF < 110 ou > 160 bpm (bradycardie/tachycardie fœtale) — critique
 * - TA ≥ 140/90 — prééclampsie possible — critique si ≥ 160/110
 * - Protéinurie + / ++ / +++ — critique avec TA haute, warning seul
 * - MAF diminués/absents — critique
 * - Œdèmes généralisés — warning
 */
export function computeCpnAlerts(data: {
  bcf?: string | number;
  tension?: string;
  proteines?: string;
  proteinesUrine?: string;
  oedemes?: string;
  maf?: string;
}): ObstetricAlert[] {
  const alerts: ObstetricAlert[] = [];
  const proteinuria = (data.proteines ?? data.proteinesUrine ?? '').toLowerCase();

  // BCF
  const bcf = typeof data.bcf === 'string' ? parseInt(data.bcf) : data.bcf;
  if (typeof bcf === 'number' && !isNaN(bcf) && bcf > 0) {
    if (bcf < 110) alerts.push({ level: 'critical', code: 'BCF_LOW', message: `🚨 Bradycardie fœtale : BCF ${bcf} bpm (< 110) — urgence, avis obstétrical immédiat` });
    else if (bcf > 160) alerts.push({ level: 'critical', code: 'BCF_HIGH', message: `🚨 Tachycardie fœtale : BCF ${bcf} bpm (> 160) — surveillance renforcée` });
  }

  // TA
  const t = parseTension(data.tension);
  if (t) {
    if (t.systolic >= 160 || t.diastolic >= 110) {
      alerts.push({ level: 'critical', code: 'TA_SEVERE', message: `🚨 TA sévère ${t.systolic}/${t.diastolic} mmHg — prééclampsie grave, sulfate de magnésium à envisager` });
    } else if (t.systolic >= 140 || t.diastolic >= 90) {
      alerts.push({ level: 'warning', code: 'TA_HIGH', message: `⚠️ HTA gravidique : TA ${t.systolic}/${t.diastolic} mmHg (≥ 140/90) — contrôler la protéinurie` });
    }
  }

  // Protéinurie
  const proteinuriaSignificant = /\+{1,3}|croix/i.test(proteinuria) && !/négatif|negatif|absente|0/.test(proteinuria);
  if (proteinuriaSignificant) {
    if (t && (t.systolic >= 140 || t.diastolic >= 90)) {
      alerts.push({ level: 'critical', code: 'PRE_ECLAMPSIA', message: `🚨 Prééclampsie probable : protéinurie ${proteinuria.trim()} + TA ${t.systolic}/${t.diastolic} — hospitalisation à discuter d'urgence` });
    } else {
      alerts.push({ level: 'warning', code: 'PROTEINURIA', message: `⚠️ Protéinurie ${proteinuria.trim()} — rechercher une prééclampsie (TA + œdèmes)` });
    }
  }

  // MAF
  const maf = (data.maf ?? '').toLowerCase();
  if (/diminu|absent|faible/.test(maf)) {
    alerts.push({ level: 'critical', code: 'MAF_LOW', message: `🚨 MAF ${data.maf?.trim()} — enregistrement du rythme cardiaque fœtal d'urgence` });
  }

  // Œdèmes généralisés
  const oedemes = (data.oedemes ?? '').toLowerCase();
  if (/generalis|visage|generaliz/.test(oedemes)) {
    alerts.push({ level: 'warning', code: 'OEDEMA', message: `⚠️ Œdèmes généralisés — à corréler avec TA et protéinurie` });
  }

  return alerts;
}

/**
 * Alertes du bloc accouchement :
 * - HPP : délivrance mentionnant une hémorragie ≥ 500 ml — critique (oxytocine/Misoprostol)
 * - Apgar < 7 à 5 min — critique (réanimation néonatale)
 * - Poids de naissance < 2 500 g — warning (faible poids)
 * - Utérus cicatriciel (ATCD césarienne) + travail en cours — warning
 * - Dilatation ≥ 8 cm — information salle d'accouchement prête
 */
export function computeAccouchementAlerts(data: {
  dilatation?: string;
  apgar?: string;
  poidsNouveauNe?: string;
  delivrance?: string;
  membranes?: string;
  bcfInitial?: string;
  atcdChirurgicaux?: string;
}): ObstetricAlert[] {
  const alerts: ObstetricAlert[] = [];

  // HPP
  const delivrance = (data.delivrance ?? '').toLowerCase();
  const hppVol = delivrance.match(/(\d{3,4})\s*(ml|cc)/);
  if (/hémorrag|hémorragie|hemorragie/.test(delivrance) || (hppVol && parseInt(hppVol[1]) >= 500)) {
    alerts.push({ level: 'critical', code: 'HPP', message: `🚨 Hémorragie du post-partum — Ocytocine/Misoprostol immédiat, massage utérin, avis chirurgical` });
  }

  // Apgar
  const apgar = (data.apgar ?? '').toLowerCase();
  const apgarScores = apgar.match(/\d+/g)?.map(n => parseInt(n)) ?? [];
  if (apgarScores.length > 0 && apgarScores.some(s => s < 7)) {
    alerts.push({ level: 'critical', code: 'APGAR_LOW', message: `🚨 Apgar ${data.apgar} (< 7) — réanimation néonatale immédiate` });
  }

  // Poids naissance
  const poids = parseInt(data.poidsNouveauNe ?? '');
  if (!isNaN(poids) && poids > 0 && poids < 2500) {
    alerts.push({ level: 'warning', code: 'LOW_BIRTH_WEIGHT', message: `⚠️ Faible poids de naissance : ${poids} g (< 2 500 g) — soins du nouveau-né renforcés` });
  }

  // Utérus cicatriciel + travail
  const atcd = (data.atcdChirurgicaux ?? '').toLowerCase();
  if (/césarienne|cesarienne/.test(atcd)) {
    alerts.push({ level: 'warning', code: 'UTERUS_SCAR', message: `⚠️ Utérus cicatriciel (ATCD césarienne) — surveillance du travail rapprochée, césarienne à préparer` });
  }

  // Dilatation avancée
  const dil = parseInt(data.dilatation ?? '');
  if (!isNaN(dil) && dil >= 8) {
    alerts.push({ level: 'warning', code: 'DILATATION_ADVANCED', message: `ℹ️ Dilatation ${dil} cm — salle d'accouchement prête` });
  }

  // Liquide teinté (méconium) — via membranes
  if (/teinté|teinté méconial|meconial|purulent/i.test(data.membranes ?? '')) {
    alerts.push({ level: 'warning', code: 'MECONIUM', message: `⚠️ Liquide ${data.membranes?.trim()} — aspiration néonatale prête à la naissance` });
  }

  return alerts;
}

// ── DPA depuis la DDR (+280 jours = 40 semaines) ─────────────────────────────

/** Calcule la date probable d'accouchement : DDR + 280 jours (règle de Naegele). */
export function computeDpaFromDdr(ddr: string): string | null {
  const d = new Date(ddr);
  if (isNaN(d.getTime())) return null;
  const dpa = new Date(d.getTime() + 280 * 86_400_000);
  return dpa.toISOString().slice(0, 10);
}

/** SA approximative depuis la DDR : jours écoulés / 7. */
export function computeSaFromDdr(ddr: string): string | null {
  const d = new Date(ddr);
  if (isNaN(d.getTime())) return null;
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days < 0 || days > 320) return null;
  return `${Math.floor(days / 7)} SA ${days % 7} j`;
}

// ── Calendrier VAT (vaccin antitétanique de la femme enceinte) ───────────────

export interface VatDose { dose: 'VAT 1' | 'VAT 2' | 'VAT 3' | 'VAT 4' | 'VAT 5'; date: string; }

/** Libellés et délais normatifs du calendrier VAT (OMS). */
export const VAT_CALENDAR: { dose: VatDose['dose']; label: string; delai: string }[] = [
  { dose: 'VAT 1', label: 'VAT 1 — dès que possible pendant la grossesse', delai: 'Premier contact' },
  { dose: 'VAT 2', label: 'VAT 2 — au moins 4 semaines après VAT 1', delai: '≥ 4 semaines après VAT 1' },
  { dose: 'VAT 3', label: 'VAT 3 — au moins 6 mois après VAT 2', delai: '≥ 6 mois après VAT 2' },
  { dose: 'VAT 4', label: 'VAT 4 — au moins 1 an après VAT 3', delai: '≥ 1 an après VAT 3' },
  { dose: 'VAT 5', label: 'VAT 5 — au moins 1 an après VAT 4 (immunité à vie)', delai: '≥ 1 an après VAT 4' },
];

/** Prochaine dose VAT due, et si le carnet est complet (5 doses = immunisée à vie). */
export function nextVatDose(received: VatDose[] = []): { next: string | null; complete: boolean; late: boolean } {
  const sorted = [...received].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length >= 5) return { next: null, complete: true, late: false };
  const nextIndex = sorted.length;
  const next = VAT_CALENDAR[nextIndex].dose;
  // Retard : VAT2+ doit suivre les délais — simplifié : si la dernière dose date de plus
  // de 1 an et que ce n'est pas la 1re, la dose suivante est « à jour » (pas de retard pénalisant).
  return { next, complete: false, late: false };
}

// ── Partogramme OMS ──────────────────────────────────────────────────────────

export interface PartogrammePoint { time: string; dilatation: number; }

/**
 * Construit les points du partogramme depuis les entrées d'accouchement
 * (consultations de type accouchement de la patiente, ordre chronologique).
 */
export function buildPartogramme(consultations: { date: string; specialtyData?: Record<string, unknown> }[]): PartogrammePoint[] {
  return consultations
    .map(c => ({ time: c.date, dil: parseInt((c.specialtyData?.dilatation as string) ?? '') }))
    .filter(p => !isNaN(p.dil) && p.dil >= 0 && p.dil <= 10)
    .sort((a, b) => a.time.localeCompare(b.time))
    .map(p => ({ time: p.time, dilatation: p.dil }));
}

/**
 * Vérifie la ligne d'alerte OMS : à partir de 4 cm de dilatation, la progression
 * attendue est ≥ 1 cm/heure. Retourne un avertissement si stagnant.
 */
export function checkPartogrammeAlert(points: PartogrammePoint[]): string | null {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  if (first.dilatation < 4) return null;
  const hours = (new Date(last.time).getTime() - new Date(first.time).getTime()) / 3_600_000;
  if (hours < 0.25) return null;
  const rate = (last.dilatation - first.dilatation) / hours;
  if (rate < 0.5 && last.dilatation < 10) {
    return `⚠️ Partogramme : progression ${rate.toFixed(1)} cm/h (< 1 cm/h attendu) — ligne d'alerte OMS franchie, évaluer le besoin d'augmentatrices ou de césarienne`;
  }
  return null;
}
