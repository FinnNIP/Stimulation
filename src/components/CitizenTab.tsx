import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Brain,
  Briefcase,
  Calendar,
  ChevronRight,
  Clock,
  Cloud,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Eye,
  Flame,
  Frown,
  GitBranch,
  Heart,
  HeartCrack,
  Home,
  Lightbulb,
  Loader2,
  Moon,
  MoonStar,
  Music,
  Network,
  PawPrint,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Sprout,
  Sun,
  User as UserIcon,
  Users,
  Utensils,
  Video,
  X,
} from 'lucide-react';
import {
  requestCitizenAIDailyDiary,
  requestCitizenAIThought,
} from '../lib/citizenAi';
import {
  DAYS_PER_YEAR,
  EMOTION_LABELS,
  getDaysUntilNextBirthday,
  getEconomicTier,
  HUMAN_FLAW_META,
  OFFICE_META,
  SKILL_DOMAINS_META,
  TRAIT_AXES_META,
  VALUE_LABELS,
} from '../sim/engine';
import {
  ActivityKind,
  Citizen,
  CitizenEmotionState,
  CitizenEmotionType,
  DeceasedAncestor,
  DiaryEntryCategory,
  FriendshipRelationTag,
  LifeStage,
  MilestoneCategory,
  SkillDomain,
  ValueAxis,
  WorldState,
} from '../sim/types';
import { CitizenSkillsChart } from './CitizenSkillsChart';
import { ExemplaryCitizensBoard } from './ExemplaryCitizensBoard';
import { InteractionTimelineChart } from './InteractionTimelineChart';
import { RelationshipNetworkGraph } from './RelationshipNetworkGraph';

