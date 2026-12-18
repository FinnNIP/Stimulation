export type WeatherType = 'sunny' | 'rain' | 'snow' | 'fog';

export type LifeStage = 'Trẻ em' | 'Thanh niên' | 'Trưởng thành' | 'Cao tuổi';

export type ValueAxis = 'ecology' | 'innovation' | 'culture' | 'welfare' | 'trade';

export type LawEffectType =
  | 'common_granary'
  | 'firefly_festival'
  | 'river_orchard'
  | 'youth_apprenticeship'
  | 'quiet_night'
  | 'green_transit'
  | 'herbal_care'
  | 'custom';

export interface Landmark {
  id: string;
  name: string;
  shortName: string;
  gx: number;
  gy: number;
  type:
    | 'greenhouse'
    | 'lab'
    | 'school'
    | 'plaza'
    | 'market'
    | 'clinic'
    | 'patrol'
    | 'home_west'
    | 'home_east';
  color: string;
  description: string;
}

export interface Invention {
  id: string;
  name: string;
  cost: number;
  unlocked: boolean;
  desc: string;
}

export type CivicOfficeId =
  | 'mayor'
  | 'order_chief'
  | 'education_chief'
  | 'chief_doctor'
  | 'state_commissioner';

export interface CivicAppointment {
  officeId: CivicOfficeId;
  officeTitle: string;
  citizenId: number;
  citizenName: string;
  electedDay: number;
  voteShare: number;
  currentDuty: string;
}

export interface ValleyLaw {
  id: string;
  title: string;
  ruleText: string;
  category: ValueAxis;
  effect: LawEffectType;
  enactedDay: number;
  voteShare: number; // percentage 0..100
  active: boolean;
  executorOffice: CivicOfficeId;
  executorName: string;
  executionStatus: string;
}

export interface BallotProposal {
  id: string;
  title: string;
  ruleText: string;
  category: ValueAxis;
  effect: LawEffectType;
  proposedBy: string;
  executorOffice?: CivicOfficeId;
  candidateCitizenId?: number;
  officeId?: CivicOfficeId;
}

export interface CitizenBallot {
  citizenId: number;
  citizenName: string;
  citizenAge: number;
  citizenJob: string;
  proposalId: string;
  proposalTitle: string;
  wishStatement: string;
  lawPledge: string;
  castAtLabel: string;
}

export interface ElectionSession {
  id: string;
  round: number;
  kind: 'law' | 'office';
  officeId?: CivicOfficeId;
  title: string;
  openedDay: number;
  closesDay: number;
  presidingOfficial: string;
  allVotedSinceMinute: number | null;
  proposals: BallotProposal[];
  ballots: CitizenBallot[];
}

export interface CompletedElection {
  id: string;
  round: number;
  kind: 'law' | 'office';
  officeId?: CivicOfficeId;
  title: string;
  closedDay: number;
  winningProposalId: string;
  winningTitle: string;
  winningRuleText: string;
  executedBy: string;
  totalVotes: number;
  tallies: Array<{ proposalId: string; title: string; votes: number }>;
  ballots: CitizenBallot[];
}

export interface CitizenValues {
  ecology: number;
  innovation: number;
  culture: number;
  welfare: number;
  trade: number;
}

export type EconomicTier = 'Khó khăn' | 'Đủ đầy' | 'Sung túc';
export type RelationshipStatus = 'Độc thân' | 'Đang hẹn hò' | 'Đã kết hôn' | 'Vừa chia tay';

export type SocialEventKind =
  | 'dating'
  | 'marriage'
  | 'breakup'
  | 'drama'
  | 'reconcile'
  | 'kindness';

export interface SocialEvent {
  id: string;
  time: string;
  kind: SocialEventKind;
  title: string;
  detail: string;
  citizenIds: number[];
}

export interface CitizenPet {
  type: 'Chó' | 'Mèo';
  name: string;
  colorHex: string;
}

export type DiaryEntryCategory =
  | 'milestone'
  | 'love'
  | 'setback'
  | 'achievement'
  | 'pet'
  | 'culture'
  | 'daily';

