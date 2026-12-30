import React from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import {
    FaUserMd,
    FaNetworkWired,
    FaProcedures,
    FaCogs,
    FaProjectDiagram,
    FaExclamationTriangle,
} from 'react-icons/fa';
import { useClinical } from '../context/ClinicalContext';
import './Sidebar.css';

const Sidebar = () => {
    const location = useLocation();
    const { patients, criticalPatients, backendStatus, config } = useClinical();

    // Default patient for the Patient Monitor nav link = highest risk patient
    const topPatientId = patients[0]?.id || '998120';
    const isPatientRoute = location.pathname.startsWith('/patient/');

    return (
        <aside className="sidebar hidden md:flex">
            <div className="sidebar-header">
                <div className="logo-icon">
                    <FaProjectDiagram />
                </div>
                <div className="logo-text">
                    <h2>CausalSepsis</h2>
                    <span className="badge">v3.0 Clinical AI</span>
                </div>
            </div>

            <nav className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                <div className="nav-divider !mt-0">CLINICAL COMMAND</div>

                <NavLink to="/" end className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <FaProcedures className="nav-icon" />
                    <span>ICU Ward Overview</span>
                </NavLink>

                <NavLink
                    to={`/patient/${topPatientId}`}
                    className={() => `nav-item ${isPatientRoute ? 'active' : ''}`}
                >
                    <FaUserMd className="nav-icon" />
                    <span>Patient Monitor</span>
                </NavLink>

                <div className="nav-divider">INTELLIGENCE &amp; XAI</div>

                <NavLink to="/causal-models" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <FaNetworkWired className="nav-icon" />
                    <span>Model &amp; XAI Lab</span>
                </NavLink>

                <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                    <FaCogs className="nav-icon" />
                    <span>Alert Configuration</span>
                </NavLink>

                {/* Critical Watchlist Quick-Jump */}
                <div className="nav-divider flex items-center justify-between">
                    <span>CRITICAL WATCHLIST</span>
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-400">
                        {criticalPatients.length}
                    </span>
                </div>

                <div className="space-y-1.5 px-1">
                    {patients
                        .slice()
                        .sort((a, b) => b.risk - a.risk)
                        .slice(0, 3)
                        .map((p) => {
                            const isCrit = p.risk >= config.criticalThreshold;
                            const activeBed = location.pathname === `/patient/${p.id}`;
                            return (
                                <Link
                                    key={p.id}
                                    to={`/patient/${p.id}`}
                                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition-all ${
                                        activeBed
                                            ? 'border-cyan-500/40 bg-cyan-500/10 text-white'
                                            : 'border-white/5 bg-white/[0.02] text-slate-300 hover:border-white/15 hover:bg-white/[0.05]'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span
                                            className={`h-2 w-2 rounded-full shrink-0 ${
                                                isCrit ? 'bg-rose-500 animate-ping' : 'bg-amber-400'
                                            }`}
                                        />
                                        <div className="truncate">
                                            <div className="font-semibold text-slate-100">Bed {p.id}</div>
                                            <div className="text-[10px] text-slate-500">{p.bed}</div>
                                        </div>
                                    </div>
                                    <span
                                        className={`font-mono-num font-bold ${
                                            isCrit ? 'text-rose-400' : 'text-amber-400'
                                        }`}
                                    >
                                        {(p.risk * 100).toFixed(0)}%
                                    </span>
                                </Link>
                            );
                        })}
                </div>
            </nav>

            <div className="sidebar-footer">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className={`status-indicator ${backendStatus === 'live' ? 'online' : 'sim'}`} />
                        <span className="font-medium text-slate-200">
                            {backendStatus === 'live' ? 'FastAPI Connected' : 'Simulation Engine'}
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                    <FaExclamationTriangle className="text-cyan-500/70" size={11} />
                    <span>Alert Threshold ≥ {(config.criticalThreshold * 100).toFixed(0)}%</span>
                </div>
            </div>
        </aside>
    );
};

export default Sidebar;
