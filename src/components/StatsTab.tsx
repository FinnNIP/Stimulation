import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Heart, TrendingUp, Users } from 'lucide-react';
import { getAverageHappiness } from '../sim/engine';
import { StatsSample, WorldState } from '../sim/types';

interface StatsTabProps {
  world: WorldState;
  darkMode: boolean;
}

type NumericSampleKey = 'population' | 'happiness' | 'lawOrder' | 'harmony';

interface LineChartProps {
  id: string;
  title: string;
  subtitle: string;
  samples: StatsSample[];
  latestSeq: number;
  darkMode: boolean;
  strokeColor: string;
  fillStart: string;
  fillEnd: string;
  secondaryStroke?: string;
  secondaryLabel?: string;
  primaryLabel: string;
  unit: string;
  yMin?: number;
  yMax?: number;
  valueKey: NumericSampleKey;
  secondaryKey?: NumericSampleKey;
  integerTicks?: boolean;
}

const RealTimeD3Chart: React.FC<LineChartProps> = React.memo(({
  id,
  title,
  subtitle,
  samples,
  latestSeq,
  darkMode,
  strokeColor,
  fillStart,
  fillEnd,
  secondaryStroke,
  secondaryLabel,
  primaryLabel,
  unit,
  yMin,
  yMax,
  valueKey,
  secondaryKey,
  integerTicks,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const samplesRef = useRef<StatsSample[]>(samples);
  samplesRef.current = samples;
  const [hovered, setHovered] = useState<StatsSample | null>(null);

  useEffect(() => {
    const svgEl = svgRef.current;
    const data = samplesRef.current;
    if (!svgEl || data.length === 0) return;

    const width = 356;
    const height = 164;
    const margin = { top: 14, right: 14, bottom: 26, left: 36 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const gridColor = darkMode ? '#293e34' : '#e4ebe3';
    const axisTextColor = darkMode ? '#b2cabd' : '#53675c';
    const crosshairColor = darkMode ? '#658574' : '#9ab0a3';

    const defs = svg.append('defs');
    const gradId = `valley-grad-${id}`;
    const grad = defs
      .append('linearGradient')
      .attr('id', gradId)
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', fillStart).attr('stop-opacity', darkMode ? 0.34 : 0.28);
    grad.append('stop').attr('offset', '100%').attr('stop-color', fillEnd).attr('stop-opacity', 0.02);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3
      .scaleLinear()
      .domain([0, Math.max(1, data.length - 1)])
      .range([0, innerW]);

    let minY: number;
    let maxY: number;
    if (yMin !== undefined && yMax !== undefined) {
      minY = yMin;
      maxY = yMax;
    } else {
      const vals = data.map((d) => d[valueKey]);
      const rawMin = d3.min(vals) ?? 0;
      const rawMax = d3.max(vals) ?? 20;
      minY = Math.max(0, Math.floor(rawMin - 2));
      maxY = Math.ceil(rawMax + 3);
      if (maxY - minY < 4) maxY = minY + 4;
    }

    const yScale = d3.scaleLinear().domain([minY, maxY]).range([innerH, 0]);

    // Horizontal grid lines
    const yTicks = yScale.ticks(4);
    g.append('g')
      .selectAll('line')
      .data(yTicks)
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', gridColor)
      .attr('stroke-dasharray', '3,3')
      .attr('stroke-width', 1);

    // Y axis
    const yAxis = d3
      .axisLeft(yScale)
      .ticks(4)
      .tickSize(0)
      .tickPadding(7)
      .tickFormat((d) => (integerTicks ? `${Math.round(Number(d))}` : `${Number(d)}`));

    g.append('g')
      .call(yAxis)
      .call((sel) => sel.select('.domain').remove())
      .selectAll('text')
      .attr('fill', axisTextColor)
      .attr('font-size', '10px')
      .attr('font-family', 'JetBrains Mono, monospace');

    // X axis labels (first, middle, last)
    const tickIndices =
      data.length <= 2
        ? [0, data.length - 1]
        : [0, Math.floor((data.length - 1) / 2), data.length - 1];
    const xAxis = d3
      .axisBottom(xScale)
      .tickValues(tickIndices)
      .tickSize(0)
      .tickPadding(8)
      .tickFormat((idx) => {
        const s = data[Math.round(Number(idx))];
        return s ? s.label : '';
      });

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(xAxis)
      .call((sel) => sel.select('.domain').attr('stroke', gridColor))
      .selectAll('text')
      .attr('fill', axisTextColor)
      .attr('font-size', '9.5px')
      .attr('font-family', 'JetBrains Mono, monospace');

    // Area under primary line
    const areaGen = d3
      .area<StatsSample>()
      .x((_, i) => xScale(i))
      .y0(innerH)
      .y1((d) => yScale(d[valueKey]))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(data)
      .attr('fill', `url(#${gradId})`)
      .attr('d', areaGen);

    // Optional secondary reference curve (e.g. Law Order %)
    if (secondaryKey && secondaryStroke) {
      const secLine = d3
        .line<StatsSample>()
        .x((_, i) => xScale(i))
        .y((d) => yScale(d[secondaryKey]))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(data)
        .attr('fill', 'none')
        .attr('stroke', secondaryStroke)
        .attr('stroke-width', 1.6)
        .attr('stroke-dasharray', '4,3')
        .attr('d', secLine);
    }

    // Primary real-time line
    const lineGen = d3
      .line<StatsSample>()
      .x((_, i) => xScale(i))
      .y((d) => yScale(d[valueKey]))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', strokeColor)
      .attr('stroke-width', 2.4)
      .attr('stroke-linecap', 'round')
      .attr('d', lineGen);

    // Latest point dot
    const lastIdx = data.length - 1;
    const lastSample = data[lastIdx];
    g.append('circle')
      .attr('cx', xScale(lastIdx))
      .attr('cy', yScale(lastSample[valueKey]))
      .attr('r', 4)
      .attr('fill', strokeColor)
      .attr('stroke', darkMode ? '#14211b' : '#ffffff')
      .attr('stroke-width', 2);

    // Interactive hover guide + marker
    const guideLine = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerH)
      .attr('stroke', crosshairColor)
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '2,2')
      .style('opacity', 0);

    const hoverDot = g
      .append('circle')
      .attr('r', 4.5)
      .attr('fill', strokeColor)
      .attr('stroke', darkMode ? '#14211b' : '#ffffff')
      .attr('stroke-width', 2)
      .style('opacity', 0);

    g.append('rect')
      .attr('width', innerW)
      .attr('height', innerH)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('pointermove', (event: PointerEvent) => {
        const [mx] = d3.pointer(event);
        const rawIdx = xScale.invert(mx);
        const idx = Math.max(0, Math.min(data.length - 1, Math.round(rawIdx)));
        const pt = data[idx];
        if (!pt) return;
        guideLine.attr('x1', xScale(idx)).attr('x2', xScale(idx)).style('opacity', 1);
        hoverDot
          .attr('cx', xScale(idx))
          .attr('cy', yScale(pt[valueKey]))
          .style('opacity', 1);
        setHovered(pt);
      })
      .on('pointerleave', () => {
        guideLine.style('opacity', 0);
        hoverDot.style('opacity', 0);
        setHovered(null);
      });
  }, [
    id,
    samples.length,
    latestSeq,
    darkMode,
    strokeColor,
    fillStart,
    fillEnd,
    secondaryStroke,
    valueKey,
    secondaryKey,
    yMin,
    yMax,
    integerTicks,
  ]);

  const activePoint = hovered || samples[samples.length - 1];

  return (
    <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f0f7f3]">
            {title}
          </h4>
          <p className="mt-0.5 text-[11px] text-[#52665b] dark:text-[#aec5b8]">
            {subtitle}
          </p>
        </div>
        {activePoint && (
          <div className="text-right">
            <div className="font-mono-tabular text-sm font-bold text-[#17231d] dark:text-[#f0f7f3]">
              {activePoint[valueKey]}
              {unit}
            </div>
            <div className="font-mono-tabular text-[10px] text-[#5a6f63] dark:text-[#9cb5a7]">
              {activePoint.label}
            </div>
          </div>
        )}
      </div>

      <div className="mt-2.5 w-full overflow-hidden">
        <svg
          ref={svgRef}
          viewBox="0 0 356 164"
          className="h-[164px] w-full select-none"
          role="img"
          aria-label={title}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#e7ede6] pt-2 text-[11px] text-[#52665b] dark:border-[#263b31] dark:text-[#b4cabe]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: strokeColor }}
            />
            {primaryLabel}
          </span>
          {secondaryLabel && secondaryStroke && (
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-3"
                style={{ backgroundColor: secondaryStroke }}
              />
              {secondaryLabel}
            </span>
          )}
        </div>
        {activePoint && secondaryKey && secondaryLabel && (
          <span className="font-mono-tabular">
            {secondaryLabel}: {activePoint[secondaryKey]}%
          </span>
        )}
      </div>
    </section>
  );
});

