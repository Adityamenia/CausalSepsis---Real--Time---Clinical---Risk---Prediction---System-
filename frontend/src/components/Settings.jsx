import React, { useState } from 'react';
import { FaCogs, FaCheckCircle, FaUndo, FaPlug, FaBell, FaShieldAlt } from 'react-icons/fa';
import GlassCard from './GlassCard';
import { useClinical } from '../context/ClinicalContext';

const Settings = () => {
    const { config, updateConfig, resetConfig, fetchCohort, backendStatus } = useClinical();
    const [apiInput, setApiInput] = useState(config.apiBase);
    const [pingResult, setPingResult] = useState(null);
    const [savedToast, setSavedToast] = useState(false);

    const handleTestConnection = async () => {
        setPingResult({ status: 'testing', text: 'Pinging FastAPI endpoint...' });
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3000);
            const res = await fetch(`${apiInput}/`, { signal: controller.signal });
            clearTimeout(timer);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            updateConfig({ apiBase: apiInput });
            await fetchCohort();
            setPingResult({
                status: 'ok',
                text: `Connected to ${data.system || 'CausalSepsis API'} (${data.version || 'v3.0'})`,
            });
        } catch (err) {
            setPingResult({
                status: 'error',
                text: `Could not reach ${apiInput} (${err.message}). Frontend remains active in Demo Simulation Mode.`,
            });
        }
    };

    const handleSaveNotice = () => {
        updateConfig({ apiBase: apiInput });
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 2200);
    };

    return (
        <div className="space-y-6 pb-10 animate-fade-in">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                        Clinical Alert &amp; System Configuration
                    </h1>
                    <p className="mt-1 text-sm text-slate-400">
                        Tune sepsis escalation thresholds, conformal coverage guarantees, and FastAPI backend telemetry.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            resetConfig();
                            setApiInput('http://localhost:8000');
                            setPingResult(null);
                        }}
                        className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
                    >
                        <FaUndo size={11} /> Restore Defaults
                    </button>
                    <button
                        type="button"
                        onClick={handleSaveNotice}
                        className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 hover:bg-cyan-400"
                    >
                        <FaCheckCircle size={12} /> {savedToast ? 'Saved!' : 'Apply Settings'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Alert Thresholds */}
                <div className="lg:col-span-6">
                    <GlassCard
                        title="Risk Escalation Thresholds"
                        subtitle="Controls critical alert banners, watchlist badges, and chart reference lines"
                        action={<FaBell className="text-rose-400" />}
                    >
                        <div className="space-y-6">
                            <div>
                                <div className="flex justify-between text-xs mb-2">
                                    <span className="font-semibold text-rose-300">Critical Sepsis Alert Threshold</span>
                                    <span className="font-mono-num font-bold text-white">
                                        {(config.criticalThreshold * 100).toFixed(0)}%
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={0.5}
                                    max={0.9}
                                    step={0.05}
                                    value={config.criticalThreshold}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        updateConfig({
                                            criticalThreshold: val,
                                            warningThreshold: Math.min(config.warningThreshold, val - 0.1),
                                        });
                                    }}
                                    className="clinical-slider w-full"
                                />
                            </div>

                            <div>
                                <div className="flex justify-between text-xs mb-2">
                                    <span className="font-semibold text-amber-300">Elevated Surveillance Threshold</span>
                                    <span className="font-mono-num font-bold text-white">
                                        {(config.warningThreshold * 100).toFixed(0)}%
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={0.2}
                                    max={0.7}
                                    step={0.05}
                                    value={config.warningThreshold}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        updateConfig({
                                            warningThreshold: Math.min(val, config.criticalThreshold - 0.05),
                                        });
                                    }}
                                    className="clinical-slider w-full"
                                />
                            </div>

                            {/* Visual Band Preview */}
                            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                                    Live Triage Band Preview
                                </div>
                                <div className="flex h-3 w-full overflow-hidden rounded-full">
                                    <div
                                        className="bg-emerald-500/80 transition-all"
                                        style={{ width: `${config.warningThreshold * 100}%` }}
                                    />
                                    <div
                                        className="bg-amber-500/80 transition-all"
                                        style={{ width: `${(config.criticalThreshold - config.warningThreshold) * 100}%` }}
                                    />
                                    <div
                                        className="bg-rose-500/90 transition-all"
                                        style={{ width: `${(1 - config.criticalThreshold) * 100}%` }}
                                    />
                                </div>
                                <div className="mt-2 flex justify-between font-mono-num text-[11px] text-slate-400">
                                    <span>Stable &lt; {(config.warningThreshold * 100).toFixed(0)}%</span>
                                    <span>Watch {(config.warningThreshold * 100).toFixed(0)}–{(config.criticalThreshold * 100).toFixed(0)}%</span>
                                    <span>Critical ≥ {(config.criticalThreshold * 100).toFixed(0)}%</span>
                                </div>
                            </div>

                            <label className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] p-3.5 cursor-pointer">
                                <div>
                                    <div className="text-xs font-semibold text-white">Top Ward Priority Banner</div>
                                    <div className="text-[11px] text-slate-400">Display pinned deterioration banner on ICU Overview</div>
                                </div>
                                <input
                                    type="checkbox"
                                    checked={config.showAlertBanner}
                                    onChange={(e) => updateConfig({ showAlertBanner: e.target.checked })}
                                    className="h-4 w-4 accent-cyan-400"
                                />
                            </label>
                        </div>
                    </GlassCard>
                </div>

                {/* Conformal & Telemetry Stream */}
                <div className="lg:col-span-6 space-y-6">
                    <GlassCard
                        title="Conformal Uncertainty & Live Telemetry"
                        subtitle="Configure prediction interval coverage and real-time simulation cadence"
                        action={<FaShieldAlt className="text-cyan-400" />}
                    >
                        <div className="space-y-4">
                            <div>
                                <div className="text-xs font-semibold text-slate-300 mb-2">
                                    Conformal Coverage Target (1 - α)
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                    {[0.85, 0.9, 0.95, 0.99].map((level) => (
                                        <button
                                            key={level}
                                            type="button"
                                            onClick={() => updateConfig({ conformalConfidence: level })}
                                            className={`rounded-xl border py-2 font-mono-num text-xs font-bold transition-all ${
                                                config.conformalConfidence === level
                                                    ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-300'
                                                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            {(level * 100).toFixed(0)}%
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] p-3.5">
                                <div>
                                    <div className="text-xs font-semibold text-white">Live Telemetry Stream</div>
                                    <div className="text-[11px] text-slate-400">Continuously update bedside vitals &amp; sparklines</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => updateConfig({ liveStream: !config.liveStream })}
                                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                                        config.liveStream
                                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                                    }`}
                                >
                                    {config.liveStream ? 'ACTIVE' : 'PAUSED'}
                                </button>
                            </div>

                            <div>
                                <div className="text-xs font-semibold text-slate-300 mb-2">Stream Refresh Cadence</div>
                                <div className="grid grid-cols-3 gap-2">
                                    {[
                                        { label: '2s (Fast)', ms: 2000 },
                                        { label: '4s (Normal)', ms: 4000 },
                                        { label: '8s (Calm)', ms: 8000 },
                                    ].map((opt) => (
                                        <button
                                            key={opt.ms}
                                            type="button"
                                            onClick={() => updateConfig({ refreshIntervalMs: opt.ms })}
                                            className={`rounded-xl border py-2 text-xs font-semibold transition-all ${
                                                config.refreshIntervalMs === opt.ms
                                                    ? 'border-purple-500/60 bg-purple-500/20 text-purple-300'
                                                    : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </GlassCard>

                    <GlassCard
                        title="FastAPI Backend Connection"
                        subtitle={`Current mode: ${backendStatus === 'live' ? 'Live FastAPI Backend' : 'Standalone Simulation Engine'}`}
                        action={<FaPlug className="text-emerald-400" />}
                    >
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <input
                                type="text"
                                value={apiInput}
                                onChange={(e) => setApiInput(e.target.value)}
                                className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 font-mono-num text-xs text-white focus:border-cyan-500 focus:outline-none"
                                placeholder="http://localhost:8000"
                            />
                            <button
                                type="button"
                                onClick={handleTestConnection}
                                className="flex items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                            >
                                <FaCogs size={12} /> Test &amp; Sync
                            </button>
                        </div>

                        {pingResult && (
                            <div
                                className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
                                    pingResult.status === 'ok'
                                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                                        : pingResult.status === 'error'
                                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                                        : 'border-cyan-500/30 bg-cyan-500/10 text-cyan-200'
                                }`}
                            >
                                {pingResult.text}
                            </div>
                        )}
                    </GlassCard>
                </div>
            </div>
        </div>
    );
};

export default Settings;
