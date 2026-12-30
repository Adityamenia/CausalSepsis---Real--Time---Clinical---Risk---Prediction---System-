import React, { useState } from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell,
    LineChart,
    Line,
    Legend,
    ReferenceLine,
} from 'recharts';
import { FaRobot, FaProjectDiagram, FaShieldAlt, FaLayerGroup, FaCheckCircle } from 'react-icons/fa';
import GlassCard from './GlassCard';

const MODEL_VERSIONS = {
    '3.0.42': {
        acc: '94.2%',
        auroc: '0.894',
        auprc: '0.912',
        cal: '0.038',
        leadTime: '4.6 hrs',
        training: '50k+ ICU Stays (PhysioNet)',
        date: '2025-10-14',
        lossCurve: [
            { epoch: 'E1', train: 0.62, val: 0.64 },
            { epoch: 'E4', train: 0.41, val: 0.44 },
            { epoch: 'E8', train: 0.29, val: 0.32 },
            { epoch: 'E12', train: 0.21, val: 0.25 },
            { epoch: 'E16', train: 0.16, val: 0.21 },
            { epoch: 'E20', train: 0.14, val: 0.19 },
        ],
    },
    '2.9.11': {
        acc: '91.8%',
        auroc: '0.862',
        auprc: '0.875',
        cal: '0.061',
        leadTime: '3.9 hrs',
        training: '12k ICU Stays',
        date: '2025-06-02',
        lossCurve: [
            { epoch: 'E1', train: 0.67, val: 0.69 },
            { epoch: 'E4', train: 0.46, val: 0.49 },
            { epoch: 'E8', train: 0.35, val: 0.39 },
            { epoch: 'E12', train: 0.28, val: 0.33 },
            { epoch: 'E16', train: 0.23, val: 0.29 },
            { epoch: 'E20', train: 0.21, val: 0.27 },
        ],
    },
    '2.4.05': {
        acc: '88.5%',
        auroc: '0.821',
        auprc: '0.834',
        cal: '0.094',
        leadTime: '2.8 hrs',
        training: '5k ICU Stays',
        date: '2025-01-20',
        lossCurve: [
            { epoch: 'E1', train: 0.72, val: 0.75 },
            { epoch: 'E4', train: 0.54, val: 0.58 },
            { epoch: 'E8', train: 0.44, val: 0.49 },
            { epoch: 'E12', train: 0.37, val: 0.43 },
            { epoch: 'E16', train: 0.33, val: 0.41 },
            { epoch: 'E20', train: 0.31, val: 0.39 },
        ],
    },
};

const BENCHMARK_MODELS = [
    { name: 'CausalLSTM v3.0 (PC-DAG)', auroc: '0.894', auprc: '0.912', ece: '0.038', lead: '4.6 hrs', highlight: true },
    { name: 'Standard Bi-LSTM', auroc: '0.848', auprc: '0.856', ece: '0.084', lead: '3.4 hrs', highlight: false },
    { name: 'XGBoost Gradient Trees', auroc: '0.831', auprc: '0.829', ece: '0.072', lead: '3.0 hrs', highlight: false },
    { name: 'Clinical qSOFA Baseline', auroc: '0.712', auprc: '0.684', ece: '0.141', lead: '1.2 hrs', highlight: false },
];

const GLOBAL_SHAP = [
    { feature: 'Lactate', importance: 0.35, color: '#f59e0b' },
    { feature: 'MAP', importance: -0.28, color: '#06b6d4' },
    { feature: 'Shock Index', importance: 0.24, color: '#f43f5e' },
    { feature: 'HR', importance: 0.16, color: '#fb7185' },
    { feature: 'Age', importance: 0.13, color: '#8b5cf6' },
    { feature: 'Resp Rate', importance: 0.11, color: '#a78bfa' },
    { feature: 'O2Sat', importance: -0.09, color: '#10b981' },
    { feature: 'Creatinine', importance: 0.07, color: '#94a3b8' },
];

