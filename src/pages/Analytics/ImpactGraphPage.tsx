import React, { useMemo, useState } from 'react';
import { useNexus } from '../../context/NexusContext';
import { formatDateShort } from '../../utils/formatters';
import {
  DataNoticeBar,
  ExternalPortalLink,
  PageHeader,
  StatusLabel,
} from '../../components/common/Primitives';
import type { GraphEdge, GraphNode, RelationshipStatus } from '../../types';

const NODE_COLORS: Record<GraphNode['type'], { fill: string; stroke: string; label: string }> = {
  project: { fill: '#14213D', stroke: '#14213D', label: 'Project' },
  tender: { fill: '#FFFFFF', stroke: '#0F5C45', label: 'Tender' },
  company: { fill: '#FFFFFF', stroke: '#0F5C45', label: 'Listed Company' },
  vendor: { fill: '#FFFFFF', stroke: '#B45309', label: 'Vendor / Supplier' },
  material: { fill: '#F1F5F9', stroke: '#475569', label: 'Material' },
};

const EDGE_COLOR: Record<RelationshipStatus, string> = {
  confirmed: '#0F5C45',
  inferred: '#B45309',
  candidate: '#64748B',
  needs_review: '#B45309',
  rejected: '#B91C1C',
};

export function ImpactGraphPage() {
  const { graphNodes, graphEdges } = useNexus();
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'inferred' | 'candidate'>('all');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string>(graphEdges[1]?.id || graphEdges[0].id);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const visibleEdges = useMemo(() => {
    return graphEdges.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      return true;
    });
  }, [graphEdges, statusFilter]);

  const activeEdge: GraphEdge | undefined =
    graphEdges.find((e) => e.id === selectedEdgeId) || visibleEdges[0];
  const activeNode: GraphNode | undefined = selectedNodeId
    ? graphNodes.find((n) => n.id === selectedNodeId)
    : undefined;

  const nodeMap = useMemo(() => new Map(graphNodes.map((n) => [n.id, n])), [graphNodes]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Investor & Analyst Intelligence · Impact Graph"
        title="Project ↔ Tender ↔ Company ↔ Material Graph"
        description="Explore connected supply-chain and award relationships. Click any edge or node to inspect underlying evidence, source dates, and verification status."
        actions={
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['all', 'confirmed', 'inferred', 'candidate'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  statusFilter === st ? 'bg-white text-[#14213D] shadow-sm' : 'text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>
        }
      />

      <DataNoticeBar text="Solid teal edges indicate confirmed filings. Dashed amber/slate edges indicate inferred or candidate links — never collapse into a confirmed contract." />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Interactive SVG Canvas */}
        <section className="xl:col-span-8 bg-white border border-[#E3EAE6] rounded-xl p-4 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <span><strong>Columns:</strong> Project → Tender → Entity → Material</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[#0F5C45] font-medium">— Confirmed</span>
              <span className="text-[#B45309] font-medium">- - Inferred</span>
              <span className="text-slate-500 font-medium">· · Candidate</span>
            </div>
          </div>

          <div className="sm:hidden text-[11px] text-slate-500 mb-2">
            Swipe graph horizontally to inspect all columns →
          </div>
          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 1010 520"
              className="w-full min-w-[780px] h-auto select-none"
              role="img"
              aria-label="Interactive Project to Material Impact Graph"
            >
              {/* Column Labels */}
              {[
                { x: 130, text: 'Government Projects' },
                { x: 375, text: 'Tenders' },
                { x: 640, text: 'Contractors / Listed' },
                { x: 880, text: 'Materials' },
              ].map((col) => (
                <text
                  key={col.text}
                  x={col.x}
                  y={28}
                  textAnchor="middle"
                  className="fill-slate-400 text-[11px] font-medium"
                >
                  {col.text}
                </text>
              ))}

              {/* Edges */}
              {visibleEdges.map((edge) => {
                const from = nodeMap.get(edge.from);
                const to = nodeMap.get(edge.to);
                if (!from || !to) return null;

                const isSelected = activeEdge?.id === edge.id && !selectedNodeId;
                const x1 = from.x + 88;
                const y1 = from.y;
                const x2 = to.x - 88;
                const y2 = to.y;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                const stroke = EDGE_COLOR[edge.status] || '#64748B';
                const dash =
                  edge.status === 'confirmed'
                    ? undefined
                    : edge.status === 'inferred'
                      ? '6 4'
                      : '2 4';

                return (
                  <g
                    key={edge.id}
                    onClick={() => {
                      setSelectedNodeId(null);
                      setSelectedEdgeId(edge.id);
                    }}
                    className="cursor-pointer"
                  >
                    <path
                      d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke="transparent"
                      strokeWidth="16"
                    />
                    <path
                      d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isSelected ? 3 : 1.75}
                      strokeDasharray={dash}
                      opacity={isSelected ? 1 : 0.78}
                    />
                    {isSelected && (
                      <g>
                        <rect
                          x={midX - 58}
                          y={midY - 10}
                          width="116"
                          height="20"
                          rx="4"
                          fill="#14213D"
                        />
                        <text
                          x={midX}
                          y={midY + 3.5}
                          textAnchor="middle"
                          className="fill-white text-[9.5px] font-mono"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {graphNodes.map((node) => {
                const style = NODE_COLORS[node.type];
                const isSelected = selectedNodeId === node.id;
                const isDark = node.type === 'project';
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x - 88}, ${node.y - 26})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      width="176"
                      height="52"
                      rx="8"
                      fill={style.fill}
                      stroke={isSelected ? '#0F5C45' : style.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.25}
                    />
                    <text
                      x="12"
                      y="22"
                      className={`text-[11px] font-semibold ${isDark ? 'fill-white' : 'fill-[#14213D]'}`}
                    >
                      {node.label.length > 24 ? `${node.label.slice(0, 23)}…` : node.label}
                    </text>
                    <text
                      x="12"
                      y="38"
                      className={`text-[10px] font-mono ${isDark ? 'fill-slate-300' : 'fill-slate-500'}`}
                    >
                      {node.sublabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Right Evidence Inspector */}
        <aside className="xl:col-span-4 bg-white border border-[#E3EAE6] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#14213D]">Evidence Inspector</h2>
            <p className="text-xs text-slate-500">Provenance, confidence, and source filing behind the selected link</p>
          </div>

          {activeNode ? (
            <div className="space-y-4">
              <div className="pb-3 border-b border-slate-100">
                <div className="text-xs text-slate-500">{NODE_COLORS[activeNode.type].label}</div>
                <div className="text-base font-semibold text-[#14213D] mt-0.5">{activeNode.label}</div>
                <div className="text-xs font-mono text-slate-600 mt-0.5">{activeNode.sublabel}</div>
              </div>
              <dl className="space-y-2 text-xs">
                {Object.entries(activeNode.meta).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-slate-500 capitalize">{k}</dt>
                    <dd className="font-mono text-[#14213D] text-right">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="pt-3 border-t border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-2">Connected Edges</div>
                <div className="space-y-2">
                  {graphEdges
                    .filter((e) => e.from === activeNode.id || e.to === activeNode.id)
                    .map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => {
                          setSelectedNodeId(null);
                          setSelectedEdgeId(e.id);
                        }}
                        className="w-full text-left p-2.5 rounded-lg border border-[#E3EAE6] hover:bg-slate-50 text-xs cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-medium text-[#14213D]">{e.label}</span>
                          <StatusLabel status={e.status} showIcon={false} />
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {nodeMap.get(e.from)?.label} → {nodeMap.get(e.to)?.label}
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          ) : activeEdge ? (
            <div className="space-y-4">
              <div className="pb-3 border-b border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#14213D]">{activeEdge.label}</span>
                  <StatusLabel status={activeEdge.status} />
                </div>
                <div className="text-sm font-medium text-[#14213D]">
                  {nodeMap.get(activeEdge.from)?.label} → {nodeMap.get(activeEdge.to)?.label}
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-[#E3EAE6] rounded-lg text-xs text-slate-700 leading-relaxed">
                "{activeEdge.evidence.excerpt}"
              </div>

              <dl className="space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Source Document</dt>
                  <dd className="font-mono text-[#14213D] truncate max-w-[200px]">{activeEdge.evidence.documentTitle}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Page Reference</dt>
                  <dd className="font-mono tabular-nums text-[#14213D]">p. {activeEdge.evidence.pageNo ?? '—'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Published / Checked</dt>
                  <dd className="font-mono tabular-nums text-[#14213D]">
                    {formatDateShort(activeEdge.evidence.publishedAt)} / {formatDateShort(activeEdge.evidence.checkedAt)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Extraction Method</dt>
                  <dd className="font-mono text-[#14213D]">{activeEdge.evidence.extractionMethod}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Confidence</dt>
                  <dd className="font-mono tabular-nums font-medium text-[#14213D]">
                    {(activeEdge.confidence * 100).toFixed(0)}%
                  </dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-slate-100">
                <ExternalPortalLink href={activeEdge.evidence.sourceUrl} label={`Open ${activeEdge.evidence.sourceName}`} className="text-xs" />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Select an edge or node on the graph to inspect its evidence.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
