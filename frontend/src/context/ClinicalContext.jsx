import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { API_BASE } from '../config';

const STORAGE_KEY = 'causalsepsis_config_v3';

export const DEFAULT_CONFIG = {
  apiBase: API_BASE,
  criticalThreshold: 0.7,
  warningThreshold: 0.45,
  conformalConfidence: 0.9,
  liveStream: true,
  refreshIntervalMs: 4000,
  showAlertBanner: true,
};

// Deterministic pseudo-random helper for consistent patient profiles
export const seededRandom = (seed) => {
  const numericSeed = typeof seed === 'number' ? seed : parseInt(String(seed).replace(/\D/g, ''), 10) || 42109;
  const x = Math.sin(numericSeed * 1.37 + 0.5) * 10000;
  return x - Math.floor(x);
};

// Canonical ICU Cohort aligned with data/physionet/*.psv
const BASE_COHORT_SPECS = [
  { id: '998120', unit: 'CCU', bed: 'CCU-01', age: 68, gender: 'M', weight: 82, suspicion: 'Septic Shock (Pulmonary)', baseRisk: 0.91, trend: 'up' },
  { id: '042045', unit: 'SICU', bed: 'SICU-04', age: 62, gender: 'F', weight: 69, suspicion: 'Post-Op Abdominal Sepsis', baseRisk: 0.86, trend: 'up' },
  { id: '556102', unit: 'SICU', bed: 'SICU-07', age: 74, gender: 'M', weight: 88, suspicion: 'Biliary Tract Infection', baseRisk: 0.79, trend: 'up' },
  { id: '089122', unit: 'MICU', bed: 'MICU-02', age: 57, gender: 'F', weight: 64, suspicion: 'Community-Acquired Pneumonia', baseRisk: 0.68, trend: 'stable' },
  { id: '778210', unit: 'SICU', bed: 'SICU-09', age: 71, gender: 'M', weight: 79, suspicion: 'Urosepsis / AKI Stage 2', baseRisk: 0.61, trend: 'up' },
  { id: '210993', unit: 'MICU', bed: 'MICU-05', age: 53, gender: 'M', weight: 76, suspicion: 'Bacteremia Watch', baseRisk: 0.52, trend: 'stable' },
  { id: '112398', unit: 'SICU', bed: 'SICU-03', age: 49, gender: 'F', weight: 61, suspicion: 'Post-Trauma Recovery', baseRisk: 0.39, trend: 'down' },
  { id: '442109', unit: 'CCU', bed: 'CCU-06', age: 64, gender: 'M', weight: 85, suspicion: 'Cardiogenic / Low SIRS', baseRisk: 0.27, trend: 'down' },
  { id: '334511', unit: 'MICU', bed: 'MICU-08', age: 41, gender: 'F', weight: 58, suspicion: 'Routine ICU Step-Down', baseRisk: 0.14, trend: 'stable' },
  { id: '102934', unit: 'MICU', bed: 'MICU-11', age: 36, gender: 'M', weight: 72, suspicion: 'Post-Monitoring Stable', baseRisk: 0.08, trend: 'stable' },
];

export function buildPatientProfile(spec, riskOverride = null, unitOverride = null) {
  const seed = parseInt(String(spec.id).replace(/\D/g, ''), 10) || 12345;
  const risk = riskOverride !== null ? Math.max(0.03, Math.min(0.98, riskOverride)) : spec.baseRisk;
  const highRiskFactor = Math.max(0, risk - 0.35);

  const hr = Math.round(72 + highRiskFactor * 68 + seededRandom(seed + 1) * 10);
  const sbp = Math.round(124 - highRiskFactor * 44 + (seededRandom(seed + 2) - 0.5) * 10);
  const dbp = Math.round(sbp * 0.62);
  const map = Math.round((sbp + 2 * dbp) / 3);
  const o2sat = Math.round(Math.min(100, Math.max(86, 98.5 - highRiskFactor * 11 + (seededRandom(seed + 3) - 0.5) * 2)));
  const temp = Number((36.9 + highRiskFactor * 2.4 + (seededRandom(seed + 4) - 0.4) * 0.6).toFixed(1));
  const resp = Math.round(15 + highRiskFactor * 16 + seededRandom(seed + 5) * 3);
  const lactate = Number((0.9 + highRiskFactor * 5.2 + seededRandom(seed + 6) * 0.6).toFixed(1));
  const wbc = Number((7.2 + highRiskFactor * 14.5 + seededRandom(seed + 7) * 2).toFixed(1));
  const creatinine = Number((0.85 + highRiskFactor * 2.1 + seededRandom(seed + 8) * 0.3).toFixed(2));
  const shockIndex = Number((hr / Math.max(60, sbp)).toFixed(2));

  let qsofa = 0;
  if (resp >= 22) qsofa += 1;
  if (sbp <= 100) qsofa += 1;
  if (risk > 0.72) qsofa += 1;

  const sparkline = Array.from({ length: 8 }, (_, idx) => {
    const progress = idx / 7;
    const drift = spec.trend === 'up' ? (progress - 0.7) * 0.16 : spec.trend === 'down' ? (0.7 - progress) * 0.14 : (seededRandom(seed + idx * 11) - 0.5) * 0.06;
    return Number(Math.max(0.03, Math.min(0.98, risk + drift)).toFixed(3));
  });
  sparkline[sparkline.length - 1] = Number(risk.toFixed(3));

  return {
    id: spec.id,
    unit: unitOverride || spec.unit,
    bed: spec.bed,
    age: spec.age,
    gender: spec.gender,
    weight: spec.weight,
    losHours: 8 + (seed % 38),
    suspicion: spec.suspicion,
    risk: Number(risk.toFixed(3)),
    trend: spec.trend,
    vitals: { hr, sbp, dbp, map, o2sat, temp, resp, lactate, wbc, creatinine, shockIndex },
    qsofa,
    sparkline,
  };
}

