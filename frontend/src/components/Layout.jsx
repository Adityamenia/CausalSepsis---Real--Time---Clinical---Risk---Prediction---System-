import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
    FaBell,
    FaSearch,
    FaBroadcastTower,
    FaPause,
    FaCheckDouble,
    FaArrowRight,
    FaClock,
    FaProcedures,
    FaUserMd,
    FaNetworkWired,
    FaCogs,
} from 'react-icons/fa';
import Sidebar from './Sidebar';
import { useClinical } from '../context/ClinicalContext';

const Layout = ({ children }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        patients,
        criticalPatients,
        unacknowledgedCritical,
        acknowledgeAlert,
        acknowledgeAll,
        config,
        updateConfig,
        backendStatus,
    } = useClinical();

    const [searchQuery, setSearchQuery] = useState('');
    const [searchFocused, setSearchFocused] = useState(false);
    const [alertsOpen, setAlertsOpen] = useState(false);
    const [clock, setClock] = useState(() => new Date());

    useEffect(() => {
        const timer = setInterval(() => setClock(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const searchResults = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return [];
        return patients
            .filter(
                (p) =>
                    p.id.toLowerCase().includes(q) ||
                    p.unit.toLowerCase().includes(q) ||
                    p.bed.toLowerCase().includes(q) ||
                    p.suspicion.toLowerCase().includes(q)
            )
            .slice(0, 5);
    }, [patients, searchQuery]);

    const handleQuickJump = (patientId) => {
        setSearchQuery('');
        setSearchFocused(false);
        navigate(`/patient/${patientId}`);
    };

    const pageTitle = useMemo(() => {
        if (location.pathname === '/') return 'ICU Ward Telemetry';
        if (location.pathname.startsWith('/patient/')) return 'Bedside Causal Monitor';
        if (location.pathname === '/causal-models') return 'Model Explainability & XAI';
        if (location.pathname === '/settings') return 'System & Alert Configuration';
        return 'CausalSepsis Command';
    }, [location.pathname]);

    const topPatientId = patients[0]?.id || '998120';

    return (
        <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-deep)]">
            <Sidebar />

            <div className="relative flex flex-1 flex-col overflow-hidden">
                {/* Background Ambient Glows */}
                <div
                    className="pointer-events-none fixed -top-32 right-0 h-[520px] w-[520px] rounded-full opacity-60 blur-3xl"
                    style={{ background: 'radial-gradient(circle, var(--accent-purple-glow) 0%, transparent 70%)' }}
                />
                <div
                    className="pointer-events-none fixed -bottom-32 left-48 h-[460px] w-[460px] rounded-full opacity-60 blur-3xl"
                    style={{ background: 'radial-gradient(circle, var(--accent-cyan-glow) 0%, transparent 70%)' }}
                />

                {/* Top Command Header */}
                <header className="relative z-30 flex h-[68px] shrink-0 items-center justify-between gap-4 border-b border-slate-800/80 bg-slate-950/75 px-4 sm:px-8 backdrop-blur-xl">
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 md:hidden">
                            <Link to="/" className="rounded-lg bg-cyan-500/15 p-2 text-cyan-400">
                                <FaProcedures size={14} />
                            </Link>
                            <Link to={`/patient/${topPatientId}`} className="rounded-lg bg-white/5 p-2 text-slate-300">
                                <FaUserMd size={14} />
                            </Link>
                            <Link to="/causal-models" className="rounded-lg bg-white/5 p-2 text-slate-300">
                                <FaNetworkWired size={14} />
                            </Link>
                            <Link to="/settings" className="rounded-lg bg-white/5 p-2 text-slate-300">
                                <FaCogs size={14} />
                            </Link>
                        </div>
                        <div className="hidden sm:block">
                            <div className="flex items-center gap-2 text-xs text-slate-400">
                                <span className="font-medium text-cyan-400">CausalSepsis ICU</span>
                                <span>/</span>
                                <span className="text-slate-200 font-medium">{pageTitle}</span>
                            </div>
                        </div>
                    </div>

                    {/* Quick Patient Search */}
                    <div className="relative w-full max-w-xs sm:max-w-sm">
                        <div className="flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/80 px-3 py-1.5 text-sm focus-within:border-cyan-500/60 focus-within:ring-1 focus-within:ring-cyan-500/30">
                            <FaSearch className="text-slate-500 text-xs shrink-0" />
                            <input
                                type="text"
                                value={searchQuery}
                                onFocus={() => setSearchFocused(true)}
                                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && searchResults.length > 0) {
                                        handleQuickJump(searchResults[0].id);
                                    }
                                }}
                                placeholder="Jump to Patient ID, Unit, or Condition..."
                                className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
                            />
                        </div>

                        {searchFocused && searchResults.length > 0 && (
                            <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-slate-700/70 bg-slate-900/95 shadow-2xl backdrop-blur-xl">
                                {searchResults.map((p) => (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onMouseDown={() => handleQuickJump(p.id)}
                                        className="flex w-full items-center justify-between border-b border-white/5 px-3.5 py-2.5 text-left text-xs transition-colors last:border-b-0 hover:bg-cyan-500/10"
                                    >
                                        <div>
                                            <div className="font-semibold text-white">
                                                Patient {p.id}{' '}
                                                <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                                                    {p.bed}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-400">{p.suspicion}</div>
                                        </div>
                                        <span
                                            className={`font-mono-num font-bold ${
                                                p.risk >= config.criticalThreshold
                                                    ? 'text-rose-400'
                                                    : p.risk >= config.warningThreshold
                                                    ? 'text-amber-400'
                                                    : 'text-emerald-400'
                                            }`}
                                        >
                                            {(p.risk * 100).toFixed(0)}%
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right Telemetry Controls */}
                    <div className="flex items-center gap-2.5">
                        {/* Live Stream Toggle */}
                        <button
                            type="button"
                            onClick={() => updateConfig({ liveStream: !config.liveStream })}
                            title="Toggle real-time vitals simulation stream"
                            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                                config.liveStream
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                    : 'border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200'
                            }`}
                        >
                            {config.liveStream ? (
                                <>
                                    <span className="relative flex h-2 w-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                                    </span>
                                    <FaBroadcastTower className="hidden sm:inline text-[11px]" />
                                    <span className="hidden md:inline">Live Stream</span>
                                </>
                            ) : (
                                <>
                                    <FaPause className="text-[10px]" />
                                    <span className="hidden md:inline">Paused</span>
                                </>
                            )}
                        </button>

                        {/* Shift Clock */}
                        <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/70 px-3 py-1.5 font-mono-num text-xs text-slate-300">
                            <FaClock className="text-cyan-400/80 text-[11px]" />
                            <span>{clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                        </div>

                        {/* Backend Badge */}
                        <div
                            className={`hidden xl:flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                                backendStatus === 'live'
                                    ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                                    : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                            }`}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                    backendStatus === 'live' ? 'bg-cyan-400' : 'bg-amber-400'
                                }`}
                            />
                            {backendStatus === 'live' ? 'LIVE API' : 'DEMO MODE'}
                        </div>

                        {/* Alert Bell + Drawer */}
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setAlertsOpen((o) => !o)}
                                className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-all ${
                                    unacknowledgedCritical.length > 0
                                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                                        : 'border-slate-700/60 bg-slate-900/80 text-slate-300 hover:border-slate-600'
                                }`}
                                aria-label="Critical Alerts"
                            >
                                <FaBell size={14} />
                                {unacknowledgedCritical.length > 0 && (
                                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                                        {unacknowledgedCritical.length}
                                    </span>
                                )}
                            </button>

                            {alertsOpen && (
                                <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/95 shadow-2xl backdrop-blur-xl">
                                    <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                                        <div>
                                            <div className="text-xs font-bold uppercase tracking-wider text-white">
                                                Active Sepsis Alerts
                                            </div>
                                            <div className="text-[11px] text-slate-400">
                                                Threshold ≥ {(config.criticalThreshold * 100).toFixed(0)}%
                                            </div>
                                        </div>
                                        {unacknowledgedCritical.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={acknowledgeAll}
                                                className="flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[11px] text-cyan-400 hover:bg-white/10"
                                            >
                                                <FaCheckDouble size={10} /> Ack All
                                            </button>
                                        )}
                                    </div>

                                    <div className="max-h-72 overflow-y-auto divide-y divide-white/5">
                                        {criticalPatients.length === 0 ? (
                                            <div className="p-5 text-center text-xs text-slate-400">
                                                No beds currently exceed the critical sepsis threshold.
                                            </div>
                                        ) : (
                                            criticalPatients.map((p) => {
                                                const acked = !unacknowledgedCritical.some((u) => u.id === p.id);
                                                return (
                                                    <div key={p.id} className="p-3.5 hover:bg-white/[0.03]">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <span
                                                                    className={`h-2 w-2 rounded-full ${
                                                                        acked ? 'bg-slate-500' : 'bg-rose-500 animate-pulse'
                                                                    }`}
                                                                />
                                                                <span className="text-xs font-bold text-white">
                                                                    Patient {p.id}
                                                                </span>
                                                                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                                                                    {p.bed}
                                                                </span>
                                                            </div>
                                                            <span className="font-mono-num text-xs font-bold text-rose-400">
                                                                {(p.risk * 100).toFixed(1)}%
                                                            </span>
                                                        </div>
                                                        <div className="mt-1 text-[11px] text-slate-400">
                                                            Lactate {p.vitals.lactate} mmol/L • MAP {p.vitals.map} mmHg
                                                        </div>
                                                        <div className="mt-2.5 flex items-center justify-between gap-2">
                                                            {!acked ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => acknowledgeAlert(p.id)}
                                                                    className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                                                                >
                                                                    Acknowledge
                                                                </button>
                                                            ) : (
                                                                <span className="text-[10px] uppercase tracking-wider text-slate-500">
                                                                    Acknowledged
                                                                </span>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setAlertsOpen(false);
                                                                    navigate(`/patient/${p.id}`);
                                                                }}
                                                                className="flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300"
                                                            >
                                                                Inspect <FaArrowRight size={9} />
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </header>

                {/* Scrollable Workspace Content */}
                <main className="relative z-10 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
                    <div className="mx-auto max-w-[1600px]">{children}</div>
                </main>
            </div>
        </div>
    );
};

export default Layout;