export interface DiaryEntry {
  id: string;
  day: number;
  season: string;
  category: DiaryEntryCategory;
  title: string;
  body: string;
  aiGenerated?: boolean;
}

export type ActivityKind =
  | 'work'
  | 'civic'
  | 'social'
  | 'culture'
  | 'pet'
  | 'leisure'
  | 'rest'
  | 'care';

export interface ActivityLogEntry {
  id: string;
  day: number;
  timeLabel: string;
  season: string;
  kind: ActivityKind;
  activity: string;
  thought: string;
  mood: number;
  energy: number;
}

export type CitizenEmotionType =
  | 'joyful'
  | 'in_love'
  | 'excited'
  | 'peaceful'
  | 'thoughtful'
  | 'tired'
  | 'anxious'
  | 'sad'
  | 'grieving'
  | 'angry'
  | 'envious'
  | 'greedy';

export interface CitizenEmotionState {
  type: CitizenEmotionType;
  label: string;
  intensity: number; // 0..100
  cause: string;
  updatedAtMinute: number;
}

export type MilestoneCategory =
  | 'origin'
  | 'coming_of_age'
  | 'career'
  | 'love'
  | 'family'
  | 'civic'
  | 'hardship'
  | 'bond'
  | 'discovery';

export interface LifeMilestone {
  id: string;
  day: number;
  ageAtEvent: number;
  season: string;
  category: MilestoneCategory;
  title: string;
  detail: string;
  emotionTag: CitizenEmotionType;
}

export interface CitizenPersonalityTraits {
  /** 0 = Hướng nội, 100 = Hướng ngoại */
  extraversion: number;
  /** 0 = Bi quan, 100 = Lạc quan */
  optimism: number;
  /** 0 = Thỏa mãn (an nhiên), 100 = Tham vọng */
  ambition: number;
}

export type HumanFlawKey =
  | 'wrath'
  | 'lust'
  | 'gluttony'
  | 'greed'
  | 'pride'
  | 'envy'
  | 'sloth';

export interface HumanFlaws {
  /** 0..100 — Khuynh hướng nóng nảy, bạo lực */
  wrath: number;
  /** 0..100 — Khuynh hướng thiếu chung thủy, ngoại tình */
  lust: number;
  /** 0..100 — Khuynh hướng tham ăn */
  gluttony: number;
  /** 0..100 — Khuynh hướng tham lam tiền bạc */
  greed: number;
  /** 0..100 — Khuynh hướng tự cao tự đại */
  pride: number;
  /** 0..100 — Khuynh hướng đố kỵ, so bì */
  envy: number;
  /** 0..100 — Khuynh hướng lười biếng, trốn việc */
  sloth: number;
}

export type HumanNatureIncidentCategory =
  | 'violence'
  | 'infidelity'
  | 'greed'
  | 'envy'
  | 'gluttony'
  | 'pride'
  | 'sloth';

export interface HumanNatureIncident {
  id: string;
  day: number;
  time: string;
  category: HumanNatureIncidentCategory;
  citizenId: number;
  citizenName: string;
  targetId?: number;
  targetName?: string;
  summary: string;
}

export interface HumanNatureStats {
  violenceCount: number;
  infidelityCount: number;
  greedCount: number;
  envyCount: number;
  gluttonyCount: number;
  prideCount: number;
  slothCount: number;
  totalSocialChecks: number;
  recentIncidents: HumanNatureIncident[];
}

export type FriendshipRelationTag =
  | 'Bạn đời'
  | 'Người yêu'
  | 'Gia đình'
  | 'Bạn thân'
  | 'Đồng nghiệp'
  | 'Bất đồng'
  | 'Quen biết';

export interface FriendshipHistoryPoint {
  day: number;
  affinity: number; // -100..+100
  delta: number;
  interactions: number;
  relationTag: FriendshipRelationTag;
  eventLabel: string;
}

export interface FriendshipEntry {
  citizenId: number;
  citizenName: string;
  affinity: number; // -100..+100
  interactions: number; // frequency of chats, collaborations & shared moments
  lastInteractionDay: number;
  relationTag: FriendshipRelationTag;
  history?: FriendshipHistoryPoint[];
}