const ClinicalContext = createContext(null);

export const ClinicalProvider = ({ children }) => {
  const [config, setConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_CONFIG;
  });

  const [patients, setPatients] = useState(() =>
    BASE_COHORT_SPECS.map((spec) => buildPatientProfile(spec))
  );
  const [backendStatus, setBackendStatus] = useState('checking'); // 'live' | 'mock' | 'checking'
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [acknowledgedIds, setAcknowledgedIds] = useState([]);
  const [telemetryEvents, setTelemetryEvents] = useState([
    { id: 'ev-1', time: 'Just now', patientId: '998120', severity: 'critical', message: 'Lactate climbed to 3.9 mmol/L • Shock Index 1.19' },
    { id: 'ev-2', time: '2m ago', patientId: '042045', severity: 'critical', message: 'Causal edge Hypotension → Lactate weight +0.24' },
    { id: 'ev-3', time: '5m ago', patientId: '112398', severity: 'info', message: 'MAP stabilized > 74 mmHg post fluid bolus' },
    { id: 'ev-4', time: '8m ago', patientId: '556102', severity: 'warning', message: 'Elevated respiratory rate (23/min) • qSOFA 2' },
  ]);

  const configRef = useRef(config);
  configRef.current = config;

  const updateConfig = useCallback((partial) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_CONFIG));
    } catch {
      // Ignore
    }
  }, []);

  const fetchCohort = useCallback(async () => {
    setBackendStatus((prev) => (prev === 'live' ? 'live' : 'checking'));
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${configRef.current.apiBase}/patients`, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('Backend HTTP error');
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map((item, idx) => {
          const existingSpec = BASE_COHORT_SPECS.find((s) => s.id === item.id) || {
            id: item.id,
            unit: item.unit || ['MICU', 'SICU', 'CCU'][idx % 3],
            bed: `${item.unit || 'ICU'}-${String(idx + 1).padStart(2, '0')}`,
            age: 48 + ((parseInt(item.id, 10) || idx * 7) % 36),
            gender: idx % 2 === 0 ? 'M' : 'F',
            weight: 64 + ((parseInt(item.id, 10) || idx * 5) % 28),
            suspicion: item.risk_score > 0.7 ? 'Active Sepsis Surveillance' : 'ICU Telemetry Watch',
            baseRisk: Number(item.risk_score ?? 0.3),
            trend: item.risk_score > 0.72 ? 'up' : item.risk_score < 0.3 ? 'down' : 'stable',
          };
          return buildPatientProfile(existingSpec, Number(item.risk_score), item.unit);
        });
        setPatients(mapped);
        setBackendStatus('live');
        setLastUpdated(new Date());
        return;
      }
      throw new Error('Empty patient list');
    } catch {
      setBackendStatus('mock');
      setLastUpdated(new Date());
    }
  }, []);

  useEffect(() => {
    fetchCohort();
  }, [fetchCohort, config.apiBase]);

  // Live Telemetry Simulation Tick
  useEffect(() => {
    if (!config.liveStream) return undefined;

    const interval = setInterval(() => {
      setPatients((prev) =>
        prev.map((p) => {
          const deltaRisk = (Math.random() - 0.49) * 0.025;
          const nextRisk = Number(Math.max(0.03, Math.min(0.98, p.risk + deltaRisk)).toFixed(3));
          const hrDelta = Math.round((Math.random() - 0.5) * 4);
          const mapDelta = Math.round((Math.random() - 0.5) * 3);
          const o2Delta = Math.round((Math.random() - 0.5) * 1.4);
          const nextHr = Math.max(48, Math.min(155, p.vitals.hr + hrDelta));
          const nextMap = Math.max(48, Math.min(115, p.vitals.map + mapDelta));
          const nextO2 = Math.max(85, Math.min(100, p.vitals.o2sat + o2Delta));
          const nextShock = Number((nextHr / Math.max(60, p.vitals.sbp)).toFixed(2));
          const nextTrend = nextRisk - p.risk > 0.008 ? 'up' : nextRisk - p.risk < -0.008 ? 'down' : p.trend;

          return {
            ...p,
            risk: nextRisk,
            trend: nextTrend,
            sparkline: [...p.sparkline.slice(1), nextRisk],
            vitals: {
              ...p.vitals,
              hr: nextHr,
              map: nextMap,
              o2sat: nextO2,
              shockIndex: nextShock,
            },
          };
        })
      );
      setLastUpdated(new Date());
    }, config.refreshIntervalMs);

    return () => clearInterval(interval);
  }, [config.liveStream, config.refreshIntervalMs]);

  const acknowledgeAlert = useCallback((patientId) => {
    setAcknowledgedIds((prev) => (prev.includes(patientId) ? prev : [...prev, patientId]));
    setTelemetryEvents((prev) => [
      {
        id: `ev-${Date.now()}`,
        time: 'Just now',
        patientId,
        severity: 'info',
        message: `Critical alert acknowledged by ICU clinician`,
      },
      ...prev.slice(0, 11),
    ]);
  }, []);

  const acknowledgeAll = useCallback(() => {
    const critIds = patients
      .filter((p) => p.risk >= config.criticalThreshold)
      .map((p) => p.id);
    setAcknowledgedIds((prev) => Array.from(new Set([...prev, ...critIds])));
  }, [patients, config.criticalThreshold]);

  // Simulate Counterfactual Intervention (calls POST /simulate, falls back to causal model approximation)
  const simulateIntervention = useCallback(async (patientId, currentRisk, intervention) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${configRef.current.apiBase}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patient_id: patientId, intervention }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error('Simulation request failed');
      const data = await res.json();
      if (typeof data.counterfactual_risk === 'number') {
        return { ...data, source: 'backend' };
      }
      throw new Error('Unexpected simulation payload');
    } catch {
      // Physiologically grounded causal counterfactual approximation
      const mapDelta = Number(intervention.MAP || 0);
      const lactateDelta = Number(intervention.Lactate || 0);
      const o2Delta = Number(intervention.O2Sat || 0);
      const hrDelta = Number(intervention.HR || 0);

      // Causal sensitivity weights aligned with Septic Shock DAG
      const mapEffect = -mapDelta * 0.0085; // Raising MAP lowers risk
      const lactateEffect = lactateDelta * 0.115; // Lowering Lactate lowers risk
      const o2Effect = -o2Delta * 0.012; // Raising O2Sat lowers risk
      const hrEffect = hrDelta * 0.0035; // Lowering tachycardia lowers risk

      const totalDelta = mapEffect + lactateEffect + o2Effect + hrEffect;
      const cfRisk = Math.max(0.03, Math.min(0.98, currentRisk + totalDelta));
      const reductionAbs = currentRisk - cfRisk;
      const reductionPct = currentRisk > 0 ? (reductionAbs / currentRisk) * 100 : 0;

      return {
        original_risk: currentRisk,
        counterfactual_risk: cfRisk,
        risk_reduction_absolute: reductionAbs,
        risk_reduction_percent: reductionPct,
        source: 'causal_surrogate',
      };
    }
  }, []);

  const criticalPatients = patients
    .filter((p) => p.risk >= config.criticalThreshold)
    .sort((a, b) => b.risk - a.risk);

  const unacknowledgedCritical = criticalPatients.filter(
    (p) => !acknowledgedIds.includes(p.id)
  );

  return (
    <ClinicalContext.Provider
      value={{
        config,
        updateConfig,
        resetConfig,
        patients,
        criticalPatients,
        unacknowledgedCritical,
        acknowledgedIds,
        acknowledgeAlert,
        acknowledgeAll,
        backendStatus,
        lastUpdated,
        fetchCohort,
        telemetryEvents,
        simulateIntervention,
      }}
    >
      {children}
    </ClinicalContext.Provider>
  );
};

export const useClinical = () => {
  const ctx = useContext(ClinicalContext);
  if (!ctx) throw new Error('useClinical must be used within ClinicalProvider');
  return ctx;
};
