import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Crosshair, MessageCircleHeart, X } from 'lucide-react';
import { encourageCitizenMeetup } from '../sim/engine';
import { Citizen, FriendshipRelationTag, WorldState } from '../sim/types';

interface RelationshipNetworkGraphProps {
  world: WorldState;
  selectedCitizen: Citizen;
  onSelectCitizen: (id: number) => void;
  onWorldMutated?: () => void;
  onInspectPartner?: (partnerId: number) => void;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: number;
  name: string;
  shortName: string;
  job: string;
  age: number;
  activity: string;
  isSelected: boolean;
  isDirectFriend: boolean;
  degree: number;
  outfit: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  id: string;
  source: number | GraphNode;
  target: number | GraphNode;
  interactions: number;
  affinity: number;
  relationTag: FriendshipRelationTag;
  touchesSelected: boolean;
}

type InspectedTarget =
  | { kind: 'node'; citizenId: number }
  | { kind: 'link'; linkId: string; sourceId: number; targetId: number }
  | null;

interface GraphRuntimeRefs {
  nodes: GraphNode[];
  links: GraphLink[];
  nodeSel: d3.Selection<SVGGElement, GraphNode, SVGGElement, unknown> | null;
  linkSel: d3.Selection<SVGLineElement, GraphLink, SVGGElement, unknown> | null;
  effectG: d3.Selection<SVGGElement, unknown, null, undefined> | null;
  simulation: d3.Simulation<GraphNode, GraphLink> | null;
  scope: 'ego' | 'community';
  isDark: boolean;
}

const RELATION_EDGE_STYLE: Record<
  FriendshipRelationTag,
  { stroke: string; dashed?: boolean; label: string }
> = {
  'Bạn đời': { stroke: '#d64c63', label: 'Bạn đời / Tình cảm' },
  'Người yêu': { stroke: '#e06377', label: 'Người yêu' },
  'Gia đình': { stroke: '#c7851c', label: 'Gia đình' },
  'Bạn thân': { stroke: '#247a50', label: 'Bạn thân' },
  'Đồng nghiệp': { stroke: '#237a94', label: 'Đồng nghiệp' },
  'Quen biết': { stroke: '#7b9487', label: 'Quen biết' },
  'Bất đồng': { stroke: '#c75238', dashed: true, label: 'Bất đồng' },
};

function getShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return fullName.slice(0, 7);
  return parts[parts.length - 1];
}

function getEndpointId(endpoint: number | GraphNode): number {
  return typeof endpoint === 'number' ? endpoint : endpoint.id;
}

function getBaseStrokeWidth(interactions: number): number {
  return Math.max(1.3, Math.min(4.6, 1.15 + Math.sqrt(interactions) * 0.85));
}

