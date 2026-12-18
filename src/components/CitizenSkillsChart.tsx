import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Award, Check, GraduationCap, Target } from 'lucide-react';
import {
  assignCitizenSpecialization,
  inferSkillDomainFromActivity,
  SKILL_DOMAINS_META,
  SPECIALIZATION_PROFILES,
  trainCitizenSkill,
} from '../sim/engine';
import { Citizen, SkillDomain, WorldState } from '../sim/types';

interface CitizenSkillsChartProps {
  world: WorldState;
  citizen: Citizen;
  onWorldMutated?: () => void;
  onFocusCitizen?: (id: number) => void;
}

function getSkillTierLabel(value: number): string {
  if (value >= 80) return 'Bậc thầy';
  if (value >= 60) return 'Thành thạo';
  if (value >= 35) return 'Vững tay';
  if (value >= 12) return 'Đang rèn luyện';
  return 'Mới làm quen';
}

export const CitizenSkillsChart: React.FC<CitizenSkillsChartProps> = ({
  world,
  citizen,
  onWorldMutated,
  onFocusCitizen,
}) => {
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
    domain?: SkillDomain;
  } | null>(null);
  const [recentBoost, setRecentBoost] = useState<{
    domain: SkillDomain;
    gain: number;
    seq: number;
  } | null>(null);
  const boostTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setFeedback(null);
    setRecentBoost(null);
  }, [citizen.id]);

  useEffect(() => {
    return () => {
      if (boostTimerRef.current !== null) {
        window.clearTimeout(boostTimerRef.current);
      }
    };
  }, []);

  const skills = citizen.skills || {
    agriculture: 25,
    construction: 25,
    technology: 25,
    art: 25,
  };
  const assignedSpec = citizen.assignedSpecialization || null;
  const canDevelop = citizen.age >= 5;
  const hasEnergy = citizen.energy >= 14;

  // Count recent performed activities per domain so player sees direct job -> skill growth link
  const activityCounts = useMemo(() => {
    const counts: Record<SkillDomain, number> = {
      agriculture: 0,
      construction: 0,
      technology: 0,
      art: 0,
    };
    for (const act of citizen.activityHistory || []) {
      const dom = inferSkillDomainFromActivity(act.activity);
      if (dom) counts[dom] += 1;
    }
    return counts;
  }, [citizen.activityHistory]);

  const ranked = useMemo(() => {
    return SKILL_DOMAINS_META.map((meta) => ({
      ...meta,
      value: Math.max(0, Math.min(100, Math.round(skills[meta.key] ?? 0))),
      recentCount: activityCounts[meta.key],
    })).sort((a, b) => b.value - a.value);
  }, [skills, activityCounts]);

  const topSkill = ranked[0];

  const handleAssignSpec = (domain: SkillDomain) => {
    const nextDomain = assignedSpec === domain ? null : domain;
    const res = assignCitizenSpecialization(world, citizen.id, nextDomain);
    setFeedback({ ok: res.ok, text: res.message, domain: nextDomain ?? undefined });
    if (res.ok) {
      onWorldMutated?.();
    }
  };

  const handleTrain = (domain: SkillDomain) => {
    const res = trainCitizenSkill(world, citizen.id, domain);
    setFeedback({ ok: res.ok, text: res.message, domain });
    if (res.ok) {
      setRecentBoost((prev) => ({
        domain,
        gain: res.gain,
        seq: (prev?.seq ?? 0) + 1,
      }));
      if (boostTimerRef.current !== null) {
        window.clearTimeout(boostTimerRef.current);
      }
      boostTimerRef.current = window.setTimeout(() => {
        setRecentBoost(null);
      }, 1500);
      onWorldMutated?.();
    }
  };

  // D3 radial geometry for the 4-axis diamond radar chart
  const cx = 84;
  const cy = 78;
  const maxR = 52;
  const radiusScale = d3.scaleLinear().domain([0, 100]).range([4, maxR]);
  const axesOrder = SKILL_DOMAINS_META;
  const angles = axesOrder.map((_, idx) => (idx * Math.PI * 2) / axesOrder.length);

  const radialLine = d3
    .lineRadial<number>()
    .angle((_, i) => angles[i])
    .radius((d) => radiusScale(d))
    .curve(d3.curveLinearClosed);

  const valuesInOrder = axesOrder.map((ax) => Math.max(0, Math.min(100, skills[ax.key] ?? 0)));
  const dataPath = radialLine(valuesInOrder) || '';

  const gridRings = [25, 50, 75, 100].map((level) => ({
    level,
    path: radialLine([level, level, level, level]) || '',
  }));

  const vertexPoints = axesOrder.map((ax, i) => {
    const angle = angles[i] - Math.PI / 2;
    const r = radiusScale(valuesInOrder[i]);
    const outerR = maxR + 14;
    return {
      ...ax,
      val: Math.round(valuesInOrder[i]),
      isAssigned: assignedSpec === ax.key,
      isJustBoosted: recentBoost?.domain === ax.key,
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      axisX: cx + Math.cos(angle) * maxR,
      axisY: cy + Math.sin(angle) * maxR,
      labelX: cx + Math.cos(angle) * outerR,
      labelY: cy + Math.sin(angle) * outerR,
    };
  });

  const assignedProfile = assignedSpec ? SPECIALIZATION_PROFILES[assignedSpec] : null;

  return (
    <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
          <Award className="h-3.5 w-3.5 text-[#247a50] dark:text-[#72dfa6]" />
          <span>Kỹ năng & Huấn luyện chuyên môn</span>
        </div>
        <span className="font-mono-tabular text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">
          {(citizen.trainingSessionsCount || 0) > 0
            ? `${citizen.trainingSessionsCount} buổi luyện`
            : 'Tích lũy tự nhiên'}
        </span>
      </div>

      {/* Top Strength & Assigned Specialization Metadata Line */}
      <div className="mb-3 space-y-1 border-b border-[#e8efe8] pb-2.5 text-[11.5px] dark:border-[#24382e]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#4a6054] dark:text-[#adc6b8]">
            Thế mạnh:{' '}
            <strong className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              {citizen.age <= 3 ? 'Đang phát triển tự nhiên' : topSkill.label}
            </strong>
          </span>
          {citizen.age > 3 && (
            <span className="font-mono-tabular text-[11px] font-semibold text-[#217047] dark:text-[#78e0aa]">
              {topSkill.value}/100 · {getSkillTierLabel(topSkill.value)}
            </span>
          )}
        </div>
        {assignedProfile && (
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#226e47] dark:text-[#78e0aa]">
            <span className="truncate">
              Chuyên môn đã gán: <strong className="font-semibold">{assignedProfile.title}</strong>
            </span>
            {onFocusCitizen && (
              <button
                type="button"
                onClick={() => onFocusCitizen(citizen.id)}
                className="shrink-0 whitespace-nowrap font-medium underline-offset-2 hover:underline"
              >
                Xem thực hành 3D
              </button>
            )}
          </div>
        )}
      </div>

      {/* Radar + Summary */}
      <div className="mb-3 flex flex-col items-center gap-2 sm:flex-row sm:items-center">
        <svg
          viewBox="0 0 168 156"
          className="h-[154px] w-[166px] shrink-0 overflow-visible"
          role="img"
          aria-label={`Biểu đồ kỹ năng của ${citizen.name}`}
        >
          <g transform={`translate(${cx}, ${cy})`}>
            {gridRings.map((ring) => (
              <path
                key={ring.level}
                d={ring.path}
                fill="none"
                className="stroke-[#dce6dc] dark:stroke-[#273d33]"
                strokeWidth={ring.level === 100 ? 1.1 : 0.85}
                strokeDasharray={ring.level === 100 ? undefined : '2 2'}
              />
            ))}
          </g>

          {vertexPoints.map((pt) => (
            <line
              key={`axis-${pt.key}`}
              x1={cx}
              y1={cy}
              x2={pt.axisX}
              y2={pt.axisY}
              stroke={pt.isAssigned ? pt.color : undefined}
              className={pt.isAssigned ? undefined : 'stroke-[#d2dfd4] dark:stroke-[#2b4237]'}
              strokeWidth={pt.isAssigned ? 1.6 : 1}
              strokeOpacity={pt.isAssigned ? 0.75 : 1}
            />
          ))}

          <g transform={`translate(${cx}, ${cy})`}>
            <path
              d={dataPath}
              className="fill-[#247a50]/20 stroke-[#247a50] transition-all duration-300 dark:fill-[#6de0a3]/20 dark:stroke-[#6de0a3]"
              strokeWidth={2}
              strokeLinejoin="round"
            />
          </g>

          {vertexPoints.map((pt) => (
            <g key={`pt-${pt.key}`}>
              {pt.isAssigned && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={7}
                  fill="none"
                  stroke={pt.color}
                  strokeWidth={1.3}
                  strokeDasharray="2 2"
                  opacity={0.85}
                />
              )}
              {pt.isJustBoosted && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={10}
                  fill={pt.color}
                  opacity={0.22}
                  className="transition-all duration-300"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={pt.isJustBoosted ? 4.8 : pt.isAssigned ? 4.2 : 3.4}
                fill={pt.color}
                className="stroke-[#ffffff] transition-all duration-200 dark:stroke-[#16241f]"
                strokeWidth={1.4}
              />
              <text
                x={pt.labelX}
                y={pt.labelY}
                textAnchor={
                  Math.abs(pt.labelX - cx) < 6
                    ? 'middle'
                    : pt.labelX > cx
                      ? 'start'
                      : 'end'
                }
                dominantBaseline="middle"
                className={`text-[9.5px] ${
                  pt.isAssigned
                    ? 'fill-[#17231d] font-bold dark:fill-[#f2f8f4]'
                    : 'fill-[#3b5044] font-semibold dark:fill-[#bdd4c7]'
                }`}
              >
                {pt.shortLabel}
              </text>
            </g>
          ))}
        </svg>

        <div className="min-w-0 flex-1 space-y-1.5 text-[11px] leading-relaxed text-[#485d52] dark:text-[#b2cabe]">
          <p>
            Chọn <strong className="font-semibold text-[#17231d] dark:text-[#f0f7f3]">Gán chuyên môn</strong> để cư dân ưu tiên rèn lĩnh vực đó (+35% tiến bộ), hoặc bấm{' '}
            <strong className="font-semibold text-[#17231d] dark:text-[#f0f7f3]">Huấn luyện</strong> để kèm cặp trực tiếp (-8 năng lượng).
          </p>
          {!canDevelop && (
            <p className="text-[#8d5f1c] dark:text-[#f0c56e]">
              {citizen.name} mới {citizen.age} tuổi — cần từ 5 tuổi trở lên để bắt đầu huấn luyện chuyên môn.
            </p>
          )}
          {canDevelop && !hasEnergy && (
            <p className="text-[#a34d3b] dark:text-[#f29b8e]">
              Năng lượng hiện thấp ({Math.round(citizen.energy)}%), hãy chờ cư dân nghỉ ngơi để tiếp tục huấn luyện.
            </p>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner after Assign / Train */}
      {feedback && (
        <div
          className={`mb-3 rounded-lg border px-2.5 py-2 text-[11px] leading-snug transition-opacity duration-200 ${
            feedback.ok
              ? 'border-[#c5e0d0] bg-[#eff8f3] text-[#1a5f3b] dark:border-[#2a523e] dark:bg-[#11261c] dark:text-[#7ee2ae]'
              : 'border-[#ebd0c7] bg-[#fdf4f1] text-[#9e4132] dark:border-[#542e27] dark:bg-[#291714] dark:text-[#f29d8d]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 4 Skill Rows with Direct Assign & Train Controls */}
      <div className="divide-y divide-[#ebf0eb] dark:divide-[#23372d]">
        {SKILL_DOMAINS_META.map((meta) => {
          const val = Math.max(0, Math.min(100, Math.round(skills[meta.key] ?? 0)));
          const count = activityCounts[meta.key];
          const isAssigned = assignedSpec === meta.key;
          const isBoosted = recentBoost?.domain === meta.key;
          const isMaxed = val >= 100;

          return (
            <div
              key={meta.key}
              className="py-2.5 first:pt-1 last:pb-0"
              title={meta.desc}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11.5px]">
                    <span className="truncate font-semibold text-[#17231d] dark:text-[#f0f7f3]">
                      {meta.label}
                    </span>
                    <span className="font-mono-tabular text-[11px] font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                      {val}
                    </span>
                    {isBoosted && recentBoost && (
                      <span className="font-mono-tabular text-[10.5px] font-bold text-[#1f7549] dark:text-[#78e0aa]">
                        +{recentBoost.gain}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[#5c7065] dark:text-[#96b1a3]">
                    {getSkillTierLabel(val)}
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-tabular">
                      {count > 0 ? `${count} hoạt động gần đây` : 'Chưa ghi nhận mới'}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!canDevelop}
                    onClick={() => handleAssignSpec(meta.key)}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                      isAssigned
                        ? 'border-[#247a50] bg-[#247a50] text-white hover:bg-[#1d6642] dark:border-[#56c88e] dark:bg-[#247a50]'
                        : 'border-[#d3dfd5] bg-[#f7faf7] text-[#354c3f] hover:border-[#247a50] hover:text-[#1d6642] dark:border-[#2d4539] dark:bg-[#111f19] dark:text-[#b8cfc2] dark:hover:border-[#68dba0] dark:hover:text-[#78e0aa]'
                    }`}
                  >
                    {isAssigned ? (
                      <Check className="h-3 w-3 shrink-0" />
                    ) : (
                      <Target className="h-3 w-3 shrink-0" />
                    )}
                    <span>{isAssigned ? 'Đang theo' : 'Gán chuyên môn'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!canDevelop || !hasEnergy || isMaxed}
                    onClick={() => handleTrain(meta.key)}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#b9d7c5] bg-[#edf8f1] px-2 py-1 text-[10.5px] font-semibold text-[#1b643f] transition-colors hover:bg-[#def2e6] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#2f5b45] dark:bg-[#142c20] dark:text-[#7ce0ab] dark:hover:bg-[#1b3a2b]"
                  >
                    <GraduationCap className="h-3 w-3 shrink-0" />
                    <span>{isMaxed ? 'Tối đa' : 'Huấn luyện'}</span>
                  </button>
                </div>
              </div>

              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e4ece4] dark:bg-[#23382e]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${val}%`,
                    backgroundColor: meta.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
