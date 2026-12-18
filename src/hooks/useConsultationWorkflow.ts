import { useCallback, useMemo } from 'react';
import { useApp, ModuleType, Order, OrderType, PRICING_CATALOG, generateId, findCatalogDrug } from '../context/AppContext';
import { DictatedOrders, formatMedication } from '../components/MedicalDictation';

/**
 * Hook partagé des 3 pages de consultation (fix 6 : déduplication ~300 lignes
 * strictement identiques entre DoctorPage / GynecoPage / PediatriePage).
 * Chaque page garde ses blocs de spécialité uniques ; tout le reste vit ici.
 */

/** Titres d'affichage des types d'ordres. */
export function getOrderTitle(type: OrderType): string {
  switch (type) {
    case 'pharmacy': return 'Ordonnance Pharmaceutique';
    case 'lab': return 'Bon de Biologie';
    case 'imagerie': return "Bon d'Imagerie";
    case 'nursing': return 'Bon de Soins Infirmiers';
    case 'forfait': return 'Forfait Obstétrique';
    default: return 'Prescription';
  }
}

/** Services de transfert — le service courant est exclu (audit B4 : pas de boucle). */
export function buildAvailableServices(activeModules: Record<ModuleType, boolean>, currentTargetService?: string) {
  return [
    { id: '', label: 'Ne pas transférer (Clôturer le dossier)' },
    { id: 'general', label: 'Médecine Générale' },
    ...(activeModules.cardiologie && currentTargetService !== 'cardiologie' ? [{ id: 'cardiologie', label: 'Cardiologie' }] : []),
    ...(activeModules.gynecologie && currentTargetService !== 'gynecologie' ? [{ id: 'gynecologie', label: 'Gynécologie-Obstétrique' }] : []),
    ...(activeModules.pediatrie && currentTargetService !== 'pediatrie' ? [{ id: 'pediatrie', label: 'Pédiatrie' }] : []),
    ...(activeModules.chirurgie && currentTargetService !== 'chirurgie' ? [{ id: 'chirurgie', label: 'Chirurgie' }] : []),
  ];
}

