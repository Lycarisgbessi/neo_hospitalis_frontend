import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Baby, Activity, Clock, AlertTriangle, Thermometer, HeartPulse } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/Dialog';
import { Input } from '../components/ui/Input';
import { useToast } from '../components/Toast';
import { buildContactSchedule, countDoneContacts, nextContact, lostToFollowUp, buildPostnatalSchedule, countDoneCpon, nextCpon } from '../lib/pregnancy';

/** Refonte : espace SAGE-FEMME — suivi des grossesses actives (calendrier OMS 8 contacts),
 *  patientes hospitalisées maternité (relevé de constantes) et actes de soins. */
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

export default function SageFemmePage() {
  const { patients, orders, completeOrder, pushPatientRecord, currentUser, pregnancies, consultations, labors } = useApp();
  const toast = useToast();

  const [vitalsPatientId, setVitalsPatientId] = useState<string | null>(null);
  const [vitals, setVitals] = useState<VitalsEntry>(EMPTY_VITALS);

  // Patientes maternité : hospitalisées gynéco + grossesses actives
  const hospitalized = patients.filter(p => p.status === 'hospitalized' && p.targetService === 'gynecologie');
  const activeEpisodes = pregnancies.filter(e => e.status === 'active');
  const nursingOrders = orders.filter(o => o.type === 'nursing');
  const paidOrders = nursingOrders.filter(o => o.status === 'paid');
  const completedOrders = nursingOrders.filter(o => o.status === 'completed');

  // PDLV : patientes perdues de vue
  const pdlv = lostToFollowUp(activeEpisodes, patients);

  // Suivi post-natal : naissances < 60 jours (épisode clos accouchement OU travail clos naissance)
  const postnatalRows = (() => {
    const births: { motherName: string; birthDate: string }[] = [];
    for (const ep of pregnancies.filter(e => e.status === 'closed' && e.issue === 'accouchement' && e.closedAt)) {
      const pat = patients.find(p => p.id === ep.patientId);
      births.push({ motherName: pat?.name || patients.find(x => x.id === ep.patientId)?.name || 'Inconnue', birthDate: ep.closedAt! });
    }
    for (const l of labors.filter(x => x.status === 'closed' && x.outcome === 'naissance' && x.closedAt)) {
      if (births.some(b => b.motherName === l.patientName)) continue;
      births.push({ motherName: l.patientName, birthDate: l.closedAt! });
    }
    return births
      .filter(b => Date.now() - new Date(b.birthDate).getTime() < 60 * 86_400_000)
      .map(b => {
        const mother = patients.find(p => p.name === b.motherName);
        const cons = (mother?.history || [])
          .map(id => consultations.find(c => c.id === id))
          .filter(c => c && c.specialtyType === 'postpartum')
          .map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }));
        const rows = buildPostnatalSchedule(b.birthDate, cons);
        return { ...b, rows, done: countDoneCpon(rows), next: nextCpon(rows) };
      })
      .sort((a, b2) => new Date(b2.birthDate).getTime() - new Date(a.birthDate).getTime());
  })();

  // Calendrier CPN d'une grossesse (via les consultations de la patiente)
  const cpnRow = (episode: typeof activeEpisodes[number]) => {
    const pat = patients.find(p => p.id === episode.patientId);
    const cpnContacts = (pat?.history || [])
      .map(id => consultations.find(c => c.id === id))
      .filter(c => c && (c.specialtyType === 'cpn' || c.specialtyType === 'suivi'))
      .map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }));
    const schedule = buildContactSchedule(episode.dpa || '', cpnContacts);
    const done = countDoneContacts(schedule);
    const next = nextContact(schedule);
    return { pat, done, next, schedule };
  };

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
        realisePar: currentUser?.name || 'Sage-Femme',
      },
    });
    setVitals(EMPTY_VITALS);
    setVitalsPatientId(null);
    toast.success(`Constantes enregistrées au dossier de ${patient.name} — médecin notifié.`);
  };

  const handleComplete = (orderId: string) => {
    const order = orders.find(o => o.id === orderId);
    completeOrder(orderId);
    const patient = patients.find(p => p.id === order?.patientId);
    if (patient && order) {
      pushPatientRecord(patient.id, {
        type: 'soin_infirmier',
        summary: order.details,
        details: { compteRendu: 'Acte réalisé par la sage-femme', prescripteur: order.prescribedBy, realisePar: currentUser?.name || 'Sage-Femme' },
      });
    }
    toast.success('Acte validé et archivé au dossier.');
  };

  const getPatientName = (patientId: string) => patients.find(p => p.id === patientId)?.name || 'Inconnu';

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center">
            <Baby className="w-8 h-8 mr-3 text-pink-600" />
            Espace Sage-Femme
          </h1>
          <p className="text-slate-500 mt-1">Suivi des grossesses, patientes hospitalisées maternité et actes de soins.</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Suivi des grossesses actives — calendrier OMS 8 contacts */}
          <Card className="border-0 shadow-md ring-1 ring-pink-200">
            <CardHeader className="bg-pink-600 rounded-t-xl text-white">
              <CardTitle className="text-xl flex items-center"><Baby className="w-5 h-5 mr-2" /> Grossesses actives — Calendrier OMS 8 contacts</CardTitle>
              <CardDescription className="text-pink-100">{activeEpisodes.length} grossesse(s) suivie(s) · {pdlv.length} perdue(s) de vue</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {/* PDLV en alerte */}
              {pdlv.length > 0 && (
                <div className="mx-6 mt-3 p-3 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-xs font-bold text-red-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> Perdues de vue — à relancer ({pdlv.length})
                  </p>
                  {pdlv.slice(0, 4).map(l => (
                    <p key={l.patientId} className="text-xs text-red-700 font-medium mt-1">{l.patientName} — {l.lateDays} j de retard</p>
                  ))}
                </div>
              )}
              {activeEpisodes.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center">
                  <Baby className="w-10 h-10 text-slate-300 mb-2" />
                  <p className="text-slate-500 font-medium">Aucune grossesse active en suivi.</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {activeEpisodes.map(ep => {
                    const { pat, done, next } = cpnRow(ep);
                    return (
                      <li key={ep.id} className="p-4 bg-white">
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="font-bold text-slate-900">{pat?.name || getPatientName(ep.patientId)}</p>
                          <Badge variant={next?.status === 'late' ? 'destructive' : 'success'} className="text-[10px]">{done}/8 contacts</Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          {ep.dpa ? `DPA : ${new Date(ep.dpa).toLocaleDateString('fr-FR')}` : 'DPA non renseignée'}
                          {next ? ` · Prochaine : contact ${next.contact} (${next.sa} SA)${next.plannedDate ? ` — ${new Date(next.plannedDate).toLocaleDateString('fr-FR')}` : ''}` : ''}
                        </p>
                        {next?.status === 'late' && (
                          <p className="text-[11px] font-bold text-red-600 mt-1">⚠ CPN en retard — à relancer</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Suivi post-natal — calendrier CPoN OMS (J1/J3/J7/S6) */}
          <Card className="border-0 shadow-md ring-1 ring-orange-200">
            <CardHeader className="bg-orange-500 rounded-t-xl text-white">
              <CardTitle className="text-xl flex items-center"><Activity className="w-5 h-5 mr-2" /> Suivi post-natal — Calendrier CPoN 4 contacts</CardTitle>
              <CardDescription className="text-orange-100">{postnatalRows.length} naissance(s) &lt; 60 j · J1 / J3 / J7 / 6ᵉ semaine</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {postnatalRows.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-slate-500 font-medium">Aucune naissance récente à suivre.</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {postnatalRows.map((row, i) => (
                    <li key={i} className="p-4 bg-white">
                      <div className="flex items-center justify-between mb-1.5">
                        <p className="font-bold text-slate-900">{row.motherName}</p>
                        <Badge variant={row.next?.status === 'late' ? 'destructive' : row.done === 4 ? 'success' : 'warning'} className="text-[10px]">{row.done}/4 CPoN</Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        Accouchement : {new Date(row.birthDate).toLocaleDateString('fr-FR')}
                        {row.next ? ` · Prochaine : ${row.next.contact} (J${row.next.day}) — ${new Date(row.next.plannedDate).toLocaleDateString('fr-FR')}` : ' · Calendrier terminé'}
                      </p>
                      {row.next?.status === 'late' && (
                        <p className="text-[11px] font-bold text-red-600 mt-1">⚠ CPoN en retard — à relancer</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* Hospitalisées maternité — relevé de constantes */}
          <Card className="border-0 shadow-md ring-1 ring-cyan-200">
            <CardHeader className="bg-cyan-600 rounded-t-xl text-white">
              <CardTitle className="text-xl flex items-center"><HeartPulse className="w-5 h-5 mr-2" /> Hospitalisées maternité — Relevé de constantes</CardTitle>
              <CardDescription className="text-cyan-100">Constantes transmises au dossier et notifiées au médecin.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {hospitalized.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center">
                  <Activity className="w-10 h-10 text-slate-300 mb-2" />
                  <p className="text-slate-500 font-medium">Aucune patiente hospitalisée en maternité.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {hospitalized.map(p => {
                    const records = (p.medicalRecords || []).filter(r => r.type === 'constantes').slice(-3).reverse();
                    return (
                      <div key={p.id} className="p-5 bg-white">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <p className="font-bold text-slate-900">{p.name}</p>
                            <p className="text-xs text-slate-500">Hospitalisée{p.hospitalizedAt ? ` depuis le ${new Date(p.hospitalizedAt).toLocaleDateString('fr-FR')}` : ''}</p>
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
                                  {new Date(r.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} • T° {d.temperature || '—'} • TA {d.tension || '—'} • FC {d.heartRate || '—'}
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

          {/* Actes de soins à réaliser */}
          <Card className="border-0 shadow-md ring-1 ring-slate-200">
            <CardHeader className="bg-pink-600 rounded-t-xl text-white">
              <CardTitle className="text-xl">Actes de soins à réaliser</CardTitle>
              <CardDescription className="text-pink-100">Soins prescrits et réglés, en attente de réalisation.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {[...paidOrders].reverse().map(ord => (
                  <div key={ord.id} className="p-5 bg-white flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{getPatientName(ord.patientId)}</p>
                      <p className="text-xs text-slate-500 font-medium whitespace-pre-line mt-1">{ord.details}</p>
                      <p className="text-[10px] text-slate-400 mt-1">Prescrit par Dr {ord.prescribedBy}</p>
                    </div>
                    <Button onClick={() => handleComplete(ord.id)} className="bg-pink-600 hover:bg-pink-700 shrink-0">Valider l'acte</Button>
                  </div>
                ))}
                {paidOrders.length === 0 && (
                  <div className="p-6 text-center text-sm text-slate-500">Aucun acte de soins en attente.</div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Colonne droite : actes récents */}
        <div className="space-y-6">
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-lg flex items-center"><Clock className="w-5 h-5 mr-2 text-slate-500" /> Actes Réalisés Récemment</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y divide-slate-100">
                {[...completedOrders].reverse().slice(0, 5).map(o => (
                  <li key={o.id} className="p-4 hover:bg-slate-50">
                    <p className="font-medium text-slate-900 text-sm">{getPatientName(o.patientId)}</p>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{o.details}</p>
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

      {/* Dialog constantes (identique au modèle infirmier) */}
      <Dialog size="xl" open={vitalsPatientId !== null} onOpenChange={(open) => { if (!open) setVitalsPatientId(null); }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-cyan-600" />
            Constantes — {vitalsPatientId ? getPatientName(vitalsPatientId) : ''}
          </DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <p className="text-sm text-slate-600">Relevé de surveillance maternité — horodaté au dossier de la patiente et notifié au médecin.</p>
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
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1">Observation</label>
              <Input value={vitals.note} onChange={e => setVitals(v => ({ ...v, note: e.target.value }))} placeholder="Note libre..." className="bg-white" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setVitalsPatientId(null)}>Annuler</Button>
          <Button onClick={handleSaveVitals} className="bg-cyan-600 hover:bg-cyan-700">Enregistrer les constantes</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