export type SkillDomain = 'agriculture' | 'construction' | 'technology' | 'art';

export interface CitizenSkills {
  /** Nông nghiệp: trồng trọt, chăn nuôi, đánh bắt, thảo mộc */
  agriculture: number; // 0..100
  /** Xây dựng: chế tạo, sửa chữa, lắp ráp, hạ tầng */
  construction: number; // 0..100
  /** Công nghệ: viết code, dùng máy tính, điện thoại, nghiên cứu sáng chế */
  technology: number; // 0..100
  /** Nghệ thuật: ca hát, vẽ tranh, văn nghệ, ẩm thực, sáng tạo */
  art: number; // 0..100
}

export interface Citizen {
  id: number;
  name: string;
  birthDay: number;
  age: number;
  stage: LifeStage;
  job: string;
  civicOffice: CivicOfficeId | null;
  personality: string;
  traits: CitizenPersonalityTraits;
  flaws?: HumanFlaws;
  affairPartnerId?: number | null;
  skills: CitizenSkills;
  assignedSpecialization?: SkillDomain | null;
  trainingSessionsCount?: number;
  outfit: string;
  homeName: string;
  gx: number;
  gy: number;
  targetGx: number;
  targetGy: number;
  heading: number;
  activity: string;
  freeWillThought: string;
  aiLastThought?: string;
  aiLastThoughtAt?: string;
  aiDiaryDays?: number[];
  dailyIntention: string;
  personalWish: string;
  lastDream: string;
  beliefSystem: string; // personal spiritual belief, folk faith, or secular philosophy
  originLegend: string; // what they genuinely believe about their ancestors' origin
  favoriteDish: string; // signature valley culinary favorite
  musicTalent: string; // singing / folk instrument / cultural craft
  wealth: number; // Đồng Nắng (0..160)
  economicTier: EconomicTier;
  griefTimer: number; // days of mourning when someone passes
  emotionalNote: string; // current joy, luck, misfortune, or mourning state
  relationshipStatus: RelationshipStatus;
  marriageDay: number | null;
  exPartnerName: string | null;
  dramaNote: string; // recent village drama, debate, rumor, or quarrel
  relationships: Record<number, number>; // pairwise affinity -100..+100
  friendshipList: FriendshipEntry[]; // structured frequent interaction & social bond ledger
  rivalId: number | null;
  pet: CitizenPet | null;
  petBond: number; // 0..100 affection bond with their dog or cat
  petPlayTimer: number; // >0 triggers playful 3D pet animation beside owner
  values: CitizenValues;
  energy: number;
  hunger: number;
  mood: number;
  health: number;
  lawCompliance: number; // 0..100
  isSick: boolean;
  hasVotedCurrentRound: boolean;
  partnerId: number | null;
  parents: string[];
  parentIds: number[];
  siblingIds: number[];
  childrenIds: number[];
  marriageHistory: FamilyMarriageRecord[];
  emotion: CitizenEmotionState;
  milestones: LifeMilestone[];
  diary: DiaryEntry[];
  activityHistory: ActivityLogEntry[];
  memories: string[];
  speech: string;
  speechTimer: number;
  decisionTimer: number;
  chatCooldown: number;
}

export interface FamilyMarriageRecord {
  id: string;
  partnerId: number;
  partnerName: string;
  status: 'married' | 'divorced' | 'widowed';
  marriedDay: number;
  endedDay: number | null;
  note: string;
}

export interface DeceasedAncestor {
  id: number;
  name: string;
  birthDay?: number;
  ageAtPassing: number;
  passedDay: number;
  job: string;
  parents: string[];
  parentIds: number[];
  siblingIds?: number[];
  childrenIds: number[];
  marriageHistory: FamilyMarriageRecord[];
}

export interface SeasonFestival {
  seasonIndex: number;
  name: string;
  tagline: string;
  lanternsActive: boolean;
}

export type TechEraId =
  | 'gathering'
  | 'transit'
  | 'telecom'
  | 'orbital'
  | 'interstellar';

