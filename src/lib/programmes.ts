/**
 * P2 — Programmes spécialisés maternité : PTME, SGBV, PF avancée, infertilité,
 * oncologie gynécologique, codification ICD-10, indicateurs HMIS.
 * Fonctions pures testables — référence OpenMRS / DHIS2 / WHO.
 */

// ── PTME (G2-226→240) ────────────────────────────────────────────────────────

export interface PmtmeData {
  statutVih: 'pos' | 'neg' | 'inconnu';
  chargeVirale?: string;
  cd4?: string;
  regimenTar?: string;
  prophylaxieBebe?: string;
  pcrBebe6Sem?: string;
  partenaireTeste?: string;
  ptmeTransfert?: string;
}

/** Ordres PTME auto-générés à la CPN1 d'une patiente VIH+. */
export function ptmeOrders(statut: PmtmeData['statutVih']): string[] {
  if (statut !== 'pos') return [];
  return ['Charge virale VIH', 'CD4', 'NFS', 'Créatininémie', 'Transaminases (ASAT/ALAT)'];
}

/** Prophylaxie du nourrisson selon le risque de transmission. */
export function prophylaxieNourrisson(mereCvDetectable: boolean, allaitement: boolean): string {
  if (mereCvDetectable) return 'Névirapine sirop 10mg/ml — 12 semaines + ARV pédiatrique';
  if (allaitement) return 'Névirapine sirop 10mg/ml — 6 semaines';
  return 'Névirapine sirop 10ml/ml — 4 semaines';
}

/** Calendrier de suivi PTME nourrisson : PCR naissance, 6 sem, 6 mois, 12 mois, 18 mois. */
export const PTME_BABY_SCHEDULE: { label: string; age: string }[] = [
  { label: 'PCR VIH', age: 'Naissance' },
  { label: 'PCR VIH', age: '6 semaines' },
  { label: 'Test rapide VIH', age: '6 mois' },
  { label: 'Test rapide VIH', age: '12 mois' },
  { label: 'Test rapide VIH', age: '18 mois' },
];

// ── SGBV (G2-241→250) ────────────────────────────────────────────────────────

export interface SgbvChecklist {
  pep72h: { done: boolean; doneAt?: string };
  contraceptionUrgence: { done: boolean; doneAt?: string };
  antibio: { done: boolean; doneAt?: string };
  vat: { done: boolean; doneAt?: string };
  gss: { done: boolean; doneAt?: string };
  certificatMedicolegal: { done: boolean; doneAt?: string };
  supportPsycho: { done: boolean; doneAt?: string };
}

export const SGBV_STEPS: { key: keyof SgbvChecklist; label: string; windowHours?: number }[] = [
  { key: 'pep72h', label: 'PEP ARV — dans les 72 h', windowHours: 72 },
  { key: 'contraceptionUrgence', label: 'Contraception d\'urgence — dans les 5 j', windowHours: 120 },
  { key: 'antibio', label: 'Antibiothérapie (IST)', windowHours: 72 },
  { key: 'vat', label: 'VAT + SAT si plaie' },
  { key: 'gss', label: 'Test de grossesse + GSS' },
  { key: 'certificatMedicolegal', label: 'Certificat médicolégal' },
  { key: 'supportPsycho', label: 'Support psychosocial' },
];

/** Fenêtre 72 h pour la PEP : calcule les heures restantes depuis la date du viol. */
export function pepWindowHours(dateViol: string, now = Date.now()): number | null {
  const dv = new Date(dateViol).getTime();
  if (isNaN(dv)) return null;
  const elapsedH = (now - dv) / 3_600_000;
  return Math.max(0, Math.round(72 - elapsedH));
}

// ── PF avancée (G2-251→262) ──────────────────────────────────────────────────

export interface PfMethodEpisode {
  methode: string;
  startedAt: string;
  nextReminder?: string;
  sideEffects?: string;
  discontinued?: { reason: string; date: string };
}

