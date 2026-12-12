// Phase C v2 : câblage UI par manipulation de lignes (robuste)
const fs = require("fs");
const ok = (c, m) => { if (!c) { console.error("ÉCHEC " + m); process.exit(1); } };

// ── C1 : bouton "Sortir de l'hôpital" dans l'en-tête patient (3 pages) ──
const pages = ["src/pages/DoctorPage.tsx", "src/pages/GynecoPage.tsx", "src/pages/PediatriePage.tsx"];
for (const file of pages) {
  let s = fs.readFileSync(file, "utf8");

  // 1. Exposer dischargePatient + cancelOrder depuis useApp
  if (!s.includes("dischargePatient")) {
    s = s.replace(/const \{ ([^}]*) \} = useApp\(\);/, (m, inner) => `const { ${inner}, dischargePatient, cancelOrder } = useApp();`);
  }
  ok(s.includes("dischargePatient"), file + " : dischargePatient exposé");

  // 2. Bouton "Sortir de l'hôpital" : inséré après le bloc bouton Dicter (basé lignes)
  if (!s.includes("Sortir de l'hôpital")) {
    const lines = s.split("\n");
    // Trouver la ligne du bouton Dicter du header (celle avec size="sm")
    const dictIdx = lines.findIndex(l => l.includes('setShowDictation(true)') && l.includes('size="sm"'));
    ok(dictIdx !== -1, file + " : bouton Dicter header trouvé");
    // Scanner vers l'avant jusqu'à la ligne }) qui ferme le bloc conditionnel
    let closeIdx = -1;
    for (let i = dictIdx; i < dictIdx + 6; i++) {
      if (lines[i].trim() === ")}") { closeIdx = i; break; }
    }
    ok(closeIdx !== -1, file + " : fermeture )} trouvée");
    const indent = lines[dictIdx].match(/^(\s*)/)[1];
    const dischargeBlock = [
      `${indent}{selectedPatient.status === 'hospitalized' && (`,
      `${indent}  <Button`,
      `${indent}    type="button"`,
      `${indent}    variant="outline"`,
      `${indent}    size="sm"`,
      `${indent}    className="rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50"`,
      `${indent}    onClick={() => {`,
      `${indent}      if (window.confirm("Confirmer la sortie d'hospitalisation de " + selectedPatient.name + " ? Un résumé de séjour sera archivé au dossier.")) {`,
      `${indent}        dischargePatient(selectedPatient.id);`,
      `${indent}      }`,
      `${indent}    }}`,
      `${indent}  >`,
      `${indent}    <CheckCircle2 className="w-4 h-4 mr-1.5" /> Sortir de l'hôpital`,
      `${indent}  </Button>`,
      `${indent})}`,
    ];
    lines.splice(closeIdx + 1, 0, ...dischargeBlock);
    s = lines.join("\n");
  }
  ok(s.includes("Sortir de l'hôpital"), file + " : bouton sortie");

  // 3. Badge queue : "Hospitalisé depuis X j"
  s = s.replace(
    /<Badge variant="destructive">Hospitalis[eé]<\/Badge>/,
    '<Badge variant="destructive">Hospitalisé{p.hospitalizedAt ? ` ${Math.max(1, Math.round((Date.now() - new Date(p.hospitalizedAt).getTime()) / 86400000))}j` : \'\x27}</Badge>'
  );
  ok(s.includes("p.hospitalizedAt"), file + " : badge durée");

  // 4. C2 : bouton "Annuler" sur les ordres pending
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
  console.log(file + " : C1 + C2 câblés ✓");
}

// ── C2 : bouton "Rembourser" dans CashierPage ──
let s = fs.readFileSync("src/pages/CashierPage.tsx", "utf8");
if (!s.includes("refundPayment")) {
  s = s.replace(/const \{ ([^}]*) \} = useApp\(\);/, (m, inner) => `const { ${inner}, refundPayment } = useApp();`);
  s = s.replace(
    /import \{ generateId \} from '..\/context\/AppContext';/,
    "import { generateId } from '../context/AppContext';\nimport { useToast } from '../components/Toast';"
  );
  s = s.replace(/(const \{ [^}]*refundPayment \} = useApp\(\);)/, (m) => m + "\n  const toast = useToast();");
}
ok(s.includes("refundPayment"), "cashier : refundPayment");

