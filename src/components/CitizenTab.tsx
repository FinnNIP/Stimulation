import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Briefcase,
  Clock,
  Cloud,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Frown,
  GitBranch,
  Heart,
  HeartCrack,
  Home,
  Lightbulb,
  Moon,
  MoonStar,
  Music,
  PawPrint,
  ScrollText,
  ShieldCheck,
  Smile,
  Sparkles,
  Sprout,
  Sun,
  User as UserIcon,
  Users,
  Utensils,
  Video,
} from 'lucide-react';
import { EMOTION_LABELS, getEconomicTier, OFFICE_META, VALUE_LABELS } from '../sim/engine';
import {
  ActivityKind,
  Citizen,
  CitizenEmotionState,
  CitizenEmotionType,
  DeceasedAncestor,
  DiaryEntryCategory,
  MilestoneCategory,
  ValueAxis,
  WorldState,
} from '../sim/types';

interface CitizenTabProps {
  world: WorldState;
  selectedCitizenId: number | null;
  followingCitizenId: number | null;
  onSelectCitizen: (id: number | null) => void;
  onFocusCitizen: (id: number) => void;
  onStopFollow: () => void;
}

const DIARY_CATEGORY_META: Record<
  DiaryEntryCategory,
  { label: string; tone: string }
> = {
  milestone: {
    label: 'Cột mốc',
    tone: 'border-[#c5ddd0] bg-[#eff8f3] text-[#1f6a43] dark:border-[#2a523e] dark:bg-[#13291f] dark:text-[#78e0aa]',
  },
  love: {
    label: 'Tình cảm',
    tone: 'border-[#ebd0cf] bg-[#fdf3f2] text-[#a84640] dark:border-[#522e2d] dark:bg-[#291717] dark:text-[#f29b95]',
  },
  setback: {
    label: 'Thử thách',
    tone: 'border-[#dfd5eb] bg-[#f7f4fb] text-[#5e4480] dark:border-[#3e3152] dark:bg-[#20192b] dark:text-[#ccb4f2]',
  },
  achievement: {
    label: 'Thành tựu',
    tone: 'border-[#e8dab8] bg-[#fdf8ea] text-[#8c6010] dark:border-[#4d3d1c] dark:bg-[#261f10] dark:text-[#f2cc72]',
  },
  pet: {
    label: 'Thú cưng',
    tone: 'border-[#e8d5c2] bg-[#fcf5ee] text-[#8f5222] dark:border-[#4d3522] dark:bg-[#261b12] dark:text-[#f0b37e]',
  },
  culture: {
    label: 'Văn hóa',
    tone: 'border-[#c8deea] bg-[#f1f8fc] text-[#226685] dark:border-[#284757] dark:bg-[#13242d] dark:text-[#7ad6f5]',
  },
  daily: {
    label: 'Thường nhật',
    tone: 'border-[#d3dfd6] bg-[#f4f8f5] text-[#355a45] dark:border-[#2d4539] dark:bg-[#14231c] dark:text-[#9bd4b4]',
  },
};

const ACTIVITY_KIND_META: Record<
  ActivityKind,
  { label: string; tone: string }
> = {
  work: {
    label: 'Lao động',
    tone: 'border-[#c5ddd0] bg-[#eff8f3] text-[#1f6a43] dark:border-[#2a523e] dark:bg-[#13291f] dark:text-[#78e0aa]',
  },
  civic: {
    label: 'Dân chủ',
    tone: 'border-[#cbd6eb] bg-[#f2f5fc] text-[#2f4d8a] dark:border-[#2c3e61] dark:bg-[#141e33] dark:text-[#96b8fa]',
  },
  social: {
    label: 'Giao lưu',
    tone: 'border-[#ebd0cf] bg-[#fdf3f2] text-[#a84640] dark:border-[#522e2d] dark:bg-[#291717] dark:text-[#f29b95]',
  },
  culture: {
    label: 'Văn hóa',
    tone: 'border-[#c8deea] bg-[#f1f8fc] text-[#226685] dark:border-[#284757] dark:bg-[#13242d] dark:text-[#7ad6f5]',
  },
  pet: {
    label: 'Thú cưng',
    tone: 'border-[#e8d5c2] bg-[#fcf5ee] text-[#8f5222] dark:border-[#4d3522] dark:bg-[#261b12] dark:text-[#f0b37e]',
  },
  leisure: {
    label: 'Thư giãn',
    tone: 'border-[#e8dab8] bg-[#fdf8ea] text-[#8c6010] dark:border-[#4d3d1c] dark:bg-[#261f10] dark:text-[#f2cc72]',
  },
  rest: {
    label: 'Nghỉ ngơi',
    tone: 'border-[#dfd5eb] bg-[#f7f4fb] text-[#5e4480] dark:border-[#3e3152] dark:bg-[#20192b] dark:text-[#ccb4f2]',
  },
  care: {
    label: 'Đời sống',
    tone: 'border-[#d3dfd6] bg-[#f4f8f5] text-[#355a45] dark:border-[#2d4539] dark:bg-[#14231c] dark:text-[#9bd4b4]',
  },
};

const EMOTION_UI: Record<
  CitizenEmotionType,
  {
    Icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    bgTone: string;
  }
> = {
  joyful: {
    Icon: Smile,
    iconColor: 'text-[#d98a12] dark:text-[#f7c85c]',
    bgTone: 'bg-[#fef6e2] border-[#f0ddb0] dark:bg-[#2a2210] dark:border-[#4f3e19]',
  },
  in_love: {
    Icon: Heart,
    iconColor: 'text-[#d64c63] dark:text-[#ff8fa3]',
    bgTone: 'bg-[#fef0f3] border-[#f2cbd3] dark:bg-[#2e151b] dark:border-[#572633]',
  },
  excited: {
    Icon: Sparkles,
    iconColor: 'text-[#c96e14] dark:text-[#ffb45c]',
    bgTone: 'bg-[#fff4e6] border-[#f2d5b1] dark:bg-[#2c1e0e] dark:border-[#54391a]',
  },
  peaceful: {
    Icon: Sun,
    iconColor: 'text-[#218050] dark:text-[#74e0a8]',
    bgTone: 'bg-[#eef8f2] border-[#c5e2d0] dark:bg-[#12291f] dark:border-[#264f3c]',
  },
  thoughtful: {
    Icon: Cloud,
    iconColor: 'text-[#486e8a] dark:text-[#8fc4eb]',
    bgTone: 'bg-[#eff6fb] border-[#c9dfee] dark:bg-[#13232e] dark:border-[#274357]',
  },
  tired: {
    Icon: Moon,
    iconColor: 'text-[#6c5b8e] dark:text-[#bba8e6]',
    bgTone: 'bg-[#f4f1fa] border-[#dad1ec] dark:bg-[#1f1a2b] dark:border-[#3b3152]',
  },
  anxious: {
    Icon: AlertCircle,
    iconColor: 'text-[#c25e28] dark:text-[#f5a06e]',
    bgTone: 'bg-[#fdf2eb] border-[#efd1be] dark:bg-[#2c1b12] dark:border-[#543422]',
  },
  sad: {
    Icon: Frown,
    iconColor: 'text-[#49699e] dark:text-[#90b4f2]',
    bgTone: 'bg-[#f0f4fc] border-[#cbd7f0] dark:bg-[#151e30] dark:border-[#2a3b5c]',
  },
  grieving: {
    Icon: CloudRain,
    iconColor: 'text-[#5c4f7a] dark:text-[#b9ace0]',
    bgTone: 'bg-[#f3f0f8] border-[#d6cee6] dark:bg-[#1d1829] dark:border-[#3a3052]',
  },
};

