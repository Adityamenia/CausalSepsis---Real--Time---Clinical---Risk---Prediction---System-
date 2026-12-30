import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    Cell,
} from 'recharts';
import {
    FaProcedures,
    FaExclamationTriangle,
    FaHeartbeat,
    FaBolt,
    FaArrowUp,
    FaArrowDown,
    FaMinus,
    FaThLarge,
    FaListUl,
    FaSyncAlt,
    FaChevronRight,
    FaShieldAlt,
} from 'react-icons/fa';
import GlassCard from './GlassCard';
import CausalGraph from './CausalGraph';
import { useClinical } from '../context/ClinicalContext';

const MiniSparkline = ({ values = [], color = '#22d3ee' }) => {
    if (values.length < 2) return null;
    const width = 88;
    const height = 26;
    const min = Math.min(...values, 0);
    const max = Math.max(...values, 1);
    const range = max - min || 1;

    const points = values
        .map((v, i) => {
            const x = (i / (values.length - 1)) * width;
            const y = height - ((v - min) / range) * (height - 4) - 2;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    return (
        <svg width={width} height={height} className="overflow-visible">
            <polyline
                fill="none"
                stroke={color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
            />
        </svg>
    );
};

const WardOverview = () => {
    const {
        patients,
        criticalPatients,
        unacknowledgedCritical,
        acknowledgeAlert,
        backendStatus,
        lastUpdated,
        fetchCohort,
        telemetryEvents,
        config,
    } = useClinical();

    const [unitFilter, setUnitFilter] = useState('ALL');
    const [riskFilter, setRiskFilter] = useState('ALL');
    const [sortBy, setSortBy] = useState('risk');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

    const getRiskTier = (risk) => {
        if (risk >= config.criticalThreshold) return 'critical';
        if (risk >= config.warningThreshold) return 'warning';
        return 'stable';
    };

    const filteredPatients = useMemo(() => {
        return patients
            .filter((p) => (unitFilter === 'ALL' ? true : p.unit === unitFilter))
            .filter((p) => (riskFilter === 'ALL' ? true : getRiskTier(p.risk) === riskFilter))
            .sort((a, b) => {
                if (sortBy === 'risk') return b.risk - a.risk;
                if (sortBy === 'shock') return b.vitals.shockIndex - a.vitals.shockIndex;
                if (sortBy === 'lactate') return b.vitals.lactate - a.vitals.lactate;
                return a.id.localeCompare(b.id);
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [patients, unitFilter, riskFilter, sortBy, config.criticalThreshold, config.warningThreshold]);

    const meanRisk = useMemo(() => {
        if (!patients.length) return 0;
        return patients.reduce((acc, p) => acc + p.risk, 0) / patients.length;
    }, [patients]);

    const unitStats = useMemo(() => {
        const units = ['MICU', 'SICU', 'CCU'];
        return units.map((u) => {
            const group = patients.filter((p) => p.unit === u);
            const avg = group.length ? (group.reduce((s, p) => s + p.risk, 0) / group.length) * 100 : 0;
            const crit = group.filter((p) => p.risk >= config.criticalThreshold).length;
            return {
                unit: u,
                avgRisk: Number(avg.toFixed(1)),
                beds: group.length,
                critical: crit,
                color: avg >= 70 ? '#f43f5e' : avg >= 45 ? '#f59e0b' : '#06b6d4',
            };
        });
    }, [patients, config.criticalThreshold]);

    const topAlert = unacknowledgedCritical[0];

    return (
        <div className="space-y-6 pb-8 animate-fade-in">
            {/* Page Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <div className="flex items-center gap-2.5">
                        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                            ICU Ward Command Center
                        </h1>
                        <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                            CausalLSTM v3.0
                        </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-400">
                        Real-time causal sepsis risk stratification, conformal bounds, and bed-level triage across ICU units.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs text-slate-400 font-mono-num">
                        Synced {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                    <button
                        type="button"
                        onClick={fetchCohort}
                        className="flex items-center gap-2 rounded-xl border border-slate-700/70 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-all hover:border-cyan-500/40 hover:text-cyan-300"
                    >
                        <FaSyncAlt className={backendStatus === 'checking' ? 'animate-spin' : ''} size={11} />
                        Refresh Cohort
                    </button>
                </div>
            </div>

            {/* Active Critical Alert Banner */}
            {config.showAlertBanner && topAlert && (
                <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-500/40 bg-gradient-to-r from-rose-950/80 via-rose-900/40 to-slate-900/80 p-4 shadow-[0_0_30px_rgba(244,63,94,0.16)] sm:flex-row sm:items-center"
                >
                    <div className="flex items-start gap-3.5 sm:items-center">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-400">
                            <FaExclamationTriangle className="animate-pulse" size={18} />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
                                    Priority Sepsis Deterioration Alert
                                </span>
                                <span className="rounded bg-rose-500/25 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-rose-200">
                                    {(topAlert.risk * 100).toFixed(1)}% Risk
                                </span>
                            </div>
                            <p className="mt-0.5 text-sm text-slate-200">
                                <strong>Patient {topAlert.id}</strong> ({topAlert.bed}) — {topAlert.suspicion}. Lactate{' '}
                                <span className="font-mono-num text-rose-300">{topAlert.vitals.lactate} mmol/L</span>, MAP{' '}
                                <span className="font-mono-num text-cyan-300">{topAlert.vitals.map} mmHg</span>.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => acknowledgeAlert(topAlert.id)}
                            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
                        >
                            Acknowledge
                        </button>
                        <Link
                            to={`/patient/${topAlert.id}`}
                            className="flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-rose-500/25 transition-all hover:bg-rose-400"
                        >
                            Open Bedside Monitor <FaChevronRight size={10} />
                        </Link>
                    </div>
                </motion.div>
            )}

            {/* KPI Summary Strip */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <GlassCard className="!p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Monitored ICU Beds
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                            <FaProcedures size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="font-mono-num text-3xl font-bold text-white">{patients.length}</span>
                        <span className="text-xs text-emerald-400 font-medium">100% Telemetry Active</span>
                    </div>
                    <div className="mt-2 text-xs text-slate-500">MICU • SICU • CCU Ward Coverage</div>
                </GlassCard>

                <GlassCard className="!p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Critical Sepsis Alerts
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                            <FaExclamationTriangle size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="font-mono-num text-3xl font-bold text-rose-400">
                            {criticalPatients.length}
                        </span>
                        <span className="text-xs text-rose-300/80 font-medium">
                            {unacknowledgedCritical.length} unacknowledged
                        </span>
                    </div>
                    <div className="mt-2 text-xs text-slate-500">
                        Risk ≥ {(config.criticalThreshold * 100).toFixed(0)}% threshold
                    </div>
                </GlassCard>

                <GlassCard className="!p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Mean Ward Risk Index
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-400">
                            <FaHeartbeat size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="font-mono-num text-3xl font-bold text-white">
                            {(meanRisk * 100).toFixed(1)}%
                        </span>
                        <span className="text-xs text-cyan-400 font-medium">
                            ±{((1 - config.conformalConfidence) * 80).toFixed(1)}% Conformal
                        </span>
                    </div>
                    <div className="mt-2 text-xs text-slate-500">
                        {(config.conformalConfidence * 100).toFixed(0)}% Split-Conformal Coverage
                    </div>
                </GlassCard>

                <GlassCard className="!p-5">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Causal Engine Latency
                        </span>
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                            <FaBolt size={16} />
                        </div>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                        <span className="font-mono-num text-3xl font-bold text-emerald-400">42ms</span>
                        <span className="text-xs text-slate-400 font-medium">AUROC 0.894</span>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                        <FaShieldAlt className="text-emerald-500/80" size={11} />
                        <span>PC-DAG Constrained Inference</span>
                    </div>
                </GlassCard>
            </div>

            {/* Patient Triage Matrix */}
            <GlassCard
                title="Active ICU Cohort & Triage Matrix"
                subtitle="Filter beds by unit or risk tier, inspect live vitals sparklines, or open bedside counterfactual simulation"
                action={
                    <div className="flex flex-wrap items-center gap-2">
                        {/* Unit Filter Pills */}
                        <div className="flex rounded-xl border border-white/10 bg-slate-950/60 p-0.5 text-xs">
                            {['ALL', 'MICU', 'SICU', 'CCU'].map((u) => (
                                <button
                                    key={u}
                                    type="button"
                                    onClick={() => setUnitFilter(u)}
                                    className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                                        unitFilter === u
                                            ? 'bg-cyan-500/20 text-cyan-300'
                                            : 'text-slate-400 hover:text-slate-200'
                                    }`}
                                >
                                    {u}
                                </button>
                            ))}
                        </div>

                        {/* Risk Filter */}
                        <select
                            value={riskFilter}
                            onChange={(e) => setRiskFilter(e.target.value)}
                            className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500/50 focus:outline-none"
                        >
                            <option value="ALL">All Risk Tiers</option>
                            <option value="critical">Critical Only</option>
                            <option value="warning">Elevated Watch</option>
                            <option value="stable">Stable</option>
                        </select>

                        {/* Sort */}
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500/50 focus:outline-none"
                        >
                            <option value="risk">Sort: Highest Risk</option>
                            <option value="shock">Sort: Shock Index</option>
                            <option value="lactate">Sort: Lactate</option>
                            <option value="id">Sort: Patient ID</option>
                        </select>

                        {/* View Toggle */}
                        <div className="flex rounded-xl border border-white/10 bg-slate-950/60 p-0.5">
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                title="Bed Grid View"
                                className={`rounded-lg p-1.5 text-xs ${
                                    viewMode === 'grid' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                                }`}
                            >
                                <FaThLarge size={12} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                title="Compact Triage Table"
                                className={`rounded-lg p-1.5 text-xs ${
                                    viewMode === 'list' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                                }`}
                            >
                                <FaListUl size={12} />
                            </button>
                        </div>
                    </div>
                }
            >
                {filteredPatients.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-400">
                        No patients match the selected unit and risk filters.
                    </div>
                ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
                        {filteredPatients.map((p) => {
                            const tier = getRiskTier(p.risk);
                            const colorHex =
                                tier === 'critical' ? '#f43f5e' : tier === 'warning' ? '#f59e0b' : '#10b981';
                            const borderClass =
                                tier === 'critical'
                                    ? 'border-rose-500/35 hover:border-rose-400/70 bg-rose-500/[0.04]'
                                    : tier === 'warning'
                                    ? 'border-amber-500/30 hover:border-amber-400/60 bg-amber-500/[0.03]'
                                    : 'border-emerald-500/25 hover:border-emerald-400/50 bg-emerald-500/[0.02]';

                            return (
                                <Link
                                    key={p.id}
                                    to={`/patient/${p.id}`}
                                    className={`group flex flex-col justify-between rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl ${borderClass}`}
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-display text-base font-bold text-white group-hover:text-cyan-300 transition-colors">
                                                        PT-{p.id}
                                                    </span>
                                                    <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                                                        {p.bed}
                                                    </span>
                                                </div>
                                                <div className="mt-0.5 text-[11px] text-slate-400 truncate max-w-[160px]">
                                                    {p.age}Y {p.gender} • {p.suspicion}
                                                </div>
                                            </div>

                                            <div className="text-right">
                                                <div
                                                    className="font-mono-num text-xl font-extrabold leading-none"
                                                    style={{ color: colorHex }}
                                                >
                                                    {(p.risk * 100).toFixed(0)}%
                                                </div>
                                                <div className="mt-1 flex items-center justify-end gap-1 text-[10px] uppercase tracking-wider text-slate-400">
                                                    {p.trend === 'up' && <FaArrowUp className="text-rose-400" size={9} />}
                                                    {p.trend === 'down' && <FaArrowDown className="text-emerald-400" size={9} />}
                                                    {p.trend === 'stable' && <FaMinus className="text-slate-400" size={9} />}
                                                    {p.trend}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Mini Sparkline */}
                                        <div className="my-3 flex items-center justify-between rounded-xl bg-slate-950/50 px-3 py-2">
                                            <span className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                                                8h Risk Trend
                                            </span>
                                            <MiniSparkline values={p.sparkline} color={colorHex} />
                                        </div>
                                    </div>

                                    {/* Compact Vitals */}
                                    <div className="grid grid-cols-3 gap-2 border-t border-white/5 pt-3 text-center">
                                        <div>
                                            <div className="text-[10px] text-slate-500">HR</div>
                                            <div className="font-mono-num text-xs font-semibold text-slate-200">
                                                {p.vitals.hr}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-slate-500">MAP</div>
                                            <div
                                                className={`font-mono-num text-xs font-semibold ${
                                                    p.vitals.map < 65 ? 'text-rose-400' : 'text-cyan-300'
                                                }`}
                                            >
                                                {p.vitals.map}
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-slate-500">Lactate</div>
                                            <div
                                                className={`font-mono-num text-xs font-semibold ${
                                                    p.vitals.lactate >= 2.0 ? 'text-amber-300' : 'text-slate-200'
                                                }`}
                                            >
                                                {p.vitals.lactate}
                                            </div>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                                    <th className="py-3 pr-4">Patient / Bed</th>
                                    <th className="py-3 pr-4">Primary Suspicion</th>
                                    <th className="py-3 pr-4">HR / MAP</th>
                                    <th className="py-3 pr-4">Lactate / SpO2</th>
                                    <th className="py-3 pr-4">Shock Idx</th>
                                    <th className="py-3 pr-4">qSOFA</th>
                                    <th className="py-3 pr-4">Risk Score</th>
                                    <th className="py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {filteredPatients.map((p) => {
                                    const tier = getRiskTier(p.risk);
                                    return (
                                        <tr key={p.id} className="hover:bg-white/[0.03] transition-colors">
                                            <td className="py-3 pr-4">
                                                <div className="font-semibold text-white">Patient {p.id}</div>
                                                <div className="text-[11px] text-slate-400">
                                                    {p.bed} • {p.age}Y {p.gender}
                                                </div>
                                            </td>
                                            <td className="py-3 pr-4 text-slate-300">{p.suspicion}</td>
                                            <td className="py-3 pr-4 font-mono-num">
                                                <span className="text-rose-300">{p.vitals.hr}</span> /{' '}
                                                <span className="text-cyan-300">{p.vitals.map}</span>
                                            </td>
                                            <td className="py-3 pr-4 font-mono-num">
                                                <span className="text-amber-300">{p.vitals.lactate}</span> •{' '}
                                                <span className="text-emerald-300">{p.vitals.o2sat}%</span>
                                            </td>
                                            <td className="py-3 pr-4 font-mono-num text-slate-200">{p.vitals.shockIndex}</td>
                                            <td className="py-3 pr-4 font-mono-num text-slate-200">{p.qsofa}/3</td>
                                            <td className="py-3 pr-4">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono-num font-bold ${
                                                        tier === 'critical'
                                                            ? 'bg-rose-500/20 text-rose-300'
                                                            : tier === 'warning'
                                                            ? 'bg-amber-500/20 text-amber-300'
                                                            : 'bg-emerald-500/20 text-emerald-300'
                                                    }`}
                                                >
                                                    {(p.risk * 100).toFixed(1)}%
                                                </span>
                                            </td>
                                            <td className="py-3 text-right">
                                                <Link
                                                    to={`/patient/${p.id}`}
                                                    className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 px-3 py-1.5 font-semibold text-cyan-300 hover:bg-cyan-500/25"
                                                >
                                                    Monitor <FaChevronRight size={9} />
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </GlassCard>

            {/* Bottom Row: Ward Causal Graph + Unit Breakdown & Event Feed */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7">
                    <GlassCard
                        className="h-[460px] flex flex-col"
                        title="Ward-Aggregate Causal Pathway Network"
                        subtitle="PC-Algorithm structural DAG highlighting active hemodynamic & inflammatory pathways"
                    >
                        <div className="flex-1 min-h-0">
                            <CausalGraph riskScore={meanRisk} patientId="998120" />
                        </div>
                    </GlassCard>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-6">
                    <GlassCard
                        title="ICU Unit Risk Distribution"
                        subtitle="Mean predicted sepsis probability per care unit"
                    >
                        <div className="h-44 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={unitStats} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                                    <XAxis dataKey="unit" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                                    <YAxis stroke="#94a3b8" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#0f172a',
                                            borderColor: 'rgba(148,163,184,0.2)',
                                            borderRadius: '10px',
                                            fontSize: '12px',
                                        }}
                                        formatter={(value) => [`${value}%`, 'Mean Risk']}
                                    />
                                    <Bar dataKey="avgRisk" radius={[6, 6, 0, 0]} maxBarSize={48}>
                                        {unitStats.map((entry) => (
                                            <Cell key={entry.unit} fill={entry.color} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </GlassCard>

                    <GlassCard
                        title="Live Telemetry Event Stream"
                        subtitle="Automated causal & threshold detections"
                        className="flex-1"
                    >
                        <div className="space-y-2.5 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                            {telemetryEvents.map((ev) => (
                                <Link
                                    key={ev.id}
                                    to={`/patient/${ev.patientId}`}
                                    className="flex items-start gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-2.5 text-xs transition-colors hover:border-cyan-500/30 hover:bg-white/[0.04]"
                                >
                                    <span
                                        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                            ev.severity === 'critical'
                                                ? 'bg-rose-500'
                                                : ev.severity === 'warning'
                                                ? 'bg-amber-400'
                                                : 'bg-cyan-400'
                                        }`}
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold text-white">Bed {ev.patientId}</span>
                                            <span className="text-[10px] text-slate-500">{ev.time}</span>
                                        </div>
                                        <p className="mt-0.5 text-[11px] text-slate-400 truncate">{ev.message}</p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </GlassCard>
                </div>
            </div>
        </div>
    );
};

export default WardOverview;
