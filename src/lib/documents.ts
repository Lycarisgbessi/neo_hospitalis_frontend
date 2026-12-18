/**
 * DOCUMENTS OFFICIELS — génération de PDF professionnels (jsPDF) avec charte
 * d'établissement : en-tête (logo bouclier+croix vectoriel, nom, ville, tél,
 * « République de Guinée »), bloc patient, sections numérotées, signature et
 * cachet. Chaque générateur retourne un dataURL stockable au dossier patient
 * (record type 'pdf') et téléchargeable.
 *
 * Standard de présentation inspiré des documents médicaux officiels :
 * en-tête d'établissement, identification du patient, corps structuré,
 * mentions et signature. Format A4 portrait, marges 14 mm.
 */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

// ── Formes légères (typage structurel — les objets réels du contexte s'y mappent) ──

export interface ProfileLite { name: string; city?: string; phone?: string; }
export interface PdtLite { id: string; name: string; age?: number; gender?: 'M' | 'F'; }
export interface OrderLite { id: string; type: string; details: string; fee?: number; date: string; prescribedBy: string; }
export interface LabRowLite { param: string; result: string; unit?: string; reference?: string; flag?: string; }
export interface ConsultLite { id: string; date: string; chiefComplaint?: string; finalDiagnosis?: string; vitals?: { temperature?: string; bloodPressure?: string; heartRate?: string; weight?: string } | Record<string, string>; specialtyType?: string; doctorId?: string; }
export interface RecordLite { id: string; date: string; type: string; summary: string; details: Record<string, unknown> & { results?: LabRowLite[]; notes?: string }; }
export interface PaymentItemLite { name?: string; label?: string; amount: number; }
export interface PaymentLite { id: string; date: string; items: PaymentItemLite[]; totalPaid?: number; insuranceProvider?: string; insuranceCoveragePercentage?: number; method?: string; cashierId?: string; }

export interface GeneratedDoc {
  dataUrl: string;   // 'data:application/pdf;base64,…' — stockable et téléchargeable
  filename: string;
  sizeBytes: number;
}

const M = 14;                 // marge (mm)
const PAGE_W = 210;           // A4 portrait
const CONTENT_W = PAGE_W - 2 * M;
const ACCENT: [number, number, number] = [37, 99, 235];   // bleu #2563eb
const INK: [number, number, number] = [15, 23, 42];       // slate-900

/** Nettoie le dataurl jsPDF ('data:application/pdf;filename=…;base64,…'). */
function normalizeDataUrl(raw: string): string {
  return raw.replace(';filename=generated.pdf;', ';');
}

/** Numérotation standard des documents officiels. */
export function docNumberFor(docType: string, ref: string): string {
  const prefixes: Record<string, string> = {
    dossier: 'DOS', ordonnance: 'ORD', bon: 'BON', resultat: 'RES',
    recu: 'REC', transfert: 'TRF', carnet: 'CAR',
  };
  return `${prefixes[docType] ?? 'DOC'}-${(ref || 'X').split('-').pop()}`;
}

/** Nom de fichier normalisé. */
export function pdfFilename(docType: string, ref: string, patientName: string): string {
  const safeName = patientName.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
  return `${docType}-${ref.split('-').pop()}-${safeName}.pdf`;
}

// ── Charte partagée ──────────────────────────────────────────────────────────

/** Logo vectoriel : bouclier médical (carré arrondi + croix), reprenant la charte Hospitalis. */
function drawLogo(doc: jsPDF, x: number, y: number, size = 14): void {
  doc.setFillColor(...ACCENT);
  doc.roundedRect(x, y, size, size, 2.5, 2.5, 'F');
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(1.4);
  const c = x + size / 2;
  const half = size * 0.28;
  doc.line(c, y + size / 2 - half, c, y + size / 2 + half);   // barre verticale
  doc.line(c - half, y + size / 2, c + half, y + size / 2);   // barre horizontale
}

