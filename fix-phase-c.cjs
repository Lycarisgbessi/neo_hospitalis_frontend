// Phase C : câblage UI des fixes C1 (sortie hospitalisation) et C2 (annulations)
const fs = require("fs");
const ok = (c, m) => { if (!c) { console.error("ÉCHEC " + m); process.exit(1); } };

// ── C1 : bouton "Sortir de l'hôpital" dans l'en-tête patient (3 pages) ──
const pages = ["src/pages/DoctorPage.tsx", "src/pages/GynecoPage.tsx", "src/pages/PediatriePage.tsx"];
for (const file of pages) {
  let s = fs.readFileSync(file, "utf8");

  // 1. Exposer dischargePatient + cancelOrder depuis useApp
  s = s.replace(
    /const \{ ([^}]*) \} = useApp\(\);/,
    (m, inner) => {
      if (inner.includes("dischargePatient")) return m;
      return `const { ${inner}, dischargePatient, cancelOrder } = useApp();`;
    }
  );
  ok(s.includes("dischargePatient"), file + " : dischargePatient exposé");

  // 2. Bouton "Sortir de l'hôpital" à côté du bouton Dicter (header patient)
  //    Le bouton Dicter est rendu quand status !== 'treated' — on ajoute la sortie si hospitalized
  if (!s.includes("Sortir de l'hôpital")) {
    s = s.replace(
      /(\{selectedPatient\.status !== 'treated' && \(\s*<Button type="button" onClick=\{\(\) => setShowDictation\(true\)\}[^]*?\/>\s*\)\})/,
      (m) => m + `

                  {selectedPatient.status === 'hospitalized' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                      onClick={() => {
                        if (window.confirm("Confirmer la sortie d'hospitalisation de " + selectedPatient.name + " ? Un résumé de séjour sera archivé au dossier.")) {
                          dischargePatient(selectedPatient.id);
                        }
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-1.5" /> Sortir de l'hôpital
                    </Button>
                  )}`
    );
  }
  ok(s.includes("Sortir de l'hôpital"), file + " : bouton sortie");

  // 3. Badge queue : "Hospitalisé depuis X j" au lieu de juste "Hospitalisé"
  s = s.replace(
    /<Badge variant="destructive">Hospitalis[eé]<\/Badge>/,
    `<Badge variant="destructive">Hospitalisé{p.hospitalizedAt ? \` \${Math.max(1, Math.round((Date.now() - new Date(p.hospitalizedAt).getTime()) / 86400000))}j\` : ''}</Badge>`
  );

  // 4. C2 : bouton "Annuler" sur les ordres pending dans la liste prescriptions
  //    Pattern commun : ligne d'ordre avec badge "Non payé" quand o.status === 'pending'
  if (!s.includes("cancelOrder(o.id)")) {
    s = s.replace(
      /\{o\.status === 'pending' \? <Badge variant="warning">Non payé<\/Badge> : o\.status === 'completed' \? <Badge variant="success">Exécuté ✓<\/Badge> : <Badge variant="success">Payé<\/Badge>\}/,
      `{o.status === 'pending' ? (
                                       <button
                                         type="button"
                                         className="text-[11px] font-semibold text-red-500 hover:text-red-700 hover:bg-red-50 border border-red-200 rounded-md px-2 py-0.5 transition-colors"
                                         onClick={() => {
                                           if (window.confirm("Annuler cet ordre ? Il disparaîtra des files des services concernés.")) {
                                             cancelOrder(o.id);
                                           }
                                         }}
                                       >
                                         Annuler
                                       </button>
                                     ) : o.status === 'completed' ? <Badge variant="success">Exécuté ✓</Badge> : <Badge variant="success">Payé</Badge>}`
    );
  }
  ok(s.includes("cancelOrder(o.id)"), file + " : bouton annuler ordre");

  fs.writeFileSync(file, s);
  console.log(file + " : C1 sortie + C2 annulation câblés ✓");
}

// ── C2 : bouton "Rembourser" dans CashierPage (Historique Récent) ──
let s = fs.readFileSync("src/pages/CashierPage.tsx", "utf8");
s = s.replace(
  /const \{ ([^}]*) \} = useApp\(\);/,
  (m, inner) => {
    if (inner.includes("refundPayment")) return m;
    return `const { ${inner}, refundPayment } = useApp();`;
  }
);
ok(s.includes("refundPayment"), "cashier : refundPayment exposé");

