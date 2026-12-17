import React, { useState, useEffect, useMemo } from 'react';
import { useApp, StockItem, generateId, DRUG_CATALOG } from '../context/AppContext';
import { useAI } from '../context/AIContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Store, Search, AlertTriangle, CheckCircle, PackagePlus, Plus, Printer } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/Dialog';
import { useToast } from '../components/Toast';
import { resolveStockItems, parseOrderMeds, buildDispensationReceipt } from '../lib/automatisation';
import { buildDispensationPdf } from '../lib/documents';

/** Résolution d'une ligne d'ordonnance contre le stock (pour l'affichage modal). */
interface DeliveryRow {
  name: string;
  requestedQty: number;
  itemId?: string;
  available: number;
  unit?: string;
  status: 'ok' | 'insufficient' | 'rupture' | 'introuvable';
}

export default function PharmacyPage() {
  const { patients, orders, completeOrder, updateStockItem, updatePatient, purchaseOrders, addPurchaseOrder, updatePurchaseOrder, currentUser, pharmacyStock, setPharmacyStock, pushPatientRecord, hospitalProfile, storePatientPdf, suppliers, addSupplier, removeSupplier, recordStockMovement, addLedgerEntry } = useApp();
  const { registerPage, unregisterPage } = useAI();
  const toast = useToast();

  const pharmacyOrders = orders.filter(o => o.type === 'pharmacy');
  // Audit HIS : péremption — lots expirés (indisponibles) et lots expirant sous 30 jours (FEFO)
const TODAY_ISO = new Date().toISOString().slice(0, 10);
const IN_30_DAYS = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
const expiredItems = pharmacyStock.filter(x => x.expiry && x.expiry <= TODAY_ISO && x.quantity > 0);
const expiringItems = pharmacyStock.filter(x => x.expiry && x.expiry > TODAY_ISO && x.expiry <= IN_30_DAYS && x.quantity > 0);
const paidOrders = pharmacyOrders.filter(o => o.status === 'paid');
  const pendingPaymentOrders = pharmacyOrders.filter(o => o.status === 'pending');

  const myPurchaseOrders = purchaseOrders.filter(po => po.service === 'pharmacie');

  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [showPOModal, setShowPOModal] = useState(false);
  const [poItems, setPoItems] = useState('');
  const [poAmount, setPoAmount] = useState('');
  // Refonte flux : observations du pharmacien PERSISTÉES dans le record dispensation
  const [observations, setObservations] = useState('');
  // Refonte flux : reçu de dispensation (imprimable) après confirmation
  const [receipt, setReceipt] = useState<ReturnType<typeof buildDispensationReceipt> | null>(null);
  // Gestion de la pharmacie : réception PO, fournisseurs, péremption
  const [receivingPOId, setReceivingPOId] = useState<string | null>(null);
  const [receivedQtys, setReceivedQtys] = useState<Record<string, number>>({});
  const [newSupplierName, setNewSupplierName] = useState('');
  const [newSupplierPhone, setNewSupplierPhone] = useState('');
  const [newSupplierCat, setNewSupplierCat] = useState<'pharmacie' | 'laboratoire' | 'imagerie' | 'general'>('pharmacie');

  // Recherche fonctionnelle dans le stock persistant
  const [stockSearch, setStockSearch] = useState('');

  // Quantités consommées par article pour la délivrance en cours
  const [consumption, setConsumption] = useState<Record<string, number>>({});

  // ── Enregistrement du contexte IA ────────────────────────────────────────
  useEffect(() => {
    registerPage(
      'Pharmacie Interne',
      {
        action: "'deliver' pour délivrer l'ordonnance la plus récente, 'restock' pour ouvrir la demande de réapprovisionnement",
        orderId: "Numéro de l'ordonnance à traiter (ex: ORD-001)",
        poItems: "Liste des articles à commander pour le réapprovisionnement"
      },
      (action) => {
        if (action.type === 'fill_form' && action.payload) {
          const payload = action.payload as Record<string, unknown>;
          if (payload.action === 'restock') setShowPOModal(true);
          if (typeof payload.orderId === 'string') {
            const ord = paidOrders.find(o => o.id === payload.orderId);
            if (ord) setSelectedOrder(ord.id);
          } else if (payload.action === 'deliver' && paidOrders.length > 0) {
            setSelectedOrder(paidOrders[0].id);
          }
          if (typeof payload.poItems === 'string') setPoItems(payload.poItems);
        }
      }
    );
    return () => unregisterPage();
  }, [registerPage, unregisterPage, paidOrders]);

  const filteredStock = useMemo(
    () => pharmacyStock.filter(it => it.name.toLowerCase().includes(stockSearch.trim().toLowerCase())),
    [pharmacyStock, stockSearch]
  );

  const setConsumed = (itemId: string, value: string) => {
    const qty = Math.max(0, parseInt(value) || 0);
    setConsumption(prev => ({ ...prev, [itemId]: qty }));
  };

  // Refonte flux : résolution AUTOMATIQUE ordonnance → stock (FEFO + alias).
  // Le pharmacien ne voit que les médicaments prescrits, pré-remplis.
  const deliveryRows = useMemo<DeliveryRow[]>(() => {
    const order = orders.find(o => o.id === selectedOrder);
    if (!order) return [];
    return resolveStockItems(order.details, pharmacyStock).map(r => ({
      name: r.item?.name ?? parseOrderMeds(order.details)[0]?.name ?? '?',
      requestedQty: r.requestedQty,
      itemId: r.item?.id,
      available: r.item?.quantity ?? 0,
      unit: r.item?.unit,
      status: r.status,
    }));
  }, [selectedOrder, orders, pharmacyStock]);

  const missingMeds = deliveryRows.filter(r => r.status === 'rupture' || r.status === 'introuvable');

  const openDelivery = (orderId: string) => {
    setSelectedOrder(orderId);
    setObservations('');
    // Pré-remplissage automatique : quantité prescrite (plafonnée au stock réel)
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const prefill: Record<string, number> = {};
    resolveStockItems(order.details, pharmacyStock).forEach(r => {
      if (r.item && r.status !== 'rupture' && r.status !== 'introuvable') {
        prefill[r.item.id] = Math.min(r.requestedQty, r.item.quantity);
      }
    });
    setConsumption(prefill);
  };

  const handleDeliver = (orderId: string) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    const patient = patients.find(p => p.id === order.patientId);

    // Refonte flux : décrément AUTOMATIQUE des quantités confirmées (résolues FEFO).
    const deliveredItems: { name: string; qty: number; unit?: string }[] = [];
    pharmacyStock.forEach(item => {
      const consumed = consumption[item.id] || 0;
      if (consumed > 0) {
        updateStockItem(item.id, { quantity: Math.max(0, item.quantity - consumed) });
        deliveredItems.push({ name: item.name, qty: consumed, unit: item.unit });
      }
    });

    completeOrder(orderId);

    // Traçabilité structurée (items nommés, pas le texte brut) + observations
    if (patient && deliveredItems.length > 0) {
      pushPatientRecord(patient.id, {
        type: 'dispensation',
        summary: `Ordonnance délivrée — ${deliveredItems.length} médicament(s)`,
        details: {
          orderId,
          items: deliveredItems,
          delivrePar: currentUser?.name || 'Pharmacien',
          observations: observations,
        },
      });
    }

    // Documentation officielle : le reçu de dispensation est généré en PDF et STOCKÉ au dossier
    if (patient && deliveredItems.length > 0) {
      try {
        const docPdf = buildDispensationPdf({ orderId, items: deliveredItems, patient, profile: hospitalProfile, pharmacist: currentUser?.name || 'Pharmacien', observations });
        storePatientPdf(patient.id, { docType: 'dispensation', ref: orderId, filename: docPdf.filename, dataUrl: docPdf.dataUrl, sizeBytes: docPdf.sizeBytes });
      } catch (err) { console.error('[Documents] Reçu dispensation PDF échoué :', err); }
    }
    if (patient && deliveredItems.length > 0) {
      setReceipt(buildDispensationReceipt({
        orderId,
        patientName: patient.name,
        patientId: patient.id,
        items: deliveredItems,
        pharmacist: currentUser?.name || 'Pharmacien',
        hospitalName: hospitalProfile?.name || 'Hospitalis',
        observations,
      }));
    }

    setSelectedOrder(null);
    setConsumption({});
    setObservations('');
    toast.success(deliveredItems.length > 0
      ? `${deliveredItems.length} médicament(s) délivré(s) — stock décrémenté automatiquement${missingMeds.length ? ' — ' + missingMeds.length + ' article(s) indisponible(s) non délivré(s)' : ''}.`
      : 'Aucun médicament délivré (indisponible) — l\'ordonnance reste à compléter.');
  };

  // Gestion de la péremption : retirer un lot expiré (tracé)
  const retireExpired = (item: StockItem) => {
    recordStockMovement({ service: 'pharmacie', itemId: item.id, itemName: item.name, kind: 'peremption', qty: item.quantity, note: 'Lot expiré retiré du stock' });
    updateStockItem(item.id, { quantity: 0 });
    toast.success(`${item.name} — lot expiré retiré (${item.quantity} unités tracées).`);
  };

  // Réception de marchandise d'un PO approuvé → incrément stock + LedgerEntry achat
  const handleReceivePO = (poId: string) => {
    const po = purchaseOrders.find(x => x.id === poId);
    if (!po || po.status !== 'approved') return;
    const meds = parseOrderMeds(po.items);
    for (const med of meds) {
      const match = pharmacyStock.find(st => st.name.toLowerCase() === med.name.toLowerCase());
      if (match) {
        updateStockItem(match.id, { quantity: match.quantity + med.qty });
        recordStockMovement({ service: 'pharmacie', itemId: match.id, itemName: match.name, kind: 'entree', qty: med.qty, note: `Réception PO ${po.id}` });
      } else {
        const newId = generateId('STK-NEW');
        setPharmacyStock([...pharmacyStock, { id: newId, name: med.name, quantity: med.qty, unit: 'unité', threshold: 10, costPrice: 0 }]);
        recordStockMovement({ service: 'pharmacie', itemId: newId, itemName: med.name, kind: 'entree', qty: med.qty, note: `Réception PO ${po.id} (nouvel article)` });
      }
    }
    updatePurchaseOrder(poId, { status: 'completed' });
    // NB : la dépense 'achat' est déjà écrite au grand livre à l'APPROBATION du PO
    // (AppContext.updatePurchaseOrder) — la réception ne réécrit pas (pas de double).
    toast.success('Marchandise réceptionnée — stock incrémenté (dépense déjà comptabilisée à l\u2019approbation).');
    setReceivingPOId(null);
    setReceivedQtys({});
  };

  const handleRestock = () => {
    // Remet à niveau les articles dont la quantité est sous le seuil d'alerte.
    setPharmacyStock(pharmacyStock.map(it => ({
      ...it,
      quantity: it.quantity < it.threshold ? it.threshold * 5 : it.quantity,
    })));
  };

  const handleCreatePO = () => {
    if (!poItems) return;
    addPurchaseOrder({
      id: generateId(`PO-${new Date().getFullYear()}`),
      service: 'pharmacie',
      items: poItems,
      amount: Math.max(0, parseInt(poAmount) || 0),
      status: 'pending',
      date: new Date().toISOString(),
      createdBy: currentUser?.name || 'Pharmacien'
    });
    setShowPOModal(false);
    setPoItems('');
    setPoAmount('');
  };

  const getPatientName = (patientId: string) => patients.find(p => p.id === patientId)?.name || 'Inconnu';

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center">
            <Store className="w-8 h-8 mr-3 text-emerald-600" />
            Pharmacie Interne
          </h1>
          <p className="text-slate-500 mt-1">Dispensation des ordonnances et gestion des stocks.</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card className="border-0 shadow-md ring-1 ring-slate-200">
            <CardHeader className="bg-emerald-600 rounded-t-xl text-white">
              <CardTitle className="text-xl">Comptoir de Délivrance</CardTitle>
              <CardDescription className="text-emerald-100">Ordonnances réglées, en attente de délivrance au patient.</CardDescription>
            </CardHeader>
            {(expiredItems.length > 0 || expiringItems.length > 0) && (
              <div className="mx-6 mt-3 p-3 rounded-xl border space-y-1 bg-red-50 border-red-300">
                {expiredItems.length > 0 && (
                  <p className="text-sm font-bold text-red-800">🚨 {expiredItems.length} lot(s) EXPIRÉ(S) à retirer du stock : {expiredItems.map(x => x.name).join(', ')}</p>
                )}
                {expiringItems.length > 0 && (
                  <p className="text-sm font-semibold text-amber-800">⚠️ {expiringItems.length} lot(s) expirent sous 30 jours (FEFO — délivrer en premier) : {expiringItems.map(x => `${x.name} (${x.expiry})`).join(', ')}</p>
                )}
              </div>
            )}
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {[...paidOrders].reverse().map(ord => (
                  <div key={ord.id} className="p-6 bg-white hover:bg-slate-50 transition-colors">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center space-x-3 mb-1">
                          <h3 className="font-bold text-lg text-slate-900">{getPatientName(ord.patientId)}</h3>
                          <Badge variant="success">Payé & Prêt</Badge>
                        </div>
                        <p className="text-sm text-slate-500">N° {ord.id} • Prescrit par {ord.prescribedBy}</p>
                      </div>
                      <Button size="lg" onClick={() => openDelivery(ord.id)} className="bg-emerald-600 hover:bg-emerald-700 shadow-sm">
                        Traiter l'ordonnance
                      </Button>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-slate-700 font-medium font-mono text-sm whitespace-pre-line">
                      {ord.details}
                    </div>
                  </div>
                ))}
                {paidOrders.length === 0 && (
                  <div className="p-12 text-center flex flex-col items-center">
                    <CheckCircle className="w-12 h-12 text-slate-300 mb-3" />
                    <p className="text-slate-500 font-medium text-lg">Aucune ordonnance en attente de délivrance.</p>
                    <p className="text-sm text-slate-400 mt-1">Les patients doivent d'abord payer à la caisse.</p>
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
                 <h4 className="font-semibold text-orange-900">Ordonnances en attente de paiement ({pendingPaymentOrders.length})</h4>
                 <p className="text-sm text-orange-800/80 mt-1">Ces prescriptions ont été émises mais le patient n'est pas encore passé à la caisse. Vous ne pouvez pas les délivrer pour le moment.</p>
               </div>
            </div>
          )}
        </div>
        
        <div className="space-y-6">
          {/* Gestion : fournisseurs, réception PO, péremption, compta pharmacie */}
          <Card className="border-blue-200 shadow-sm">
            <CardHeader className="bg-blue-50/50 border-b border-blue-100">
              <CardTitle className="text-lg">📋 Gestion de la Pharmacie</CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              {/* Comptabilité pharmacie */}
              {(() => {
                const encaissements = orders.filter(o => o.type === 'pharmacy' && (o.status === 'paid' || o.status === 'completed')).reduce((a, o) => a + (o.fee || 0), 0);
                const depenses = purchaseOrders.filter(po => po.service === 'pharmacie' && po.status === 'completed').reduce((a, po) => a + po.amount, 0);
                return (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                      <p className="text-[10px] font-bold text-emerald-700 uppercase">Encaissements</p>
                      <p className="text-sm font-bold text-emerald-900">{encaissements.toLocaleString('fr-GN')} FG</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200">
                      <p className="text-[10px] font-bold text-red-700 uppercase">Dépenses (achats)</p>
                      <p className="text-sm font-bold text-red-900">{depenses.toLocaleString('fr-GN')} FG</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                      <p className="text-[10px] font-bold text-blue-700 uppercase">Marge</p>
                      <p className="text-sm font-bold text-blue-900">{(encaissements - depenses).toLocaleString('fr-GN')} FG</p>
                    </div>
                  </div>
                );
              })()}
              {/* Péremption : retirer les lots expirés */}
              {expiredItems.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-red-700">Lots expirés — retrait du stock :</p>
                  {expiredItems.map(it => (
                    <div key={it.id} className="flex items-center justify-between text-xs bg-red-50 rounded-lg px-3 py-2">
                      <span className="text-red-800 font-medium">{it.name} ({it.quantity} {it.unit})</span>
                      <button type="button" onClick={() => retireExpired(it)} className="text-[11px] font-bold text-red-600 hover:text-red-800 underline">Retirer (tracé)</button>
                    </div>
                  ))}
                </div>
              )}
              {/* Réception PO approuvés */}
              {purchaseOrders.filter(po => po.service === 'pharmacie' && po.status === 'approved').length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-blue-800">Bons de commande APPROUVÉS — à réceptionner :</p>
                  {purchaseOrders.filter(po => po.service === 'pharmacie' && po.status === 'approved').map(po => (
                    <div key={po.id} className="flex items-center justify-between text-xs bg-blue-50 rounded-lg px-3 py-2">
                      <span className="truncate flex-1">{po.id} — {po.items.slice(0, 40)} ({po.amount.toLocaleString('fr-GN')} FG)</span>
                      <button type="button" onClick={() => handleReceivePO(po.id)} className="ml-2 text-[11px] font-bold text-blue-600 hover:text-blue-800 underline shrink-0">Réceptionner</button>
                    </div>
                  ))}
                </div>
              )}
              {/* Fournisseurs */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-slate-700">Fournisseurs ({suppliers.length})</p>
                {suppliers.map(sup => (
                  <div key={sup.id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-1.5">
                    <span className="font-medium text-slate-700">{sup.name} <span className="text-slate-400">({sup.category})</span></span>
                    <button type="button" onClick={() => removeSupplier(sup.id)} className="text-red-400 hover:text-red-600 font-bold">×</button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input value={newSupplierName} onChange={e => setNewSupplierName(e.target.value)} placeholder="Nom du fournisseur..." className="flex-1 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs" />
                  <button type="button" disabled={!newSupplierName.trim()} onClick={() => { addSupplier({ name: newSupplierName.trim(), category: newSupplierCat }); setNewSupplierName(''); }} className="px-3 rounded-md bg-slate-700 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-40">+</button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-slate-50/50">
              <CardTitle className="text-lg">État des Stocks</CardTitle>
              <p className="text-xs text-slate-400">{pharmacyStock.length} articles référencés • sauvegarde persistante</p>
              {/* Fix #7 : valorisation du stock avec le catalogue des prix */}
              {(() => {
                const totalValue = pharmacyStock.reduce((sum, item) => {
                  const drug = DRUG_CATALOG[item.name];
                  return sum + (drug ? drug.price * item.quantity : 0);
                }, 0);
                return <p className="text-sm font-bold text-emerald-700 mt-1">Valorisation : {totalValue.toLocaleString('fr-GN')} FG</p>;
              })()}
            </CardHeader>
            <CardContent className="p-0">
              <div className="p-4 border-b border-slate-100 relative">
                <Search className="w-4 h-4 absolute left-7 top-6 text-slate-400" />
                <Input
                  className="pl-9 bg-white"
                  placeholder="Rechercher un médicament..."
                  value={stockSearch}
                  onChange={e => setStockSearch(e.target.value)}
                />
              </div>
              <ul className="divide-y divide-slate-100 p-2">
                {filteredStock.map((item: StockItem) => (
                  <li key={item.id} className={`flex justify-between items-center p-3 hover:bg-slate-50 rounded-lg ${item.quantity === 0 ? 'bg-red-50/50' : ''}`}>
                    <span className={`font-medium ${item.quantity === 0 ? 'text-red-900' : 'text-slate-700'}`}>{item.name}</span>
                    <Badge variant={item.quantity > item.threshold ? 'success' : item.quantity > 0 ? 'warning' : 'destructive'}>
                      {item.quantity > 0 ? `${item.quantity} ${item.unit}` : 'Rupture'}
                    </Badge>
                  </li>
                ))}
                {filteredStock.length === 0 && (
                  <li className="p-4 text-center text-sm text-slate-500">Aucun article ne correspond à « {stockSearch} ».</li>
                )}
              </ul>
              <div className="p-4 border-t border-slate-100 flex flex-col space-y-3">
                <Button variant="outline" className="w-full text-emerald-700 border-emerald-200 hover:bg-emerald-50" onClick={() => setShowPOModal(true)}>
                  <Plus className="w-4 h-4 mr-2" /> Demande de réapprovisionnement
                </Button>
                <Button variant="ghost" size="sm" className="w-full text-slate-500" onClick={handleRestock}>
                  <PackagePlus className="w-4 h-4 mr-2" /> Simuler une réception fournisseur (réassort auto)
                </Button>
                {myPurchaseOrders.length > 0 && (
                  <div className="mt-4 border-t pt-4">
                    <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">Bons de commande récents</h4>
                    <div className="space-y-2">
                      {[...myPurchaseOrders].reverse().map(po => (
                        <div key={po.id} className="flex justify-between items-center text-sm p-2 bg-slate-50 rounded">
                          <span className="font-medium">{po.id}</span>
                          {po.status === 'pending' && <Badge variant="warning">En attente (Compta)</Badge>}
                          {po.status === 'approved' && <Badge variant="success">Validé</Badge>}
                          {po.status === 'rejected' && <Badge variant="destructive">Refusé</Badge>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Refonte flux : modale de dispensation — médicaments de l'ordonnance uniquement, résolus automatiquement */}
      <Dialog open={selectedOrder !== null} onOpenChange={(open) => !open && setSelectedOrder(null)}>
        <DialogHeader>
          <DialogTitle>Délivrance de l'ordonnance {selectedOrder}</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-5">
          {/* Alerte rupture : médicaments prescrits indisponibles */}
          {missingMeds.length > 0 && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 space-y-1">
              <p className="text-sm font-bold text-red-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Médicament(s) indisponible(s) en stock :
              </p>
              {missingMeds.map((m, i) => (
                <p key={i} className="text-xs font-semibold text-red-700">
                  🔴 {m.name} — {m.status === 'introuvable' ? 'absent du stock (à commander)' : 'rupture (0 en stock)'}
                </p>
              ))}
              <p className="text-[11px] text-red-600">La délivrance partielle est possible — le reste est à servir dès réapprovisionnement.</p>
            </div>
          )}
          <p className="text-sm text-slate-600">
            Résolution automatique de l'ordonnance contre le stock (FEFO — premier périmé, premier sorti).
            Ajustez les quantités si besoin : le décrément est effectué automatiquement à la confirmation.
          </p>
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {deliveryRows.map((row, i) => {
              const deliverable = row.status === 'ok' || row.status === 'insufficient';
              return (
                <div key={i} className={`flex items-center justify-between gap-3 p-3 rounded-lg border ${row.status === 'ok' ? 'bg-emerald-50/60 border-emerald-200' : row.status === 'insufficient' ? 'bg-amber-50 border-amber-300' : 'bg-red-50 border-red-300'}`}>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-800">{row.name}</p>
                    <p className="text-xs text-slate-500">
                      Prescrit : {row.requestedQty} • Disponible : {row.available} {row.unit || ''}
                      {row.status === 'insufficient' && <span className="text-amber-700 font-semibold"> — stock insuffisant (délivrance partielle)</span>}
                      {row.status === 'rupture' && <span className="text-red-700 font-semibold"> — rupture</span>}
                      {row.status === 'introuvable' && <span className="text-red-700 font-semibold"> — absent du stock</span>}
                    </p>
                  </div>
                  {deliverable && row.itemId ? (
                    <Input
                      type="number"
                      min="0"
                      max={row.available}
                      value={consumption[row.itemId] ?? 0}
                      onChange={e => setConsumed(row.itemId!, e.target.value)}
                      className="w-20 bg-white text-center"
                      aria-label={`Quantité délivrée de ${row.name}`}
                    />
                  ) : (
                    <Badge variant="destructive">Non délivrable</Badge>
                  )}
                </div>
              );
            })}
          </div>
          <div>
            <textarea
              className="w-full min-h-[80px] border border-slate-200 rounded-md p-3 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
              placeholder="Observations du pharmacien (substitutions, indisponibilités...) — enregistrées au dossier"
              value={observations}
              onChange={e => setObservations(e.target.value)}
            ></textarea>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setSelectedOrder(null)}>Annuler</Button>
          <Button onClick={() => selectedOrder && handleDeliver(selectedOrder)} className="bg-emerald-600 hover:bg-emerald-700">
            Confirmer la délivrance
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Refonte flux : reçu de dispensation imprimable */}
      {receipt && (
        <Dialog open onOpenChange={(open) => { if (!open) setReceipt(null); }}>
          <div className="print-area bg-white p-6 rounded-xl">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>Reçu de Dispensation • {receipt.number}</span>
                <Button variant="outline" size="sm" className="no-print" onClick={() => window.print()}>
                  <Printer className="w-4 h-4 mr-1.5" /> Imprimer
                </Button>
              </DialogTitle>
            </DialogHeader>
            <div className="py-4 space-y-3 text-sm">
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">{receipt.hospitalName} — Pharmacie interne</p>
              <p><span className="font-semibold">Patient :</span> {receipt.patientName} ({receipt.patientId})</p>
              <p><span className="font-semibold">Date :</span> {new Date(receipt.date).toLocaleString('fr-FR')}</p>
              <table className="w-full text-sm border-t border-slate-200">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-1.5">Médicament</th>
                    <th className="py-1.5 text-right">Quantité délivrée</th>
                  </tr>
                </thead>
                <tbody>
                  {receipt.items.map((it, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-1.5 font-medium text-slate-800">{it.name}</td>
                      <td className="py-1.5 text-right">{it.qty} {it.unit || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-slate-500">Total : {receipt.totalItems} unité(s) délivrée(s)</p>
              {receipt.observations && <p className="text-xs text-slate-500 italic">Observations : {receipt.observations}</p>}
              <p className="text-xs text-slate-500">Délivré par : {receipt.pharmacist} — médicament remis au patient</p>
            </div>
          </div>
          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setReceipt(null)}>Fermer</Button>
          </DialogFooter>
        </Dialog>
      )}

      {/* PO Modal */}
      <Dialog open={showPOModal} onOpenChange={setShowPOModal}>
        <DialogHeader>
          <DialogTitle>Nouveau Bon de Commande</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <p className="text-sm text-slate-600">Saisissez les articles en rupture pour demander un réapprovisionnement à la comptabilité/direction.</p>
          <div>
            <label htmlFor="f-pharmacypage-302" className="text-sm font-semibold mb-1 block">Articles demandés</label>
            <textarea id="f-pharmacypage-302" 
              value={poItems} onChange={e => setPoItems(e.target.value)}
              className="w-full min-h-[100px] border border-slate-200 rounded-md p-3 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500" 
              placeholder="Ex: 50x Paracetamol 1000mg, 20x Amoxicilline..."></textarea>
          </div>
          <div>
            <label htmlFor="f-pharmacypage-309" className="text-sm font-semibold mb-1 block">Montant prévisionnel (Optionnel - GNF)</label>
            <Input id="f-pharmacypage-309" type="number" value={poAmount} onChange={e => setPoAmount(e.target.value)} placeholder="Ex: 500000" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowPOModal(false)}>Annuler</Button>
          <Button onClick={handleCreatePO} className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50" disabled={!poItems}>
            Soumettre à la Comptabilité
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