/** Normalise une chaîne dictée (minuscules, sans accents, espaces trimmés). */
export function normalizeDictation(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

/** Mapping service dicté → id de service. */
export const SERVICES_DICTEE: Record<string, string> = {
  'general': 'general', 'generale': 'general', 'medecine generale': 'general',
  'cardiologie': 'cardiologie',
  'gynecologie': 'gynecologie', 'gyneco obstetrique': 'gynecologie',
  'pediatrie': 'pediatrie',
  'chirurgie': 'chirurgie',
};

/** Résultat de l'extraction d'orientation/hospitalisation d'une dictée. */
export interface ExtractedOrientation {
  hospitalize: boolean;
  transferTarget: string;
  label: string | null;
}

/** Fix F1 : extrait l'orientation/hospitalisation dictée (hospitalisation prioritaire). */
export function extractOrientation(f: Record<string, string>, currentTargetService?: string): { remainingFields: Record<string, string>; orientation: ExtractedOrientation } {
  const { ...rest } = f;
  const remainingFields = { ...rest };
  const hospitalisation = normalizeDictation(remainingFields.hospitalisation ?? '');
  delete remainingFields.hospitalisation;
  const orientation = normalizeDictation(remainingFields.orientation ?? '');
  delete remainingFields.orientation;

  if (/^(oui|vrai|true|yes|1)/.test(hospitalisation)) {
    return { remainingFields, orientation: { hospitalize: true, transferTarget: '', label: 'Hospitalisation' } };
  }
  if (orientation && SERVICES_DICTEE[orientation]) {
    const cible = SERVICES_DICTEE[orientation];
    if (cible !== currentTargetService) {
      return { remainingFields, orientation: { hospitalize: false, transferTarget: cible, label: `Transfert ${cible}` } };
    }
    // même service → ignoré (audit B4 : pas de boucle de facturation)
  }
  return { remainingFields, orientation: { hospitalize: false, transferTarget: '', label: null } };
}

/**
 * Crée les Order réels à partir des actes dictés — tarifs = catalogue,
 * jamais inventés (41 lignes dupliquées × 3 dans les pages avant extraction).
 */
export function applyDictatedOrders(
  addOrder: (order: Order) => void,
  patientId: string | null,
  prescribedBy: string,
  orders: DictatedOrders,
  getPricing: (key: string) => number
): string[] {
  if (!patientId) return [];
  const labels: string[] = [];
  const base = { patientId, status: 'pending' as const, date: new Date().toISOString(), prescribedBy };

  if (orders.medications.length > 0) {
    // Audit HIS : la dictée applique les PRIX CATALOGUE par médicament (comme une
    // ordonnance manuelle) — fini les ordonnances dictées facturées 0 FG.
    const dictFee = orders.medications.reduce((sum, m) => {
      // Le dosage fait partie de la discrimination catalogue : « Paracétamol 1000mg » ≠ 500mg
      return sum + (findCatalogDrug(`${m.medicament} ${m.dosage ?? ''}`.trim())?.price ?? findCatalogDrug(m.medicament)?.price ?? 0);
    }, 0);
    addOrder({
      id: generateId('ORD'), type: 'pharmacy', ...base,
      details: orders.medications.map(formatMedication).join('\n'),
      fee: dictFee,
    });
    labels.push(`Ordonnance (${orders.medications.length} médicament${orders.medications.length > 1 ? 's' : ''})`);
  }
  if (orders.labTests.length > 0) {
    addOrder({
      id: generateId('ORD'), type: 'lab', ...base,
      details: `Analyses demandées :\n${orders.labTests.map(t => `- ${t}`).join('\n')}`,
      fee: getPricing('lab'),
    });
    labels.push(`Bon biologique (${orders.labTests.length} analyse${orders.labTests.length > 1 ? 's' : ''})`);
  }
  orders.imagingExams.forEach(im => {
    addOrder({
      id: generateId('ORD'), type: 'imagerie', ...base,
      details: `Type: ${im.type}\nRégion: ${im.region ?? '-'}\nIndication Clinique: ${im.indication ?? '-'}`,
      fee: getPricing('imagerie'),
    });
  });
  if (orders.imagingExams.length > 0) {
    labels.push(`Imagerie (${orders.imagingExams.length} examen${orders.imagingExams.length > 1 ? 's' : ''})`);
  }
  if (orders.nursingCare.length > 0) {
    addOrder({
      id: generateId('ORD'), type: 'nursing', ...base,
      details: orders.nursingCare.join('\n'),
      fee: getPricing('nursing'),
    });
    labels.push(`Soins infirmiers (${orders.nursingCare.length})`);
  }
  return labels;
}

/**
 * Hook principal : expose la logique de workflow commune aux 3 pages de
 * consultation (fix 7 : useMemo sur les états dérivés chauds).
 */
export function useConsultationWorkflow(selectedPatientId: string | null) {
  const { patients, orders, currentUser, activeModules, addOrder, cancelOrder, renewOrder, getPricing, architectureMode } = useApp();

  /** File du médecin : payés d'abord, filtrés par service (polyclinique), actifs avant traités, urgences gynéco/pédiatrie gérées par la page. */
  const myPatients = useMemo(
    () => patients
      .filter(p => {
        if (p.status === 'deceased') return false;
        if (p.status === 'waiting_payment' && !p.paymentDeferred) return false;
        if (!p.consultationFeePaid && !p.paymentDeferred) return false;
        // Cloisonnement polyclinique uniquement — en mode Clinic (parcours unifié)
        // le filtre par service résiduel est ignoré.
        const myService = architectureMode === 'polyclinic' ? currentUser?.service?.trim().toLowerCase() : '';
        if (myService && myService !== 'general' && myService !== p.targetService.trim().toLowerCase()) {
          return false;
        }
        return true;
      })
      .sort((a, b) =>
        Number(a.status === 'treated') - Number(b.status === 'treated') ||
        (a.arrivalTime ?? '').localeCompare(b.arrivalTime ?? '')
      ),
    [patients, currentUser?.service, architectureMode]
  );

  const selectedPatient = useMemo(
    () => patients.find(p => p.id === selectedPatientId),
    [patients, selectedPatientId]
  );

  /** Ordres actifs du patient sélectionné (pending / paid / completed — annulés exclus). */
  const activePatientOrders = useMemo(
    () => selectedPatientId
      ? orders.filter(o => o.patientId === selectedPatientId && ['pending', 'paid', 'completed'].includes(o.status))
      : [],
    [orders, selectedPatientId]
  );

  /** Fix #10 : ordres pharmacie exécutés, renouvelables (traitement chronique). */
  const renewableOrders = useMemo(
    () => selectedPatientId
      ? orders.filter(o => o.patientId === selectedPatientId && o.type === 'pharmacy' && o.status === 'completed')
      : [],
    [orders, selectedPatientId]
  );

  /** Services de transfert disponibles (memoïsés, service courant exclu). */
  const availableServices = useMemo(
    () => buildAvailableServices(activeModules, selectedPatient?.targetService),
    [activeModules, selectedPatient?.targetService]
  );

  /** Applique les actes dictés au contexte (retourne les libellés appliqués). */
  const createDictatedOrders = useCallback(
    (orders: DictatedOrders): string[] =>
      applyDictatedOrders(addOrder, selectedPatientId, currentUser?.name ?? '', orders, getPricing),
    [addOrder, selectedPatientId, currentUser?.name]
  );

  return {
    myPatients,
    selectedPatient,
    activePatientOrders,
    renewableOrders,
    availableServices,
    createDictatedOrders,
    cancelOrder,
    renewOrder,
  };
}

