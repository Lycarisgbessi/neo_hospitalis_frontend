import React, { useState, useEffect } from 'react';
import { useApp, Patient } from '../context/AppContext';
import { useAI } from '../context/AIContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Syringe, AlertTriangle, CheckCircle, Clock, Activity, Thermometer, HeartPulse } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/Dialog';
import { Input } from '../components/ui/Input';
import { useToast } from '../components/Toast';

/** Refonte flux : saisie des constantes d'un patient hospitalisé. */
interface VitalsEntry {
  temperature: string;
  tension: string;
  heartRate: string;
  respiratoryRate: string;
  o2Saturation: string;
  weight: string;
  glucose: string;
  note: string;
}

const EMPTY_VITALS: VitalsEntry = { temperature: '', tension: '', heartRate: '', respiratoryRate: '', o2Saturation: '', weight: '', glucose: '', note: '' };

export default function NursePage() {
  const { patients, orders, completeOrder, pushPatientRecord, currentUser, careObjectives, completeCareObjective } = useApp();
  const { registerPage, unregisterPage } = useAI();
  const toast = useToast();

  const nursingOrders = orders.filter(o => o.type === 'nursing');
  const paidOrders = nursingOrders.filter(o => o.status === 'paid');
  const completedOrders = nursingOrders.filter(o => o.status === 'completed');
  const pendingPaymentOrders = nursingOrders.filter(o => o.status === 'pending');

  // Refonte flux : patients HOSPITALISÉS du service — suivi des constantes
  const hospitalized = patients.filter(p => p.status === 'hospitalized');
  const [vitalsPatientId, setVitalsPatientId] = useState<string | null>(null);
  const [vitals, setVitals] = useState<VitalsEntry>(EMPTY_VITALS);

  // Visibilité salles : handoff depuis /salles — ouverture du patient ciblé
  React.useEffect(() => {
    const focusId = sessionStorage.getItem('hospi_focusPatientId');
    if (focusId) {
      sessionStorage.removeItem('hospi_focusPatientId');
      setVitalsPatientId(focusId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [report, setReport] = useState('');

  // ── Enregistrement du contexte IA ────────────────────────────────────────
  useEffect(() => {
    registerPage(
      'Soins Infirmiers',
      {
        action: "'validate' pour valider le 1er soin en attente, 'vitals' pour ouvrir les constantes du 1er hospitalisé",
        orderId: "Numéro du bon de soins à traiter",
        report: "Compte rendu du soin infirmier réalisé"
      },
      (action) => {
        if (action.type === 'fill_form' && action.payload) {
          const payload = action.payload as Record<string, unknown>;
          if (typeof payload.report === 'string' && payload.report) setReport(payload.report);
          if (typeof payload.orderId === 'string' && payload.orderId) {
            const ord = paidOrders.find(o => o.id === payload.orderId);
            if (ord) setSelectedOrder(ord.id);
          } else if (payload.action === 'validate' && paidOrders.length > 0) {
            setSelectedOrder(paidOrders[0].id);
          } else if (payload.action === 'vitals' && hospitalized.length > 0) {
            setVitalsPatientId(hospitalized[0].id);
          }
        }
      }
    );
    return () => unregisterPage();
  }, [registerPage, unregisterPage, paidOrders, hospitalized]);

  const handleComplete = () => {
    if (selectedOrder) {
      const order = orders.find(o => o.id === selectedOrder);
      completeOrder(selectedOrder);

      // Le compte-rendu du soin est archivé dans le dossier médical du patient
      // (visible par le médecin dans l'onglet Historique).
      const patient = patients.find(p => p.id === order?.patientId);
      if (patient && order) {
        pushPatientRecord(patient.id, {
          type: 'soin_infirmier',
          summary: order.details,
          details: {
            compteRendu: report,
            prescripteur: order.prescribedBy,
            realisePar: currentUser?.name || 'Infirmier(ère)',
          },
        });
      }

      setSelectedOrder(null);
      setReport('');
    }
  };

  // Refonte flux : enregistrer les constantes → record 'constantes' au dossier,
  // reçu immédiatement par le médecin (notification result-ready).
  const handleSaveVitals = () => {
    if (!vitalsPatientId) return;
    const patient = patients.find(p => p.id === vitalsPatientId);
    if (!patient) return;
    pushPatientRecord(patient.id, {
      type: 'constantes',
      summary: `Constantes — T° ${vitals.temperature || '—'} °C, TA ${vitals.tension || '—'}, FC ${vitals.heartRate || '—'}/min`,
      details: {
        temperature: vitals.temperature,
        tension: vitals.tension,
        heartRate: vitals.heartRate,
        respiratoryRate: vitals.respiratoryRate,
        o2Saturation: vitals.o2Saturation,
        weight: vitals.weight,
        glucose: vitals.glucose,
        note: vitals.note,
        realisePar: currentUser?.name || 'Infirmier(ère)',
      },
    });
    setVitals(EMPTY_VITALS);
    setVitalsPatientId(null);
    toast.success(`Constantes enregistrées au dossier de ${patient.name} — médecin notifié.`);
  };

  // Dernières constantes d'un patient (pour la timeline compacte)
  const lastVitals = (p: Patient) => (p.medicalRecords || []).filter(r => r.type === 'constantes').slice(-5).reverse();

  const getPatientName = (patientId: string) => patients.find(p => p.id === patientId)?.name || 'Inconnu';

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center">
            <Syringe className="w-8 h-8 mr-3 text-pink-600" />
            Soins Infirmiers
          </h1>
          <p className="text-slate-500 mt-1">Exécution des soins prescrits et suivi des patients hospitalisés.</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {/* Refonte flux : suivi des hospitalisés — relevé de constantes */}
          <Card className="border-0 shadow-md ring-1 ring-cyan-200">
            <CardHeader className="bg-cyan-600 rounded-t-xl text-white">
              <CardTitle className="text-xl flex items-center"><Activity className="w-5 h-5 mr-2" /> Patients hospitalisés — Relevé de constantes</CardTitle>
              <CardDescription className="text-cyan-100">T°, TA, FC, FR, SpO2, poids, glycémie — transmis au dossier du patient en temps réel.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {hospitalized.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center">
                  <CheckCircle className="w-10 h-10 text-slate-300 mb-2" />
                  <p className="text-slate-500 font-medium">Aucun patient hospitalisé dans le service.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {hospitalized.map(p => {
                    const records = lastVitals(p);
                    return (
                      <div key={p.id} className="p-5 bg-white">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <h3 className="font-bold text-slate-900">{p.name}</h3>
                            <p className="text-xs text-slate-500">
                              Hospitalisé{p.hospitalizedAt ? ` depuis le ${new Date(p.hospitalizedAt).toLocaleDateString('fr-FR')}` : ''}
                              {p.targetService ? ` • ${p.targetService}` : ''}
                            </p>
                          </div>
                          <Button onClick={() => { setVitalsPatientId(p.id); setVitals(EMPTY_VITALS); }} className="bg-cyan-600 hover:bg-cyan-700">
                            <Thermometer className="w-4 h-4 mr-1.5" /> Relever les constantes
                          </Button>
                        </div>
                        {records.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {records.map(r => {
                              const d = r.details as Record<string, string>;
                              return (
                                <span key={r.id} className="text-[11px] bg-slate-100 border border-slate-200 rounded-full px-2.5 py-1 text-slate-600">
                                  {new Date(r.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} • T° {d.temperature || '—'} • TA {d.tension || '—'} • FC {d.heartRate || '—'} • SpO2 {d.o2Saturation || '—'}%
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Plan de suivi infirmier : objectifs prescrits par le médecin */}
          <Card className="border-0 shadow-md ring-1 ring-amber-200">
            <CardHeader className="bg-amber-500 rounded-t-xl text-white">
              <CardTitle className="text-xl flex items-center"><Activity className="w-5 h-5 mr-2" /> Objectifs de soins — plan de suivi</CardTitle>
              <CardDescription className="text-amber-100">Consignes prescrites par le médecin pour les patients hospitalisés.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {(() => {
                const todos = careObjectives.filter(o => o.status === 'todo');
                if (todos.length === 0) return <p className="p-4 text-center text-sm text-slate-400 italic">Aucun objectif de soin en attente.</p>;
                return (
                  <ul className="divide-y divide-slate-100">
                    {todos.map(o => (
                      <li key={o.id} className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">{o.label}</p>
                          <p className="text-[11px] text-slate-400">{o.patientName} · prescrit par {o.createdBy}</p>
                        </div>
                        <Button size="sm" onClick={() => completeCareObjective(o.id, 'Réalisé')} className="bg-amber-500 hover:bg-amber-600 shrink-0">Marquer fait</Button>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md ring-1 ring-slate-200">
            <CardHeader className="bg-pink-600 rounded-t-xl text-white">
              <CardTitle className="text-xl">Actes à réaliser</CardTitle>
              <CardDescription className="text-pink-100">Patients ayant réglé leurs frais, en attente de soins.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {[...paidOrders].reverse().map(ord => (
                  <div key={ord.id} className="p-6 bg-white hover:bg-slate-50 transition-colors">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center space-x-3 mb-1">
                          <h3 className="font-bold text-lg text-slate-900">{getPatientName(ord.patientId)}</h3>
                          <Badge variant="success">Attente Soin</Badge>
                        </div>
                        <p className="text-sm text-slate-500">N° {ord.id} • Prescrit par {ord.prescribedBy}</p>
                      </div>
                      <Button size="lg" onClick={() => setSelectedOrder(ord.id)} className="bg-pink-600 hover:bg-pink-700 shadow-sm">
                        Valider l'acte
                      </Button>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-slate-700 font-medium font-serif text-sm leading-relaxed whitespace-pre-line">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-2">Prescription :</span>
                      {ord.details}
                    </div>
                  </div>
                ))}
                {paidOrders.length === 0 && (
                  <div className="p-12 text-center flex flex-col items-center">
                    <CheckCircle className="w-12 h-12 text-slate-300 mb-3" />
                    <p className="text-slate-500 font-medium text-lg">Aucun soin en attente.</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Pending Payment Orders Insight */}
          {pendingPaymentOrders.length > 0 && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 flex items-start">
               <AlertTriangle className="w-5 h-5 text-orange-500 mr-3 shrink-0 mt-0.5" />
               <div>
                 <h4 className="font-semibold text-orange-900">Actes en attente de paiement ({pendingPaymentOrders.length})</h4>
                 <p className="text-sm text-orange-800/80 mt-1">Ces soins ont été prescrits mais le patient n'est pas encore passé à la caisse.</p>
               </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-lg flex items-center">
                 <Clock className="w-5 h-5 mr-2 text-slate-500"/>
                 Soins Réalisés Récemment
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
               <ul className="divide-y divide-slate-100">
                {[...completedOrders].reverse().slice(0, 5).map(o => (
                  <li key={o.id} className="p-4 hover:bg-slate-50">
                    <div className="flex items-start">
                      <Syringe className="w-4 h-4 text-slate-400 mt-1 mr-3 shrink-0" />
                      <div>
                        <p className="font-medium text-slate-900 text-sm">{getPatientName(o.patientId)}</p>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{o.details}</p>
                      </div>
                    </div>
                  </li>
                ))}
                {completedOrders.length === 0 && (
                   <li className="p-4 text-center text-sm text-slate-500">Aucun historique récent.</li>
                )}
               </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Refonte flux : formulaire de constantes (hospitalisés) */}
      <Dialog size="xl" open={vitalsPatientId !== null} onOpenChange={(open) => { if (!open) setVitalsPatientId(null); }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-cyan-600" />
            Constantes — {vitalsPatientId ? getPatientName(vitalsPatientId) : ''}
          </DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <p className="text-sm text-slate-600">Relevé de surveillance — chaque enregistrement est horodaté au dossier du patient et notifié au médecin.</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Température (°C)</label>
              <Input value={vitals.temperature} onChange={e => setVitals(v => ({ ...v, temperature: e.target.value }))} placeholder="37.0" className="bg-white" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Tension (mmHg)</label>
              <Input value={vitals.tension} onChange={e => setVitals(v => ({ ...v, tension: e.target.value }))} placeholder="120/80" className="bg-white" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">FC (bpm)</label>
              <Input value={vitals.heartRate} onChange={e => setVitals(v => ({ ...v, heartRate: e.target.value }))} placeholder="75" className="bg-white" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">FR (/min)</label>
              <Input value={vitals.respiratoryRate} onChange={e => setVitals(v => ({ ...v, respiratoryRate: e.target.value }))} placeholder="16" className="bg-white" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">SpO2 (%)</label>
              <Input value={vitals.o2Saturation} onChange={e => setVitals(v => ({ ...v, o2Saturation: e.target.value }))} placeholder="98" className="bg-white" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Poids (kg)</label>
              <Input value={vitals.weight} onChange={e => setVitals(v => ({ ...v, weight: e.target.value }))} placeholder="68" className="bg-white" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Glycémie capillaire (g/L)</label>
              <Input value={vitals.glucose} onChange={e => setVitals(v => ({ ...v, glucose: e.target.value }))} placeholder="0.95" className="bg-white" />
            </div>
            <div className="md:col-span-1">
              <label className="text-xs font-semibold text-slate-600 block mb-1">Observation</label>
              <Input value={vitals.note} onChange={e => setVitals(v => ({ ...v, note: e.target.value }))} placeholder="Note libre..." className="bg-white" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setVitalsPatientId(null)}>Annuler</Button>
          <Button onClick={handleSaveVitals} className="bg-cyan-600 hover:bg-cyan-700">
            Enregistrer les constantes
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog size="xl" open={selectedOrder !== null} onOpenChange={(open) => !open && setSelectedOrder(null)}>
        <DialogHeader>
          <DialogTitle>Validation des Soins Infirmiers</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <p className="text-sm text-slate-600">Confirmez que le soin a été administré. Vous pouvez ajouter un compte rendu d'observation.</p>
          <div>
            <textarea
              value={report}
              onChange={(e) => setReport(e.target.value)}
              className="w-full min-h-[150px] font-serif border border-slate-200 rounded-md p-4 text-sm focus:outline-none focus:ring-1 focus:ring-pink-500 shadow-inner"
              placeholder="Ex: Soin bien supporté par le patient. Pouls pris à la fin du soin..."
            ></textarea>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setSelectedOrder(null)}>Annuler</Button>
          <Button onClick={handleComplete} className="bg-pink-600 hover:bg-pink-700">
            Valider et Clôturer
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