const MILESTONE_CATEGORY_META: Record<
  MilestoneCategory,
  {
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    tone: string;
    nodeBg: string;
  }
> = {
  origin: {
    label: 'Khởi nguồn',
    Icon: Sprout,
    tone: 'border-[#c5ddd0] bg-[#eff8f3] text-[#1f6a43] dark:border-[#2a523e] dark:bg-[#13291f] dark:text-[#78e0aa]',
    nodeBg: 'bg-[#247a50] text-white',
  },
  coming_of_age: {
    label: 'Trưởng thành',
    Icon: Award,
    tone: 'border-[#e8dab8] bg-[#fdf8ea] text-[#8c6010] dark:border-[#4d3d1c] dark:bg-[#261f10] dark:text-[#f2cc72]',
    nodeBg: 'bg-[#c78618] text-white',
  },
  career: {
    label: 'Sự nghiệp',
    Icon: Briefcase,
    tone: 'border-[#cbd6eb] bg-[#f2f5fc] text-[#2f4d8a] dark:border-[#2c3e61] dark:bg-[#141e33] dark:text-[#96b8fa]',
    nodeBg: 'bg-[#3c60a8] text-white',
  },
  love: {
    label: 'Tình cảm',
    Icon: Heart,
    tone: 'border-[#f0ccd4] bg-[#fef1f4] text-[#b83b54] dark:border-[#572936] dark:bg-[#2b151c] dark:text-[#fa93a8]',
    nodeBg: 'bg-[#cf4863] text-white',
  },
  family: {
    label: 'Gia đình',
    Icon: Home,
    tone: 'border-[#e8d5c2] bg-[#fcf5ee] text-[#8f5222] dark:border-[#4d3522] dark:bg-[#261b12] dark:text-[#f0b37e]',
    nodeBg: 'bg-[#b5692b] text-white',
  },
  civic: {
    label: 'Cộng đồng',
    Icon: ShieldCheck,
    tone: 'border-[#c4dfd3] bg-[#edf7f2] text-[#1a6945] dark:border-[#285440] dark:bg-[#122b20] dark:text-[#75e0ae]',
    nodeBg: 'bg-[#1c754d] text-white',
  },
  bond: {
    label: 'Gắn bó',
    Icon: PawPrint,
    tone: 'border-[#e8d6c0] bg-[#fbf5ec] text-[#8a5520] dark:border-[#4d3820] dark:bg-[#261c11] dark:text-[#f2bc80]',
    nodeBg: 'bg-[#b57330] text-white',
  },
  discovery: {
    label: 'Khám phá',
    Icon: Lightbulb,
    tone: 'border-[#c8deea] bg-[#f1f8fc] text-[#226685] dark:border-[#284757] dark:bg-[#13242d] dark:text-[#7ad6f5]',
    nodeBg: 'bg-[#267ba3] text-white',
  },
  hardship: {
    label: 'Thử thách',
    Icon: CloudRain,
    tone: 'border-[#dfd5eb] bg-[#f7f4fb] text-[#5e4480] dark:border-[#3e3152] dark:bg-[#20192b] dark:text-[#ccb4f2]',
    nodeBg: 'bg-[#6c558f] text-white',
  },
};