const LIME_ATTRIBUTION = [
    { feature: 'Lactate > 2.8 mmol/L', importance: 0.38, color: '#f43f5e' },
    { feature: 'MAP < 65 mmHg', importance: 0.31, color: '#f59e0b' },
    { feature: 'Shock Index ≥ 1.05', importance: 0.22, color: '#fb7185' },
    { feature: 'SpO2 ≥ 96% (Protective)', importance: -0.14, color: '#10b981' },
    { feature: 'WBC > 12.0 K/µL', importance: 0.12, color: '#8b5cf6' },
    { feature: 'Temp > 38.2 °C', importance: 0.08, color: '#06b6d4' },
];

const ModelExplainer = () => {
    const [selectedVersion, setSelectedVersion] = useState('3.0.42');
    const [xaiMode, setXaiMode] = useState('shap'); // 'shap' | 'lime'

    const currentStats = MODEL_VERSIONS[selectedVersion];
    const attributionData = xaiMode === 'shap' ? GLOBAL_SHAP : LIME_ATTRIBUTION;

    return (
        <div className="space-y-6 pb-10 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                        Model Explainability &amp; Causal XAI Lab
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                        Inspect SHAP/LIME feature attributions, causal DAG constraints, and conformal calibration performance.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {Object.keys(MODEL_VERSIONS).map((v) => (
                        <button
                            key={v}
                            type="button"
                            onClick={() => setSelectedVersion(v)}
                            className={`rounded-xl border px-3 py-1.5 font-mono-num text-xs font-semibold transition-all ${
                                selectedVersion === v
                                    ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-300 shadow'
                                    : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25 hover:text-white'
                            }`}
                        >
                            v{v}
                        </button>
                    ))}
                </div>
            </div>

            {/* Architecture Highlights */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <GlassCard className="!p-5">
                    <div className="flex items-center gap-2.5 text-cyan-400">
                        <FaProjectDiagram />
                        <span className="text-xs font-bold uppercase tracking-wider">1. PC-Algorithm DAG</span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                        Discovers directed physiological dependencies (e.g., Inflammation → Hypotension → Lactate) and masks spurious correlations inside the LSTM input gate.
                    </p>
                </GlassCard>

                <GlassCard className="!p-5">
                    <div className="flex items-center gap-2.5 text-purple-400">
                        <FaLayerGroup />
                        <span className="text-xs font-bold uppercase tracking-wider">2. Temporal Attention LSTM</span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                        Processes 24-hour sliding windows across 41 PhysioNet clinical variables + Shock Index, highlighting the exact hours driving deterioration.
                    </p>
                </GlassCard>

                <GlassCard className="!p-5">
                    <div className="flex items-center gap-2.5 text-emerald-400">
                        <FaShieldAlt />
                        <span className="text-xs font-bold uppercase tracking-wider">3. Split Conformal Bounds</span>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                        Wraps every point prediction with distribution-free uncertainty intervals guaranteeing finite-sample clinical coverage (1 - α).
                    </p>
                </GlassCard>
            </div>

            {/* Main Charts Row */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                    <GlassCard
                        title={xaiMode === 'shap' ? 'Signed SHAP Feature Attribution' : 'Local LIME Rule Weights'}
                        subtitle="Positive values increase predicted sepsis risk; negative values indicate protective physiology"
                        action={
                            <div className="flex rounded-lg border border-white/10 bg-slate-950/60 p-0.5 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setXaiMode('shap')}
                                    className={`rounded-md px-3 py-1 font-semibold ${
                                        xaiMode === 'shap' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                                    }`}
                                >
                                    SHAP
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setXaiMode('lime')}
                                    className={`rounded-md px-3 py-1 font-semibold ${
                                        xaiMode === 'lime' ? 'bg-purple-500/20 text-purple-300' : 'text-slate-400'
                                    }`}
                                >
                                    LIME
                                </button>
                            </div>
                        }
                    >
                        <div className="h-80 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    layout="vertical"
                                    data={attributionData}
                                    margin={{ top: 8, right: 24, left: 24, bottom: 8 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                                    <XAxis type="number" stroke="#94a3b8" domain={[-0.35, 0.42]} tick={{ fontSize: 11 }} />
                                    <YAxis dataKey="feature" type="category" stroke="#e2e8f0" width={135} tick={{ fontSize: 11 }} />
                                    <ReferenceLine x={0} stroke="rgba(255,255,255,0.3)" />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(148,163,184,0.2)', borderRadius: '10px', fontSize: '12px' }}
                                        cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                                    />
                                    <Bar dataKey="importance" radius={[4, 4, 4, 4]}>
                                        {attributionData.map((entry, idx) => (
                                            <Cell key={`cell-${idx}`} fill={entry.color} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </GlassCard>
                </div>

                {/* Version Stats & Training Convergence */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                    <GlassCard title={`Release Telemetry (v${selectedVersion})`} subtitle={`Trained ${currentStats.date} • ${currentStats.training}`}>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">AUROC</div>
                                <div className="mt-0.5 font-mono-num text-2xl font-bold text-cyan-400">{currentStats.auroc}</div>
                            </div>
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">AUPRC</div>
                                <div className="mt-0.5 font-mono-num text-2xl font-bold text-emerald-400">{currentStats.auprc}</div>
                            </div>
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">Calibration Error (ECE)</div>
                                <div className="mt-0.5 font-mono-num text-xl font-bold text-purple-300">{currentStats.cal}</div>
                            </div>
                            <div className="rounded-xl border border-white/5 bg-slate-950/55 p-3">
                                <div className="text-[11px] text-slate-400">Median Lead Time</div>
                                <div className="mt-0.5 font-mono-num text-xl font-bold text-amber-300">{currentStats.leadTime}</div>
                            </div>
                        </div>
                    </GlassCard>

                    <GlassCard title="Training & Validation Convergence">
                        <div className="h-44 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={currentStats.lossCurve} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                                    <XAxis dataKey="epoch" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                                    <YAxis stroke="#94a3b8" domain={[0, 0.8]} tick={{ fontSize: 11 }} />
                                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(148,163,184,0.2)', borderRadius: '10px', fontSize: '12px' }} />
                                    <Legend />
                                    <Line type="monotone" dataKey="train" stroke="#06b6d4" strokeWidth={2.5} dot={false} name="Train Loss" />
                                    <Line type="monotone" dataKey="val" stroke="#8b5cf6" strokeWidth={2.5} dot={false} name="Val Loss" />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </GlassCard>
                </div>
            </div>

            {/* Benchmark Table */}
            <GlassCard
                title="Clinical Model Benchmark Comparison"
                subtitle="Evaluated on PhysioNet Sepsis Early Prediction Cohort (6-hour early warning horizon)"
                action={<FaRobot className="text-cyan-400" />}
            >
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead>
                            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                                <th className="py-3 pr-4">Architecture</th>
                                <th className="py-3 pr-4">AUROC</th>
                                <th className="py-3 pr-4">AUPRC</th>
                                <th className="py-3 pr-4">Calibration (ECE ↓)</th>
                                <th className="py-3 pr-4">Early Warning Lead Time</th>
                                <th className="py-3 text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {BENCHMARK_MODELS.map((m) => (
                                <tr key={m.name} className={m.highlight ? 'bg-cyan-500/[0.06]' : 'hover:bg-white/[0.02]'}>
                                    <td className="py-3 pr-4 font-semibold text-white">{m.name}</td>
                                    <td className="py-3 pr-4 font-mono-num text-cyan-300 font-bold">{m.auroc}</td>
                                    <td className="py-3 pr-4 font-mono-num text-emerald-300 font-bold">{m.auprc}</td>
                                    <td className="py-3 pr-4 font-mono-num text-slate-200">{m.ece}</td>
                                    <td className="py-3 pr-4 font-mono-num text-amber-300">{m.lead}</td>
                                    <td className="py-3 text-right">
                                        {m.highlight ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                                                <FaCheckCircle size={10} /> Active Production
                                            </span>
                                        ) : (
                                            <span className="text-slate-500">Baseline</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </GlassCard>
        </div>
    );
};

export default ModelExplainer;
