import { useEffect, useRef } from 'react';
import { useToast } from './Toast';
import { useApp } from '../context/AppContext';
import { getOrderTitle } from '../hooks/useConsultationWorkflow';

/**
 * Fix #28 : notifications inter-postes — écoute le canal BroadcastChannel
 * 'hospi_events' et affiche un toast (et une notification navigateur si
 * autorisée) quand un autre poste crée un ordre. Permet à la pharmacie,
 * au labo, à l'imagerie et aux soins de voir arriver les demandes en direct.
 *
 * Refonte flux : canal retour 'result-ready' — le médecin est notifié quand
 * les intervenants exécutent leurs actions (résultats labo, comptes-rendus
 * imagerie, délivrances pharmacie, constantes infirmières). `critical`
 * déclenche une alerte urgente (valeurs critiques labo).
 */

interface OrderEvent {
  kind: 'new-order';
  orderType: string;
  patientName?: string;
  orderId: string;
  at: string;
}

interface ResultEvent {
  kind: 'result-ready';
  patientId: string;
  patientName?: string;
  type: string;
  summary?: string;
  critical?: boolean;
  at: string;
}

const RESULT_TYPE_LABELS: Record<string, string> = {
  lab_result: 'Résultats de laboratoire',
  imagerie_result: 'Compte-rendu d\'imagerie',
  dispensation: 'Médicaments délivrés',
  constantes: 'Constantes infirmières',
  soin_infirmier: 'Soin infirmier réalisé',
};

const isOrderEvent = (data: unknown): data is OrderEvent =>
  typeof data === 'object' && data !== null && (data as OrderEvent).kind === 'new-order';

const isResultEvent = (data: unknown): data is ResultEvent =>
  typeof data === 'object' && data !== null && (data as ResultEvent).kind === 'result-ready';

export function OrderNotifications() {
  const toast = useToast();
  const { tenantSlug } = useApp();
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    // Multi-établissements : canal scopé — les notifications ne traversent
    // pas les établissements.
    const channel = new BroadcastChannel(tenantSlug ? `hospi_events_${tenantSlug}` : 'hospi_events');
    channelRef.current = channel;
    channel.onmessage = (ev: MessageEvent) => {
      if (isOrderEvent(ev.data)) {
        const patient = ev.data.patientName ? ` — ${ev.data.patientName}` : '';
        const label = getOrderTitle(ev.data.orderType as 'pharmacy' | 'lab' | 'imagerie' | 'nursing');
        toast.info(`${label}${patient} : nouvelle demande reçue du médecin.`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(`Hospitalis — ${label}${patient}`, {
              body: 'Une nouvelle demande vient d\'être prescrite pour votre service.',
              tag: ev.data.orderId,
            });
          } catch {
            // Notification indisponible : le toast suffit.
          }
        }
        return;
      }
      if (isResultEvent(ev.data)) {
        const patient = ev.data.patientName ? ` — ${ev.data.patientName}` : '';
        const label = RESULT_TYPE_LABELS[ev.data.type] || ev.data.type;
        if (ev.data.critical) {
          toast.error(`🚨 VALEURS CRITIQUES${patient} — ${label} : consultation immédiate requise !`);
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(`🚨 Hospitalis — Valeurs critiques${patient}`, {
                body: `${label} : consultation immédiate requise.`,
                tag: `critical-${ev.data.at}`,
              });
            } catch { /* le toast suffit */ }
          }
        } else {
          toast.info(`${label}${patient} : nouveau résultat disponible au dossier du patient.`);
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(`Hospitalis — ${label}${patient}`, {
                body: ev.data.summary || 'Nouveau résultat disponible au dossier du patient.',
                tag: `result-${ev.data.at}`,
              });
            } catch { /* le toast suffit */ }
          }
        }
      }
    };
    return () => { channel.close(); channelRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantSlug]);

  return null;
}
