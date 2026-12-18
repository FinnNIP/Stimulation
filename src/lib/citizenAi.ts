import {
  appendAIDailyDiaryEntry,
  applyCitizenAIThought,
  formatClock,
  getEconomicTier,
  OFFICE_META,
  SEASONS,
} from '../sim/engine';
import { Citizen, DiaryEntryCategory, WorldState } from '../sim/types';

export interface CitizenAIThoughtResponse {
  innerThought: string;
  dailyIntention: string;
  chosenActivity: string;
  chosenLandmark: string;
  spokenLine: string;
}

export interface CitizenAIDiaryResponse {
  title: string;
  sentence: string;
  category: DiaryEntryCategory;
}

export function buildCitizenThinkPayload(world: WorldState, cit: Citizen) {
  const partner = cit.partnerId
    ? world.citizens.find((c) => c.id === cit.partnerId) || null
    : null;
  const season = SEASONS[world.seasonIndex % SEASONS.length] || 'Xuân';
  const officeTitle = cit.civicOffice ? OFFICE_META[cit.civicOffice]?.title || null : null;
  const recentActivities = (cit.activityHistory || [])
    .slice(0, 4)
    .map((a) => `${a.timeLabel}: ${a.activity}`);
  const recentMilestones = (cit.milestones || [])
    .slice(0, 4)
    .map((m) => `Ngày ${m.day} (${m.ageAtEvent}t): ${m.title}`);

  return {
    citizenName: cit.name,
    age: cit.age,
    stage: cit.stage,
    job: cit.job,
    civicOfficeTitle: officeTitle,
    personality: cit.personality,
    traits: cit.traits || { extraversion: 55, optimism: 60, ambition: 50 },
    emotion: {
      label: cit.emotion?.label || 'Bình yên',
      intensity: cit.emotion?.intensity ?? 72,
      cause: cit.emotion?.cause || 'Đang sinh hoạt thường nhật tại thung lũng.',
    },
    weather: world.weather,
    season,
    day: world.day,
    timeLabel: formatClock(world.minuteOfDay),
    homeName: cit.homeName || 'Tổ ấm thung lũng',
    wealth: Math.round(cit.wealth ?? 0),
    economicTier: cit.economicTier || getEconomicTier(cit.wealth ?? 50),
    relationshipStatus: cit.relationshipStatus || 'Độc thân',
    partnerName: partner ? partner.name : null,
    petSummary: cit.pet ? `${cit.pet.type} ${cit.pet.name}` : null,
    currentActivity: cit.activity,
    recentActivities,
    recentMilestones,
    activeLaws: (world.activeLaws || []).slice(0, 4).map((l) => l.title),
    electionTitle: world.currentElection?.title || null,
  };
}

export function buildCitizenDiaryPayload(world: WorldState, cit: Citizen) {
  const partner = cit.partnerId
    ? world.citizens.find((c) => c.id === cit.partnerId) || null
    : null;
  const season = SEASONS[world.seasonIndex % SEASONS.length] || 'Xuân';

  const sameDayActs = (cit.activityHistory || [])
    .filter((a) => a.day === world.day)
    .slice(0, 5)
    .map((a) => `${a.timeLabel} — ${a.activity}`);
  const fallbackActs = (cit.activityHistory || [])
    .slice(0, 4)
    .map((a) => `N${a.day} ${a.timeLabel} — ${a.activity}`);

  const milestones = (cit.milestones || [])
    .slice(0, 5)
    .map((m) => `Ngày ${m.day} (${m.ageAtEvent}t): ${m.title} — ${m.detail}`);

  return {
    citizenName: cit.name,
    age: cit.age,
    job: cit.job,
    personality: cit.personality,
    traits: cit.traits || { extraversion: 55, optimism: 60, ambition: 50 },
    emotion: {
      label: cit.emotion?.label || 'Bình yên',
      intensity: cit.emotion?.intensity ?? 72,
      cause: cit.emotion?.cause || 'Một ngày yên bình tại thung lũng.',
    },
    day: world.day,
    season,
    weather: world.weather,
    dayActivities:
      sameDayActs.length > 0
        ? sameDayActs
        : fallbackActs.length > 0
          ? fallbackActs
          : [cit.activity],
    milestones,
    recentMemories: (cit.memories || []).slice(0, 4),
    partnerName: partner ? partner.name : null,
    petSummary: cit.pet ? `${cit.pet.type} ${cit.pet.name}` : null,
  };
}

export async function requestCitizenAIThought(
  world: WorldState,
  cit: Citizen,
  signal?: AbortSignal
): Promise<CitizenAIThoughtResponse> {
  const res = await fetch('/api/ai/citizen-think', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildCitizenThinkPayload(world, cit)),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Lỗi máy chủ AI suy luận (${res.status}).`);
  }
  applyCitizenAIThought(world, cit.id, data);
  return data as CitizenAIThoughtResponse;
}

export async function requestCitizenAIDailyDiary(
  world: WorldState,
  cit: Citizen,
  signal?: AbortSignal
): Promise<CitizenAIDiaryResponse> {
  const targetDay = world.day;
  const res = await fetch('/api/ai/citizen-diary', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildCitizenDiaryPayload(world, cit)),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Lỗi máy chủ AI nhật ký (${res.status}).`);
  }
  appendAIDailyDiaryEntry(world, cit.id, {
    day: targetDay,
    title: data.title,
    sentence: data.sentence,
    category: data.category,
  });
  return data as CitizenAIDiaryResponse;
}