/** En-tête d'établissement + titre du document + numéro officiel. Retourne le Y de reprise. */
function drawHeader(doc: jsPDF, profile: ProfileLite, title: string, docNumber: string): number {
  drawLogo(doc, M, 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...INK);
  doc.text((profile.name || 'Établissement').toUpperCase(), M + 18, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 90, 110);
  doc.text(`République de Guinée — Système Hospitalis`, M + 18, 20);
  doc.text(`${profile.city || '—'} · Tél : ${profile.phone || '—'}`, M + 18, 24.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...ACCENT);
  doc.text(docNumber, PAGE_W - M, 15, { align: 'right' });
  // Titre du document encadré
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  const y = 32;
  doc.setDrawColor(...ACCENT);
  doc.setLineWidth(0.6);
  doc.line(M, y - 4.5, PAGE_W - M, y - 4.5);
  doc.text(title.toUpperCase(), PAGE_W / 2, y, { align: 'center' });
  doc.line(M, y + 2.5, PAGE_W - M, y + 2.5);
  return y + 9;
}

/** Bloc patient avec Y explicite (les générateurs chaînent les Y). */
function drawPatient(doc: jsPDF, patient: PdtLite, y: number, extra?: string): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text(`Patient : ${patient.name}`, M, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 90, 110);
  const ageSexe = [patient.age !== undefined ? `${patient.age} ans` : '', patient.gender === 'M' ? 'Masculin' : patient.gender === 'F' ? 'Féminin' : ''].filter(Boolean).join(' · ');
  doc.text(`Dossier : ${patient.id}${ageSexe ? ' · ' + ageSexe : ''}`, M, y + 5);
  if (extra) doc.text(extra, M, y + 10);
  doc.setDrawColor(210, 215, 225);
  doc.setLineWidth(0.3);
  doc.line(M, y + (extra ? 13 : 8.5), PAGE_W - M, y + (extra ? 13 : 8.5));
  return y + (extra ? 17 : 12);
}

/** Pied de page : mentions + bloc signature et cachet. */
function drawSignature(doc: jsPDF, y: number, signerLabel: string): void {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120, 128, 145);
  doc.text(`Document généré informativement par Hospitalis — ${new Date().toLocaleString('fr-FR')}`, M, y);
  // Bloc signature à droite
  const boxX = PAGE_W - M - 62;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.4);
  doc.rect(boxX, y - 4, 62, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...INK);
  doc.text('Signature et Cachet', boxX + 31, y + 1, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(120, 128, 145);
  doc.text(signerLabel, boxX + 31, y + 5.5, { align: 'center' });
  doc.line(boxX + 5, y + 14, boxX + 57, y + 14);
}

/** Petit modèle clé/valeur en deux colonnes. */
function drawFields(doc: jsPDF, fields: [string, string][], x: number, y: number, width: number, cols = 2): number {
  const colW = width / cols;
  const rowH = 6.5;
  let yy = y;
  fields.forEach(([label, value], i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const fx = x + col * colW;
    const fy = y + row * rowH;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(110, 118, 135);
    doc.text(`${label} :`, fx, fy);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...INK);
    doc.text(value || '—', fx + doc.getTextWidth(`${label} : `) + 1, fy);
    yy = fy;
  });
  return yy + rowH;
}

/** Wrap un texte long sur plusieurs lignes (retourne les lignes). */
function wrapLines(doc: jsPDF, text: string, widthMm: number, fontSize: number): string[] {
  doc.setFontSize(fontSize);
  return doc.splitTextToSize(text || '', widthMm) as string[];
}

/** Corps commun : création du document A4 + état initial. */
function newDoc(): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  doc.setFillColor(...INK);
  return doc;
}

/** Finalisation : dataURL + filename + taille. */
function finalize(doc: jsPDF, docType: string, ref: string, patientName: string): GeneratedDoc {
  const raw = normalizeDataUrl(doc.output('dataurlstring'));
  const filename = pdfFilename(docType, ref, patientName);
  const b64 = raw.split(',')[1] || '';
  return { dataUrl: raw, filename, sizeBytes: Math.round((b64.length * 3) / 4) };
}

/** Libellé lisible d'un service. */
function serviceLabel(service: string): string {
  const map: Record<string, string> = {
    general: 'Médecine Générale', gynecologie: 'Gynécologie-Obstétrique', pediatrie: 'Pédiatrie',
    cardiologie: 'Cardiologie', chirurgie: 'Chirurgie', pharmacie: 'Pharmacie',
    laboratoire: 'Laboratoire', imagerie: 'Imagerie Médicale', bloc: 'Bloc Opératoire',
  };
  return map[service] || service || '—';
}

// ── GÉNÉRATEURS ──────────────────────────────────────────────────────────────