// Dans la liste Historique Récent : badge Remboursé + bouton Rembourser (hover)
if (!s.includes("refundPayment(pay.id)")) {
  s = s.replace(
    /<p className="font-bold text-emerald-700 text-sm">\{formatCurrency\(pay\.totalPaid\)\}<\/p>/,
    `<p className={\`font-bold text-sm \${pay.refunded ? 'text-stone-400 line-through' : 'text-emerald-700'}\`}>{formatCurrency(pay.totalPaid)}</p>
                             {pay.refunded && <Badge variant="destructive" className="text-[10px]">Remboursé</Badge>}`
  );
  // Bouton Rembourser à côté du bouton Reçu
  s = s.replace(
    /<Button variant="ghost" size="sm" className="h-6 text-xs mt-1 inline-flex md:hidden md:group-hover:inline-flex" onClick=\{\(\) => setShowReceipt\(pay\.id\)\}>Reçu<\/Button>/,
    `<span className="flex gap-1 mt-1">
                               <Button variant="ghost" size="sm" className="h-6 text-xs inline-flex md:hidden md:group-hover:inline-flex" onClick={() => setShowReceipt(pay.id)}>Reçu</Button>
                               {!pay.refunded && (
                                 <Button variant="ghost" size="sm" className="h-6 text-xs text-red-500 hover:text-red-700 inline-flex md:hidden md:group-hover:inline-flex"
                                   onClick={() => {
                                     if (window.confirm("Rembourser ce paiement (" + formatCurrency(pay.totalPaid) + ") ?\\nLes ordres payés non exécutés repasseront en attente.")) {
                                       refundPayment(pay.id);
                                       toast.success("Paiement remboursé — traçabilité archivée au dossier du patient.");
                                     }
                                   }}
                                 >Rembourser</Button>
                               )}
                             </span>`
  );
}
ok(s.includes("refundPayment(pay.id)"), "cashier : bouton rembourser");

// Toast import (déjà présent ?)
if (!s.includes("useToast")) {
  s = s.replace(
    "import { generateId } from '../context/AppContext';",
    "import { generateId } from '../context/AppContext';\nimport { useToast } from '../components/Toast';"
  );
  // Ajouter const toast = useToast() après useApp
  s = s.replace(
    /(const \{ [^}]*refundPayment \} = useApp\(\);)/,
    (m) => m + "\n  const toast = useToast();"
  );
}
ok(s.includes("useToast"), "cashier : toast");

fs.writeFileSync("src/pages/CashierPage.tsx", s);
console.log("src/pages/CashierPage.tsx : remboursement câblé ✓");

// ── Filtres : FinancePage et Dashboard excluent les remboursements ──
let fin = fs.readFileSync("src/pages/FinancePage.tsx", "utf8");
fin = fin.replace(
  /const \{ ([^}]*) \} = useApp\(\);/,
  (m, inner) => {
    if (inner.includes("refunded")) return m;
    return `const { ${inner}, refunded } = useApp();`;
  }
);
// Utiliser payments actifs (non remboursés) pour les recettes
fin = fin.replace(
  "const totalRecettes = payments.reduce((acc, pay) => acc + pay.totalPaid, 0);",
  "const activePayments = payments.filter(p => !p.refunded);\n  const refundedTotal = payments.filter(p => p.refunded).reduce((acc, pay) => acc + pay.totalPaid, 0);\n  const totalRecettes = activePayments.reduce((acc, pay) => acc + pay.totalPaid, 0);"
);
ok(fin.includes("activePayments"), "finance : recettes actives");
// Registre : n'afficher que les paiements actifs + badge remboursé si visible
fin = fin.replace(
  "{[...payments].reverse().map(pay => {",
  "{[...payments.filter(p => !p.refunded)].reverse().map(pay => {"
);
fs.writeFileSync("src/pages/FinancePage.tsx", fin);
console.log("src/pages/FinancePage.tsx : recettes filtrées ✓");

let dash = fs.readFileSync("src/pages/GeneralDashboard.tsx", "utf8");
dash = dash.replace(
  /const \{ ([^}]*) \} = useApp\(\);/,
  (m, inner) => {
    if (inner.includes("activePayments")) return m;
    return `const { ${inner} } = useApp();\n  // Fix C2 : les paiements remboursés sont exclus des recettes et du flux\n  const activePayments = React.useMemo(() => payments.filter(p => !p.refunded), [payments]);`;
  }
);
dash = dash.split("payments.filter(p => dayKey(p.date) === today).reduce").join("activePayments.filter(p => dayKey(p.date) === today).reduce");
dash = dash.split("payments.filter(p => dayKey(p.date) === yesterday).reduce").join("activePayments.filter(p => dayKey(p.date) === yesterday).reduce");
dash = dash.split("payments.reduce((acc, p) => acc + p.totalPaid, 0);").join("activePayments.reduce((acc, p) => acc + p.totalPaid, 0);");
dash = dash.split("payments.forEach(p => {").join("activePayments.forEach(p => {");
fs.writeFileSync("src/pages/GeneralDashboard.tsx", dash);
console.log("src/pages/GeneralDashboard.tsx : recettes actives ✓");

console.log("\nPhase C : câblage UI complet ✓");
