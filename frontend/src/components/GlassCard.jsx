import React from 'react';
import clsx from 'clsx';

const GlassCard = ({ children, className, title, subtitle, action, noPadding = false }) => {
    return (
        <div
            className={clsx(
                'glass-card relative overflow-hidden rounded-2xl border border-slate-700/40 bg-slate-900/70 backdrop-blur-xl text-slate-100 transition-all duration-300 hover:border-slate-600/60',
                !noPadding && 'p-5 sm:p-6',
                className
            )}
            style={{
                boxShadow: 'var(--glass-shadow)',
            }}
        >
            {/* Subtle top highlight */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/25 to-transparent" />

            {(title || action) && (
                <div className={clsx('flex items-start justify-between gap-4 border-b border-white/5 pb-4', noPadding ? 'px-6 pt-5 mb-0' : 'mb-5')}>
                    <div>
                        {title && <h3 className="font-display text-base sm:text-lg font-semibold tracking-tight text-white">{title}</h3>}
                        {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
                    </div>
                    {action && <div className="shrink-0">{action}</div>}
                </div>
            )}
            {children}
        </div>
    );
};

export default GlassCard;