/** Date de rappel injectable DMPA : J+90. */
export function dmpaNextDose(startedAt: string): string {
  return new Date(new Date(startedAt).getTime() + 90 * 86_400_000).toISOString().slice(0, 10);
}

/** Date de retrait implant : 3-5 ans. */
export function implantExpiryDate(startedAt: string, years = 5): string {
  return new Date(new Date(startedAt).getTime() + years * 365 * 86_400_000).toISOString().slice(0, 10);
}

/** Méthodes PF disponibles avec durées de protection. */
export const PF_METHODS: { id: string; label: string; durationYears?: number; reminderDays?: number }[] = [
  { id: 'pilule_c', label: 'Pilule combinée', reminderDays: 30 },
  { id: 'pilule_p', label: 'Micropilule progestative', reminderDays: 30 },
  { id: 'injectable', label: 'Injectable (DMPA)', reminderDays: 90 },
  { id: 'implant', label: 'Implant', durationYears: 5 },
  { id: 'diu_c', label: 'DIU Cuivre', durationYears: 10 },
  { id: 'diu_h', label: 'DIU Hormonal', durationYears: 5 },
  { id: 'preservatif', label: 'Préservatif' },
  { id: 'mama', label: 'MAMA (allaitement)' },
  { id: 'ligation', label: 'Ligation tubaire' },
  { id: 'vasectomie', label: 'Vasectomie (partenaire)' },
];

// ── Infertilité (G2-263→275) ─────────────────────────────────────────────────

export interface InfertilityWorkup {
  dureeMois: number;
  type: 'primaire' | 'secondaire';
  hsg?: string;
  spermogramme1?: string;
  spermogramme2?: string;
  fsh?: string;
  lh?: string;
  prolactine?: string;
  tsh?: string;
  protocole?: 'clomifène' | 'hMG' | 'naturel';
  result?: string;
}

