import React, { useRef, useState, useMemo, useCallback } from 'react';
import ForceGraph2D from 'react-force-graph-2d';
import { useResizeDetector } from 'react-resize-detector';
import { FaCompressArrowsAlt, FaPause, FaPlay, FaInfoCircle } from 'react-icons/fa';

const GROUP_META = {
    1: { label: 'Upstream Trigger', color: '#06b6d4' },
    2: { label: 'Physiological Mediator', color: '#8b5cf6' },
    3: { label: 'Clinical Outcome', color: '#f43f5e' },
};

const CausalGraph = ({ data, patientId, riskScore = 0.5 }) => {
    const graphRef = useRef();
    const { width: containerWidth, height: containerHeight, ref: containerRef } = useResizeDetector();
    const [selectedNodeId, setSelectedNodeId] = useState(null);
    const [hoverNodeId, setHoverNodeId] = useState(null);
    const [paused, setPaused] = useState(false);

    const seededRandom = (seed) => {
        const numericSeed = typeof seed === 'number' ? seed : parseInt(String(seed).replace(/\D/g, ''), 10) || 12345;
        const x = Math.sin(numericSeed * 1.13 + 0.3) * 10000;
        return x - Math.floor(x);
    };

    const generateGraph = (pid) => {
        const seed = parseInt(String(pid || '12345').replace(/\D/g, ''), 10) || 12345;
        const intensity = riskScore > 0.65 ? 1.45 : riskScore < 0.35 ? 0.45 : 0.9;

        const nodes = [
            { id: 'Infection', group: 1, val: 20 },
            { id: 'Inflammation', group: 1, val: 16 + seededRandom(seed) * 8 },
            { id: 'Coagulation', group: 2, val: 13 + seededRandom(seed + 1) * 5 },
            { id: 'Hypotension', group: 2, val: 17 + seededRandom(seed + 2) * 8 },
            { id: 'Sepsis', group: 3, val: 28 * intensity },
            { id: 'Lactate', group: 2, val: 14 + seededRandom(seed + 3) * 6 },
            { id: 'Creatinine', group: 2, val: 13 + seededRandom(seed + 4) * 5 },
            { id: 'OrganFailure', group: 3, val: 24 * intensity },
        ];

        const links = [
            { source: 'Infection', target: 'Inflammation', value: 0.78 * intensity },
            { source: 'Inflammation', target: 'Coagulation', value: 0.52 * intensity },
            { source: 'Inflammation', target: 'Hypotension', value: (0.64 + seededRandom(seed) * 0.22) * intensity },
            { source: 'Hypotension', target: 'Lactate', value: (0.71 + seededRandom(seed + 1) * 0.18) * intensity },
            { source: 'Hypotension', target: 'Sepsis', value: 0.85 * intensity },
            { source: 'Coagulation', target: 'OrganFailure', value: 0.61 * intensity },
            { source: 'Sepsis', target: 'OrganFailure', value: 0.92 * intensity },
            { source: 'Lactate', target: 'Sepsis', value: (0.66 + seededRandom(seed + 5) * 0.2) * intensity },
            { source: 'Creatinine', target: 'OrganFailure', value: (0.58 + seededRandom(seed + 6) * 0.2) * intensity },
        ];

        return { nodes, links };
    };

    const graphData = useMemo(() => {
        if (!data) return generateGraph(patientId || '998120');

        const intensity = riskScore > 0.6 ? 1.2 : 0.75;
        if (data.nodes && Array.isArray(data.nodes) && typeof data.nodes[0] === 'string') {
            return {
                nodes: data.nodes.map((name) => ({
                    id: name,
                    group:
                        name === 'Sepsis' || name === 'OrganFailure'
                            ? 3
                            : ['HR', 'MAP', 'Lactate', 'Hypotension', 'Creatinine'].includes(name)
                            ? 2
                            : 1,
                    val: (name === 'Sepsis' ? 24 : 15) * intensity,
                })),
                links: (data.edges || []).map((edge) => ({
                    source: edge.source,
                    target: edge.target,
                    value: Math.max(0.25, Math.min(1.5, Math.abs(edge.weight || 0.6) * intensity)),
                })),
            };
        }

        return data;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [data, patientId, riskScore]);

    const activeNodeId = hoverNodeId || selectedNodeId;

    const inspectorInfo = useMemo(() => {
        if (!selectedNodeId) return null;
        const node = graphData.nodes.find((n) => n.id === selectedNodeId);
        if (!node) return null;

        const getId = (ref) => (typeof ref === 'object' && ref !== null ? ref.id : ref);
        const incoming = graphData.links
            .filter((l) => getId(l.target) === selectedNodeId)
            .map((l) => ({ id: getId(l.source), weight: Number(l.value || 0.5).toFixed(2) }));
        const outgoing = graphData.links
            .filter((l) => getId(l.source) === selectedNodeId)
            .map((l) => ({ id: getId(l.target), weight: Number(l.value || 0.5).toFixed(2) }));

        return {
            id: node.id,
            meta: GROUP_META[node.group] || GROUP_META[1],
            incoming,
            outgoing,
        };
    }, [selectedNodeId, graphData]);

    const handleFitView = useCallback(() => {
        if (graphRef.current) {
            graphRef.current.zoomToFit(350, 48);
        }
    }, []);

    const handleTogglePhysics = useCallback(() => {
        if (!graphRef.current) return;
        if (paused) {
            graphRef.current.resumeAnimation();
        } else {
            graphRef.current.pauseAnimation();
        }
        setPaused((p) => !p);
    }, [paused]);

    const isConnectedToActive = useCallback(
        (link) => {
            if (!activeNodeId) return false;
            const s = typeof link.source === 'object' ? link.source.id : link.source;
            const t = typeof link.target === 'object' ? link.target.id : link.target;
            return s === activeNodeId || t === activeNodeId;
        },
        [activeNodeId]
    );

    return (
        <div
            ref={containerRef}
            className="relative h-full w-full min-h-[340px] overflow-hidden rounded-xl border border-white/5 bg-slate-950/45"
        >
            {/* Legend & Controls Overlay */}
            <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
                <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-slate-900/85 px-3 py-1.5 text-[11px] backdrop-blur-md">
                    {Object.entries(GROUP_META).map(([key, item]) => (
                        <span key={key} className="flex items-center gap-1.5 text-slate-300">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                            {item.label}
                        </span>
                    ))}
                </div>

                <div className="pointer-events-auto flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={handleTogglePhysics}
                        title={paused ? 'Resume Graph Physics' : 'Freeze Graph Layout'}
                        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/85 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md transition-colors hover:border-cyan-500/40 hover:text-white"
                    >
                        {paused ? <FaPlay size={10} /> : <FaPause size={10} />}
                        <span className="hidden sm:inline">{paused ? 'Resume' : 'Freeze'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleFitView}
                        title="Center & Fit Graph"
                        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900/85 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md transition-colors hover:border-cyan-500/40 hover:text-white"
                    >
                        <FaCompressArrowsAlt size={11} />
                        <span className="hidden sm:inline">Fit</span>
                    </button>
                </div>
            </div>

            <ForceGraph2D
                ref={graphRef}
                width={containerWidth || 640}
                height={containerHeight || 400}
                graphData={graphData}
                nodeLabel={(n) => `${n.id} (${(GROUP_META[n.group] || GROUP_META[1]).label})`}
                nodeRelSize={7}
                onNodeHover={(node) => setHoverNodeId(node ? node.id : null)}
                onNodeClick={(node) => setSelectedNodeId((prev) => (prev === node.id ? null : node.id))}
                onBackgroundClick={() => setSelectedNodeId(null)}
                nodeCanvasObject={(node, ctx, globalScale) => {
                    if (!isFinite(node.x) || !isFinite(node.y)) return;

                    const label = node.id;
                    const isDangerNode = node.group === 3;
                    const baseColor = (GROUP_META[node.group] || GROUP_META[1]).color;

                    let color = baseColor;
                    if (isDangerNode && riskScore < 0.3) color = '#64748b';
                    else if (isDangerNode && riskScore < 0.55) color = '#fb7185';

                    const isSelected = selectedNodeId === node.id || hoverNodeId === node.id;
                    const radius = isSelected ? 7.5 : isDangerNode ? 6.5 : 5.5;

                    // Outer Halo Glow
                    const glowScale = isSelected ? 2.4 : isDangerNode ? Math.max(0.8, riskScore * 2.1) : 1.1;
                    const gradient = ctx.createRadialGradient(node.x, node.y, 1, node.x, node.y, 14 * glowScale);
                    gradient.addColorStop(0, `${color}aa`);
                    gradient.addColorStop(1, 'transparent');
                    ctx.fillStyle = gradient;
                    ctx.beginPath();
                    ctx.arc(node.x, node.y, 14 * glowScale, 0, 2 * Math.PI);
                    ctx.fill();

                    // Node Body
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI);
                    ctx.fill();
                    ctx.strokeStyle = isSelected ? '#ffffff' : 'rgba(255,255,255,0.75)';
                    ctx.lineWidth = (isSelected ? 2.2 : 1.2) / globalScale;
                    ctx.stroke();

                    // Label Pill
                    const fontSize = Math.max(10, 12.5 / globalScale);
                    ctx.font = `600 ${fontSize}px 'Outfit', 'Inter', sans-serif`;
                    const textWidth = ctx.measureText(label).width;
                    const padX = 5 / globalScale;
                    const padY = 2.5 / globalScale;
                    const boxY = node.y - radius - fontSize - padY * 2 - 4;

                    ctx.fillStyle = isSelected ? 'rgba(6, 182, 212, 0.25)' : 'rgba(2, 6, 23, 0.88)';
                    ctx.beginPath();
                    ctx.roundRect(
                        node.x - textWidth / 2 - padX,
                        boxY,
                        textWidth + padX * 2,
                        fontSize + padY * 2,
                        4 / globalScale
                    );
                    ctx.fill();
                    ctx.strokeStyle = isSelected ? 'rgba(34, 211, 238, 0.7)' : 'rgba(148, 163, 184, 0.2)';
                    ctx.lineWidth = 0.8 / globalScale;
                    ctx.stroke();

                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillStyle = isDangerNode && riskScore < 0.3 ? '#cbd5e1' : '#f8fafc';
                    ctx.fillText(label, node.x, boxY + (fontSize + padY * 2) / 2);
                }}
                linkColor={(link) =>
                    isConnectedToActive(link) ? 'rgba(34, 211, 238, 0.72)' : 'rgba(148, 163, 184, 0.22)'
                }
                linkWidth={(link) => (isConnectedToActive(link) ? 2.4 : 1.2)}
                linkDirectionalArrowLength={4.5}
                linkDirectionalArrowRelPos={0.85}
                linkDirectionalParticles={(link) =>
                    isConnectedToActive(link) ? 5 : riskScore > 0.65 ? 4 : riskScore < 0.3 ? 1 : 2
                }
                linkDirectionalParticleWidth={2}
                linkDirectionalParticleColor={() => '#22d3ee'}
                linkDirectionalParticleSpeed={(d) => Math.min(0.012, (d.value || 0.5) * 0.004 * (riskScore + 0.6))}
                backgroundColor="rgba(0,0,0,0)"
                cooldownTicks={120}
                onEngineStop={() => graphRef.current && graphRef.current.zoomToFit(350, 48)}
            />

            {/* Bottom Node Inspector or Hint */}
            <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end justify-between gap-3">
                {inspectorInfo ? (
                    <div className="pointer-events-auto max-w-md rounded-xl border border-cyan-500/30 bg-slate-900/95 p-3 text-xs shadow-2xl backdrop-blur-xl">
                        <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                                <span
                                    className="h-2.5 w-2.5 rounded-full"
                                    style={{ backgroundColor: inspectorInfo.meta.color }}
                                />
                                <span className="font-display text-sm font-bold text-white">{inspectorInfo.id}</span>
                                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                                    {inspectorInfo.meta.label}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedNodeId(null)}
                                className="text-[11px] text-slate-400 hover:text-white"
                            >
                                Close
                            </button>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-3 text-[11px]">
                            <div>
                                <div className="font-semibold text-slate-400">Upstream Drivers</div>
                                {inspectorInfo.incoming.length === 0 ? (
                                    <div className="text-slate-500">Root cause node</div>
                                ) : (
                                    inspectorInfo.incoming.map((e) => (
                                        <div key={e.id} className="text-cyan-300">
                                            {e.id} <span className="text-slate-500">(w={e.weight})</span>
                                        </div>
                                    ))
                                )}
                            </div>
                            <div>
                                <div className="font-semibold text-slate-400">Downstream Effects</div>
                                {inspectorInfo.outgoing.length === 0 ? (
                                    <div className="text-slate-500">Terminal outcome</div>
                                ) : (
                                    inspectorInfo.outgoing.map((e) => (
                                        <div key={e.id} className="text-rose-300">
                                            → {e.id} <span className="text-slate-500">(w={e.weight})</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center gap-1.5 rounded-lg border border-white/5 bg-slate-900/75 px-2.5 py-1 text-[11px] text-slate-400 backdrop-blur">
                        <FaInfoCircle className="text-cyan-400/80" size={11} />
                        <span>Click any node to inspect causal parents &amp; downstream sepsis effects</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CausalGraph;
