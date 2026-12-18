import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { FileText, CheckCircle, XCircle, BarChart3, Receipt, Settings, Coins, CalendarDays, Users, BookOpen, Plus, Wallet } from 'lucide-react';

/** Catégories de charges libres (saisie direction). */
const CHARGE_CATEGORIES: { value: LedgerCategory; label: string }[] = [
  { value: 'loyer', label: 'Loyer' },
  { value: 'energie', label: 'Électricité' },
  { value: 'eau', label: 'Eau' },
  { value: 'telecom', label: 'Télécom / Internet' },
  { value: 'divers', label: 'Divers' },
];
type LedgerCategory = 'recette' | 'achat' | 'maintenance' | 'salaire' | 'loyer' | 'energie' | 'eau' | 'telecom' | 'divers';

export default function FinancePage() {

  // Comptabilité générale : période sélectionnée + charges libres + RH
  const [period, setPeriod] = useState<string>('all');
  const [newChargeCat, setNewChargeCat] = useState('loyer');
  const [newChargeLabel, setNewChargeLabel] = useState('');
  const [newChargeAmount, setNewChargeAmount] = useState('');
  const [showRH, setShowRH] = useState(false);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpRole, setNewEmpRole] = useState('medecin');
  const [newEmpContract, setNewEmpContract] = useState<'CDI' | 'CDD' | 'Vacataire' | 'Stage'>('CDI');
  const [newEmpSalary, setNewEmpSalary] = useState('');
  const [payeMonth, setPayeMonth] = useState(new Date().toISOString().slice(0, 7));
  const { patients, purchaseOrders, maintenanceQuotes, updatePurchaseOrder, updateMaintenanceQuote, payments, serviceBudgets, ledger, addLedgerEntry, employees, setEmployees } = useApp();

  const handlePOStatus = (id: string, status: 'approved' | 'rejected') => {
    updatePurchaseOrder(id, { status });
  };

  const handleQuoteStatus = (id: string, status: 'approved' | 'rejected') => {
    updateMaintenanceQuote(id, { status });
  };

  const pendingPOs = purchaseOrders.filter(po => po.status === 'pending');
  const pendingQuotes = maintenanceQuotes.filter(mq => mq.status === 'pending');

  const activePayments = payments.filter(p => !p.refunded);
  const totalRecettes = activePayments.reduce((acc, pay) => acc + pay.totalPaid, 0);
  
  const approvedPOs = purchaseOrders.filter(po => po.status === 'approved');
  const approvedQuotes = maintenanceQuotes.filter(q => q.status === 'approved');
  const approvedOutbound = approvedPOs.reduce((acc, po) => acc + po.amount, 0) + approvedQuotes.reduce((acc, q) => acc + q.amount, 0);

  // Budgets mensuels par service : configurables par le Super Admin (Paramètres).
  // Les consommations proviennent des bons de commande et devis approuvés.
  const budgetConsumptions = Object.entries(serviceBudgets).map(([srv, budget]) => {
     const consumed = approvedPOs.filter(po => po.service === srv).reduce((sum, po) => sum + po.amount, 0) +
                      approvedQuotes.filter(q => q.service === srv).reduce((sum, q) => sum + q.amount, 0);
     const base = budget || 1; // évite la division par zéro si budget à 0
     return { service: srv, budget, consumed, remaining: budget - consumed, percent: Math.round((consumed / base) * 100) };
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('fr-GN', { style: 'currency', currency: 'GNF', maximumFractionDigits: 0 }).format(amount);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center">
            <Coins className="w-8 h-8 mr-3 text-indigo-600" />
            Comptabilité & Finances
          </h1>
          <p className="text-slate-500 mt-1">Trésorerie, historique des recettes, budgets par service et décaissements.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="border-green-200 shadow-sm ring-1 ring-green-100">
           <CardContent className="p-6">
              <div className="flex justify-between items-start">
                 <div>
                    <p className="text-sm font-semibold text-slate-500 uppercase tracking-widest">Total Recettes</p>
                    <h3 className="text-3xl font-black text-emerald-700 mt-2">{formatCurrency(totalRecettes)}</h3>
                    <p className="text-xs text-slate-400 mt-1">Depuis l'ouverture</p>
                 </div>
                 <div className="p-3 bg-green-100 rounded-xl">
                    <Receipt className="w-6 h-6 text-green-600" />
                 </div>
              </div>
           </CardContent>
        </Card>

        <Card className="border-red-200 shadow-sm ring-1 ring-red-100">
           <CardContent className="p-6">
              <div className="flex justify-between items-start">
                 <div>
                    <p className="text-sm font-semibold text-slate-500 uppercase tracking-widest">Dépenses (Validées)</p>
                    <h3 className="text-3xl font-black text-rose-700 mt-2">{formatCurrency(approvedOutbound)}</h3>
                    <p className="text-xs text-slate-400 mt-1">Bons de cde et Devis payés</p>
                 </div>
                 <div className="p-3 bg-red-100 rounded-xl">
                    <BarChart3 className="w-6 h-6 text-red-600" />
                 </div>
              </div>
           </CardContent>
        </Card>

        <Card className="border-indigo-200 shadow-sm bg-indigo-50/50 ring-1 ring-indigo-100">
           <CardContent className="p-6">
              <div className="flex justify-between items-start">
                 <div>
                    <p className="text-sm font-semibold text-indigo-800 uppercase tracking-widest">Bilan Net (Trésorerie)</p>
                    <h3 className="text-3xl font-black text-indigo-900 mt-2">{formatCurrency(totalRecettes - approvedOutbound)}</h3>
                 </div>
              </div>
           </CardContent>
        </Card>
      </div>
      
      <div className="grid lg:grid-cols-3 gap-8">
         <Card className="lg:col-span-2 shadow-sm border-slate-200">
           <CardHeader className="bg-slate-50/50 border-b border-slate-100">
             <CardTitle className="text-lg">Registre des Entrées (Recettes Caisse)</CardTitle>
             <CardDescription>Historique détaillé de tous les paiements effectués à la caisse.</CardDescription>
           </CardHeader>
           <CardContent className="p-0">
             <div className="max-h-[500px] overflow-y-auto">
               <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 sticky top-0 border-b border-slate-100">
                     <tr>
                        <th className="px-4 py-3 font-semibold">Date & Réf</th>
                        <th className="px-4 py-3 font-semibold">Patient</th>
                        <th className="px-4 py-3 font-semibold">Moyen & Ass.</th>
                        <th className="px-4 py-3 font-semibold text-right">Montant Réel (Net)</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {[...payments.filter(p => !p.refunded)].reverse().map(pay => {
                        const pat = patients.find(p => p.id === pay.patientId);
                        return (
                           <tr key={pay.id} className="hover:bg-slate-50 transition-colors">
                              <td className="px-4 py-3">
                                 <div className="font-medium text-slate-900">{new Date(pay.date).toLocaleDateString()}</div>
                                 <div className="text-xs text-slate-500 font-mono">{pay.id}</div>
                              </td>
                              <td className="px-4 py-3">
                                 <div className="font-medium text-slate-700">{pat?.name || 'Inconnu'}</div>
                                 <div className="text-[10px] text-slate-400 line-clamp-1 max-w-[150px]">{pay.items.map(i => i.name).join(', ')}</div>
                              </td>
                              <td className="px-4 py-3">
                                 <Badge variant="outline" className="uppercase text-[10px] mb-1 block w-max">{pay.paymentMethod.replace('_', ' ')}</Badge>
                                 {pay.insuranceProvider && <span className="text-xs text-rose-600 block">{pay.insuranceProvider} ({pay.insuranceCoveragePercentage}%)</span>}
                              </td>
                              <td className="px-4 py-3 text-right">
                                 <span className="font-bold text-emerald-700">{formatCurrency(pay.totalPaid)}</span>
                              </td>
                           </tr>
                        )
                     })}
                     {payments.length === 0 && (
                        <tr><td colSpan={4} className="px-4 py-12 text-center text-slate-500">Aucun encaissement pour le moment.</td></tr>
                     )}
                  </tbody>
               </table>
             </div>
           </CardContent>
         </Card>

         <Card className="shadow-sm border-slate-200 h-max">
           <CardHeader className="bg-slate-50/50 border-b border-slate-100">
             <CardTitle className="text-lg">Consommation des Budgets</CardTitle>
             <CardDescription>Mois en cours: {new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</CardDescription>
           </CardHeader>
           <CardContent className="p-4 space-y-6">
              {budgetConsumptions.map(bc => (
                 <div key={bc.service}>
                    <div className="flex justify-between items-center mb-1">
                       <span className="text-sm font-semibold capitalize text-slate-700">{bc.service}</span>
                       <span className="text-xs font-bold text-slate-900">{formatCurrency(bc.consumed)} / {formatCurrency(bc.budget)}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2">
                       <div className={`h-2 rounded-full ${bc.percent > 90 ? 'bg-red-500' : bc.percent > 70 ? 'bg-orange-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(bc.percent, 100)}%` }}></div>
                    </div>
                    <p className="text-[10px] text-slate-500 text-right mt-1">{bc.percent}% consommé</p>
                 </div>
              ))}
           </CardContent>
         </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg text-slate-800">Bons de Commande en attente ({pendingPOs.length})</CardTitle>
            <CardDescription>Achat de réactifs et médicaments</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
             <ul className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto">
               {pendingPOs.map(po => (
                 <li key={po.id} className="p-5 hover:bg-slate-50 transition-colors">
                    <div className="flex justify-between items-start mb-3">
                       <div>
                          <Badge variant="outline" className="mb-2 capitalize border-slate-300 text-slate-600">{po.service}</Badge>
                          <h4 className="font-semibold text-slate-900">{po.id}</h4>
                          <p className="text-xs text-slate-500 mt-1">Par {po.createdBy} le {new Date(po.date).toLocaleDateString()}</p>
                       </div>
                       <div className="text-right">
                          <span className="font-bold text-lg text-slate-800">{formatCurrency(po.amount)}</span>
                       </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-md p-3 text-sm text-slate-600 mb-4 whitespace-pre-wrap font-mono">
                       {po.items}
                    </div>
                    <div className="flex space-x-3 justify-end border-t border-slate-100 pt-3">
                       <Button variant="outline" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handlePOStatus(po.id, 'rejected')}>
                          <XCircle className="w-4 h-4 mr-2" /> Rejeter
                       </Button>
                       <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => handlePOStatus(po.id, 'approved')}>
                          <CheckCircle className="w-4 h-4 mr-2" /> Valider l'achat
                       </Button>
                    </div>
                 </li>
               ))}
               {pendingPOs.length === 0 && (
                 <li className="p-8 text-center text-slate-500 italic">Aucun bon de commande en attente.</li>
               )}
             </ul>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-slate-200">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg text-slate-800">Devis de Maintenance ({pendingQuotes.length})</CardTitle>
            <CardDescription>Maintenance des automates et équipements</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
             <ul className="divide-y divide-slate-100 max-h-[400px] overflow-y-auto">
               {pendingQuotes.map(mq => (
                 <li key={mq.id} className="p-5 hover:bg-slate-50 transition-colors">
                    <div className="flex justify-between items-start mb-3">
                       <div>
                          <Badge variant="outline" className="mb-2 capitalize border-slate-300 text-slate-600">{mq.service}</Badge>
                          <h4 className="font-semibold text-slate-900">{mq.equipment}</h4>
                          <p className="text-xs text-slate-500 mt-1">Par {mq.createdBy} le {new Date(mq.date).toLocaleDateString()}</p>
                       </div>
                       <div className="text-right">
                          <span className="font-bold text-lg text-slate-800">{formatCurrency(mq.amount)}</span>
                       </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-md p-3 text-sm text-slate-600 mb-4 whitespace-pre-wrap font-mono">
                       {mq.issue}
                    </div>
                    <div className="flex space-x-3 justify-end border-t border-slate-100 pt-3">
                       <Button variant="outline" className="text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => handleQuoteStatus(mq.id, 'rejected')}>
                          <XCircle className="w-4 h-4 mr-2" /> Rejeter
                       </Button>
                       <Button className="bg-orange-600 hover:bg-orange-700" onClick={() => handleQuoteStatus(mq.id, 'approved')}>
                          <CheckCircle className="w-4 h-4 mr-2" /> Valider le décaissement
                       </Button>
                    </div>
                 </li>
               ))}
               {pendingQuotes.length === 0 && (
                 <li className="p-8 text-center text-slate-500 italic">Aucun devis de maintenance en attente.</li>
               )}
             </ul>
          </CardContent>
        </Card>
      </div>

      {/* ═══ Comptabilité générale : GRAND LIVRE corrélé (toutes sources) ═══ */}
      <Card className="border-indigo-200 shadow-sm">
        <CardHeader className="bg-indigo-50/50 border-b border-indigo-100">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="text-lg flex items-center gap-2"><BookOpen className="w-5 h-5 text-indigo-600" /> Grand Livre — Comptabilité Générale</CardTitle>
              <CardDescription>Corrélation de toutes les recettes et dépenses : caisse, pharmacie, laboratoire, imagerie, RH, direction.</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-indigo-500" />
              <select value={period} onChange={e => setPeriod(e.target.value)} className="h-9 rounded-md border border-indigo-300 bg-white px-2 text-sm font-medium">
                <option value="all">Depuis l&apos;origine</option>
                {[...new Set(ledger.map(l => l.date.slice(0, 7)))].sort().reverse().map(m => (
                  <option key={m} value={m}>{new Date(m + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</option>
                ))}
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {(() => {
            const entries = period === 'all' ? ledger : ledger.filter(l => l.date.startsWith(period));
            const byCat: Record<string, number> = {};
            let recettes = 0;
            for (const l of entries) {
              if (l.category === 'recette') recettes += l.amount;
              else byCat[l.category] = (byCat[l.category] || 0) + l.amount;
            }
            const depenses = Object.values(byCat).reduce((a, b) => a + b, 0);
            const catLabels: Record<string, string> = { achat: 'Achats', maintenance: 'Maintenance', salaire: 'Salaires', loyer: 'Loyer', energie: 'Énergie', eau: 'Eau', telecom: 'Télécom', divers: 'Divers' };
            return (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Recettes</p>
                    <p className="text-lg font-bold text-emerald-900">{formatCurrency(recettes)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-center">
                    <p className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Dépenses</p>
                    <p className="text-lg font-bold text-rose-900">{formatCurrency(depenses)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-center">
                    <p className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">Bilan net</p>
                    <p className={`text-lg font-bold ${(recettes - depenses) >= 0 ? 'text-indigo-900' : 'text-rose-900'}`}>{formatCurrency(recettes - depenses)}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                    <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Écritures</p>
                    <p className="text-lg font-bold text-slate-900">{entries.length}</p>
                  </div>
                </div>
                {Object.keys(byCat).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => (
                      <span key={cat} className="text-xs bg-slate-100 border border-slate-200 rounded-full px-3 py-1 font-semibold text-slate-700">
                        {catLabels[cat] || cat} : <span className="text-rose-700">{formatCurrency(amt)}</span>
                      </span>
                    ))}
                  </div>
                )}
                <div className="max-h-[380px] overflow-y-auto rounded-lg border border-slate-200">
                  <table className="w-full text-xs text-left">
                    <thead className="text-[10px] text-slate-500 uppercase bg-slate-50 sticky top-0 border-b border-slate-100">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Date</th>
                        <th className="px-3 py-2 font-semibold">Catégorie</th>
                        <th className="px-3 py-2 font-semibold">Source</th>
                        <th className="px-3 py-2 font-semibold">Libellé</th>
                        <th className="px-3 py-2 font-semibold text-right">Montant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[...entries].reverse().slice(0, 80).map(l => {
                        const isRec = l.category === 'recette';
                        const neg = l.amount < 0; // contrepassation (remboursement)
                        return (
                          <tr key={l.id} className={`hover:bg-slate-50 ${isRec && !neg ? 'bg-emerald-50/40' : isRec ? 'bg-amber-50/40' : ''}`}>
                            <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{new Date(l.date).toLocaleDateString('fr-FR')}</td>
                            <td className="px-3 py-2">
                              <span className={`font-bold ${isRec ? (neg ? 'text-amber-700' : 'text-emerald-700') : 'text-rose-700'}`}>
                                {isRec ? (neg ? '↩ Recette inversée' : '↘ Recette') : (catLabels[l.category] || l.category)}
                              </span>
                            </td>
                            <td className="px-3 py-2"><Badge variant="outline" className="text-[10px] capitalize">{l.source}</Badge></td>
                            <td className="px-3 py-2 text-slate-600 max-w-[260px] truncate" title={l.label}>{l.label}</td>
                            <td className={`px-3 py-2 text-right font-bold whitespace-nowrap ${isRec ? (neg ? 'text-amber-700' : 'text-emerald-700') : 'text-rose-700'}`}>
                              {isRec ? (neg ? '−' : '+') : '−'}{formatCurrency(Math.abs(l.amount))}
                            </td>
                          </tr>
                        );
                      })}
                      {entries.length === 0 && (
                        <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500 italic">Aucune écriture sur cette période.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}

          {/* Saisie libre de charges (loyer, électricité, divers…) */}
          <div className="pt-4 border-t border-slate-100">
            <p className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2"><Wallet className="w-4 h-4 text-slate-500" /> Saisir une charge libre (loyer, énergie, divers…)</p>
            <div className="flex flex-wrap gap-2">
              <select value={newChargeCat} onChange={e => setNewChargeCat(e.target.value)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                {CHARGE_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <input value={newChargeLabel} onChange={e => setNewChargeLabel(e.target.value)} placeholder="Libellé (ex : loyer décembre)" className="flex-1 min-w-[200px] h-9 rounded-md border border-slate-300 bg-white px-3 text-sm" />
              <input type="number" min="0" value={newChargeAmount} onChange={e => setNewChargeAmount(e.target.value)} placeholder="Montant GNF" className="w-40 h-9 rounded-md border border-slate-300 bg-white px-3 text-sm" />
              <Button disabled={!newChargeLabel.trim() || !(parseInt(newChargeAmount, 10) > 0)} onClick={() => {
                addLedgerEntry({ category: newChargeCat as LedgerCategory, source: 'direction', label: newChargeLabel.trim(), amount: parseInt(newChargeAmount, 10) || 0 });
                setNewChargeLabel(''); setNewChargeAmount('');
              }} className="bg-slate-700 hover:bg-slate-800 h-9">
                <Plus className="w-4 h-4 mr-1" /> Enregistrer la charge
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ═══ Module RH : effectif, contrats, paye — relié à la comptabilité ═══ */}
      <Card className="border-teal-200 shadow-sm">
        <CardHeader className="bg-teal-50/50 border-b border-teal-100">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-lg flex items-center gap-2"><Users className="w-5 h-5 text-teal-600" /> Ressources Humaines</CardTitle>
              <CardDescription>Effectif par rôle, contrats, salaires et paye mensuelle — chaque paye alimente le grand livre.</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => setShowRH(!showRH)}>{showRH ? 'Réduire' : 'Gérer le personnel'}</Button>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-5">
          {(() => {
            const activeEmps = employees.filter(e => e.active);
            const byRole: Record<string, number> = {};
            for (const e of activeEmps) byRole[e.role] = (byRole[e.role] || 0) + 1;
            const masseTotale = activeEmps.reduce((a, e) => a + e.salary, 0);
            const monthSalaire = ledger.filter(l => l.category === 'salaire' && (period === 'all' || l.date.startsWith(period))).reduce((a, l) => a + l.amount, 0);
            return (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-center">
                  <p className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">Effectif actif</p>
                  <p className="text-lg font-bold text-teal-900">{activeEmps.length}</p>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-center">
                  <p className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider">Masse salariale / mois</p>
                  <p className="text-lg font-bold text-indigo-900">{formatCurrency(masseTotale)}</p>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-center">
                  <p className="text-[10px] font-bold text-rose-700 uppercase tracking-wider">Salaires payés{period !== 'all' ? ' (période)' : ''}</p>
                  <p className="text-lg font-bold text-rose-900">{formatCurrency(monthSalaire)}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Rôles représentés</p>
                  <p className="text-lg font-bold text-slate-900">{Object.keys(byRole).length}</p>
                </div>
              </div>
            );
          })()}

          {showRH && (
            <>
              {/* Liste des employés */}
              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <table className="w-full text-xs text-left">
                  <thead className="text-[10px] text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Employé</th>
                      <th className="px-3 py-2 font-semibold">Rôle</th>
                      <th className="px-3 py-2 font-semibold">Contrat</th>
                      <th className="px-3 py-2 font-semibold text-right">Salaire mensuel</th>
                      <th className="px-3 py-2 font-semibold text-center">Paye {payeMonth}</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {employees.map(e => {
                      const paid = e.paidMonths.includes(payeMonth);
                      return (
                        <tr key={e.id} className={`hover:bg-slate-50 ${e.active ? '' : 'opacity-50'}`}>
                          <td className="px-3 py-2 font-semibold text-slate-800">{e.name}</td>
                          <td className="px-3 py-2 capitalize text-slate-600">{e.role.replace('_', ' ')}</td>
                          <td className="px-3 py-2"><Badge variant="outline" className="text-[10px]">{e.contractType}</Badge></td>
                          <td className="px-3 py-2 text-right font-bold text-slate-700">{formatCurrency(e.salary)}</td>
                          <td className="px-3 py-2 text-center">
                            {paid
                              ? <Badge variant="success" className="text-[10px]">Payé</Badge>
                              : <Badge variant="warning" className="text-[10px]">En attente</Badge>}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {e.active && (
                              <button type="button" onClick={() => setEmployees(prev => prev.map(x => x.id === e.id ? { ...x, active: false } : x))} className="text-[10px] text-rose-600 hover:underline font-semibold">Désactiver</button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {employees.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500 italic">Aucun employé enregistré — ajoutez le personnel ci-dessous.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Ajout employé */}
              <div className="flex flex-wrap gap-2 items-end p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Nom complet</label>
                  <input value={newEmpName} onChange={e => setNewEmpName(e.target.value)} placeholder="Ex : Dr Camara" className="h-9 w-44 rounded-md border border-slate-300 bg-white px-3 text-sm" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Rôle</label>
                  <select value={newEmpRole} onChange={e => setNewEmpRole(e.target.value)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm capitalize">
                    {['medecin', 'infirmier', 'sage_femme', 'laborantin', 'radiologue', 'pharmacien', 'caissier', 'receptionniste', 'comptable', 'directeur_financier', 'technicien', 'autre'].map(r => (
                      <option key={r} value={r}>{r.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Contrat</label>
                  <select value={newEmpContract} onChange={e => setNewEmpContract(e.target.value as 'CDI' | 'CDD' | 'Vacataire' | 'Stage')} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                    {['CDI', 'CDD', 'Vacataire', 'Stage'].map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Salaire mensuel (GNF)</label>
                  <input type="number" min="0" value={newEmpSalary} onChange={e => setNewEmpSalary(e.target.value)} placeholder="1500000" className="h-9 w-36 rounded-md border border-slate-300 bg-white px-3 text-sm" />
                </div>
                <Button disabled={!newEmpName.trim() || !(parseInt(newEmpSalary, 10) > 0)} onClick={() => {
                  setEmployees(prev => [...prev, {
                    id: `EMP-${Date.now()}`,
                    name: newEmpName.trim(),
                    role: newEmpRole,
                    contractType: newEmpContract,
                    salary: parseInt(newEmpSalary, 10) || 0,
                    hiredAt: new Date().toISOString(),
                    active: true,
                    paidMonths: [],
                  }]);
                  setNewEmpName(''); setNewEmpSalary('');
                }} className="bg-teal-600 hover:bg-teal-700 h-9">
                  <Plus className="w-4 h-4 mr-1" /> Ajouter l&apos;employé
                </Button>
              </div>

              {/* Générer la paye du mois */}
              <div className="flex flex-wrap gap-3 items-center pt-3 border-t border-slate-100">
                <label className="text-sm font-bold text-slate-700">Paye du mois :</label>
                <input type="month" value={payeMonth} onChange={e => setPayeMonth(e.target.value)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm" />
                <Button onClick={() => {
                  const toPay = employees.filter(e => e.active && !e.paidMonths.includes(payeMonth));
                  if (toPay.length === 0) return;
                  const alreadyLocal: string[] = [];
                  for (const emp of toPay) {
                    addLedgerEntry({ category: 'salaire', source: 'rh', label: `Salaire ${payeMonth} — ${emp.name} (${emp.role.replace('_', ' ')})`, amount: emp.salary });
                    alreadyLocal.push(emp.id);
                  }
                  setEmployees(prev => prev.map(x => toPay.some(t => t.id === x.id) ? { ...x, paidMonths: [...x.paidMonths, payeMonth] } : x));
                }} className="bg-teal-600 hover:bg-teal-700">
                  <Wallet className="w-4 h-4 mr-2" /> Générer la paye ({employees.filter(e => e.active && !e.paidMonths.includes(payeMonth)).length} à payer)
                </Button>
                <p className="text-xs text-slate-500">Chaque salaire généré crée une écriture <span className="font-bold text-rose-700">salaire</span> dans le grand livre — aucune double paye possible (mois marqué par employé).</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