/** Facteurs d'infertilité identifiés. */
export function infertilityFactor(workup: InfertilityWorkup): string {
  if (workup.hsg && /bouch|obstruction|occlusion/i.test(workup.hsg)) return 'Tubaire';
  if (workup.spermogramme1 && /azoospermie|oligozoospermie|nécrospermie/i.test(workup.spermogramme1)) return 'Masculin';
  if (workup.fsh && /anovulation|pas d'ovulation/i.test(workup.fsh)) return 'Ovulatoire';
  return 'À explorer';
}

// ── Oncologie gynécologique (G2-276→285) ─────────────────────────────────────

export type CervicalScreening = 'iva_pos' | 'iva_neg' | 'pap_normal' | 'pap_ascus' | 'pap_lsil' | 'pap_hsil' | 'hpv_pos' | 'hpv_neg';

/** Recommandation de prise en charge selon le résultat du screening. */
export function cervicalRecommendation(result: CervicalScreening): string {
  switch (result) {
    case 'iva_pos': return 'Cryothérapie ou LEEP — traitement immédiat (screening positif)';
    case 'pap_ascus': return 'Test HPV ou colposcopie de confirmation';
    case 'pap_lsil': return 'Colposcopie + biopsie';
    case 'pap_hsil': return 'Colposcopie URGENTE + biopsie — risque de cancer';
    case 'hpv_pos': return 'Colposcopie + cytopathie de confirmation';
    default: return 'Re-screening dans 3 ans (IVA) ou 5 ans (HPV)';
  }
}

/** Intervalle de re-screening selon le résultat et la méthode. */
export function cervicalRescreenInterval(result: CervicalScreening): number | null {
  if (result === 'iva_neg') return 3;
  if (result === 'hpv_neg') return 5;
  if (result === 'iva_pos' || result === 'pap_hsil') return null; // traitement, pas de re-screening
  return 1;
}

// ── Courbe thermique (G2-263→275) ────────────────────────────────────────────

/**
 * Règle classique de la courbe thermique : ascension ≥ 0,3 °C au-dessus de la
 * moyenne des 6 jours précédents, soutenue 3 jours consécutifs → ovulation.
 * Retourne l'index (0-based) du 1er jour de l'ascension, ou null si monophasique
 * ou si la série est trop courte (minimum 9 mesures).
 */
export function detectOvulationShift(temps: number[]): number | null {
  if (temps.length < 9) return null;
  for (let i = 6; i <= temps.length - 3; i++) {
    const pre = temps.slice(i - 6, i);
    const mean = pre.reduce((a, b) => a + b, 0) / 6;
    if (temps[i] >= mean + 0.3 && temps[i + 1] >= mean + 0.3 && temps[i + 2] >= mean + 0.3) return i;
  }
  return null;
}

// ── Codification ICD-10 (G2-286) ─────────────────────────────────────────────

export interface Icd10Code { code: string; label: string; }

/** Codes ICD-10 fréquents en maternité (chapitre O + P). */
export const ICD10_MATERNITY: Icd10Code[] = [
  { code: 'O00', label: 'Grossesse extra-utérine' },
  { code: 'O03', label: 'Avortement spontané' },
  { code: 'O06', label: 'Avortement non précisé' },
  { code: 'O10', label: 'HTA préexistante compliquant la grossesse' },
  { code: 'O11', label: 'Prééclampsie préexistante avec protéinurie' },
  { code: 'O12', label: 'Œdèmes et protéinurie sans HTA' },
  { code: 'O13', label: 'HTA gestationnelle sans protéinurie' },
  { code: 'O14', label: 'Prééclampsie' },
  { code: 'O15', label: 'Éclampsie' },
  { code: 'O20', label: 'Hémorragie au début de la grossesse' },
  { code: 'O21', label: 'Vomissements excessifs de la grossesse' },
  { code: 'O23', label: 'Infections des voies urinaires pendant la grossesse' },
  { code: 'O24', label: 'Diabète pendant la grossesse' },
  { code: 'O26', label: 'Complications liées à la grossesse (autres)' },
  { code: 'O30', label: 'Grossesses multiples' },
  { code: 'O36', label: 'Soins maternels pour problèmes fœtaux' },
  { code: 'O40', label: 'Oligoamnios' },
  { code: 'O41', label: 'Anomalies du liquide amniotique' },
  { code: 'O42', label: 'Rupture prématurée des membranes' },
  { code: 'O44', label: 'Placenta praevia' },
  { code: 'O45', label: 'Décollement placentaire' },
  { code: 'O46', label: 'Hémorragie antepartum' },
  { code: 'O47', label: 'Faux travail' },
  { code: 'O48', label: 'Grossesse prolongée' },
  { code: 'O60', label: 'Menace d\'accouchement prématuré' },
  { code: 'O62', label: 'Anomalies de la dynamique du travail' },
  { code: 'O63', label: 'Travail prolongé' },
  { code: 'O64', label: 'Accouchement en présentation dystocique' },
  { code: 'O71', label: 'Traumatisme obstétrical' },
  { code: 'O72', label: 'Hémorragie du post-partum' },
  { code: 'O75', label: 'Complications du travail et de l\'accouchement' },
  { code: 'O80', label: 'Accouchement eutocique unique' },
  { code: 'O82', label: 'Accouchement unique par césarienne' },
  { code: 'O85', label: 'Septicémie puerpérale' },
  { code: 'O91', label: 'Infections du post-partum' },
  { code: 'P00', label: 'Fétus et nouveau-né affectés par des facteurs maternels' },
  { code: 'P05', label: 'Retard de croissance et malnutrition fœtale' },
  { code: 'P07', label: 'Troubles liés à la durée de la grossesse' },
  { code: 'P22', label: 'Détresse respiratoire du nouveau-né' },
  { code: 'P36', label: 'Septicémie bactérienne du nouveau-né' },
  { code: 'P59', label: 'Ictère néonatal' },
];

/** Recherche ICD-10 par code ou libellé (autocomplete). */
export function searchIcd10(query: string): Icd10Code[] {
  const q = query.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!q) return [];
  return ICD10_MATERNITY.filter(c => {
    const code = c.code.toLowerCase();
    const label = c.label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return code.includes(q) || label.includes(q);
  }).slice(0, 8);
}