export const RelationshipNetworkGraph: React.FC<RelationshipNetworkGraphProps> = ({
  world,
  selectedCitizen,
  onSelectCitizen,
  onWorldMutated,
  onInspectPartner,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const runtimeRef = useRef<GraphRuntimeRefs>({
    nodes: [],
    links: [],
    nodeSel: null,
    linkSel: null,
    effectG: null,
    simulation: null,
    scope: 'ego',
    isDark: false,
  });

  const [scope, setScope] = useState<'ego' | 'community'>('ego');
  const [inspected, setInspected] = useState<InspectedTarget>(null);
  const [hoveredInfo, setHoveredInfo] = useState<{
    title: string;
    detail: string;
  } | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setInspected(null);
    setHoveredInfo(null);
    setActionNotice(null);
  }, [selectedCitizen.id, scope]);

  useEffect(() => {
    if (!onInspectPartner || !inspected) return;
    if (inspected.kind === 'node' && inspected.citizenId !== selectedCitizen.id) {
      onInspectPartner(inspected.citizenId);
    } else if (inspected.kind === 'link') {
      if (inspected.sourceId === selectedCitizen.id) {
        onInspectPartner(inspected.targetId);
      } else if (inspected.targetId === selectedCitizen.id) {
        onInspectPartner(inspected.sourceId);
      }
    }
  }, [inspected, onInspectPartner, selectedCitizen.id]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Build deduplicated nodes and undirected edges from every citizen's friendshipList
  const graphData = useMemo(() => {
    const livingById = new Map<number, Citizen>();
    for (const c of world.citizens) {
      livingById.set(c.id, c);
    }

    const directIds = new Set<number>([selectedCitizen.id]);
    for (const f of selectedCitizen.friendshipList || []) {
      if (livingById.has(f.citizenId)) {
        directIds.add(f.citizenId);
      }
    }

    const activeCitizens =
      scope === 'community'
        ? world.citizens
        : world.citizens.filter((c) => directIds.has(c.id));

    const activeSet = new Set(activeCitizens.map((c) => c.id));
    const edgeMap = new Map<string, GraphLink>();

    for (const c of activeCitizens) {
      for (const f of c.friendshipList || []) {
        if (!activeSet.has(f.citizenId) || f.citizenId === c.id) continue;
        const lo = Math.min(c.id, f.citizenId);
        const hi = Math.max(c.id, f.citizenId);
        const key = `${lo}-${hi}`;
        const prev = edgeMap.get(key);
        if (!prev || f.interactions > prev.interactions) {
          edgeMap.set(key, {
            id: key,
            source: lo,
            target: hi,
            interactions: Math.max(1, f.interactions),
            affinity: f.affinity,
            relationTag: f.relationTag,
            touchesSelected: lo === selectedCitizen.id || hi === selectedCitizen.id,
          });
        }
      }
    }

    const links = Array.from(edgeMap.values());
    const degreeCount = new Map<number, number>();
    for (const l of links) {
      const sId = getEndpointId(l.source);
      const tId = getEndpointId(l.target);
      degreeCount.set(sId, (degreeCount.get(sId) || 0) + 1);
      degreeCount.set(tId, (degreeCount.get(tId) || 0) + 1);
    }

    const nodes: GraphNode[] = activeCitizens.map((c) => ({
      id: c.id,
      name: c.name,
      shortName: getShortName(c.name),
      job: c.job,
      age: c.age,
      activity: c.activity,
      isSelected: c.id === selectedCitizen.id,
      isDirectFriend: directIds.has(c.id),
      degree: degreeCount.get(c.id) || 0,
      outfit: c.outfit || '#247a50',
    }));

    return { nodes, links };
  }, [world.citizens, selectedCitizen.id, selectedCitizen.friendshipList, scope]);

  // Fingerprint so D3 simulation only rebuilds when topology or selected citizen changes
  const topologyKey = useMemo(() => {
    const nKey = graphData.nodes.map((n) => n.id).join(',');
    const lKey = graphData.links
      .map((l) => `${l.id}:${l.interactions}:${l.relationTag}`)
      .join('|');
    return `${scope}#${selectedCitizen.id}#${nKey}#${lKey}`;
  }, [graphData, scope, selectedCitizen.id]);

  // Trigger SVG ripple + edge signal pulse animations imperatively without tearing down layout
  const triggerNodePulse = useCallback((citizenId: number, accentColor?: string) => {
    const rt = runtimeRef.current;
    if (!rt.effectG || !rt.nodeSel) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const targetNode = rt.nodes.find((n) => n.id === citizenId);
    if (!targetNode || targetNode.x == null || targetNode.y == null) return;

    const cx = targetNode.x;
    const cy = targetNode.y;
    const color = accentColor || (rt.isDark ? '#6de0a3' : '#247a50');

    if (prefersReduced) return;

    // 1. Expanding dual concentric ripple rings from clicked node
    [0, 110].forEach((delayMs, idx) => {
      rt.effectG!
        .append('circle')
        .attr('cx', cx)
        .attr('cy', cy)
        .attr('r', targetNode.isSelected ? 14 : 10)
        .attr('fill', 'none')
        .attr('stroke', color)
        .attr('stroke-width', idx === 0 ? 2.2 : 1.3)
        .attr('opacity', idx === 0 ? 0.82 : 0.55)
        .attr('pointer-events', 'none')
        .transition()
        .delay(delayMs)
        .duration(500)
        .ease(d3.easeCubicOut)
        .attr('r', idx === 0 ? 34 : 44)
        .attr('opacity', 0)
        .remove();
    });

    // 2. Elastic spring pop on clicked node visual wrapper
    rt.nodeSel
      .filter((d) => d.id === citizenId)
      .select<SVGGElement>('.node-visual')
      .interrupt()
      .transition()
      .duration(140)
      .ease(d3.easeCubicOut)
      .attr('transform', 'scale(1.24)')
      .transition()
      .duration(260)
      .ease(d3.easeBackOut.overshoot(1.6))
      .attr('transform', 'scale(1.1)');

    // 3. Signal pulses gliding smoothly from clicked node along each incident edge
    const connectedLinks = rt.links.filter(
      (l) => getEndpointId(l.source) === citizenId || getEndpointId(l.target) === citizenId
    );

    connectedLinks.forEach((l, i) => {
      const sNode = l.source as GraphNode;
      const tNode = l.target as GraphNode;
      if (sNode.x == null || sNode.y == null || tNode.x == null || tNode.y == null) return;
      const fromX = sNode.id === citizenId ? sNode.x : tNode.x;
      const fromY = sNode.id === citizenId ? sNode.y : tNode.y;
      const toX = sNode.id === citizenId ? tNode.x : sNode.x;
      const toY = sNode.id === citizenId ? tNode.y : sNode.y;
      const edgeColor = RELATION_EDGE_STYLE[l.relationTag]?.stroke || color;

      rt.effectG!
        .append('circle')
        .attr('cx', fromX)
        .attr('cy', fromY)
        .attr('r', 3.4)
        .attr('fill', edgeColor)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1)
        .attr('opacity', 0.95)
        .attr('pointer-events', 'none')
        .transition()
        .delay(Math.min(180, i * 28))
        .duration(480)
        .ease(d3.easeCubicInOut)
        .attr('cx', toX)
        .attr('cy', toY)
        .attr('r', 2.2)
        .attr('opacity', 0.15)
        .remove();
    });

    // Soft physical nudge so neighbors respond organically
    if (rt.simulation) {
      rt.simulation.alpha(0.14).restart();
    }
  }, []);

  const triggerLinkPulse = useCallback((sourceId: number, targetId: number, strokeColor?: string) => {
    const rt = runtimeRef.current;
    if (!rt.effectG) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const a = rt.nodes.find((n) => n.id === sourceId);
    const b = rt.nodes.find((n) => n.id === targetId);
    if (!a || !b || a.x == null || a.y == null || b.x == null || b.y == null) return;

    const color = strokeColor || (rt.isDark ? '#6de0a3' : '#247a50');
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;

    // Twin orbs converging at midpoint + gentle burst
    [
      { x: a.x, y: a.y },
      { x: b.x, y: b.y },
    ].forEach((pt) => {
      rt.effectG!
        .append('circle')
        .attr('cx', pt.x)
        .attr('cy', pt.y)
        .attr('r', 3.6)
        .attr('fill', color)
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 1)
        .attr('opacity', 0.96)
        .attr('pointer-events', 'none')
        .transition()
        .duration(420)
        .ease(d3.easeCubicInOut)
        .attr('cx', midX)
        .attr('cy', midY)
        .attr('r', 2.2)
        .attr('opacity', 0)
        .remove();
    });

    rt.effectG
      .append('circle')
      .attr('cx', midX)
      .attr('cy', midY)
      .attr('r', 4)
      .attr('fill', 'none')
      .attr('stroke', color)
      .attr('stroke-width', 2)
      .attr('opacity', 0)
      .attr('pointer-events', 'none')
      .transition()
      .delay(360)
      .duration(360)
      .ease(d3.easeCubicOut)
      .attr('r', 20)
      .attr('opacity', 0.75)
      .transition()
      .duration(180)
      .attr('opacity', 0)
      .remove();
  }, []);

  // Build D3 force graph when topology changes
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const width = 360;
    const height = 276;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    if (graphData.nodes.length === 0) return;

    const nodes: GraphNode[] = graphData.nodes.map((n) => ({
      ...n,
      x: n.isSelected ? width / 2 : width / 2 + Math.cos(n.id * 1.7) * 84,
      y: n.isSelected ? height / 2 : height / 2 + Math.sin(n.id * 1.7) * 76,
    }));
    const links: GraphLink[] = graphData.links.map((l) => ({ ...l }));

    const isDark = document.documentElement.classList.contains('dark');
    const textColor = isDark ? '#e6f2ec' : '#18261f';
    const subtleStroke = isDark ? '#1a2d25' : '#ffffff';

    // Click empty background to clear inspected node/edge focus
    svg
      .append('rect')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', 'transparent')
      .on('click', () => {
        setInspected(null);
      });

    const rootG = svg.append('g');

    // Subtle concentric guide rings around center
    const guideG = rootG
      .append('g')
      .attr('opacity', isDark ? 0.14 : 0.16)
      .attr('pointer-events', 'none');
    [52, 98].forEach((r) => {
      guideG
        .append('circle')
        .attr('cx', width / 2)
        .attr('cy', height / 2)
        .attr('r', r)
        .attr('fill', 'none')
        .attr('stroke', isDark ? '#6de0a3' : '#247a50')
        .attr('stroke-dasharray', '3 4')
        .attr('stroke-width', 1);
    });

    const linkGroup = rootG.append('g').attr('stroke-linecap', 'round');

    // Invisible wide hit-area lines + visible styled lines wrapped in link pairs
    const linkSel = linkGroup
      .selectAll<SVGLineElement, GraphLink>('line.visible-link')
      .data(links)
      .join('line')
      .attr('class', 'visible-link')
      .attr('stroke', (d) => RELATION_EDGE_STYLE[d.relationTag]?.stroke || '#7b9487')
      .attr('stroke-width', (d) => getBaseStrokeWidth(d.interactions))
      .attr('stroke-opacity', (d) =>
        scope === 'community' ? (d.touchesSelected ? 0.9 : 0.42) : 0.84
      )
      .attr('stroke-dasharray', (d) =>
        RELATION_EDGE_STYLE[d.relationTag]?.dashed ? '4 3' : null
      )
      .style('cursor', 'pointer');

    const linkHitSel = linkGroup
      .selectAll<SVGLineElement, GraphLink>('line.hit-link')
      .data(links)
      .join('line')
      .attr('class', 'hit-link')
      .attr('stroke', 'transparent')
      .attr('stroke-width', 11)
      .style('cursor', 'pointer')
      .on('mouseenter', (_ev, d) => {
        const sNode = d.source as GraphNode;
        const tNode = d.target as GraphNode;
        const sign = d.affinity > 0 ? '+' : '';
        setHoveredInfo({
          title: `${sNode.name} ↔ ${tNode.name}`,
          detail: `${d.relationTag} · ${d.interactions} lần tương tác · Thân thiết ${sign}${d.affinity}`,
        });
      })
      .on('mouseleave', () => setHoveredInfo(null))
      .on('click', (ev, d) => {
        ev.stopPropagation();
        const sId = getEndpointId(d.source);
        const tId = getEndpointId(d.target);
        setInspected({ kind: 'link', linkId: d.id, sourceId: sId, targetId: tId });
        triggerLinkPulse(sId, tId, RELATION_EDGE_STYLE[d.relationTag]?.stroke);
      });

    // Dedicated layer for transient ripple rings & traveling signal pulses
    const effectG = rootG.append('g').attr('pointer-events', 'none');

    const nodeGroup = rootG.append('g');
    const nodeSel = nodeGroup
      .selectAll<SVGGElement, GraphNode>('g')
      .data(nodes)
      .join('g')
      .style('cursor', 'pointer');

    // Inner visual wrapper so D3 scale pops never overwrite outer translate(x,y)
    const visualG = nodeSel.append('g').attr('class', 'node-visual');

    // Active inspection dashed focus halo (hidden until node is clicked)
    visualG
      .append('circle')
      .attr('class', 'inspect-halo')
      .attr('r', (d) => (d.isSelected ? 22 : 16.5))
      .attr('fill', 'none')
      .attr('stroke', isDark ? '#78e0aa' : '#1f7046')
      .attr('stroke-width', 1.8)
      .attr('stroke-dasharray', '3 2.5')
      .attr('opacity', 0)
      .attr('pointer-events', 'none');

    // Outer highlight ring for currently viewed citizen
    visualG
      .filter((d) => d.isSelected)
      .append('circle')
      .attr('r', 18)
      .attr('fill', isDark ? 'rgba(109, 224, 163, 0.16)' : 'rgba(36, 122, 80, 0.13)')
      .attr('stroke', isDark ? '#6de0a3' : '#247a50')
      .attr('stroke-width', 1.5);

    // Main node disc
    visualG
      .append('circle')
      .attr('class', 'node-disc')
      .attr('r', (d) => (d.isSelected ? 13 : d.isDirectFriend ? 10 : 8))
      .attr('fill', (d) =>
        d.isSelected ? (isDark ? '#34a871' : '#247a50') : d.outfit
      )
      .attr('fill-opacity', (d) =>
        scope === 'community' && !d.isDirectFriend ? 0.74 : 0.96
      )
      .attr('stroke', subtleStroke)
      .attr('stroke-width', (d) => (d.isSelected ? 2.2 : 1.6));

    // Compact initial inside circle
    visualG
      .append('text')
      .text((d) => d.shortName.slice(0, 1).toUpperCase())
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('font-size', (d) => (d.isSelected ? '10px' : '8.5px'))
      .attr('font-weight', '700')
      .attr('fill', '#ffffff')
      .attr('pointer-events', 'none');

    // Clean legible name label underneath node
    nodeSel
      .append('text')
      .attr('class', 'node-label')
      .text((d) => d.shortName)
      .attr('text-anchor', 'middle')
      .attr('dy', (d) => (d.isSelected ? 26 : 20.5))
      .attr('font-size', (d) => (d.isSelected ? '10.5px' : '9.5px'))
      .attr('font-weight', (d) => (d.isSelected ? '700' : '500'))
      .attr('fill', textColor)
      .attr('opacity', (d) => (scope === 'community' && !d.isDirectFriend ? 0.78 : 1))
      .attr('pointer-events', 'none');

    let dragMoved = false;

    nodeSel
      .on('mouseenter', (_ev, d) => {
        setHoveredInfo({
          title: `${d.name} (${d.age}t · ${d.job})`,
          detail: d.isSelected
            ? `Cư dân đang chọn · ${d.degree} kết nối · Bấm để làm nổi bật`
            : `Bấm để tương tác & soi kết nối · Bấm đúp để xem hồ sơ`,
        });
      })
      .on('mouseleave', () => setHoveredInfo(null))
      .on('click', (ev, d) => {
        ev.stopPropagation();
        if (dragMoved) {
          dragMoved = false;
          return;
        }
        setInspected((prev) =>
          prev?.kind === 'node' && prev.citizenId === d.id
            ? null
            : { kind: 'node', citizenId: d.id }
        );
        triggerNodePulse(d.id, d.isSelected ? undefined : d.outfit);
      })
      .on('dblclick', (ev, d) => {
        ev.stopPropagation();
        if (!d.isSelected) {
          onSelectCitizen(d.id);
        }
      });

    const simulation = d3
      .forceSimulation<GraphNode>(nodes)
      .force(
        'link',
        d3
          .forceLink<GraphNode, GraphLink>(links)
          .id((d) => d.id)
          .distance((d) => {
            const base = scope === 'community' ? 68 : 78;
            const bonus = Math.min(26, Math.sqrt(d.interactions) * 6);
            return Math.max(44, base - bonus);
          })
          .strength((d) => (d.touchesSelected ? 0.8 : 0.42))
      )
      .force('charge', d3.forceManyBody().strength(scope === 'community' ? -155 : -240))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(0.08))
      .force('y', d3.forceY(height / 2).strength(0.08))
      .force(
        'collision',
        d3.forceCollide<GraphNode>().radius((d) => (d.isSelected ? 27 : 21))
      );

    const dragBehavior = d3
      .drag<SVGGElement, GraphNode>()
      .on('start', (event, d) => {
        dragMoved = false;
        if (!event.active) simulation.alphaTarget(0.28).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on('drag', (event, d) => {
        dragMoved = true;
        d.fx = Math.max(22, Math.min(width - 22, event.x));
        d.fy = Math.max(22, Math.min(height - 26, event.y));
      })
      .on('end', (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeSel.call(dragBehavior);

    simulation.on('tick', () => {
      for (const n of nodes) {
        n.x = Math.max(24, Math.min(width - 24, n.x ?? width / 2));
        n.y = Math.max(22, Math.min(height - 28, n.y ?? height / 2));
      }

      linkSel
        .attr('x1', (d) => (d.source as GraphNode).x ?? width / 2)
        .attr('y1', (d) => (d.source as GraphNode).y ?? height / 2)
        .attr('x2', (d) => (d.target as GraphNode).x ?? width / 2)
        .attr('y2', (d) => (d.target as GraphNode).y ?? height / 2);

      linkHitSel
        .attr('x1', (d) => (d.source as GraphNode).x ?? width / 2)
        .attr('y1', (d) => (d.source as GraphNode).y ?? height / 2)
        .attr('x2', (d) => (d.target as GraphNode).x ?? width / 2)
        .attr('y2', (d) => (d.target as GraphNode).y ?? height / 2);

      nodeSel.attr('transform', (d) => `translate(${d.x ?? width / 2}, ${d.y ?? height / 2})`);
    });

    // Warm start slightly so layout settles cleanly right away
    for (let i = 0; i < 36; i++) {
      simulation.tick();
    }

    runtimeRef.current = {
      nodes,
      links,
      nodeSel,
      linkSel,
      effectG,
      simulation,
      scope,
      isDark,
    };

    return () => {
      simulation.stop();
      runtimeRef.current.simulation = null;
    };
  }, [topologyKey, onSelectCitizen, triggerNodePulse, triggerLinkPulse]);

  // Smoothly animate highlight/dim transitions when inspected node or edge changes
  useEffect(() => {
    const rt = runtimeRef.current;
    if (!rt.nodeSel || !rt.linkSel) return;

    const dur =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 220;

    if (!inspected) {
      rt.nodeSel
        .transition()
        .duration(dur)
        .attr('opacity', 1);
      rt.nodeSel
        .select<SVGGElement>('.node-visual')
        .transition()
        .duration(dur)
        .attr('transform', 'scale(1)');
      rt.nodeSel
        .select<SVGCircleElement>('.inspect-halo')
        .transition()
        .duration(dur)
        .attr('opacity', 0);
      rt.linkSel
        .transition()
        .duration(dur)
        .attr('stroke-opacity', (d) =>
          rt.scope === 'community' ? (d.touchesSelected ? 0.9 : 0.42) : 0.84
        )
        .attr('stroke-width', (d) => getBaseStrokeWidth(d.interactions));
      return;
    }

    if (inspected.kind === 'node') {
      const focusId = inspected.citizenId;
      const neighbors = new Set<number>([focusId]);
      for (const l of rt.links) {
        const sId = getEndpointId(l.source);
        const tId = getEndpointId(l.target);
        if (sId === focusId) neighbors.add(tId);
        if (tId === focusId) neighbors.add(sId);
      }

      rt.nodeSel
        .transition()
        .duration(dur)
        .attr('opacity', (d) => (neighbors.has(d.id) ? 1 : 0.24));

      rt.nodeSel
        .select<SVGGElement>('.node-visual')
        .transition()
        .duration(dur)
        .attr('transform', (d) =>
          d.id === focusId ? 'scale(1.12)' : neighbors.has(d.id) ? 'scale(1.03)' : 'scale(0.94)'
        );

      rt.nodeSel
        .select<SVGCircleElement>('.inspect-halo')
        .transition()
        .duration(dur)
        .attr('opacity', (d) => (d.id === focusId ? 0.95 : 0));

      rt.linkSel
        .transition()
        .duration(dur)
        .attr('stroke-opacity', (d) => {
          const touches =
            getEndpointId(d.source) === focusId || getEndpointId(d.target) === focusId;
          return touches ? 0.98 : 0.14;
        })
        .attr('stroke-width', (d) => {
          const touches =
            getEndpointId(d.source) === focusId || getEndpointId(d.target) === focusId;
          return touches
            ? getBaseStrokeWidth(d.interactions) + 1.1
            : Math.max(1, getBaseStrokeWidth(d.interactions) * 0.75);
        });
      return;
    }

    // Inspected specific link
    const { linkId, sourceId, targetId } = inspected;
    rt.nodeSel
      .transition()
      .duration(dur)
      .attr('opacity', (d) => (d.id === sourceId || d.id === targetId ? 1 : 0.24));

    rt.nodeSel
      .select<SVGGElement>('.node-visual')
      .transition()
      .duration(dur)
      .attr('transform', (d) =>
        d.id === sourceId || d.id === targetId ? 'scale(1.1)' : 'scale(0.95)'
      );

    rt.nodeSel
      .select<SVGCircleElement>('.inspect-halo')
      .transition()
      .duration(dur)
      .attr('opacity', (d) => (d.id === sourceId || d.id === targetId ? 0.85 : 0));

    rt.linkSel
      .transition()
      .duration(dur)
      .attr('stroke-opacity', (d) => (d.id === linkId ? 1 : 0.15))
      .attr('stroke-width', (d) =>
        d.id === linkId
          ? getBaseStrokeWidth(d.interactions) + 1.6
          : Math.max(1, getBaseStrokeWidth(d.interactions) * 0.75)
      );
  }, [inspected]);

  const handleSparkMeetup = (aId: number, bId: number, strokeColor?: string) => {
    const res = encourageCitizenMeetup(world, aId, bId);
    setActionNotice(res.message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setActionNotice(null);
    }, 3200);
    if (res.ok) {
      triggerLinkPulse(aId, bId, strokeColor);
      triggerNodePulse(bId, strokeColor);
      onWorldMutated?.();
    }
  };

  // Resolve inspected node or link details from live world state
  const inspectedNode =
    inspected?.kind === 'node'
      ? world.citizens.find((c) => c.id === inspected.citizenId) || null
      : null;
  const inspectedRelation =
    inspectedNode && inspectedNode.id !== selectedCitizen.id
      ? (selectedCitizen.friendshipList || []).find((f) => f.citizenId === inspectedNode.id) || null
      : null;
  const mutualFriendsCount = useMemo(() => {
    if (!inspectedNode || inspectedNode.id === selectedCitizen.id) return 0;
    const setA = new Set((selectedCitizen.friendshipList || []).map((f) => f.citizenId));
    let count = 0;
    for (const f of inspectedNode.friendshipList || []) {
      if (f.citizenId !== selectedCitizen.id && setA.has(f.citizenId)) {
        count += 1;
      }
    }
    return count;
  }, [inspectedNode, selectedCitizen]);

  const inspectedLinkDetails = useMemo(() => {
    if (inspected?.kind !== 'link') return null;
    const a = world.citizens.find((c) => c.id === inspected.sourceId);
    const b = world.citizens.find((c) => c.id === inspected.targetId);
    if (!a || !b) return null;
    const entry = (a.friendshipList || []).find((f) => f.citizenId === b.id);
    if (!entry) return null;
    return { a, b, entry };
  }, [inspected, world.citizens]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] text-[#55695e] dark:text-[#9cb7a8]">
          Bấm nút hoặc dây nối để tương tác · Kéo để sắp xếp
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-[#d6dfd5] bg-[#f4f7f4] p-0.5 dark:border-[#2a4035] dark:bg-[#101c17]">
          <button
            type="button"
            onClick={() => setScope('ego')}
            className={`whitespace-nowrap rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors ${
              scope === 'ego'
                ? 'bg-[#247a50] text-white'
                : 'text-[#42554a] hover:text-[#17231d] dark:text-[#aac2b4] dark:hover:text-[#edf6f1]'
            }`}
          >
            Vòng thân thiết
          </button>
          <button
            type="button"
            onClick={() => setScope('community')}
            className={`whitespace-nowrap rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors ${
              scope === 'community'
                ? 'bg-[#247a50] text-white'
                : 'text-[#42554a] hover:text-[#17231d] dark:text-[#aac2b4] dark:hover:text-[#edf6f1]'
            }`}
          >
            Cả cộng đồng
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-xl border border-[#dce6dd] bg-[#f8fbf8] dark:border-[#253b31] dark:bg-[#0f1c17]">
        <svg
          ref={svgRef}
          viewBox="0 0 360 276"
          className="block h-[276px] w-full select-none"
          role="img"
          aria-label={`Sơ đồ mạng lưới quan hệ cộng đồng của ${selectedCitizen.name}`}
        />

        {/* Direct Interactive Inspector Footer */}
        <div className="border-t border-[#e3ebe3] bg-[#ffffff]/95 px-3 py-2 text-[11px] dark:border-[#21352b] dark:bg-[#14231d]/95">
          {actionNotice && (
            <div className="mb-2 rounded-md border border-[#c5e0d0] bg-[#eff8f3] px-2.5 py-1.5 text-[10.5px] font-medium text-[#1b643f] dark:border-[#2a523e] dark:bg-[#11261c] dark:text-[#7ce0ab]">
              {actionNotice}
            </div>
          )}

          {inspectedNode ? (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    <span className="truncate">{inspectedNode.name}</span>
                    <span className="shrink-0 font-normal text-[#566a5f] dark:text-[#a4bdb0]">
                      · {inspectedNode.age}t · {inspectedNode.job}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[10.5px] text-[#4c6256] dark:text-[#a4bfb0]">
                    {inspectedNode.id === selectedCitizen.id ? (
                      <>
                        Trung tâm sơ đồ · {(selectedCitizen.friendshipList || []).length} mối quan hệ đang duy trì
                      </>
                    ) : inspectedRelation ? (
                      <>
                        {inspectedRelation.relationTag} · {inspectedRelation.interactions} lần tương tác · Thân thiết{' '}
                        {inspectedRelation.affinity > 0 ? `+${inspectedRelation.affinity}` : inspectedRelation.affinity}
                        {mutualFriendsCount > 0 ? ` · ${mutualFriendsCount} bạn chung` : ''}
                      </>
                    ) : (
                      <>
                        Chưa có tương tác trực tiếp với {selectedCitizen.name}
                        {mutualFriendsCount > 0 ? ` · ${mutualFriendsCount} bạn chung` : ''}
                      </>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[10.5px] text-[#5e7267] dark:text-[#96b1a3]">
                    Đang làm: {inspectedNode.activity}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspected(null)}
                  aria-label="Đóng bảng xem nhanh"
                  className="shrink-0 rounded-md p-1 text-[#5c7065] hover:bg-[#edf3ee] hover:text-[#17231d] dark:text-[#9cb7a8] dark:hover:bg-[#1d3228] dark:hover:text-[#f0f7f3]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {inspectedNode.id !== selectedCitizen.id && (
                <div className="flex items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      handleSparkMeetup(
                        selectedCitizen.id,
                        inspectedNode.id,
                        inspectedRelation
                          ? RELATION_EDGE_STYLE[inspectedRelation.relationTag]?.stroke
                          : '#247a50'
                      )
                    }
                    className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#b9d7c5] bg-[#edf8f1] px-2.5 py-1.5 text-[11px] font-semibold text-[#1b643f] transition-colors hover:bg-[#def2e6] dark:border-[#2f5b45] dark:bg-[#142c20] dark:text-[#7ce0ab] dark:hover:bg-[#1b3a2b]"
                  >
                    <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
                    <span>Gắn kết trò chuyện</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCitizen(inspectedNode.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[#247a50] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1c6340]"
                  >
                    <Crosshair className="h-3.5 w-3.5 shrink-0" />
                    <span>Xem hồ sơ 3D</span>
                  </button>
                </div>
              )}
            </div>
          ) : inspectedLinkDetails ? (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    <button
                      type="button"
                      onClick={() => onSelectCitizen(inspectedLinkDetails.a.id)}
                      className="hover:underline"
                    >
                      {inspectedLinkDetails.a.name}
                    </button>
                    <span className="text-[#5c7065] dark:text-[#98b2a4]">↔</span>
                    <button
                      type="button"
                      onClick={() => onSelectCitizen(inspectedLinkDetails.b.id)}
                      className="hover:underline"
                    >
                      {inspectedLinkDetails.b.name}
                    </button>
                  </div>
                  <div className="mt-0.5 font-mono-tabular text-[10.5px] text-[#4c6256] dark:text-[#a4bfb0]">
                    {inspectedLinkDetails.entry.relationTag} · {inspectedLinkDetails.entry.interactions} lần tương tác · Thân thiết{' '}
                    {inspectedLinkDetails.entry.affinity > 0
                      ? `+${inspectedLinkDetails.entry.affinity}`
                      : inspectedLinkDetails.entry.affinity}{' '}
                    · Gần nhất N{inspectedLinkDetails.entry.lastInteractionDay}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspected(null)}
                  aria-label="Đóng bảng xem liên kết"
                  className="shrink-0 rounded-md p-1 text-[#5c7065] hover:bg-[#edf3ee] hover:text-[#17231d] dark:text-[#9cb7a8] dark:hover:bg-[#1d3228] dark:hover:text-[#f0f7f3]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    handleSparkMeetup(
                      inspectedLinkDetails.a.id,
                      inspectedLinkDetails.b.id,
                      RELATION_EDGE_STYLE[inspectedLinkDetails.entry.relationTag]?.stroke
                    )
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[#b9d7c5] bg-[#edf8f1] px-2.5 py-1.5 text-[11px] font-semibold text-[#1b643f] transition-colors hover:bg-[#def2e6] dark:border-[#2f5b45] dark:bg-[#142c20] dark:text-[#7ce0ab] dark:hover:bg-[#1b3a2b]"
                >
                  <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
                  <span>Tạo cuộc gặp gỡ</span>
                </button>
              </div>
            </div>
          ) : hoveredInfo ? (
            <div className="flex flex-col">
              <span className="font-semibold text-[#17231d] dark:text-[#f0f7f3]">
                {hoveredInfo.title}
              </span>
              <span className="font-mono-tabular text-[10.5px] text-[#4e6357] dark:text-[#a4bfb0]">
                {hoveredInfo.detail}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-1.5 w-3 rounded-full bg-[#d64c63]" />
                Tình cảm
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-1.5 w-3 rounded-full bg-[#c7851c]" />
                Gia đình
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-1.5 w-3 rounded-full bg-[#247a50]" />
                Bạn thân
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-1.5 w-3 rounded-full bg-[#237a94]" />
                Đồng nghiệp
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-[#c75238]" />
                Bất đồng
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
