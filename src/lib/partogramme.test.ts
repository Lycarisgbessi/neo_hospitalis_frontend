import { describe, it, expect } from 'vitest';
import {
  dilatationPoints,
  checkWhoLines,
  overdueMeasurements,
  phaseDurations,
  PROTOCOL_STEPS,
  MGSO4_GATE_LABEL,
  laborDurationMin,
  lastMeasurement,
  formatDuration,
} from './partogramme';
import type { Labor, LaborMeasurement } from '../context/AppContext';

const mes = (kind: LaborMeasurement['kind'], value: string, offsetMin: number): LaborMeasurement => ({
  id: `M${offsetMin}-${kind}`,
  time: new Date(Date.UTC(2027, 0, 10, 8, offsetMin)).toISOString(),
  kind,
  value,
});

const mkLabor = (measurements: LaborMeasurement[], openedOffsetMin = 0): Labor => ({
  id: 'LAB-TEST',
  patientId: 'P1',
  patientName: 'Test',
  openedAt: new Date(Date.UTC(2027, 0, 10, 8, openedOffsetMin)).toISOString(),
  status: 'active',
  measurements,
});

describe('dilatationPoints', () => {
  it('filtre et trie les mesures de dilatation', () => {
    const pts = dilatationPoints(mkLabor([
      mes('dilatation', '6', 120),
      mes('bcf', '140', 90),
      mes('dilatation', '4', 60),
      mes('dilatation', 'abc', 30),
      mes('dilatation', '12', 15),
    ]));
    expect(pts.map(p => p.dilatation)).toEqual([4, 6]);
  });
});

describe('checkWhoLines (lignes OMS)', () => {
  it('progression conforme → pas d\'alerte', () => {
    const lines = checkWhoLines([
      { time: '2027-01-10T08:00:00Z', dilatation: 4 },
      { time: '2027-01-10T10:00:00Z', dilatation: 6 },
    ]);
    expect(lines.alert).toBeNull();
    expect(lines.action).toBeNull();
  });
  it('progression < 1 cm/h → ligne d\'alerte', () => {
    const lines = checkWhoLines([
      { time: '2027-01-10T08:00:00Z', dilatation: 4 },
      { time: '2027-01-10T11:00:00Z', dilatation: 5 },
    ]);
    expect(lines.alert).toContain('alerte');
    expect(lines.action).toBeNull();
  });
  it('retard > 2 h → ligne d\'ACTION franchie', () => {
    const lines = checkWhoLines([
      { time: '2027-01-10T08:00:00Z', dilatation: 4 },
      { time: '2027-01-10T14:00:00Z', dilatation: 5 },
    ]);
    expect(lines.action).toContain('ACTION');
  });
  it('aucun point ≥ 4 cm → rien', () => {
    expect(checkWhoLines([{ time: '2027-01-10T08:00:00Z', dilatation: 2 }])).toEqual({ alert: null, action: null });
  });
  it('dilatation complète (10) → plus d\'alerte', () => {
    const lines = checkWhoLines([
      { time: '2027-01-10T08:00:00Z', dilatation: 4 },
      { time: '2027-01-10T14:00:00Z', dilatation: 10 },
    ]);
    expect(lines.alert).toBeNull();
    expect(lines.action).toBeNull();
  });
});

describe('overdueMeasurements (timers de surveillance)', () => {
  const now = Date.UTC(2027, 0, 10, 10, 0);
  it('BCF > 30 min → en retard', () => {
    const overdue = overdueMeasurements(mkLabor([
      mes('bcf', '140', 60),
      mes('ta', '120/80', 20),
      mes('temp', '37.0', 100),
    ], 0), now);
    expect(overdue.some(o => o.kind === 'bcf')).toBe(true);
    expect(overdue.find(o => o.kind === 'bcf')?.overdueMin).toBeGreaterThanOrEqual(30);
  });
  it('BCF récent → pas en retard', () => {
    const overdue = overdueMeasurements(mkLabor([mes('bcf', '140', 575)], 0), now);
    expect(overdue.find(o => o.kind === 'bcf')).toBeUndefined();
  });
  it('aucune mesure BCF depuis l\'ouverture → retard calculé depuis openedAt', () => {
    const overdue = overdueMeasurements(mkLabor([mes('ta', '120/80', 10)], 0), now);
    expect(overdue.some(o => o.kind === 'bcf')).toBe(true);
  });
});

describe('phaseDurations', () => {
  it('latente et active calculées', () => {
    const d = phaseDurations([
      { time: '2027-01-10T08:00:00Z', dilatation: 2 },
      { time: '2027-01-10T10:00:00Z', dilatation: 4 },
      { time: '2027-01-10T14:00:00Z', dilatation: 10 },
    ]);
    expect(d.latent).toBe(120);
    expect(d.active).toBe(240);
  });
  it('sans dilatation 4 cm → null', () => {
    expect(phaseDurations([{ time: '2027-01-10T08:00:00Z', dilatation: 2 }])).toEqual({ latent: null, active: null });
  });
});

describe('PROTOCOL_STEPS', () => {
  it('les 5 protocoles ont des steps', () => {
    expect(PROTOCOL_STEPS.eclampsie.length).toBeGreaterThanOrEqual(6);
    expect(PROTOCOL_STEPS.hpp.length).toBeGreaterThanOrEqual(6);
    expect(PROTOCOL_STEPS.dystocie.length).toBeGreaterThanOrEqual(5);
    expect(PROTOCOL_STEPS.cordon.length).toBeGreaterThanOrEqual(4);
    expect(PROTOCOL_STEPS.sepsis.length).toBeGreaterThanOrEqual(5);
  });
  it('éclampsie : garde-fou réflexes avant maintenance MgSO4', () => {
    const steps = PROTOCOL_STEPS.eclampsie;
    const gateIdx = steps.findIndex(s => s === MGSO4_GATE_LABEL);
    const maintenanceIdx = steps.findIndex(s => s.includes('10 g IM'));
    expect(gateIdx).toBeGreaterThan(-1);
    expect(maintenanceIdx).toBe(gateIdx + 1);
  });
  it('HPP : escalier utérotoniques dans l\'ordre', () => {
    const hpp = PROTOCOL_STEPS.hpp;
    expect(hpp.findIndex(s => s.includes('Ocytocine 10 UI IVL'))).toBeLessThan(hpp.findIndex(s => s.includes('Misoprostol')));
    expect(hpp.findIndex(s => s.includes('Misoprostol'))).toBeLessThan(hpp.findIndex(s => s.toLowerCase().includes('ballon')));
  });
});

describe('helpers session', () => {
  it('laborDurationMin calcule depuis openedAt', () => {
    const labor = mkLabor([], 0);
    const now = Date.UTC(2027, 0, 10, 9, 30);
    expect(laborDurationMin(labor, now)).toBe(90);
  });
  it('lastMeasurement renvoie la plus récente', () => {
    const last = lastMeasurement(mkLabor([mes('bcf', '140', 30), mes('bcf', '150', 90)]), 'bcf');
    expect(last?.value).toBe('150');
  });
  it('formatDuration', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(83)).toBe('1 h 23');
  });
});
