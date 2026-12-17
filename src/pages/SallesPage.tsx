import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, BED_TYPE_LABELS } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { BedDouble, Activity, Clock, FileText, ExternalLink, X } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { RecordsTimeline } from '../components/RecordsTimeline';

/**
 * Interface « SALLES D'HOSPITALISATION » — visibilité complète et détaillée
 * pour le médecin et les infirmiers : salles configurées → lits → patients →
 * dossiers consultables (état, évolution, constantes, résultats).
 */
export default function SallesPage() {
  const { beds, patients, currentUser, careObjectives } = useApp();
  const navigate = useNavigate();
  const [focusBedId, setFocusBedId] = useState<string | null>(null);

  // Salles dérivées de l'ordre des lits (ordre stable d'insertion)
  const rooms: string[] = [];
  for (const b of beds) if (!rooms.includes(b.room)) rooms.push(b.room);

  const occupied = beds.filter(b => b.status === 'occupied').length;
  const occupancy = beds.length > 0 ? Math.round((occupied / beds.length) * 100) : 0;

  const focusedBed = beds.find(b => b.id === focusBedId) ?? null;
  void focusedBed;
  const focusPatient = focusedBed?.patientId ? patients.find(p => p.id === focusedBed.patientId) ?? null : null;

  // Handoff vers l'espace métier (médecin → /doctor, infirmier → /infirmier)
  const openInWorkspace = (patientId: string) => {
    sessionStorage.setItem('hospi_focusPatientId', patientId);
    const role = currentUser?.role;
    if (role === 'infirmier') navigate('/infirmier');
    else if (role === 'sage_femme') navigate('/sage-femme');
    else navigate('/doctor');
  };

  const durationDays = (since?: string) =>
    since ? Math.max(1, Math.round((Date.now() - new Date(since).getTime()) / 86400000)) : null;

  const lastConstantes = (patientId: string) =>
    (patients.find(p => p.id === patientId)?.medicalRecords || []).filter(r => r.type === 'constantes').slice(-3).reverse();

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center">
            <BedDouble className="w-8 h-8 mr-3 text-indigo-600" />
            Salles d'Hospitalisation
          </h1>
          <p className="text-slate-500 mt-1">Vue systématique : {rooms.length} salle(s) · {beds.length} lits · {occupied} occupé(s) · {beds.length - occupied} libre(s) — taux d'occupation {occupancy} %</p>
        </div>
        <Badge variant={occupancy >= 90 ? 'destructive' : occupancy >= 70 ? 'warning' : 'success'} className="text-sm px-3 py-1.5">
          {occupancy} % occupé
        </Badge>
      </div>

      {/* Jauge globale */}
      <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
        <div className={`h-full rounded-full ${occupancy >= 90 ? 'bg-red-500' : occupancy >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${occupancy}%` }} />
      </div>

      {/* Une carte par SALLE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
        {rooms.map(room => {
          const roomBeds = beds.filter(b => b.room === room);
          const roomOccupied = roomBeds.filter(b => b.status === 'occupied').length;
          const roomType = BED_TYPE_LABELS[roomBeds[0]?.type] || 'Standard';
          const roomOccupancy = roomBeds.length > 0 ? Math.round((roomOccupied / roomBeds.length) * 100) : 0;
          return (
            <Card key={room} className="border-slate-200 shadow-sm overflow-hidden">
              <CardHeader className={`py-3 border-b ${roomOccupancy === 100 ? 'bg-red-50/70 border-red-200' : roomOccupancy >= 70 ? 'bg-amber-50/70 border-amber-200' : 'bg-emerald-50/70 border-emerald-200'}`}>
                <CardTitle className="text-base flex items-center justify-between text-slate-900">
                  <span className="truncate">{room}</span>
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${roomOccupancy === 100 ? 'bg-red-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                    {roomOccupied}/{roomBeds.length}
                  </span>
                </CardTitle>
                <CardDescription>{roomType} · {roomOccupancy} % occupée</CardDescription>
              </CardHeader>
              <CardContent className="p-3 space-y-2">
                {roomBeds.map(bed => {
                  const pat = bed.patientId ? patients.find(p => p.id === bed.patientId) : null;
                  const dur = durationDays(bed.since);
                  return (
                    <button
                      key={bed.id}
                      type="button"
                      onClick={() => { if (bed.status === 'occupied' && pat) setFocusBedId(bed.id); }}
                      className={`w-full text-left p-3 rounded-xl border transition-all ${
                        bed.status === 'occupied'
                          ? 'border-rose-200 bg-rose-50/60 hover:border-rose-400 hover:shadow-sm cursor-pointer'
                          : 'border-emerald-200 bg-emerald-50/40 cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-slate-500">{bed.id}</span>
                        {bed.status === 'occupied'
                          ? <Badge variant="destructive" className="text-[10px]">Occupé{dur ? ` ${dur}j` : ''}</Badge>
                          : <Badge variant="success" className="text-[10px]">Libre</Badge>}
                      </div>
                      {bed.status === 'occupied' && pat ? (
                        <>
                          <p className="font-bold text-slate-900 text-sm truncate">{pat.name}</p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" /> depuis le {bed.since ? new Date(bed.since).toLocaleDateString('fr-FR') : '—'} · {pat.targetService}
                          </p>
                          {/* Dernière constante : aperçu d'évolution */}
                          {(() => {
                            const last = lastConstantes(pat.id)[0];
                            if (!last) return <p className="text-[10px] text-slate-400 mt-1">Aucune constante relevée</p>;
                            const d = last.details as Record<string, string>;
                            return (
                              <p className="text-[10px] text-cyan-700 font-semibold mt-1 truncate">
                                Dernières constantes : T° {d.temperature || '—'} · TA {d.tension || '—'} · FC {d.heartRate || '—'}
                              </p>
                            );
                          })()}
                          <p className="text-[10px] text-indigo-600 font-semibold mt-1.5 flex items-center gap-1">
                            <FileText className="w-3 h-3" /> Cliquer pour consulter le dossier
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-emerald-700 font-medium">Disponible</p>
                      )}
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Panneau DOSSIER du patient hospitalisé (accès médecin + infirmier) */}
      {focusedBed && focusPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setFocusBedId(null)} />
          <div className="relative z-50 w-full max-w-4xl max-h-[88vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 p-6">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-indigo-600" /> {focusPatient.name}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {focusedBed.room} · Lit {focusedBed.id} · Hospitalisé depuis le {focusedBed.since ? new Date(focusedBed.since).toLocaleDateString('fr-FR') : '—'} ({durationDays(focusedBed.since)} j) · Service : {focusPatient.targetService}
                </p>
              </div>
              <button type="button" onClick={() => setFocusBedId(null)} className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Fermer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Plan de suivi infirmier : objectifs prescrits */}
            {(() => {
              const objs = careObjectives.filter(o => o.patientId === focusPatient.id);
              if (objs.length === 0) return null;
              return (
                <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
                  <p className="text-xs font-bold text-amber-900 uppercase tracking-wider">🎯 Objectifs de soins</p>
                  {objs.map(o => (
                    <p key={o.id} className={`text-xs ${o.status === 'done' ? 'text-emerald-700 line-through' : 'text-slate-700 font-medium'}`}>
                      {o.status === 'done' ? '✅' : '⬜'} {o.label}{o.status === 'done' && o.doneBy ? ` — ${o.doneBy}` : ''}
                    </p>
                  ))}
                </div>
              );
            })()}

            {/* État & évolution : constantes + résultats — timeline partagée */}
            <RecordsTimeline records={focusPatient.medicalRecords || []} />

            {/* Accès direct à l'espace métier pour la suite des soins */}
            <div className="mt-5 flex justify-end">
              <Button onClick={() => openInWorkspace(focusPatient.id)} className="bg-indigo-600 hover:bg-indigo-700">
                <ExternalLink className="w-4 h-4 mr-2" /> Ouvrir dans mon espace ({currentUser?.role === 'infirmier' ? 'Soins Infirmiers' : 'Consultation'})
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
