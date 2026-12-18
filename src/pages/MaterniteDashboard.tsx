import React from 'react';
import { useApp } from '../context/AppContext';
import { StatCard } from '../components/ui/StatCard';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Baby, Activity, AlertTriangle, HeartPulse, TrendingUp, Clock, Users, Waves } from 'lucide-react';
import { computeHmisIndicators } from '../lib/programmes';
import { buildContactSchedule, countDoneContacts, lostToFollowUp, buildPostnatalSchedule, countDoneCpon } from '../lib/pregnancy';

/**
 * TABLEAU DE BORD MATERNITÉ — indicateurs OMS dédiés au service gynéco-obstétrique :
 * naissances VB/césarienne, taux de césarienne (cible OMS 10-15 %), mortalité
 * maternelle/périnatale, suivi prénatal (8 contacts + PDLV), suivi post-natal
 * (CPoN), travails actifs temps réel, occupation des lits maternité.
 */
export default function MaterniteDashboard() {
  const { patients, consultations, orders, pregnancies, labors, emergencyProtocols, beds, currentUser, hospitalProfile } = useApp();

  const mothers = patients.filter(p => p.targetService === 'gynecologie' || p.gender === 'F');
  const monthKey = new Date().toISOString().slice(0, 7);

  // ── Naissances (consultations accouchement + forfaits) ──
  const birthConsults = consultations.filter(c => c.specialtyType === 'accouchement');
  const deliveriesCs = orders.filter(o => o.type === 'forfait' && o.details.includes('Césarienne')).length;
  const deliveriesVb = Math.max(0, birthConsults.filter(c => String((c.specialtyData as Record<string, unknown>)?.mode || '').includes('Césarienne') === false).length - deliveriesCs);
  const monthVb = birthConsults.filter(c => c.date.slice(0, 7) === monthKey && !String((c.specialtyData as Record<string, unknown>)?.mode || '').includes('Césarienne')).length;
  const monthCs = birthConsults.filter(c => c.date.slice(0, 7) === monthKey && String((c.specialtyData as Record<string, unknown>)?.mode || '').includes('Césarienne')).length;
  const totalDeliveries = deliveriesVb + deliveriesCs;
  const csRate = totalDeliveries > 0 ? Math.round((deliveriesCs / totalDeliveries) * 100) : 0;

  // ── Maternel / périnatal ──
  const maternalDeaths = patients.filter(p => p.deceasedType === 'maternel').length;
  const stillbirths = patients.filter(p => p.deceasedType === 'mort-ne').length;
  const twins = labors.filter(l => (l.babies?.length ?? 0) > 1).length;

  // ── Lits maternité ──
  const maternityBeds = beds.filter(b => b.type === 'lit_gyneco');
  const occupiedBeds = maternityBeds.filter(b => b.status === 'occupied').length;
  const bedOccupancy = maternityBeds.length > 0 ? Math.round((occupiedBeds / maternityBeds.length) * 100) : 0;

  // ── Suivi prénatal ──
  const activeEpisodes = pregnancies.filter(e => e.status === 'active');
  const pdlv = lostToFollowUp(activeEpisodes, patients);
  const cpnDone = (episode: typeof activeEpisodes[number]) => {
    const pat = patients.find(p => p.id === episode.patientId);
    const cpnContacts = (pat?.history || [])
      .map(id => consultations.find(c => c.id === id))
      .filter(c => c && (c.specialtyType === 'cpn' || c.specialtyType === 'suivi'))
      .map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }));
    return countDoneContacts(buildContactSchedule(episode.dpa || '', cpnContacts));
  };
  const avgContacts = activeEpisodes.length > 0
    ? Math.round((activeEpisodes.reduce((a, e) => a + cpnDone(e), 0) / activeEpisodes.length) * 10) / 10
    : 0;

  // ── Suivi post-natal (naissances < 60 j) ──
  const recentBirths = labors.filter(l => l.status === 'closed' && l.outcome === 'naissance' && l.closedAt && Date.now() - new Date(l.closedAt).getTime() < 60 * 86_400_000);
  const postnatalFollow = recentBirths.map(l => {
    const mother = patients.find(p => p.id === l.patientId);
    const cons = (mother?.history || [])
      .map(id => consultations.find(c => c.id === id))
      .filter(c => c && c.specialtyType === 'postpartum')
      .map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }));
    return { motherName: mother?.name || l.patientName, birthDate: l.closedAt!, done: countDoneCpon(buildPostnatalSchedule(l.closedAt!, cons)) };
  });
  const cponComplete = postnatalFollow.filter(x => x.done === 4).length;

  // ── Indicateurs HMIS + Robson ──
  const hmis = computeHmisIndicators({
    anc1Count: consultations.filter(c => c.specialtyType === 'cpn' && String((c.specialtyData as Record<string, unknown>)?.typeCpn || '').includes('CPN 1')).length,
    anc4Count: consultations.filter(c => c.specialtyType === 'cpn' && String((c.specialtyData as Record<string, unknown>)?.typeCpn || '').includes('CPN 4')).length,
    anc8Count: pregnancies.filter(e => e.status === 'active' || e.issue === 'accouchement').length,
    deliveriesVb,
    deliveriesCs,
    stillbirths,
    maternalDeaths,
    pphCases: consultations.filter(c => String((c.specialtyData as Record<string, unknown>)?.delivrance || '').toLowerCase().includes('hémorragie')).length,
    transfusions: orders.filter(o => o.details.toLowerCase().includes('transfusion')).length,
    totalWomen1549: patients.filter(p => p.gender === 'F' && p.age >= 15 && p.age <= 49).length,
    activePregnancies: activeEpisodes.length,
    bedsMaternite: maternityBeds.length,
    bedsOccupied: occupiedBeds,
  });
  // Issues réelles des accouchements (données consults accouchement + partogrammes)
  const birthIssues = birthConsults.map(c => {
    const d = (c.specialtyData ?? {}) as Record<string, string>;
    return {
      mode: d.mode || '—',
      episiotomie: Boolean(d.episiotomie),
      dechirure: Boolean(d.dechirure),
      hpp: (d.delivrance || '').toLowerCase().includes('hémorragie'),
      gemellaire: Array.isArray(d.babies) && (d.babies as unknown[]).length > 1,
    };
  });
  const issueStats = {
    vb: birthIssues.filter(b => b.mode === 'Voie Basse').length,
    cs: birthIssues.filter(b => b.mode === 'Césarienne').length,
    transfert: birthIssues.filter(b => b.mode === 'Transfert').length,
    episiotomie: birthIssues.filter(b => b.episiotomie).length,
    dechirure: birthIssues.filter(b => b.dechirure).length,
    hpp: birthIssues.filter(b => b.hpp).length,
    gemellaire: birthIssues.filter(b => b.gemellaire).length,
  };

  // ── Volumes 12 mois ──
  const monthly = Array.from({ length: 12 }, (_, i) => {
    const d = new Date();
    d.setMonth(d.getMonth() - (11 - i));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleDateString('fr-FR', { month: 'narrow' });
    const vb = birthConsults.filter(c => c.date.slice(0, 7) === key && !String((c.specialtyData as Record<string, unknown>)?.mode || '').includes('Césarienne')).length;
    const cs = birthConsults.filter(c => c.date.slice(0, 7) === key && String((c.specialtyData as Record<string, unknown>)?.mode || '').includes('Césarienne')).length;
    return { label, vb, cs };
  });
  const monthlyMax = Math.max(1, ...monthly.map(m => m.vb + m.cs));

  const activeLabors = labors.filter(l => l.status === 'active');
  const openProtocols = emergencyProtocols.filter(p => !p.closedAt);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-gradient-to-r from-pink-600 to-rose-600 text-white p-8 rounded-3xl shadow-2xl relative overflow-hidden">
        <div className="relative z-10">
          <h1 className="text-3xl font-bold tracking-tight flex items-center"><Baby className="w-8 h-8 mr-3" /> Tableau de bord Maternité</h1>
          <p className="text-pink-100 mt-1 text-sm font-semibold uppercase tracking-[0.14em]">{hospitalProfile.name} · {currentUser?.name}</p>
          <p className="text-pink-200 mt-2">Indicateurs OMS : {totalDeliveries} accouchement(s) · taux de césarienne {csRate} % (cible 10-15 %) · {activeEpisodes.length} grossesse(s) suivie(s)</p>
        </div>
        <div className="absolute right-0 top-0 opacity-10"><Baby className="w-64 h-64 -mt-10 -mr-10" /></div>
      </div>

      {/* KPI principaux */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Accouchements ce mois" value={monthVb + monthCs} icon={<Baby className="w-6 h-6 text-white" />} colorClass="bg-pink-500" />
        <StatCard title="Taux de césarienne" value={`${csRate} %`} icon={<TrendingUp className="w-6 h-6 text-white" />} colorClass={csRate > 15 ? 'bg-red-500' : csRate < 10 ? 'bg-amber-500' : 'bg-emerald-500'} />
        <StatCard title="Travails actifs (temps réel)" value={activeLabors.length} icon={<Clock className="w-6 h-6 text-white" />} colorClass="bg-indigo-500" />
        <StatCard title="Occupation lits maternité" value={`${bedOccupancy} %`} icon={<HeartPulse className="w-6 h-6 text-white" />} colorClass={bedOccupancy > 90 ? 'bg-red-500' : 'bg-cyan-500'} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="VB ce mois" value={monthVb} icon={<Baby className="w-6 h-6 text-white" />} colorClass="bg-emerald-500" />
        <StatCard title="Césariennes ce mois" value={monthCs} icon={<Activity className="w-6 h-6 text-white" />} colorClass="bg-orange-500" />
        <StatCard title="Mortalité maternelle (total)" value={maternalDeaths} icon={<AlertTriangle className="w-6 h-6 text-white" />} colorClass="bg-rose-600" />
        <StatCard title="Morts-nés (total)" value={stillbirths} icon={<AlertTriangle className="w-6 h-6 text-white" />} colorClass="bg-slate-500" />
      </div>

      {/* Temps réel : travails actifs + protocoles */}
      <div className="grid lg:grid-cols-2 gap-8">
        <Card className="border-rose-200 shadow-sm">
          <CardHeader className="bg-rose-50/60 border-b border-rose-100">
            <CardTitle className="text-lg flex items-center text-rose-800"><Waves className="w-5 h-5 mr-2" /> Travails actifs — salle de naissance</CardTitle>
            <CardDescription>{activeLabors.length} parturiente(s) en travail</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {activeLabors.length === 0 ? (
              <p className="p-6 text-center text-slate-500 italic">Aucun travail en cours.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {activeLabors.map(l => (
                  <li key={l.id} className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-900">{l.patientName}</p>
                      <p className="text-xs text-slate-500">Ouvert : {new Date(l.openedAt).toLocaleString('fr-FR')} · {l.measurements.length} mesure(s)</p>
                    </div>
                    <span className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 px-2 py-1 rounded-full">
                      {Math.round((Date.now() - new Date(l.openedAt).getTime()) / 60_000)} min
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-red-200 shadow-sm">
          <CardHeader className="bg-red-50/60 border-b border-red-100">
            <CardTitle className="text-lg flex items-center text-red-800"><AlertTriangle className="w-5 h-5 mr-2" /> Protocoles d'urgence ouverts</CardTitle>
            <CardDescription>Éclampsie · HPP · dystocie · cordon · sepsis</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {openProtocols.length === 0 ? (
              <p className="p-6 text-center text-slate-500 italic">Aucun protocole d'urgence en cours.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {openProtocols.map(p => (
                  <li key={p.id} className="p-4">
                    <p className="font-bold text-red-900">{p.patientName} — <span className="uppercase">{p.type}</span></p>
                    <p className="text-xs text-slate-500">Démarré : {new Date(p.startedAt).toLocaleString('fr-FR')} · {p.steps.filter(s => s.doneAt).length}/{p.steps.length} étapes</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Suivi prénatal + post-natal */}
      <div className="grid lg:grid-cols-2 gap-8">
        <Card className="border-pink-200 shadow-sm">
          <CardHeader className="bg-pink-50/60 border-b border-pink-100">
            <CardTitle className="text-lg flex items-center text-pink-800"><Users className="w-5 h-5 mr-2" /> Suivi prénatal — 8 contacts OMS</CardTitle>
            <CardDescription>{activeEpisodes.length} grossesse(s) · moyenne {avgContacts}/8 contacts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-pink-50 border border-pink-200 text-center">
                <p className="text-[10px] font-bold text-pink-700 uppercase">Grossesses actives</p>
                <p className="text-2xl font-bold text-pink-900">{activeEpisodes.length}</p>
              </div>
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-center">
                <p className="text-[10px] font-bold text-red-700 uppercase">Perdues de vue</p>
                <p className="text-2xl font-bold text-red-900">{pdlv.length}</p>
              </div>
            </div>
            {pdlv.length > 0 && (
              <ul className="space-y-1">
                {pdlv.slice(0, 5).map(l => (
                  <li key={l.patientId} className="text-xs text-red-700 font-medium">⚠ {l.patientName} — {l.lateDays} j de retard (à relancer via ASC)</li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-orange-200 shadow-sm">
          <CardHeader className="bg-orange-50/60 border-b border-orange-100">
            <CardTitle className="text-lg flex items-center text-orange-800"><Baby className="w-5 h-5 mr-2" /> Suivi post-natal — CPoN 4 contacts</CardTitle>
            <CardDescription>{recentBirths.length} naissance(s) &lt; 60 j · {cponComplete} calendrier(s) complet(s) · {twins} gémellité(s)</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {postnatalFollow.length === 0 ? (
              <p className="p-6 text-center text-slate-500 italic">Aucune naissance récente.</p>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[260px] overflow-y-auto">
                {postnatalFollow.map((f, i) => (
                  <li key={i} className="p-3 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">{f.motherName}</p>
                      <p className="text-xs text-slate-500">Née le {new Date(f.birthDate).toLocaleDateString('fr-FR')}</p>
                    </div>
                    <span className={`text-xs font-bold px-2 py-1 rounded-full ${f.done === 4 ? 'bg-emerald-100 text-emerald-700' : f.done === 0 ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>{f.done}/4 CPoN</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Indicateurs HMIS */}
      <Card className="border-indigo-200 shadow-sm">
        <CardHeader className="bg-indigo-50/60 border-b border-indigo-100">
          <CardTitle className="text-lg flex items-center text-indigo-800"><TrendingUp className="w-5 h-5 mr-2" /> Indicateurs HMIS maternité</CardTitle>
          <CardDescription>Convention OMS / HMIS — cibles nationales</CardDescription>
        </CardHeader>
        <CardContent className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {hmis.map(ind => (
            <div key={ind.key} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[10px] font-bold text-slate-500 uppercase leading-tight">{ind.label}</p>
              <p className="text-lg font-bold text-indigo-900 mt-1">
                {ind.value}{ind.target ? <span className="text-[10px] font-semibold text-slate-400 ml-1">(cible {ind.target})</span> : null}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Robson + volumes 12 mois */}
      <div className="grid lg:grid-cols-2 gap-8">
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="bg-slate-50/60 border-b border-slate-100">
            <CardTitle className="text-lg text-slate-800">Issues des accouchements</CardTitle>
            <CardDescription>Répartition et morbidités associées (données consults accouchement)</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {[
              { label: 'Voie basse', v: issueStats.vb, cls: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
              { label: 'Césariennes', v: issueStats.cs, cls: 'bg-red-50 border-red-200 text-red-900' },
              { label: 'Transferts', v: issueStats.transfert, cls: 'bg-slate-50 border-slate-200 text-slate-900' },
              { label: 'Épisiotomies', v: issueStats.episiotomie, cls: 'bg-amber-50 border-amber-200 text-amber-900' },
              { label: 'Déchirures', v: issueStats.dechirure, cls: 'bg-orange-50 border-orange-200 text-orange-900' },
              { label: 'HPP', v: issueStats.hpp, cls: 'bg-rose-50 border-rose-200 text-rose-900' },
              { label: 'Gémellités', v: issueStats.gemellaire, cls: 'bg-violet-50 border-violet-200 text-violet-900' },
              { label: 'Total accouchements', v: totalDeliveries, cls: 'bg-indigo-50 border-indigo-200 text-indigo-900' },
            ].map(item => (
              <div key={item.label} className={`p-3 rounded-xl border text-center ${item.cls}`}>
                <p className="text-[10px] font-bold uppercase leading-tight">{item.label}</p>
                <p className="text-lg font-bold mt-1">{item.v}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="bg-slate-50/60 border-b border-slate-100">
            <CardTitle className="text-lg text-slate-800">Naissances — 12 mois</CardTitle>
            <CardDescription>Voie basse (vert) vs césarienne (rouge)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-1.5 h-40">
              {monthly.map((m, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex flex-col justify-end" style={{ height: '130px' }}>
                    {m.cs > 0 && <div className="w-full rounded-t-md bg-red-400" style={{ height: `${(m.cs / monthlyMax) * 100}%` }} />}
                    {m.vb > 0 && <div className="w-full bg-emerald-400" style={{ height: `${(m.vb / monthlyMax) * 100}%` }} />}
                    {m.vb + m.cs === 0 && <div className="w-full bg-slate-100 rounded-t-md" style={{ height: '4px' }} />}
                  </div>
                  <span className="text-[10px] text-slate-400 font-bold">{m.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