/** DOSSIER MÉDICAL COMPLET — identité, épisodes, consultations, résultats, actes. */
export function buildDossierPdf(input: {
  patient: PdtLite & { phone?: string; city?: string; bloodGroup?: string; rhFactor?: string; address?: string };
  profile: ProfileLite;
  consultations: ConsultLite[];
  records: RecordLite[];
  doctorName?: string;
}): GeneratedDoc {
  const doc = newDoc();
  const ref = docNumberFor('dossier', 'DOS');
  let y = drawHeader(doc, input.profile, 'Dossier Médical', `N° ${ref} · Patient ${input.patient.id}`);
  y = drawPatient(doc, input.patient, y, [input.patient.phone, input.patient.city, input.patient.bloodGroup ? `Groupe sanguin : ${input.patient.bloodGroup}${input.patient.rhFactor ?? ''}` : ''].filter(Boolean).join(' · '));

  // ── I. Consultations ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...ACCENT);
  doc.text('I. CONSULTATIONS', M, y);
  y += 3;
  if (input.consultations.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text('Aucune consultation enregistrée.', M, y + 5);
    y += 9;
  } else {
    for (const cons of input.consultations) {
      doc.setDrawColor(225, 228, 235);
      doc.setLineWidth(0.3);
      doc.line(M, y + 1, PAGE_W - M, y + 1);
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...INK);
      doc.text(`${new Date(cons.date).toLocaleDateString('fr-FR')} — ${cons.specialtyType || 'Consultation'}`, M, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(80, 90, 110);
      const motif = wrapLines(doc, `Motif : ${cons.chiefComplaint || '—'}`, CONTENT_W - 4, 9);
      motif.forEach(l => { y += 4.8; doc.text(l, M, y); });
      const diag = wrapLines(doc, `Diagnostic : ${cons.finalDiagnosis || '—'}`, CONTENT_W - 4, 9);
      diag.forEach(l => { y += 4.8; doc.setFont('helvetica', 'bold'); doc.text(l, M, y); doc.setFont('helvetica', 'normal'); });
      const v = (cons.vitals || {}) as Record<string, string>;
      const vitalsLine = ['temperature', 'bloodPressure', 'heartRate', 'weight'].map(k => v[k]).filter(Boolean).join(' · ');
      if (vitalsLine) { y += 4.8; doc.text(`Constantes : ${vitalsLine}`, M, y); }
      if (y > 250) { doc.addPage(); y = 20; }
    }
  }

  // ── II. Résultats & actes ──
  if (y > 235) { doc.addPage(); y = 20; }
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...ACCENT);
  doc.text('II. RÉSULTATS & ACTES', M, y);
  y += 3;
  if (input.records.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...INK);
    doc.text('Aucun résultat ni acte consigné.', M, y + 5);
    y += 9;
  } else {
    for (const rec of input.records) {
      if (y > 240) { doc.addPage(); y = 20; }
      doc.setDrawColor(225, 228, 235);
      doc.setLineWidth(0.3);
      doc.line(M, y + 1, PAGE_W - M, y + 1);
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...INK);
      doc.text(`${new Date(rec.date).toLocaleDateString('fr-FR')} — ${rec.summary}`.slice(0, 95), M, y);
      y += 5;
      if (rec.type === 'lab_result' && Array.isArray(rec.details.results) && rec.details.results.length > 0) {
        autoTable(doc, {
          startY: y,
          margin: { left: M, right: M },
          styles: { fontSize: 8, cellPadding: 1.5 },
          headStyles: { fillColor: ACCENT, textColor: 255 },
          head: [['Paramètre', 'Résultat', 'Unité', 'Référence']],
          body: rec.details.results.map(r => [r.param, r.result || '—', r.unit || '', r.reference || '']),
        });
        y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
      } else {
        const lines = wrapLines(doc, Object.entries(rec.details).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${k} : ${v === '' || v == null ? '—' : String(v)}`).join('  ·  ').slice(0, 400), CONTENT_W - 4, 8.5);
        lines.forEach(l => { y += 4.5; doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(80, 90, 110); doc.text(l, M, y); });
        y += 3;
      }
    }
  }

  drawSignature(doc, Math.min(y + 8, 272), input.doctorName || 'Praticien');
  return finalize(doc, 'dossier', ref, input.patient.name);
}

/** ORDONNANCE MÉDICALE — Rx formelle. */
export function buildOrdonnancePdf(input: { order: OrderLite; patient: PdtLite; profile: ProfileLite; prescriber: string }): GeneratedDoc {
  const doc = newDoc();
  const ref = docNumberFor('ordonnance', input.order.id);
  let y = drawHeader(doc, input.profile, 'Ordonnance Médicale', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y, `Prescripteur : Dr ${input.order.prescribedBy} · ${new Date(input.order.date).toLocaleDateString('fr-FR')}`);

  // Rx + lignes médicaments
  doc.setFont('times', 'italic');
  doc.setFontSize(26);
  doc.setTextColor(...ACCENT);
  doc.text('Rx', M, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  const lines = input.order.details.split('\n').filter(l => l.trim());
  let yy = y + 6;
  for (const line of lines) {
    const wrapped = wrapLines(doc, '— ' + line, CONTENT_W - 14, 10);
    wrapped.forEach(l => { yy += 5.6; doc.text(l, M + 13, yy); });
  }
  if (input.order.fee) {
    yy += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`Valorisation catalogue : ${input.order.fee.toLocaleString('fr-GN')} FG`, M + 13, yy);
  }
  drawSignature(doc, Math.min(yy + 14, 272), `Dr ${input.order.prescribedBy}`);
  return finalize(doc, 'ordonnance', ref, input.patient.name);
}

/** BON D'EXAMEN — biologie / imagerie / soins. */
export function buildBonExamenPdf(input: { order: OrderLite; patient: PdtLite; profile: ProfileLite; prescriber: string }): GeneratedDoc {
  const doc = newDoc();
  const titles: Record<string, string> = { lab: 'Bon de Biologie', imagerie: 'Bon d\'Imagerie Médicale', nursing: 'Bon de Soins Infirmiers' };
  const ref = docNumberFor('bon', input.order.id);
  let y = drawHeader(doc, input.profile, titles[input.order.type] || 'Bon d\'Examen', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y, `Prescripteur : Dr ${input.order.prescribedBy} · ${new Date(input.order.date).toLocaleDateString('fr-FR')}`);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  const lines = input.order.details.split('\n').filter(l => l.trim());
  let yy = y + 4;
  for (const line of lines) {
    const wrapped = wrapLines(doc, line, CONTENT_W - 6, 10);
    wrapped.forEach(l => { yy += 5.8; doc.text(l, M + 2, yy); });
  }
  if (input.order.fee) {
    yy += 7;
    doc.setFont('helvetica', 'bold');
    doc.text(`Tarif : ${input.order.fee.toLocaleString('fr-GN')} FG`, M + 2, yy);
  }
  drawSignature(doc, Math.min(yy + 14, 272), `Dr ${input.order.prescribedBy}`);
  return finalize(doc, 'bon', ref, input.patient.name);
}

/** RÉSULTAT D'EXAMEN — tableau ISO 15189 (labo) ou compte-rendu (imagerie). */
export function buildResultatPdf(input: { record: RecordLite; patient: PdtLite; profile: ProfileLite; realisePar?: string }): GeneratedDoc {
  const doc = newDoc();
  const isLab = input.record.type === 'lab_result';
  const ref = docNumberFor('resultat', input.record.id);
  let y = drawHeader(doc, input.profile, isLab ? 'Résultats d\'Analyses de Biologie' : 'Compte-Rendu d\'Imagerie', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y, `Réalisé le ${new Date(input.record.date).toLocaleString('fr-FR')}${input.realisePar ? ' · Par : ' + input.realisePar : ''}`);

  if (isLab && Array.isArray(input.record.details.results)) {
    autoTable(doc, {
      startY: y + 2,
      margin: { left: M, right: M },
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: ACCENT, textColor: 255 },
      head: [['Paramètre', 'Résultat', 'Unité', 'Référence']],
      body: input.record.details.results.map(r => [r.param, r.result || '—', r.unit || '', r.reference || '']),
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  }
  if (input.record.details.notes) {
    const lines = wrapLines(doc, `Conclusion : ${input.record.details.notes}`, CONTENT_W - 4, 9.5);
    lines.forEach(l => { y += 5.5; doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(l, M, y); });
  }
  drawSignature(doc, Math.min(y + 12, 272), input.realisePar || 'Biologiste / Radiologue');
  return finalize(doc, 'resultat', ref, input.patient.name);
}

/** REÇU DE PAIEMENT — items, assurance, total. */
export function buildRecuPdf(input: { payment: PaymentLite; patient: PdtLite; profile: ProfileLite }): GeneratedDoc {
  const doc = newDoc();
  const ref = docNumberFor('recu', input.payment.id);
  let y = drawHeader(doc, input.profile, 'Reçu de Paiement', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y, `Date : ${new Date(input.payment.date).toLocaleString('fr-FR')}`);

  autoTable(doc, {
    startY: y + 2,
    margin: { left: M, right: M },
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: ACCENT, textColor: 255 },
    head: [['Prestation', 'Montant (GNF)']],
    body: input.payment.items.map(it => [it.name || it.label || 'Acte', (it.amount || 0).toLocaleString('fr-GN')]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  if (input.payment.insuranceProvider) {
    doc.text(`Assurance : ${input.payment.insuranceProvider} — couverture ${input.payment.insuranceCoveragePercentage ?? 0}%`, M, y);
    y += 6;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`TOTAL PAYÉ : ${(input.payment.totalPaid ?? input.payment.items.reduce((a, i) => a + (i.amount || 0), 0)).toLocaleString('fr-GN')} GNF`, M, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 128, 145);
  doc.text(`Mode de paiement : ${input.payment.method || 'Espèces'} · Caissier : ${input.payment.cashierId || '—'}`, M, y);
  drawSignature(doc, Math.min(y + 12, 272), 'Caissier(ère)');
  return finalize(doc, 'recu', ref, input.patient.name);
}

/** CARTE DE RENDEZ-VOUS — imprimable et stockée au dossier. */
export function buildRdvPdf(input: { patient: PdtLite; profile: ProfileLite; date: string; time: string; service: string; reason?: string; doctorName?: string }): GeneratedDoc {
  const doc = newDoc();
  const ref = docNumberFor('divers', 'RDV');
  let y = drawHeader(doc, input.profile, 'Carte de Rendez-vous', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y);
  y = drawFields(doc, [
    ['Date du rendez-vous', new Date(input.date + 'T' + (input.time || '08:00')).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
    ['Heure', input.time || '08:00'],
    ['Service', serviceLabel(input.service)],
    ['Prescrit par', input.doctorName ? 'Dr ' + input.doctorName : '—'],
  ], M, y + 2, CONTENT_W, 2);
  y += 10;
  if (input.reason) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text('Motif :', M, y);
    const lines = wrapLines(doc, input.reason, CONTENT_W - 4, 10);
    doc.setFont('helvetica', 'normal');
    lines.forEach(l => { y += 6; doc.text(l, M, y); });
  }
  y += 10;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(110, 118, 135);
  doc.text("Veuillez vous présenter à la réception de l’établissement muni de cette carte.", M, y);
  drawSignature(doc, Math.min(y + 14, 272), 'Réception');
  return finalize(doc, 'divers', ref, input.patient.name);
}

/** REÇU DE DISPENSATION PHARMACIE — items délivrés au patient. */
export function buildDispensationPdf(input: { orderId: string; items: { name: string; qty: number; unit?: string }[]; patient: PdtLite; profile: ProfileLite; pharmacist: string; observations?: string }): GeneratedDoc {
  const doc = newDoc();
  const ref = docNumberFor('recu', input.orderId);
  let y = drawHeader(doc, input.profile, 'Reçu de Dispensation — Pharmacie', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y, `Délivré le ${new Date().toLocaleString('fr-FR')}`);

  autoTable(doc, {
    startY: y + 2,
    margin: { left: M, right: M },
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: ACCENT, textColor: 255 },
    head: [['Médicament', 'Quantité délivrée']],
    body: input.items.map(it => [it.name, `${it.qty} ${it.unit || ''}`]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text(`Total : ${input.items.reduce((a, i) => a + i.qty, 0)} unité(s) délivrée(s)`, M, y);
  if (input.observations) {
    const lines = wrapLines(doc, `Observations : ${input.observations}`, CONTENT_W - 4, 8.5);
    lines.forEach(l => { y += 5.5; doc.text(l, M, y); });
  }
  doc.setFont('helvetica', 'bold');
  doc.text(`Médicament remis au patient — Délivré par : ${input.pharmacist}`, M, y + 6);
  drawSignature(doc, Math.min(y + 18, 272), input.pharmacist);
  return finalize(doc, 'recu', ref, input.patient.name);
}

/** BON DE TRANSFERT — orientation vers un autre service. */
export function buildBonTransfertPdf(input: { patient: PdtLite; fromService: string; toService: string; diagnosis?: string; profile: ProfileLite; prescriber: string }): GeneratedDoc {
  const doc = newDoc();
  const ref = docNumberFor('transfert', 'TRF');
  let y = drawHeader(doc, input.profile, 'Bon de Transfert Inter-Services', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y);
  y = drawFields(doc, [
    ['Service d\'origine', serviceLabel(input.fromService)],
    ['Service d\'accueil', serviceLabel(input.toService)],
    ['Date du transfert', new Date().toLocaleString('fr-FR')],
    ['Prescrit par', `Dr ${input.prescriber}`],
  ], M, y + 2, CONTENT_W, 2);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...INK);
  doc.text('Motif / Diagnostic :', M, y);
  const lines = wrapLines(doc, input.diagnosis || '—', CONTENT_W - 4, 10);
  doc.setFont('helvetica', 'normal');
  lines.forEach(l => { y += 6; doc.text(l, M, y); });
  y += 8;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(110, 118, 135);
  doc.text('Le patient est orienté vers le service d\'accueil ; une nouvelle consultation y sera facturée.', M, y);
  drawSignature(doc, Math.min(y + 14, 272), `Dr ${input.prescriber}`);
  return finalize(doc, 'transfert', ref, input.patient.name);
}

/** CARNET DE SUIVI DE GROSSESSE — document remis à la patiente (multi-pages). */
export interface CarnetContactLite { date: string; specialtyData?: Record<string, unknown>; }
export interface CarnetScheduleRow { contact: number; sa: number; plannedDate: string | null; doneAt?: string; status: string; }

export function buildCarnetCpnPdf(input: {
  patient: PdtLite & { phone?: string; bloodGroup?: string; rhFactor?: string };
  profile: ProfileLite;
  episode: { ddr?: string; dpa?: string; openedAt: string; status: string; issue?: string; closedAt?: string };
  schedule: CarnetScheduleRow[];
  contacts: CarnetContactLite[];
  gravida?: number;
  para?: number;
  vatDoses?: { dose: string; date: string }[];
  birth?: { date: string; outcome: string; babies?: { sexe: string; poids: string; apgar?: string; nom?: string }[] };
  doctorName?: string;
}): GeneratedDoc {
  const doc = newDoc();
  const ref = docNumberFor('carnet', 'CPN');
  let y = drawHeader(doc, input.profile, 'Carnet de Suivi de Grossesse', `N° ${ref}`);
  y = drawPatient(doc, input.patient, y, [input.patient.phone, input.patient.bloodGroup ? `Groupe : ${input.patient.bloodGroup}${input.patient.rhFactor ?? ''}` : ''].filter(Boolean).join(' · '));

  // ── I. Situation obstétricale ──
  y = drawFields(doc, [
    ['DDR', input.episode.ddr ? new Date(input.episode.ddr).toLocaleDateString('fr-FR') : '—'],
    ['DPA', input.episode.dpa ? new Date(input.episode.dpa).toLocaleDateString('fr-FR') : '—'],
    ['Gestité (G)', input.gravida != null ? String(input.gravida + 1) : '—'],
    ['Parité (P)', input.para != null ? String(input.para) : '—'],
    ['Ouverture du suivi', new Date(input.episode.openedAt).toLocaleDateString('fr-FR')],
    ['Statut', input.episode.status === 'active' ? 'Grossesse en cours' : `Clôturée — ${input.episode.issue ?? '—'}`],
  ], M, y + 2, CONTENT_W, 2);

  // VAT (anatoxine)
  if (input.vatDoses && input.vatDoses.length > 0) {
    y += 2;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...INK);
    doc.text('VAT (anatoxine tétanique) :', M, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.text(input.vatDoses.map(v => `${v.dose} — ${new Date(v.date).toLocaleDateString('fr-FR')}`).join('  ·  '), M, y);
    y += 6;
  }

  // ── II. Calendrier des 8 contacts OMS ──
  if (y > 210) { doc.addPage(); y = 20; }
  y += 4;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...ACCENT);
  doc.text('Calendrier des 8 contacts OMS 2016', M, y);
  y += 3;
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: ACCENT, textColor: 255 },
    head: [['Contact', 'SA', 'Date prévue', 'Réalisée', 'Statut']],
    body: input.schedule.map(r => [
      `CPN ${r.contact}`, `${r.sa} SA`,
      r.plannedDate ? new Date(r.plannedDate).toLocaleDateString('fr-FR') : '—',
      r.doneAt ? new Date(r.doneAt).toLocaleDateString('fr-FR') : '—',
      r.status === 'done' ? 'Honorée' : r.status === 'late' ? 'En retard' : 'À venir',
    ]),
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  // ── III. Une page par CPN réalisée ──
  const cpnLabels: Record<string, string> = {
    typeCpn: 'Type de contact', sa: 'Âge gestationnel (SA)', hu: 'Hauteur utérine',
    presentation: 'Présentation', bcf: 'BFC (battements fœtaux)', maf: 'MAF (mouvements actifs fœtaux)',
    oedemes: 'Œdèmes', proteinesUrine: 'Protéines urinaires', anemie: 'Anémie',
    vaccins: 'VAT', supplementation: 'Supplémentation', conseils: 'Conseils', echo: 'Échographie',
  };
  for (const cons of input.contacts) {
    doc.addPage();
    let cy = drawHeader(doc, input.profile, 'Contact Prénatal (CPN)', `N° ${ref} · CPN`);
    const d = (cons.specialtyData ?? {}) as Record<string, string>;
    cy = drawFields(doc, [['Date', new Date(cons.date).toLocaleDateString('fr-FR')], ...(d.typeCpn ? [['Contact', d.typeCpn] as [string, string]] : [])], M, cy, CONTENT_W, 2);
    const rows: [string, string][] = Object.entries(cpnLabels)
      .filter(([k]) => k !== 'typeCpn' && d[k])
      .map(([k, label]) => [label, d[k]]);
    cy = drawFields(doc, rows, M, cy + 2, CONTENT_W, 2);
    if (d.conseils) {
      cy += 2;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...INK);
      doc.text('Conseils :', M, cy);
      cy += 4.5;
      doc.setFont('helvetica', 'normal');
      for (const l of wrapLines(doc, d.conseils, CONTENT_W - 4, 9)) { doc.text(l, M, cy); cy += 4.5; }
    }
    if (d.echo) {
      cy += 2;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...INK);
      doc.text('Échographie :', M, cy);
      cy += 4.5;
      doc.setFont('helvetica', 'normal');
      for (const l of wrapLines(doc, d.echo, CONTENT_W - 4, 9)) { doc.text(l, M, cy); cy += 4.5; }
    }
    drawSignature(doc, Math.min(cy + 10, 272), 'Sage-femme / Médecin');
  }

  // ── IV. Naissance (si épisode clos avec accouchement) ──
  if (input.birth) {
    doc.addPage();
    let by = drawHeader(doc, input.profile, 'Résumé de Naissance', `N° ${ref} · NAI`);
    by = drawFields(doc, [
      ['Date de naissance', new Date(input.birth.date).toLocaleDateString('fr-FR')],
      ['Issue', input.birth.outcome],
      ['Nombre de bébés', String(input.birth.babies?.length ?? 1)],
    ], M, by, CONTENT_W, 2);
    if (input.birth.babies && input.birth.babies.length > 0) {
      autoTable(doc, {
        startY: by,
        margin: { left: M, right: M },
        styles: { fontSize: 8.5, cellPadding: 1.5 },
        headStyles: { fillColor: ACCENT, textColor: 255 },
        head: [['Enfant', 'Sexe', 'Poids (g)', 'Apgar 1/5']],
        body: input.birth.babies.map((b, i) => [b.nom ?? `Bébé ${i + 1}`, b.sexe === 'M' ? 'Masculin' : 'Féminin', b.poids, b.apgar ?? '—']),
      });
    }
    drawSignature(doc, 272, 'Maternité');
  }

  // Signature générale sur la dernière page du carnet
  if (input.contacts.length === 0 || !input.birth) {
    drawSignature(doc, Math.min(y + 8, 272), input.doctorName || 'Sage-femme suivante');
  }
  return finalize(doc, 'carnet', ref, input.patient.name);
}