interface CitizenTabProps {
  world: WorldState;
  selectedCitizenId: number | null;
  followingCitizenId: number | null;
  onSelectCitizen: (id: number | null) => void;
  onFocusCitizen: (id: number) => void;
  onStopFollow: () => void;
  onWorldMutated?: () => void;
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
  angry: {
    Icon: Flame,
    iconColor: 'text-[#c92a2a] dark:text-[#ff7b7b]',
    bgTone: 'bg-[#fef0f0] border-[#f4c7c7] dark:bg-[#2f1414] dark:border-[#5e2727]',
  },
  envious: {
    Icon: Eye,
    iconColor: 'text-[#1b7a3d] dark:text-[#74e89b]',
    bgTone: 'bg-[#eefaf1] border-[#bfe5ca] dark:bg-[#102918] dark:border-[#245735]',
  },
  greedy: {
    Icon: Coins,
    iconColor: 'text-[#b56c08] dark:text-[#ffd15c]',
    bgTone: 'bg-[#fff7e3] border-[#f0d9a3] dark:bg-[#2b200c] dark:border-[#574016]',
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
  stage?: LifeStage;
  birthDay?: number;
  deceased: boolean;
  passedDay?: number;
  parentIds: number[];
  siblingIds: number[];
  childrenIds: number[];
};

const STAGE_BADGE_TONE: Record<LifeStage, string> = {
  'Trẻ em':
    'border-[#f0d8a8] bg-[#fef8ea] text-[#9a6310] dark:border-[#523f19] dark:bg-[#292010] dark:text-[#f5cb6e]',
  'Thanh niên':
    'border-[#bfe0df] bg-[#edf9f8] text-[#1c6b66] dark:border-[#244f4c] dark:bg-[#102927] dark:text-[#74e0d8]',
  'Trưởng thành':
    'border-[#c5ddd0] bg-[#eff8f3] text-[#1f6a43] dark:border-[#2a523e] dark:bg-[#13291f] dark:text-[#78e0aa]',
  'Cao tuổi':
    'border-[#d8d3e8] bg-[#f6f4fb] text-[#594782] dark:border-[#3c3354] dark:bg-[#1f1a2c] dark:text-[#c7b5f0]',
};

const RELATION_TAG_TONE: Record<FriendshipRelationTag, string> = {
  'Bạn đời':
    'border-[#f0ccd4] bg-[#fef1f4] text-[#b83b54] dark:border-[#572936] dark:bg-[#2b151c] dark:text-[#fa93a8]',
  'Người yêu':
    'border-[#f2d0d8] bg-[#fff2f5] text-[#be425b] dark:border-[#592b38] dark:bg-[#2d161d] dark:text-[#fba0b2]',
  'Gia đình':
    'border-[#ebd9b5] bg-[#fdf8ea] text-[#966110] dark:border-[#523f1a] dark:bg-[#292010] dark:text-[#f5cc6e]',
  'Bạn thân':
    'border-[#c5ddd0] bg-[#eff8f3] text-[#1f6a43] dark:border-[#2a523e] dark:bg-[#13291f] dark:text-[#78e0aa]',
  'Đồng nghiệp':
    'border-[#c5ddea] bg-[#f0f7fc] text-[#1f6582] dark:border-[#284857] dark:bg-[#12242d] dark:text-[#7bd5f5]',
  'Quen biết':
    'border-[#d4dfd7] bg-[#f4f8f5] text-[#455c4f] dark:border-[#2b4237] dark:bg-[#13211b] dark:text-[#a8c2b4]',
  'Bất đồng':
    'border-[#eccfc7] bg-[#fdf3f0] text-[#a84434] dark:border-[#542d26] dark:bg-[#291714] dark:text-[#f29c8c]',
};

function formatBirthDayLabel(birthDay?: number): string {
  if (typeof birthDay !== 'number') return 'Thế hệ lập làng';
  if (birthDay >= 1) return `Ngày ${birthDay}`;
  return `Trước lập làng (N${birthDay})`;
}

function resolvePersonById(world: WorldState, id: number): FamilyPersonNode | null {
  const living = world.citizens.find((c) => c.id === id);
  if (living) {
    return {
      id: living.id,
      name: living.name,
      subtitle: `${living.age}t · ${living.job}`,
      stage: living.stage,
      birthDay: living.birthDay,
      deceased: false,
      parentIds: living.parentIds || [],
      siblingIds: living.siblingIds || [],
      childrenIds: living.childrenIds || [],
    };
  }
  const anc = (world.deceasedAncestors || []).find((a: DeceasedAncestor) => a.id === id);
  if (anc) {
    return {
      id: anc.id,
      name: anc.name,
      subtitle: `Đã khuất (N${anc.passedDay}, thọ ${anc.ageAtPassing}t)`,
      birthDay: anc.birthDay,
      deceased: true,
      passedDay: anc.passedDay,
      parentIds: anc.parentIds || [],
      siblingIds: anc.siblingIds || [],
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
  onWorldMutated,
}) => {
  const [subTab, setSubTab] = useState<'profile' | 'relationships' | 'biography' | 'family' | 'diary'>('profile');
  const [searchQuery, setSearchQuery] = useState('');
  const [skillFilter, setSkillFilter] = useState<'all' | SkillDomain>('all');
  const [onlyProficient, setOnlyProficient] = useState(false);
  const [timelinePartnerId, setTimelinePartnerId] = useState<number | null>(null);
  const [diaryMode, setDiaryMode] = useState<'activities' | 'prose'>('activities');
  const [diaryFilter, setDiaryFilter] = useState<'all' | DiaryEntryCategory>('all');
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityKind>('all');
  const [milestoneFilter, setMilestoneFilter] = useState<'all' | MilestoneCategory>('all');
  const [aiThinking, setAiThinking] = useState(false);
  const [aiThinkError, setAiThinkError] = useState<string | null>(null);
  const [aiDiaryLoading, setAiDiaryLoading] = useState(false);
  const [aiDiaryError, setAiDiaryError] = useState<string | null>(null);
  const autoDiaryRequestedRef = useRef<Set<string>>(new Set());

  const citizen = world.citizens.find((c) => c.id === selectedCitizenId) || null;
  const citizenId = citizen?.id ?? null;

  useEffect(() => {
    setAiThinkError(null);
    setAiDiaryError(null);
    setTimelinePartnerId(null);
  }, [citizenId]);

  // Automatically compose today's 1-sentence personal diary via Gemini when viewing Nhật ký cá nhân
  useEffect(() => {
    if (subTab !== 'diary' || !citizen) return;
    const alreadyWrittenToday = (citizen.aiDiaryDays || []).includes(world.day);
    const key = `${citizen.id}-${world.day}`;
    if (alreadyWrittenToday || autoDiaryRequestedRef.current.has(key)) return;

    autoDiaryRequestedRef.current.add(key);
    const controller = new AbortController();
    setAiDiaryLoading(true);
    setAiDiaryError(null);

    requestCitizenAIDailyDiary(world, citizen, controller.signal)
      .then(() => {
        onWorldMutated?.();
      })
      .catch((err: any) => {
        if (err?.name === 'AbortError') {
          autoDiaryRequestedRef.current.delete(key);
          return;
        }
        setAiDiaryError(err?.message || 'Không thể sinh câu nhật ký hôm nay từ Gemini AI.');
      })
      .finally(() => {
        setAiDiaryLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [subTab, citizenId, world.day]);

  const handleTriggerAIThink = async () => {
    if (!citizen || aiThinking) return;
    setAiThinking(true);
    setAiThinkError(null);
    try {
      await requestCitizenAIThought(world, citizen);
      onWorldMutated?.();
    } catch (err: any) {
      setAiThinkError(err?.message || 'Không thể kết nối Gemini AI để cư dân suy luận.');
    } finally {
      setAiThinking(false);
    }
  };

  const handleGenerateDailyDiary = async () => {
    if (!citizen || aiDiaryLoading) return;
    setAiDiaryLoading(true);
    setAiDiaryError(null);
    try {
      await requestCitizenAIDailyDiary(world, citizen);
      autoDiaryRequestedRef.current.add(`${citizen.id}-${world.day}`);
      onWorldMutated?.();
    } catch (err: any) {
      setAiDiaryError(err?.message || 'Không thể sinh câu nhật ký hôm nay từ Gemini AI.');
    } finally {
      setAiDiaryLoading(false);
    }
  };

  if (!citizen) {
    const normalizeText = (text: string) =>
      text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');

    const normalizedQuery = normalizeText(searchQuery.trim());
    const activeSkillMeta =
      skillFilter === 'all'
        ? null
        : SKILL_DOMAINS_META.find((m) => m.key === skillFilter) || null;

    const filteredCitizens = world.citizens
      .filter((c) => {
        if (normalizedQuery) {
          const officeTitle = c.civicOffice ? OFFICE_META[c.civicOffice].shortTitle : '';
          const specLabel = c.assignedSpecialization
            ? SKILL_DOMAINS_META.find((m) => m.key === c.assignedSpecialization)?.label || ''
            : '';
          const haystack = normalizeText(
            `${c.name} ${c.job} ${c.activity} ${officeTitle} ${specLabel}`
          );
          if (!haystack.includes(normalizedQuery)) return false;
        }

        if (skillFilter !== 'all') {
          const score = Math.round(c.skills?.[skillFilter] ?? 0);
          if (onlyProficient) {
            return score >= 60;
          }
          const topKey = c.skills
            ? SKILL_DOMAINS_META.reduce((best, item) =>
                (c.skills[item.key] ?? 0) > (c.skills[best.key] ?? 0) ? item : best
              ).key
            : null;
          return (
            score >= 55 ||
            c.assignedSpecialization === skillFilter ||
            (c.age > 4 && topKey === skillFilter)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (skillFilter !== 'all') {
          const diff = (b.skills?.[skillFilter] ?? 0) - (a.skills?.[skillFilter] ?? 0);
          if (diff !== 0) return diff;
        }
        return a.id - b.id;
      });

    const hasActiveFilters = Boolean(normalizedQuery) || skillFilter !== 'all';

    return (
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
            Cư dân thung lũng ({filteredCitizens.length}
            {hasActiveFilters ? `/${world.citizens.length}` : ''})
          </h3>
          <span className="text-[11px] text-[#52665b] dark:text-[#a6bfb1]">
            Bấm để quan sát đời sống
          </span>
        </div>

        {/* Exemplary Citizens Honor Board */}
        <ExemplaryCitizensBoard
          world={world}
          onSelectCitizen={onSelectCitizen}
          onFocusCitizen={onFocusCitizen}
        />

        {/* Search Input + Skill Specialization Filters */}
        <div className="space-y-2 rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3 dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#647a6e] dark:text-[#90ad9f]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên cư dân, nghề nghiệp, hoạt động..."
              aria-label="Tìm kiếm cư dân"
              className="w-full rounded-lg border border-[#d4dfd5] bg-[#f7faf7] py-1.5 pr-7 pl-8 text-xs text-[#17231d] placeholder:text-[#6e8277] focus:border-[#247a50] focus:bg-[#ffffff] focus:outline-none dark:border-[#2c4338] dark:bg-[#101d18] dark:text-[#f0f7f3] dark:placeholder:text-[#829f90] dark:focus:border-[#6de0a3] dark:focus:bg-[#13241d]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[#5c7065] hover:bg-[#e6efe7] hover:text-[#17231d] dark:text-[#9cb7a8] dark:hover:bg-[#1f342a] dark:hover:text-[#f0f7f3]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSkillFilter('all');
                setOnlyProficient(false);
              }}
              className={`whitespace-nowrap rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                skillFilter === 'all'
                  ? 'bg-[#247a50] text-white'
                  : 'border border-[#d8e1d7] bg-[#f7faf7] text-[#42554a] hover:bg-[#edf3ec] dark:border-[#2a4035] dark:bg-[#111f19] dark:text-[#b4cabe] dark:hover:bg-[#192c24]'
              }`}
            >
              Tất cả
            </button>
            {SKILL_DOMAINS_META.map((meta) => {
              const active = skillFilter === meta.key;
              return (
                <button
                  key={meta.key}
                  type="button"
                  onClick={() => setSkillFilter(active ? 'all' : meta.key)}
                  className={`whitespace-nowrap rounded-md px-2 py-1 text-[10.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#247a50] text-white'
                      : 'border border-[#d8e1d7] bg-[#f7faf7] text-[#42554a] hover:bg-[#edf3ec] dark:border-[#2a4035] dark:bg-[#111f19] dark:text-[#b4cabe] dark:hover:bg-[#192c24]'
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          {activeSkillMeta && (
            <div className="flex items-center justify-between gap-2 border-t border-[#e8efe8] pt-2 text-[10.5px] dark:border-[#24382e]">
              <span className="truncate text-[#4d6257] dark:text-[#a8c2b4]">
                Xếp hạng theo <strong className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">{activeSkillMeta.label}</strong> cao nhất
              </span>
              <button
                type="button"
                onClick={() => setOnlyProficient((v) => !v)}
                className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  onlyProficient
                    ? 'border-[#247a50] bg-[#e9f6ef] text-[#1b643f] dark:border-[#5fd69b] dark:bg-[#143023] dark:text-[#7ee2ae]'
                    : 'border-[#d6e0d7] bg-transparent text-[#55695e] hover:border-[#247a50] dark:border-[#2b4337] dark:text-[#9cb7a8]'
                }`}
              >
                {onlyProficient ? 'Đang lọc: Giỏi ≥60' : 'Chỉ lọc giỏi (≥60)'}
              </button>
            </div>
          )}
        </div>

        {filteredCitizens.length > 0 ? (
          <div className="divide-y divide-[#e6ece5] rounded-xl border border-[#d6dfd5] bg-[#ffffff] dark:divide-[#263b31] dark:border-[#2c4338] dark:bg-[#16241f]">
            {filteredCitizens.map((c) => {
              const officeMeta = c.civicOffice ? OFFICE_META[c.civicOffice] : null;
              const tier = c.economicTier || getEconomicTier(c.wealth ?? 50);
              const tierColor =
                tier === 'Sung túc'
                  ? 'text-[#9e6b10] dark:text-[#f2c464]'
                  : tier === 'Khó khăn'
                    ? 'text-[#a34d3b] dark:text-[#f09d8b]'
                    : 'text-[#5d7166] dark:text-[#99b3a5]';
              const topSkillMeta =
                c.age > 4 && c.skills
                  ? SKILL_DOMAINS_META.reduce((best, item) =>
                      (c.skills[item.key] ?? 0) > (c.skills[best.key] ?? 0) ? item : best
                    )
                  : null;
              const filteredSkillScore =
                skillFilter !== 'all' ? Math.round(c.skills?.[skillFilter] ?? 0) : null;
              const isAssignedMatch =
                skillFilter !== 'all' && c.assignedSpecialization === skillFilter;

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
                    {activeSkillMeta && filteredSkillScore !== null ? (
                      <div className="font-mono-tabular text-[10.5px] font-semibold text-[#1d6640] dark:text-[#78e0aa]">
                        {activeSkillMeta.label} {filteredSkillScore}/100
                        {isAssignedMatch ? ' · Đang theo' : ''}
                      </div>
                    ) : (
                      <div
                        className={`text-[10.5px] font-medium ${c.age <= 4 ? 'text-[#5d7166] dark:text-[#99b3a5]' : tierColor}`}
                      >
                        {c.age <= 4
                          ? 'Cùng cha mẹ'
                          : topSkillMeta
                            ? `${topSkillMeta.label} · ${tier}`
                            : tier}
                        {c.pet ? ` · ${c.pet.type}` : ''}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#cfd9cf] bg-[#ffffff] p-5 text-center dark:border-[#2c4338] dark:bg-[#16241f]">
            <p className="text-xs text-[#55695e] dark:text-[#9cb7a8]">
              Không tìm thấy cư dân nào phù hợp với bộ lọc hiện tại.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSkillFilter('all');
                setOnlyProficient(false);
              }}
              className="mt-2.5 inline-flex items-center gap-1 rounded-lg border border-[#c8d8cc] bg-[#f4f9f5] px-3 py-1.5 text-[11px] font-semibold text-[#1e6a44] hover:bg-[#e8f4ec] dark:border-[#2c4c3c] dark:bg-[#13261d] dark:text-[#78e0aa] dark:hover:bg-[#1a3327]"
            >
              Đặt lại bộ lọc
            </button>
          </div>
        )}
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
          stage: match.stage,
          birthDay: match.birthDay,
          deceased: false,
          parentIds: match.parentIds || [],
          siblingIds: match.siblingIds || [],
          childrenIds: match.childrenIds || [],
        });
      } else {
        parentNodes.push({
          id: -(idx + 1),
          name: pName,
          subtitle: 'Thế hệ trước',
          deceased: true,
          parentIds: [],
          siblingIds: [],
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

  // Siblings resolved from explicit siblingIds + shared parentIds (both living & deceased, deduplicated)
  const siblingMap = new Map<number, FamilyPersonNode>();
  for (const sid of citizen.siblingIds || []) {
    if (sid === citizen.id || siblingMap.has(sid)) continue;
    const resolved = resolvePersonById(world, sid);
    if (resolved) siblingMap.set(sid, resolved);
  }
  if ((citizen.parentIds || []).length > 0) {
    const pSet = new Set(citizen.parentIds);
    for (const cand of world.citizens) {
      if (cand.id === citizen.id || siblingMap.has(cand.id)) continue;
      if ((cand.parentIds || []).some((pid) => pSet.has(pid))) {
        const resolved = resolvePersonById(world, cand.id);
        if (resolved) siblingMap.set(cand.id, resolved);
      }
    }
    for (const anc of world.deceasedAncestors || []) {
      if (anc.id === citizen.id || siblingMap.has(anc.id)) continue;
      if ((anc.parentIds || []).some((pid) => pSet.has(pid))) {
        const resolved = resolvePersonById(world, anc.id);
        if (resolved) siblingMap.set(anc.id, resolved);
      }
    }
  }
  const siblingNodes = Array.from(siblingMap.values());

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
  const daysToNextBirthday = getDaysUntilNextBirthday(
    world.day,
    typeof citizen.birthDay === 'number'
      ? citizen.birthDay
      : world.day - citizen.age * DAYS_PER_YEAR
  );

  const jumpToCitizen = (targetId: number) => {
    const living = world.citizens.find((c: Citizen) => c.id === targetId);
    if (!living) return;
    onSelectCitizen(living.id);
    onFocusCitizen(living.id);
  };

  const renderPersonCard = (node: FamilyPersonNode, roleLabel?: string) => {
    const isClickable = !node.deceased && node.id > 0;
    const stageTone = node.stage ? STAGE_BADGE_TONE[node.stage] : '';
    return (
      <button
        key={`${roleLabel || 'p'}-${node.id}-${node.name}`}
        type="button"
        disabled={!isClickable}
        onClick={() => isClickable && jumpToCitizen(node.id)}
        className={`group flex min-w-0 flex-1 flex-col rounded-lg border px-2.5 py-2 text-left transition-colors ${
          node.deceased
            ? 'cursor-default border-[#dcdad5] bg-[#f4f3ef] text-[#5c5a55] dark:border-[#343638] dark:bg-[#191d1d] dark:text-[#a6ada9]'
            : 'border-[#cfe0d3] bg-[#f7fbf8] hover:border-[#247a50] hover:bg-[#edf7f0] dark:border-[#2c4438] dark:bg-[#12211b] dark:hover:border-[#68dba0] dark:hover:bg-[#193026]'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          {roleLabel ? (
            <span className="truncate text-[9.5px] font-semibold uppercase tracking-wide text-[#5a7064] dark:text-[#92b0a0]">
              {roleLabel}
            </span>
          ) : (
            <span />
          )}
          {isClickable && (
            <ChevronRight className="h-3 w-3 shrink-0 text-[#5a7064] opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1f7046] dark:text-[#92b0a0] dark:group-hover:text-[#78e0aa]" />
          )}
        </div>
        <span className="truncate text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
          {node.name}
        </span>
        <span className="truncate text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">
          {node.subtitle}
        </span>
        {node.stage && !node.deceased && (
          <span
            className={`mt-1 inline-flex w-fit rounded border px-1.5 py-0.5 text-[9px] font-semibold ${stageTone}`}
          >
            {node.stage}
          </span>
        )}
      </button>
    );
  };

  const isFollowingThis = followingCitizenId === citizen.id;
  const diaryEntries = citizen.diary || [];
  const aiDiaryEntries = diaryEntries.filter((d) => d.aiGenerated);
  const todayAiDiary = aiDiaryEntries.find((d) => d.day === world.day) || null;
  const activityHistory = citizen.activityHistory || [];
  const milestones = citizen.milestones || [];
  const traits = citizen.traits || { extraversion: 55, optimism: 60, ambition: 50 };
  const isYoungChild = citizen.age <= 4;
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

      {/* Citizen 5-Tab Switcher ('Hồ sơ' | 'Mối quan hệ' | 'Tiểu sử' | 'Cây gia đình' | 'Nhật ký') */}
      <div className="flex items-center justify-between gap-0.5 overflow-x-auto rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-1 dark:border-[#2c4338] dark:bg-[#14231d]">
        <button
          type="button"
          onClick={() => setSubTab('profile')}
          className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
            subTab === 'profile'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <UserIcon className="h-3 w-3 shrink-0" />
          <span>Hồ sơ</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('relationships')}
          className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
            subTab === 'relationships'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <Network className="h-3 w-3 shrink-0" />
          <span>Mối quan hệ</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('biography')}
          className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
            subTab === 'biography'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <ScrollText className="h-3 w-3 shrink-0" />
          <span>Tiểu sử</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('family')}
          className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
            subTab === 'family'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <GitBranch className="h-3 w-3 shrink-0" />
          <span>Cây gia đình</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('diary')}
          className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
            subTab === 'diary'
              ? 'bg-[#247a50] text-white'
              : 'text-[#42554a] hover:bg-[#eef3ee] dark:text-[#b8cfc2] dark:hover:bg-[#1c2f27]'
          }`}
        >
          <BookOpen className="h-3 w-3 shrink-0" />
          <span>Nhật ký</span>
        </button>
      </div>

      {subTab === 'relationships' ? (
        (() => {
          const friendships = citizen.friendshipList || [];
          const totalInteractions = friendships.reduce(
            (sum, f) => sum + (f.interactions || 0),
            0
          );
          const closestConnection = friendships[0] || null;
          return (
            <div className="space-y-3">
              {/* Relationship Summary Header */}
              <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <h3 className="truncate font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                      Mối quan hệ của {citizen.name}
                    </h3>
                    <EmotionIconBadge emotion={citizen.emotion} size="sm" />
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] font-semibold text-[#217047] dark:text-[#78e0aa]">
                    {friendships.length} kết nối · {totalInteractions} lần
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#3c5145] dark:text-[#c2d9cc]">
                  {closestConnection ? (
                    <>
                      Gắn kết thường xuyên nhất với{' '}
                      <button
                        type="button"
                        onClick={() => jumpToCitizen(closestConnection.citizenId)}
                        className="font-semibold text-[#1f6e45] hover:underline dark:text-[#78e0aa]"
                      >
                        {closestConnection.citizenName}
                      </button>{' '}
                      ({closestConnection.relationTag},{' '}
                      <span className="font-mono-tabular font-semibold">
                        {closestConnection.interactions}
                      </span>{' '}
                      lần tương tác). Kéo các nút hoặc bấm vào cư dân trong sơ đồ bên dưới để khám phá mạng lưới cộng đồng.
                    </>
                  ) : (
                    <>
                      {citizen.name} đang bắt đầu kết bạn và mở rộng các mối quan hệ trong thung lũng.
                    </>
                  )}
                </p>
              </section>

              {/* Interactive D3 Community Relationship Network Graph */}
              <RelationshipNetworkGraph
                world={world}
                selectedCitizen={citizen}
                onSelectCitizen={jumpToCitizen}
                onWorldMutated={onWorldMutated}
                onInspectPartner={setTimelinePartnerId}
              />

              {/* D3 Interaction History Timeline between Two Citizens */}
              <InteractionTimelineChart
                world={world}
                citizen={citizen}
                pairedCitizenId={timelinePartnerId}
                onSelectPairedCitizen={setTimelinePartnerId}
                onJumpToCitizen={jumpToCitizen}
                onWorldMutated={onWorldMutated}
              />

              {/* Ranked Frequent Interactions List (friendshipList) */}
              <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    <Users className="h-3.5 w-3.5 text-[#24754b] dark:text-[#72dfa6]" />
                    <span>Tương tác thường xuyên nhất</span>
                  </div>
                  <span className="text-[10.5px] text-[#586d62] dark:text-[#9ab4a6]">
                    Xếp theo tần suất & thân thiết
                  </span>
                </div>

                {friendships.length > 0 ? (
                  <div className="space-y-2">
                    {friendships.map((entry, idx) => {
                      const target = world.citizens.find((c) => c.id === entry.citizenId);
                      const tagTone =
                        RELATION_TAG_TONE[entry.relationTag] ||
                        RELATION_TAG_TONE['Quen biết'];
                      const affinityVal = Math.round(entry.affinity);
                      const barPct = Math.max(
                        6,
                        Math.min(100, Math.round(((affinityVal + 100) / 200) * 100))
                      );
                      const isPositive = affinityVal >= 0;

                      return (
                        <button
                          key={entry.citizenId}
                          type="button"
                          disabled={!target}
                          onClick={() => target && jumpToCitizen(target.id)}
                          className={`group w-full rounded-lg border p-2.5 text-left transition-colors ${
                            target
                              ? 'border-[#e0e9e1] bg-[#fafcfa] hover:border-[#247a50] hover:bg-[#eff8f3] dark:border-[#263b31] dark:bg-[#121f1a] dark:hover:border-[#68dba0] dark:hover:bg-[#182d23]'
                              : 'cursor-default border-[#e6e6e2] bg-[#f7f7f4] opacity-75 dark:border-[#2b3430] dark:bg-[#141c19]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="font-mono-tabular text-[10px] font-semibold text-[#667a6f] dark:text-[#8ea99b]">
                                #{idx + 1}
                              </span>
                              <span className="truncate text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                                {target ? target.name : entry.citizenName}
                              </span>
                              {target && <EmotionIconBadge emotion={target.emotion} size="sm" />}
                              <span
                                className={`shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${tagTone}`}
                              >
                                {entry.relationTag}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <span className="font-mono-tabular text-[11px] font-semibold text-[#1e6a44] dark:text-[#78e0aa]">
                                {entry.interactions} lần
                              </span>
                              {target && (
                                <ChevronRight className="h-3.5 w-3.5 text-[#647a6e] opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1f7046] dark:text-[#92b0a0] dark:group-hover:text-[#78e0aa]" />
                              )}
                            </div>
                          </div>

                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">
                            <span className="truncate">
                              {target ? `${target.age}t · ${target.job}` : 'Không còn trong làng'}
                            </span>
                            <span className="shrink-0 font-mono-tabular">
                              Gần nhất: N{entry.lastInteractionDay}
                            </span>
                          </div>

                          <div className="mt-1.5 flex items-center gap-2">
                            <span className="text-[10px] text-[#5c7065] dark:text-[#96b1a3]">
                              Thân thiết
                            </span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#e3eae2] dark:bg-[#23382e]">
                              <div
                                className={`h-full rounded-full ${
                                  isPositive
                                    ? 'bg-[#247a50] dark:bg-[#6ad9a0]'
                                    : 'bg-[#c75238] dark:bg-[#f0937e]'
                                }`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            <span
                              className={`font-mono-tabular w-9 text-right text-[10.5px] font-semibold ${
                                isPositive
                                  ? 'text-[#1e6a44] dark:text-[#78e0aa]'
                                  : 'text-[#a84434] dark:text-[#f09a8b]'
                              }`}
                            >
                              {affinityVal > 0 ? `+${affinityVal}` : affinityVal}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-[#cfd9cf] p-3 text-center text-xs text-[#5c7065] dark:border-[#2c4338] dark:text-[#98b2a4]">
                    Chưa có tương tác thường xuyên nào được ghi nhận. Khi {citizen.name} trò chuyện, làm việc chung hay tham gia lễ hội cùng mọi người, danh sách sẽ tự cập nhật.
                  </p>
                )}
              </section>
            </div>
          );
        })()
      ) : subTab === 'biography' ? (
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

            {/* AI Daily 1-Sentence Personal Reflection (Gemini API) */}
            <div className="mt-3 rounded-xl border border-[#c6ded2] bg-[#f2faf5] p-3 dark:border-[#2a4f3d] dark:bg-[#10241b]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1b633e] dark:text-[#78e0aa]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Ghi chép ngắn mỗi ngày (AI Gemini)</span>
                </div>
                <button
                  type="button"
                  disabled={aiDiaryLoading}
                  onClick={handleGenerateDailyDiary}
                  className="inline-flex items-center gap-1 rounded-md border border-[#b8d8c7] bg-[#ffffff] px-2 py-1 text-[10.5px] font-semibold text-[#1d6640] transition-colors hover:bg-[#e8f5ee] disabled:opacity-60 dark:border-[#2f5a45] dark:bg-[#152e22] dark:text-[#86e3b3] dark:hover:bg-[#1c3c2d]"
                >
                  {aiDiaryLoading ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  <span>{todayAiDiary ? 'Viết lại' : 'Ghi hôm nay'}</span>
                </button>
              </div>

              {aiDiaryLoading ? (
                <div className="mt-2 flex items-center gap-2 text-[11.5px] text-[#3f5c4d] dark:text-[#b2d1c1]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#247a50] dark:text-[#78e0aa]" />
                  <span>{citizen.name} đang suy ngẫm về những sự kiện trong ngày {world.day}...</span>
                </div>
              ) : aiDiaryError ? (
                <div className="mt-2 rounded-lg border border-[#e8c6c2] bg-[#fdf3f2] px-2.5 py-2 text-[11px] leading-snug text-[#9e3f38] dark:border-[#592c29] dark:bg-[#2a1514] dark:text-[#f29b94]">
                  {aiDiaryError}
                </div>
              ) : aiDiaryEntries.length > 0 ? (
                <div className="mt-2 space-y-2">
                  {aiDiaryEntries.slice(0, 4).map((entry) => {
                    const meta = DIARY_CATEGORY_META[entry.category] || DIARY_CATEGORY_META.daily;
                    return (
                      <div
                        key={entry.id}
                        className="rounded-lg border border-[#d6e6dc] bg-[#ffffff] px-2.5 py-2 dark:border-[#244234] dark:bg-[#14261e]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-semibold text-[#17231d] dark:text-[#f0f7f3]">
                            {entry.title}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <span
                              className={`rounded border px-1 py-0.5 text-[9.5px] font-semibold ${meta.tone}`}
                            >
                              {meta.label}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-[#55695e] dark:text-[#98b2a4]">
                              N{entry.day} · {entry.season}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 text-[11.5px] italic leading-relaxed text-[#294034] dark:text-[#cde3d7]">
                          “{entry.body}”
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-[11px] leading-relaxed text-[#4b6457] dark:text-[#a7c2b4]">
                  Chưa có dòng ghi chép ngắn nào cho ngày {world.day}. Bấm “Ghi hôm nay” để {citizen.name} tự đúc kết cảm xúc trong ngày.
                </p>
              )}
            </div>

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
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${meta.tone}`}
                        >
                          {meta.label}
                        </span>
                        {entry.aiGenerated && (
                          <span className="inline-flex items-center gap-0.5 rounded border border-[#b8d8c7] bg-[#edf8f2] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#1b633e] dark:border-[#2b523e] dark:bg-[#12291f] dark:text-[#7ce0ab]">
                            <Sparkles className="h-2.5 w-2.5" />
                            AI tự viết
                          </span>
                        )}
                      </div>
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
          {/* Family Tree Overview Header */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                Cây gia đình của {citizen.name}
              </h3>
              <span className="text-[11px] text-[#55695e] dark:text-[#a2bcad]">
                {homeName}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-[#55695e] dark:text-[#9cb7a8]">
              Nhấp vào bất kỳ thành viên đang sống nào trong cây để xem hồ sơ chi tiết và theo dõi trong 3D.
            </p>

            <div className="mt-3 grid grid-cols-4 gap-2 border-t border-[#e8efe8] pt-2.5 text-center dark:border-[#24382e]">
              <div>
                <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {generationsPresent}
                </div>
                <div className="text-[10px] text-[#55695e] dark:text-[#9cb7a8]">Thế hệ</div>
              </div>
              <div>
                <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {siblingNodes.length}
                </div>
                <div className="text-[10px] text-[#55695e] dark:text-[#9cb7a8]">Anh chị em</div>
              </div>
              <div>
                <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {totalDescendants}
                </div>
                <div className="text-[10px] text-[#55695e] dark:text-[#9cb7a8]">Con cháu</div>
              </div>
              <div>
                <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {marriageHistory.length}
                </div>
                <div className="text-[10px] text-[#55695e] dark:text-[#9cb7a8]">Hôn nhân</div>
              </div>
            </div>
          </section>

          {/* Visual Multi-Generational Pedigree Tree */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                <Users className="h-3.5 w-3.5 text-[#247a50] dark:text-[#72dfa6]" />
                <span>Sơ Đồ Cây Gia Đình</span>
              </div>
              <span className="font-mono-tabular text-[10.5px] text-[#55695e] dark:text-[#9cb7a8]">
                Sinh: {formatBirthDayLabel(citizen.birthDay)}
              </span>
            </div>

            <div className="space-y-3">
              {/* Tier 1: Grandparents */}
              {grandparentNodes.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#667a6f] dark:text-[#94b0a1]">
                    Đời Ông Bà ({grandparentNodes.length})
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {grandparentNodes.map((gp) => renderPersonCard(gp, 'Ông / Bà'))}
                  </div>
                  <div className="mx-auto my-1 h-3.5 w-px bg-[#b8ccbd] dark:bg-[#355445]" />
                </div>
              )}

              {/* Tier 2: Parents */}
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#667a6f] dark:text-[#94b0a1]">
                  Đời Cha Mẹ ({parentNodes.length})
                </div>
                {parentNodes.length > 0 ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      {parentNodes.map((p) => renderPersonCard(p, 'Cha / Mẹ'))}
                    </div>
                    <div className="mx-auto my-1 h-3.5 w-px bg-[#b8ccbd] dark:bg-[#355445]" />
                  </>
                ) : (
                  <div className="rounded-lg border border-dashed border-[#d5dfd6] px-3 py-2 text-[11px] text-[#667a6f] dark:border-[#2b4237] dark:text-[#94b0a1]">
                    Thế hệ đầu tiên đặt chân lập nghiệp tại Thung Lũng Nắng Xanh.
                  </div>
                )}
              </div>

              {/* Tier 3: Current Citizen + Spouse/Partner + Siblings */}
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
                    <span
                      className={`mt-1 inline-flex w-fit rounded border px-1.5 py-0.5 text-[9px] font-semibold ${STAGE_BADGE_TONE[citizen.stage]}`}
                    >
                      {citizen.stage}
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
                          stage: partner.stage,
                          birthDay: partner.birthDay,
                          deceased: false,
                          parentIds: partner.parentIds || [],
                          siblingIds: partner.siblingIds || [],
                          childrenIds: partner.childrenIds || [],
                        },
                        citizen.relationshipStatus === 'Đã kết hôn' ? 'Bạn đời' : 'Người yêu'
                      )}
                    </>
                  )}
                </div>

                {/* Siblings */}
                <div className="mt-2.5 border-l-2 border-[#c6d9ca] pl-2.5 dark:border-[#2e4b3d]">
                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#667a6f] dark:text-[#94b0a1]">
                    Anh Chị Em Ruột ({siblingNodes.length})
                  </div>
                  {siblingNodes.length > 0 ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {siblingNodes.map((sib) => renderPersonCard(sib, 'Anh / Chị / Em'))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#d5dfd6] px-2.5 py-1.5 text-[11px] text-[#667a6f] dark:border-[#2b4237] dark:text-[#94b0a1]">
                      Chưa có anh chị em ruột được ghi nhận.
                    </div>
                  )}
                </div>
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
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#55695e] dark:text-[#9cb7a8]">
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Calendar className="h-3 w-3 text-[#247a50] dark:text-[#78e0aa]" />
                Ngày sinh: {formatBirthDayLabel(citizen.birthDay)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Còn {daysToNextBirthday} ngày tới tuổi {citizen.age + 1}
              </span>
            </div>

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

          {/* Individual Skills Radar & Direct Specialization / Training Controls */}
          <CitizenSkillsChart
            world={world}
            citizen={citizen}
            onWorldMutated={onWorldMutated}
            onFocusCitizen={onFocusCitizen}
          />

          {/* Independent AI Reasoning (Gemini API) */}
          <section className="rounded-xl border border-[#c8dfd2] bg-[#f5fbf7] p-4 dark:border-[#2a4d3c] dark:bg-[#11221b]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1b633e] dark:text-[#7ce0ab]">
                <Brain className="h-3.5 w-3.5 shrink-0" />
                <span>Tư duy độc lập (AI Gemini)</span>
              </div>
              <button
                type="button"
                disabled={aiThinking}
                onClick={handleTriggerAIThink}
                className="inline-flex items-center gap-1 rounded-lg bg-[#247a50] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[#1c6340] disabled:opacity-60"
              >
                {aiThinking ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                <span>{aiThinking ? 'Đang suy nghĩ...' : 'Tự suy luận ngay'}</span>
              </button>
            </div>

            {aiThinkError ? (
              <div className="mt-2 rounded-lg border border-[#e8c6c2] bg-[#fdf3f2] px-2.5 py-2 text-[11px] leading-snug text-[#9e3f38] dark:border-[#592c29] dark:bg-[#2a1514] dark:text-[#f29b94]">
                {aiThinkError}
              </div>
            ) : citizen.aiLastThought ? (
              <div className="mt-2 rounded-lg border border-[#d6e6dc] bg-[#ffffff] px-3 py-2 text-xs dark:border-[#244234] dark:bg-[#152820]">
                <p className="italic leading-relaxed text-[#1d3428] dark:text-[#d5ebe0]">
                  “{citizen.aiLastThought}”
                </p>
                {citizen.aiLastThoughtAt && (
                  <div className="mt-1 font-mono-tabular text-[10px] text-[#55695e] dark:text-[#98b2a4]">
                    Tự suy luận lúc {citizen.aiLastThoughtAt} · Đã cập nhật hoạt động & dự định theo ý chí riêng
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-2 text-[11.5px] leading-relaxed text-[#3b5748] dark:text-[#b4cfc0]">
                Cư dân này tự suy luận định kỳ bằng Gemini dựa trên tính cách, cảm xúc và ký ức sống. Bấm “Tự suy luận ngay” để quan sát suy nghĩ tức thời của {citizen.name}.
              </p>
            )}
          </section>

          {/* Personality Traits Spectrum (Extraversion / Optimism / Ambition) */}
          <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#24754b] dark:text-[#72dfa6]" />
                <span>Chỉ số Tính cách</span>
              </div>
              <span className="text-[10.5px] text-[#586d62] dark:text-[#9ab4a6]">
                Định hình hành vi & bầu cử
              </span>
            </div>

            <div className="space-y-3">
              {TRAIT_AXES_META.map((axis) => {
                const val = Math.max(0, Math.min(100, Math.round(traits[axis.key] ?? 50)));
                const tendency =
                  val >= 62
                    ? axis.highLabel
                    : val <= 38
                      ? axis.lowLabel
                      : 'Cân bằng';
                return (
                  <div key={axis.key} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={
                          val <= 38
                            ? 'font-semibold text-[#1d633e] dark:text-[#7ce0ab]'
                            : 'text-[#55695e] dark:text-[#9cb7a8]'
                        }
                      >
                        {axis.lowLabel}
                      </span>
                      <span className="font-mono-tabular text-[10.5px] font-semibold text-[#17231d] dark:text-[#eef6f1]">
                        {tendency} ({val})
                      </span>
                      <span
                        className={
                          val >= 62
                            ? 'font-semibold text-[#1d633e] dark:text-[#7ce0ab]'
                            : 'text-[#55695e] dark:text-[#9cb7a8]'
                        }
                      >
                        {axis.highLabel}
                      </span>
                    </div>
                    <div className="relative h-2 w-full rounded-full bg-[#e6ede5] dark:bg-[#23382e]">
                      <div
                        aria-hidden="true"
                        className="absolute top-0 bottom-0 left-1/2 w-px bg-[#b8cabd] dark:bg-[#3a594a]"
                      />
                      <div
                        className="absolute top-0 bottom-0 rounded-full bg-[#247a50] dark:bg-[#6ad9a0]"
                        style={{
                          left: val >= 50 ? '50%' : `${val}%`,
                          width: `${Math.abs(val - 50)}%`,
                        }}
                      />
                      <div
                        className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#ffffff] bg-[#1e6a44] shadow-xs dark:border-[#16241f] dark:bg-[#7ce0ab]"
                        style={{ left: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {citizen.flaws && (
              <div className="mt-4 border-t border-[#e5ebe4] pt-3.5 dark:border-[#263b31]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    Bản chất & Mặt tối tự nhiên
                  </span>
                  <span className="text-[10.5px] text-[#586d62] dark:text-[#9ab4a6]">
                    Thang 0–100
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {HUMAN_FLAW_META.map((item) => {
                    const score = Math.max(0, Math.min(100, Math.round(citizen.flaws?.[item.key] ?? 0)));
                    const isNotable = score >= 60;
                    return (
                      <div key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span
                            className={
                              isNotable
                                ? 'font-semibold text-[#9a2e22] dark:text-[#ff9c8f]'
                                : 'text-[#4e6358] dark:text-[#a8c2b4]'
                            }
                          >
                            {item.label}
                          </span>
                          <span className="font-mono-tabular text-[10.5px] font-semibold text-[#17231d] dark:text-[#eef6f1]">
                            {score}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6ede5] dark:bg-[#22362c]">
                          <div
                            className={`h-full rounded-full ${
                              score >= 70
                                ? 'bg-[#c9382b] dark:bg-[#f26d5b]'
                                : score >= 50
                                  ? 'bg-[#c7821b] dark:bg-[#ebb34b]'
                                  : 'bg-[#7d998a] dark:bg-[#4e7361]'
                            }`}
                            style={{ width: `${score}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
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
                  {isYoungChild ? (
                    <span className="text-[#17231d] dark:text-[#edf6f1]">
                      Được cha mẹ chăm sóc (chưa tự kiếm sống)
                    </span>
                  ) : (
                    <>
                      <span className="font-mono-tabular font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                        {wealth} Đồng Nắng
                      </span>
                      <span className="ml-1.5 text-[11px] text-[#55695e] dark:text-[#a2bcad]">
                        · {economicTier}
                      </span>
                    </>
                  )}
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
                        : citizen.age <= 5
                          ? 'Đang lớn lên trong vòng tay cha mẹ tại tổ ấm'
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