const EmotionIconBadge: React.FC<{
  emotion?: CitizenEmotionState | null;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}> = ({ emotion, showLabel = false, size = 'sm' }) => {
  const type: CitizenEmotionType = emotion?.type && EMOTION_UI[emotion.type] ? emotion.type : 'peaceful';
  const ui = EMOTION_UI[type];
  const Icon = ui.Icon;
  const label = emotion?.label || EMOTION_LABELS[type];
  const intensity = emotion?.intensity ?? 74;
  const cause = emotion?.cause || 'Đang tận hưởng nhịp sống tại thung lũng.';
  const tooltip = `${label} (${intensity}%) — ${cause}`;

  if (showLabel) {
    return (
      <span
        title={tooltip}
        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold ${ui.bgTone} ${ui.iconColor}`}
      >
        <Icon className={size === 'md' ? 'h-3.5 w-3.5 shrink-0' : 'h-3 w-3 shrink-0'} />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      title={tooltip}
      aria-label={`Cảm xúc: ${label}`}
      className={`inline-flex shrink-0 items-center justify-center rounded-md border ${
        size === 'md' ? 'h-5 w-5' : 'h-4 w-4'
      } ${ui.bgTone} ${ui.iconColor}`}
    >
      <Icon className={size === 'md' ? 'h-3.5 w-3.5' : 'h-2.5 w-2.5'} />
    </span>
  );
};

type FamilyPersonNode = {
  id: number;
  name: string;
  subtitle: string;
  deceased: boolean;
  passedDay?: number;
  parentIds: number[];
  childrenIds: number[];
};

function resolvePersonById(world: WorldState, id: number): FamilyPersonNode | null {
  const living = world.citizens.find((c) => c.id === id);
  if (living) {
    return {
      id: living.id,
      name: living.name,
      subtitle: `${living.age}t · ${living.job}`,
      deceased: false,
      parentIds: living.parentIds || [],
      childrenIds: living.childrenIds || [],
    };
  }
  const anc = (world.deceasedAncestors || []).find((a: DeceasedAncestor) => a.id === id);
  if (anc) {
    return {
      id: anc.id,
      name: anc.name,
      subtitle: `Đã khuất (N${anc.passedDay}, thọ ${anc.ageAtPassing}t)`,
      deceased: true,
      passedDay: anc.passedDay,
      parentIds: anc.parentIds || [],
      childrenIds: anc.childrenIds || [],
    };
  }
  return null;
}

export const CitizenTab: React.FC<CitizenTabProps> = ({
  world,
  selectedCitizenId,
  followingCitizenId,
  onSelectCitizen,
  onFocusCitizen,
  onStopFollow,
}) => {
  const [subTab, setSubTab] = useState<'profile' | 'biography' | 'family' | 'diary'>('profile');
  const [diaryMode, setDiaryMode] = useState<'activities' | 'prose'>('activities');
  const [diaryFilter, setDiaryFilter] = useState<'all' | DiaryEntryCategory>('all');
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityKind>('all');
  const [milestoneFilter, setMilestoneFilter] = useState<'all' | MilestoneCategory>('all');

  const citizen = world.citizens.find((c) => c.id === selectedCitizenId) || null;

  if (!citizen) {
    return (
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
            Cư dân thung lũng ({world.citizens.length})
          </h3>
          <span className="text-[11px] text-[#52665b] dark:text-[#a6bfb1]">
            Bấm để quan sát đời sống
          </span>
        </div>

        <div className="divide-y divide-[#e6ece5] rounded-xl border border-[#d6dfd5] bg-[#ffffff] dark:divide-[#263b31] dark:border-[#2c4338] dark:bg-[#16241f]">
          {world.citizens.map((c) => {
            const officeMeta = c.civicOffice ? OFFICE_META[c.civicOffice] : null;
            const tier = c.economicTier || getEconomicTier(c.wealth ?? 50);
            const tierColor =
              tier === 'Sung túc'
                ? 'text-[#9e6b10] dark:text-[#f2c464]'
                : tier === 'Khó khăn'
                  ? 'text-[#a34d3b] dark:text-[#f09d8b]'
                  : 'text-[#5d7166] dark:text-[#99b3a5]';
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelectCitizen(c.id);
                  onFocusCitizen(c.id);
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#f0f5f0] dark:hover:bg-[#1e3129]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 truncate text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    <span className="truncate">{c.name}</span>
                    <EmotionIconBadge emotion={c.emotion} size="sm" />
                    <span className="shrink-0 font-normal text-[#566a5f] dark:text-[#a4bdb0]">
                      · {c.age}t
                    </span>
                    {officeMeta && (
                      <span className="shrink-0 rounded bg-[#e6f4ec] px-1.5 py-0.5 text-[10px] font-semibold text-[#1e6d44] dark:bg-[#1d382b] dark:text-[#78e0aa]">
                        {officeMeta.shortTitle}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#4e6257] dark:text-[#b2c9bc]">
                    {c.activity}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[11px] font-medium text-[#1f7046] dark:text-[#72dfa6]">
                    {c.job}
                  </div>
                  <div className={`text-[10.5px] font-medium ${tierColor}`}>
                    {tier}
                    {c.pet ? ` · ${c.pet.type}` : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const partner = citizen.partnerId
    ? world.citizens.find((p) => p.id === citizen.partnerId)
    : null;

  const latestBallot = world.currentElection.ballots.find(
    (b) => b.citizenId === citizen.id
  );
  const officeMeta = citizen.civicOffice ? OFFICE_META[citizen.civicOffice] : null;
  const wealth = Math.round(citizen.wealth ?? 50);
  const economicTier = citizen.economicTier || getEconomicTier(wealth);
  const homeName =
    citizen.homeName ||
    (citizen.id % 2 === 0
      ? `Nhà Vòm Đồi Tây số ${Math.ceil(citizen.id / 2)}`
      : `Nhà Gỗ Ven Sông Đông số ${Math.ceil(citizen.id / 2)}`);
  const lastDream =
    citizen.lastDream || 'Mơ thấy một buổi sáng nắng ấm bình yên bên bờ sông.';
  const emotionalNote =
    citizen.emotionalNote || 'Bình yên và biết ơn cuộc sống tự do tại thung lũng.';
  const isGrieving = (citizen.griefTimer ?? 0) > 0;
  const rival = citizen.rivalId
    ? world.citizens.find((r) => r.id === citizen.rivalId)
    : null;
  const beliefSystem =
    citizen.beliefSystem || 'Tín ngưỡng Ánh Nắng & Rừng Xanh (tôn trọng tự nhiên và sự sống)';
  const originLegend =
    citizen.originLegend ||
    'Nghe các cụ kể tổ tiên xưa chèo thuyền vượt sương mù tìm thấy thung lũng nắng ấm này.';

  // --- Multi-Generational Family Tree Resolution ---
  const parentNodes: FamilyPersonNode[] = (citizen.parentIds || [])
    .map((pid) => resolvePersonById(world, pid))
    .filter((n): n is FamilyPersonNode => Boolean(n));

  // Fallback if only parent names exist on older saves
  if (parentNodes.length === 0 && citizen.parents.length > 0) {
    citizen.parents.forEach((pName, idx) => {
      const match = world.citizens.find((c) => c.name === pName);
      if (match) {
        parentNodes.push({
          id: match.id,
          name: match.name,
          subtitle: `${match.age}t · ${match.job}`,
          deceased: false,
          parentIds: match.parentIds || [],
          childrenIds: match.childrenIds || [],
        });
      } else {
        parentNodes.push({
          id: -(idx + 1),
          name: pName,
          subtitle: 'Thế hệ trước',
          deceased: true,
          parentIds: [],
          childrenIds: [],
        });
      }
    });
  }

  // Grandparents (parents of parents, deduplicated)
  const grandparentMap = new Map<number, FamilyPersonNode>();
  for (const p of parentNodes) {
    for (const gpId of p.parentIds) {
      if (!grandparentMap.has(gpId)) {
        const gp = resolvePersonById(world, gpId);
        if (gp) grandparentMap.set(gpId, gp);
      }
    }
  }
  const grandparentNodes = Array.from(grandparentMap.values());

  // Siblings (living or deceased sharing at least one parentId)
  const siblingNodes: FamilyPersonNode[] = [];
  if ((citizen.parentIds || []).length > 0) {
    const pSet = new Set(citizen.parentIds);
    for (const cand of world.citizens) {
      if (cand.id === citizen.id) continue;
      if ((cand.parentIds || []).some((pid) => pSet.has(pid))) {
        siblingNodes.push({
          id: cand.id,
          name: cand.name,
          subtitle: `${cand.age}t · ${cand.job}`,
          deceased: false,
          parentIds: cand.parentIds || [],
          childrenIds: cand.childrenIds || [],
        });
      }
    }
  }

  // Children & Grandchildren
  const childNodes: Array<{
    child: FamilyPersonNode;
    grandchildren: FamilyPersonNode[];
  }> = (citizen.childrenIds || [])
    .map((cid) => resolvePersonById(world, cid))
    .filter((n): n is FamilyPersonNode => Boolean(n))
    .map((child) => ({
      child,
      grandchildren: child.childrenIds
        .map((gcId) => resolvePersonById(world, gcId))
        .filter((gc): gc is FamilyPersonNode => Boolean(gc)),
    }));

  const totalDescendants =
    childNodes.length +
    childNodes.reduce((sum, entry) => sum + entry.grandchildren.length, 0);

  const generationsPresent =
    (grandparentNodes.length > 0 ? 1 : 0) +
    (parentNodes.length > 0 ? 1 : 0) +
    1 +
    (childNodes.length > 0 ? 1 : 0) +
    (childNodes.some((c) => c.grandchildren.length > 0) ? 1 : 0);

  const marriageHistory = citizen.marriageHistory || [];

  const jumpToCitizen = (targetId: number) => {
    const living = world.citizens.find((c: Citizen) => c.id === targetId);
    if (!living) return;
    onSelectCitizen(living.id);
    onFocusCitizen(living.id);
  };

  const renderPersonCard = (node: FamilyPersonNode, roleLabel?: string) => {
    const isClickable = !node.deceased && node.id > 0;
    return (
      <button
        key={`${roleLabel || 'p'}-${node.id}-${node.name}`}
        type="button"
        disabled={!isClickable}
        onClick={() => isClickable && jumpToCitizen(node.id)}
        className={`flex min-w-0 flex-1 flex-col rounded-lg border px-2.5 py-2 text-left transition-colors ${
          node.deceased
            ? 'cursor-default border-[#dcdad5] bg-[#f4f3ef] text-[#5c5a55] dark:border-[#343638] dark:bg-[#191d1d] dark:text-[#a6ada9]'
            : 'border-[#cfe0d3] bg-[#f7fbf8] hover:border-[#247a50] hover:bg-[#edf7f0] dark:border-[#2c4438] dark:bg-[#12211b] dark:hover:border-[#68dba0] dark:hover:bg-[#193026]'
        }`}
      >
        {roleLabel && (
          <span className="text-[9.5px] font-semibold uppercase tracking-wide text-[#5a7064] dark:text-[#92b0a0]">
            {roleLabel}
          </span>
        )}
        <span className="truncate text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
          {node.name}
        </span>
        <span className="truncate text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">
          {node.subtitle}
        </span>
      </button>
    );
  };

  const isFollowingThis = followingCitizenId === citizen.id;
  const diaryEntries = citizen.diary || [];
  const activityHistory = citizen.activityHistory || [];
  const milestones = citizen.milestones || [];
  const filteredDiary =
    diaryFilter === 'all'
      ? diaryEntries
      : diaryEntries.filter((d) => d.category === diaryFilter);
  const filteredActivities =
    activityFilter === 'all'
      ? activityHistory
      : activityHistory.filter((a) => a.kind === activityFilter);
  const filteredMilestones =
    milestoneFilter === 'all'
      ? milestones
      : milestones.filter((m) => m.category === milestoneFilter);

  // Compute dominant willpower rhythm directly from the citizen's recorded activityHistory
  const kindCounts = new Map<ActivityKind, number>();
  for (const act of activityHistory) {
    kindCounts.set(act.kind, (kindCounts.get(act.kind) || 0) + 1);
  }
  const topFocuses = Array.from(kindCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([kind, count]) => ({
      kind,
      label: ACTIVITY_KIND_META[kind].label,
      pct: Math.round((count / Math.max(1, activityHistory.length)) * 100),
    }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelectCitizen(null)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#45594e] hover:text-[#17231d] dark:text-[#b4cabe] dark:hover:text-[#f2f8f4]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Danh sách cư dân
        </button>
        {isFollowingThis ? (
          <button
            type="button"
            onClick={onStopFollow}
            className="inline-flex items-center gap-1 rounded-lg bg-[#247a50] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1c6340]"
          >
            <Video className="h-3 w-3" />
            Đang theo dõi · Dừng
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onFocusCitizen(citizen.id)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#c8d4c8] px-2.5 py-1 text-[11px] font-medium text-[#17231d] hover:bg-[#eef2ed] dark:border-[#344e41] dark:text-[#e6f1eb] dark:hover:bg-[#1f322a]"
          >
            <Crosshair className="h-3 w-3" />
            Theo dõi 3D
          </button>
        )}
      </div>

      {/* Citizen 4-Tab Switcher ('Hồ sơ' | 'Tiểu sử' | 'Gia đình' | 'Nhật ký') */}
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-1 dark:border-[#2c4338] dark:bg-[#14231d]">
        <button
          type="button"
          onClick={() => setSubTab('profile')}
          className={`inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
            subTab === 'profile'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <UserIcon className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Hồ sơ</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('biography')}
          className={`inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
            subTab === 'biography'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <ScrollText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Tiểu sử</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('family')}
          className={`inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
            subTab === 'family'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <GitBranch className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Gia đình</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('diary')}
          className={`inline-flex items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[11.5px] font-semibold transition-colors ${
            subTab === 'diary'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Nhật ký</span>
        </button>
      </div>

      {subTab === 'biography' ? (
        <div className="space-y-3">
          {/* Life Biography Header & Summary */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <h3 className="truncate font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  Tiểu sử của {citizen.name}
                </h3>
                <EmotionIconBadge emotion={citizen.emotion} size="md" />
              </div>
              <span className="shrink-0 font-mono-tabular text-[11px] font-semibold text-[#217047] dark:text-[#78e0aa]">
                {milestones.length} ký ức nổi bật
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#3c5145] dark:text-[#c2d9cc]">
              Hiện {citizen.age} tuổi ({citizen.stage}), sống tại{' '}
              <span className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">{homeName}</span>{' '}
              và gắn bó với nghề{' '}
              <span className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">{citizen.job}</span>.{' '}
              Mỗi cột mốc dưới đây ghi lại những bước ngoặt tự nhiên trong suốt cuộc đời của {citizen.name} tại Thung Lũng Nắng Xanh.
            </p>

            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#e8efe8] pt-2.5 dark:border-[#24382e]">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'origin', label: 'Khởi nguồn' },
                  { id: 'career', label: 'Sự nghiệp' },
                  { id: 'love', label: 'Tình cảm' },
                  { id: 'family', label: 'Gia đình' },
                  { id: 'civic', label: 'Cộng đồng' },
                  { id: 'bond', label: 'Gắn bó' },
                  { id: 'discovery', label: 'Khám phá' },
                  { id: 'hardship', label: 'Thử thách' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMilestoneFilter(f.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                    milestoneFilter === f.id
                      ? 'bg-[#247a50] text-white'
                      : 'border border-[#d8e1d7] bg-[#f7faf7] text-[#42554a] hover:bg-[#edf3ec] dark:border-[#2a4035] dark:bg-[#111f19] dark:text-[#b4cabe]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </section>

          {/* Chronological Life Milestones Timeline */}
          {filteredMilestones.length > 0 ? (
            <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
              <div className="relative space-y-4 pl-7">
                <div
                  aria-hidden="true"
                  className="absolute top-2 bottom-2 left-2.5 w-px bg-[#cddbce] dark:bg-[#2c473a]"
                />
                {filteredMilestones.map((ms) => {
                  const catMeta =
                    MILESTONE_CATEGORY_META[ms.category] || MILESTONE_CATEGORY_META.origin;
                  const CatIcon = catMeta.Icon;
                  const emoUi = EMOTION_UI[ms.emotionTag] || EMOTION_UI.peaceful;
                  const EmoIcon = emoUi.Icon;
                  return (
                    <article key={ms.id} className="relative">
                      <span
                        className={`absolute top-0.5 -left-7 flex h-5 w-5 items-center justify-center rounded-md shadow-xs ${catMeta.nodeBg}`}
                      >
                        <CatIcon className="h-3 w-3" />
                      </span>
                      <div className="rounded-lg border border-[#e3eae2] bg-[#fafcfa] p-3 dark:border-[#253a30] dark:bg-[#121f1a]">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${catMeta.tone}`}
                            >
                              {catMeta.label}
                            </span>
                            <span
                              title={`Cảm xúc lúc đó: ${EMOTION_LABELS[ms.emotionTag] || 'Bình yên'}`}
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${emoUi.bgTone} ${emoUi.iconColor}`}
                            >
                              <EmoIcon className="h-2.5 w-2.5" />
                              <span>{EMOTION_LABELS[ms.emotionTag] || 'Bình yên'}</span>
                            </span>
                          </div>
                          <span className="font-mono-tabular text-[10.5px] text-[#5c7065] dark:text-[#98b2a4]">
                            {ms.ageAtEvent} tuổi · Ngày {ms.day} · Mùa {ms.season}
                          </span>
                        </div>
                        <h4 className="mt-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                          {ms.title}
                        </h4>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-[#384d42] dark:text-[#c4dbd0]">
                          {ms.detail}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : (
            <div className="rounded-xl border border-dashed border-[#cfd9cf] bg-[#ffffff] p-4 text-center text-xs text-[#5c7065] dark:border-[#2c4338] dark:bg-[#16241f] dark:text-[#98b2a4]">
              Chưa có ký ức nổi bật nào thuộc nhóm này — cuộc đời {citizen.name} vẫn đang tiếp diễn từng ngày.
            </div>
          )}
        </div>
      ) : subTab === 'diary' ? (
        <div className="space-y-3">
          {/* Daily Intention & Live Free-Will Rhythm Card */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <h3 className="truncate font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  Nhật ký cá nhân của {citizen.name}
                </h3>
                <EmotionIconBadge emotion={citizen.emotion} size="sm" />
              </div>
              <span className="font-mono-tabular text-[11px] text-[#55695e] dark:text-[#9cb7a8]">
                Ngày {world.day}
              </span>
            </div>

            {citizen.dailyIntention && (
              <div className="mt-2.5 rounded-lg border border-[#d2e4d6] bg-[#f2f9f4] px-3 py-2 text-[11.5px] leading-relaxed text-[#254434] dark:border-[#2a4a3a] dark:bg-[#12251d] dark:text-[#c7e6d4]">
                <span className="font-semibold text-[#1d6640] dark:text-[#78e0aa]">
                  Dự định hôm nay:{' '}
                </span>
                {citizen.dailyIntention}
              </div>
            )}

            <div className="mt-2.5 rounded-lg border border-[#e3eae2] bg-[#fafcfa] px-3 py-2 text-[11.5px] dark:border-[#253a30] dark:bg-[#121f1a]">
              <div className="font-semibold text-[#17231d] dark:text-[#edf6f1]">
                Lựa chọn hiện tại: {citizen.activity}
              </div>
              <p className="mt-0.5 italic text-[#42574c] dark:text-[#b7cfc2]">
                “{citizen.freeWillThought}”
              </p>
            </div>

            {topFocuses.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#e8efe8] pt-2 text-[11px] text-[#52665b] dark:border-[#24382e] dark:text-[#9cb7a8]">
                <span className="font-semibold text-[#31453a] dark:text-[#cfe3d8]">
                  Nhịp ý chí gần đây:
                </span>
                {topFocuses.map((f) => (
                  <span key={f.kind} className="font-mono-tabular">
                    {f.label} {f.pct}%
                  </span>
                ))}
              </div>
            )}

            {/* Mode Switcher: Activity Willpower Timeline vs First-Person Narrative Diary */}
            <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-[#dce5db] bg-[#f5f8f5] p-1 dark:border-[#283e33] dark:bg-[#101c17]">
              <button
                type="button"
                onClick={() => setDiaryMode('activities')}
                className={`rounded-md px-2 py-1.5 text-[11.5px] font-semibold transition-colors ${
                  diaryMode === 'activities'
                    ? 'bg-[#247a50] text-white'
                    : 'text-[#43564b] hover:bg-[#e8f0e8] dark:text-[#b2c9bc] dark:hover:bg-[#192b23]'
                }`}
              >
                Dòng hoạt động ({activityHistory.length})
              </button>
              <button
                type="button"
                onClick={() => setDiaryMode('prose')}
                className={`rounded-md px-2 py-1.5 text-[11.5px] font-semibold transition-colors ${
                  diaryMode === 'prose'
                    ? 'bg-[#247a50] text-white'
                    : 'text-[#43564b] hover:bg-[#e8f0e8] dark:text-[#b2c9bc] dark:hover:bg-[#192b23]'
                }`}
              >
                Trang tự sự ({diaryEntries.length})
              </button>
            </div>

            {diaryMode === 'activities' ? (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'work', label: 'Lao động' },
                    { id: 'civic', label: 'Dân chủ' },
                    { id: 'social', label: 'Giao lưu' },
                    { id: 'culture', label: 'Văn hóa' },
                    { id: 'pet', label: 'Thú cưng' },
                    { id: 'rest', label: 'Nghỉ ngơi' },
                    { id: 'care', label: 'Đời sống' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActivityFilter(f.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      activityFilter === f.id
                        ? 'bg-[#247a50] text-white'
                        : 'border border-[#d8e1d7] bg-[#f7faf7] text-[#42554a] hover:bg-[#edf3ec] dark:border-[#2a4035] dark:bg-[#111f19] dark:text-[#b4cabe]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'daily', label: 'Thường nhật' },
                    { id: 'love', label: 'Tình cảm' },
                    { id: 'achievement', label: 'Thành tựu' },
                    { id: 'setback', label: 'Thử thách' },
                    { id: 'pet', label: 'Thú cưng' },
                    { id: 'culture', label: 'Văn hóa' },
                    { id: 'milestone', label: 'Cột mốc' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDiaryFilter(f.id)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      diaryFilter === f.id
                        ? 'bg-[#247a50] text-white'
                        : 'border border-[#d8e1d7] bg-[#f7faf7] text-[#42554a] hover:bg-[#edf3ec] dark:border-[#2a4035] dark:bg-[#111f19] dark:text-[#b4cabe]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </section>

          {diaryMode === 'activities' ? (
            filteredActivities.length > 0 ? (
              <div className="space-y-2">
                {filteredActivities.map((act) => {
                  const meta = ACTIVITY_KIND_META[act.kind] || ACTIVITY_KIND_META.work;
                  return (
                    <article
                      key={act.id}
                      className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3.5 dark:border-[#2c4338] dark:bg-[#16241f]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.tone}`}
                        >
                          {meta.label}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[10.5px] text-[#5c7065] dark:text-[#98b2a4]">
                          <Clock className="h-3 w-3 opacity-75" />
                          N{act.day} · {act.timeLabel} · {act.season}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                        {act.activity}
                      </h4>
                      <p className="mt-1 text-[11.5px] italic leading-relaxed text-[#384d42] dark:text-[#c4dbd0]">
                        “{act.thought}”
                      </p>
                      <div className="mt-2 flex items-center gap-3 border-t border-[#edf2ed] pt-1.5 font-mono-tabular text-[10.5px] text-[#5b7064] dark:border-[#23372d] dark:text-[#93b0a0]">
                        <span>Tâm trạng {act.mood}%</span>
                        <span>Năng lượng {act.energy}%</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#cfd9cf] bg-[#ffffff] p-4 text-center text-xs text-[#5c7065] dark:border-[#2c4338] dark:bg-[#16241f] dark:text-[#98b2a4]">
                Chưa có hoạt động nào thuộc nhóm này trong lịch sử gần đây.
              </div>
            )
          ) : filteredDiary.length > 0 ? (
            <div className="space-y-2.5">
              {filteredDiary.map((entry) => {
                const meta = DIARY_CATEGORY_META[entry.category] || DIARY_CATEGORY_META.milestone;
                return (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3.5 dark:border-[#2c4338] dark:bg-[#16241f]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.tone}`}
                      >
                        {meta.label}
                      </span>
                      <span className="font-mono-tabular text-[10.5px] text-[#5c7065] dark:text-[#98b2a4]">
                        Ngày {entry.day} · Mùa {entry.season}
                      </span>
                    </div>
                    <h4 className="mt-2 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                      {entry.title}
                    </h4>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#35483e] dark:text-[#c7ddd1]">
                      “{entry.body}”
                    </p>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#cfd9cf] bg-[#ffffff] p-4 text-center text-xs text-[#5c7065] dark:border-[#2c4338] dark:bg-[#16241f] dark:text-[#98b2a4]">
              Chưa có trang nhật ký nào thuộc mục này.
            </div>
          )}
        </div>
      ) : subTab === 'family' ? (
        <div className="space-y-4">
          {/* Family Overview Header */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                Gia phả của {citizen.name}
              </h3>
              <span className="text-[11px] text-[#55695e] dark:text-[#a2bcad]">
                {homeName}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#e8efe8] pt-2.5 text-center dark:border-[#24382e]">
              <div>
                <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {generationsPresent}
                </div>
                <div className="text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">Thế hệ</div>
              </div>
              <div>
                <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {totalDescendants}
                </div>
                <div className="text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">Con cháu</div>
              </div>
              <div>
                <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {marriageHistory.length}
                </div>
                <div className="text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">Hôn nhân</div>
              </div>
            </div>
          </section>

          {/* Visual Multi-Generational Pedigree Tree */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              <Users className="h-3.5 w-3.5 text-[#247a50] dark:text-[#72dfa6]" />
              <span>Cây Gia Phả Các Thế Hệ</span>
            </div>

            <div className="space-y-3">
              {/* Tier 1: Grandparents */}
              {grandparentNodes.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#667a6f] dark:text-[#94b0a1]">
                    Đời Ông Bà
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {grandparentNodes.map((gp) => renderPersonCard(gp, 'Ông / Bà'))}
                  </div>
                  <div className="mx-auto my-1 h-3 w-px bg-[#b8ccbd] dark:bg-[#355445]" />
                </div>
              )}

              {/* Tier 2: Parents */}
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#667a6f] dark:text-[#94b0a1]">
                  Đời Cha Mẹ
                </div>
                {parentNodes.length > 0 ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      {parentNodes.map((p) => renderPersonCard(p, 'Cha / Mẹ'))}
                    </div>
                    <div className="mx-auto my-1 h-3 w-px bg-[#b8ccbd] dark:bg-[#355445]" />
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-[#d5dfd6] px-3 py-2 text-[11px] text-[#667a6f] dark:border-[#2b4237] dark:text-[#94b0a1]">
                    Thế hệ đầu tiên đặt chân lập nghiệp tại Thung Lũng Nắng Xanh.
                  </div>
                )}
              </div>

              {/* Tier 3: Current Citizen + Spouse/Partner */}
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#247a50] dark:text-[#78e0aa]">
                  Thế Hệ Hiện Tại
                </div>
                <div className="flex items-stretch gap-2">
                  <div className="flex min-w-0 flex-1 flex-col rounded-lg border-2 border-[#247a50] bg-[#ecf8f1] px-2.5 py-2 dark:border-[#62d49a] dark:bg-[#153024]">
                    <span className="text-[9.5px] font-semibold uppercase tracking-wide text-[#1f6d45] dark:text-[#78e0aa]">
                      Đang xem
                    </span>
                    <span className="truncate text-xs font-bold text-[#17231d] dark:text-[#f2f8f4]">
                      {citizen.name}
                    </span>
                    <span className="truncate text-[10.5px] text-[#3f594b] dark:text-[#b8d4c5]">
                      {citizen.age}t · {citizen.job}
                    </span>
                  </div>

                  {partner && (
                    <>
                      <div className="flex items-center justify-center px-0.5 text-[#c2635b] dark:text-[#f0958d]">
                        <Heart className="h-3.5 w-3.5" />
                      </div>
                      {renderPersonCard(
                        {
                          id: partner.id,
                          name: partner.name,
                          subtitle: `${partner.age}t · ${citizen.relationshipStatus}`,
                          deceased: false,
                          parentIds: partner.parentIds || [],
                          childrenIds: partner.childrenIds || [],
                        },
                        citizen.relationshipStatus === 'Đã kết hôn' ? 'Bạn đời' : 'Người yêu'
                      )}
                    </>
                  )}
                </div>

                {/* Siblings */}
                {siblingNodes.length > 0 && (
                  <div className="mt-2">
                    <div className="mb-1 text-[10px] font-medium text-[#667a6f] dark:text-[#94b0a1]">
                      Anh chị em ruột:
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {siblingNodes.map((sib) => renderPersonCard(sib, 'Anh / Chị / Em'))}
                    </div>
                  </div>
                )}
              </div>

              {/* Tier 4 & 5: Children & Grandchildren */}
              <div>
                <div className="mx-auto my-1 h-3 w-px bg-[#b8ccbd] dark:bg-[#355445]" />
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#667a6f] dark:text-[#94b0a1]">
                  Đời Con Cháu ({totalDescendants})
                </div>
                {childNodes.length > 0 ? (
                  <div className="space-y-2">
                    {childNodes.map(({ child, grandchildren }) => (
                      <div
                        key={child.id}
                        className="rounded-lg border border-[#dce6dd] bg-[#fafcfa] p-2 dark:border-[#263b31] dark:bg-[#121f1a]"
                      >
                        <div className="flex">{renderPersonCard(child, 'Con')}</div>
                        {grandchildren.length > 0 && (
                          <div className="mt-2 border-l-2 border-[#b8ccbd] pl-2.5 dark:border-[#355445]">
                            <div className="mb-1 text-[9.5px] font-semibold uppercase text-[#667a6f] dark:text-[#94b0a1]">
                              Đời Cháu ({grandchildren.length})
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {grandchildren.map((gc) => renderPersonCard(gc, 'Cháu'))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-dashed border-[#d5dfd6] px-3 py-2 text-[11px] text-[#667a6f] dark:border-[#2b4237] dark:text-[#94b0a1]">
                    Chưa có con cái. Các cặp vợ chồng trong độ tuổi 22–45 có thể tự nhiên sinh con theo thời gian.
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Marriage & Divorce History */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                Lịch Sử Kết Hôn & Ly Hôn
              </h4>
              <span className="text-[10.5px] text-[#5c7065] dark:text-[#98b2a4]">
                {citizen.relationshipStatus}
              </span>
            </div>

            {marriageHistory.length > 0 ? (
              <div className="space-y-2">
                {marriageHistory.map((rec) => {
                  const partnerLiving = world.citizens.find((c) => c.id === rec.partnerId);
                  const isDivorced = rec.status === 'divorced';
                  const isWidowed = rec.status === 'widowed';
                  return (
                    <div
                      key={rec.id}
                      className={`rounded-lg border p-2.5 text-xs ${
                        isDivorced
                          ? 'border-[#ebd6cf] bg-[#fdf6f4] dark:border-[#4b312a] dark:bg-[#241816]'
                          : isWidowed
                            ? 'border-[#ded9eb] bg-[#f8f6fc] dark:border-[#3c3450] dark:bg-[#1e1a28]'
                            : 'border-[#cde3d4] bg-[#f2faf5] dark:border-[#2c523e] dark:bg-[#13261d]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold">
                          {isDivorced ? (
                            <HeartCrack className="h-3.5 w-3.5 text-[#b54d3c] dark:text-[#f09a8b]" />
                          ) : (
                            <Heart className="h-3.5 w-3.5 text-[#247a50] dark:text-[#78e0aa]" />
                          )}
                          {partnerLiving ? (
                            <button
                              type="button"
                              onClick={() => jumpToCitizen(partnerLiving.id)}
                              className="text-[#17231d] hover:underline dark:text-[#f2f8f4]"
                            >
                              {rec.partnerName}
                            </button>
                          ) : (
                            <span className="text-[#4a5751] dark:text-[#b4c4bc]">
                              {rec.partnerName} (đã khuất)
                            </span>
                          )}
                        </div>
                        <span className="font-mono-tabular text-[10.5px] text-[#55695e] dark:text-[#a2bcad]">
                          Ngày {rec.marriedDay}
                          {rec.endedDay ? ` – N${rec.endedDay}` : ' – Nay'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-[#465a4f] dark:text-[#bfd4c8]">
                        {isDivorced
                          ? 'Đã ly hôn'
                          : isWidowed
                            ? 'Trọn đời bên nhau (bạn đời đã khuất)'
                            : 'Đang kết hôn hạnh phúc'}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#586b60] dark:text-[#a7bfb2]">
                        {rec.note}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[#5c7065] dark:text-[#9bb5a7]">
                {citizen.relationshipStatus === 'Đang hẹn hò' && partner
                  ? `Hiện đang hẹn hò với ${partner.name}, chưa tổ chức lễ cưới.`
                  : citizen.exPartnerName
                    ? `Chưa từng kết hôn (từng hẹn hò và chia tay với ${citizen.exPartnerName}).`
                    : 'Chưa có lịch sử kết hôn hay ly hôn nào được ghi nhận.'}
              </p>
            )}
          </section>
        </div>
      ) : (
        <>
          {/* Citizen Identity & Authentic Inner Life (Pure Observation) */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <h3 className="truncate font-display text-lg font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {citizen.name}
                </h3>
                <EmotionIconBadge emotion={citizen.emotion} showLabel size="md" />
              </div>
              <span className="shrink-0 font-mono-tabular text-xs text-[#4e6257] dark:text-[#aec5b8]">
                {citizen.age} tuổi · {citizen.stage}
              </span>
            </div>

            <p className="mt-1 text-xs text-[#465a4f] dark:text-[#b6cdc0]">
              Nghề nghiệp: <span className="font-medium text-[#17231d] dark:text-[#edf6f1]">{citizen.job}</span> · {citizen.personality}
            </p>

            {citizen.emotion && (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-[#e3eae2] bg-[#f8fbf8] px-2.5 py-2 text-[11.5px] dark:border-[#253a30] dark:bg-[#12201a]">
                <EmotionIconBadge emotion={citizen.emotion} size="md" />
                <div className="min-w-0 flex-1 leading-snug text-[#2e4338] dark:text-[#cde2d7]">
                  <span className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    Cảm xúc lúc này ({citizen.emotion.label} · {citizen.emotion.intensity}%):{' '}
                  </span>
                  {citizen.emotion.cause}
                </div>
              </div>
            )}

            {officeMeta && (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#c8e3d2] bg-[#edf7f1] p-2.5 text-xs dark:border-[#2e5240] dark:bg-[#163024]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1f7046] dark:text-[#72dfa6]" />
                <div>
                  <div className="font-semibold text-[#1a5f3b] dark:text-[#7de0ac]">
                    Chức vụ do dân bầu: {officeMeta.title}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#395545] dark:text-[#c0dbcc]">
                    {officeMeta.dutySummary}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-3 space-y-2 border-t border-[#e6ece5] pt-3 text-xs dark:border-[#263b31]">
              <div>
                <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Đang làm: </span>
                <span className="text-[#17231d] dark:text-[#edf6f1]">{citizen.activity}</span>
              </div>
              <div>
                <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Suy nghĩ lúc này: </span>
                <span className="italic text-[#23382d] dark:text-[#d8eae0]">
                  “{citizen.freeWillThought}”
                </span>
              </div>
              {citizen.dailyIntention && (
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Dự định hôm nay: </span>
                  <span className="text-[#17231d] dark:text-[#edf6f1]">{citizen.dailyIntention}</span>
                </div>
              )}
              <div>
                <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Mong muốn cá nhân: </span>
                <span className="text-[#1d633e] dark:text-[#7ce0ab]">{citizen.personalWish}</span>
              </div>
              <div>
                <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Tình cảm: </span>
                {partner ? (
                  <>
                    <span className="text-[#17231d] dark:text-[#edf6f1]">
                      {citizen.relationshipStatus || 'Đã kết hôn'} với{' '}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCitizen(partner.id);
                        onFocusCitizen(partner.id);
                      }}
                      className="font-semibold text-[#9a6714] hover:underline dark:text-[#f0c56e]"
                    >
                      {partner.name}
                    </button>
                  </>
                ) : (
                  <span className="text-[#17231d] dark:text-[#edf6f1]">
                    {citizen.relationshipStatus === 'Vừa chia tay' && citizen.exPartnerName
                      ? `Vừa chia tay ${citizen.exPartnerName}`
                      : citizen.relationshipStatus || 'Độc thân'}
                  </span>
                )}
              </div>
              {rival && (
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Bất đồng quan điểm với: </span>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCitizen(rival.id);
                      onFocusCitizen(rival.id);
                    }}
                    className="font-semibold text-[#a84436] hover:underline dark:text-[#f09d8d]"
                  >
                    {rival.name}
                  </button>
                </div>
              )}
              {citizen.parents.length > 0 && (
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Cha mẹ: </span>
                  <span className="text-[#17231d] dark:text-[#e6f1eb]">{citizen.parents.join(' & ')}</span>
                </div>
              )}
            </div>

            {/* Vital & Civic Meters */}
            <div className="mt-3.5 space-y-2 border-t border-[#e6ece5] pt-3 dark:border-[#263b31]">
              {[
                { label: 'Hạnh phúc', value: Math.round(citizen.mood), color: 'bg-[#d99b26] dark:bg-[#f0c05a]' },
                { label: 'Sức khỏe', value: Math.round(citizen.health), color: 'bg-[#268a58] dark:bg-[#65d99e]' },
                { label: 'Độ no', value: Math.round(citizen.hunger), color: 'bg-[#2b7a9b] dark:bg-[#6cbde0]' },
                { label: 'Năng lượng', value: Math.round(citizen.energy), color: 'bg-[#6b8e3e] dark:bg-[#9fd667]' },
                { label: 'Tuân thủ luật', value: Math.round(citizen.lawCompliance), color: 'bg-[#4f64a8] dark:bg-[#8fa6f0]' },
              ].map((stat) => (
                <div key={stat.label} className="flex items-center justify-between gap-3 text-[11.5px]">
                  <span className="w-24 text-[#4c6055] dark:text-[#b2c9bc]">{stat.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e3eae2] dark:bg-[#24392f]">
                    <div
                      className={`h-full rounded-full ${stat.color}`}
                      style={{ width: `${Math.max(0, Math.min(100, stat.value))}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular w-9 text-right font-semibold text-[#17231d] dark:text-[#f0f7f3]">
                    {stat.value}%
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Everyday Human Life: Home, Economy, Pet, Dreams, Belief & Origin */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <h4 className="mb-2.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              Đời sống thường nhật, Niềm tin & Hoàn cảnh
            </h4>
            <div className="space-y-2 text-xs">
              <div className="flex items-start gap-2">
                <Home className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3e7b57] dark:text-[#78dba4]" />
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Tổ ấm: </span>
                  <span className="text-[#17231d] dark:text-[#edf6f1]">{homeName}</span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Coins className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b87b16] dark:text-[#f2c464]" />
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Tài chính: </span>
                  <span className="font-mono-tabular font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    {wealth} Đồng Nắng
                  </span>
                  <span className="ml-1.5 text-[11px] text-[#55695e] dark:text-[#a2bcad]">
                    · {economicTier}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <PawPrint className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#a86a3a] dark:text-[#e6a975]" />
                <div className="min-w-0 flex-1">
                  <div>
                    <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Thú cưng: </span>
                    <span className="text-[#17231d] dark:text-[#edf6f1]">
                      {citizen.pet
                        ? `${citizen.pet.type} ${citizen.pet.name} (đang đi dạo cùng chủ trong 3D)`
                        : 'Chưa nuôi thú cưng riêng (thích ngắm cừu & gà ở đồng cỏ)'}
                    </span>
                  </div>
                  {citizen.pet && (
                    <div className="mt-1 flex items-center gap-2 text-[10.5px] text-[#5c7065] dark:text-[#9cb7a8]">
                      <span>Gắn bó</span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e6ebe4] dark:bg-[#23372e]">
                        <div
                          className="h-full rounded-full bg-[#c97e3b] dark:bg-[#f0b375]"
                          style={{ width: `${Math.max(10, Math.min(100, Math.round(citizen.petBond || 75)))}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular font-semibold">
                        {Math.round(citizen.petBond || 75)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Utensils className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b86728] dark:text-[#f0b374]" />
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Ẩm thực yêu thích: </span>
                  <span className="text-[#17231d] dark:text-[#edf6f1]">
                    {citizen.favoriteDish || 'Bánh Mật Hoa Rừng nướng mật ong ấm'}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Music className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6e52a8] dark:text-[#c4a8f5]" />
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Ca hát & Văn nghệ: </span>
                  <span className="text-[#17231d] dark:text-[#edf6f1]">
                    {citizen.musicTalent || 'Hát dân ca Nắng Xanh bên lửa trại'}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <MoonStar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4f64a8] dark:text-[#9cb2f5]" />
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Giấc mơ đêm qua: </span>
                  <span className="italic text-[#2c3e34] dark:text-[#d0e2d8]">{lastDream}</span>
                </div>
              </div>

              <div className="border-t border-[#e6ece5] pt-2 dark:border-[#263b31]">
                <div>
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Niềm tin / Tín ngưỡng: </span>
                  <span className="text-[#17231d] dark:text-[#edf6f1]">{beliefSystem}</span>
                </div>
                <div className="mt-1">
                  <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Ký ức về nguồn gốc: </span>
                  <span className="italic text-[#35493e] dark:text-[#c7dcd0]">{originLegend}</span>
                </div>
              </div>

              <div
                className={`flex items-start gap-2 rounded-lg p-2 ${
                  isGrieving
                    ? 'bg-[#f4eff7] text-[#4c3b61] dark:bg-[#272033] dark:text-[#d5c6eb]'
                    : 'bg-[#f4f8f3] text-[#2c3e34] dark:bg-[#12201a] dark:text-[#cfe3d8]'
                }`}
              >
                <Heart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c2635b] dark:text-[#f0958d]" />
                <div className="text-[11.5px] leading-snug">
                  <span className="font-semibold">
                    {isGrieving ? 'Đang thương tiếc: ' : 'Tâm trạng & Vận may: '}
                  </span>
                  {emotionalNote}
                </div>
              </div>

              {citizen.dramaNote && (
                <div className="rounded-lg border border-[#ebe0c5] bg-[#fdf8ec] px-2.5 py-2 text-[11.5px] leading-snug text-[#6b4f1b] dark:border-[#47391e] dark:bg-[#261f12] dark:text-[#f2d498]">
                  <span className="font-semibold">Chuyện làng & Drama gần đây: </span>
                  {citizen.dramaNote}
                </div>
              )}
            </div>
          </section>

          {/* Personal Values Compass */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              <Compass className="h-3.5 w-3.5 text-[#24754b] dark:text-[#72dfa6]" />
              La bàn giá trị sống
            </div>
            <div className="grid grid-cols-5 gap-1.5 text-center">
              {(Object.keys(VALUE_LABELS) as ValueAxis[]).map((axis) => (
                <div
                  key={axis}
                  className="rounded-lg border border-[#e5ebe4] bg-[#f5f8f4] px-1 py-2 dark:border-[#263b31] dark:bg-[#101c17]"
                >
                  <div className="font-mono-tabular text-xs font-bold text-[#17231d] dark:text-[#f2f8f4]">
                    {citizen.values[axis]}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#4e6257] dark:text-[#a8c0b3]">
                    {VALUE_LABELS[axis]}
                  </div>
                </div>
              ))}
            </div>

            {latestBallot && (
              <div className="mt-3 border-t border-[#e6ece5] pt-2.5 text-xs dark:border-[#263b31]">
                <div className="font-semibold text-[#1f7046] dark:text-[#72dfa6]">
                  Lá phiếu kỳ này: {latestBallot.proposalTitle}
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#45594e] dark:text-[#bfd4c8]">
                  “{latestBallot.wishStatement}”
                </p>
              </div>
            )}
          </section>

          {/* Memories */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <h4 className="mb-2 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              Ký ức đời sống
            </h4>
            <ul className="space-y-1.5 text-xs text-[#2c3e34] dark:text-[#d0e2d8]">
              {citizen.memories.map((m, i) => (
                <li key={i} className="leading-relaxed">
                  · {m}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
};