RealTimeD3Chart.displayName = 'RealTimeD3Chart';

export const StatsTab: React.FC<StatsTabProps> = ({ world, darkMode }) => {
  const samples =
    Array.isArray(world.statsHistory) && world.statsHistory.length > 0
      ? world.statsHistory
      : [
          {
            seq: 1,
            day: world.day,
            minuteOfDay: Math.floor(world.minuteOfDay),
            label: `N${world.day}`,
            population: world.citizens.length,
            happiness: getAverageHappiness(world),
            lawOrder: world.lawOrderIndex,
            harmony: world.harmony,
          },
        ];

  const latestSeq = samples[samples.length - 1]?.seq ?? 0;
  const currentPop = world.citizens.length;
  const firstPop = samples[0]?.population ?? currentPop;
  const popDelta = currentPop - firstPop;
  const currentHappiness = getAverageHappiness(world);

  const stageCounts = {
    children: world.citizens.filter((c) => c.stage === 'Trẻ em').length,
    youth: world.citizens.filter((c) => c.stage === 'Thanh niên').length,
    adult: world.citizens.filter((c) => c.stage === 'Trưởng thành').length,
    elder: world.citizens.filter((c) => c.stage === 'Cao tuổi').length,
  };

  return (
    <div className="space-y-4">
      {/* Live KPI Summary */}
      <section className="grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3.5 dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#52665b] dark:text-[#aec5b8]">
            <span>Dân số hiện tại</span>
            <Users className="h-3.5 w-3.5 text-[#257a4f] dark:text-[#6fdba3]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular text-xl font-bold text-[#17231d] dark:text-[#f0f7f3]">
              {currentPop}
            </span>
            <span className="font-mono-tabular text-[11px] font-medium text-[#257a4f] dark:text-[#6fdba3]">
              {popDelta >= 0 ? `+${popDelta}` : popDelta}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-[#5c7065] dark:text-[#9cb5a7]">
            {world.citizens.filter((c) => c.age >= 15).length} cử tri đủ tuổi bầu
          </div>
        </div>

        <div className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3.5 dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#52665b] dark:text-[#aec5b8]">
            <span>Hạnh phúc trung bình</span>
            <Heart className="h-3.5 w-3.5 text-[#c7861f] dark:text-[#f0c05a]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono-tabular text-xl font-bold text-[#17231d] dark:text-[#f0f7f3]">
              {currentHappiness}%
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-[#5c7065] dark:text-[#9cb5a7]">
            {currentHappiness >= 85
              ? 'An vui · Gắn kết'
              : currentHappiness >= 70
                ? 'Ổn định · Bình yên'
                : 'Cần quan tâm thêm'}
          </div>
        </div>
      </section>

      {/* D3 Chart 1: Population over time */}
      <RealTimeD3Chart
        id="population"
        title="Biến động Dân số (D3.js)"
        subtitle="Cập nhật trực tiếp theo mỗi giờ sinh hoạt, sinh nở & thế hệ"
        samples={samples}
        latestSeq={latestSeq}
        darkMode={darkMode}
        strokeColor={darkMode ? '#65d99e' : '#1f7a4c'}
        fillStart={darkMode ? '#65d99e' : '#268a58'}
        fillEnd={darkMode ? '#65d99e' : '#268a58'}
        primaryLabel="Tổng cư dân"
        unit=" người"
        valueKey="population"
        integerTicks
      />

      {/* D3 Chart 2: Happiness & Rule of Law over time */}
      <RealTimeD3Chart
        id="happiness"
        title="Mức độ Hạnh phúc & Pháp luật (D3.js)"
        subtitle="Tâm trạng trung bình cư dân song hành cùng ý thức tuân thủ luật"
        samples={samples}
        latestSeq={latestSeq}
        darkMode={darkMode}
        strokeColor={darkMode ? '#f2c35b' : '#c9821a'}
        fillStart={darkMode ? '#f2c35b' : '#d89328'}
        fillEnd={darkMode ? '#f2c35b' : '#d89328'}
        secondaryStroke={darkMode ? '#7db2f0' : '#3a6ea5'}
        primaryLabel="Hạnh phúc"
        secondaryLabel="Thượng tôn luật"
        unit="%"
        yMin={40}
        yMax={100}
        valueKey="happiness"
        secondaryKey="lawOrder"
      />

      {/* Demographic Age Breakdown */}
      <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f0f7f3]">
          <TrendingUp className="h-3.5 w-3.5 text-[#257a4f] dark:text-[#6fdba3]" />
          Cơ cấu độ tuổi hiện tại
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            { label: 'Trẻ em', value: stageCounts.children },
            { label: 'Thanh niên', value: stageCounts.youth },
            { label: 'Trưởng thành', value: stageCounts.adult },
            { label: 'Cao tuổi', value: stageCounts.elder },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#e5ebe4] bg-[#f6f8f5] px-2 py-2 dark:border-[#263b31] dark:bg-[#101c17]"
            >
              <div className="font-mono-tabular text-sm font-bold text-[#17231d] dark:text-[#f0f7f3]">
                {item.value}
              </div>
              <div className="mt-0.5 text-[10.5px] text-[#53675c] dark:text-[#aec5b8]">
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