if (!s.includes("Rembourser")) {
  // Montant : barré + badge Remboursé si remboursé
  s = s.replace(
    /<p className="font-bold text-emerald-700 text-sm">\{formatCurrency\(pay\.totalPaid\)\}<\/p>/,
    `<p className={\`font-bold text-sm \${pay.refunded ? 'text-stone-400 line-through' : 'text-emerald-700'}\`}>{formatCurrency(pay.totalPaid)}</p>
                             {pay.refunded && <Badge variant="destructive" className="text-[10px]">Remboursé</Badge>}`
  );
  // Bouton Rembourser à côté de Reçu
  s = s.replace(
    /<Button variant="ghost" size="sm" className="h-6 text-xs mt-1 inline-flex md:hidden md:group-hover:inline-flex" onClick=\{\(\) => setShowReceipt\(pay\.id\)\}>Reçu<\/Button>/,
    `<span className="flex gap-1 mt-1">
                               <Button variant="ghost" size="sm" className="h-6 text-xs inline-flex md:hidden md:group-hover:inline-flex" onClick={() => setShowReceipt(pay.id)}>Reçu</Button>
                               {!pay.refunded && (
                                 <Button variant="ghost" size="sm" className="h-6 text-xs text-red-500 hover:text-red-700 inline-flex md:hidden md:group-hover:inline-flex"
                                   onClick={() => {
                                     if (window.confirm("Rembourser ce paiement (" + formatCurrency(pay.totalPaid) + ") ? Les ordres payés non exécutés repasseront en attente.")) {
                                       refundPayment(pay.id);
                                       toast.success("Paiement remboursé — traçabilité archivée au dossier du patient.");
                                     }
                                   }}
                                 >Rembourser</Button>
                               )}
                             </span>`
  );
}
ok(s.includes("Rembourser"), "cashier : bouton rembourser");
ok(s.includes("useToast"), "cashier : toast");
fs.writeFileSync("src/pages/CashierPage.tsx", s);
console.log("src/pages/CashierPage.tsx : remboursement câblé ✓");

// ── FinancePage : recettes actives (hors remboursés) ──
let fin = fs.readFileSync("src/pages/FinancePage.tsx", "utf8");
if (!fin.includes("activePayments")) {
  fin = fin.replace(
    "const totalRecettes = payments.reduce((acc, pay) => acc + pay.totalPaid, 0);",
    "const activePayments = payments.filter(p => !p.refunded);\n  const totalRecettes = activePayments.reduce((acc, pay) => acc + pay.totalPaid, 0);"
  );
  fin = fin.replace(
    "{[...payments].reverse().map(pay => {",
    "{[...payments.filter(p => !p.refunded)].reverse().map(pay => {"
  );
}
ok(fin.includes("activePayments"), "finance : recettes actives");
fs.writeFileSync("src/pages/FinancePage.tsx", fin);
console.log("src/pages/FinancePage.tsx : recettes filtrées ✓");

// ── GeneralDashboard : recettes actives ──
let dash = fs.readFileSync("src/pages/GeneralDashboard.tsx", "utf8");
if (!dash.includes("activePayments")) {
  dash = dash.replace(
    /const \{ ([^}]*) \} = useApp\(\);/,
    (m, inner) => `const { ${inner} } = useApp();\n  // Fix C2 : paiements remboursés exclus des recettes et du flux\n  const activePayments = React.useMemo(() => payments.filter(p => !p.refunded), [payments]);`
  );
  dash = dash.split("payments.filter(p => dayKey(p.date) === today).reduce").join("activePayments.filter(p => dayKey(p.date) === today).reduce");
  dash = dash.split("payments.filter(p => dayKey(p.date) === yesterday).reduce").join("activePayments.filter(p => dayKey(p.date) === yesterday).reduce");
  dash = dash.split("payments.reduce((acc, p) => acc + p.totalPaid, 0);").join("activePayments.reduce((acc, p) => acc + p.totalPaid, 0);");
  dash = dash.split("payments.forEach(p => {").join("activePayments.forEach(p => {");
}
ok(dash.includes("activePayments"), "dashboard : recettes actives");
fs.writeFileSync("src/pages/GeneralDashboard.tsx", dash);
console.log("src/pages/GeneralDashboard.tsx : recettes actives ✓");

console.log("\nPhase C : câblage UI complet ✓");
