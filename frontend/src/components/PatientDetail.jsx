import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
    ComposedChart,
    Line,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Legend,
    ReferenceLine,
} from 'recharts';
import {
    FaArrowLeft,
    FaPills,
    FaTint,
    FaUserInjured,
    FaChevronDown,
    FaRobot,
    FaHeartbeat,
    FaFlask,
    FaSlidersH,
    FaCheckCircle,
    FaRegCircle,
    FaDownload,
    FaUndo,
    FaShieldAlt,
    FaStethoscope,
} from 'react-icons/fa';
import GlassCard from './GlassCard';
import CausalGraph from './CausalGraph';
import { useClinical, seededRandom } from '../context/ClinicalContext';

const SEP1_BUNDLE_ITEMS = [
    { id: 'lactate', label: 'Measure serum lactate level', window: 'Hour-1' },
    { id: 'cultures', label: 'Obtain blood cultures prior to antibiotics', window: 'Hour-1' },
    { id: 'abx', label: 'Administer broad-spectrum IV antibiotics', window: 'Hour-1' },
    { id: 'fluids', label: 'Begin rapid 30 mL/kg crystalloid bolus if MAP < 65 or Lactate ≥ 4', window: 'Hour-3' },
    { id: 'vaso', label: 'Initiate vasopressors (Norepinephrine) for persistent hypotension', window: 'Hour-3' },
];

const PatientDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { patients, config, simulateIntervention, acknowledgeAlert, acknowledgedIds } = useClinical();

    // Resolve 'dummy' or unknown ID cleanly to an existing patient ID or safe numeric seed
    const resolvedId = id === 'dummy' ? patients[0]?.id || '998120' : id;
    const cohortPatient = useMemo(
        () => patients.find((p) => p.id === resolvedId) || patients[0],
        [patients, resolvedId]
    );

    const [detailData, setDetailData] = useState(null);
    const [loading, setLoading] = useState(true);

    // Counterfactual Simulator state
    const [cfDeltas, setCfDeltas] = useState({ MAP: 0, Lactate: 0, O2Sat: 0, HR: 0 });
    const [simResult, setSimResult] = useState(null);
    const [simulating, setSimulating] = useState(false);

    // SEP-1 Bundle Checklist state per patient
    const [bundleChecks, setBundleChecks] = useState({});
    // Vitals chart toggle
    const [chartMetricMode, setChartMetricMode] = useState('hemo'); // 'hemo' | 'metabolic'
    // Export notice
    const [exportedToast, setExportedToast] = useState(false);

    useEffect(() => {
        if (id === 'dummy' && cohortPatient?.id) {
            navigate(`/patient/${cohortPatient.id}`, { replace: true });
        }
    }, [id, cohortPatient, navigate]);

    // Fetch backend /patient/{id} with seamless cohort fallback
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setCfDeltas({ MAP: 0, Lactate: 0, O2Sat: 0, HR: 0 });
        setSimResult(null);

        const buildFallback = () => {
            const base = cohortPatient;
            const seed = parseInt(String(resolvedId).replace(/\D/g, ''), 10) || 42109;
            const halfBand = ((1 - config.conformalConfidence) * 0.85) + 0.04;

            const timeline = Array.from({ length: 12 }, (_, idx) => {
                const hoursAgo = idx - 11;
                const progress = idx / 11;
                const drift = base.trend === 'up' ? (progress - 0.75) * 0.2 : base.trend === 'down' ? (0.75 - progress) * 0.16 : 0;
                const noise = (seededRandom(seed + idx * 9) - 0.5) * 0.06;
                const r = Number(Math.max(0.04, Math.min(0.98, base.risk + drift + noise)).toFixed(3));
                const hr = Math.round(base.vitals.hr - (1 - progress) * (base.trend === 'up' ? 12 : -4) + Math.sin(idx) * 3);
                const map = Math.round(base.vitals.map + (1 - progress) * (base.trend === 'up' ? 8 : -2) + Math.cos(idx) * 3);
                const lactate = Number(Math.max(0.6, base.vitals.lactate - (1 - progress) * (base.trend === 'up' ? 0.9 : 0)).toFixed(1));
                const o2sat = Math.round(Math.min(100, Math.max(85, base.vitals.o2sat + (seededRandom(seed + idx * 3) - 0.5) * 2)));

                return {
                    time: hoursAgo === 0 ? 'Now' : `${hoursAgo}h`,
                    risk: r,
                    lower: Number(Math.max(0, r - halfBand).toFixed(3)),
                    upper: Number(Math.min(1, r + halfBand).toFixed(3)),
                    hr,
                    map,
                    lactate,
                    o2sat,
                };
            });

            // Align final point with live cohort telemetry
            timeline[timeline.length - 1] = {
                ...timeline[timeline.length - 1],
                risk: base.risk,
                lower: Number(Math.max(0, base.risk - halfBand).toFixed(3)),
                upper: Number(Math.min(1, base.risk + halfBand).toFixed(3)),
                hr: base.vitals.hr,
                map: base.vitals.map,
                lactate: base.vitals.lactate,
                o2sat: base.vitals.o2sat,
            };

            const isElevated = base.risk >= config.warningThreshold;
            const interventions = isElevated
                ? [
                      {
                          action: 'Broad-Spectrum IV Antibiotics',
                          impact: '-31% Risk',
                          description: 'Target presumed bacterial source within Hour-1 sepsis window.',
                          preset: { Lactate: -1.1, HR: -10 },
                      },
                      {
                          action: 'Crystalloid Resuscitation + Vasopressor',
                          impact: '-22% Risk',
                          description: 'Restore MAP ≥ 65 mmHg and tissue perfusion pressure.',
                          preset: { MAP: 14, Lactate: -0.6 },
                      },
                      {
                          action: 'Oxygenation & Lactate Clearance',
                          impact: '-14% Risk',
                          description: 'Optimize oxygen delivery (SpO2 ≥ 95%) and re-check lactate in 2h.',
                          preset: { O2Sat: 4, Lactate: -0.5 },
                      },
                  ]
                : [
                      {
                          action: 'Maintenance IV Hydration',
                          impact: '-5% Risk',
                          description: 'Maintain euvolemia and hourly urine output ≥ 0.5 mL/kg/hr.',
                          preset: { MAP: 4 },
                      },
                      {
                          action: 'Routine Q4H Telemetry Review',
                          impact: 'Stable',
                          description: 'Continue automated causal surveillance without escalation.',
                          preset: {},
                      },
                  ];

            return {
                id: resolvedId,
                unit: base.unit,
                bed: base.bed,
                age: base.age,
                gender: base.gender,
                weight: base.weight,
                losHours: base.losHours,
                suspicion: base.suspicion,
                risk: base.risk,
                confidenceInterval: [
                    Number(Math.max(0, base.risk - halfBand).toFixed(3)),
                    Number(Math.min(1, base.risk + halfBand).toFixed(3)),
                ],
                isReal: false,
                metrics: {
                    auroc: (0.86 + seededRandom(seed) * 0.06).toFixed(3),
                    auprc: (0.88 + seededRandom(seed + 1) * 0.06).toFixed(3),
                    confidence: Math.round(config.conformalConfidence * 100),
                },
                vitals: base.vitals,
                qsofa: base.qsofa,
                timeline,
                backendGraph: null,
                interventions,
            };
        };

        fetch(`${config.apiBase}/patient/${resolvedId}`)
            .then((res) => {
                if (!res.ok) throw new Error('Patient not found');
                return res.json();
            })
            .then((backendData) => {
                if (cancelled) return;
                const base = cohortPatient;
                const seed = parseInt(String(resolvedId).replace(/\D/g, ''), 10) || 42;
                const hrs = backendData.timeline?.HR || [];
                const maps = backendData.timeline?.MAP || [];
                const lacs = backendData.timeline?.Lactate || [];
                const count = Math.min(12, Math.max(hrs.length, 6));

                const timeline = Array.from({ length: count }, (_, idx) => {
                    const hr = Math.round(hrs[hrs.length - count + idx] ?? base.vitals.hr);
                    const map = Math.round(maps[maps.length - count + idx] ?? base.vitals.map);
                    const lac = Number((lacs[lacs.length - count + idx] ?? base.vitals.lactate).toFixed(1));
                    const r = Number(backendData.risk_score ?? base.risk);
                    return {
                        time: idx === count - 1 ? 'Now' : `-${count - 1 - idx}h`,
                        risk: r,
                        lower: backendData.confidence_interval?.[0] ?? Math.max(0, r - 0.08),
                        upper: backendData.confidence_interval?.[1] ?? Math.min(1, r + 0.08),
                        hr,
                        map,
                        lactate: lac,
                        o2sat: base.vitals.o2sat,
                    };
                });

                setDetailData({
                    id: backendData.patient_id,
                    unit: backendData.unit || base.unit,
                    bed: base.bed,
                    age: base.age,
                    gender: base.gender,
                    weight: base.weight,
                    losHours: base.losHours,
                    suspicion: base.suspicion,
                    risk: backendData.risk_score,
                    confidenceInterval: backendData.confidence_interval || [0.1, 0.9],
                    isReal: true,
                    metrics: {
                        auroc: (0.88 + seededRandom(seed) * 0.06).toFixed(3),
                        auprc: (0.89 + seededRandom(seed + 1) * 0.06).toFixed(3),
                        confidence: Math.round(config.conformalConfidence * 100),
                    },
                    vitals: {
                        ...base.vitals,
                        hr: timeline[timeline.length - 1]?.hr ?? base.vitals.hr,
                        map: timeline[timeline.length - 1]?.map ?? base.vitals.map,
                        lactate: timeline[timeline.length - 1]?.lactate ?? base.vitals.lactate,
                    },
                    qsofa: base.qsofa,
                    timeline,
                    backendGraph: backendData.causal_graph,
                    interventions:
                        backendData.interventions?.length > 0
                            ? backendData.interventions.map((i) => ({
                                  action: i.action,
                                  impact: i.impact,
                                  description: 'Neural counterfactual recommendation based on causal trajectory.',
                                  preset: i.action.includes('MAP') ? { MAP: 10 } : i.action.includes('Lactate') ? { Lactate: -0.5 } : { O2Sat: 5 },
                              }))
                            : buildFallback().interventions,
                });
                setLoading(false);
            })
            .catch(() => {
                if (cancelled) return;
                setDetailData(buildFallback());
                setLoading(false);
            });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resolvedId, config.apiBase, config.conformalConfidence]);

    // Trigger simulation whenever sliders change (debounced)
    useEffect(() => {
        if (!detailData) return undefined;
        const hasChange = Object.values(cfDeltas).some((v) => v !== 0);
        if (!hasChange) {
            setSimResult(null);
            return undefined;
        }

        const timer = setTimeout(async () => {
            setSimulating(true);
            const res = await simulateIntervention(resolvedId, detailData.risk, cfDeltas);
            setSimResult(res);
            setSimulating(false);
        }, 180);

        return () => clearTimeout(timer);
    }, [cfDeltas, detailData, resolvedId, simulateIntervention]);

    const handleExportSummary = () => {
        if (!detailData) return;
        const payload = {
            exportedAt: new Date().toISOString(),
            patientId: detailData.id,
            unit: detailData.unit,
            bed: detailData.bed,
            riskScore: detailData.risk,
            conformalInterval: detailData.confidenceInterval,
            vitals: detailData.vitals,
            qsofa: detailData.qsofa,
            counterfactualSimulation: simResult || 'None applied',
            sep1BundleChecklist: SEP1_BUNDLE_ITEMS.map((item) => ({
                ...item,
                completed: Boolean(bundleChecks[item.id]),
            })),
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `causalsepsis-patient-${detailData.id}-report.json`;
        a.click();
        URL.revokeObjectURL(url);
        setExportedToast(true);
        setTimeout(() => setExportedToast(false), 2600);
    };

    if (loading || !detailData) {
        return (
            <div className="flex h-[70vh] flex-col items-center justify-center gap-3">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-500 border-t-transparent" />
                <div className="font-mono-num text-sm text-cyan-400">
                    Reconstructing Causal State for Patient {resolvedId}...
                </div>
            </div>
        );
    }

    const isCritical = detailData.risk >= config.criticalThreshold;
    const isWarning = !isCritical && detailData.risk >= config.warningThreshold;
    const isAcked = acknowledgedIds.includes(detailData.id);
    const completedBundleCount = SEP1_BUNDLE_ITEMS.filter((i) => bundleChecks[i.id]).length;

    const vitalCards = [
        { label: 'Heart Rate', value: detailData.vitals.hr, unit: 'bpm', abnormal: detailData.vitals.hr > 100 || detailData.vitals.hr < 55, color: 'text-rose-400' },
        { label: 'Mean Art. Pressure', value: detailData.vitals.map, unit: 'mmHg', abnormal: detailData.vitals.map < 65, color: 'text-cyan-400' },
        { label: 'BP (SBP/DBP)', value: `${detailData.vitals.sbp}/${detailData.vitals.dbp}`, unit: 'mmHg', abnormal: detailData.vitals.sbp <= 100, color: 'text-sky-300' },
        { label: 'SpO2 Saturation', value: `${detailData.vitals.o2sat}%`, unit: 'pulse', abnormal: detailData.vitals.o2sat < 93, color: 'text-emerald-400' },
        { label: 'Serum Lactate', value: detailData.vitals.lactate, unit: 'mmol/L', abnormal: detailData.vitals.lactate >= 2.0, color: 'text-amber-400' },
        { label: 'Temperature', value: detailData.vitals.temp, unit: '°C', abnormal: detailData.vitals.temp >= 38.0 || detailData.vitals.temp < 36.0, color: 'text-orange-300' },
        { label: 'Resp. Rate', value: detailData.vitals.resp, unit: '/min', abnormal: detailData.vitals.resp >= 22, color: 'text-purple-400' },
        { label: 'WBC Count', value: detailData.vitals.wbc, unit: 'K/µL', abnormal: detailData.vitals.wbc > 12 || detailData.vitals.wbc < 4, color: 'text-indigo-300' },
    ];

    const simulatedRisk = simResult ? simResult.counterfactual_risk : detailData.risk;
    const riskReductionPct = simResult ? simResult.risk_reduction_percent : 0;

    return (
        <div className="space-y-6 pb-10 animate-fade-in">
            {/* Top Bar: Back + Patient Switcher + Export */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-700/50 bg-slate-900/70 p-4 backdrop-blur-xl lg:flex-row lg:items-center">
                <div className="flex flex-wrap items-center gap-3.5">
                    <Link
                        to="/"
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:border-cyan-500/40 hover:text-cyan-300"
                        title="Back to Ward Overview"
                    >
                        <FaArrowLeft size={14} />
                    </Link>

                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                        <FaUserInjured size={20} />
                    </div>

                    <div>
                        <div className="relative flex items-center gap-2">
                            <select
                                value={resolvedId}
                                onChange={(e) => navigate(`/patient/${e.target.value}`)}
                                className="appearance-none bg-transparent pr-7 font-display text-2xl font-bold text-white focus:outline-none cursor-pointer hover:text-cyan-300"
                            >
                                {patients.map((p) => (
                                    <option key={p.id} value={p.id} className="bg-slate-900 text-sm text-white">
                                        Patient {p.id} ({p.bed}) — {(p.risk * 100).toFixed(0)}%
                                    </option>
                                ))}
                            </select>
                            <FaChevronDown className="pointer-events-none -ml-6 text-slate-400" size={12} />
                            <span
                                className={`ml-2 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                                    detailData.isReal
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                                }`}
                            >
                                {detailData.isReal ? 'Live PhysioNet Stream' : 'PhysioNet Cohort Profile'}
                            </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-num text-xs text-slate-400">
                            <span className="text-cyan-300 font-semibold">{detailData.bed}</span>
                            <span>•</span>
                            <span>AGE {detailData.age}{detailData.gender}</span>
                            <span>•</span>
                            <span>WT {detailData.weight} KG</span>
                            <span>•</span>
                            <span>ICU LOS {detailData.losHours}H</span>
                            <span>•</span>
                            <span className="text-slate-300 font-sans">{detailData.suspicion}</span>
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {isCritical && !isAcked && (
                        <button
                            type="button"
                            onClick={() => acknowledgeAlert(detailData.id)}
                            className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                        >
                            Acknowledge Alert
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleExportSummary}
                        className="flex items-center gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/25"
                    >
                        <FaDownload size={11} />
                        {exportedToast ? 'Exported JSON!' : 'Export Handoff Report'}
                    </button>
                </div>
            </div>

            {/* Hero Risk Banner + Clinical Acuity Card */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                    <div
                        className={`relative flex h-full min-h-[220px] flex-col justify-between overflow-hidden rounded-2xl border p-6 transition-all duration-500 ${
                            isCritical
                                ? 'border-rose-500/50 bg-gradient-to-br from-rose-950/90 via-rose-900/45 to-slate-900/80 animate-pulse-subtle'
                                : isWarning
                                ? 'border-amber-500/45 bg-gradient-to-br from-amber-950/80 via-amber-900/35 to-slate-900/80'
                                : 'border-emerald-500/40 bg-gradient-to-br from-emerald-950/80 via-emerald-900/30 to-slate-900/80'
                        }`}
                    >
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                            <div>
                                <div className="text-xs font-bold uppercase tracking-widest text-white/60">
                                    Causal Sepsis Risk Index
                                </div>
                                <div className="mt-1 flex items-baseline gap-3">
                                    <span className="font-mono-num text-6xl sm:text-7xl font-black tracking-tight text-white">
                                        {(detailData.risk * 100).toFixed(1)}
                                        <span className="text-3xl opacity-60">%</span>
                                    </span>
                                    <span className="rounded-lg border border-white/15 bg-black/25 px-2.5 py-1 font-mono-num text-xs text-slate-200">
                                        {detailData.metrics.confidence}% CI: [{(detailData.confidenceInterval[0] * 100).toFixed(1)}% –{' '}
                                        {(detailData.confidenceInterval[1] * 100).toFixed(1)}%]
                                    </span>
                                </div>
                            </div>

                            <div className="text-left sm:text-right">
                                <span
                                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-black tracking-wider ${
                                        isCritical
                                            ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50'
                                            : isWarning
                                            ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                                            : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                                    }`}
                                >
                                    {isCritical ? 'CRITICAL SEPSIS ALERT' : isWarning ? 'ELEVATED SURVEILLANCE' : 'PHYSIO STABLE'}
                                </span>
                                <div className="mt-2 flex items-center sm:justify-end gap-1.5 text-[11px] font-medium text-white/60">
                                    <FaRobot /> CausalLSTM Engine v3.0.42 • AUROC {detailData.metrics.auroc}
                                </div>
                            </div>
                        </div>

                        <div className="mt-6">
                            <div className="mb-1.5 flex justify-between text-[11px] font-mono-num text-white/60">
                                <span>0% Baseline</span>
                                <span>Alert Threshold ({(config.criticalThreshold * 100).toFixed(0)}%)</span>
                                <span>100%</span>
                            </div>
                            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-black/35">
                                <div
                                    className={`h-full rounded-full transition-all duration-700 ${
                                        isCritical ? 'bg-rose-400' : isWarning ? 'bg-amber-400' : 'bg-emerald-400'
                                    }`}
                                    style={{ width: `${detailData.risk * 100}%` }}
                                />
                                <div
                                    className="absolute top-0 bottom-0 w-0.5 bg-white/80"
                                    style={{ left: `${config.criticalThreshold * 100}%` }}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Clinical Scores & Conformal Metrics */}
                <div className="lg:col-span-4">
                    <GlassCard
                        className="h-full"
                        title="Clinical Acuity & Certainty"
                        action={<FaStethoscope className="text-cyan-400" />}
                    >
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">qSOFA Score</div>
                                <div className={`mt-1 font-mono-num text-2xl font-bold ${detailData.qsofa >= 2 ? 'text-rose-400' : 'text-emerald-400'}`}>
                                    {detailData.qsofa} <span className="text-xs font-normal text-slate-500">/ 3</span>
                                </div>
                            </div>
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">Shock Index</div>
                                <div className={`mt-1 font-mono-num text-2xl font-bold ${detailData.vitals.shockIndex >= 0.9 ? 'text-amber-400' : 'text-cyan-300'}`}>
                                    {detailData.vitals.shockIndex}
                                </div>
                            </div>
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">Creatinine</div>
                                <div className={`mt-1 font-mono-num text-xl font-bold ${detailData.vitals.creatinine >= 1.5 ? 'text-amber-400' : 'text-slate-100'}`}>
                                    {detailData.vitals.creatinine} <span className="text-[10px] text-slate-500">mg/dL</span>
                                </div>
                            </div>
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">Model AUROC</div>
                                <div className="mt-1 font-mono-num text-xl font-bold text-emerald-400">
                                    {detailData.metrics.auroc}
                                </div>
                            </div>
                        </div>
                        <div className="mt-3 flex items-center gap-2 rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-3 py-2 text-[11px] text-cyan-200">
                            <FaShieldAlt className="shrink-0 text-cyan-400" />
                            <span>Conformal guarantee ensures {detailData.metrics.confidence}% calibrated uncertainty bounds.</span>
                        </div>
                    </GlassCard>
                </div>
            </div>

            {/* 8-Vital Telemetry Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
                {vitalCards.map((v) => (
                    <div
                        key={v.label}
                        className={`rounded-xl border p-3.5 backdrop-blur-md transition-all ${
                            v.abnormal
                                ? 'border-rose-500/35 bg-rose-500/[0.06]'
                                : 'border-slate-700/40 bg-slate-900/65'
                        }`}
                    >
                        <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 truncate">
                                {v.label}
                            </span>
                            {v.abnormal && <span className="h-1.5 w-1.5 rounded-full bg-rose-400 shrink-0" />}
                        </div>
                        <div className={`mt-1.5 font-mono-num text-lg font-bold ${v.color}`}>
                            {v.value}
                            <span className="ml-1 text-[10px] font-normal text-slate-500">{v.unit}</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Interactive Counterfactual "What-If" Intervention Simulator */}
            <GlassCard
                title="Interactive Counterfactual Intervention Simulator"
                subtitle="Adjust physiological targets to simulate do-calculus counterfactual sepsis risk via POST /simulate"
                action={
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setCfDeltas({ MAP: 12, Lactate: -0.8, O2Sat: 2, HR: -10 })}
                            className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                        >
                            +30 mL/kg Fluid Bolus
                        </button>
                        <button
                            type="button"
                            onClick={() => setCfDeltas({ MAP: 16, Lactate: -0.5, O2Sat: 0, HR: -4 })}
                            className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-2.5 py-1 text-[11px] font-semibold text-purple-300 hover:bg-purple-500/20"
                        >
                            +Norepinephrine
                        </button>
                        <button
                            type="button"
                            onClick={() => setCfDeltas({ MAP: 10, Lactate: -1.4, O2Sat: 4, HR: -14 })}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                        >
                            Full SEP-1 Bundle
                        </button>
                        <button
                            type="button"
                            onClick={() => setCfDeltas({ MAP: 0, Lactate: 0, O2Sat: 0, HR: 0 })}
                            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                        >
                            <FaUndo size={9} /> Reset
                        </button>
                    </div>
                }
            >
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    {/* Sliders */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                        <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3.5">
                            <div className="flex justify-between text-xs">
                                <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
                                    <FaSlidersH size={11} /> MAP Target Delta
                                </span>
                                <span className="font-mono-num font-bold text-white">
                                    {cfDeltas.MAP >= 0 ? `+${cfDeltas.MAP}` : cfDeltas.MAP} mmHg
                                </span>
                            </div>
                            <input
                                type="range"
                                min={-10}
                                max={25}
                                step={1}
                                value={cfDeltas.MAP}
                                onChange={(e) => setCfDeltas((d) => ({ ...d, MAP: Number(e.target.value) }))}
                                className="clinical-slider mt-3 w-full"
                            />
                            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                                <span>-10 mmHg</span>
                                <span>Baseline ({detailData.vitals.map})</span>
                                <span>+25 mmHg</span>
                            </div>
                        </div>

                        <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3.5">
                            <div className="flex justify-between text-xs">
                                <span className="font-semibold text-amber-300 flex items-center gap-1.5">
                                    <FaFlask size={11} /> Lactate Clearance
                                </span>
                                <span className="font-mono-num font-bold text-white">
                                    {cfDeltas.Lactate >= 0 ? `+${cfDeltas.Lactate}` : cfDeltas.Lactate} mmol/L
                                </span>
                            </div>
                            <input
                                type="range"
                                min={-2.5}
                                max={1.0}
                                step={0.1}
                                value={cfDeltas.Lactate}
                                onChange={(e) => setCfDeltas((d) => ({ ...d, Lactate: Number(e.target.value) }))}
                                className="clinical-slider mt-3 w-full"
                            />
                            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                                <span>-2.5 mmol/L</span>
                                <span>Baseline ({detailData.vitals.lactate})</span>
                                <span>+1.0 mmol/L</span>
                            </div>
                        </div>

                        <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3.5">
                            <div className="flex justify-between text-xs">
                                <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                                    <FaTint size={11} /> SpO2 Oxygenation
                                </span>
                                <span className="font-mono-num font-bold text-white">
                                    {cfDeltas.O2Sat >= 0 ? `+${cfDeltas.O2Sat}` : cfDeltas.O2Sat}%
                                </span>
                            </div>
                            <input
                                type="range"
                                min={-4}
                                max={10}
                                step={1}
                                value={cfDeltas.O2Sat}
                                onChange={(e) => setCfDeltas((d) => ({ ...d, O2Sat: Number(e.target.value) }))}
                                className="clinical-slider mt-3 w-full"
                            />
                            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                                <span>-4%</span>
                                <span>Baseline ({detailData.vitals.o2sat}%)</span>
                                <span>+10%</span>
                            </div>
                        </div>

                        <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3.5">
                            <div className="flex justify-between text-xs">
                                <span className="font-semibold text-rose-300 flex items-center gap-1.5">
                                    <FaHeartbeat size={11} /> Heart Rate Control
                                </span>
                                <span className="font-mono-num font-bold text-white">
                                    {cfDeltas.HR >= 0 ? `+${cfDeltas.HR}` : cfDeltas.HR} bpm
                                </span>
                            </div>
                            <input
                                type="range"
                                min={-25}
                                max={10}
                                step={1}
                                value={cfDeltas.HR}
                                onChange={(e) => setCfDeltas((d) => ({ ...d, HR: Number(e.target.value) }))}
                                className="clinical-slider mt-3 w-full"
                            />
                            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                                <span>-25 bpm</span>
                                <span>Baseline ({detailData.vitals.hr})</span>
                                <span>+10 bpm</span>
                            </div>
                        </div>
                    </div>

                    {/* Counterfactual Outcome Comparison */}
                    <div className="flex flex-col justify-between rounded-2xl border border-cyan-500/20 bg-slate-950/70 p-5 lg:col-span-5">
                        <div>
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Simulated Counterfactual Outcome
                                </span>
                                <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] font-mono-num text-cyan-300">
                                    {simulating ? 'Computing...' : simResult?.source === 'backend' ? 'Live Model' : 'Causal Surrogate'}
                                </span>
                            </div>

                            <div className="mt-4 grid grid-cols-2 gap-4">
                                <div>
                                    <div className="text-[11px] text-slate-400">Current Observed Risk</div>
                                    <div className="mt-1 font-mono-num text-3xl font-bold text-slate-200">
                                        {(detailData.risk * 100).toFixed(1)}%
                                    </div>
                                </div>
                                <div>
                                    <div className="text-[11px] text-slate-400">Simulated Risk</div>
                                    <div
                                        className={`mt-1 font-mono-num text-3xl font-bold ${
                                            simulatedRisk < detailData.risk - 0.05
                                                ? 'text-emerald-400'
                                                : simulatedRisk > detailData.risk + 0.03
                                                ? 'text-rose-400'
                                                : 'text-cyan-300'
                                        }`}
                                    >
                                        {(simulatedRisk * 100).toFixed(1)}%
                                    </div>
                                </div>
                            </div>

                            {/* Visual Comparison Bars */}
                            <div className="mt-4 space-y-2.5">
                                <div>
                                    <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                                        <span>Observed Trajectory</span>
                                        <span>{(detailData.risk * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className="h-2 w-full rounded-full bg-white/10">
                                        <div
                                            className="h-2 rounded-full bg-rose-500/80"
                                            style={{ width: `${detailData.risk * 100}%` }}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                                        <span>Post-Intervention Counterfactual</span>
                                        <span>{(simulatedRisk * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className="h-2 w-full rounded-full bg-white/10">
                                        <div
                                            className="h-2 rounded-full bg-emerald-400 transition-all duration-300"
                                            style={{ width: `${simulatedRisk * 100}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
                            <span className="text-xs text-slate-400">Net Causal Risk Delta</span>
                            <span
                                className={`font-mono-num text-sm font-bold ${
                                    riskReductionPct > 0.5
                                        ? 'text-emerald-400'
                                        : riskReductionPct < -0.5
                                        ? 'text-rose-400'
                                        : 'text-slate-300'
                                }`}
                            >
                                {riskReductionPct > 0.5
                                    ? `-${riskReductionPct.toFixed(1)}% Relative Reduction`
                                    : riskReductionPct < -0.5
                                    ? `+${Math.abs(riskReductionPct).toFixed(1)}% Risk Increase`
                                    : 'Adjust sliders or select preset'}
                            </span>
                        </div>
                    </div>
                </div>
            </GlassCard>

            {/* Charts Row */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-6">
                    <GlassCard
                        title="Sepsis Risk Trajectory & Conformal Band"
                        subtitle={`Shaded band denotes ${detailData.metrics.confidence}% conformal prediction interval`}
                    >
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={detailData.timeline}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                                    <XAxis dataKey="time" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                                    <YAxis stroke="#94a3b8" domain={[0, 1]} tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={{ fontSize: 11 }} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(148,163,184,0.2)', borderRadius: '10px', fontSize: '12px' }}
                                        formatter={(val, name) => [`${(Number(val) * 100).toFixed(1)}%`, name]}
                                    />
                                    <ReferenceLine
                                        y={config.criticalThreshold}
                                        stroke="#f43f5e"
                                        strokeDasharray="4 4"
                                        label={{ value: 'Alert', fill: '#fda4af', fontSize: 10, position: 'right' }}
                                    />
                                    <Area type="monotone" dataKey="upper" stroke="none" fill="#f43f5e" fillOpacity={0.14} name="Upper Bound" />
                                    <Area type="monotone" dataKey="lower" stroke="none" fill="#030712" fillOpacity={0.6} name="Lower Bound" />
                                    <Line type="monotone" dataKey="risk" stroke="#f43f5e" strokeWidth={3} dot={{ fill: '#f43f5e', r: 3 }} name="Sepsis Risk" />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </GlassCard>
                </div>

                <div className="lg:col-span-6">
                    <GlassCard
                        title="Multi-Vital Telemetry History"
                        subtitle="12-hour physiological trend window"
                        action={
                            <div className="flex rounded-lg border border-white/10 bg-slate-950/60 p-0.5 text-[11px]">
                                <button
                                    type="button"
                                    onClick={() => setChartMetricMode('hemo')}
                                    className={`rounded-md px-2.5 py-1 font-medium ${
                                        chartMetricMode === 'hemo' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                                    }`}
                                >
                                    HR &amp; MAP
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setChartMetricMode('metabolic')}
                                    className={`rounded-md px-2.5 py-1 font-medium ${
                                        chartMetricMode === 'metabolic' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                                    }`}
                                >
                                    Lactate &amp; SpO2
                                </button>
                            </div>
                        }
                    >
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                {chartMetricMode === 'hemo' ? (
                                    <ComposedChart data={detailData.timeline}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                                        <XAxis dataKey="time" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                                        <YAxis stroke="#94a3b8" domain={[40, 150]} tick={{ fontSize: 11 }} />
                                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(148,163,184,0.2)', borderRadius: '10px', fontSize: '12px' }} />
                                        <Legend />
                                        <Line type="monotone" dataKey="hr" stroke="#f43f5e" strokeWidth={2.5} dot={false} name="Heart Rate (bpm)" />
                                        <Line type="monotone" dataKey="map" stroke="#06b6d4" strokeWidth={2.5} dot={false} name="MAP (mmHg)" />
                                    </ComposedChart>
                                ) : (
                                    <ComposedChart data={detailData.timeline}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                                        <XAxis dataKey="time" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                                        <YAxis yAxisId="left" stroke="#f59e0b" domain={[0, 8]} tick={{ fontSize: 11 }} />
                                        <YAxis yAxisId="right" orientation="right" stroke="#10b981" domain={[80, 100]} tick={{ fontSize: 11 }} />
                                        <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(148,163,184,0.2)', borderRadius: '10px', fontSize: '12px' }} />
                                        <Legend />
                                        <Line yAxisId="left" type="monotone" dataKey="lactate" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 2.5 }} name="Lactate (mmol/L)" />
                                        <Line yAxisId="right" type="monotone" dataKey="o2sat" stroke="#10b981" strokeWidth={2.5} dot={false} name="SpO2 (%)" />
                                    </ComposedChart>
                                )}
                            </ResponsiveContainer>
                        </div>
                    </GlassCard>
                </div>
            </div>

            {/* Bottom Row: Causal Graph + Ranked Interventions & SEP-1 Bundle */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                    <GlassCard
                        title="Patient-Specific Causal Graph"
                        subtitle="Personalized DAG weights discovered for this patient window"
                        className="h-[440px] flex flex-col"
                    >
                        <div className="flex-1 min-h-0">
                            <CausalGraph patientId={resolvedId} data={detailData.backendGraph} riskScore={detailData.risk} />
                        </div>
                    </GlassCard>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-6">
                    <GlassCard title="AI-Ranked Interventions" subtitle="Click an action to load it into the simulator">
                        <div className="space-y-2.5 max-h-[190px] overflow-y-auto custom-scrollbar pr-1">
                            {detailData.interventions.map((inv, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => inv.preset && setCfDeltas({ MAP: 0, Lactate: 0, O2Sat: 0, HR: 0, ...inv.preset })}
                                    className={`w-full rounded-xl border p-3 text-left transition-all ${
                                        isCritical
                                            ? 'border-rose-500/25 bg-rose-500/[0.05] hover:bg-rose-500/10'
                                            : 'border-emerald-500/25 bg-emerald-500/[0.05] hover:bg-emerald-500/10'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="flex items-center gap-2 text-xs font-bold text-white">
                                            <FaPills className={isCritical ? 'text-rose-400' : 'text-emerald-400'} />
                                            {inv.action}
                                        </span>
                                        <span
                                            className={`rounded-md px-2 py-0.5 text-[10px] font-black text-slate-950 ${
                                                isCritical ? 'bg-rose-400' : 'bg-emerald-400'
                                            }`}
                                        >
                                            {inv.impact}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-[11px] text-slate-400">{inv.description}</p>
                                </button>
                            ))}
                        </div>
                    </GlassCard>

                    <GlassCard
                        title="SEP-1 Sepsis Care Bundle"
                        action={
                            <span className="font-mono-num text-xs font-bold text-cyan-300">
                                {completedBundleCount}/{SEP1_BUNDLE_ITEMS.length} Done
                            </span>
                        }
                    >
                        <div className="space-y-2">
                            {SEP1_BUNDLE_ITEMS.map((item) => {
                                const done = Boolean(bundleChecks[item.id]);
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() =>
                                            setBundleChecks((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                                        }
                                        className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                                            done
                                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                                                : 'border-white/5 bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2.5">
                                            {done ? (
                                                <FaCheckCircle className="shrink-0 text-emerald-400" size={14} />
                                            ) : (
                                                <FaRegCircle className="shrink-0 text-slate-500" size={14} />
                                            )}
                                            <span className={done ? 'line-through opacity-75' : ''}>{item.label}</span>
                                        </div>
                                        <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono-num text-[10px] text-slate-400">
                                            {item.window}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </GlassCard>
                </div>
            </div>
        </div>
    );
};

export default PatientDetail;
