import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, FileText, Pill, TestTube, Crosshair, Syringe, CreditCard, Phone, MapPin, HeartPulse } from 'lucide-react';
import { useApp, Patient, Order } from '../context/AppContext';
import { Badge } from './ui/Badge';
import { cn } from '../lib/utils';
import { getOrderTitle } from '../hooks/useConsultationWorkflow';

/**
 * Fix #14 : recherche patient globale — accessible depuis toutes les pages
 * (bouton flottant + raccourci Ctrl+K). Montre le statut en temps réel et
 * l'ouverture d'une fiche synthétique (identité, ordres actifs, paiements).
 */

const STATUS_LABELS: Record<Patient['status'], { label: string; className: string }> = {
  registered: { label: 'Enregistré', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  waiting_payment: { label: 'Attente caisse', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  waiting_consultation: { label: 'Attente consultation', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  consultation: { label: 'En consultation', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  treated: { label: 'Traité / Sorti', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  hospitalized: { label: 'Hospitalisé', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  deceased: { label: 'Décédé', className: 'bg-slate-200 text-slate-600 border-slate-300' },
};

const ORDER_ICONS: Record<string, typeof Pill> = { pharmacy: Pill, lab: TestTube, imagerie: Crosshair, nursing: Syringe };

const SERVICE_LABELS: Record<string, string> = {
  general: 'Médecine Générale', cardiologie: 'Cardiologie', gynecologie: 'Gynécologie',
  pediatrie: 'Pédiatrie', chirurgie: 'Chirurgie',
};

export function GlobalPatientSearch() {
  const { patients, orders, payments, consultations } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Patient | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Raccourci Ctrl+K (ou Cmd+K) pour ouvrir la recherche
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(v => !v);
      }
      if (e.key === 'Escape') { setOpen(false); setSelected(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    else { setQuery(''); setSelected(null); }
  }, [open]);

  /** Normalisation : minuscules sans accents pour une recherche tolérante. */
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const results = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return patients.slice(0, 8);
    return patients.filter(p =>
      norm(p.name).includes(q) ||
      p.id.toLowerCase().includes(q) ||
      (p.phone ?? '').includes(q) ||
      norm(p.motherName ?? '').includes(q)
    ).slice(0, 12);
  }, [query, patients]);

  const patientOrders = useMemo(
    () => selected ? orders.filter(o => o.patientId === selected.id && o.status !== 'cancelled') : [],
    [orders, selected]
  );
  const patientPayments = useMemo(
    () => selected ? payments.filter(p => p.patientId === selected.id) : [],
    [payments, selected]
  );
  const lastConsultation = useMemo(() => {
    if (!selected?.history?.length) return null;
    const ids = [...selected.history].reverse();
    return ids.map(id => consultations.find(c => c.id === id)).find(Boolean) ?? null;
  }, [consultations, selected]);

  return (
    <>
      {/* Bouton flottant — visible sur toutes les pages */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 h-11 pl-4 pr-3 rounded-full bg-slate-900 text-white shadow-2xl hover:bg-slate-800 hover:scale-105 transition-all duration-200 group"
        title="Recherche patient globale (Ctrl+K)"
        aria-label="Recherche patient globale"
      >
        <Search className="w-4 h-4 text-blue-400 group-hover:text-blue-300 transition-colors" />
        <span className="text-sm font-medium hidden sm:inline">Rechercher un patient</span>
        <kbd className="hidden md:inline-flex items-center h-5 px-1.5 rounded bg-slate-700 text-[10px] font-bold text-slate-300">Ctrl K</kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-[95] flex items-start justify-center pt-[8vh] px-4">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[80vh] flex flex-col">
            {/* Barre de recherche */}
            <div className="flex items-center border-b border-slate-200 px-4 h-14 shrink-0">
              <Search className="w-5 h-5 text-slate-400 mr-3" />
              <input
                ref={inputRef}
                value={query}
                onChange={e => { setQuery(e.target.value); setSelected(null); }}
                placeholder="Nom, ID, téléphone ou nom de la mère…"
                className="flex-1 text-base outline-none placeholder:text-slate-400"
              />
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Fermer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Fiche patient détaillée */}
            {selected ? (
              <div className="overflow-y-auto p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{selected.name}</h3>
                    <p className="text-sm text-slate-500 mt-0.5">{selected.age} ans • {selected.gender === 'M' ? 'Masculin' : 'Féminin'} • {selected.id}</p>
                  </div>
                  <span className={cn('inline-flex items-center h-7 px-2.5 rounded-full border text-xs font-semibold', STATUS_LABELS[selected.status].className)}>
                    {STATUS_LABELS[selected.status].label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Service cible</p>
                    <p className="font-semibold text-slate-700">{SERVICE_LABELS[selected.targetService] ?? selected.targetService}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-lg">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">Consultation</p>
                    <p className="font-semibold text-slate-700">{selected.consultationFeePaid ? 'Payée ✓' : 'Non payée'}</p>
                  </div>
                  {(selected.phone || selected.neighborhood) && (
                    <div className="p-3 bg-slate-50 rounded-lg col-span-2 flex items-center gap-4 text-slate-600">
                      {selected.phone && <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-400" />{selected.phone}</span>}
                      {selected.neighborhood && <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-slate-400" />{selected.neighborhood}{selected.city ? `, ${selected.city}` : ''}</span>}
                    </div>
                  )}
                </div>

                {lastConsultation?.finalDiagnosis && (
                  <div className="p-3 bg-violet-50 border border-violet-100 rounded-lg">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-violet-500 mb-1">Dernier diagnostic</p>
                    <p className="text-sm font-medium text-violet-900">{lastConsultation.finalDiagnosis}</p>
                  </div>
                )}

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Ordres actifs ({patientOrders.length})</p>
                  {patientOrders.length === 0 ? (
                    <p className="text-sm text-slate-400">Aucun ordre en cours.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {patientOrders.map((o: Order) => {
                        const Icon = ORDER_ICONS[o.type] ?? FileText;
                        return (
                          <div key={o.id} className="flex items-center gap-2.5 p-2.5 bg-slate-50 rounded-lg text-sm">
                            <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="font-medium text-slate-700">{getOrderTitle(o.type)}</span>
                            <span className="text-slate-400 text-xs truncate flex-1">{o.details.split('\n')[0]}</span>
                            <Badge variant={o.status === 'completed' ? 'success' : 'outline'} className="shrink-0">
                              {o.status === 'pending' ? 'En attente' : o.status === 'paid' ? 'Payé' : 'Exécuté'}
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Paiements ({patientPayments.length})</p>
                  {patientPayments.length === 0 ? (
                    <p className="text-sm text-slate-400">Aucun paiement enregistré.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {patientPayments.map(p => (
                        <div key={p.id} className="flex items-center gap-2.5 p-2.5 bg-slate-50 rounded-lg text-sm">
                          <CreditCard className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="font-bold text-slate-800">{p.totalPaid.toLocaleString('fr-GN')} GNF</span>
                          <span className="text-slate-400 text-xs flex-1">{new Date(p.date).toLocaleDateString('fr-FR')}</span>
                          {p.refunded && <Badge variant="destructive" className="shrink-0">Remboursé</Badge>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => setSelected(null)}
                  className="w-full py-2 text-sm font-semibold text-slate-500 hover:text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  ← Retour aux résultats
                </button>
              </div>
            ) : (
              /* Liste de résultats */
              <div className="overflow-y-auto p-2">
                {results.length === 0 ? (
                  <div className="py-10 text-center">
                    <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-500">Aucun patient ne correspond à « {query} ».</p>
                  </div>
                ) : (
                  results.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setSelected(p)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors text-left group"
                    >
                      <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-500 grid place-items-center font-bold text-sm shrink-0 group-hover:bg-blue-50 group-hover:text-blue-600 transition-colors">
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-800 truncate">{p.name}</p>
                        <p className="text-xs text-slate-400">{p.age} ans • {SERVICE_LABELS[p.targetService] ?? p.targetService} • {p.id}</p>
                      </div>
                      <span className={cn('shrink-0 inline-flex items-center h-6 px-2 rounded-full border text-[11px] font-semibold', STATUS_LABELS[p.status].className)}>
                        {STATUS_LABELS[p.status].label}
                      </span>
                    </button>
                  ))
                )}
                <p className="px-3 py-2 text-[11px] text-slate-400 flex items-center gap-1.5">
                  <HeartPulse className="w-3 h-3" /> {patients.length} patient(s) au registre — recherche insensible aux accents
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