// ── Classification de Robson (G2-292) ────────────────────────────────────────

export interface RobsonInput {
  nullipare: boolean;
  singleton: boolean;
  cephalique: boolean;
  transverse: boolean;
  terme: boolean;
  spontane: boolean;
  césarienneAvantTravail: boolean;
  precedentesCesariennes: number;
}

/** Classification de Robson (1-10) pour l'analyse du taux de césarienne. */
export function robsonClassification(r: RobsonInput): number {
  // Ordre de classification Robson : transverse > multiple > prématuré > précédente CS > siège > spontané/déclenché
  if (r.transverse) return 9;                    // Groupe 9 : transverse/oblique
  if (!r.singleton) return 8;                    // Groupe 8 : grossesses multiples
  if (!r.terme) return 10;                       // Groupe 10 : prématuré (< 37 SA)
  if (r.precedentesCesariennes > 0) return 5;    // Groupe 5 : précédente CS
  if (!r.cephalique) return 6;                   // Groupe 6 : siège sans précédente CS
  if (r.césarienneAvantTravail || !r.spontane) { // Déclenché ou césarienne avant travail
    return r.nullipare ? 2 : 4;
  }
  return r.nullipare ? 1 : 3;                    // Spontané
}

// ── Indicateurs HMIS (G2-291) ────────────────────────────────────────────────

export interface HmisIndicator {
  key: string;
  label: string;
  value: number;
  target?: string;
}

/** Calcule les indicateurs HMIS mensuels de la maternité. */
export function computeHmisIndicators(data: {
  anc1Count: number;
  anc4Count: number;
  anc8Count: number;
  deliveriesVb: number;
  deliveriesCs: number;
  stillbirths: number;
  maternalDeaths: number;
  pphCases: number;
  transfusions: number;
  totalWomen1549: number;
  activePregnancies: number;
  bedsMaternite: number;
  bedsOccupied: number;
}): HmisIndicator[] {
  const deliveries = data.deliveriesVb + data.deliveriesCs;
  const csRate = deliveries > 0 ? Math.round((data.deliveriesCs / deliveries) * 100) : 0;
  const stillbirthRate = deliveries > 0 ? Math.round((data.stillbirths / deliveries) * 1000) : 0;
  const pphRate = deliveries > 0 ? Math.round((data.pphCases / deliveries) * 100) : 0;
  const occupancy = data.bedsMaternite > 0 ? Math.round((data.bedsOccupied / data.bedsMaternite) * 100) : 0;
  const anc4Coverage = data.totalWomen1549 > 0 ? Math.round((data.anc4Count / data.totalWomen1549) * 100) : 0;
  return [
    { key: 'anc1', label: 'CPN 1 (1re visite)', value: data.anc1Count },
    { key: 'anc4', label: 'CPN 4+ (couverture)', value: data.anc4Count, target: `${anc4Coverage}%` },
    { key: 'anc8', label: '8 contacts OMS (couverture)', value: data.anc8Count },
    { key: 'deliveries_vb', label: 'Accouchements voie basse', value: data.deliveriesVb },
    { key: 'deliveries_cs', label: 'Césariennes', value: data.deliveriesCs, target: `Taux ${csRate}% (OMS 10-15%)` },
    { key: 'cs_rate', label: 'Taux de césarienne', value: csRate, target: '10-15%' },
    { key: 'stillbirth', label: 'Morts fœtales (‰ naissances)', value: stillbirthRate, target: '< 10‰' },
    { key: 'pph', label: 'Cas HPP', value: data.pphCases, target: `${pphRate}% des accouchements` },
    { key: 'transfusion', label: 'Transfusions', value: data.transfusions },
    { key: 'maternal_death', label: 'Décès maternels (MDSR)', value: data.maternalDeaths },
    { key: 'occupancy', label: 'Taux d\'occupation maternité', value: occupancy, target: `${occupancy}%` },
    { key: 'active_preg', label: 'Grossesses actives suivies', value: data.activePregnancies },
  ];
}