export type TechNodeId =
  | 'resource_mining'
  | 'explorer_ship'
  | 'solar_tram'
  | 'valley_phone'
  | 'orbital_satellite'
  | 'starship_program';

export interface ResourceStock {
  timber: number; // Gỗ & Tre sinh thái
  ore: number; // Quặng sắt & Khoáng sản
  silicon: number; // Thạch anh & Silic tinh khiết
  energy: number; // Năng lượng sạch (MWh)
  alloy: number; // Hợp kim hàng không & Siêu vật liệu
}

export interface CivilizationTechNode {
  id: TechNodeId;
  era: TechEraId;
  eraLabel: string;
  name: string;
  shortDesc: string;
  requires: TechNodeId[];
  costs: {
    knowledge: number;
    timber: number;
    ore: number;
    silicon: number;
    energy: number;
    alloy: number;
  };
  progress: number; // 0..100
  unlocked: boolean;
  unlockedDay: number | null;
  unlockBenefit: string;
}

export interface ExpeditionLog {
  id: string;
  time: string;
  type: 'mining' | 'sea' | 'rail' | 'telecom' | 'satellite' | 'space';
  title: string;
  discovery: string;
  leaderName: string;
}

export interface CivilizationState {
  currentEra: TechEraId;
  eraTitle: string;
  resources: ResourceStock;
  techTree: CivilizationTechNode[];
  activeResearchId: TechNodeId | null;
  discoveredLands: string[];
  satellitesInOrbit: number;
  spaceMissionsLaunched: number;
  discoveredPlanets: string[];
  expeditionLogs: ExpeditionLog[];
  rocketLaunchTimer: number; // >0 triggers dramatic 3D starship launch animation
}

export interface LogEntry {
  id: string;
  time: string;
  category:
    | 'life'
    | 'law'
    | 'ballot'
    | 'weather'
    | 'invention'
    | 'government'
    | 'social'
    | 'tech';
  text: string;
}

export interface StatsSample {
  seq: number;
  day: number;
  minuteOfDay: number;
  label: string;
  population: number;
  happiness: number;
  lawOrder: number;
  harmony: number;
  violenceRate?: number;
  infidelityRate?: number;
  greedRate?: number;
  envyRate?: number;
}

export interface LatestSpeechItem {
  id: number;
  citizenId: number;
  citizenName: string;
  citizenJob: string;
  text: string;
  time: string;
}

export interface CivicNotification {
  id: number;
  kind: 'government' | 'law' | 'ballot' | 'tech';
  title: string;
  message: string;
  time: string;
  targetTab: 'ballot' | 'society' | 'citizen' | 'tech';
  citizenId?: number;
}

export interface WorldState {
  day: number;
  minuteOfDay: number;
  seasonIndex: number; // 0 Xuân, 1 Hạ, 2 Thu, 3 Đông
  weather: WeatherType;
  snowCover: number;
  speed: number;
  foodStock: number;
  knowledgePoints: number;
  harmony: number;
  lawOrderIndex: number; // 0..100 civic rule-of-law index
  freeWillIndex: number; // 0..100 autonomy & satisfaction index
  inventions: Invention[];
  civilization: CivilizationState;
  government: Record<CivicOfficeId, CivicAppointment>;
  activeLaws: ValleyLaw[];
  currentElection: ElectionSession;
  electionHistory: CompletedElection[];
  citizens: Citizen[];
  deceasedAncestors: DeceasedAncestor[];
  activeFestival: SeasonFestival | null;
  fireworksTimer?: number; // >0 triggers 3D celebration fireworks above the valley plaza
  fireworksBurstSeq?: number;
  fireworksReason?: string;
  humanNature?: HumanNatureStats;
  logs: LogEntry[];
  socialFeed: SocialEvent[];
  statsHistory: StatsSample[];
  latestSpeech: LatestSpeechItem | null;
  nextSpeechId: number;
  civicNotifications: CivicNotification[];
  nextNotificationId: number;
  nextCitizenId: number;
  nextElectionRound: number;
}
