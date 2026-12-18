import React, { useEffect, useMemo, useState } from 'react';
import * as d3 from 'd3';
import { Calendar, MessageCircleHeart, TrendingDown, TrendingUp } from 'lucide-react';
import { encourageCitizenMeetup } from '../sim/engine';
import {
  Citizen,
  FriendshipEntry,
  FriendshipHistoryPoint,
  WorldState,
} from '../sim/types';

interface InteractionTimelineChartProps {
  world: WorldState;
  citizen: Citizen;
  pairedCitizenId: number | null;
  onSelectPairedCitizen: (id: number) => void;
  onJumpToCitizen: (id: number) => void;
  onWorldMutated?: () => void;
}

function formatDayTick(day: number): string {
  if (day <= 0) return 'Đầu';
  return `N${day}`;
}

export const InteractionTimelineChart: React.FC<InteractionTimelineChartProps> = ({
  world,
  citizen,
  pairedCitizenId,
  onSelectPairedCitizen,
  onJumpToCitizen,
  onWorldMutated,
}) => {
  const friendships = citizen.friendshipList || [];

  // Resolve active paired citizen from prop or default to closest connection
  const activeEntry: FriendshipEntry | null = useMemo(() => {
    if (friendships.length === 0) return null;
    if (pairedCitizenId !== null) {
      const found = friendships.find((f) => f.citizenId === pairedCitizenId);
      if (found) return found;
    }
    return friendships[0];
  }, [friendships, pairedCitizenId]);

  const pairedCitizen = activeEntry
    ? world.citizens.find((c) => c.id === activeEntry.citizenId) || null
    : null;

  // Build chronological points safely (falling back cleanly if an older entry has no history yet)
  const points: FriendshipHistoryPoint[] = useMemo(() => {
    if (!activeEntry) return [];
    if (Array.isArray(activeEntry.history) && activeEntry.history.length > 0) {
      return activeEntry.history;
    }
    const startAff = Math.max(0, Math.round(activeEntry.affinity * 0.4));
    return [
      {
        day: activeEntry.lastInteractionDay <= 1 ? 0 : 1,
        affinity: startAff,
        delta: startAff,
        interactions: Math.max(1, Math.round(activeEntry.interactions * 0.4)),
        relationTag: activeEntry.relationTag,
        eventLabel: 'Lần đầu làm quen tại thung lũng',
      },
      {
        day: Math.max(1, activeEntry.lastInteractionDay),
        affinity: activeEntry.affinity,
        delta: activeEntry.affinity - startAff,
        interactions: activeEntry.interactions,
        relationTag: activeEntry.relationTag,
        eventLabel: 'Tương tác gần nhất',
      },
    ];
  }, [activeEntry]);

  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, points.length - 1));

  useEffect(() => {
    setActiveIndex(Math.max(0, points.length - 1));
  }, [citizen.id, activeEntry?.citizenId, points.length]);

  const selectedPoint = points[Math.min(activeIndex, Math.max(0, points.length - 1))] || null;

  // Compute D3 scales & SVG geometry
  const width = 344;
  const height = 148;
  const margin = { top: 14, right: 14, bottom: 24, left: 32 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  const chartCalc = useMemo(() => {
    if (points.length === 0) return null;

    // Use index-based xScale when multiple events happen on the same day so every milestone is clickable & legible
    const xScale = d3
      .scaleLinear()
      .domain([0, Math.max(1, points.length - 1)])
      .range([0, innerW]);

    const minAff = Math.min(0, ...points.map((p) => p.affinity)) - 10;
    const maxAff = Math.max(20, ...points.map((p) => p.affinity)) + 10;
    const yMin = Math.max(-100, Math.floor(minAff / 10) * 10);
    const yMax = Math.min(100, Math.ceil(maxAff / 10) * 10);

    const yScale = d3.scaleLinear().domain([yMin, yMax]).range([innerH, 0]);

    const lineGen = d3
      .line<FriendshipHistoryPoint>()
      .x((_, i) => xScale(points.length === 1 ? 0.5 : i))
      .y((d) => yScale(d.affinity))
      .curve(d3.curveMonotoneX);

    const areaGen = d3
      .area<FriendshipHistoryPoint>()
      .x((_, i) => xScale(points.length === 1 ? 0.5 : i))
      .y0(yScale(Math.max(yMin, Math.min(yMax, 0))))
      .y1((d) => yScale(d.affinity))
      .curve(d3.curveMonotoneX);

    const yTicks = yScale.ticks(4);
    const zeroY = yMin <= 0 && yMax >= 0 ? yScale(0) : null;

    const plotted = points.map((p, idx) => ({
      ...p,
      idx,
      cx: xScale(points.length === 1 ? 0.5 : idx),
      cy: yScale(p.affinity),
    }));

    return {
      linePath: lineGen(points) || '',
      areaPath: areaGen(points) || '',
      yTicks,
      yScale,
      zeroY,
      plotted,
    };
  }, [points, innerW, innerH]);

  if (!activeEntry || !chartCalc) {
    return (
      <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
          <Calendar className="h-3.5 w-3.5 text-[#247a50] dark:text-[#72dfa6]" />
          <span>Mốc thời gian lịch sử tương tác</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[#5c7065] dark:text-[#98b2a4]">
          Chưa có lịch sử tương tác giữa {citizen.name} và cư dân khác. Hãy chờ họ trò chuyện hoặc tạo cuộc gặp gỡ trên sơ đồ mạng lưới.
        </p>
      </section>
    );
  }

  const firstAff = points[0]?.affinity ?? 0;
  const latestAff = points[points.length - 1]?.affinity ?? activeEntry.affinity;
  const netDelta = latestAff - firstAff;
  const isWarm = latestAff >= 0;
  const strokeHex = isWarm ? '#247a50' : '#c75238';
  const darkStrokeHex = isWarm ? '#6de0a3' : '#f0937e';

  const handleSparkInteraction = () => {
    if (!pairedCitizen) return;
    const res = encourageCitizenMeetup(world, citizen.id, pairedCitizen.id);
    if (res.ok) {
      onWorldMutated?.();
    }
  };

  return (
    <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
      {/* Header + Pair Selector */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#247a50] dark:text-[#72dfa6]" />
          <span className="truncate">Lịch sử tương tác qua các ngày</span>
        </div>

        <select
          aria-label="Chọn cư dân thứ hai để xem lịch sử tương tác"
          value={activeEntry.citizenId}
          onChange={(e) => onSelectPairedCitizen(Number(e.target.value))}
          className="max-w-[146px] truncate rounded-lg border border-[#cfdcd1] bg-[#f7faf7] px-2 py-1 text-[11px] font-semibold text-[#17231d] focus:border-[#247a50] focus:outline-none dark:border-[#2d4539] dark:bg-[#101e18] dark:text-[#e8f4ee]"
        >
          {friendships.map((f) => (
            <option key={f.citizenId} value={f.citizenId}>
              {f.citizenName} ({f.interactions} lần)
            </option>
          ))}
        </select>
      </div>

      {/* Clean unboxed pair summary line */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[#e8efe8] pb-2 text-[11px] dark:border-[#24382e]">
        <div className="min-w-0 truncate text-[#475d51] dark:text-[#aac3b5]">
          <span className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">{citizen.name}</span>
          <span aria-hidden="true"> ↔ </span>
          {pairedCitizen ? (
            <button
              type="button"
              onClick={() => onJumpToCitizen(pairedCitizen.id)}
              className="font-semibold text-[#1f6e45] hover:underline dark:text-[#78e0aa]"
            >
              {pairedCitizen.name}
            </button>
          ) : (
            <span className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              {activeEntry.citizenName}
            </span>
          )}
          <span aria-hidden="true"> · </span>
          <span>{activeEntry.relationTag}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1 font-mono-tabular text-[11px] font-semibold">
          {netDelta >= 0 ? (
            <TrendingUp className="h-3 w-3 text-[#217a4d] dark:text-[#74e0a8]" />
          ) : (
            <TrendingDown className="h-3 w-3 text-[#b84836] dark:text-[#f2998a]" />
          )}
          <span
            className={
              isWarm
                ? 'text-[#1e6a44] dark:text-[#78e0aa]'
                : 'text-[#a84434] dark:text-[#f09a8b]'
            }
          >
            {latestAff > 0 ? `+${latestAff}` : latestAff}
          </span>
          <span className="font-normal text-[#61756a] dark:text-[#92aea0]">
            ({netDelta >= 0 ? `+${netDelta}` : netDelta} từ {formatDayTick(points[0].day)})
          </span>
        </div>
      </div>

      {/* D3 Timeline SVG */}
      <div className="mt-2.5 overflow-hidden rounded-lg border border-[#e3ece4] bg-[#f8fbf8] px-1 pt-1 dark:border-[#24382e] dark:bg-[#101c17]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="block h-[148px] w-full select-none"
          role="img"
          aria-label={`Biểu đồ mốc thời gian tương tác giữa ${citizen.name} và ${activeEntry.citizenName}`}
        >
          <defs>
            <linearGradient id={`affinity-grad-${citizen.id}-${activeEntry.citizenId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeHex} stopOpacity="0.24" />
              <stop offset="100%" stopColor={strokeHex} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <g transform={`translate(${margin.left}, ${margin.top})`}>
            {/* Horizontal grid lines + Y ticks */}
            {chartCalc.yTicks.map((tick) => {
              const y = chartCalc.yScale(tick);
              return (
                <g key={tick}>
                  <line
                    x1={0}
                    x2={innerW}
                    y1={y}
                    y2={y}
                    className="stroke-[#e2ebe3] dark:stroke-[#22352c]"
                    strokeWidth={1}
                    strokeDasharray={tick === 0 ? undefined : '2 3'}
                  />
                  <text
                    x={-6}
                    y={y}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className="font-mono-tabular fill-[#607469] text-[9px] dark:fill-[#8ca89a]"
                  >
                    {tick > 0 ? `+${tick}` : tick}
                  </text>
                </g>
              );
            })}

            {/* Distinct zero baseline if both positive and negative exist */}
            {chartCalc.zeroY !== null && (
              <line
                x1={0}
                x2={innerW}
                y1={chartCalc.zeroY}
                y2={chartCalc.zeroY}
                className="stroke-[#a9beb0] dark:stroke-[#3b594b]"
                strokeWidth={1.1}
                strokeDasharray="3 2"
              />
            )}

            {/* Area fill under trajectory */}
            <path
              d={chartCalc.areaPath}
              fill={`url(#affinity-grad-${citizen.id}-${activeEntry.citizenId})`}
            />

            {/* Main trajectory line */}
            <path
              d={chartCalc.linePath}
              fill="none"
              stroke={strokeHex}
              className="dark:hidden"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d={chartCalc.linePath}
              fill="none"
              stroke={darkStrokeHex}
              className="hidden dark:inline"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Selected vertical guideline */}
            {chartCalc.plotted[activeIndex] && (
              <line
                x1={chartCalc.plotted[activeIndex].cx}
                x2={chartCalc.plotted[activeIndex].cx}
                y1={0}
                y2={innerH}
                className="stroke-[#247a50]/35 dark:stroke-[#78e0aa]/35"
                strokeWidth={1}
                strokeDasharray="2 2"
              />
            )}

            {/* Interactive Milestone Nodes + X-axis day ticks */}
            {chartCalc.plotted.map((pt) => {
              const isSelected = pt.idx === activeIndex;
              const isDrop = pt.delta < 0;
              const dotColor = isDrop ? '#c75238' : '#247a50';
              const showLabel =
                chartCalc.plotted.length <= 6 ||
                pt.idx === 0 ||
                pt.idx === chartCalc.plotted.length - 1 ||
                isSelected ||
                pt.idx % Math.ceil(chartCalc.plotted.length / 5) === 0;

              return (
                <g key={`${pt.day}-${pt.idx}`}>
                  {isSelected && (
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={7.5}
                      fill={dotColor}
                      opacity={0.2}
                    />
                  )}
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={isSelected ? 4.4 : 3.2}
                    fill={dotColor}
                    className="cursor-pointer stroke-[#ffffff] transition-all duration-150 dark:stroke-[#101c17]"
                    strokeWidth={1.5}
                    onMouseEnter={() => setActiveIndex(pt.idx)}
                    onClick={() => setActiveIndex(pt.idx)}
                  />
                  {/* Generous invisible hit circle for easy clicking */}
                  <circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={11}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveIndex(pt.idx)}
                    onClick={() => setActiveIndex(pt.idx)}
                  />
                  {showLabel && (
                    <text
                      x={pt.cx}
                      y={innerH + 13}
                      textAnchor="middle"
                      className={`font-mono-tabular text-[9px] ${
                        isSelected
                          ? 'fill-[#17231d] font-bold dark:fill-[#f2f8f4]'
                          : 'fill-[#607469] dark:fill-[#8ca89a]'
                      }`}
                    >
                      {formatDayTick(pt.day)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Selected Milestone Detail Strip + Quick Meetup Action */}
      {selectedPoint && (
        <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 text-[#17231d] dark:text-[#f0f7f3]">
              <span className="font-mono-tabular font-semibold">
                {selectedPoint.day <= 0 ? 'Giai đoạn đầu' : `Ngày ${selectedPoint.day}`}
              </span>
              <span aria-hidden="true" className="text-[#789083]">
                ·
              </span>
              <span className="font-mono-tabular font-semibold text-[#1e6a44] dark:text-[#78e0aa]">
                Thân thiết {selectedPoint.affinity > 0 ? `+${selectedPoint.affinity}` : selectedPoint.affinity}
              </span>
              {selectedPoint.delta !== 0 && (
                <span
                  className={`font-mono-tabular text-[10.5px] font-semibold ${
                    selectedPoint.delta > 0
                      ? 'text-[#247a50] dark:text-[#74e0a8]'
                      : 'text-[#b84836] dark:text-[#f2998a]'
                  }`}
                >
                  ({selectedPoint.delta > 0 ? `+${selectedPoint.delta}` : selectedPoint.delta})
                </span>
              )}
              <span aria-hidden="true" className="text-[#789083]">
                ·
              </span>
              <span className="font-mono-tabular text-[#55695e] dark:text-[#9cb7a8]">
                Lần thứ {selectedPoint.interactions}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[#475d51] dark:text-[#b4cabe]">
              {selectedPoint.eventLabel}
            </p>
          </div>

          {pairedCitizen && (
            <button
              type="button"
              onClick={handleSparkInteraction}
              title={`Tạo thêm cuộc trò chuyện giữa ${citizen.name} và ${pairedCitizen.name}`}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#b9d7c5] bg-[#edf8f1] px-2 py-1.5 text-[10.5px] font-semibold text-[#1b643f] transition-colors hover:bg-[#def2e6] dark:border-[#2f5b45] dark:bg-[#142c20] dark:text-[#7ce0ab] dark:hover:bg-[#1b3a2b]"
            >
              <MessageCircleHeart className="h-3 w-3 shrink-0" />
              <span>Gặp gỡ thêm</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
};
