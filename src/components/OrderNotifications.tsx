import { useEffect, useRef } from 'react';
import { useToast } from './Toast';
import { getOrderTitle } from '../hooks/useConsultationWorkflow';

/**
 * Fix #28 : notifications inter-postes — écoute le canal BroadcastChannel
 * 'hospi_events' et affiche un toast (et une notification navigateur si
 * autorisée) quand un autre poste crée un ordre. Permet à la pharmacie,
 * au labo, à l'imagerie et aux soins de voir arriver les demandes en direct.
 */

interface OrderEvent {
  kind: 'new-order';
  orderType: string;
  patientName?: string;
  orderId: string;
  at: string;
}

const isOrderEvent = (data: unknown): data is OrderEvent =>
  typeof data === 'object' && data !== null && (data as OrderEvent).kind === 'new-order';

export function OrderNotifications() {
  const toast = useToast();
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('hospi_events');
    channelRef.current = channel;
    channel.onmessage = (ev: MessageEvent) => {
      if (!isOrderEvent(ev.data)) return;
      const patient = ev.data.patientName ? ` — ${ev.data.patientName}` : '';
      const label = getOrderTitle(ev.data.orderType as 'pharmacy' | 'lab' | 'imagerie' | 'nursing');
      toast.info(`${label}${patient} : nouvelle demande reçue du médecin.`);
      // Notification navigateur (si la permission a déjà été accordée)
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
    };
    return () => { channel.close(); channelRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
