import {
  ActivityKind,
  ActivityLogEntry,
  BallotProposal,
  Citizen,
  CitizenBallot,
  CitizenEmotionState,
  CitizenEmotionType,
  CitizenPersonalityTraits,
  CitizenPet,
  CitizenSkills,
  CitizenValues,
  CivicAppointment,
  CivicNotification,
  CivicOfficeId,
  CompletedElection,
  DeceasedAncestor,
  DiaryEntry,
  DiaryEntryCategory,
  EconomicTier,
  ElectionSession,
  FamilyMarriageRecord,
  FriendshipEntry,
  FriendshipRelationTag,
  HumanFlawKey,
  HumanFlaws,
  HumanNatureIncident,
  HumanNatureIncidentCategory,
  HumanNatureStats,
  Landmark,
  LifeMilestone,
  LifeStage,
  LogEntry,
  MilestoneCategory,
  SeasonFestival,
  SkillDomain,
  SocialEvent,
  SocialEventKind,
  StatsSample,
  TechNodeId,
  ValleyLaw,
  ValueAxis,
  WeatherType,
  WorldState,
} from './types';
import {
  CivEventHooks,
  createInitialCivilization,
  grantExpeditionSupply,
  hasTech,
  hydrateCivilization,
  launchStarshipMission,
  onCivilizationNewDay,
  PHONE_CHAT_LINES,
  setFocusTech,
  SPACE_CHAT_LINES,
  stepCivilization,
} from './civilization';

export const SEASONS = ['Xuân', 'Hạ', 'Thu', 'Đông'] as const;

export const SEASON_FESTIVALS: SeasonFestival[] = [
  {
    seasonIndex: 0,
    name: 'Lễ Hội Hoa Nở & Gieo Hạt',
    tagline: 'Cư dân gieo mầm cây mới và trao nhau vòng hoa bên Quảng Trường.',
    lanternsActive: false,
  },
  {
    seasonIndex: 1,
    name: 'Lễ Hội Mặt Trời & Đua Thuyền Vịnh Xanh',
    tagline: 'Ánh nắng hè rực rỡ tiếp năng lượng cho toàn thung lũng và bến thuyền.',
    lanternsActive: false,
  },
  {
    seasonIndex: 2,
    name: 'Lễ Hội Mùa Gặt & Trăng Rằm',
    tagline: 'Cư dân thu hoạch mùa vàng, nướng bánh và thả đèn trời đêm thu.',
    lanternsActive: true,
  },
  {
    seasonIndex: 3,
    name: 'Lễ Hội Ánh Sáng & Cực Quang Mùa Đông',
    tagline: 'Hoa đăng bay lên giữa bầu trời cực quang lạnh lẽo sưởi ấm cả thung lũng.',
    lanternsActive: true,
  },
];

export const VALUE_LABELS: Record<ValueAxis, string> = {
  ecology: 'Sinh thái',
  innovation: 'Sáng chế',
  culture: 'Văn hóa',
  welfare: 'An sinh',
  trade: 'Giao thương',
};

export const OFFICE_META: Record<
  CivicOfficeId,
  {
    title: string;
    shortTitle: string;
    landmarkId: string;
    primaryAxis: ValueAxis;
    dutySummary: string;
  }
> = {
  mayor: {
    title: 'Thị Trưởng Thung Lũng',
    shortTitle: 'Thị Trưởng',
    landmarkId: 'plaza',
    primaryAxis: 'culture',
    dutySummary: 'Điều hành chung, công bố kết quả kiểm phiếu và đôn đốc thực thi luật dân bầu.',
  },
  order_chief: {
    title: 'Trưởng Ban Giữ Trật Tự',
    shortTitle: 'Giữ Trật Tự',
    landmarkId: 'patrol',
    primaryAxis: 'welfare',
    dutySummary: 'Tuần tra khu dân cư, hòa giải tranh chấp và duy trì giờ yên tĩnh sau 22:00.',
  },
  education_chief: {
    title: 'Trưởng Ban Giáo Dục',
    shortTitle: 'Giáo Dục',
    landmarkId: 'school',
    primaryAxis: 'innovation',
    dutySummary: 'Phụ trách Trường Học Rừng, đào tạo thế hệ trẻ và mở lớp học nghề xanh.',
  },
  chief_doctor: {
    title: 'Bác Sĩ Trưởng',
    shortTitle: 'Bác Sĩ',
    landmarkId: 'clinic',
    primaryAxis: 'welfare',
    dutySummary: 'Điều hành Trạm Y Tế Thảo Mộc, chữa bệnh và cấp trà thảo mộc ngày mưa lạnh.',
  },
  state_commissioner: {
    title: 'Ủy Viên Nhà Nước',
    shortTitle: 'Nhà Nước',
    landmarkId: 'market',
    primaryAxis: 'trade',
    dutySummary: 'Chủ trì Ban Kiểm Phiếu minh bạch, giám sát Kho Chung 20% và các công trình công ích.',
  },
};

export const OFFICE_ORDER: CivicOfficeId[] = [
  'mayor',
  'order_chief',
  'education_chief',
  'chief_doctor',
  'state_commissioner',
];

export const LANDMARKS: Landmark[] = [
  {
    id: 'farm',
    name: 'Vườn Sinh Thái & Nhà Kính',
    shortName: 'Nhà Kính',
    gx: 5.2,
    gy: 4.5,
    type: 'greenhouse',
    color: '#2e8b57',
    description: 'Trồng rau sạch, cây ăn trái và thử nghiệm nông nghiệp tuần hoàn.',
  },
  {
    id: 'lab',
    name: 'Viện Sáng Chế Năng Lượng',
    shortName: 'Viện Sáng Chế',
    gx: 11.4,
    gy: 3.9,
    type: 'lab',
    color: '#2b7a9b',
    description: 'Nghiên cứu điện gió, đèn tảo sinh học và công nghệ xanh.',
  },
  {
    id: 'school',
    name: 'Trường Học Rừng',
    shortName: 'Trường Rừng',
    gx: 4.0,
    gy: 9.2,
    type: 'school',
    color: '#d97724',
    description: 'Nơi trẻ em và thanh niên học tri thức tự nhiên và kỹ năng sống.',
  },
  {
    id: 'plaza',
    name: 'Quảng Trường Hội Đồng & Hòm Phiếu',
    shortName: 'Quảng Trường',
    gx: 9.6,
    gy: 8.8,
    type: 'plaza',
    color: '#c9972c',
    description: 'Trung tâm dân chủ nơi cư dân tự do bỏ phiếu, thảo luận và ban hành luật.',
  },
  {
    id: 'market',
    name: 'Chợ Trao Đổi & Bến Cá',
    shortName: 'Chợ & Bến Cá',
    gx: 14.3,
    gy: 8.6,
    type: 'market',
    color: '#c45144',
    description: 'Nơi giao thương nông sản, cá tươi và chia sẻ tài nguyên cộng đồng.',
  },
  {
    id: 'clinic',
    name: 'Trạm Y Tế Thảo Mộc',
    shortName: 'Trạm Y Tế',
    gx: 6.2,
    gy: 13.7,
    type: 'clinic',
    color: '#278782',
    description: 'Bào chế trà thảo dược và chăm sóc sức khỏe cho toàn thung lũng.',
  },
  {
    id: 'patrol',
    name: 'Trạm Hòa Giải & Pháp Luật',
    shortName: 'Trạm Hòa Giải',
    gx: 11.2,
    gy: 13.5,
    type: 'patrol',
    color: '#5163a8',
    description: 'Bảo vệ Hiến chương thung lũng, tôn trọng tự do ý chí trong khuôn khổ luật.',
  },
  {
    id: 'homes_west',
    name: 'Khu Nhà Vòm Đất Nện Tây',
    shortName: 'Nhà Vòm Tây',
    gx: 3.6,
    gy: 14.4,
    type: 'home_west',
    color: '#b88332',
    description: 'Cụm nhà đất nện mát mẻ về mùa hè và ấm áp khi tuyết rơi.',
  },
  {
    id: 'homes_east',
    name: 'Khu Nhà Vườn Ven Sông',
    shortName: 'Nhà Ven Sông',
    gx: 13.8,
    gy: 13.3,
    type: 'home_east',
    color: '#c96832',
    description: 'Những ngôi nhà gỗ kính mở rộng ra vườn hoa và dòng sông xanh.',
  },
];

const LANDMARK_MAP: Record<string, Landmark> = Object.fromEntries(
  LANDMARKS.map((lm) => [lm.id, lm])
);

function getLandmark(id: string): Landmark {
  return LANDMARK_MAP[id] || LANDMARKS[3] || LANDMARKS[0];
}

function recordSpeech(world: WorldState, cit: Citizen, text: string, duration = 4.2) {
  cit.speech = text;
  cit.speechTimer = duration;
  world.nextSpeechId = (world.nextSpeechId || 0) + 1;
  world.latestSpeech = {
    id: world.nextSpeechId,
    citizenId: cit.id,
    citizenName: cit.name,
    citizenJob: cit.civicOffice ? OFFICE_META[cit.civicOffice].shortTitle : cit.job,
    text,
    time: formatClock(world.minuteOfDay),
  };
}

function pushCivicNotification(
  world: WorldState,
  event: Omit<CivicNotification, 'id' | 'time'>
) {
  if (!Array.isArray(world.civicNotifications)) {
    world.civicNotifications = [];
  }
  world.nextNotificationId = (world.nextNotificationId || 0) + 1;
  world.civicNotifications.unshift({
    id: world.nextNotificationId,
    time: `N${world.day} · ${formatClock(world.minuteOfDay)}`,
    ...event,
  });
  if (world.civicNotifications.length > 12) {
    world.civicNotifications.length = 12;
  }
}

const FIRST_NAMES = [
  'An Nhiên',
  'Minh Quang',
  'Thảo Vy',
  'Bảo Lâm',
  'Hà My',
  'Tuấn Kiệt',
  'Lan Chi',
  'Hoàng Nam',
  'Mai Phương',
  'Đức Anh',
  'Khánh Linh',
  'Nhật Minh',
  'Thanh Trúc',
  'Gia Huy',
  'Ngọc Diệp',
  'Hải Đăng',
  'Tường Vy',
  'Quốc Bảo',
  'Yến Nhi',
  'Minh Triết',
  'Khải Nguyên',
  'Phương Thảo',
];

const PERSONALITIES = [
  'Mơ mộng · Tinh tế',
  'Thực tế · Ấm áp',
  'Tò mò · Sáng tạo',
  'Điềm đạm · Nhân hậu',
  'Hồn hậu · Yêu thiên nhiên',
  'Nhiệt huyết · Lạc quan',
  'Tự lập · Công minh',
];

const JOBS = [
  'Nông dân',
  'Ngư dân',
  'Thầy thuốc',
  'Nhà sáng chế',
  'Giáo viên',
  'Người hòa giải',
  'Thương nhân',
];

const OUTFIT_COLORS = [
  '#2d7a56',
  '#b85d2e',
  '#2c6b96',
  '#b37d27',
  '#6e57a5',
  '#257678',
  '#b24545',
  '#4d6157',
];

const PROPOSAL_BANK: Array<
  Omit<BallotProposal, 'id' | 'proposedBy'> & { executorOffice: CivicOfficeId }
> = [
  {
    title: 'Luật Trồng Vườn Cây Ăn Trái Ven Sông',
    ruleText:
      'Mỗi hộ dân đóng góp 1 giờ/tuần trồng cây ăn trái ven sông, giữ mát thung lũng và tăng 20% dự trữ nông sản.',
    category: 'ecology',
    effect: 'river_orchard',
    executorOffice: 'state_commissioner',
  },
  {
    title: 'Đạo Luật Lễ Hội Đom Đóm & Âm Nhạc Cuối Tuần',
    ruleText:
      'Tổ chức đêm nhạc và thả đèn sinh học tại Quảng Trường mỗi buổi tối, nuôi dưỡng niềm vui mà vẫn tắt đèn đúng 22:30.',
    category: 'culture',
    effect: 'firefly_festival',
    executorOffice: 'mayor',
  },
  {
    title: 'Luật Học Nghề Sáng Tạo Tại Viện Năng Lượng',
    ruleText:
      'Khuyến khích thanh niên tự do đăng ký học nghề buổi chiều tại Viện Sáng Chế, tăng 30% tốc độ nghiên cứu phát minh.',
    category: 'innovation',
    effect: 'youth_apprenticeship',
    executorOffice: 'education_chief',
  },
  {
    title: 'Quy Ước Giờ Yên Tĩnh & Bảo Vệ Giấc Ngủ Đêm',
    ruleText:
      'Sau 22:00 giữ yên lặng khu dân cư để người cao tuổi và trẻ nhỏ nghỉ ngơi, giúp hồi phục năng lượng và sức khỏe nhanh hơn.',
    category: 'welfare',
    effect: 'quiet_night',
    executorOffice: 'order_chief',
  },
  {
    title: 'Luật Quỹ Trà Thảo Mộc Miễn Phí Mùa Lạnh',
    ruleText:
      'Trạm Y Tế phát trà gừng và thảo mộc miễn phí vào ngày mưa tuyết, giảm một nửa nguy cơ cảm lạnh trong làng.',
    category: 'welfare',
    effect: 'herbal_care',
    executorOffice: 'chief_doctor',
  },
  {
    title: 'Luật Đánh Bắt Bền Vững & Chợ Công Bằng',
    ruleText:
      'Giới hạn sản lượng đánh cá theo mùa sinh sản và minh bạch trao đổi tại Chợ, nâng cao chỉ số hòa điệu cộng đồng.',
    category: 'trade',
    effect: 'green_transit',
    executorOffice: 'state_commissioner',
  },
];

const INITIAL_WISHES_BY_JOB: Record<string, string[]> = {
  'Nông dân': [
    'Muốn mở rộng giàn hoa quả ven sông để mùa hè ai cũng có bóng mát.',
    'Mong hệ thống tưới nắng sớm nhân rộng sang cả khu nhà vòm.',
  ],
  'Ngư dân': [
    'Mong vịnh biển luôn trong xanh để thuyền cá đánh bắt bền vững quanh năm.',
    'Ước có thêm đèn hiệu sinh học ngoài bến tàu cho những chuyến ra khơi sớm.',
  ],
  'Nhà sáng chế': [
    'Muốn chế tạo tuabin gió êm ái để cả làng đủ điện sạch kể cả ngày mưa.',
    'Mong thanh niên trong thung lũng có nhiều giờ thực hành sáng tạo tự do.',
  ],
  'Thầy thuốc': [
    'Mong mọi người giữ ấm khi tuyết rơi và có quỹ thảo mộc miễn phí cho cụ già.',
    'Muốn trồng thêm vườn bạc hà và hoa cúc quanh Trạm Y Tế.',
  ],
  'Giáo viên': [
    'Mong trẻ nhỏ được tự do khám phá thiên nhiên ngoài lớp học nhiều hơn.',
    'Ước có buổi đọc sách dưới ánh đèn đom đóm ở Quảng Trường.',
  ],
  'Người hòa giải': [
    'Mong mọi cư dân luôn giữ tự do ý chí nhưng tôn trọng quy ước chung bằng sự thấu hiểu.',
    'Muốn mọi lá phiếu trong Hòm Phiếu đều được lắng nghe minh bạch.',
  ],
  'Thương nhân': [
    'Mong Chợ Trao Đổi luôn nhộn nhịp, công bằng và không ai bị thiếu lương thực.',
    'Muốn kết nối đặc sản thảo mộc của thung lũng với những du khách thân thiện.',
  ],
  'Cố vấn làng': [
    'Mong thế hệ trẻ vừa có tự do sáng tạo, vừa giữ gìn nếp sống nhân ái.',
    'Ước thung lũng luôn yên tĩnh sau 22 giờ để người già và trẻ nhỏ ngủ ngon.',
  ],
  'Học sinh': [
    'Cháu muốn có thêm lễ hội đom đóm và nhiều cây trái ngọt ven sông!',
    'Cháu thích được ghé Viện Sáng Chế xem tuabin gió quay.',
  ],
};

export const DAYS_PER_YEAR = 3;

export function getLifeStage(age: number): LifeStage {
  if (age < 15) return 'Trẻ em';
  if (age < 26) return 'Thanh niên';
  if (age < 60) return 'Trưởng thành';
  return 'Cao tuổi';
}

export function computeAgeFromBirthDay(currentDay: number, birthDay: number): number {
  return Math.max(0, Math.floor((currentDay - birthDay) / DAYS_PER_YEAR));
}

export function getDaysUntilNextBirthday(currentDay: number, birthDay: number): number {
  const elapsed = Math.max(0, currentDay - birthDay);
  const rem = elapsed % DAYS_PER_YEAR;
  return rem === 0 ? DAYS_PER_YEAR : DAYS_PER_YEAR - rem;
}

export function syncFamilySiblingLinks(
  citizens: Citizen[],
  deceased: DeceasedAncestor[] = []
): void {
  const allMembers: Array<{ id: number; parentIds: number[]; siblingIds: number[] }> = [
    ...citizens.map((c) => {
      if (!Array.isArray(c.siblingIds)) c.siblingIds = [];
      return c;
    }),
    ...deceased.map((a) => {
      if (!Array.isArray(a.siblingIds)) a.siblingIds = [];
      return { id: a.id, parentIds: a.parentIds || [], siblingIds: a.siblingIds };
    }),
  ];

  // Link every pair sharing at least one parentId symmetrically
  const byParent = new Map<number, number[]>();
  for (const m of allMembers) {
    for (const pid of m.parentIds || []) {
      const list = byParent.get(pid);
      if (list) {
        if (!list.includes(m.id)) list.push(m.id);
      } else {
        byParent.set(pid, [m.id]);
      }
    }
  }

  const byId = new Map(allMembers.map((m) => [m.id, m]));
  for (const children of byParent.values()) {
    if (children.length < 2) continue;
    for (const idA of children) {
      const recA = byId.get(idA);
      if (!recA) continue;
      for (const idB of children) {
        if (idA !== idB && !recA.siblingIds.includes(idB)) {
          recA.siblingIds.push(idB);
        }
      }
    }
  }
}

export function formatClock(minuteOfDay: number): string {
  const hh = String(Math.floor(minuteOfDay / 60) % 24).padStart(2, '0');
  const mm = String(Math.floor(minuteOfDay % 60)).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getDayPeriod(minuteOfDay: number): string {
  const h = (minuteOfDay / 60) % 24;
  if (h >= 5.5 && h < 11) return 'Sáng';
  if (h >= 11 && h < 14.5) return 'Trưa';
  if (h >= 14.5 && h < 18.5) return 'Chiều';
  return 'Đêm sao';
}

function generateValuesForJob(job: string): CitizenValues {
  const base = () => 35 + Math.floor(Math.random() * 45);
  const v: CitizenValues = {
    ecology: base(),
    innovation: base(),
    culture: base(),
    welfare: base(),
    trade: base(),
  };
  if (job === 'Nông dân' || job === 'Ngư dân') v.ecology = Math.min(98, v.ecology + 25);
  if (job === 'Nhà sáng chế') v.innovation = Math.min(98, v.innovation + 28);
  if (job === 'Giáo viên' || job === 'Học sinh') v.culture = Math.min(98, v.culture + 24);
  if (job === 'Thầy thuốc' || job === 'Cố vấn làng' || job === 'Người hòa giải')
    v.welfare = Math.min(98, v.welfare + 24);
  if (job === 'Thương nhân') v.trade = Math.min(98, v.trade + 26);
  return v;
}

function makeLog(
  day: number,
  minuteOfDay: number,
  category: LogEntry['category'],
  text: string
): LogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: `Ngày ${day} · ${formatClock(minuteOfDay)}`,
    category,
    text,
  };
}

export function getEconomicTier(wealth: number): EconomicTier {
  if (wealth <= 28) return 'Khó khăn';
  if (wealth >= 78) return 'Sung túc';
  return 'Đủ đầy';
}

const SLEEP_DREAMS = [
  'Mơ thấy mình bay lơ lửng trên thung lũng tràn ngập hoa anh đào và nắng sớm.',
  'Mơ thấy cùng cả làng mở tiệc bánh mật ong ấm áp bên bờ sông lấp lánh đom đóm.',
  'Mơ thấy chèo một chiếc thuyền gỗ nhỏ ra vịnh xanh, xung quanh là đàn cá bạc.',
  'Mơ thấy khu vườn nhà kính nở ra những trái cây phát sáng dịu nhẹ trong đêm.',
  'Mơ thấy một buổi chiều mưa êm, ngồi bên lò sưởi đọc sách và nghe tiếng gió.',
  'Mơ thấy cùng bạn bè xây thêm chiếc cầu gỗ mới bắc qua khúc sông uốn lượn.',
  'Mơ thấy mùa thu hoạch bội thu đến nỗi kho chung đầy ắp lúa vàng và hoa trái.',
  'Mơ thấy đàn cừu trắng chạy tung tăng trên triền đồi đầy cỏ xanh mướt.',
  'Mơ thấy tiếng sáo diều vang vọng từ đỉnh núi xanh dưới bầu trời đầy sao.',
  'Mơ thấy những đứa trẻ trong làng lớn lên khỏe mạnh, tự do khám phá thế giới.',
];

const BELIEF_TRADITIONS = [
  'Tín ngưỡng Ánh Nắng & Rừng Xanh — tin mọi gốc cây, ngọn gió đều có linh hồn chở che.',
  'Thờ Thần Sông & Tổ Tiên — hay thắp đèn thả hoa tưởng nhớ người đi trước bên bến sông.',
  'Triết lý Đom Đóm & Hòa Điệu — sống thuận tự nhiên, lấy sự tử tế và sẻ chia làm gốc.',
  'Tín ngưỡng Biển Cả & Sao Mai — cầu gió thuận buồm xuôi và biết ơn đại dương bao la.',
  'Lý trí Tự do & Nhân bản — không theo tôn giáo, đặt niềm tin vào khoa học xanh và lương tri con người.',
];

const ORIGIN_LEGENDS = [
  'Nghe các cụ kể tổ tiên xưa chèo thuyền gỗ vượt màn sương mù ngoài khơi rồi tìm thấy thung lũng nắng ấm này.',
  'Tin rằng nhiều thế hệ trước có đoàn người lữ hành vượt dãy núi tuyết phương Bắc, chọn dòng sông này lập làng.',
  'Cho rằng cư dân vốn là con cháu của những người gieo hạt cổ xưa, từ bao đời nay đã gắn bó cùng đất trời thung lũng.',
  'Thường nghĩ không cần biết xưa kia từ đâu tới, chỉ biết quê hương thật sự là nơi mình cùng nhau trồng cây và giữ bình yên.',
];

function pushSocialEvent(
  world: WorldState,
  event: {
    kind: SocialEventKind;
    title: string;
    detail: string;
    citizenIds: number[];
  }
) {
  if (!Array.isArray(world.socialFeed)) {
    world.socialFeed = [];
  }
  world.socialFeed.unshift({
    id: `soc-${world.day}-${Math.floor(world.minuteOfDay)}-${Math.random().toString(36).slice(2, 6)}`,
    time: `Ngày ${world.day} · ${formatClock(world.minuteOfDay)}`,
    ...event,
  });
  if (world.socialFeed.length > 40) {
    world.socialFeed.length = 40;
  }
}

function computeValueCompatibility(a: Citizen, b: Citizen): number {
  const axes: ValueAxis[] = ['ecology', 'innovation', 'culture', 'welfare', 'trade'];
  let totalDiff = 0;
  for (const ax of axes) {
    totalDiff += Math.abs((a.values[ax] ?? 50) - (b.values[ax] ?? 50));
  }
  // Average diff 0..60 mapped into compatibility +1.0 (very alike) .. -1.0 (sharp ideological clash)
  const avgDiff = totalDiff / axes.length;
  return Math.max(-1, Math.min(1, (26 - avgDiff) / 26));
}

export const SKILL_DOMAINS_META: Array<{
  key: SkillDomain;
  label: string;
  shortLabel: string;
  color: string;
  darkColor: string;
  desc: string;
}> = [
  {
    key: 'agriculture',
    label: 'Nông nghiệp',
    shortLabel: 'Nông nghiệp',
    color: '#247a50',
    darkColor: '#6de0a3',
    desc: 'Trồng trọt nhà kính, chăn nuôi, đánh bắt & bào chế thảo mộc',
  },
  {
    key: 'construction',
    label: 'Xây dựng',
    shortLabel: 'Xây dựng',
    color: '#b8761c',
    darkColor: '#f0bc65',
    desc: 'Chế tạo dụng cụ, đóng gỗ, sửa chữa nhà cửa & hạ tầng',
  },
  {
    key: 'technology',
    label: 'Công nghệ',
    shortLabel: 'Công nghệ',
    color: '#1f7a99',
    darkColor: '#6ccceb',
    desc: 'Viết code, dùng máy tính, điện thoại, năng lượng xanh & sáng chế',
  },
  {
    key: 'art',
    label: 'Nghệ thuật',
    shortLabel: 'Nghệ thuật',
    color: '#b84c65',
    darkColor: '#f295ab',
    desc: 'Ca hát dân ca, vẽ tranh, chạm khắc, ẩm thực & sáng tác',
  },
];

export function inferSkillDomainFromActivity(activity: string): SkillDomain | null {
  const s = (activity || '').toLowerCase();
  if (
    s.includes('code') ||
    s.includes('lập trình') ||
    s.includes('máy tính') ||
    s.includes('điện thoại') ||
    s.includes('tin học') ||
    s.includes('sáng chế') ||
    s.includes('nghiên cứu') ||
    s.includes('điện mặt trời') ||
    s.includes('vệ tinh') ||
    s.includes('tên lửa') ||
    s.includes('bản vẽ kỹ thuật') ||
    s.includes('năng lượng')
  ) {
    return 'technology';
  }
  if (
    s.includes('chế tạo') ||
    s.includes('xây dựng') ||
    s.includes('sửa chữa') ||
    s.includes('gia cố') ||
    s.includes('đóng bàn') ||
    s.includes('lắp ráp') ||
    s.includes('búa') ||
    s.includes('cờ-lê') ||
    s.includes('kho chung') ||
    s.includes('công trình') ||
    s.includes('dọn chợ')
  ) {
    return 'construction';
  }
  if (
    s.includes('nhà kính') ||
    s.includes('chăm sóc rau') ||
    s.includes('thu hoạch') ||
    s.includes('chăn đàn cừu') ||
    s.includes('đàn gà') ||
    s.includes('đánh bắt') ||
    s.includes('thảo mộc') ||
    s.includes('bào chế') ||
    s.includes('vườn') ||
    s.includes('trồng cây')
  ) {
    return 'agriculture';
  }
  if (
    s.includes('ca hát') ||
    s.includes('văn nghệ') ||
    s.includes('vẽ tranh') ||
    s.includes('ký họa') ||
    s.includes('chạm khắc') ||
    s.includes('đèn lồng') ||
    s.includes('nấu món') ||
    s.includes('bánh mật') ||
    s.includes('lễ hội') ||
    s.includes('kể chuyện') ||
    s.includes('giảng dạy') ||
    s.includes('đọc sách') ||
    s.includes('đắp người tuyết')
  ) {
    return 'art';
  }
  return null;
}

export function computeInitialSkills(
  id: number,
  age: number,
  job: string,
  activityHistory: ActivityLogEntry[] = []
): CitizenSkills {
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  if (age <= 1) {
    return { agriculture: 1, construction: 1, technology: 1, art: 3 };
  }
  if (age <= 3) {
    return { agriculture: 4, construction: 6, technology: 3, art: 9 };
  }

  // Deterministic personal aptitude variation so no two citizens have identical skill profiles
  const v1 = ((id * 17) % 13) - 6;
  const v2 = ((id * 23) % 13) - 6;
  const v3 = ((id * 31) % 13) - 6;
  const v4 = ((id * 37) % 13) - 6;
  const ageFactor = age < 15 ? 0.45 : age < 25 ? 0.78 : age >= 60 ? 1.08 : 1.0;

  let base: CitizenSkills = {
    agriculture: 32,
    construction: 30,
    technology: 28,
    art: 34,
  };

  switch (job) {
    case 'Nông dân':
      base = { agriculture: 78, construction: 44, technology: 26, art: 36 };
      break;
    case 'Ngư dân':
      base = { agriculture: 70, construction: 54, technology: 28, art: 34 };
      break;
    case 'Nhà sáng chế':
      base = { agriculture: 34, construction: 66, technology: 84, art: 42 };
      break;
    case 'Thầy thuốc':
      base = { agriculture: 72, construction: 30, technology: 56, art: 46 };
      break;
    case 'Giáo viên':
      base = { agriculture: 42, construction: 32, technology: 58, art: 76 };
      break;
    case 'Thương nhân':
      base = { agriculture: 44, construction: 56, technology: 52, art: 48 };
      break;
    case 'Người hòa giải':
      base = { agriculture: 38, construction: 58, technology: 44, art: 68 };
      break;
    case 'Cố vấn làng':
      base = { agriculture: 62, construction: 64, technology: 42, art: 78 };
      break;
    case 'Học sinh':
      base = { agriculture: 30, construction: 26, technology: 46, art: 48 };
      break;
    default:
      base = { agriculture: 40, construction: 40, technology: 40, art: 40 };
  }

  const skills: CitizenSkills = {
    agriculture: clamp((base.agriculture + v1) * ageFactor),
    construction: clamp((base.construction + v2) * ageFactor),
    technology: clamp((base.technology + v3) * ageFactor),
    art: clamp((base.art + v4) * ageFactor),
  };

  // Boost from actual historical activities performed
  for (const entry of activityHistory) {
    const dom = inferSkillDomainFromActivity(entry.activity);
    if (dom) {
      skills[dom] = clamp(skills[dom] + 1.5);
    }
  }
  return skills;
}

export function awardSkillFromActivity(cit: Citizen, activity: string) {
  if (cit.age <= 2) return;
  if (!cit.skills) {
    cit.skills = computeInitialSkills(cit.id, cit.age, cit.job, cit.activityHistory || []);
  }
  const dom = inferSkillDomainFromActivity(activity);
  if (!dom) return;
  const ambitionBoost = ((cit.traits?.ambition ?? 50) - 50) * 0.012;
  const specMultiplier = cit.assignedSpecialization === dom ? 1.35 : 1.0;
  const gain = Math.max(0.8, (1.8 + ambitionBoost) * specMultiplier);
  cit.skills[dom] = Math.min(100, Math.round((cit.skills[dom] + gain) * 10) / 10);
}

function resolveRelationTag(a: Citizen, b: Citizen, affinity: number): FriendshipRelationTag {
  if (a.partnerId === b.id) {
    return a.relationshipStatus === 'Đã kết hôn' ? 'Bạn đời' : 'Người yêu';
  }
  const isFamily =
    (a.parentIds || []).includes(b.id) ||
    (a.childrenIds || []).includes(b.id) ||
    (a.siblingIds || []).includes(b.id);
  if (isFamily) return 'Gia đình';
  if (affinity <= -15 || a.rivalId === b.id) return 'Bất đồng';
  if (affinity >= 32) return 'Bạn thân';
  if (a.job === b.job && a.age >= 15 && b.age >= 15) return 'Đồng nghiệp';
  return 'Quen biết';
}

function defaultInteractionEventLabel(
  delta: number,
  tag: FriendshipRelationTag
): string {
  if (tag === 'Bạn đời') {
    return delta < 0 ? 'Tranh luận nhỏ trong gia đình' : 'Cùng nhau vun đắp tổ ấm';
  }
  if (tag === 'Người yêu') {
    return delta < 0 ? 'Chút hờn dỗi khi hẹn hò' : 'Hẹn hò trò chuyện ấm áp';
  }
  if (tag === 'Gia đình') {
    return delta < 0 ? 'Bất đồng ý kiến trong nhà' : 'Sum họp hỏi thăm người thân';
  }
  if (delta <= -12) return 'Tranh luận gay gắt bất đồng';
  if (delta < 0) return 'Có chút hiểu lầm chưa đồng thuận';
  if (delta >= 12) return 'Gắn kết sâu sắc qua sẻ chia';
  if (tag === 'Đồng nghiệp') return 'Phối hợp công việc ăn ý';
  if (tag === 'Bạn thân') return 'Tâm sự thân tình bên nhau';
  return 'Trò chuyện gặp gỡ tại thung lũng';
}

function buildInitialFriendshipHistory(
  finalAffinity: number,
  totalInteractions: number,
  tag: FriendshipRelationTag,
  currentDay: number
): import('./types').FriendshipHistoryPoint[] {
  const endDay = Math.max(1, Math.round(currentDay));
  const startAff =
    tag === 'Gia đình'
      ? Math.max(20, Math.round(finalAffinity * 0.55))
      : tag === 'Bạn đời'
        ? Math.max(25, Math.round(finalAffinity * 0.45))
        : tag === 'Bất đồng'
          ? 6
          : Math.max(4, Math.round(finalAffinity * 0.35));

  const startLabel =
    tag === 'Gia đình'
      ? 'Cùng chung mái ấm gia đình'
      : tag === 'Bạn đời'
        ? 'Bén duyên & nên vợ chồng'
        : tag === 'Đồng nghiệp'
          ? 'Bắt đầu làm việc chung nghề'
          : 'Lần đầu làm quen tại thung lũng';

  const latestLabel = defaultInteractionEventLabel(finalAffinity - startAff, tag);

  if (endDay <= 1) {
    return [
      {
        day: 0,
        affinity: startAff,
        delta: startAff,
        interactions: Math.max(1, Math.round(totalInteractions * 0.4)),
        relationTag: tag === 'Bạn thân' ? 'Quen biết' : tag,
        eventLabel: startLabel,
      },
      {
        day: 1,
        affinity: finalAffinity,
        delta: finalAffinity - startAff,
        interactions: Math.max(1, totalInteractions),
        relationTag: tag,
        eventLabel: latestLabel,
      },
    ];
  }

  const midDay = Math.max(1, Math.floor((1 + endDay) / 2));
  const midAff = Math.round((startAff + finalAffinity) / 2);
  const midInteractions = Math.max(1, Math.round(totalInteractions * 0.65));

  const points: import('./types').FriendshipHistoryPoint[] = [
    {
      day: 1,
      affinity: startAff,
      delta: startAff,
      interactions: Math.max(1, Math.round(totalInteractions * 0.3)),
      relationTag: tag === 'Bạn thân' ? 'Quen biết' : tag,
      eventLabel: startLabel,
    },
  ];
  if (midDay > 1 && midDay < endDay) {
    points.push({
      day: midDay,
      affinity: midAff,
      delta: midAff - startAff,
      interactions: midInteractions,
      relationTag: tag,
      eventLabel: defaultInteractionEventLabel(midAff - startAff, tag),
    });
  }
  points.push({
    day: endDay,
    affinity: finalAffinity,
    delta: finalAffinity - (points[points.length - 1]?.affinity ?? startAff),
    interactions: Math.max(1, totalInteractions),
    relationTag: tag,
    eventLabel: latestLabel,
  });
  return points;
}

export function syncFriendshipPair(
  a: Citizen,
  b: Citizen,
  day: number,
  interactionBump = 1,
  delta = 0,
  eventLabel?: string
) {
  if (a.id === b.id) return;
  const updateOne = (owner: Citizen, other: Citizen) => {
    if (!Array.isArray(owner.friendshipList)) owner.friendshipList = [];
    const aff = Math.round(owner.relationships?.[other.id] ?? 0);
    const tag = resolveRelationTag(owner, other, aff);
    const label = eventLabel || defaultInteractionEventLabel(delta, tag);
    const existing = owner.friendshipList.find((f) => f.citizenId === other.id);

    if (existing) {
      existing.citizenName = other.name;
      existing.affinity = aff;
      existing.interactions = Math.max(1, existing.interactions + interactionBump);
      existing.lastInteractionDay = Math.max(existing.lastInteractionDay, day);
      existing.relationTag = tag;
      if (!Array.isArray(existing.history) || existing.history.length === 0) {
        existing.history = buildInitialFriendshipHistory(
          aff,
          existing.interactions,
          tag,
          existing.lastInteractionDay
        );
      } else if (interactionBump > 0 || delta !== 0 || eventLabel) {
        const last = existing.history[existing.history.length - 1];
        const sameDayCount = existing.history.filter((h) => h.day === day).length;
        if (last && last.day === day && !eventLabel && sameDayCount >= 2) {
          last.affinity = aff;
          last.delta += Math.round(delta);
          last.interactions = existing.interactions;
          last.relationTag = tag;
        } else {
          existing.history.push({
            day,
            affinity: aff,
            delta: Math.round(delta),
            interactions: existing.interactions,
            relationTag: tag,
            eventLabel: label,
          });
        }
        if (existing.history.length > 24) {
          existing.history = existing.history.slice(-24);
        }
      }
    } else {
      const initInteractions = Math.max(1, interactionBump);
      const history = buildInitialFriendshipHistory(aff, initInteractions, tag, day);
      if (eventLabel && history.length > 0) {
        history[history.length - 1].eventLabel = eventLabel;
      }
      owner.friendshipList.push({
        citizenId: other.id,
        citizenName: other.name,
        affinity: aff,
        interactions: initInteractions,
        lastInteractionDay: day,
        relationTag: tag,
        history,
      });
    }
    owner.friendshipList.sort(
      (x, y) => y.interactions - x.interactions || y.affinity - x.affinity
    );
    if (owner.friendshipList.length > 16) {
      owner.friendshipList.length = 16;
    }
  };
  updateOne(a, b);
  updateOne(b, a);
}

function backfillFriendshipLists(citizens: Citizen[], currentDay: number) {
  const byId = new Map<number, Citizen>();
  for (const c of citizens) {
    if (!Array.isArray(c.friendshipList)) c.friendshipList = [];
    if (!c.relationships) c.relationships = {};
    byId.set(c.id, c);
  }

  const ensureLink = (a: Citizen, b: Citizen, minAffinity: number, seedInteractions: number) => {
    if (a.id === b.id) return;
    if (a.relationships[b.id] === undefined) {
      a.relationships[b.id] = minAffinity;
      b.relationships[a.id] = minAffinity;
    }
    const hasA = a.friendshipList.some((f) => f.citizenId === b.id);
    const hasB = b.friendshipList.some((f) => f.citizenId === a.id);
    if (!hasA || !hasB) {
      syncFriendshipPair(a, b, currentDay, seedInteractions);
    } else {
      // Refresh names, tags, affinity & ensure history array exists on legacy saves
      syncFriendshipPair(a, b, currentDay, 0);
    }
  };

  for (const c of citizens) {
    // 1. Existing relationships map entries
    for (const [otherIdStr, affVal] of Object.entries(c.relationships || {})) {
      const other = byId.get(Number(otherIdStr));
      if (other && other.id > c.id) {
        const estInteractions = Math.max(2, Math.min(18, Math.round(Math.abs(affVal) / 8) + 2));
        ensureLink(c, other, affVal, estInteractions);
      }
    }
    // 2. Partner
    if (c.partnerId) {
      const partner = byId.get(c.partnerId);
      if (partner && partner.id > c.id) {
        ensureLink(c, partner, 65, 16);
      }
    }
    // 3. Family (parents, siblings)
    for (const pid of c.parentIds || []) {
      const parent = byId.get(pid);
      if (parent) ensureLink(c, parent, 62, 12);
    }
    for (const sid of c.siblingIds || []) {
      const sib = byId.get(sid);
      if (sib && sib.id > c.id) ensureLink(c, sib, 48, 10);
    }
  }

  // 4. Community coworkers & neighbors so every citizen has a meaningful, interconnected social web
  for (let i = 0; i < citizens.length; i++) {
    const a = citizens[i];
    if (a.age <= 3) continue;
    for (let j = i + 1; j < citizens.length; j++) {
      const b = citizens[j];
      if (b.age <= 3) continue;
      const sameJob = a.job === b.job;
      const sameSide = a.id % 2 === b.id % 2 && Math.abs(a.id - b.id) <= 4;
      if (sameJob && a.friendshipList.length < 6) {
        ensureLink(a, b, 24 + ((a.id + b.id) % 15), 5 + ((a.id * b.id) % 5));
      } else if (sameSide && a.friendshipList.length < 4 && b.friendshipList.length < 5) {
        ensureLink(a, b, 16 + ((a.id + b.id) % 14), 3 + ((a.id + b.id) % 4));
      }
    }
  }
}

function adjustAffinity(
  a: Citizen,
  b: Citizen,
  delta: number,
  day = 1,
  interactionBump = 1,
  eventLabel?: string
): number {
  if (!a.relationships) a.relationships = {};
  if (!b.relationships) b.relationships = {};
  const prev = a.relationships[b.id] ?? 0;
  const next = Math.max(-100, Math.min(100, Math.round(prev + delta)));
  a.relationships[b.id] = next;
  b.relationships[a.id] = next;

  if (next <= -24) {
    if (a.rivalId === null) a.rivalId = b.id;
    if (b.rivalId === null) b.rivalId = a.id;
  } else if (next >= 4) {
    if (a.rivalId === b.id) a.rivalId = null;
    if (b.rivalId === a.id) b.rivalId = null;
  }
  syncFriendshipPair(a, b, day, interactionBump, delta, eventLabel);
  return next;
}

const PET_CATALOG: CitizenPet[] = [
  { type: 'Chó', name: 'Cậu Vàng', colorHex: '#d99b43' },
  { type: 'Mèo', name: 'Mướp', colorHex: '#9c8f80' },
  { type: 'Chó', name: 'Mực', colorHex: '#3c3b40' },
  { type: 'Mèo', name: 'Tam Thể', colorHex: '#e6b17e' },
  { type: 'Chó', name: 'Bông', colorHex: '#f5efe6' },
  { type: 'Mèo', name: 'Mochi', colorHex: '#f7f2eb' },
  { type: 'Chó', name: 'Nâu', colorHex: '#8f5d3c' },
  { type: 'Mèo', name: 'Cam', colorHex: '#e38a3b' },
  { type: 'Chó', name: 'Lạc', colorHex: '#c78a52' },
  { type: 'Mèo', name: 'Mun', colorHex: '#2f3238' },
];

const LUCKY_MOMENTS = [
  {
    note: 'Cảm thấy thật may mắn: nhặt được vỏ sò xà cừ đẹp bên vịnh!',
    memory: 'Gặp may mắn nhỏ khi nhặt được vỏ sò ngọc bên bờ vịnh và đổi được 12 Đồng Nắng.',
    wealthDelta: 12,
    moodDelta: 10,
  },
  {
    note: 'Hạnh phúc bất ngờ: hàng xóm mang biếu ổ bánh mật ong mới nướng.',
    memory: 'Ấm lòng khi được hàng xóm tặng ổ bánh mì mật ong nóng hổi lúc sáng sớm.',
    wealthDelta: 0,
    moodDelta: 12,
  },
  {
    note: 'May mắn mỉm cười: đàn gà & vườn nhà hôm nay thu hoạch bội thu!',
    memory: 'Vui mừng vì vườn rau và đàn gà cho thu hoạch vượt mong đợi (+10 Đồng Nắng).',
    wealthDelta: 10,
    moodDelta: 9,
  },
  {
    note: 'Tràn đầy biết ơn: bắt gặp cầu vồng đôi rực rỡ bắc ngang sông.',
    memory: 'Cảm thấy đời sống thật đẹp khi nhìn thấy cầu vồng đôi trên mặt sông.',
    wealthDelta: 4,
    moodDelta: 11,
  },
];

const MISFORTUNE_MOMENTS = [
  {
    note: 'Gặp chút bất hạnh nhỏ: mái ngói bị dột sau gió lớn, phải tốn công sửa lại.',
    memory: 'Mái nhà bị dột nhẹ sau cơn gió, phải chi 10 Đồng Nắng mua gỗ ngói sửa sang.',
    wealthDelta: -10,
    moodDelta: -9,
  },
  {
    note: 'Hơi buồn bã: đánh rơi giỏ nông sản trên đường ra chợ.',
    memory: 'Không may đánh rơi giỏ hoa quả gần cầu gỗ, nhưng hàng xóm đã giúp nhặt lại.',
    wealthDelta: -7,
    moodDelta: -8,
  },
  {
    note: 'Gặp chuyện không may: dụng cụ làm việc bị hỏng giữa chừng.',
    memory: 'Dụng cụ nghề bị gãy bất ngờ, phải chắt chiu 9 Đồng Nắng để sửa chữa.',
    wealthDelta: -9,
    moodDelta: -7,
  },
];

const VALLEY_DISHES = [
  'Bánh Mật Hoa Rừng nướng mật ong ấm',
  'Canh Cá Sông Nấu Măng Chua thanh ngọt',
  'Xôi Đậu Biếc Nắng Sớm rắc mè rang',
  'Trà Thảo Mộc Gừng Mật & bánh quy hạt dẻ',
  'Bánh Nướng Bí Đỏ Quế thơm lừng chiều thu',
  'Gỏi Ngó Sen Tôm Sông chấm mắm chanh ớt',
  'Cháo Nấm Rừng Hạt Sen hầm nồi đất',
  'Lẩu Rau Xanh Nhà Kính nóng hổi ngày mưa',
];

const MUSIC_TALENTS = [
  'Hát dân ca Nắng Xanh (giọng trong trẻo)',
  'Gảy đàn gỗ 6 dây bên lửa trại',
  'Thổi sáo trúc vang vọng ven sông',
  'Hòa tấu trống cơm & hát đồng dao',
  'Sáng tác thơ ca & hát ru bốn mùa',
  'Gõ đàn đá sinh thái & hát hợp xướng',
];

const VALLEY_SONGS = [
  '“Khúc Hát Dòng Sông Mùa Hạ”',
  '“Đêm Đom Đóm Trên Đồi Gió”',
  '“Bài Ca Gieo Hạt Nắng Sớm”',
  '“Làn Điệu Đèn Trời Mùa Thu”',
  '“Khúc Ru Bếp Lửa Đêm Đông”',
];

function writeDiaryEntry(
  world: Pick<WorldState, 'day' | 'seasonIndex'>,
  c: Citizen,
  category: DiaryEntryCategory,
  title: string,
  body: string
) {
  if (!Array.isArray(c.diary)) c.diary = [];
  const entry: DiaryEntry = {
    id: `diary-${world.day}-${c.id}-${Math.random().toString(36).slice(2, 7)}`,
    day: world.day,
    season: SEASONS[world.seasonIndex % 4] || 'Xuân',
    category,
    title,
    body,
  };
  c.diary.unshift(entry);
  if (c.diary.length > 24) {
    c.diary.length = 24;
  }
}

function buildStarterDiary(
  id: number,
  name: string,
  job: string,
  homeName: string,
  favoriteDish: string,
  musicTalent: string,
  pet: CitizenPet | null,
  age = 24
): DiaryEntry[] {
  if (age <= 1) {
    return [
      {
        id: `diary-init-${id}-baby`,
        day: 1,
        season: 'Xuân',
        category: 'milestone',
        title: `Những ngày đầu đời ấm áp của bé ${name}`,
        body: `Cha mẹ ghi hộ: Bé ${name} ngủ rất ngoan trong chiếc nôi gỗ tại ${homeName}, đôi mắt long lanh ngắm tia nắng sớm lọt qua cửa sổ và cười khanh khách mỗi khi nghe hát ru.`,
      },
    ];
  }
  if (age <= 3) {
    return [
      {
        id: `diary-init-${id}-toddler`,
        day: 1,
        season: 'Xuân',
        category: 'milestone',
        title: `Những bước chập chững của bé ${name}`,
        body: `Cha mẹ ghi hộ: Bé ${name} hôm nay tập đi quanh sân ${homeName}, thích thú chỉ tay vào những cánh bướm vàng và bi bô gọi cha mẹ.`,
      },
    ];
  }
  const entries: DiaryEntry[] = [
    {
      id: `diary-init-${id}-1`,
      day: 1,
      season: 'Xuân',
      category: 'milestone',
      title: `Buổi sáng đầu tiên ghi chép tại ${homeName}`,
      body: `Hôm nay nắng sớm rọi qua tán lá ngay trước hiên ${homeName}. Mình dành vài phút pha ấm trà, chuẩn bị cho công việc ${job.toLowerCase()} và tự nhủ sẽ sống trọn vẹn, tự do cùng bà con trong thung lũng.`,
    },
  ];
  if (pet) {
    entries.unshift({
      id: `diary-init-${id}-pet`,
      day: 1,
      season: 'Xuân',
      category: 'pet',
      title: `Người bạn nhỏ ${pet.type} ${pet.name}`,
      body: `Sáng nay ${pet.type.toLowerCase()} ${pet.name} cứ chạy quấn quýt bên chân mình mãi không chịu rời. Có một sinh linh bé nhỏ cùng dạo bước quanh bờ sông và chờ mình mỗi chiều về thật sự khiến lòng nhẹ nhõm hơn bao nhiêu.`,
    });
  } else {
    entries.unshift({
      id: `diary-init-${id}-culture`,
      day: 1,
      season: 'Xuân',
      category: 'culture',
      title: `Hương vị ${favoriteDish.split(' ').slice(0, 4).join(' ')} & tiếng hát chiều`,
      body: `Mỗi khi tan việc, niềm vui giản dị nhất của mình là nấu món ${favoriteDish.toLowerCase()} rồi tối ra Quảng Trường cùng mọi người ${musicTalent.toLowerCase()}.`,
    });
  }
  return entries;
}

export function classifyActivityKind(activity: string): ActivityKind {
  const s = activity.toLowerCase();
  if (
    s.includes('bỏ phiếu') ||
    s.includes('thị trưởng') ||
    s.includes('ủy viên') ||
    s.includes('trưởng ban') ||
    s.includes('bác sĩ trưởng') ||
    s.includes('tuần tra') ||
    s.includes('hòa giải')
  ) {
    return 'civic';
  }
  if (
    s.includes('ngủ') ||
    s.includes('trú mưa') ||
    s.includes('sưởi ấm') ||
    s.includes('nghỉ trưa') ||
    s.includes('pha trà') ||
    s.includes('khởi đầu ngày')
  ) {
    return 'rest';
  }
  if (s.includes('chó') || s.includes('mèo') || s.includes('thú cưng')) {
    return 'pet';
  }
  if (
    s.includes('ca hát') ||
    s.includes('văn nghệ') ||
    s.includes('lễ hội') ||
    s.includes('nấu món') ||
    s.includes('bánh mật') ||
    s.includes('ẩm thực') ||
    s.includes('thắp đèn')
  ) {
    return 'culture';
  }
  if (
    s.includes('trạm y tế') ||
    s.includes('điều trị') ||
    s.includes('kho chung') ||
    s.includes('dùng bữa') ||
    s.includes('mua bánh')
  ) {
    return 'care';
  }
  if (
    s.includes('ghé thăm') ||
    s.includes('tâm sự') ||
    s.includes('sẻ chia') ||
    s.includes('hàng xóm') ||
    s.includes('bạn bè') ||
    s.includes('tưởng nhớ') ||
    s.includes('sum họp') ||
    s.includes('trò chuyện')
  ) {
    return 'social';
  }
  if (
    s.includes('dạo') ||
    s.includes('ngắm') ||
    s.includes('người tuyết') ||
    s.includes('đọc sách')
  ) {
    return 'leisure';
  }
  return 'work';
}

function buildStarterActivityHistory(
  id: number,
  job: string,
  homeName: string,
  favoriteDish: string,
  pet: CitizenPet | null,
  age = 24
): ActivityLogEntry[] {
  if (age <= 1) {
    return [
      {
        id: `act-init-${id}-baby`,
        day: 1,
        timeLabel: '07:30',
        season: 'Xuân',
        kind: 'rest',
        activity: `Ngủ ngoan trong nôi ấm tại ${homeName}`,
        thought: 'Hơi ấm từ vòng tay cha mẹ và tiếng chim ngoài cửa sổ thật êm dịu.',
        mood: 92,
        energy: 95,
      },
    ];
  }
  if (age <= 3) {
    return [
      {
        id: `act-init-${id}-toddler`,
        day: 1,
        timeLabel: '07:30',
        season: 'Xuân',
        kind: 'leisure',
        activity: `Chơi xếp khối gỗ & tập đi cùng cha mẹ tại ${homeName}`,
        thought: 'Bi bô cười vui khi được cha mẹ nắm tay đi dạo quanh sân nhà.',
        mood: 92,
        energy: 94,
      },
    ];
  }
  const entries: ActivityLogEntry[] = [
    {
      id: `act-init-${id}-2`,
      day: 1,
      timeLabel: '07:45',
      season: 'Xuân',
      kind: 'work',
      activity: `Chuẩn bị dụng cụ cho công việc ${job.toLowerCase()} trong ngày`,
      thought: `Sáng nay nắng đẹp, mình muốn bắt đầu ngày làm việc ${job.toLowerCase()} thật chỉn chu rồi chiều rảnh sẽ tận hưởng nhịp sống thung lũng.`,
      mood: 86,
      energy: 92,
    },
    {
      id: `act-init-${id}-1`,
      day: 1,
      timeLabel: '06:30',
      season: 'Xuân',
      kind: pet ? 'pet' : 'rest',
      activity: pet
        ? `Pha trà sáng trước hiên ${homeName} cùng ${pet.type.toLowerCase()} ${pet.name}`
        : `Pha ấm trà sáng & chuẩn bị món ${favoriteDish.split(' ').slice(0, 3).join(' ')} tại ${homeName}`,
      thought: pet
        ? `Mở cửa đón nắng sớm, cho ${pet.name} ăn sáng rồi hít thở bầu không khí trong lành của thung lũng.`
        : `Ngồi bên hiên ${homeName} nghe tiếng chim hót để lên kế hoạch tự do cho ngày hôm nay.`,
      mood: 88,
      energy: 96,
    },
  ];
  return entries;
}

function formDailyIntention(cit: Citizen, world: WorldState): string {
  if (cit.age <= 1) {
    return `Ngủ thật ngon trong nôi ấm, bú sữa đều và lắng nghe cha mẹ hát ru tại ${cit.homeName}.`;
  }
  if (cit.age <= 3) {
    return `Chập chững tập đi quanh sân ${cit.homeName}, chơi đồ gỗ và quấn quýt bên cha mẹ.`;
  }
  const weather = world.weather;
  const traits = cit.traits || { extraversion: 55, optimism: 60, ambition: 50 };
  const partner = cit.partnerId
    ? world.citizens.find((p) => p.id === cit.partnerId)
    : null;
  if (cit.isSick) {
    return 'Ưu tiên nghỉ ngơi tại Trạm Y Tế Thảo Mộc để mau chóng hồi phục sức khỏe.';
  }
  if (cit.griefTimer > 0) {
    return 'Sống chậm lại một chút, ra bờ sông thả hoa tưởng nhớ người đã khuất và tìm sự bình an.';
  }
  if (weather === 'rain') {
    return cit.pet
      ? `Trời đổ mưa nên mình sẽ làm gọn việc dưới mái hiên, pha trà gừng ấm và ở nhà chơi cùng ${cit.pet.type.toLowerCase()} ${cit.pet.name}.`
      : 'Trời mưa nặng hạt, hôm nay mình ưu tiên việc trong nhà, nghe mưa rơi và giữ ấm cơ thể.';
  }
  if (weather === 'snow') {
    return partner
      ? `Trời tuyết lạnh, mình muốn hoàn thành việc sớm rồi về nhóm bếp lửa ấm ăn tối cùng ${partner.name}.`
      : 'Tuyết rơi phủ trắng thung lũng, hôm nay mình sẽ làm việc vừa sức và sưởi ấm cùng bà con.';
  }
  if (weather === 'fog') {
    return 'Sương mù dày đặc quanh thung lũng, mình sẽ đi lại cẩn thận, thắp đèn dẫn lối và trò chuyện cùng hàng xóm.';
  }
  if (!cit.hasVotedCurrentRound && cit.age >= 15) {
    return 'Hôm nay nhất định phải thu xếp ra Hòm Phiếu Quảng Trường để gửi gắm tiếng nói của mình.';
  }
  if (traits.ambition >= 68 && cit.stage !== 'Trẻ em') {
    return `Đặt mục tiêu vượt trội trong nghề ${cit.job.toLowerCase()}, mở rộng sáng kiến mới và tích lũy thêm Đồng Nắng.`;
  }
  if (traits.extraversion <= 35) {
    return `Làm tròn công việc ${cit.job.toLowerCase()} thật tập trung, chiều về góc hiên yên tĩnh đọc sách và thư giãn một mình.`;
  }
  if (cit.wealth <= 28 && cit.stage !== 'Trẻ em') {
    return 'Cố gắng nhận thêm việc ở Nhà Kính hoặc Chợ để tích cóp thêm Đồng Nắng lo cho cuộc sống.';
  }
  if (cit.wealth >= 82 && cit.stage !== 'Trẻ em') {
    return 'Công việc đang thuận lợi, hôm nay mình muốn sẻ chia hoặc mời hàng xóm một bữa ấm cúng.';
  }
  if (partner && Math.random() < 0.38) {
    return `Hoàn thành việc ${cit.job.toLowerCase()} xong sẽ dành buổi chiều bên ${partner.name} và cùng đi dạo.`;
  }
  if (cit.pet && Math.random() < 0.35) {
    return `Làm tròn bổn phận ${cit.job.toLowerCase()} rồi chiều dắt ${cit.pet.type.toLowerCase()} ${cit.pet.name} chạy chơi quanh quảng trường.`;
  }
  const dishShort = (cit.favoriteDish || 'bánh mật').split(' ').slice(0, 4).join(' ');
  return `Tập trung làm tốt nghề ${cit.job.toLowerCase()}, tối về nấu món ${dishShort.toLowerCase()} và nghe nhạc dân ca.`;
}

function recordCitizenActivity(world: WorldState, cit: Citizen) {
  if (!Array.isArray(cit.activityHistory)) cit.activityHistory = [];
  const prev = cit.activityHistory[0];
  const timeLabel = formatClock(world.minuteOfDay);
  // Deduplicate immediate identical activity on the same day unless thought meaningfully changed
  if (
    prev &&
    prev.day === world.day &&
    prev.activity === cit.activity &&
    prev.thought === cit.freeWillThought
  ) {
    return;
  }
  const season = SEASONS[world.seasonIndex % 4] || 'Xuân';
  const kind = classifyActivityKind(cit.activity);
  cit.activityHistory.unshift({
    id: `act-${world.day}-${Math.floor(world.minuteOfDay)}-${cit.id}-${Math.random().toString(36).slice(2, 6)}`,
    day: world.day,
    timeLabel,
    season,
    kind,
    activity: cit.activity,
    thought: cit.freeWillThought,
    mood: Math.round(cit.mood),
    energy: Math.round(cit.energy),
  });
  if (cit.activityHistory.length > 32) {
    cit.activityHistory.length = 32;
  }

  // Grow real craft/tech/farm/art skills from every performed activity!
  awardSkillFromActivity(cit, cit.activity);

  // Distill standout personal choices into a first-person diary entry (avoid flooding same day)
  const sameDayDailyCount = (cit.diary || []).filter(
    (d) => d.day === world.day && d.category === 'daily'
  ).length;
  if (sameDayDailyCount < 1 && cit.activityHistory.length % 4 === 0 && Math.random() < 0.45) {
    const weatherPhrase =
      world.weather === 'rain'
        ? 'giữa cơn mưa rơi rả rích trên mái ngói'
        : world.weather === 'snow'
          ? 'trong cái lạnh dịu của ngày tuyết rơi'
          : world.weather === 'fog'
            ? 'giữa làn sương mù bảng lảng khắp thung lũng'
            : 'dưới bầu trời trong xanh nắng nhẹ';
    writeDiaryEntry(
      world,
      cit,
      'daily',
      `Lúc ${timeLabel}: ${cit.activity}`,
      `Hôm nay ${weatherPhrase}, mình quyết định ${cit.activity.toLowerCase()}. ${cit.freeWillThought}`
    );
  }
}

function writeEndOfDayDiarySummary(world: WorldState, cit: Citizen, finishedDay: number) {
  if (!Array.isArray(cit.activityHistory)) return;
  const yesterdays = cit.activityHistory.filter((a) => a.day === finishedDay);
  if (yesterdays.length < 2) return;
  // Avoid writing daily recap every single day for every citizen so diary stays organic & meaningful
  if ((finishedDay + cit.id) % 2 !== 0) return;
  const distinct: string[] = [];
  for (const item of yesterdays) {
    if (!distinct.includes(item.activity)) distinct.push(item.activity);
    if (distinct.length >= 3) break;
  }
  const summaryBody =
    distinct.length >= 2
      ? `Khép lại Ngày ${finishedDay}, nhìn lại mình thấy một ngày thật trọn vẹn: mình đã ${distinct[0].toLowerCase()}, rồi lại ${distinct[1].toLowerCase()}${distinct[2] ? ` và ${distinct[2].toLowerCase()}` : ''}. ${cit.mood >= 75 ? 'Lòng thấy nhẹ nhõm và biết ơn cuộc sống tự do nơi đây.' : 'Dù có đôi chút mệt và trăn trở, ngày mai mình sẽ lại bắt đầu thật bình tĩnh.'}`
      : `Ngày ${finishedDay} trôi qua êm đềm với việc ${distinct[0].toLowerCase()}. Mình ghi lại đôi dòng trước khi chìm vào giấc ngủ.`;
  writeDiaryEntry(
    { day: finishedDay, seasonIndex: world.seasonIndex },
    cit,
    'daily',
    `Nhìn lại một ngày sống trọn vẹn (Ngày ${finishedDay})`,
    summaryBody
  );
}

export const EMOTION_LABELS: Record<CitizenEmotionType, string> = {
  joyful: 'Vui vẻ',
  in_love: 'Đang yêu',
  excited: 'Hào hứng',
  peaceful: 'Bình yên',
  thoughtful: 'Trầm tư',
  tired: 'Mệt mỏi',
  anxious: 'Lo âu',
  sad: 'Buồn bã',
  grieving: 'Thương tiếc',
  angry: 'Giận dữ',
  envious: 'Đố kỵ',
  greedy: 'Tham lam',
};

export const HUMAN_FLAW_META: Array<{
  key: HumanFlawKey;
  label: string;
  shortDesc: string;
}> = [
  { key: 'wrath', label: 'Nóng nảy / Bạo lực', shortDesc: 'Dễ mất bình tĩnh, xô xát khi bất đồng' },
  { key: 'lust', label: 'Đa tình / Ngoại tình', shortDesc: 'Khó giữ chung thủy khi tình cảm rạn nứt' },
  { key: 'greed', label: 'Tham lam tiền bạc', shortDesc: 'Thích tích trữ Đồng Nắng, nâng giá & trục lợi' },
  { key: 'envy', label: 'Đố kỵ', shortDesc: 'Hay so bì, khó chịu khi thấy người khác hơn mình' },
  { key: 'gluttony', label: 'Tham ăn', shortDesc: 'Hay ăn vặt quá độ và lấy thêm phần lương thực' },
  { key: 'pride', label: 'Tự cao tự đại', shortDesc: 'Khoe khoang thành tích, hay xem nhẹ người khác' },
  { key: 'sloth', label: 'Lười biếng', shortDesc: 'Trốn việc, nằm ườn nghỉ ngơi và ỷ lại Kho Chung' },
];

export function generateHumanFlaws(id: number, age: number): HumanFlaws {
  const roll = (min: number, max: number, skewHighChance = 0.24): number => {
    const base = min + Math.random() * (max - min);
    const boosted =
      Math.random() < skewHighChance ? Math.min(96, base + 22 + Math.random() * 22) : base;
    return Math.max(0, Math.min(98, Math.round(boosted)));
  };

  // Toddlers & children have innocent baselines (no infidelity or financial greed)
  if (age <= 6) {
    return {
      wrath: roll(5, 22, 0.08),
      lust: 0,
      gluttony: roll(18, 48, 0.2),
      greed: 0,
      pride: roll(4, 18, 0.05),
      envy: roll(6, 24, 0.1),
      sloth: roll(10, 32, 0.1),
    };
  }
  if (age < 15) {
    return {
      wrath: roll(8, 34, 0.12),
      lust: 0,
      gluttony: roll(16, 56, 0.22),
      greed: roll(5, 25, 0.08),
      pride: roll(10, 38, 0.14),
      envy: roll(12, 42, 0.18),
      sloth: roll(14, 52, 0.22),
    };
  }

  // Adults: full free-will spectrum — some calm & virtuous, others dramatically flawed!
  const seedMod = id % 7;
  const flaws: HumanFlaws = {
    wrath: roll(8, 56, seedMod === 1 ? 0.65 : 0.24),
    lust: roll(6, 52, seedMod === 2 ? 0.65 : 0.22),
    gluttony: roll(10, 58, seedMod === 3 ? 0.62 : 0.25),
    greed: roll(10, 58, seedMod === 4 ? 0.68 : 0.26),
    pride: roll(12, 60, seedMod === 5 ? 0.65 : 0.26),
    envy: roll(10, 58, seedMod === 6 ? 0.68 : 0.28),
    sloth: roll(10, 56, seedMod === 0 ? 0.62 : 0.24),
  };
  return flaws;
}

export function createInitialHumanNatureStats(): HumanNatureStats {
  return {
    violenceCount: 0,
    infidelityCount: 0,
    greedCount: 0,
    envyCount: 0,
    gluttonyCount: 0,
    prideCount: 0,
    slothCount: 0,
    totalSocialChecks: 12,
    recentIncidents: [],
  };
}

function ensureHumanNature(world: WorldState): HumanNatureStats {
  if (!world.humanNature) {
    world.humanNature = createInitialHumanNatureStats();
  }
  return world.humanNature;
}

function recordHumanNatureIncident(
  world: WorldState,
  category: HumanNatureIncidentCategory,
  citizen: Citizen,
  summary: string,
  target?: Citizen | null
) {
  const hn = ensureHumanNature(world);
  if (category === 'violence') hn.violenceCount += 1;
  else if (category === 'infidelity') hn.infidelityCount += 1;
  else if (category === 'greed') hn.greedCount += 1;
  else if (category === 'envy') hn.envyCount += 1;
  else if (category === 'gluttony') hn.gluttonyCount += 1;
  else if (category === 'pride') hn.prideCount += 1;
  else if (category === 'sloth') hn.slothCount += 1;

  hn.recentIncidents.unshift({
    id: `hn-${world.day}-${Math.round(world.minuteOfDay)}-${category}-${citizen.id}-${Math.floor(Math.random() * 10000)}`,
    day: world.day,
    time: `Ngày ${world.day} · ${formatClock(world.minuteOfDay)}`,
    category,
    citizenId: citizen.id,
    citizenName: citizen.name,
    targetId: target?.id,
    targetName: target?.name,
    summary,
  });
  if (hn.recentIncidents.length > 36) {
    hn.recentIncidents.length = 36;
  }
}

export function setCitizenEmotion(
  cit: Citizen,
  type: CitizenEmotionType,
  cause: string,
  intensity = 82,
  minute = 0
) {
  cit.emotion = {
    type,
    label: EMOTION_LABELS[type],
    intensity: Math.max(20, Math.min(100, Math.round(intensity))),
    cause,
    updatedAtMinute: Math.round(minute),
  };
}

export function computeCitizenEmotion(
  cit: Citizen,
  world: Pick<WorldState, 'day' | 'minuteOfDay' | 'weather' | 'seasonIndex'>
): CitizenEmotionState {
  const nowMin = Math.round(world.day * 1440 + world.minuteOfDay);
  const act = (cit.activity || '').toLowerCase();
  const prev = cit.emotion;
  const optOffset = ((cit.traits?.optimism ?? 55) - 50) * 0.16; // Optimists handle setbacks better; pessimists feel gloom earlier

  // Age-authentic emotional world for infants & toddlers (0-3)
  if (cit.age <= 3) {
    if (cit.isSick) {
      return {
        type: 'sad',
        label: EMOTION_LABELS.sad,
        intensity: 80,
        cause: 'Bé hơi mệt và quấy nhẹ, đang được cha mẹ vỗ về chăm sóc.',
        updatedAtMinute: nowMin,
      };
    }
    if (act.includes('ngủ') || cit.energy < 42) {
      return {
        type: 'peaceful',
        label: EMOTION_LABELS.peaceful,
        intensity: 84,
        cause: 'Đang say giấc ngủ ngọt ngào trong hơi ấm gia đình.',
        updatedAtMinute: nowMin,
      };
    }
    return {
      type: 'joyful',
      label: EMOTION_LABELS.joyful,
      intensity: 88,
      cause: 'Hồn nhiên cười vui và cảm nhận thế giới ấm áp bên cha mẹ.',
      updatedAtMinute: nowMin,
    };
  }

  // 1. Deepest acute states always take immediate precedence
  if ((cit.griefTimer ?? 0) > 0) {
    return {
      type: 'grieving',
      label: EMOTION_LABELS.grieving,
      intensity: Math.min(98, 72 + cit.griefTimer * 5),
      cause: cit.emotionalNote || 'Đang lặng lẽ tưởng nhớ người vừa khuất.',
      updatedAtMinute: nowMin,
    };
  }

  if (cit.isSick || cit.health < 70) {
    return {
      type: 'anxious',
      label: EMOTION_LABELS.anxious,
      intensity: Math.min(95, Math.round(115 - cit.health)),
      cause: 'Cơ thể đang mệt và cảm lạnh, cần nghỉ ngơi uống trà thảo mộc.',
      updatedAtMinute: nowMin,
    };
  }

  // Respect vivid event-triggered emotion bursts so life milestones & intense flaws resonate visibly (incl. 3D icons)
  const burstDuration =
    prev && (prev.type === 'angry' || prev.type === 'envious' || prev.type === 'greedy')
      ? 85
      : 50;
  if (
    prev &&
    nowMin - prev.updatedAtMinute >= 0 &&
    nowMin - prev.updatedAtMinute < burstDuration &&
    (prev.type === 'in_love' ||
      prev.type === 'excited' ||
      prev.type === 'sad' ||
      prev.type === 'joyful' ||
      prev.type === 'angry' ||
      prev.type === 'envious' ||
      prev.type === 'greedy') &&
    prev.intensity >= 80
  ) {
    return prev;
  }

  // 2. Fatigue / sleep rhythm
  if (act.includes('ngủ')) {
    return {
      type: 'peaceful',
      label: EMOTION_LABELS.peaceful,
      intensity: 76,
      cause: 'Đang chìm vào giấc ngủ sâu giữa đêm yên tĩnh.',
      updatedAtMinute: nowMin,
    };
  }
  if (cit.energy < 34) {
    return {
      type: 'tired',
      label: EMOTION_LABELS.tired,
      intensity: Math.min(96, Math.round(105 - cit.energy)),
      cause: 'Đã hoạt động cả ngày dài, cơ thể thấm mệt và muốn về nhà nghỉ.',
      updatedAtMinute: nowMin,
    };
  }

  // 3. Heartbreak / low mood / financial or interpersonal tension (modulated by Optimism trait!)
  if (cit.relationshipStatus === 'Vừa chia tay' || cit.mood + optOffset < 48) {
    return {
      type: 'sad',
      label: EMOTION_LABELS.sad,
      intensity: Math.min(92, Math.round(100 - cit.mood * 0.55)),
      cause:
        cit.relationshipStatus === 'Vừa chia tay'
          ? 'Lòng còn chạnh lòng sau chuyện tình vừa khép lại.'
          : cit.emotionalNote || 'Tâm trạng hôm nay có chút trĩu nặng.',
      updatedAtMinute: nowMin,
    };
  }

  const flaws = cit.flaws;
  if (flaws && cit.age >= 15) {
    if (flaws.wrath >= 68 && (cit.rivalId !== null || cit.mood < 64)) {
      return {
        type: 'angry',
        label: EMOTION_LABELS.angry,
        intensity: Math.min(96, Math.round(68 + flaws.wrath * 0.28)),
        cause:
          cit.dramaNote ||
          'Đang bực dọc, dễ nổi nóng và sẵn sàng đôi co với ai trái ý mình.',
        updatedAtMinute: nowMin,
      };
    }
    if (flaws.envy >= 68 && cit.wealth < 78 && cit.mood < 82) {
      return {
        type: 'envious',
        label: EMOTION_LABELS.envious,
        intensity: Math.min(95, Math.round(65 + flaws.envy * 0.3)),
        cause:
          cit.dramaNote ||
          'Đang so bì, ấm ức khi thấy hàng xóm sung túc và được trọng vọng hơn mình.',
        updatedAtMinute: nowMin,
      };
    }
    if (
      flaws.greed >= 68 &&
      (act.includes('chợ') || act.includes('đồng nắng') || act.includes('tích trữ') || cit.wealth < 105) &&
      cit.mood < 86
    ) {
      return {
        type: 'greedy',
        label: EMOTION_LABELS.greedy,
        intensity: Math.min(95, Math.round(66 + flaws.greed * 0.28)),
        cause:
          cit.dramaNote ||
          'Đang toan tính cách gom thêm Đồng Nắng và tìm món hời ngoài Chợ.',
        updatedAtMinute: nowMin,
      };
    }
  }

  if ((cit.rivalId && cit.mood < 66) || (cit.wealth < 24 && cit.mood < 70)) {
    return {
      type: 'anxious',
      label: EMOTION_LABELS.anxious,
      intensity: Math.min(88, Math.round(92 - cit.mood * 0.45)),
      cause:
        cit.wealth < 24
          ? 'Đang lo toan chuyện sinh kế và tính toán thêm việc ở Chợ.'
          : 'Còn bận tâm sau cuộc tranh luận bất đồng với hàng xóm.',
      updatedAtMinute: nowMin,
    };
  }

  // 4. Expressive live activity reactions
  if (cit.pet && (cit.petPlayTimer > 0 || act.includes('thú cưng') || act.includes('dắt chú chó') || act.includes('vuốt ve'))) {
    return {
      type: 'joyful',
      label: EMOTION_LABELS.joyful,
      intensity: Math.min(96, Math.round(78 + (cit.petBond || 70) * 0.16)),
      cause: `Đang rạng rỡ vui đùa cùng ${cit.pet.type.toLowerCase()} ${cit.pet.name}.`,
      updatedAtMinute: nowMin,
    };
  }

  if (act.includes('hát') || act.includes('đàn') || act.includes('lễ hội') || act.includes('ca nhạc') || act.includes('bầu cử')) {
    return {
      type: 'excited',
      label: EMOTION_LABELS.excited,
      intensity: Math.min(95, Math.round(74 + cit.mood * 0.2)),
      cause: act.includes('bầu cử')
        ? 'Hào hứng đóng góp tiếng nói chung tại Hòm Phiếu Quảng Trường.'
        : 'Say mê hòa mình vào giai điệu và không khí văn nghệ của làng.',
      updatedAtMinute: nowMin,
    };
  }

  // 5. Romance warmth
  if (
    cit.partnerId &&
    cit.mood >= 78 &&
    (cit.relationshipStatus === 'Đang hẹn hò' ||
      (cit.marriageDay !== null && world.day - cit.marriageDay <= 5) ||
      (cit.mood >= 89 && (cit.id + Math.floor(world.minuteOfDay / 90)) % 3 === 0))
  ) {
    return {
      type: 'in_love',
      label: EMOTION_LABELS.in_love,
      intensity: Math.min(96, Math.round(76 + cit.mood * 0.18)),
      cause:
        cit.relationshipStatus === 'Đang hẹn hò'
          ? 'Tim luôn ấm áp khi nghĩ về những buổi hẹn dạo bước ven sông.'
          : 'Tràn đầy yêu thương và trân trọng mái ấm cùng bạn đời.',
      updatedAtMinute: nowMin,
    };
  }

  // 6. Weather & atmospheric sensitivity
  if (world.weather === 'rain' && cit.mood < 76) {
    return {
      type: 'thoughtful',
      label: EMOTION_LABELS.thoughtful,
      intensity: 68,
      cause: 'Nghe tiếng mưa rơi qua tán lá, lòng chợt lắng lại nhiều suy tư.',
      updatedAtMinute: nowMin,
    };
  }
  if (world.weather === 'snow' && cit.energy < 58) {
    return {
      type: 'tired',
      label: EMOTION_LABELS.tired,
      intensity: 66,
      cause: 'Trời tuyết lạnh se sắt, chỉ mong sớm về bên bếp lửa ấm.',
      updatedAtMinute: nowMin,
    };
  }
  if (world.weather === 'fog' && cit.mood < 82) {
    return {
      type: 'thoughtful',
      label: EMOTION_LABELS.thoughtful,
      intensity: 64,
      cause: 'Sương mù bảng lảng phủ kín thung lũng khiến bước chân thêm chậm rãi.',
      updatedAtMinute: nowMin,
    };
  }

  // 7. Everyday baseline emotional vitality
  if (cit.mood >= 86 && cit.energy >= 62) {
    return {
      type: 'joyful',
      label: EMOTION_LABELS.joyful,
      intensity: Math.min(94, Math.round(cit.mood)),
      cause:
        world.weather === 'sunny'
          ? 'Nắng đẹp và công việc thuận lợi khiến lòng thấy nhẹ nhàng, vui tươi.'
          : 'Tinh thần phấn chấn, tràn đầy năng lượng sống cùng bà con.',
      updatedAtMinute: nowMin,
    };
  }

  if (cit.mood < 68) {
    return {
      type: 'thoughtful',
      label: EMOTION_LABELS.thoughtful,
      intensity: Math.round(72 - (cit.mood - 50) * 0.4),
      cause: cit.emotionalNote || 'Đang lặng lẽ suy ngẫm về công việc và dự định sắp tới.',
      updatedAtMinute: nowMin,
    };
  }

  return {
    type: 'peaceful',
    label: EMOTION_LABELS.peaceful,
    intensity: Math.min(90, Math.round(64 + cit.mood * 0.25)),
    cause: cit.emotionalNote || 'Bình yên tận hưởng nhịp sống tự do nơi thung lũng.',
    updatedAtMinute: nowMin,
  };
}

export function recordLifeMilestone(
  world: Pick<WorldState, 'day' | 'seasonIndex'>,
  cit: Citizen,
  category: MilestoneCategory,
  title: string,
  detail: string,
  emotionTag: CitizenEmotionType
) {
  if (!Array.isArray(cit.milestones)) cit.milestones = [];
  const alreadyExists = cit.milestones.some(
    (m) => m.title === title && Math.abs(m.day - world.day) <= 2
  );
  if (alreadyExists) return;
  const season = SEASONS[world.seasonIndex % SEASONS.length] || 'Xuân';
  cit.milestones.push({
    id: `ms-${world.day}-${cit.id}-${cit.milestones.length + 1}-${Math.floor(Math.random() * 999)}`,
    day: world.day,
    ageAtEvent: cit.age,
    season,
    category,
    title,
    detail,
    emotionTag,
  });
  if (cit.milestones.length > 36) {
    cit.milestones = cit.milestones.slice(-36);
  }
}

function buildStarterMilestones(
  id: number,
  age: number,
  stage: LifeStage,
  job: string,
  homeName: string,
  musicTalent: string,
  pet: CitizenPet | null,
  parents: string[]
): LifeMilestone[] {
  const milestones: LifeMilestone[] = [];
  const startSeason = SEASONS[(id - 1) % SEASONS.length] || 'Xuân';

  if (age === 0 && parents.length > 0) {
    milestones.push({
      id: `ms-init-birth-${id}`,
      day: 1,
      ageAtEvent: 0,
      season: startSeason,
      category: 'origin',
      title: 'Cất tiếng khóc chào đời tại thung lũng',
      detail: `Chào đời khỏe mạnh trong vòng tay yêu thương của ${parents.join(' và ')} tại ${homeName}.`,
      emotionTag: 'joyful',
    });
    return milestones;
  }

  milestones.push({
    id: `ms-init-origin-${id}`,
    day: 1,
    ageAtEvent: Math.max(0, stage === 'Trẻ em' ? 0 : Math.min(age, 16)),
    season: startSeason,
    category: 'origin',
    title: stage === 'Trẻ em' ? 'Lớn lên dưới tán nắng xanh' : `Đặt chân lập nghiệp tại ${homeName}`,
    detail:
      stage === 'Trẻ em'
        ? `Trải qua tuổi thơ hồn nhiên tại ${homeName}, mỗi ngày đến Trường Học Rừng cùng bạn bè.`
        : `Tự tay dựng mái ấm ${homeName}, gửi gắm ước mơ về một cuộc sống tự do và bình yên tại Thung Lũng Nắng Xanh.`,
    emotionTag: 'peaceful',
  });

  if (age >= 18) {
    milestones.push({
      id: `ms-init-career-${id}`,
      day: 1,
      ageAtEvent: Math.min(age, 18),
      season: SEASONS[id % 4] || 'Hạ',
      category: 'career',
      title: `Chọn gắn bó với nghề ${job}`,
      detail: `Tốt nghiệp Trường Học Rừng và tự do lựa chọn theo đuổi công việc ${job.toLowerCase()}, đồng thời nuôi dưỡng niềm yêu thích ${musicTalent.toLowerCase()}.`,
      emotionTag: 'excited',
    });
  }

  if (pet) {
    milestones.push({
      id: `ms-init-pet-${id}`,
      day: 1,
      ageAtEvent: Math.max(6, age - 1),
      season: SEASONS[(id + 1) % 4] || 'Thu',
      category: 'bond',
      title: `Đón ${pet.type.toLowerCase()} ${pet.name} về làm bạn đồng hành`,
      detail: `Từ ngày có ${pet.name} quấn quýt bên hiên ${homeName}, những buổi chiều đi dạo trong thung lũng trở nên rộn ràng và ấm áp hơn hẳn.`,
      emotionTag: 'joyful',
    });
  }

  if (stage === 'Cao tuổi') {
    milestones.push({
      id: `ms-init-elder-${id}`,
      day: 1,
      ageAtEvent: Math.min(age, 60),
      season: 'Đông',
      category: 'civic',
      title: 'Trở thành bậc Cố vấn được kính trọng',
      detail: 'Sau nhiều thập kỷ cống hiến cho thung lũng, trở thành người kể chuyện xưa và truyền kinh nghiệm cho thế hệ trẻ.',
      emotionTag: 'peaceful',
    });
  }

  return milestones;
}

export const TRAIT_AXES_META: Array<{
  key: keyof CitizenPersonalityTraits;
  lowLabel: string;
  highLabel: string;
}> = [
  { key: 'extraversion', lowLabel: 'Hướng nội', highLabel: 'Hướng ngoại' },
  { key: 'optimism', lowLabel: 'Bi quan', highLabel: 'Lạc quan' },
  { key: 'ambition', lowLabel: 'Thỏa mãn', highLabel: 'Tham vọng' },
];

export function generatePersonalityTraits(
  id: number,
  job: string,
  personality: string
): CitizenPersonalityTraits {
  const clamp = (v: number) => Math.max(8, Math.min(94, Math.round(v)));
  // Deterministic diverse base spread so citizens naturally span introverts, extroverts, optimists, skeptics, ambitious strivers & peaceful souls
  const h1 = ((id * 37 + 19) % 73) + 14; // 14..86
  const h2 = ((id * 53 + 29) % 71) + 15; // 15..85
  const h3 = ((id * 41 + 11) % 75) + 12; // 12..86

  let ext = h1;
  let opt = h2;
  let amb = h3;

  const p = personality.toLowerCase();
  if (p.includes('cởi mở') || p.includes('vui vẻ') || p.includes('ấm áp')) {
    ext += 14;
    opt += 12;
  }
  if (p.includes('điềm tĩnh') || p.includes('trầm') || p.includes('sâu sắc')) {
    ext -= 16;
  }
  if (p.includes('tò mò') || p.includes('sáng tạo') || p.includes('nhiệt huyết')) {
    amb += 15;
    opt += 8;
  }
  if (p.includes('công bằng') || p.includes('trách nhiệm')) {
    amb += 10;
  }

  if (job === 'Thương nhân' || job === 'Nhà sáng chế' || job === 'Kỹ sư năng lượng') {
    amb += 12;
  } else if (job === 'Nghệ sĩ' || job === 'Người hòa giải') {
    ext += 10;
  } else if (job === 'Cố vấn làng') {
    amb -= 14;
    opt += 6;
  }

  return {
    extraversion: clamp(ext),
    optimism: clamp(opt),
    ambition: clamp(amb),
  };
}

export function applyCitizenAIThought(
  world: WorldState,
  citizenId: number,
  thought: {
    innerThought: string;
    dailyIntention?: string;
    chosenActivity?: string;
    chosenLandmark?: string;
    spokenLine?: string;
  }
) {
  const cit = world.citizens.find((c) => c.id === citizenId);
  if (!cit) return;

  const timeLabel = formatClock(world.minuteOfDay);
  if (thought.innerThought) {
    cit.freeWillThought = thought.innerThought;
    cit.aiLastThought = thought.innerThought;
    cit.aiLastThoughtAt = `N${world.day} · ${timeLabel}`;
  }
  if (thought.dailyIntention && cit.age > 3) {
    cit.dailyIntention = thought.dailyIntention;
  }
  if (thought.chosenActivity && cit.age > 1) {
    cit.activity = thought.chosenActivity;
  }

  // Move citizen to their independently reasoned landmark (babies stay safe at home!)
  if (cit.age > 3 && thought.chosenLandmark) {
    const lm = LANDMARKS.find((l) => l.id === thought.chosenLandmark);
    if (lm) {
      cit.targetGx = lm.gx + (Math.random() - 0.5) * 1.9;
      cit.targetGy = lm.gy + (Math.random() - 0.5) * 1.9;
    }
  }

  if (thought.spokenLine && cit.speechTimer <= 0.5) {
    recordSpeech(world, cit, thought.spokenLine, 5.2);
  }

  recordCitizenActivity(world, cit);
  cit.emotion = computeCitizenEmotion(cit, world);
  cit.decisionTimer = Math.max(cit.decisionTimer, 12.0);
}

export function appendAIDailyDiaryEntry(
  world: WorldState,
  citizenId: number,
  payload: {
    day: number;
    title: string;
    sentence: string;
    category: DiaryEntryCategory;
  }
) {
  const cit = world.citizens.find((c) => c.id === citizenId);
  if (!cit || !payload.sentence.trim()) return;
  if (!Array.isArray(cit.diary)) cit.diary = [];
  if (!Array.isArray(cit.aiDiaryDays)) cit.aiDiaryDays = [];

  // Replace existing AI entry for the same day if regenerated, else unshift cleanly
  const existingIdx = cit.diary.findIndex(
    (d) => d.aiGenerated && d.day === payload.day
  );
  const season = SEASONS[world.seasonIndex % SEASONS.length] || 'Xuân';
  const entry: DiaryEntry = {
    id: `diary-ai-${payload.day}-${cit.id}-${Date.now()}`,
    day: payload.day,
    season,
    category: payload.category || 'daily',
    title: payload.title || `Suy ngẫm Ngày ${payload.day}`,
    body: payload.sentence.trim(),
    aiGenerated: true,
  };

  if (existingIdx >= 0) {
    cit.diary[existingIdx] = entry;
  } else {
    cit.diary.unshift(entry);
    if (cit.diary.length > 30) cit.diary.length = 30;
  }
  if (!cit.aiDiaryDays.includes(payload.day)) {
    cit.aiDiaryDays.push(payload.day);
    if (cit.aiDiaryDays.length > 30) cit.aiDiaryDays = cit.aiDiaryDays.slice(-30);
  }
}

function createCitizenInternal(
  id: number,
  custom: Partial<Citizen> & { name?: string; age?: number; job?: string } = {}
): Citizen {
  const age = custom.age !== undefined ? custom.age : 18 + Math.floor(Math.random() * 38);
  const stage = getLifeStage(age);
  const job =
    age <= 1
      ? 'Em bé sơ sinh'
      : age <= 4
        ? 'Bé tập đi'
        : stage === 'Trẻ em'
          ? 'Học sinh'
          : stage === 'Cao tuổi'
            ? 'Cố vấn làng'
            : custom.job || JOBS[Math.floor(Math.random() * JOBS.length)];

  const name =
    custom.name ||
    FIRST_NAMES[(id - 1) % FIRST_NAMES.length] +
      (id > FIRST_NAMES.length ? ` ${Math.floor(id / FIRST_NAMES.length) + 1}` : '');

  const isWestHome = id % 2 === 0;
  const home = isWestHome
    ? LANDMARKS.find((l) => l.id === 'homes_west')!
    : LANDMARKS.find((l) => l.id === 'homes_east')!;
  const homeName =
    custom.homeName ||
    (isWestHome
      ? `Nhà Vòm Đồi Tây số ${Math.ceil(id / 2)}`
      : `Nhà Gỗ Ven Sông Đông số ${Math.ceil(id / 2)}`);

  const personality =
    custom.personality ||
    PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)];
  const traits = custom.traits
    ? { ...custom.traits }
    : generatePersonalityTraits(id, job, personality);
  const flaws = custom.flaws ? { ...custom.flaws } : generateHumanFlaws(id, age);

  const jobWishes = INITIAL_WISHES_BY_JOB[job] || INITIAL_WISHES_BY_JOB['Nông dân'];
  const personalWish =
    custom.personalWish ||
    (age <= 1
      ? 'Được cha mẹ ôm ấp, ngủ thật ngon trong nôi và lớn nhanh khỏe mạnh.'
      : age <= 4
        ? 'Được cha mẹ nắm tay tập đi và chơi xếp khối gỗ ngoài sân nắng.'
        : jobWishes[id % jobWishes.length]);

  // Organic economic diversity from day 1: babies hold 0 currency; adults span struggling to prosperous
  let initialWealth = 52;
  if (custom.wealth !== undefined) {
    initialWealth = custom.wealth;
  } else if (age <= 4) {
    initialWealth = 0;
  } else if (stage === 'Trẻ em') {
    initialWealth = 15;
  } else {
    const tierRoll = id % 5;
    if (tierRoll === 0) initialWealth = 18 + (id * 3) % 9; // Khó khăn
    else if (tierRoll === 1 || tierRoll === 4) initialWealth = 82 + (id * 5) % 24; // Sung túc
    else initialWealth = 44 + (id * 7) % 24; // Đủ đầy
  }
  const economicTier = age <= 4 ? 'Đủ đầy' : getEconomicTier(initialWealth);

  // ~60% of older children & adults naturally adopt a companion dog or cat (babies under 6 don't walk pets alone)
  const hasPet =
    custom.pet !== undefined
      ? Boolean(custom.pet)
      : age >= 6 && id % 5 !== 2 && id % 5 !== 4;
  const pet: CitizenPet | null =
    custom.pet !== undefined
      ? custom.pet
      : hasPet
        ? { ...PET_CATALOG[(id - 1) % PET_CATALOG.length] }
        : null;

  const initialEmotion =
    age <= 3
      ? 'Ấm áp, hồn nhiên và luôn cảm thấy an toàn trong vòng tay cha mẹ.'
      : economicTier === 'Khó khăn'
        ? 'Cuộc sống còn chật vật đôi chút, nhưng luôn tin vào sự đùm bọc của làng.'
        : economicTier === 'Sung túc'
          ? 'Cảm thấy may mắn và dư dả, sẵn lòng sẻ chia cùng hàng xóm.'
          : 'Bình yên, đủ đầy và trân trọng từng buổi sáng nắng ấm.';

  const favoriteDish =
    custom.favoriteDish ||
    (age <= 3
      ? 'Sữa ấm & cháo yến mạch mật ong mềm'
      : VALLEY_DISHES[(id - 1) % VALLEY_DISHES.length]);
  const musicTalent =
    custom.musicTalent ||
    (age <= 3
      ? 'Cười thích thú mỗi khi nghe cha mẹ hát ru'
      : MUSIC_TALENTS[(id - 1) % MUSIC_TALENTS.length]);
  const initialDiary = custom.diary
    ? [...custom.diary]
    : buildStarterDiary(id, name, job, homeName, favoriteDish, musicTalent, pet, age);
  const initialActivityHistory = custom.activityHistory
    ? [...custom.activityHistory]
    : buildStarterActivityHistory(id, job, homeName, favoriteDish, pet, age);
  const dishShort = favoriteDish.split(' ').slice(0, 4).join(' ');
  const initialIntention =
    custom.dailyIntention ||
    (age <= 1
      ? `Ngủ ngoan trong nôi ấm và lớn nhanh trong vòng tay cha mẹ tại ${homeName}.`
      : age <= 3
        ? `Tập đi quanh sân ${homeName} và vui chơi bên cha mẹ.`
        : pet
          ? `Làm tròn công việc ${job.toLowerCase()}, chiều dắt ${pet.type.toLowerCase()} ${pet.name} đi dạo và tận hưởng buổi tối ấm áp.`
          : `Chăm chút công việc ${job.toLowerCase()}, tối về nấu món ${dishShort.toLowerCase()} và trò chuyện cùng bà con.`);
  const initialMilestones = custom.milestones
    ? [...custom.milestones]
    : buildStarterMilestones(
        id,
        age,
        stage,
        job,
        homeName,
        musicTalent,
        pet,
        custom.parents || []
      );
  const initialMood = 84 + Math.random() * 14;
  const initialEmotionState: CitizenEmotionState =
    custom.emotion ||
    (age <= 3
      ? {
          type: 'joyful',
          label: EMOTION_LABELS.joyful,
          intensity: 90,
          cause: initialEmotion,
          updatedAtMinute: 480,
        }
      : economicTier === 'Khó khăn'
        ? {
            type: 'thoughtful',
            label: EMOTION_LABELS.thoughtful,
            intensity: 66,
            cause: initialEmotion,
            updatedAtMinute: 480,
          }
        : initialMood >= 90
          ? {
              type: 'joyful',
              label: EMOTION_LABELS.joyful,
              intensity: Math.round(initialMood),
              cause: initialEmotion,
              updatedAtMinute: 480,
            }
          : {
              type: 'peaceful',
              label: EMOTION_LABELS.peaceful,
              intensity: Math.round(initialMood * 0.9),
              cause: initialEmotion,
              updatedAtMinute: 480,
            });

  const birthDay =
    typeof custom.birthDay === 'number'
      ? custom.birthDay
      : 1 - age * DAYS_PER_YEAR - (age > 0 ? id % DAYS_PER_YEAR : 0);

  return {
    id,
    name,
    birthDay,
    age,
    stage,
    job,
    civicOffice: custom.civicOffice ?? null,
    personality,
    traits,
    flaws,
    affairPartnerId: custom.affairPartnerId ?? null,
    skills: custom.skills
      ? { ...custom.skills }
      : computeInitialSkills(id, age, job, initialActivityHistory),
    outfit: OUTFIT_COLORS[id % OUTFIT_COLORS.length],
    homeName,
    gx: home.gx + (Math.random() - 0.5) * 2.2,
    gy: home.gy + (Math.random() - 0.5) * 2.2,
    targetGx: home.gx,
    targetGy: home.gy,
    heading: Math.random() * Math.PI * 2,
    activity: initialActivityHistory[0]?.activity || 'Khởi đầu ngày mới tại thung lũng',
    freeWillThought:
      initialActivityHistory[0]?.thought ||
      'Hôm nay mình tự chọn đi dạo một vòng rồi bắt đầu công việc yêu thích.',
    aiDiaryDays: custom.aiDiaryDays ? [...custom.aiDiaryDays] : [],
    dailyIntention: initialIntention,
    personalWish,
    lastDream:
      age <= 3
        ? 'Mơ thấy vòng tay êm ái của cha mẹ và ánh nắng vàng ấm áp.'
        : SLEEP_DREAMS[(id - 1) % SLEEP_DREAMS.length],
    beliefSystem:
      custom.beliefSystem || BELIEF_TRADITIONS[(id - 1) % BELIEF_TRADITIONS.length],
    originLegend:
      custom.originLegend || ORIGIN_LEGENDS[(id - 1) % ORIGIN_LEGENDS.length],
    favoriteDish,
    musicTalent,
    wealth: initialWealth,
    economicTier,
    griefTimer: 0,
    emotionalNote: initialEmotion,
    emotion: initialEmotionState,
    relationshipStatus: custom.relationshipStatus ?? 'Độc thân',
    marriageDay: custom.marriageDay ?? null,
    exPartnerName: custom.exPartnerName ?? null,
    dramaNote: custom.dramaNote ?? '',
    relationships: custom.relationships ? { ...custom.relationships } : {},
    friendshipList: Array.isArray(custom.friendshipList) ? [...custom.friendshipList] : [],
    rivalId: custom.rivalId ?? null,
    pet,
    petBond: pet ? 70 + ((id * 7) % 22) : 0,
    petPlayTimer: 0,
    values: generateValuesForJob(job),
    energy: 82 + Math.random() * 16,
    hunger: 80 + Math.random() * 18,
    mood: initialMood,
    health: 100,
    lawCompliance: 86 + Math.floor(Math.random() * 13),
    isSick: false,
    hasVotedCurrentRound: false,
    partnerId: null,
    parents: custom.parents || [],
    parentIds: custom.parentIds ? [...custom.parentIds] : [],
    siblingIds: custom.siblingIds ? [...custom.siblingIds] : [],
    childrenIds: custom.childrenIds ? [...custom.childrenIds] : [],
    marriageHistory: custom.marriageHistory ? [...custom.marriageHistory] : [],
    diary: initialDiary,
    activityHistory: initialActivityHistory,
    milestones: initialMilestones,
    memories:
      custom.memories || [
        `An cư tại ${homeName}, bắt đầu những ngày tự do và bình yên tại Thung Lũng Nắng Xanh.`,
      ],
    speech: '',
    speechTimer: 0,
    decisionTimer: 2.0 + Math.random() * 4.5,
    chatCooldown: 5 + Math.random() * 8,
  };
}

function getPresidingOfficialName(
  government: Record<CivicOfficeId, CivicAppointment>
): string {
  const comm = government.state_commissioner;
  const mayor = government.mayor;
  return `${comm.citizenName} (Ủy Viên Nhà Nước) & ${mayor.citizenName} (Thị Trưởng)`;
}

function buildOfficeElectionSession(
  round: number,
  openedDay: number,
  officeId: CivicOfficeId,
  citizens: Citizen[],
  government: Record<CivicOfficeId, CivicAppointment>
): ElectionSession {
  const meta = OFFICE_META[officeId];
  const allAdults = citizens.filter((c) => c.age >= 20);
  // Prefer candidates who do not already hold a DIFFERENT office (incumbent of THIS office may run for re-election)
  const nonConflicting = allAdults.filter(
    (c) => c.civicOffice === null || c.civicOffice === officeId
  );
  const eligibleCandidates = nonConflicting.length >= 3 ? nonConflicting : allAdults;
  // Rank natural nominees based on relevant civic values, profession affinity, and community standing
  const scored = [...eligibleCandidates].sort((a, b) => {
    const scoreOf = (c: Citizen) => {
      let s = c.values[meta.primaryAxis] + c.lawCompliance * 0.4 + Math.random() * 18;
      if (officeId === 'chief_doctor' && c.job === 'Thầy thuốc') s += 30;
      if (officeId === 'education_chief' && (c.job === 'Giáo viên' || c.job === 'Nhà sáng chế')) s += 26;
      if (officeId === 'order_chief' && (c.job === 'Người hòa giải' || c.job === 'Cố vấn làng')) s += 26;
      if (officeId === 'state_commissioner' && (c.job === 'Thương nhân' || c.job === 'Nông dân')) s += 20;
      if (officeId === 'mayor' && (c.age >= 26 || c.job === 'Người hòa giải' || c.job === 'Cố vấn làng')) s += 16;
      return s;
    };
    return scoreOf(b) - scoreOf(a);
  });

  const nominees = scored.slice(0, Math.min(3, scored.length));
  const proposals: BallotProposal[] = nominees.map((cand, idx) => ({
    id: `office-r${round}-${cand.id}`,
    title: `Bầu ${cand.name} làm ${meta.title}`,
    ruleText: `${cand.age} tuổi · Nghề ${cand.job} (${cand.personality}). Cam kết: ${meta.dutySummary}`,
    category: meta.primaryAxis,
    effect: 'custom',
    proposedBy:
      idx === 0 ? 'Cử tri đề cử trực tiếp' : idx === 1 ? 'Hội đồng khu dân cư' : 'Tự ứng cử công khai',
    candidateCitizenId: cand.id,
    officeId,
    executorOffice: officeId,
  }));

  return {
    id: `election-r${round}`,
    round,
    kind: 'office',
    officeId,
    title: `Bầu Cử ${meta.title} (Kỳ ${round})`,
    openedDay,
    closesDay: openedDay + 2,
    presidingOfficial: getPresidingOfficialName(government),
    allVotedSinceMinute: null,
    proposals,
    ballots: [],
  };
}

function buildLawElectionSession(
  round: number,
  openedDay: number,
  activeLaws: ValleyLaw[],
  government: Record<CivicOfficeId, CivicAppointment>
): ElectionSession {
  const activeEffects = new Set(activeLaws.filter((l) => l.active).map((l) => l.effect));
  const candidates = PROPOSAL_BANK.filter((p) => !activeEffects.has(p.effect));
  const source = candidates.length >= 3 ? candidates : PROPOSAL_BANK;
  const shuffled = [...source].sort(() => Math.random() - 0.5).slice(0, 3);

  const proposals: BallotProposal[] = shuffled.map((p, idx) => ({
    ...p,
    id: `prop-r${round}-${idx + 1}`,
    proposedBy:
      idx === 0
        ? 'Hội Nông & Sinh Thái'
        : idx === 1
          ? 'Nhóm Cư Dân Trẻ'
          : 'Hội Đồng Cố Vấn',
  }));

  return {
    id: `election-r${round}`,
    round,
    kind: 'law',
    title: `Trưng Cầu Đạo Luật Cộng Đồng (Kỳ ${round})`,
    openedDay,
    closesDay: openedDay + 2,
    presidingOfficial: getPresidingOfficialName(government),
    allVotedSinceMinute: null,
    proposals,
    ballots: [],
  };
}

function buildNextElectionSession(world: WorldState, forceOffice?: CivicOfficeId): ElectionSession {
  if (forceOffice) {
    return buildOfficeElectionSession(
      world.nextElectionRound,
      world.day,
      forceOffice,
      world.citizens,
      world.government
    );
  }
  // Alternate between electing Government Offices (odd rounds) and enacting Community Laws (even rounds)
  if (world.nextElectionRound % 2 === 1) {
    const officeIdx = Math.floor((world.nextElectionRound - 1) / 2) % OFFICE_ORDER.length;
    return buildOfficeElectionSession(
      world.nextElectionRound,
      world.day,
      OFFICE_ORDER[officeIdx],
      world.citizens,
      world.government
    );
  }
  return buildLawElectionSession(
    world.nextElectionRound,
    world.day,
    world.activeLaws,
    world.government
  );
}

function buildCitizenWishForProposal(
  cit: Citizen,
  prop: BallotProposal,
  world: WorldState
): { wishStatement: string; lawPledge: string } {
  const weatherCtx =
    world.weather === 'snow'
      ? 'mùa tuyết lạnh'
      : world.weather === 'rain'
        ? 'những ngày mưa rào'
        : world.weather === 'fog'
          ? 'những sớm sương mù giăng kín thung lũng'
          : 'tiết trời nắng ấm';

  if (prop.officeId && prop.candidateCitizenId) {
    const cand = world.citizens.find((c) => c.id === prop.candidateCitizenId);
    const meta = OFFICE_META[prop.officeId];
    const candName = cand ? cand.name : prop.title;
    if (cand && cand.id === cit.id) {
      return {
        wishStatement: `Tôi mạnh dạn nhận trách nhiệm ứng cử ${meta.title} vì muốn cùng bà con giữ gìn cuộc sống yên bình giữa ${weatherCtx}.`,
        lawPledge: `Nếu được tín nhiệm, tôi sẽ làm việc công tâm theo đúng quy ước chung của thung lũng.`,
      };
    }
    return {
      wishStatement: `Là một ${cit.job.toLowerCase()}, tôi tin tưởng bầu ${candName} làm ${meta.title} vì cách sống chân thành và năng lực thực tế của ${cand && cand.age >= 50 ? 'bác' : 'bạn ấy'}.`,
      lawPledge: `Dù ai đắc cử, tôi vẫn tôn trọng lá phiếu đa số và cùng mọi người chấp hành luật chung.`,
    };
  }

  switch (prop.effect) {
    case 'river_orchard':
      return {
        wishStatement: `Tôi bỏ phiếu cho Vườn Cây Ăn Trái Ven Sông vì muốn thung lũng thêm xanh mát và kho lương thực luôn dồi dào (hiện còn ${Math.floor(world.foodStock)}).`,
        lawPledge: `Sẽ tự giác dành 1 giờ mỗi tuần chăm cây dưới sự điều phối của Ủy Viên Nhà Nước.`,
      };
    case 'firefly_festival':
      return {
        wishStatement: `Sau giờ làm ${cit.job.toLowerCase()}, tôi rất mong cả làng có đêm Lễ Hội Đom Đóm do Thị Trưởng tổ chức để mọi người gắn kết.`,
        lawPledge: `Vui lễ hội nhưng vẫn tuân thủ giờ yên tĩnh sau 22:30 để không ảnh hưởng ai.`,
      };
    case 'youth_apprenticeship':
      return {
        wishStatement: `Tôi ủng hộ Trưởng Ban Giáo Dục mở rộng học nghề tại Viện Sáng Chế để thế hệ trẻ phát huy sáng kiến xanh.`,
        lawPledge: `Tôn trọng nguyên tắc an toàn thí nghiệm và chia sẻ tri thức cho cộng đồng.`,
      };
    case 'quiet_night':
      return {
        wishStatement: `Tôi chọn Quy Ước Giờ Yên Tĩnh để trẻ nhỏ và các cụ cao tuổi nghỉ ngơi trọn vẹn, đặc biệt vào những đêm ${weatherCtx}.`,
        lawPledge: `Từ 22:00 sẽ giảm âm thanh và phối hợp cùng Trưởng Ban Giữ Trật Tự giữ bình yên khu nhà ở.`,
      };
    case 'herbal_care':
      return {
        wishStatement: `Sức khỏe là quý nhất! Tôi bỏ phiếu để Bác Sĩ Trưởng lập Quỹ Trà Thảo Mộc Miễn Phí chăm sóc kịp thời người bị cảm.`,
        lawPledge: `Sẵn sàng đóng góp thảo mộc và nhường phần ưu tiên cho người lớn tuổi, trẻ nhỏ.`,
      };
    default:
      return {
        wishStatement: `Tôi chọn "${prop.title}" dựa trên suy nghĩ độc lập của mình nhằm giữ hài hòa giữa tự do cá nhân và lợi ích chung.`,
        lawPledge: `Tự do lựa chọn nhưng luôn sống trong khuôn khổ Hiến chương Thung Lũng Nắng Xanh.`,
      };
  }
}

export function castFreeWillBallot(cit: Citizen, world: WorldState): CitizenBallot | null {
  const election = world.currentElection;
  if (!election || election.proposals.length === 0) return null;
  if (cit.hasVotedCurrentRound) return null;

  let bestProp = election.proposals[0];
  let bestScore = -Infinity;
  const traits = cit.traits || { extraversion: 55, optimism: 60, ambition: 50 };

  for (const prop of election.proposals) {
    let score = cit.values[prop.category] ?? 50;

    if (election.kind === 'office' && prop.candidateCitizenId) {
      const cand = world.citizens.find((c) => c.id === prop.candidateCitizenId);
      if (cand) {
        score = cand.lawCompliance * 0.5 + cand.values[prop.category] * 0.6;
        if (cit.partnerId === cand.id) score += 22;
        if (cit.job === cand.job) score += 12;
        // Ambitious citizens strongly back themselves or other ambitious innovators
        if (cand.id === cit.id) score += 10 + (traits.ambition - 50) * 0.35;
        const candTraits = cand.traits || { extraversion: 55, optimism: 60, ambition: 50 };
        score += (100 - Math.abs(traits.extraversion - candTraits.extraversion)) * 0.08;
        if (traits.optimism >= 62 && candTraits.optimism >= 60) score += 8;
        if (traits.ambition >= 65 && candTraits.ambition >= 60) score += 10;
      }
    } else {
      // Personality Traits directly shape policy voting!
      if (prop.category === 'innovation' || prop.category === 'trade') {
        score += (traits.ambition - 50) * 0.42 + (traits.optimism - 50) * 0.22;
      }
      if (prop.category === 'culture') {
        score += (traits.extraversion - 50) * 0.42;
      }
      if (prop.category === 'welfare' || prop.category === 'ecology') {
        // Cautious/pessimistic or contented citizens value safety nets and calm ecological balance
        score += (50 - traits.optimism) * 0.26 + (50 - traits.ambition) * 0.22;
      }
      if (prop.effect === 'herbal_care' && (cit.isSick || world.weather !== 'sunny' || cit.age > 55 || traits.optimism < 42)) {
        score += 24;
      }
      if (prop.effect === 'firefly_festival' && (cit.mood < 82 || cit.age < 32 || traits.extraversion >= 62)) {
        score += 20;
      }
      if (prop.effect === 'river_orchard' && (world.foodStock < 260 || cit.job === 'Nông dân')) {
        score += 22;
      }
      if (prop.effect === 'youth_apprenticeship' && (cit.job === 'Nhà sáng chế' || cit.job === 'Giáo viên' || cit.age < 28 || traits.ambition >= 64)) {
        score += 22;
      }
      if (prop.effect === 'quiet_night' && (cit.age > 50 || cit.energy < 60 || traits.extraversion <= 38)) {
        score += 22;
      }
    }

    // Authentic individual free-will variance
    score += (Math.random() - 0.5) * 26;

    if (score > bestScore) {
      bestScore = score;
      bestProp = prop;
    }
  }

  const { wishStatement, lawPledge } = buildCitizenWishForProposal(cit, bestProp, world);

  const ballot: CitizenBallot = {
    citizenId: cit.id,
    citizenName: cit.name,
    citizenAge: cit.age,
    citizenJob: cit.job,
    proposalId: bestProp.id,
    proposalTitle: bestProp.title,
    wishStatement,
    lawPledge,
    castAtLabel: `Ngày ${world.day} · ${formatClock(world.minuteOfDay)}`,
  };

  election.ballots.unshift(ballot);
  cit.hasVotedCurrentRound = true;
  cit.personalWish = wishStatement;
  cit.freeWillThought = `Mình vừa tự tay bỏ lá phiếu chọn "${bestProp.title}" tại Quảng Trường.`;
  recordSpeech(
    world,
    cit,
    election.kind === 'office'
      ? `Mình vừa bỏ phiếu bầu ${OFFICE_META[election.officeId || 'mayor'].shortTitle} xong rồi!`
      : `Mình đã bỏ phiếu: ${bestProp.title.replace(/^Luật |^Đạo Luật |^Quy Ước /, '')}!`,
    4.0
  );
  cit.mood = Math.min(100, cit.mood + 3.5);
  cit.lawCompliance = Math.min(100, cit.lawCompliance + 1.5);
  addMemory(cit, `Tự do bỏ phiếu chọn "${bestProp.title}" trong ${election.title}.`);

  return ballot;
}

function getLawExecutionStatus(effect: ValleyLaw['effect'], executorName: string): string {
  switch (effect) {
    case 'common_granary':
      return `${executorName} đang kiểm kê và phân bổ Kho Chung 20% mỗi ngày tại Chợ.`;
    case 'river_orchard':
      return `${executorName} đang điều phối bà con chăm sóc vườn cây ăn trái ven sông (+20% nông sản).`;
    case 'firefly_festival':
      return `${executorName} đang tổ chức đêm nhạc & đèn đom đóm tại Quảng Trường mỗi buổi tối.`;
    case 'youth_apprenticeship':
      return `${executorName} đang trực tiếp hướng dẫn thanh niên học nghề tại Viện Sáng Chế (+30% tri thức).`;
    case 'quiet_night':
      return `${executorName} đang tuần tra nhắc nhở giữ yên lặng khu dân cư sau 22:00.`;
    case 'herbal_care':
      return `${executorName} đang sắc trà gừng thảo mộc phát miễn phí tại Trạm Y Tế ngày mưa lạnh.`;
    case 'green_transit':
      return `${executorName} đang giám sát hạn mức đánh bắt bền vững & cân bằng trao đổi tại Chợ.`;
    default:
      return `${executorName} đang trực tiếp triển khai đạo luật trong đời sống hằng ngày.`;
  }
}

export function tallyAndEnactElection(world: WorldState): CompletedElection | null {
  const election = world.currentElection;
  if (!election) return null;

  // Remaining eligible citizens who couldn't walk over in time submit absentee ballots to the Ballot Committee
  for (const cit of world.citizens) {
    if (cit.age >= 15 && !cit.hasVotedCurrentRound) {
      castFreeWillBallot(cit, world);
    }
  }

  if (election.ballots.length === 0) return null;

  const counts = new Map<string, number>();
  election.proposals.forEach((p) => counts.set(p.id, 0));
  election.ballots.forEach((b) => {
    counts.set(b.proposalId, (counts.get(b.proposalId) || 0) + 1);
  });

  const tallies = election.proposals
    .map((p) => ({
      proposalId: p.id,
      title: p.title,
      votes: counts.get(p.id) || 0,
    }))
    .sort((a, b) => b.votes - a.votes);

  const winnerMeta = tallies[0];
  const winningProp =
    election.proposals.find((p) => p.id === winnerMeta.proposalId) || election.proposals[0];
  const voteShare = Math.round((winnerMeta.votes / Math.max(1, election.ballots.length)) * 100);

  let executedBy = election.presidingOfficial;

  if (election.kind === 'office' && winningProp.officeId && winningProp.candidateCitizenId) {
    const officeId = winningProp.officeId;
    const meta = OFFICE_META[officeId];
    const winnerCit =
      world.citizens.find((c) => c.id === winningProp.candidateCitizenId) ||
      world.citizens.find((c) => c.age >= 20 && c.civicOffice === null) ||
      world.citizens.find((c) => c.age >= 15);
    if (winnerCit) {
      const previousOffice =
        winnerCit.civicOffice && winnerCit.civicOffice !== officeId
          ? winnerCit.civicOffice
          : null;

      // Relieve previous holder of this office
      world.citizens.forEach((c) => {
        if (c.civicOffice === officeId) c.civicOffice = null;
      });
      winnerCit.civicOffice = officeId;
      recordSpeech(
        world,
        winnerCit,
        `Cảm ơn bà con tín nhiệm! Tôi sẽ làm trọn trách nhiệm ${meta.shortTitle}.`,
        5.5
      );
      winnerCit.mood = Math.min(100, winnerCit.mood + 10);
      addMemory(
        winnerCit,
        `Được bà con thung lũng bầu giữ chức ${meta.title} với ${voteShare}% số phiếu.`
      );

      world.government[officeId] = {
        officeId,
        officeTitle: meta.title,
        citizenId: winnerCit.id,
        citizenName: winnerCit.name,
        electedDay: world.day,
        voteShare,
        currentDuty: meta.dutySummary,
      };

      // If winner vacated another office, appoint a free adult citizen to keep all 5 offices staffed
      if (previousOffice) {
        const replacement = world.citizens.find(
          (c) => c.age >= 20 && c.civicOffice === null && c.id !== winnerCit.id
        );
        if (replacement) {
          const prevMeta = OFFICE_META[previousOffice];
          replacement.civicOffice = previousOffice;
          world.government[previousOffice] = {
            officeId: previousOffice,
            officeTitle: prevMeta.title,
            citizenId: replacement.id,
            citizenName: replacement.name,
            electedDay: world.day,
            voteShare: 68,
            currentDuty: prevMeta.dutySummary,
          };
        }
      }

      // Update executor names on active laws handled by this office
      world.activeLaws.forEach((law) => {
        if (law.executorOffice === officeId) {
          law.executorName = winnerCit.name;
          law.executionStatus = getLawExecutionStatus(law.effect, winnerCit.name);
        }
      });

      executedBy = `${winnerCit.name} (${meta.title})`;
      setCitizenEmotion(
        winnerCit,
        'excited',
        `Vừa đắc cử ${meta.title} với ${voteShare}% phiếu tín nhiệm từ bà con!`,
        95,
        world.day * 1440 + world.minuteOfDay
      );
      recordLifeMilestone(
        world,
        winnerCit,
        'civic',
        `Đắc cử ${meta.title}`,
        `Nhận được ${voteShare}% phiếu bầu (${winnerMeta.votes}/${election.ballots.length} lá phiếu) và chính thức gánh vác trọng trách ${meta.dutySummary.toLowerCase()}`,
        'excited'
      );
      world.logs.unshift(
        makeLog(
          world.day,
          world.minuteOfDay,
          'government',
          `Ban Kiểm Phiếu công bố: ${winnerCit.name} đắc cử ${meta.title} (${winnerMeta.votes}/${election.ballots.length} phiếu · ${voteShare}%) và chính thức tiếp nhận nhiệm vụ!`
        )
      );
      pushCivicNotification(world, {
        kind: 'government',
        title: `Tân ${meta.shortTitle}: ${winnerCit.name}`,
        message: `Đắc cử ${meta.title} với ${voteShare}% phiếu (${winnerMeta.votes}/${election.ballots.length}) và bắt đầu tiếp nhận nhiệm vụ.`,
        targetTab: 'citizen',
        citizenId: winnerCit.id,
      });
    }
  } else {
    const execOffice: CivicOfficeId = winningProp.executorOffice || 'mayor';
    const appointed = world.government[execOffice];
    const executorName = appointed ? appointed.citizenName : 'Hội Đồng Thung Lũng';
    const officeTitle = OFFICE_META[execOffice].shortTitle;

    const enactedLaw: ValleyLaw = {
      id: `law-${world.day}-${Date.now()}`,
      title: winningProp.title,
      ruleText: winningProp.ruleText,
      category: winningProp.category,
      effect: winningProp.effect,
      enactedDay: world.day,
      voteShare,
      active: true,
      executorOffice: execOffice,
      executorName,
      executionStatus: getLawExecutionStatus(winningProp.effect, `${officeTitle} ${executorName}`),
    };

    const existingSame = world.activeLaws.findIndex(
      (l) => l.effect === enactedLaw.effect && enactedLaw.effect !== 'custom'
    );
    if (existingSame >= 0) {
      world.activeLaws[existingSame] = enactedLaw;
    } else {
      world.activeLaws.unshift(enactedLaw);
      if (world.activeLaws.length > 5) {
        world.activeLaws.pop();
      }
    }

    const execCitizen = world.citizens.find((c) => c.id === appointed?.citizenId);
    if (execCitizen) {
      recordSpeech(
        world,
        execCitizen,
        `Tôi sẽ trực tiếp triển khai ${winningProp.title} ngay hôm nay!`,
        5.5
      );
      addMemory(execCitizen, `Nhận trách nhiệm thực thi "${winningProp.title}" theo kết quả bầu cử.`);
    }

    executedBy = `${officeTitle} ${executorName}`;
    world.logs.unshift(
      makeLog(
        world.day,
        world.minuteOfDay,
        'law',
        `Ban Kiểm Phiếu tự quản thông qua "${winningProp.title}" (${winnerMeta.votes}/${election.ballots.length} phiếu · ${voteShare}%). ${officeTitle} ${executorName} trực tiếp phụ trách thực hiện.`
      )
    );
    pushCivicNotification(world, {
      kind: 'law',
      title: 'Ban hành đạo luật mới',
      message: `"${winningProp.title}" (${voteShare}% phiếu) — ${officeTitle} ${executorName} phụ trách thực thi.`,
      targetTab: 'society',
    });
  }

  const completed: CompletedElection = {
    id: election.id,
    round: election.round,
    kind: election.kind,
    officeId: election.officeId,
    title: election.title,
    closedDay: world.day,
    winningProposalId: winningProp.id,
    winningTitle: winningProp.title,
    winningRuleText: winningProp.ruleText,
    executedBy,
    totalVotes: election.ballots.length,
    tallies,
    ballots: [...election.ballots],
  };

  world.electionHistory.unshift(completed);
  if (world.electionHistory.length > 15) world.electionHistory.pop();

  world.harmony = Math.min(100, world.harmony + 3);
  world.lawOrderIndex = Math.min(100, world.lawOrderIndex + 2);

  // Launch celebratory 3D fireworks above the Plaza when a new law passes or ballot counting concludes!
  world.fireworksTimer = 12.0;
  world.fireworksBurstSeq = (world.fireworksBurstSeq || 0) + 1;
  world.fireworksReason =
    election.kind === 'law'
      ? `Ban hành luật mới: ${winningProp.title}`
      : `Kiểm phiếu thành công: ${winningProp.title}`;

  world.citizens.forEach((c) => {
    c.hasVotedCurrentRound = false;
    c.mood = Math.min(100, c.mood + 3);
  });

  // Automatically open the next democratic cycle (Citizens govern themselves continuously!)
  world.nextElectionRound += 1;
  world.currentElection = buildNextElectionSession(world);

  recordStatsSample(world);

  return completed;
}

export function addMemory(cit: Citizen, text: string) {
  if (cit.memories[0] === text) return;
  cit.memories.unshift(text);
  if (cit.memories.length > 10) cit.memories.pop();
}

export function getAverageHappiness(world: WorldState): number {
  if (world.citizens.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < world.citizens.length; i++) {
    sum += world.citizens[i].mood;
  }
  return Math.round((sum / world.citizens.length) * 10) / 10;
}

export function recordStatsSample(world: WorldState) {
  if (!Array.isArray(world.statsHistory)) {
    world.statsHistory = [];
  }
  const prevSeq =
    world.statsHistory.length > 0
      ? world.statsHistory[world.statsHistory.length - 1].seq
      : 0;
  const hnMetrics = computeHumanNatureMetrics(world);
  const sample: StatsSample = {
    seq: prevSeq + 1,
    day: world.day,
    minuteOfDay: Math.floor(world.minuteOfDay),
    label: `N${world.day} ${formatClock(world.minuteOfDay)}`,
    population: world.citizens.length,
    happiness: getAverageHappiness(world),
    lawOrder: world.lawOrderIndex,
    harmony: world.harmony,
    violenceRate: hnMetrics.violenceRate,
    infidelityRate: hnMetrics.infidelityRate,
    greedRate: hnMetrics.greedRate,
    envyRate: hnMetrics.envyRate,
  };
  world.statsHistory.push(sample);
  if (world.statsHistory.length > 60) {
    world.statsHistory.shift();
  }
}

export function createInitialWorld(): WorldState {
  const initialSpecs = [
    { name: 'An Nhiên', age: 27, job: 'Nông dân' },
    { name: 'Minh Quang', age: 29, job: 'Nhà sáng chế' },
    { name: 'Thảo Vy', age: 31, job: 'Thương nhân' },
    { name: 'Bảo Lâm', age: 34, job: 'Ngư dân' },
    { name: 'Hà My', age: 28, job: 'Giáo viên' },
    { name: 'Tuấn Kiệt', age: 25, job: 'Ngư dân' },
    { name: 'Lan Chi', age: 24, job: 'Nông dân' },
    { name: 'Hoàng Nam', age: 38, job: 'Người hòa giải' },
    { name: 'Mai Phương', age: 33, job: 'Thầy thuốc' },
    { name: 'Đức Anh', age: 42, job: 'Nhà sáng chế' },
    { name: 'Khánh Linh', age: 22, job: 'Thương nhân' },
    { name: 'Nhật Minh', age: 66, job: 'Cố vấn làng' },
    { name: 'Thanh Trúc', age: 64, job: 'Cố vấn làng' },
    { name: 'Gia Huy', age: 10, job: 'Học sinh' },
    { name: 'Ngọc Diệp', age: 8, job: 'Học sinh' },
    { name: 'Hải Đăng', age: 19, job: 'Nông dân' },
  ];

  const citizens = initialSpecs.map((spec, idx) =>
    createCitizenInternal(idx + 1, spec)
  );
  // --- Multi-Generational Seed Families & Marriage/Divorce History ---
  // Generation 1 (Grandparents): Nhật Minh (12) & Thanh Trúc (13)
  const gp1 = citizens[11];
  const gp2 = citizens[12];
  gp1.partnerId = gp2.id;
  gp2.partnerId = gp1.id;
  gp1.relationshipStatus = 'Đã kết hôn';
  gp2.relationshipStatus = 'Đã kết hôn';
  gp1.marriageDay = 1;
  gp2.marriageDay = 1;
  gp2.homeName = gp1.homeName;
  gp1.marriageHistory.push({
    id: 'mh-init-gp1',
    partnerId: gp2.id,
    partnerName: gp2.name,
    status: 'married',
    marriedDay: 1,
    endedDay: null,
    note: 'Đôi bạn đời gắn bó từ thuở đầu lập làng.',
  });
  gp2.marriageHistory.push({
    id: 'mh-init-gp2',
    partnerId: gp1.id,
    partnerName: gp1.name,
    status: 'married',
    marriedDay: 1,
    endedDay: null,
    note: 'Đôi bạn đời gắn bó từ thuở đầu lập làng.',
  });
  adjustAffinity(gp1, gp2, 85);

  // Generation 2 (Children of Nhật Minh & Thanh Trúc): An Nhiên (1) & Tuấn Kiệt (6)
  gp1.childrenIds.push(citizens[0].id, citizens[5].id);
  gp2.childrenIds.push(citizens[0].id, citizens[5].id);
  citizens[0].parents = [gp1.name, gp2.name];
  citizens[0].parentIds = [gp1.id, gp2.id];
  citizens[5].parents = [gp1.name, gp2.name];
  citizens[5].parentIds = [gp1.id, gp2.id];

  // Couple 1 (Gen 2): An Nhiên (1) & Minh Quang (2) happily married, parents of Gia Huy (14) & Ngọc Diệp (15)!
  citizens[0].partnerId = citizens[1].id;
  citizens[1].partnerId = citizens[0].id;
  citizens[0].relationshipStatus = 'Đã kết hôn';
  citizens[1].relationshipStatus = 'Đã kết hôn';
  citizens[0].marriageDay = 1;
  citizens[1].marriageDay = 1;
  citizens[1].homeName = citizens[0].homeName;
  citizens[0].marriageHistory.push({
    id: 'mh-init-c1a',
    partnerId: citizens[1].id,
    partnerName: citizens[1].name,
    status: 'married',
    marriedDay: 1,
    endedDay: null,
    note: 'Chung sống hạnh phúc tại tổ ấm ven vườn sinh thái.',
  });
  citizens[1].marriageHistory.push({
    id: 'mh-init-c1b',
    partnerId: citizens[0].id,
    partnerName: citizens[0].name,
    status: 'married',
    marriedDay: 1,
    endedDay: null,
    note: 'Chung sống hạnh phúc tại tổ ấm ven vườn sinh thái.',
  });
  adjustAffinity(citizens[0], citizens[1], 78);

  // Generation 3 (Grandchildren of Nhật Minh & Thanh Trúc): Gia Huy (14) & Ngọc Diệp (15)
  citizens[0].childrenIds.push(citizens[13].id, citizens[14].id);
  citizens[1].childrenIds.push(citizens[13].id, citizens[14].id);
  citizens[13].parents = [citizens[0].name, citizens[1].name];
  citizens[13].parentIds = [citizens[0].id, citizens[1].id];
  citizens[13].homeName = citizens[0].homeName;
  citizens[14].parents = [citizens[0].name, citizens[1].name];
  citizens[14].parentIds = [citizens[0].id, citizens[1].id];
  citizens[14].homeName = citizens[0].homeName;

  // Family 2: Hoàng Nam (8) & Mai Phương (9) married, parents of Hải Đăng (16)
  citizens[7].partnerId = citizens[8].id;
  citizens[8].partnerId = citizens[7].id;
  citizens[7].relationshipStatus = 'Đã kết hôn';
  citizens[8].relationshipStatus = 'Đã kết hôn';
  citizens[7].marriageDay = 1;
  citizens[8].marriageDay = 1;
  citizens[8].homeName = citizens[7].homeName;
  citizens[7].marriageHistory.push({
    id: 'mh-init-c2a',
    partnerId: citizens[8].id,
    partnerName: citizens[8].name,
    status: 'married',
    marriedDay: 1,
    endedDay: null,
    note: 'Gia đình mẫu mực, luôn quan tâm công việc chung của làng.',
  });
  citizens[8].marriageHistory.push({
    id: 'mh-init-c2b',
    partnerId: citizens[7].id,
    partnerName: citizens[7].name,
    status: 'married',
    marriedDay: 1,
    endedDay: null,
    note: 'Gia đình mẫu mực, luôn quan tâm công việc chung của làng.',
  });
  citizens[7].childrenIds.push(citizens[15].id);
  citizens[8].childrenIds.push(citizens[15].id);
  citizens[15].parents = [citizens[7].name, citizens[8].name];
  citizens[15].parentIds = [citizens[7].id, citizens[8].id];
  adjustAffinity(citizens[7], citizens[8], 72);

  // Synchronize explicit siblingIds across all initial family trees
  syncFamilySiblingLinks(citizens);

  // Realistic past divorce record: Thảo Vy (3) & Bảo Lâm (4) peacefully divorced earlier,
  // and now Thảo Vy is dating Hà My (5)!
  citizens[2].exPartnerName = citizens[3].name;
  citizens[3].exPartnerName = citizens[2].name;
  citizens[2].marriageHistory.push({
    id: 'mh-init-div-a',
    partnerId: citizens[3].id,
    partnerName: citizens[3].name,
    status: 'divorced',
    marriedDay: 1,
    endedDay: 1,
    note: 'Ly hôn trong văn minh do khác biệt định hướng sống trước khi bắt đầu chặng mới.',
  });
  citizens[3].marriageHistory.push({
    id: 'mh-init-div-b',
    partnerId: citizens[2].id,
    partnerName: citizens[2].name,
    status: 'divorced',
    marriedDay: 1,
    endedDay: 1,
    note: 'Ly hôn trong văn minh và vẫn giữ thái độ tôn trọng nhau ngoài xã hội.',
  });

  // Couple 2: Young adults currently dating (may marry or break up organically!)
  if (citizens[2] && citizens[4]) {
    citizens[2].partnerId = citizens[4].id;
    citizens[4].partnerId = citizens[2].id;
    citizens[2].relationshipStatus = 'Đang hẹn hò';
    citizens[4].relationshipStatus = 'Đang hẹn hò';
    adjustAffinity(citizens[2], citizens[4], 42);
  }
  // A bit of lively initial village banter/ideological friction
  if (citizens[5] && citizens[6]) {
    citizens[5].dramaNote = `Đang tranh luận sôi nổi với ${citizens[6].name} xem nên ưu tiên mở lễ hội hay nâng cấp chợ.`;
    citizens[6].dramaNote = `Hơi bất đồng quan điểm với ${citizens[5].name} về cách chia gian hàng ngoài Chợ.`;
    adjustAffinity(citizens[5], citizens[6], -26);
  }
  // Warm neighborhood & community friendships
  if (citizens[7] && citizens[11]) adjustAffinity(citizens[7], citizens[11], 36, 1, 8);
  if (citizens[8] && citizens[12]) adjustAffinity(citizens[8], citizens[12], 32, 1, 7);
  if (citizens[0] && citizens[3]) adjustAffinity(citizens[0], citizens[3], 34, 1, 6);
  if (citizens[1] && citizens[4]) adjustAffinity(citizens[1], citizens[4], 38, 1, 7);
  if (citizens[3] && citizens[9]) adjustAffinity(citizens[3], citizens[9], 44, 1, 9);
  if (citizens[6] && citizens[10]) adjustAffinity(citizens[6], citizens[10], 30, 1, 6);
  if (citizens[4] && citizens[13]) adjustAffinity(citizens[4], citizens[13], 36, 1, 8);
  if (citizens[4] && citizens[14]) adjustAffinity(citizens[4], citizens[14], 34, 1, 7);
  backfillFriendshipLists(citizens, 1);

  // Enrich initial life milestones so seed families, romances, divorces, and civic offices appear authentically in 'Tiểu sử'
  const addSeedMs = (
    c: Citizen,
    ageAtEvent: number,
    season: string,
    category: MilestoneCategory,
    title: string,
    detail: string,
    emotionTag: CitizenEmotionType
  ) => {
    c.milestones.push({
      id: `ms-seed-${c.id}-${c.milestones.length + 1}`,
      day: 1,
      ageAtEvent: Math.max(0, Math.min(c.age, ageAtEvent)),
      season,
      category,
      title,
      detail,
      emotionTag,
    });
  };
  addSeedMs(gp1, 24, 'Xuân', 'love', `Kết hôn cùng ${gp2.name}`, `Nên duyên vợ chồng từ những ngày đầu đặt nền móng cho Thung Lũng Nắng Xanh.`, 'in_love');
  addSeedMs(gp2, 22, 'Xuân', 'love', `Kết hôn cùng ${gp1.name}`, `Đồng hành cùng ${gp1.name} xây dựng tổ ấm ${gp1.homeName} và nuôi dạy thế hệ tiếp nối.`, 'in_love');
  addSeedMs(gp1, 31, 'Hạ', 'family', `Đón hai con ${citizens[0].name} & ${citizens[5].name}`, `Chứng kiến các con lớn lên khỏe mạnh, tự do chọn nghề và đóng góp cho thung lũng.`, 'joyful');
  addSeedMs(gp2, 29, 'Hạ', 'family', `Đón hai con ${citizens[0].name} & ${citizens[5].name}`, `Tận tụy dạy con tình yêu thiên nhiên và những khúc dân ca cổ của làng.`, 'joyful');

  addSeedMs(citizens[0], 23, 'Xuân', 'love', `Kết hôn cùng ${citizens[1].name}`, `Tổ chức lễ cưới ấm cúng dưới tán hoa Quảng Trường và chung sống tại ${citizens[0].homeName}.`, 'in_love');
  addSeedMs(citizens[1], 24, 'Xuân', 'love', `Kết hôn cùng ${citizens[0].name}`, `Cùng ${citizens[0].name} dựng xây mái ấm hạnh phúc bên vườn sinh thái.`, 'in_love');
  addSeedMs(citizens[0], 26, 'Thu', 'family', `Đón hai con ${citizens[13].name} & ${citizens[14].name}`, `Gia đình rộn rã tiếng cười khi hai thiên thần nhỏ lớn lên từng ngày tại Trường Học Rừng.`, 'joyful');
  addSeedMs(citizens[1], 27, 'Thu', 'family', `Đón hai con ${citizens[13].name} & ${citizens[14].name}`, `Niềm tự hào lớn nhất là nuôi dạy hai con trưởng thành trong sự tử tế và tự do.`, 'joyful');

  addSeedMs(citizens[7], 25, 'Hạ', 'love', `Kết hôn cùng ${citizens[8].name}`, `Nên duyên vợ chồng và dựng xây gia đình mẫu mực tại ${citizens[7].homeName}.`, 'in_love');
  addSeedMs(citizens[8], 24, 'Hạ', 'love', `Kết hôn cùng ${citizens[7].name}`, `Cùng ${citizens[7].name} sẻ chia chuyện nhà và đóng góp tích cực cho sinh hoạt chung.`, 'in_love');
  addSeedMs(citizens[7], 29, 'Xuân', 'family', `Đón con nhỏ ${citizens[15].name} chào đời`, `Thêm động lực làm việc và chăm lo cho tương lai thế hệ trẻ thung lũng.`, 'joyful');
  addSeedMs(citizens[8], 28, 'Xuân', 'family', `Đón con nhỏ ${citizens[15].name} chào đời`, `Ngôi nhà nhỏ thêm ấm áp với bước chân chập chững của bé ${citizens[15].name}.`, 'joyful');

  addSeedMs(citizens[2], 22, 'Thu', 'hardship', `Ly hôn văn minh với ${citizens[3].name}`, `Khép lại cuộc hôn nhân cũ trong sự tôn trọng lẫn nhau sau nhiều khác biệt định hướng sống.`, 'sad');
  addSeedMs(citizens[3], 24, 'Thu', 'hardship', `Ly hôn văn minh với ${citizens[2].name}`, `Giữ thái độ điềm đạm và hòa nhã sau khi chia tay, tập trung vào công việc chuyên môn.`, 'thoughtful');
  addSeedMs(citizens[2], citizens[2].age, 'Xuân', 'love', `Bắt đầu hẹn hò cùng ${citizens[4].name}`, `Mở lòng đón nhận tình cảm mới ngọt ngào bên những buổi dạo bước ven sông.`, 'in_love');
  addSeedMs(citizens[4], citizens[4].age, 'Xuân', 'love', `Bắt đầu hẹn hò cùng ${citizens[2].name}`, `Tìm thấy sự đồng điệu sâu sắc qua những buổi trò chuyện dưới ánh đèn lồng.`, 'in_love');
  setCitizenEmotion(citizens[2], 'in_love', `Đang tận hưởng giai đoạn hẹn hò ngọt ngào bên ${citizens[4].name}.`, 88, 480);
  setCitizenEmotion(citizens[4], 'in_love', `Ấm áp khi nghĩ về buổi dạo chơi ven sông cùng ${citizens[2].name}.`, 88, 480);

  // Initial self-elected civic officials (citizens will re-elect all 5 offices continuously!)
  const makeAppointment = (
    officeId: CivicOfficeId,
    citizenIdx: number,
    voteShare: number
  ): CivicAppointment => {
    const c = citizens[citizenIdx];
    c.civicOffice = officeId;
    const meta = OFFICE_META[officeId];
    addSeedMs(
      c,
      c.age,
      'Xuân',
      'civic',
      `Được tín nhiệm giữ chức ${meta.title}`,
      `Nhận ${voteShare}% phiếu ủng hộ từ cư dân thung lũng để gánh vác nhiệm vụ: ${meta.dutySummary}`,
      'excited'
    );
    return {
      officeId,
      officeTitle: meta.title,
      citizenId: c.id,
      citizenName: c.name,
      electedDay: 1,
      voteShare,
      currentDuty: meta.dutySummary,
    };
  };

  const government: Record<CivicOfficeId, CivicAppointment> = {
    mayor: makeAppointment('mayor', 11, 78), // Nhật Minh (Cố vấn làng)
    order_chief: makeAppointment('order_chief', 7, 86), // Hoàng Nam (Người hòa giải)
    education_chief: makeAppointment('education_chief', 4, 82), // Hà My (Giáo viên)
    chief_doctor: makeAppointment('chief_doctor', 8, 91), // Mai Phương (Thầy thuốc)
    state_commissioner: makeAppointment('state_commissioner', 2, 79), // Thảo Vy (Thương nhân)
  };

  const coreLaw: ValleyLaw = {
    id: 'law-constitution-1',
    title: 'Hiến Chương Kho Chung & Tự Do Trong Pháp Luật',
    ruleText:
      'Mọi cư dân tự do chọn lối sống, nghề nghiệp và lá phiếu của mình; đồng thời tự giác chia sẻ 20% nông sản vào Kho Chung cho người cao tuổi & trẻ nhỏ.',
    category: 'welfare',
    effect: 'common_granary',
    enactedDay: 1,
    voteShare: 94,
    active: true,
    executorOffice: 'state_commissioner',
    executorName: government.state_commissioner.citizenName,
    executionStatus: getLawExecutionStatus(
      'common_granary',
      `Ủy Viên Nhà Nước ${government.state_commissioner.citizenName}`
    ),
  };

  const firstElection = buildOfficeElectionSession(1, 1, 'mayor', citizens, government);

  const world: WorldState = {
    day: 1,
    minuteOfDay: 7 * 60 + 30,
    seasonIndex: 0,
    weather: 'sunny',
    snowCover: 0,
    speed: 1,
    foodStock: 240,
    knowledgePoints: 35,
    harmony: 92,
    lawOrderIndex: 94,
    freeWillIndex: 91,
    inventions: [
      {
        id: 'solar_irrigation',
        name: 'Tưới nhỏ giọt cảm biến nắng',
        cost: 40,
        unlocked: true,
        desc: '+25% sản lượng Vườn Sinh Thái',
      },
      {
        id: 'algae_lanterns',
        name: 'Đèn lồng tảo phát quang sinh học',
        cost: 75,
        unlocked: false,
        desc: 'Thắp sáng ấm áp ban đêm & tăng niềm vui',
      },
      {
        id: 'herbal_distiller',
        name: 'Máy chưng cất tinh dầu thảo mộc',
        cost: 115,
        unlocked: false,
        desc: 'Chữa bệnh nhanh gấp đôi tại Trạm Y Tế',
      },
      {
        id: 'wind_harvester',
        name: 'Tuabin gió tầng cao êm ái',
        cost: 160,
        unlocked: false,
        desc: 'Tự động tạo lương thực & tri thức mỗi ngày',
      },
    ],
    civilization: createInitialCivilization(),
    government,
    activeLaws: [coreLaw],
    currentElection: firstElection,
    electionHistory: [],
    citizens,
    deceasedAncestors: [],
    activeFestival: SEASON_FESTIVALS[0],
    fireworksTimer: 0,
    fireworksBurstSeq: 0,
    fireworksReason: '',
    logs: [
      makeLog(
        1,
        450,
        'life',
        'Bình minh lên trên Thung Lũng Nắng Xanh. 16 cư dân bắt đầu một ngày lao động và sinh hoạt bình thường.'
      ),
      makeLog(
        1,
        450,
        'government',
        `Ủy Viên Nhà Nước ${government.state_commissioner.citizenName} mở Hòm Phiếu ${firstElection.title} tại Quảng Trường Hội Đồng để cư dân tự do bầu chọn người lãnh đạo.`
      ),
    ],
    socialFeed: [
      {
        id: 'soc-init-1',
        time: 'Ngày 1 · 07:30',
        kind: 'drama',
        title: `Tranh luận quan điểm giữa ${citizens[5].name} & ${citizens[6].name}`,
        detail: `${citizens[5].name} muốn đầu tư Chợ & bến cá, còn ${citizens[6].name} ưu tiên mở rộng vườn xanh và lễ hội cộng đồng.`,
        citizenIds: [citizens[5].id, citizens[6].id],
      },
      {
        id: 'soc-init-2',
        time: 'Ngày 1 · 07:15',
        kind: 'dating',
        title: `${citizens[2].name} & ${citizens[4].name} đang hẹn hò ngọt ngào`,
        detail: `Cả hai thường gặp nhau trò chuyện dưới giàn hoa Quảng Trường và bên cầu gỗ ven sông.`,
        citizenIds: [citizens[2].id, citizens[4].id],
      },
      {
        id: 'soc-init-3',
        time: 'Ngày 1 · 07:00',
        kind: 'marriage',
        title: `Gia đình êm ấm của ${citizens[0].name} & ${citizens[1].name}`,
        detail: `Đôi vợ chồng trẻ chung sống hạnh phúc tại ${citizens[0].homeName} và luôn tích cực góp sức cho thung lũng.`,
        citizenIds: [citizens[0].id, citizens[1].id],
      },
    ],
    statsHistory: [
      { seq: 1, day: 1, minuteOfDay: 300, label: 'N1 05:00', population: 15, happiness: 84.5, lawOrder: 91, harmony: 88 },
      { seq: 2, day: 1, minuteOfDay: 345, label: 'N1 05:45', population: 15, happiness: 86.2, lawOrder: 92, harmony: 89 },
      { seq: 3, day: 1, minuteOfDay: 390, label: 'N1 06:30', population: 16, happiness: 88.4, lawOrder: 93, harmony: 91 },
      { seq: 4, day: 1, minuteOfDay: 420, label: 'N1 07:00', population: 16, happiness: 89.8, lawOrder: 94, harmony: 92 },
    ],
    latestSpeech: null,
    nextSpeechId: 0,
    civicNotifications: [
      {
        id: 1,
        kind: 'ballot',
        title: `Mở Hòm Phiếu: ${firstElection.title}`,
        message: `Ủy Viên Nhà Nước ${government.state_commissioner.citizenName} đã mở hòm phiếu tại Quảng Trường Hội Đồng.`,
        time: `N1 · 07:30`,
        targetTab: 'ballot',
      },
    ],
    nextNotificationId: 1,
    nextCitizenId: 17,
    nextElectionRound: 1,
    humanNature: createInitialHumanNatureStats(),
  };

  // Seed authentic human-nature edge cases so 3D emotion icons (angry, envious, greedy) & StatsTab immediately reflect real human complexity
  const seedAngry = world.citizens.find((c) => c.age >= 18 && (c.flaws?.wrath ?? 0) >= 60) || world.citizens[3];
  const seedGreedy =
    world.citizens.find((c) => c.id !== seedAngry?.id && c.age >= 18 && (c.flaws?.greed ?? 0) >= 60) ||
    world.citizens[2];
  const seedEnvious =
    world.citizens.find(
      (c) => c.id !== seedAngry?.id && c.id !== seedGreedy?.id && c.age >= 18 && (c.flaws?.envy ?? 0) >= 60
    ) || world.citizens[5];

  if (seedAngry) {
    if (seedAngry.flaws) seedAngry.flaws.wrath = Math.max(seedAngry.flaws.wrath, 76);
    seedAngry.mood = Math.min(seedAngry.mood, 62);
    seedAngry.dramaNote = 'Vừa lớn tiếng xô đẩy khi bất đồng chỗ neo thuyền ngoài bến cảng.';
    setCitizenEmotion(
      seedAngry,
      'angry',
      'Đang nóng mặt bực bội sau màn xô xát tranh chỗ làm việc buổi sáng.',
      92,
      world.day * 1440 + world.minuteOfDay
    );
    recordHumanNatureIncident(
      world,
      'violence',
      seedAngry,
      `${seedAngry.name} mất bình tĩnh xô đẩy đồng nghiệp ngoài bến cảng vì tranh chỗ neo thuyền.`
    );
  }
  if (seedGreedy) {
    if (seedGreedy.flaws) seedGreedy.flaws.greed = Math.max(seedGreedy.flaws.greed, 78);
    seedGreedy.dramaNote = 'Đang lén nâng giá nông sản ngoài Chợ để gom thêm Đồng Nắng.';
    setCitizenEmotion(
      seedGreedy,
      'greedy',
      'Mắt sáng rực toan tính ép giá hàng hóa để tích trữ thật nhiều Đồng Nắng.',
      90,
      world.day * 1440 + world.minuteOfDay
    );
    recordHumanNatureIncident(
      world,
      'greed',
      seedGreedy,
      `${seedGreedy.name} âm thầm nâng giá bán ngoài Chợ cao hơn quy ước để gom thêm Đồng Nắng.`
    );
  }
  if (seedEnvious) {
    if (seedEnvious.flaws) seedEnvious.flaws.envy = Math.max(seedEnvious.flaws.envy, 78);
    seedEnvious.mood = Math.min(seedEnvious.mood, 68);
    seedEnvious.dramaNote = 'Khó chịu ra mặt khi thấy người khác giàu có và được cả làng ca ngợi.';
    setCitizenEmotion(
      seedEnvious,
      'envious',
      'Đang ghen tỵ âm ỉ khi thấy hàng xóm sung túc và liên tục được vinh danh.',
      89,
      world.day * 1440 + world.minuteOfDay
    );
    recordHumanNatureIncident(
      world,
      'envy',
      seedEnvious,
      `${seedEnvious.name} buông lời mỉa mai đầy đố kỵ trước thành công của người dẫn đầu làng.`
    );
  }

  // Early-morning citizens cast their first ballots naturally on their way to work
  [0, 1, 3, 5, 7].forEach((idx) => {
    if (world.citizens[idx]) {
      castFreeWillBallot(world.citizens[idx], world);
    }
  });

  recordStatsSample(world);

  return world;
}

export function hydrateWorldState(raw: Partial<WorldState> | null | undefined): WorldState {
  const base = createInitialWorld();
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.citizens) || raw.citizens.length === 0) {
    return base;
  }

  const safeGovernment = raw.government || base.government;
  const safeElection = raw.currentElection
    ? {
        ...base.currentElection,
        ...raw.currentElection,
        kind: raw.currentElection.kind || 'law',
        presidingOfficial:
          raw.currentElection.presidingOfficial || base.currentElection.presidingOfficial,
        allVotedSinceMinute: raw.currentElection.allVotedSinceMinute ?? null,
      }
    : base.currentElection;

  const safeLaws = Array.isArray(raw.activeLaws)
    ? raw.activeLaws.map((law) => ({
        ...law,
        executorOffice: law.executorOffice || 'state_commissioner',
        executorName: law.executorName || safeGovernment.state_commissioner.citizenName,
        executionStatus:
          law.executionStatus || 'Đang được chính quyền dân bầu trực tiếp triển khai.',
      }))
    : base.activeLaws;

  const hydratedDay = typeof raw.day === 'number' ? raw.day : base.day;
  const safeCitizens: Citizen[] = raw.citizens.map((cit, idx) => {
    const id = typeof cit.id === 'number' ? cit.id : idx + 1;
    const age = typeof cit.age === 'number' ? cit.age : 24;
    const birthDay =
      typeof cit.birthDay === 'number'
        ? cit.birthDay
        : hydratedDay - age * DAYS_PER_YEAR - (age > 0 ? id % DAYS_PER_YEAR : 0);
    const repairedJob =
      age <= 1
        ? 'Em bé sơ sinh'
        : age <= 4
          ? 'Bé tập đi'
          : cit.job || 'Nông dân';
    const wealth = age <= 4 ? 0 : typeof cit.wealth === 'number' ? cit.wealth : 50;
    const traits: CitizenPersonalityTraits =
      cit.traits &&
      typeof cit.traits === 'object' &&
      typeof cit.traits.extraversion === 'number'
        ? cit.traits
        : generatePersonalityTraits(id, repairedJob, cit.personality || 'Ấm áp');
    const flaws: HumanFlaws =
      cit.flaws && typeof cit.flaws === 'object' && typeof cit.flaws.wrath === 'number'
        ? cit.flaws
        : generateHumanFlaws(id, age);
    return {
      ...cit,
      id,
      birthDay,
      flaws,
      affairPartnerId: cit.affairPartnerId ?? null,
      age,
      stage: getLifeStage(age),
      job: repairedJob,
      traits,
      skills:
        cit.skills &&
        typeof cit.skills === 'object' &&
        typeof cit.skills.agriculture === 'number'
          ? {
              agriculture: Math.max(0, Math.min(100, cit.skills.agriculture)),
              construction: Math.max(0, Math.min(100, cit.skills.construction)),
              technology: Math.max(0, Math.min(100, cit.skills.technology)),
              art: Math.max(0, Math.min(100, cit.skills.art)),
            }
          : computeInitialSkills(
              id,
              age,
              repairedJob,
              Array.isArray(cit.activityHistory) ? cit.activityHistory : []
            ),
      assignedSpecialization:
        cit.assignedSpecialization === 'agriculture' ||
        cit.assignedSpecialization === 'construction' ||
        cit.assignedSpecialization === 'technology' ||
        cit.assignedSpecialization === 'art'
          ? cit.assignedSpecialization
          : null,
      trainingSessionsCount:
        typeof cit.trainingSessionsCount === 'number' ? cit.trainingSessionsCount : 0,
      aiDiaryDays: Array.isArray(cit.aiDiaryDays) ? cit.aiDiaryDays : [],
      homeName:
        cit.homeName ||
        (id % 2 === 0
          ? `Nhà Vòm Đồi Tây số ${Math.ceil(id / 2)}`
          : `Nhà Gỗ Ven Sông Đông số ${Math.ceil(id / 2)}`),
      lastDream: cit.lastDream || SLEEP_DREAMS[(id - 1) % SLEEP_DREAMS.length],
      beliefSystem:
        cit.beliefSystem || BELIEF_TRADITIONS[(id - 1) % BELIEF_TRADITIONS.length],
      originLegend:
        cit.originLegend || ORIGIN_LEGENDS[(id - 1) % ORIGIN_LEGENDS.length],
      favoriteDish:
        age <= 3
          ? 'Sữa ấm & cháo yến mạch mật ong mềm'
          : cit.favoriteDish || VALLEY_DISHES[(id - 1) % VALLEY_DISHES.length],
      musicTalent:
        age <= 3
          ? 'Cười thích thú mỗi khi nghe cha mẹ hát ru'
          : cit.musicTalent || MUSIC_TALENTS[(id - 1) % MUSIC_TALENTS.length],
      wealth,
      economicTier: age <= 4 ? 'Đủ đầy' : cit.economicTier || getEconomicTier(wealth),
      griefTimer: typeof cit.griefTimer === 'number' ? cit.griefTimer : 0,
      emotionalNote:
        cit.emotionalNote || 'Bình yên và biết ơn nhịp sống thung lũng.',
      relationshipStatus:
        cit.relationshipStatus || (cit.partnerId ? 'Đã kết hôn' : 'Độc thân'),
      marriageDay: cit.marriageDay ?? null,
      exPartnerName: cit.exPartnerName ?? null,
      dramaNote: cit.dramaNote ?? '',
      relationships:
        cit.relationships && typeof cit.relationships === 'object'
          ? { ...cit.relationships }
          : {},
      friendshipList: Array.isArray(cit.friendshipList)
        ? cit.friendshipList.map((f) => ({
            ...f,
            history: Array.isArray(f.history) ? f.history.map((h) => ({ ...h })) : undefined,
          }))
        : [],
      rivalId: cit.rivalId ?? null,
      pet: age < 6 ? null : cit.pet !== undefined ? cit.pet : null,
      petBond:
        age < 6
          ? 0
          : typeof cit.petBond === 'number'
            ? cit.petBond
            : cit.pet
              ? 74
              : 0,
      petPlayTimer: typeof cit.petPlayTimer === 'number' ? cit.petPlayTimer : 0,
      activity:
        age <= 1
          ? `Ngủ ngoan trong nôi ấm tại ${cit.homeName || 'tổ ấm'}`
          : age <= 3 && !/(nôi|cha mẹ|bú sữa|tập đi|bi bô|hiên nhà|ngủ trưa)/i.test(String(cit.activity || ''))
            ? `Tập đi những bước nhỏ bên hiên nhà ${cit.homeName || 'tổ ấm'}`
            : cit.activity || 'Đang sinh hoạt tại thung lũng',
      freeWillThought:
        age <= 1
          ? 'Thích hơi ấm quen thuộc của cha mẹ và ánh nắng dịu qua khung cửa.'
          : age <= 3 && !/(cha mẹ|bướm|cỏ|sữa|bi bô|hiên|ngủ)/i.test(String(cit.freeWillThought || ''))
            ? 'Tò mò ngắm hoa cỏ quanh sân và chạy lại nắm tay cha mẹ.'
            : cit.freeWillThought || 'Hôm nay thật bình yên tại thung lũng.',
      dailyIntention:
        age <= 3
          ? `Ngủ ngoan, chơi vui và lớn nhanh trong vòng tay cha mẹ tại ${cit.homeName || 'tổ ấm'}.`
          : cit.dailyIntention ||
            `Sống trọn vẹn một ngày với công việc ${String(repairedJob).toLowerCase()} và những người bạn trong thung lũng.`,
      diary:
        Array.isArray(cit.diary) && cit.diary.length > 0
          ? cit.diary
          : buildStarterDiary(
              id,
              cit.name || 'Cư dân',
              repairedJob,
              cit.homeName || 'Tổ ấm thung lũng',
              cit.favoriteDish || VALLEY_DISHES[(id - 1) % VALLEY_DISHES.length],
              cit.musicTalent || MUSIC_TALENTS[(id - 1) % MUSIC_TALENTS.length],
              age < 6 ? null : cit.pet ?? null,
              age
            ),
      activityHistory:
        Array.isArray(cit.activityHistory) && cit.activityHistory.length > 0
          ? cit.activityHistory
          : buildStarterActivityHistory(
              id,
              repairedJob,
              cit.homeName || 'Tổ ấm thung lũng',
              cit.favoriteDish || VALLEY_DISHES[(id - 1) % VALLEY_DISHES.length],
              age < 6 ? null : cit.pet ?? null,
              age
            ),
      emotion:
        cit.emotion && typeof cit.emotion === 'object' && cit.emotion.type
          ? cit.emotion
          : computeCitizenEmotion(cit as Citizen, {
              day: raw.day ?? 1,
              minuteOfDay: raw.minuteOfDay ?? 480,
              weather: raw.weather ?? 'sunny',
              seasonIndex: raw.seasonIndex ?? 0,
            }),
      milestones:
        Array.isArray(cit.milestones) && cit.milestones.length > 0
          ? cit.milestones
          : buildStarterMilestones(
              id,
              typeof cit.age === 'number' ? cit.age : 24,
              cit.stage || getLifeStage(typeof cit.age === 'number' ? cit.age : 24),
              cit.job || 'Nông dân',
              cit.homeName || 'Tổ ấm thung lũng',
              cit.musicTalent || MUSIC_TALENTS[(id - 1) % MUSIC_TALENTS.length],
              cit.pet ?? null,
              Array.isArray(cit.parents) ? cit.parents : []
            ),
      memories: Array.isArray(cit.memories) ? cit.memories : [],
      parents: Array.isArray(cit.parents) ? cit.parents : [],
      parentIds: Array.isArray(cit.parentIds) ? cit.parentIds : [],
      siblingIds: Array.isArray(cit.siblingIds) ? cit.siblingIds : [],
      childrenIds: Array.isArray(cit.childrenIds) ? cit.childrenIds : [],
      marriageHistory: Array.isArray(cit.marriageHistory)
        ? cit.marriageHistory
        : cit.partnerId && cit.relationshipStatus === 'Đã kết hôn'
          ? [
              {
                id: `mh-migrated-${id}-${cit.partnerId}`,
                partnerId: cit.partnerId,
                partnerName:
                  raw.citizens?.find((p) => p.id === cit.partnerId)?.name || 'Bạn đời',
                status: 'married',
                marriedDay: cit.marriageDay ?? 1,
                endedDay: null,
                note: 'Hôn nhân bền chặt tại thung lũng.',
              },
            ]
          : [],
    };
  });

  // Backfill parentIds from parent names if loading a pre-genealogy snapshot
  for (const sc of safeCitizens) {
    if (sc.parentIds.length === 0 && sc.parents.length > 0) {
      for (const pName of sc.parents) {
        const match = safeCitizens.find((cand) => cand.name === pName);
        if (match && !sc.parentIds.includes(match.id)) {
          sc.parentIds.push(match.id);
        }
      }
    }
  }

  const safeDeceased: DeceasedAncestor[] = Array.isArray(raw.deceasedAncestors)
    ? raw.deceasedAncestors.map((a) => ({
        ...a,
        siblingIds: Array.isArray(a.siblingIds) ? [...a.siblingIds] : [],
      }))
    : [];
  syncFamilySiblingLinks(safeCitizens, safeDeceased);
  backfillFriendshipLists(safeCitizens, hydratedDay);

  const seasonIdx = typeof raw.seasonIndex === 'number' ? raw.seasonIndex % 4 : base.seasonIndex;

  return {
    ...base,
    ...raw,
    civilization: hydrateCivilization(raw.civilization),
    government: safeGovernment,
    currentElection: safeElection,
    activeLaws: safeLaws,
    citizens: safeCitizens,
    deceasedAncestors: safeDeceased,
    activeFestival: raw.activeFestival ?? SEASON_FESTIVALS[seasonIdx],
    fireworksTimer: typeof raw.fireworksTimer === 'number' ? Math.max(0, raw.fireworksTimer) : 0,
    fireworksBurstSeq: typeof raw.fireworksBurstSeq === 'number' ? raw.fireworksBurstSeq : 0,
    fireworksReason: typeof raw.fireworksReason === 'string' ? raw.fireworksReason : '',
    humanNature:
      raw.humanNature && typeof raw.humanNature === 'object'
        ? {
            ...createInitialHumanNatureStats(),
            ...raw.humanNature,
            recentIncidents: Array.isArray(raw.humanNature.recentIncidents)
              ? raw.humanNature.recentIncidents
              : [],
          }
        : base.humanNature,
    logs: Array.isArray(raw.logs) ? raw.logs : base.logs,
    socialFeed:
      Array.isArray(raw.socialFeed) && raw.socialFeed.length > 0
        ? raw.socialFeed
        : base.socialFeed,
    statsHistory:
      Array.isArray(raw.statsHistory) && raw.statsHistory.length > 0
        ? raw.statsHistory
        : base.statsHistory,
    latestSpeech: raw.latestSpeech ?? null,
    nextSpeechId: raw.nextSpeechId ?? 0,
    civicNotifications: Array.isArray(raw.civicNotifications)
      ? raw.civicNotifications
      : [],
    nextNotificationId: raw.nextNotificationId ?? 0,
  };
}

function hasLaw(world: WorldState, effect: ValleyLaw['effect']): boolean {
  return world.activeLaws.some((l) => l.active && l.effect === effect);
}

function decideFreeWillAction(cit: Citizen, world: WorldState) {
  // Graceful fallback for older saved worlds missing newer human-life fields
  if (typeof cit.wealth !== 'number') {
    cit.wealth = 50;
    cit.economicTier = getEconomicTier(cit.wealth);
  }
  if (!cit.homeName) {
    cit.homeName =
      cit.id % 2 === 0
        ? `Nhà Vòm Đồi Tây số ${Math.ceil(cit.id / 2)}`
        : `Nhà Gỗ Ven Sông Đông số ${Math.ceil(cit.id / 2)}`;
  }
  if (!cit.lastDream) {
    cit.lastDream = SLEEP_DREAMS[cit.id % SLEEP_DREAMS.length];
  }
  if (typeof cit.griefTimer !== 'number') cit.griefTimer = 0;
  if (!cit.emotionalNote) cit.emotionalNote = 'Bình yên và biết ơn nhịp sống thung lũng.';
  if (cit.pet === undefined) cit.pet = null;
  if (!cit.traits) {
    cit.traits = generatePersonalityTraits(cit.id, cit.job, cit.personality);
  }

  const hour = (world.minuteOfDay / 60) % 24;
  const quietLaw = hasLaw(world, 'quiet_night');
  // Age-realistic circadian sleep schedule: children & elders rest earlier, youth stay up a bit later
  const sleepStart =
    cit.stage === 'Trẻ em' || cit.stage === 'Cao tuổi'
      ? 20.75
      : quietLaw
        ? 22
        : cit.stage === 'Thanh niên'
          ? 23.0
          : 22.25;
  const isCurfew = hour >= sleepStart || hour < 5.5;

  // 0. Authentic Infant & Toddler Behavior (ages 0–3 never act like adults, never cook/work/vote alone!)
  if (cit.age <= 3) {
    const babyHome =
      cit.id % 2 === 0
        ? LANDMARKS.find((l) => l.id === 'homes_west')!
        : LANDMARKS.find((l) => l.id === 'homes_east')!;
    const livingParent =
      (cit.parentIds || [])
        .map((pid) => world.citizens.find((p) => p.id === pid))
        .find((p): p is Citizen => Boolean(p)) || null;

    if (cit.isSick) {
      const clinic = LANDMARKS.find((l) => l.id === 'clinic')!;
      cit.targetGx = clinic.gx + (Math.random() - 0.5) * 0.8;
      cit.targetGy = clinic.gy + (Math.random() - 0.5) * 0.8;
      cit.activity = 'Được cha mẹ bế khám tại Trạm Y Tế Thảo Mộc';
      cit.freeWillThought = 'Bé hơi ấm trán, nằm ngoan trong lòng cha mẹ để bác sĩ chăm sóc.';
      return;
    }

    if (cit.age <= 1) {
      // Newborn / infant (0-1): stays cozy at home cradle or right beside a parent
      const anchorGx = livingParent && Math.random() < 0.45 ? livingParent.gx : babyHome.gx;
      const anchorGy = livingParent && Math.random() < 0.45 ? livingParent.gy : babyHome.gy;
      cit.targetGx = anchorGx + (Math.random() - 0.5) * 0.55;
      cit.targetGy = anchorGy + (Math.random() - 0.5) * 0.55;
      cit.hunger = Math.min(100, cit.hunger + 18);
      cit.energy = Math.min(100, cit.energy + 16);
      cit.mood = Math.min(100, Math.max(82, cit.mood + 3));
      if (isCurfew || hour >= 12 && hour < 14.5 || Math.random() < 0.48) {
        cit.activity = `Ngủ ngoan trong nôi ấm tại ${cit.homeName}`;
        cit.freeWillThought = 'Giấc ngủ êm ái trong mùi nắng mới và lời hát ru dịu dàng của cha mẹ.';
      } else if (livingParent && Math.random() < 0.55) {
        cit.activity = `Cười toe toét trong vòng tay ${livingParent.name}`;
        cit.freeWillThought = 'Mắt tròn xoe ngắm khuôn mặt hiền hậu của cha mẹ và đôi bàn tay ấm áp.';
      } else {
        cit.activity = `Tập lẫy & ngắm nắng qua cửa sổ tại ${cit.homeName}`;
        cit.freeWillThought = 'Bàn tay bé xíu vươn lên chạm tia nắng vàng nhảy múa trên nôi.';
      }
      return;
    }

    // Toddler (2-3): indoors when sleeping/napping, or toddling gently right beside home/parent
    const isToddlerSleep = isCurfew || (hour >= 12.5 && hour < 14);
    const anchorGx = isToddlerSleep
      ? babyHome.gx
      : livingParent && Math.random() < 0.55
        ? livingParent.gx
        : babyHome.gx;
    const anchorGy = isToddlerSleep
      ? babyHome.gy
      : livingParent && Math.random() < 0.55
        ? livingParent.gy
        : babyHome.gy;
    const spread = isToddlerSleep ? 0.25 : 1.05;
    cit.targetGx = anchorGx + (Math.random() - 0.5) * spread;
    cit.targetGy = anchorGy + (Math.random() - 0.5) * spread;
    cit.hunger = Math.min(100, cit.hunger + 15);
    cit.energy = isCurfew ? Math.min(100, cit.energy + 25) : Math.max(45, cit.energy);
    if (isToddlerSleep) {
      cit.activity = `Ngủ trưa ngon lành bên cha mẹ tại ${cit.homeName}`;
      cit.freeWillThought = 'Ôm chú gấu bông vải chìm vào giấc ngủ ngọt ngào.';
    } else if (livingParent && Math.random() < 0.55) {
      cit.activity = `Chập chững bước theo ${livingParent.name} & bi bô gọi`;
      cit.freeWillThought = 'Bước chân nhỏ xíu lon ton bám theo cha mẹ, thấy bông hoa nào cũng reo vui.';
    } else {
      cit.activity = `Chơi xếp khối gỗ ngoài sân ${cit.homeName}`;
      cit.freeWillThought = 'Xếp những khối gỗ màu thật cao rồi cười khanh khách mỗi lần đổ xuống.';
    }
    return;
  }

  // 1. Health care first
  if (cit.isSick) {
    const clinic = LANDMARKS.find((l) => l.id === 'clinic')!;
    cit.targetGx = clinic.gx + (Math.random() - 0.5) * 1.3;
    cit.targetGy = clinic.gy + (Math.random() - 0.5) * 1.3;
    cit.activity = 'Điều trị tại Trạm Y Tế Thảo Mộc';
    cit.freeWillThought = 'Mình hơi cảm, nên ghé Trạm Y Tế uống trà thảo mộc cho mau khỏe.';
    return;
  }

  // 2. Sleep, Dreams & Quiet Night Law (+ Elected Order Chief night patrol!)
  if (isCurfew) {
    if (cit.civicOffice === 'order_chief' && hour >= 22 && hour < 23.5) {
      const patrolSpot =
        Math.random() < 0.5
          ? LANDMARKS.find((l) => l.id === 'homes_west')!
          : LANDMARKS.find((l) => l.id === 'homes_east')!;
      cit.targetGx = patrolSpot.gx + (Math.random() - 0.5) * 2.0;
      cit.targetGy = patrolSpot.gy + (Math.random() - 0.5) * 2.0;
      cit.activity = quietLaw
        ? 'Tuần tra thực thi Quy Ước Giờ Yên Tĩnh'
        : 'Tuần tra đảm bảo bình yên khu dân cư';
      cit.freeWillThought =
        'Với trách nhiệm Trưởng Ban Giữ Trật Tự, mình đi một vòng kiểm tra đèn đóm và nhắc mọi người nghỉ ngơi an giấc.';
      return;
    }

    const home =
      cit.id % 2 === 0
        ? LANDMARKS.find((l) => l.id === 'homes_west')!
        : LANDMARKS.find((l) => l.id === 'homes_east')!;

    if (cit.values.culture > 72 && Math.random() < 0.22 && !quietLaw) {
      const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
      cit.targetGx = plaza.gx + (Math.random() - 0.5) * 2.4;
      cit.targetGy = plaza.gy + (Math.random() - 0.5) * 2.4;
      cit.activity = 'Ngắm sao & đom đóm lặng lẽ bên Quảng Trường';
      cit.freeWillThought = 'Đêm nay sao đẹp quá, mình ra ngắm đom đóm một lát và giữ trật tự tuyệt đối.';
      return;
    }

    // Keep sleeping citizens tucked right inside their house footprint instead of standing out in the yard
    cit.targetGx = home.gx + (Math.random() - 0.5) * 0.28;
    cit.targetGy = home.gy + (Math.random() - 0.5) * 0.28;
    // Record a fresh vivid sleep dream during deep night rest!
    if (Math.random() < 0.45) {
      cit.lastDream =
        cit.griefTimer > 0
          ? 'Mơ thấy người thân đã khuất mỉm cười hiền hậu bên vườn hoa ngập nắng.'
          : SLEEP_DREAMS[Math.floor(Math.random() * SLEEP_DREAMS.length)];
    }
    cit.activity = cit.pet
      ? `Ngủ say tại ${cit.homeName} (cùng ${cit.pet.type.toLowerCase()} ${cit.pet.name})`
      : `Ngủ say ấm áp tại ${cit.homeName}`;
    cit.freeWillThought = quietLaw
      ? `Tôn trọng Quy Ước Giờ Yên Tĩnh, mình về ${cit.homeName} đánh một giấc ngon và mơ đẹp.`
      : `Đã khuya rồi, về ${cit.homeName} đắp chăn ngủ say để lấy lại năng lượng cho ngày mới.`;
    cit.energy = Math.min(100, cit.energy + (quietLaw ? 22 : 16));
    return;
  }

  // 3. Hunger -> Eat at Market (paid in Đồng Nắng) OR Free Warm Meal from Common Granary if struggling!
  if (cit.hunger < 45 && world.foodStock > 5) {
    const market = LANDMARKS.find((l) => l.id === 'market')!;
    cit.targetGx = market.gx + (Math.random() - 0.5) * 1.6;
    cit.targetGy = market.gy + (Math.random() - 0.5) * 1.6;
    if (cit.wealth <= 26) {
      cit.activity = 'Nhận bữa cơm ấm miễn phí từ Kho Chung 20%';
      cit.freeWillThought =
        'Dạo này túi tiền hơi eo hẹp, thật biết ơn Kho Chung của làng luôn có cơm nóng cho mọi nhà.';
      cit.mood = Math.min(100, cit.mood + 5);
    } else {
      cit.wealth = Math.max(0, cit.wealth - 3);
      cit.economicTier = getEconomicTier(cit.wealth);
      cit.activity = 'Mua bánh & dùng bữa tươi ngon tại Chợ';
      cit.freeWillThought =
        'Bụng đói rồi, ghé Chợ trả vài Đồng Nắng mua bánh mì, rau củ tươi và ăn một bữa ngon lành.';
    }
    cit.hunger = Math.min(100, cit.hunger + 38);
    world.foodStock = Math.max(0, world.foodStock - 2);
    return;
  }

  // 3B. Genuine Mourning when grieving a departed loved one or neighbor
  if (cit.griefTimer > 0 && Math.random() < 0.24) {
    cit.targetGx = 9.4 + (Math.random() - 0.5) * 1.8;
    cit.targetGy = 7.3 + (Math.random() - 0.5) * 1.5;
    cit.activity = 'Thả hoa tưởng nhớ người đã khuất bên bờ sông';
    cit.freeWillThought =
      'Vẫn còn thương nhớ người vừa ra đi quá... mình ra bờ sông đặt nhành hoa để lòng dịu lại.';
    cit.mood = Math.min(100, cit.mood + 3);
    return;
  }

  // 3C. Authentic Morning Wake-Up Ritual (5:30 - 7:15) — coffee/tea & checking today's personal intention
  const homeSpot =
    cit.id % 2 === 0
      ? LANDMARKS.find((l) => l.id === 'homes_west')!
      : LANDMARKS.find((l) => l.id === 'homes_east')!;
  const lastAct = cit.activityHistory?.[0]?.activity || '';

  if (hour >= 5.5 && hour < 7.2 && !lastAct.includes('Pha trà sáng')) {
    cit.targetGx = homeSpot.gx + (Math.random() - 0.5) * 1.6;
    cit.targetGy = homeSpot.gy + (Math.random() - 0.5) * 1.6;
    cit.activity = cit.pet
      ? `Pha trà sáng & cho ${cit.pet.type.toLowerCase()} ${cit.pet.name} ăn tại ${cit.homeName}`
      : `Pha trà sáng & mở cửa đón bình minh tại ${cit.homeName}`;
    cit.freeWillThought = cit.dailyIntention
      ? `Bắt đầu Ngày ${world.day} thật tỉnh táo. Dự định hôm nay: ${cit.dailyIntention}`
      : `Hít thở gió sớm bên hiên ${cit.homeName}, chuẩn bị tinh thần cho ngày mới.`;
    cit.energy = Math.min(100, cit.energy + 8);
    return;
  }

  // 3D. Genuine Mid-Day Fatigue Recovery — tired citizens actually pause to rest instead of working robotically!
  if (cit.energy < 36 && hour >= 10 && hour < 19) {
    cit.targetGx = homeSpot.gx + (Math.random() - 0.5) * 0.28;
    cit.targetGy = homeSpot.gy + (Math.random() - 0.5) * 0.28;
    cit.activity = `Nghỉ trưa & pha trà thảo mộc lấy lại sức tại ${cit.homeName}`;
    cit.freeWillThought =
      'Làm việc nãy giờ cũng thấm mệt rồi, mình về nhà chợp mắt và uống chén trà ấm cho khỏe khoắn lại.';
    cit.energy = Math.min(100, cit.energy + 28);
    cit.mood = Math.min(100, cit.mood + 4);
    return;
  }

  // 3E. Genuine Emotional Need — when feeling down or heartbroken, seek out closest trusted friend or pet!
  if ((cit.mood < 62 || cit.relationshipStatus === 'Vừa chia tay') && hour >= 8 && hour < 21 && Math.random() < 0.36) {
    let bestFriend: Citizen | null = null;
    let bestAff = 8;
    for (const cand of world.citizens) {
      if (cand.id === cit.id) continue;
      const aff = cit.relationships?.[cand.id] ?? 0;
      if (aff > bestAff) {
        bestAff = aff;
        bestFriend = cand;
      }
    }
    if (bestFriend) {
      cit.targetGx = bestFriend.gx + (Math.random() - 0.5) * 1.2;
      cit.targetGy = bestFriend.gy + (Math.random() - 0.5) * 1.2;
      cit.activity = `Tìm gặp bạn thân ${bestFriend.name} để tâm sự sẻ chia`;
      cit.freeWillThought = `Trong lòng đang có chút nặng nề, mình muốn ghé nói chuyện với ${bestFriend.name} để thấy ấm áp hơn.`;
      cit.mood = Math.min(100, cit.mood + 9);
      adjustAffinity(cit, bestFriend, 4, world.day);
      return;
    }
  }

  // 3F. Authentic Real-Time Weather Reactions (Rain shelter, Snow hearth, Dense Fog lanterns!)
  if (world.weather === 'rain' && hour >= 7 && hour < 21 && Math.random() < 0.42) {
    const shelterRoll = Math.random();
    if (shelterRoll < 0.42) {
      cit.targetGx = homeSpot.gx + (Math.random() - 0.5) * 1.5;
      cit.targetGy = homeSpot.gy + (Math.random() - 0.5) * 1.5;
      cit.activity = cit.pet
        ? `Trú mưa đọc sách & sưởi ấm cùng ${cit.pet.type.toLowerCase()} ${cit.pet.name} tại ${cit.homeName}`
        : `Trú mưa nghe tiếng giọt rơi & pha trà gừng ấm tại ${cit.homeName}`;
      cit.freeWillThought =
        'Ngoài trời mưa xối xả quá, ngồi bên hiên nhà nhâm nhi trà gừng nóng ngắm hạt mưa đập trên lá thật dễ chịu.';
      cit.energy = Math.min(100, cit.energy + 10);
      cit.mood = Math.min(100, cit.mood + 5);
      return;
    }
    const drySpot =
      shelterRoll < 0.72
        ? LANDMARKS.find((l) => l.id === 'farm')!
        : LANDMARKS.find((l) => l.id === 'market')!;
    cit.targetGx = drySpot.gx + (Math.random() - 0.5) * 1.4;
    cit.targetGy = drySpot.gy + (Math.random() - 0.5) * 1.4;
    cit.activity =
      drySpot.id === 'farm'
        ? 'Trú mưa trong Nhà Kính & kiểm tra hệ thống hứng nước mưa'
        : 'Trú mưa dưới mái hiên Chợ & trò chuyện ấm áp cùng hàng xóm';
    cit.freeWillThought =
      drySpot.id === 'farm'
        ? 'Mưa lớn thế này vào Nhà Kính vừa khô ráo vừa tiện kiểm tra máng nước tưới cây.'
        : 'Mưa bất chợt làm mọi người tụ tập dưới mái hiên Chợ kể chuyện rôm rả vui hẳn lên!';
    return;
  }

  if (world.weather === 'snow' && hour >= 7 && hour < 21 && Math.random() < 0.38) {
    if (cit.stage === 'Trẻ em' || Math.random() < 0.35) {
      const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
      cit.targetGx = plaza.gx + (Math.random() - 0.5) * 2.3;
      cit.targetGy = plaza.gy + (Math.random() - 0.5) * 2.3;
      cit.activity = 'Đắp người tuyết & sưởi tay bên bếp lửa Quảng Trường';
      cit.freeWillThought =
        'Tuyết rơi dày đẹp quá! Nặn một chú người tuyết nhỏ rồi hơ tay bên bếp lửa ấm cùng mọi người.';
      cit.mood = Math.min(100, cit.mood + 8);
      return;
    }
    cit.targetGx = homeSpot.gx + (Math.random() - 0.5) * 1.4;
    cit.targetGy = homeSpot.gy + (Math.random() - 0.5) * 1.4;
    const dishShort = (cit.favoriteDish || 'bánh mật').split(' ').slice(0, 4).join(' ');
    cit.activity = `Sưởi ấm bên lò củi & nướng ${dishShort.toLowerCase()} ngày tuyết rơi`;
    cit.freeWillThought = `Trời tuyết lạnh buốt, ở trong ${cit.homeName} nhóm bếp củi và làm món ${dishShort.toLowerCase()} nóng hổi là tuyệt nhất.`;
    cit.hunger = Math.min(100, cit.hunger + 14);
    cit.mood = Math.min(100, cit.mood + 6);
    return;
  }

  if (world.weather === 'fog' && hour >= 7 && hour < 21 && Math.random() < 0.32) {
    const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
    cit.targetGx = plaza.gx + (Math.random() - 0.5) * 2.2;
    cit.targetGy = plaza.gy + (Math.random() - 0.5) * 2.2;
    cit.activity = 'Thắp đèn lồng dẫn lối & tản bộ chậm rãi trong sương mù';
    cit.freeWillThought =
      'Sương mù hôm nay giăng kín lối, mình ra phụ thắp thêm đèn lồng dọc đường để bà con đi lại an toàn.';
    cit.mood = Math.min(100, cit.mood + 4);
    return;
  }

  // 4. Autonomous urge to vote at the Ballot Box when open!
  if (!cit.hasVotedCurrentRound && cit.age >= 15 && hour >= 7.5 && hour <= 20 && Math.random() < 0.34) {
    const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
    cit.targetGx = plaza.gx + (Math.random() - 0.5) * 1.5;
    cit.targetGy = plaza.gy + (Math.random() - 0.5) * 1.5;
    cit.activity = 'Đến Quảng Trường bỏ phiếu bày tỏ nguyện vọng';
    cit.freeWillThought = 'Mình muốn ra Hòm Phiếu bỏ lá phiếu nói lên điều mình mong mỏi cho thung lũng.';
    return;
  }

  // 4B. Economic Life: What Prosperous ("Sung túc") vs Struggling ("Khó khăn") citizens actually do!
  if (hour >= 8 && hour < 20 && cit.stage !== 'Trẻ em') {
    if (cit.wealth >= 78 && Math.random() < 0.16) {
      const strugglingNeighbor = world.citizens.find(
        (other) => other.id !== cit.id && other.stage !== 'Trẻ em' && (other.wealth ?? 50) <= 28
      );
      if (strugglingNeighbor) {
        cit.targetGx = strugglingNeighbor.gx + (Math.random() - 0.5) * 1.1;
        cit.targetGy = strugglingNeighbor.gy + (Math.random() - 0.5) * 1.1;
        const gift = 14;
        cit.wealth = Math.max(0, cit.wealth - gift);
        cit.economicTier = getEconomicTier(cit.wealth);
        strugglingNeighbor.wealth = Math.min(160, (strugglingNeighbor.wealth ?? 20) + gift);
        strugglingNeighbor.economicTier = getEconomicTier(strugglingNeighbor.wealth);
        cit.mood = Math.min(100, cit.mood + 8);
        strugglingNeighbor.mood = Math.min(100, strugglingNeighbor.mood + 12);
        cit.emotionalNote = `Ấm lòng vì vừa chia sẻ ${gift} Đồng Nắng giúp ${strugglingNeighbor.name}.`;
        strugglingNeighbor.emotionalNote = `Rất biết ơn: được ${cit.name} sẻ chia ${gift} Đồng Nắng lúc khó khăn.`;
        cit.activity = `Sẻ chia ${gift} Đồng Nắng hỗ trợ hàng xóm ${strugglingNeighbor.name}`;
        cit.freeWillThought = `Mình đang sung túc, giúp ${strugglingNeighbor.name} một chút để cả thung lũng cùng ấm no!`;
        addMemory(cit, `Tự nguyện san sẻ ${gift} Đồng Nắng giúp đỡ ${strugglingNeighbor.name}.`);
        addMemory(strugglingNeighbor, `Nhận được sự giúp đỡ chân tình (${gift} Đồng Nắng) từ ${cit.name}.`);
        setCitizenEmotion(
          cit,
          'joyful',
          `Ấm lòng vì vừa san sẻ ${gift} Đồng Nắng giúp ${strugglingNeighbor.name}.`,
          88,
          world.day * 1440 + world.minuteOfDay
        );
        setCitizenEmotion(
          strugglingNeighbor,
          'joyful',
          `Xúc động khi được ${cit.name} sẻ chia ${gift} Đồng Nắng lúc khó khăn.`,
          90,
          world.day * 1440 + world.minuteOfDay
        );
        recordLifeMilestone(
          world,
          cit,
          'bond',
          `Sẻ chia cùng ${strugglingNeighbor.name} lúc khó khăn`,
          `Tự nguyện gửi tặng ${gift} Đồng Nắng để đỡ đần người hàng xóm ${strugglingNeighbor.name}, thắt chặt nghĩa tình trong thung lũng.`,
          'joyful'
        );
        adjustAffinity(cit, strugglingNeighbor, 14, world.day);
        pushSocialEvent(world, {
          kind: 'kindness',
          title: `${cit.name} sẻ chia cùng ${strugglingNeighbor.name}`,
          detail: `Tự nguyện tặng ${gift} Đồng Nắng giúp ${strugglingNeighbor.name} vượt qua giai đoạn khó khăn.`,
          citizenIds: [cit.id, strugglingNeighbor.id],
        });
        world.logs.unshift(
          makeLog(
            world.day,
            world.minuteOfDay,
            'social',
            `Tình làng nghĩa xóm: ${cit.name} (Sung túc) tự nguyện tặng ${gift} Đồng Nắng giúp ${strugglingNeighbor.name} vượt qua giai đoạn khó khăn.`
          )
        );
        return;
      } else {
        const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
        cit.targetGx = plaza.gx + (Math.random() - 0.5) * 2.0;
        cit.targetGy = plaza.gy + (Math.random() - 0.5) * 2.0;
        cit.wealth = Math.max(0, cit.wealth - 8);
        cit.economicTier = getEconomicTier(cit.wealth);
        cit.mood = Math.min(100, cit.mood + 6);
        cit.activity = 'Đãi trà bánh & quyên góp làm đẹp Quảng Trường';
        cit.freeWillThought = 'Cuộc sống dư dả, mình mời bà con ấm trà ngon và góp quỹ trồng hoa cho làng.';
        return;
      }
    }

    if (cit.wealth <= 28 && hour < 18 && Math.random() < 0.24) {
      const workSpot =
        Math.random() < 0.5
          ? LANDMARKS.find((l) => l.id === 'farm')!
          : LANDMARKS.find((l) => l.id === 'market')!;
      cit.targetGx = workSpot.gx + (Math.random() - 0.5) * 1.8;
      cit.targetGy = workSpot.gy + (Math.random() - 0.5) * 1.8;
      cit.wealth = Math.min(160, cit.wealth + 8);
      cit.economicTier = getEconomicTier(cit.wealth);
      cit.energy = Math.max(15, cit.energy - 8);
      world.foodStock = Math.min(500, world.foodStock + 2);
      cit.activity = 'Làm thêm ca phụ thu hoạch & dọn chợ để kiếm Đồng Nắng';
      cit.freeWillThought =
        'Túi tiền còn ít nên mình tranh thủ nhận thêm việc tại Nhà Kính và Chợ, cố gắng tích cóp từng chút một.';
      return;
    }

    // 4B-2. Raw Human Flaws in Solo Daily Life (Greed, Sloth, Gluttony, Pride, Envy)
    const flaws = cit.flaws || generateHumanFlaws(cit.id, cit.age);
    cit.flaws = flaws;
    const nowMin = Math.round(world.day * 1440 + world.minuteOfDay);

    // Greed: hoarding & profiteering at Market
    if (cit.age >= 15 && flaws.greed >= 58 && Math.random() < (flaws.greed - 45) * 0.0042) {
      const mkt = LANDMARKS.find((l) => l.id === 'market')!;
      cit.targetGx = mkt.gx + (Math.random() - 0.5) * 1.8;
      cit.targetGy = mkt.gy + (Math.random() - 0.5) * 1.8;
      cit.wealth = Math.min(160, cit.wealth + 10);
      cit.economicTier = getEconomicTier(cit.wealth);
      cit.lawCompliance = Math.max(30, cit.lawCompliance - 5);
      world.harmony = Math.max(35, Math.round(world.harmony - 1));
      cit.activity = 'Lén nâng giá nông sản & tích trữ Đồng Nắng ngoài Chợ';
      cit.freeWillThought = 'Ai dại gì chia đều! Cứ găm hàng đẩy giá lên cao mới mau giàu được.';
      cit.dramaNote = 'Vừa cố tình nâng giá bán ngoài Chợ để gom thêm Đồng Nắng.';
      setCitizenEmotion(
        cit,
        'greedy',
        'Đang hả hê toan tính gom thêm Đồng Nắng bằng cách đẩy giá ngoài Chợ.',
        90,
        nowMin
      );
      recordSpeech(world, cit, 'Hàng hiếm rồi, giá hôm nay tăng gấp rưỡi, mua được thì mua!', 4.4);
      recordHumanNatureIncident(
        world,
        'greed',
        cit,
        `${cit.name} lén nâng giá bán & găm hàng ngoài Chợ để tích trữ thêm Đồng Nắng.`
      );
      return;
    }

    // Sloth: skipping work shifts & leaning on communal food stock
    if (cit.age >= 15 && flaws.sloth >= 58 && hour >= 8 && hour < 17 && Math.random() < (flaws.sloth - 45) * 0.0045) {
      const lounge = LANDMARKS.find((l) => l.id === 'plaza')!;
      cit.targetGx = lounge.gx + (Math.random() - 0.5) * 3.0;
      cit.targetGy = lounge.gy + (Math.random() - 0.5) * 3.0;
      cit.energy = Math.min(100, cit.energy + 12);
      cit.lawCompliance = Math.max(35, cit.lawCompliance - 3);
      world.foodStock = Math.max(20, world.foodStock - 1.5);
      cit.activity = 'Trốn việc ngồi ườn hóng gió & ăn ké Kho Chung';
      cit.freeWillThought = 'Làm chi cho cực thân, Kho Chung vẫn còn đầy cơm đó thôi, cứ nằm nghỉ đã!';
      cit.dramaNote = 'Trốn ca làm việc để ngồi ườn ngoài Quảng Trường.';
      recordHumanNatureIncident(
        world,
        'sloth',
        cit,
        `${cit.name} bỏ ca làm việc, nằm ườn hóng gió và ỷ lại vào Kho Chung của làng.`
      );
      return;
    }

    // Gluttony: sneaking extra portions from food stock
    if (cit.age >= 8 && flaws.gluttony >= 60 && Math.random() < (flaws.gluttony - 45) * 0.004) {
      const foodSpot = LANDMARKS.find((l) => l.id === 'market')!;
      cit.targetGx = foodSpot.gx + (Math.random() - 0.5) * 2.0;
      cit.targetGy = foodSpot.gy + (Math.random() - 0.5) * 2.0;
      world.foodStock = Math.max(15, world.foodStock - 3.5);
      cit.hunger = Math.max(0, cit.hunger - 35);
      cit.energy = Math.max(15, cit.energy - 5);
      cit.mood = Math.min(100, cit.mood + 5);
      cit.activity = 'Ăn uống vô độ & lén lấy thêm phần bánh ngon ở Chợ';
      cit.freeWillThought = 'No rồi nhưng món kia thơm quá, cứ ăn thêm hai suất nữa cho đã miệng!';
      cit.dramaNote = 'Vừa ăn quá trớn và lén lấy thêm phần từ kho lương thực.';
      recordHumanNatureIncident(
        world,
        'gluttony',
        cit,
        `${cit.name} tham ăn lấy liền nhiều suất lương thực dù không hề đói.`
      );
      return;
    }

    // Envy: resenting richer or top-ranked citizens
    if (cit.age >= 15 && flaws.envy >= 60 && Math.random() < (flaws.envy - 45) * 0.0042) {
      const richer = world.citizens.find(
        (other) => other.id !== cit.id && (other.wealth > cit.wealth + 18 || other.civicOffice !== null)
      );
      if (richer) {
        const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
        cit.targetGx = plaza.gx + (Math.random() - 0.5) * 2.6;
        cit.targetGy = plaza.gy + (Math.random() - 0.5) * 2.6;
        cit.mood = Math.max(25, cit.mood - 6);
        adjustAffinity(cit, richer, -8, world.day);
        cit.activity = `Lầm bầm so bì & đố kỵ với thành công của ${richer.name}`;
        cit.freeWillThought = `Tại sao ${richer.name} lúc nào cũng được ưu ái và giàu hơn mình? Thật bất công!`;
        cit.dramaNote = `Đang nuôi lòng đố kỵ, soi mói thành tích của ${richer.name}.`;
        setCitizenEmotion(
          cit,
          'envious',
          `Đang ghen tỵ gay gắt khi thấy ${richer.name} sung túc và nổi bật hơn mình.`,
          91,
          nowMin
        );
        recordSpeech(world, cit, `Hừ, ${richer.name} chẳng qua gặp may thôi chứ giỏi giang gì đâu!`, 4.4);
        recordHumanNatureIncident(
          world,
          'envy',
          cit,
          `${cit.name} so bì và buông lời đố kỵ sau lưng ${richer.name}.`,
          richer
        );
        return;
      }
    }

    // Pride: arrogant boasting at the Plaza
    if (cit.age >= 15 && flaws.pride >= 62 && Math.random() < (flaws.pride - 48) * 0.004) {
      const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
      cit.targetGx = plaza.gx + (Math.random() - 0.5) * 2.2;
      cit.targetGy = plaza.gy + (Math.random() - 0.5) * 2.2;
      cit.mood = Math.min(100, cit.mood + 4);
      cit.activity = 'Khoe khoang tài năng & lên mặt dạy đời giữa Quảng Trường';
      cit.freeWillThought = 'Cả cái thung lũng này không có đầu óc xuất chúng như mình thì làm sao khá nổi!';
      cit.dramaNote = 'Vừa huênh hoang khoe khoang, tỏ vẻ tự cao tự đại trước bà con.';
      recordSpeech(world, cit, 'Mọi người nhìn tôi mà học hỏi, ở đây mấy ai sánh kịp tầm nhìn của tôi!', 4.5);
      recordHumanNatureIncident(
        world,
        'pride',
        cit,
        `${cit.name} lên mặt khoe khoang, tỏ thái độ tự cao tự đại giữa Quảng Trường.`
      );
      return;
    }
  }

  // 4C. Distinct Age-Group Autonomous Behaviors (Trẻ em, Thanh niên, Trưởng thành, Cao tuổi)
  if (hour >= 6 && hour < 21) {
    // 1. Trẻ em (4–14): energetic afternoon outdoor play, exploring nature & playing with friends
    if (cit.stage === 'Trẻ em' && hour >= 13.5 && Math.random() < 0.44) {
      const playSpot =
        Math.random() < 0.6
          ? LANDMARKS.find((l) => l.id === 'plaza')!
          : LANDMARKS.find((l) => l.id === 'school')!;
      cit.targetGx = playSpot.gx + (Math.random() - 0.5) * 2.5;
      cit.targetGy = playSpot.gy + (Math.random() - 0.5) * 2.5;
      cit.mood = Math.min(100, cit.mood + 8);
      cit.energy = Math.max(20, cit.energy - 6);
      cit.activity =
        Math.random() < 0.5
          ? 'Chạy nhảy đuổi bướm & chơi trốn tìm cùng bạn nhỏ'
          : 'Gấp thuyền giấy & khám phá thiên nhiên quanh Quảng Trường';
      cit.freeWillThought =
        'Tan học rồi! Trời mát quá, chạy ra chơi cùng các bạn cho thỏa thích!';
      return;
    }

    // 2. Thanh niên (15–25): curious innovation apprenticeship, vibrant social hangouts & exploration
    if (cit.stage === 'Thanh niên' && Math.random() < 0.24) {
      const goExplore = Math.random() < 0.52;
      const spot = goExplore
        ? LANDMARKS.find((l) => l.id === 'lab')!
        : LANDMARKS.find((l) => l.id === 'plaza')!;
      cit.targetGx = spot.gx + (Math.random() - 0.5) * 2.1;
      cit.targetGy = spot.gy + (Math.random() - 0.5) * 2.1;
      if (goExplore) {
        world.knowledgePoints += 1.2;
        cit.activity = 'Học nghề xanh & thử nghiệm sáng chế trẻ tại Viện Sáng Chế';
        cit.freeWillThought =
          'Tuổi trẻ phải dám thử những ý tưởng mới để đưa thung lũng tiến xa hơn!';
      } else {
        cit.mood = Math.min(100, cit.mood + 7);
        cit.activity = 'Tụ họp bạn trẻ ca hát & bàn chuyện ước mơ tại Quảng Trường';
        cit.freeWillThought =
          'Gặp gỡ bạn bè cùng trang lứa chia sẻ dự định tương lai thấy tràn đầy năng lượng!';
      }
      return;
    }

    // 3. Trưởng thành (26–59): devoted parents checking in on young kids & managing household life
    if (cit.stage === 'Trưởng thành' && (cit.childrenIds || []).length > 0 && Math.random() < 0.18) {
      const youngChild = (cit.childrenIds || [])
        .map((cid) => world.citizens.find((ch) => ch.id === cid))
        .find((ch) => ch && ch.age <= 6);
      if (youngChild) {
        cit.targetGx = youngChild.gx + (Math.random() - 0.5) * 0.9;
        cit.targetGy = youngChild.gy + (Math.random() - 0.5) * 0.9;
        cit.mood = Math.min(100, cit.mood + 6);
        youngChild.mood = Math.min(100, youngChild.mood + 6);
        cit.activity = `Về thăm & chăm sóc con nhỏ ${youngChild.name} tại tổ ấm`;
        cit.freeWillThought = `Dù bận việc cộng đồng nhưng vẫn phải ghé xem bé ${youngChild.name} ăn ngủ có ngoan không.`;
        return;
      }
    }

    // 4. Cao tuổi (60+): morning gentle Tai Chi, midday porch tea rest, afternoon storytelling & mentoring youth
    if (cit.stage === 'Cao tuổi' && Math.random() < 0.38) {
      if (hour < 10) {
        const spot = LANDMARKS.find((l) => l.id === 'plaza')!;
        cit.targetGx = spot.gx + (Math.random() - 0.5) * 2.2;
        cit.targetGy = spot.gy + (Math.random() - 0.5) * 2.2;
        cit.health = Math.min(100, cit.health + 5);
        cit.mood = Math.min(100, cit.mood + 5);
        cit.activity = 'Chống gậy tản bộ dưỡng sinh & hít thở nắng sớm';
        cit.freeWillThought =
          'Sáng sớm ra Quảng Trường vận động nhẹ nhàng, hít khí trời trong lành thấy gân cốt khoan khoái hẳn.';
        return;
      }
      if (hour >= 11.5 && hour < 14.5) {
        cit.targetGx = homeSpot.gx + (Math.random() - 0.5) * 0.28;
        cit.targetGy = homeSpot.gy + (Math.random() - 0.5) * 0.28;
        cit.energy = Math.min(100, cit.energy + 22);
        cit.activity = `Pha trà thảo mộc & nghỉ trưa an nhiên tại ${cit.homeName}`;
        cit.freeWillThought =
          'Có tuổi rồi nên nghỉ trưa một giấc ngắn bên tách trà ấm để chiều còn kể chuyện cho bọn trẻ.';
        return;
      }
      const mentorSpot =
        Math.random() < 0.55
          ? LANDMARKS.find((l) => l.id === 'school')!
          : LANDMARKS.find((l) => l.id === 'plaza')!;
      cit.targetGx = mentorSpot.gx + (Math.random() - 0.5) * 1.8;
      cit.targetGy = mentorSpot.gy + (Math.random() - 0.5) * 1.8;
      world.knowledgePoints += 0.9;
      cit.mood = Math.min(100, cit.mood + 6);
      cit.activity = 'Kể chuyện xưa & truyền kinh nghiệm sống cho lớp trẻ thung lũng';
      cit.freeWillThought =
        'Truyền lại những bài học cả đời cho tụi nhỏ là niềm vui lớn nhất của tuổi xế chiều.';
      return;
    }
  }

  // 5. Free-will leisure, Specialization Practice, Coding/Computer, Smartphone, Crafting, Art, Pet Care & Social choice during daytime!
  const traits = cit.traits || { extraversion: 55, optimism: 60, ambition: 50 };

  // 5.0 Assigned Specialization Practice (citizens naturally dedicate time to their assigned specialization)
  if (
    cit.assignedSpecialization &&
    hour >= 7.5 &&
    hour < 20.5 &&
    cit.age >= 5 &&
    cit.energy >= 28 &&
    Math.random() < 0.25
  ) {
    const profile = SPECIALIZATION_PROFILES[cit.assignedSpecialization];
    const lm = LANDMARKS.find((l) => l.id === profile.landmarkId) || LANDMARKS[3];
    cit.targetGx = lm.gx + (Math.random() - 0.5) * 1.8;
    cit.targetGy = lm.gy + (Math.random() - 0.5) * 1.8;
    cit.activity = profile.trainingActivity;
    cit.freeWillThought = profile.trainingThought;
    if (cit.assignedSpecialization === 'technology') {
      world.knowledgePoints += 1.4;
    } else if (cit.assignedSpecialization === 'agriculture') {
      world.foodStock = Math.min(999, world.foodStock + 2);
    } else if (cit.assignedSpecialization === 'art') {
      cit.mood = Math.min(100, cit.mood + 4);
    } else {
      cit.wealth = Math.min(160, cit.wealth + 4);
      cit.economicTier = getEconomicTier(cit.wealth);
    }
    return;
  }

  // 5.0B Daily Transportation Life — Driving cars on the valley boulevard, flying at the Airport, or sailing from the Harbor
  if (hour >= 7 && hour < 20.5 && cit.age >= 16 && cit.energy >= 30 && Math.random() < 0.11) {
    const modeRoll = Math.random();
    if (modeRoll < 0.36) {
      // Valley Airport Terminal plaza (spacious coastal peninsula)
      cit.targetGx = 7.3 + (Math.random() - 0.5) * 1.4;
      cit.targetGy = 19.2 + (Math.random() - 0.5) * 0.7;
      cit.mood = Math.min(100, cit.mood + 6);
      cit.wealth = Math.min(160, cit.wealth + 4);
      cit.economicTier = getEconomicTier(cit.wealth);
      cit.activity = 'Lái máy bay ngắm cảnh & kiểm tra đường băng tại Sân Bay Thung Lũng';
      cit.freeWillThought =
        'Lên buồng lái cất cánh lượn một vòng trên bầu trời thung lũng, nhìn xuống mái nhà và vịnh xanh thật tuyệt!';
      return;
    }
    if (modeRoll < 0.72) {
      // Grand Harbor Quay promenade (spacious eastern bayfront)
      cit.targetGx = 18.0 + (Math.random() - 0.5) * 0.8;
      cit.targetGy = 10.9 + (Math.random() - 0.5) * 1.2;
      cit.mood = Math.min(100, cit.mood + 6);
      cit.wealth = Math.min(160, cit.wealth + 4);
      cit.economicTier = getEconomicTier(cit.wealth);
      cit.activity = 'Lái tàu dạo vịnh & chuyển hàng tại Bến Tàu Vịnh Xanh';
      cit.freeWillThought =
        'Ra bến tàu nổ máy rẽ sóng quanh vịnh biển, gió mát lồng lộng và nước xanh trong vắt!';
      return;
    }
    // Scenic car drive along the spacious outer ring boulevard
    cit.targetGx = 14.5 + (Math.random() - 0.5) * 1.2;
    cit.targetGy = 16.4 + (Math.random() - 0.5) * 1.0;
    cit.mood = Math.min(100, cit.mood + 5);
    cit.activity = 'Lái xe ô tô dạo quanh đại lộ nhựa của Thung Lũng';
    cit.freeWillThought =
      'Đường nhựa mới rộng thoáng qua cầu sông chạy êm ru, lái xe một vòng thăm thú khắp làng thật tiện!';
    return;
  }

  // 5A. Autonomous Coding on Computers, Using Smartphones, Workshop Crafting & Fine Art (ages >= 12)
  if (hour >= 7.5 && hour < 21 && cit.age >= 12 && Math.random() < 0.24) {
    const rollModern = Math.random();
    const phoneUnlocked = hasTech(world, 'valley_phone');
    if (
      rollModern < 0.34 &&
      (cit.job === 'Nhà sáng chế' ||
        cit.job === 'Giáo viên' ||
        cit.stage === 'Thanh niên' ||
        cit.values.innovation >= 54 ||
        traits.ambition >= 58)
    ) {
      const codeSpot =
        Math.random() < 0.65
          ? LANDMARKS.find((l) => l.id === 'lab')!
          : homeSpot;
      cit.targetGx = codeSpot.gx + (Math.random() - 0.5) * 1.6;
      cit.targetGy = codeSpot.gy + (Math.random() - 0.5) * 1.6;
      world.knowledgePoints += 1.6;
      cit.wealth = Math.min(160, cit.wealth + 5);
      cit.economicTier = getEconomicTier(cit.wealth);
      const codeTasks = [
        {
          act: 'Viết code tối ưu lưới điện mặt trời trên máy tính tại Viện Sáng Chế',
          thought: 'Sửa xong thuật toán điều phối pin năng lượng mặt trời trên máy tính, điện sạch ổn định hơn hẳn!',
        },
        {
          act: 'Dùng máy tính lập trình cảm biến tưới tiêu tự động cho Nhà Kính',
          thought: 'Gõ vài dòng code tự động đo độ ẩm đất giúp bà con nông dân đỡ vất vả hơn nhiều.',
        },
        {
          act: 'Viết code mô phỏng thời tiết & vẽ bản vẽ kỹ thuật trên máy tính',
          thought: 'Chạy thử mô hình dự báo mưa gió trên máy tính để cả thung lũng chủ động mùa màng.',
        },
      ];
      const pick = codeTasks[Math.floor(Math.random() * codeTasks.length)];
      cit.activity = pick.act;
      cit.freeWillThought = pick.thought;
      return;
    }

    if (rollModern < (phoneUnlocked ? 0.64 : 0.56)) {
      const phoneSpot =
        Math.random() < 0.5
          ? LANDMARKS.find((l) => l.id === 'plaza')!
          : Math.random() < 0.5
            ? LANDMARKS.find((l) => l.id === 'market')!
            : homeSpot;
      cit.targetGx = phoneSpot.gx + (Math.random() - 0.5) * 2.0;
      cit.targetGy = phoneSpot.gy + (Math.random() - 0.5) * 2.0;
      cit.mood = Math.min(100, cit.mood + 5);
      const phoneTasks = [
        {
          act: 'Nhắn tin điện thoại hẹn bạn bè & cập nhật bảng tin thung lũng',
          thought: 'Mở điện thoại nhắn vài dòng hỏi thăm bạn bè xem tối nay có ra Quảng Trường nghe nhạc không.',
        },
        {
          act: 'Gọi điện thoại trò chuyện với người thân & xem lịch thời tiết',
          thought: 'Có chiếc điện thoại cầm tay tiện thật, đi đâu cũng gọi hỏi thăm gia đình được ngay.',
        },
        {
          act: 'Dùng điện thoại chụp ảnh hoa cỏ & ghi chú ý tưởng mới',
          thought: 'Lưu lại khoảnh khắc nắng chiều trên sông bằng điện thoại để tối chia sẻ với cả xóm.',
        },
      ];
      const pick = phoneTasks[Math.floor(Math.random() * phoneTasks.length)];
      cit.activity = pick.act;
      cit.freeWillThought = pick.thought;
      return;
    }

    if (rollModern < 0.8) {
      const craftSpot =
        Math.random() < 0.5
          ? LANDMARKS.find((l) => l.id === 'lab')!
          : LANDMARKS.find((l) => l.id === 'market')!;
      cit.targetGx = craftSpot.gx + (Math.random() - 0.5) * 1.8;
      cit.targetGy = craftSpot.gy + (Math.random() - 0.5) * 1.8;
      cit.wealth = Math.min(160, cit.wealth + 6);
      cit.economicTier = getEconomicTier(cit.wealth);
      const craftTasks = [
        {
          act: 'Chế tạo dụng cụ gỗ & lắp ráp khung pin mặt trời bằng búa cờ-lê',
          thought: 'Tự tay gia công khung đỡ thật chắc chắn, vừa bền vừa thân thiện với môi trường.',
        },
        {
          act: 'Đóng bàn ghế gỗ & gia cố lan can cầu dân sinh ven sông',
          thought: 'Sửa lại mấy thanh gỗ lung lay để người lớn tuổi và trẻ nhỏ qua cầu an toàn hơn.',
        },
      ];
      const pick = craftTasks[Math.floor(Math.random() * craftTasks.length)];
      cit.activity = pick.act;
      cit.freeWillThought = pick.thought;
      return;
    }

    // Artistic painting / crafting
    const artSpot =
      Math.random() < 0.5
        ? LANDMARKS.find((l) => l.id === 'plaza')!
        : LANDMARKS.find((l) => l.id === 'school')!;
    cit.targetGx = artSpot.gx + (Math.random() - 0.5) * 2.2;
    cit.targetGy = artSpot.gy + (Math.random() - 0.5) * 2.2;
    cit.mood = Math.min(100, cit.mood + 7);
    cit.activity =
      Math.random() < 0.55
        ? 'Vẽ tranh màu nước & ký họa phong cảnh thung lũng'
        : 'Chạm khắc gỗ mỹ nghệ & trang trí đèn lồng nghệ thuật';
    cit.freeWillThought =
      'Ánh sáng hôm nay lên màu đẹp quá, cầm cọ phác thảo một bức tranh lưu giữ vẻ bình yên của làng!';
    return;
  }

  // Ambitious citizens take extra work/innovation shifts more often; contented citizens savor leisure more
  if (
    hour >= 8 &&
    hour < 18 &&
    cit.stage !== 'Trẻ em' &&
    traits.ambition >= 64 &&
    cit.energy >= 45 &&
    Math.random() < 0.14 + (traits.ambition - 64) * 0.004
  ) {
    const lab = LANDMARKS.find((l) => l.id === 'lab')!;
    const market = LANDMARKS.find((l) => l.id === 'market')!;
    const goLab = cit.values.innovation >= cit.values.trade;
    const spot = goLab ? lab : market;
    cit.targetGx = spot.gx + (Math.random() - 0.5) * 1.6;
    cit.targetGy = spot.gy + (Math.random() - 0.5) * 1.6;
    cit.wealth = Math.min(160, cit.wealth + 6);
    cit.economicTier = getEconomicTier(cit.wealth);
    world.knowledgePoints += goLab ? 1.5 : 0.4;
    cit.activity = goLab
      ? 'Viết code & nghiên cứu sáng kiến mới trên máy tính tại Viện Sáng Chế'
      : 'Chủ động mở rộng giao thương & tích lũy Đồng Nắng tại Chợ';
    cit.freeWillThought =
      traits.optimism >= 55
        ? 'Mình muốn bứt phá thêm một bước nữa để đóng góp dấu ấn lớn hơn cho thung lũng!'
        : 'Phải nỗ lực nhiều hơn mới yên tâm được về tương lai lâu dài của mình.';
    return;
  }

  // Introverts naturally carve out quiet restorative solo moments at home or by the river
  if (
    hour >= 8 &&
    hour < 20 &&
    traits.extraversion <= 38 &&
    Math.random() < 0.18 + (38 - traits.extraversion) * 0.005
  ) {
    const quietHome =
      cit.id % 2 === 0
        ? LANDMARKS.find((l) => l.id === 'homes_west')!
        : LANDMARKS.find((l) => l.id === 'homes_east')!;
    cit.targetGx = quietHome.gx + (Math.random() - 0.5) * 1.4;
    cit.targetGy = quietHome.gy + (Math.random() - 0.5) * 1.4;
    cit.energy = Math.min(100, cit.energy + 10);
    cit.mood = Math.min(100, cit.mood + 6);
    cit.activity = `Đọc sách & pha trà tĩnh lặng một mình tại ${cit.homeName}`;
    cit.freeWillThought =
      'Không gian yên tĩnh một mình thế này giúp mình nạp lại năng lượng và suy ngẫm thấu đáo hơn.';
    return;
  }

  const leisureProb = Math.max(
    0.16,
    Math.min(0.42, 0.28 + (50 - traits.ambition) * 0.002 + (traits.extraversion - 50) * 0.0015)
  );
  if (hour >= 8 && hour < 18 && Math.random() < leisureProb) {
    const roll = Math.random();
    if (roll < 0.32 && cit.pet) {
      const spot =
        cit.pet.type === 'Chó'
          ? Math.random() < 0.55
            ? LANDMARKS.find((l) => l.id === 'plaza')!
            : LANDMARKS.find((l) => l.id === 'market')!
          : cit.id % 2 === 0
            ? LANDMARKS.find((l) => l.id === 'homes_west')!
            : LANDMARKS.find((l) => l.id === 'homes_east')!;
      cit.targetGx = spot.gx + (Math.random() - 0.5) * 2.4;
      cit.targetGy = spot.gy + (Math.random() - 0.5) * 2.4;
      cit.petPlayTimer = 11;
      cit.petBond = Math.min(100, (cit.petBond || 70) + 4);
      cit.activity =
        cit.pet.type === 'Chó'
          ? `Dắt chú chó ${cit.pet.name} đi dạo & ném bóng gỗ`
          : `Vuốt ve & cho mèo ${cit.pet.name} ăn cá nướng bên hiên`;
      cit.freeWillThought =
        cit.pet.type === 'Chó'
          ? `Chú chó ${cit.pet.name} vẫy đuôi tung tăng đòi ra Quảng Trường chơi rồi, đi dạo một vòng thôi!`
          : `Bé mèo ${cit.pet.name} cứ dụi đầu rừ rừ vào chân dễ thương quá, dừng lại cưng nựng nó một lúc.`;
      cit.mood = Math.min(100, cit.mood + 7);
      setCitizenEmotion(
        cit,
        'joyful',
        `Đang vui đùa đầy gắn bó cùng ${cit.pet.type.toLowerCase()} ${cit.pet.name}.`,
        88,
        world.day * 1440 + world.minuteOfDay
      );
      if (cit.petBond >= 96 && !(cit.milestones || []).some((m) => m.title.includes(cit.pet!.name) && m.title.includes('tri kỷ'))) {
        recordLifeMilestone(
          world,
          cit,
          'bond',
          `Tình bạn tri kỷ cùng ${cit.pet.type.toLowerCase()} ${cit.pet.name}`,
          `Sau bao buổi chiều dạo quanh thung lũng, ${cit.pet.name} đã trở thành người bạn nhỏ không thể thiếu trong đời sống hàng ngày.`,
          'joyful'
        );
      }
      if (Math.random() < 0.22) {
        writeDiaryEntry(
          world,
          cit,
          'pet',
          `Buổi dạo chơi vui vẻ cùng ${cit.pet.type.toLowerCase()} ${cit.pet.name}`,
          cit.pet.type === 'Chó'
            ? `Chiều nay mình dắt ${cit.pet.name} chạy nhảy dọc đường lát đá. Nó vẫy đuôi tíu tít chào hết mọi người xung quanh làm ai cũng bật cười.`
            : `Hôm nay ${cit.pet.name} nằm phơi nắng ngay hiên nhà rồi nhảy lên đùi mình ngủ ngon lành. Những khoảnh khắc bình yên thế này thật đáng quý.`
        );
      }
      return;
    }
    if (roll < 0.44) {
      // Autonomous Valley Culinary & Kitchen craft
      const market = LANDMARKS.find((l) => l.id === 'market')!;
      cit.targetGx = market.gx + (Math.random() - 0.5) * 1.9;
      cit.targetGy = market.gy + (Math.random() - 0.5) * 1.9;
      const dish = cit.favoriteDish || VALLEY_DISHES[cit.id % VALLEY_DISHES.length];
      cit.activity = `Trổ tài nấu món ${dish.split(' ').slice(0, 4).join(' ')} đãi hàng xóm`;
      cit.freeWillThought = `Tự tay chọn nguyên liệu tươi ở chợ để nấu nồi ${dish.toLowerCase()}, thơm nức cả xóm luôn!`;
      cit.hunger = Math.min(100, cit.hunger + 16);
      cit.mood = Math.min(100, cit.mood + 6);
      if (Math.random() < 0.18) {
        writeDiaryEntry(
          world,
          cit,
          'culture',
          `Góc bếp thơm lừng với món ${dish.split(' ').slice(0, 4).join(' ')}`,
          `Mình vừa tự tay chuẩn bị ${dish.toLowerCase()} và mời mấy người bạn hàng xóm cùng thưởng thức. Mọi người vừa ăn vừa kể chuyện mùa màng rộn rã tiếng cười.`
        );
      }
      return;
    }
    if (roll < 0.46 && (cit.job === 'Nông dân' || Math.random() < 0.35)) {
      const farm = LANDMARKS.find((l) => l.id === 'farm')!;
      cit.targetGx = farm.gx - 1.5 + (Math.random() - 0.5) * 1.8;
      cit.targetGy = farm.gy + 1.2 + (Math.random() - 0.5) * 1.8;
      cit.activity = 'Chăn đàn cừu & rải thóc cho đàn gà quanh đồng cỏ';
      cit.freeWillThought = 'Đàn cừu lông xù và mấy chú gà hôm nay ăn khỏe lắm, vừa vui mắt vừa thêm thực phẩm cho làng.';
      world.foodStock = Math.min(500, world.foodStock + 2);
      cit.wealth = Math.min(160, cit.wealth + 3);
      cit.economicTier = getEconomicTier(cit.wealth);
      cit.mood = Math.min(100, cit.mood + 4);
      return;
    }
    if (roll < 0.65 && cit.partnerId) {
      const partner = world.citizens.find((p) => p.id === cit.partnerId);
      if (partner) {
        cit.targetGx = partner.gx + (Math.random() - 0.5) * 1.2;
        cit.targetGy = partner.gy + (Math.random() - 0.5) * 1.2;
        cit.activity = `Tự do ghé thăm ${partner.name}`;
        cit.freeWillThought = `Nhớ ${partner.name} quá, mình tự chọn ghé qua trò chuyện một chút.`;
        return;
      }
    }
    if (roll < 0.85) {
      // Stroll to river bridge or bay scenic spot
      cit.targetGx = 9.5 + (Math.random() - 0.5) * 2.2;
      cit.targetGy = 7.4 + (Math.random() - 0.5) * 1.6;
      cit.activity = 'Dạo bước ngắm sông & hít thở gió biển';
      cit.freeWillThought = 'Tự cho bản thân nghỉ ngơi ngắm dòng sông uốn lượn để lấy cảm hứng mới.';
      cit.mood = Math.min(100, cit.mood + 4);
      return;
    }
    if (hasLaw(world, 'youth_apprenticeship') && cit.age >= 15 && cit.age <= 28) {
      const lab = LANDMARKS.find((l) => l.id === 'lab')!;
      cit.targetGx = lab.gx + (Math.random() - 0.5) * 1.6;
      cit.targetGy = lab.gy + (Math.random() - 0.5) * 1.6;
      cit.activity = 'Tự nguyện học nghề xanh tại Viện Sáng Chế';
      cit.freeWillThought = 'Theo Luật Học Nghề mới, mình tự do sang Viện Sáng Chế học làm điện sạch!';
      return;
    }
  }

  // 6. Elected Civic Officials actively execute laws & public duties during daytime!
  if (hour >= 7 && hour < 17 && cit.civicOffice && Math.random() < 0.62) {
    if (cit.civicOffice === 'mayor') {
      const inspectIds = ['plaza', 'farm', 'market', 'school'];
      const chosenId = inspectIds[Math.floor(Math.random() * inspectIds.length)];
      const pick = getLandmark(chosenId);
      cit.targetGx = pick.gx + (Math.random() - 0.5) * 1.8;
      cit.targetGy = pick.gy + (Math.random() - 0.5) * 1.8;
      cit.activity = `Thị Trưởng thị sát & đôn đốc công việc tại ${pick.shortName}`;
      cit.freeWillThought = `Bà con đã tin tưởng giao trọng trách Thị Trưởng, mình cần trực tiếp đến ${pick.shortName} lắng nghe xem các đạo luật triển khai thế nào.`;
      return;
    }
    if (cit.civicOffice === 'state_commissioner') {
      const targetLm = Math.random() < 0.55 ? 'plaza' : 'market';
      const pick = getLandmark(targetLm);
      cit.targetGx = pick.gx + (Math.random() - 0.5) * 1.6;
      cit.targetGy = pick.gy + (Math.random() - 0.5) * 1.6;
      cit.activity =
        targetLm === 'plaza'
          ? 'Ủy Viên Nhà Nước trực Ban Kiểm Phiếu & công khai hồ sơ luật'
          : 'Ủy Viên Nhà Nước kiểm kê Kho Chung 20% & công trình ven sông';
      cit.freeWillThought =
        'Hòm phiếu và kho lương thực công cộng phải luôn minh bạch, công bằng cho mọi nhà.';
      return;
    }
    if (cit.civicOffice === 'order_chief') {
      const pick = getLandmark('patrol');
      cit.targetGx = pick.gx + (Math.random() - 0.5) * 2.0;
      cit.targetGy = pick.gy + (Math.random() - 0.5) * 2.0;
      cit.activity = 'Trưởng Ban Giữ Trật Tự trực hòa giải & giữ gìn pháp luật';
      cit.freeWillThought =
        'Giữ trật tự không phải bằng ép buộc, mà bằng giải thích rõ ràng quy ước do chính bà con bỏ phiếu.';
      return;
    }
    if (cit.civicOffice === 'chief_doctor') {
      const pick = getLandmark('clinic');
      cit.targetGx = pick.gx + (Math.random() - 0.5) * 1.4;
      cit.targetGy = pick.gy + (Math.random() - 0.5) * 1.4;
      cit.activity = hasLaw(world, 'herbal_care')
        ? 'Bác Sĩ Trưởng pha trà thảo mộc miễn phí & khám chữa bệnh'
        : 'Bác Sĩ Trưởng điều hành Trạm Y Tế Thảo Mộc';
      cit.freeWillThought =
        'Chuẩn bị sẵn thảo mộc và thuốc ấm để ai trong thung lũng cần đều được chăm sóc chu đáo.';
      return;
    }
    if (cit.civicOffice === 'education_chief') {
      const targetLm = hasLaw(world, 'youth_apprenticeship') && Math.random() < 0.45 ? 'lab' : 'school';
      const pick = getLandmark(targetLm);
      cit.targetGx = pick.gx + (Math.random() - 0.5) * 1.6;
      cit.targetGy = pick.gy + (Math.random() - 0.5) * 1.6;
      cit.activity =
        targetLm === 'lab'
          ? 'Trưởng Ban Giáo Dục hướng dẫn thanh niên học nghề xanh'
          : 'Trưởng Ban Giáo Dục điều hành lớp học tại Trường Học Rừng';
      cit.freeWillThought =
        'Dạy cho thế hệ trẻ hiểu thiên nhiên và biết tự lập tư duy là nền tảng của thung lũng.';
      return;
    }
  }

  // 7. Meaningful vocation (7h - 17h)
  if (hour >= 7 && hour < 17) {
    let dest = LANDMARKS.find((l) => l.id === 'plaza')!;
    if (cit.stage === 'Trẻ em') {
      dest = LANDMARKS.find((l) => l.id === 'school')!;
      cit.activity = 'Học thiên nhiên tại Trường Học Rừng';
      cit.freeWillThought = 'Hôm nay lớp học ngoài rừng thú vị quá!';
    } else if (cit.job === 'Nông dân') {
      dest = LANDMARKS.find((l) => l.id === 'farm')!;
      cit.activity = 'Chăm sóc rau & hoa trong Nhà Kính';
      cit.freeWillThought = hasLaw(world, 'river_orchard')
        ? 'Trồng thêm cây ăn trái ven sông theo luật cộng đồng vừa vui vừa mát!'
        : 'Chăm vườn sinh thái và trích 20% vào Kho Chung theo Hiến chương.';
    } else if (cit.job === 'Ngư dân') {
      cit.targetGx = 15.6 + (Math.random() - 0.5) * 1.1;
      cit.targetGy = 10.0 + (Math.random() - 0.5) * 2.2;
      cit.activity = 'Đánh bắt bền vững bên bến sông & vịnh biển';
      cit.freeWillThought =
        'Hôm nay cá nhiều nhưng mình tự giác chỉ đánh bắt đúng hạn mức pháp luật để giữ biển xanh.';
      return;
    } else if (cit.job === 'Nhà sáng chế') {
      dest = LANDMARKS.find((l) => l.id === 'lab')!;
      if (Math.random() < 0.55) {
        cit.activity = 'Viết code & mô phỏng hệ thống năng lượng trên máy tính tại Viện Sáng Chế';
        cit.freeWillThought = 'Lập trình thuật toán mới trên máy tính giúp mạng lưới điện sạch vận hành thông minh hơn.';
      } else {
        cit.activity = 'Chế tạo nguyên mẫu cơ khí & nghiên cứu công nghệ xanh tại Viện Sáng Chế';
        cit.freeWillThought = 'Tự tay lắp ráp thử nghiệm nguyên mẫu mới giúp cuộc sống thung lũng bền vững hơn.';
      }
    } else if (cit.job === 'Thầy thuốc') {
      dest = LANDMARKS.find((l) => l.id === 'clinic')!;
      cit.activity = 'Bào chế trà & thuốc thảo mộc';
      cit.freeWillThought = 'Pha sẵn ấm trà gừng thảo mộc phòng khi trời đổi gió.';
    } else if (cit.job === 'Giáo viên') {
      dest = LANDMARKS.find((l) => l.id === 'school')!;
      cit.activity = 'Giảng dạy tự do sáng tạo cho trẻ nhỏ';
      cit.freeWillThought = 'Khuyến khích các em đặt câu hỏi tự do và biết tôn trọng luật chung.';
    } else if (cit.job === 'Người hòa giải') {
      dest = LANDMARKS.find((l) => l.id === 'patrol')!;
      cit.activity = 'Hòa giải & bảo vệ Hiến chương Thung Lũng';
      cit.freeWillThought = 'Lắng nghe tâm tư cư dân để pháp luật luôn công bằng và nhân văn.';
    } else if (cit.job === 'Thương nhân') {
      dest = LANDMARKS.find((l) => l.id === 'market')!;
      cit.activity = 'Điều phối giao thương công bằng tại Chợ';
      cit.freeWillThought = 'Giữ giá trao đổi minh bạch đúng quy ước của Hội Đồng.';
    } else {
      dest = LANDMARKS.find((l) => l.id === 'plaza')!;
      cit.activity = 'Trò chuyện & cố vấn tại Quảng Trường';
      cit.freeWillThought = 'Chia sẻ kinh nghiệm sống với thế hệ trẻ bên giàn hoa Quảng Trường.';
    }
    cit.targetGx = dest.gx + (Math.random() - 0.5) * 1.7;
    cit.targetGy = dest.gy + (Math.random() - 0.5) * 1.7;
    return;
  }

  // 7. Evening gathering, Folk Singing & Cultural Music (17h - 22h)
  const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
  cit.targetGx = plaza.gx + (Math.random() - 0.5) * 2.8;
  cit.targetGy = plaza.gy + (Math.random() - 0.5) * 2.8;
  const eveningRoll = Math.random();
  if (eveningRoll < 0.42) {
    const song = VALLEY_SONGS[Math.floor(Math.random() * VALLEY_SONGS.length)];
    const talent = cit.musicTalent || MUSIC_TALENTS[cit.id % MUSIC_TALENTS.length];
    cit.activity = `Ca hát & giao lưu văn nghệ: ${song}`;
    cit.freeWillThought = `Tối nay trăng gió mát lành, mình tự chọn ${talent.toLowerCase()} và hòa giọng bài ${song} cùng cả làng!`;
    cit.mood = Math.min(100, cit.mood + 5);
    if (Math.random() < 0.14) {
      writeDiaryEntry(
        world,
        cit,
        'culture',
        `Đêm ca hát rộn ràng bài ${song}`,
        `Dưới ánh đèn ấm áp ở Quảng Trường, mình cùng hàng xóm ${talent.toLowerCase()} và ngân vang giai điệu ${song}. Cảm giác văn hóa bản địa thung lũng thật ấm lòng.`
      );
    }
  } else {
    cit.activity = hasLaw(world, 'firefly_festival')
      ? 'Tham dự Lễ Hội Đom Đóm, Ca Hát & Thảo Luận Dân Chủ'
      : 'Sum họp, thưởng thức bánh mật & trao đổi buổi tối';
    cit.freeWillThought = hasLaw(world, 'firefly_festival')
      ? 'Lễ Hội Đom Đóm buổi tối thật ấm áp, mọi người tự do ca hát, ăn bánh mật và bàn chuyện làng.'
      : 'Buổi tối ra Quảng Trường gặp bạn bè, nghe tiếng đàn sáo và chia sẻ chuyện trong ngày.';
  }
}

function onNewDay(world: WorldState) {
  world.day += 1;

  // Seasons rotate every 7 days
  const newSeasonIdx = Math.floor((world.day - 1) / 7) % 4;
  if (newSeasonIdx !== world.seasonIndex) {
    world.seasonIndex = newSeasonIdx;
    const sName = SEASONS[world.seasonIndex];
    const fest = SEASON_FESTIVALS[world.seasonIndex];
    world.activeFestival = fest;
    world.logs.unshift(
      makeLog(
        world.day,
        world.minuteOfDay,
        'weather',
        `Thung lũng chuyển mình sang Mùa ${sName} · ${fest.name} — ${fest.tagline}`
      )
    );
    if (sName === 'Đông') world.weather = 'snow';
    else if (sName === 'Hạ' && Math.random() < 0.5) world.weather = 'rain';
    else world.weather = 'sunny';
  }

  // Automatic election tally when closesDay reached
  if (world.day >= world.currentElection.closesDay) {
    tallyAndEnactElection(world);
  }

  // Unlock next invention if knowledgePoints reached
  const nextInv = world.inventions.find((inv) => !inv.unlocked);
  if (nextInv && world.knowledgePoints >= nextInv.cost) {
    nextInv.unlocked = true;
    world.logs.unshift(
      makeLog(
        world.day,
        world.minuteOfDay,
        'invention',
        `Đột phá khoa học! Viện Sáng Chế hoàn thiện "${nextInv.name}" (${nextInv.desc}).`
      )
    );
    world.citizens.forEach((c) => {
      addMemory(c, `Vui mừng đón nhận phát minh mới: ${nextInv.name}.`);
      if (c.job === 'Nhà sáng chế' || c.job === 'Kỹ sư năng lượng' || c.job === 'Thầy giáo') {
        recordLifeMilestone(
          world,
          c,
          'discovery',
          `Chứng kiến phát minh "${nextInv.name}"`,
          `Cùng cả thung lũng vui mừng đón nhận bước tiến khoa học mới tại Viện Sáng Chế: ${nextInv.desc}`,
          'excited'
        );
        setCitizenEmotion(
          c,
          'excited',
          `Hào hứng trước đột phá khoa học "${nextInv.name}"!`,
          92,
          world.day * 1440 + world.minuteOfDay
        );
      }
    });
  }

  // True birthDay-driven individual aging, wellness, births, natural passing
  const herbalLaw = hasLaw(world, 'herbal_care');

  for (let i = world.citizens.length - 1; i >= 0; i--) {
    const c = world.citizens[i];
    // Write heartfelt end-of-day diary reflection from yesterday's real activities & set today's fresh personal intention
    writeEndOfDayDiarySummary(world, c, Math.max(1, world.day - 1));
    c.dailyIntention = formDailyIntention(c, world);

    if (typeof c.birthDay !== 'number') {
      c.birthDay = world.day - c.age * DAYS_PER_YEAR;
    }
    const nextAge = computeAgeFromBirthDay(world.day, c.birthDay);
    if (nextAge > c.age) {
      c.age = nextAge;
      if (c.age === 2 && c.job === 'Em bé sơ sinh') {
        c.job = 'Bé tập đi';
        recordLifeMilestone(
          world,
          c,
          'coming_of_age',
          'Chập chững những bước đi đầu tiên',
          `Bé ${c.name} đã tròn 2 tuổi, bắt đầu biết chạy lon ton quanh sân ${c.homeName} và bi bô trò chuyện cùng cha mẹ.`,
          'joyful'
        );
      } else if (c.age === 5 && (c.job === 'Bé tập đi' || c.job === 'Em bé sơ sinh')) {
        c.job = 'Học sinh';
        c.wealth = 12;
        recordLifeMilestone(
          world,
          c,
          'coming_of_age',
          'Ngày đầu đến Trường Học Rừng',
          `Bé ${c.name} bước sang tuổi ${c.age}, chính thức khoác cặp đến Trường Học Rừng kết bạn và khám phá thiên nhiên.`,
          'excited'
        );
        world.logs.unshift(
          makeLog(
            world.day,
            world.minuteOfDay,
            'life',
            `Bé ${c.name} (${c.age} tuổi) lần đầu tung tăng tới Trường Học Rừng!`
          )
        );
      }
      const newStage = getLifeStage(c.age);
      if (newStage !== c.stage) {
        c.stage = newStage;
        if (newStage === 'Thanh niên') {
          c.job = JOBS[Math.floor(Math.random() * JOBS.length)];
          world.logs.unshift(
            makeLog(
              world.day,
              world.minuteOfDay,
              'life',
              `${c.name} tròn ${c.age} tuổi, bước vào tuổi Thanh niên, có quyền bỏ phiếu tự do và chọn nghề ${c.job}.`
            )
          );
          addMemory(c, `Tốt nghiệp Trường Học Rừng và tự chọn nghề ${c.job}.`);
          recordLifeMilestone(
            world,
            c,
            'coming_of_age',
            `Tuổi Thanh niên & chọn nghề ${c.job}`,
            `Tốt nghiệp Trường Học Rừng ở tuổi ${c.age}, lần đầu cầm lá phiếu công dân tự do và chọn theo đuổi con đường ${c.job.toLowerCase()}.`,
            'excited'
          );
          setCitizenEmotion(
            c,
            'excited',
            `Chính thức bước vào tuổi Thanh niên và chọn nghề ${c.job}!`,
            94,
            world.day * 1440 + world.minuteOfDay
          );
          writeDiaryEntry(
            world,
            c,
            'achievement',
            `Ngày trưởng thành & tự chọn nghề ${c.job}`,
            `Hôm nay mình tròn ${c.age} tuổi, chính thức tốt nghiệp Trường Học Rừng, đủ tuổi cầm lá phiếu công dân và tự quyết định theo đuổi nghề ${c.job}.`
          );
        } else if (newStage === 'Trưởng thành') {
          c.wealth = Math.min(160, (c.wealth ?? 50) + 12);
          c.economicTier = getEconomicTier(c.wealth);
          c.lawCompliance = Math.min(100, c.lawCompliance + 4);
          recordLifeMilestone(
            world,
            c,
            'career',
            'Bước vào độ tuổi Trưởng thành vững vàng',
            `Tròn ${c.age} tuổi với tay nghề ${c.job.toLowerCase()} chín chắn, sẵn sàng gánh vác gia đình và trách nhiệm cộng đồng tại thung lũng.`,
            'joyful'
          );
          setCitizenEmotion(
            c,
            'joyful',
            `Vững vàng bước sang tuổi Trưởng thành (${c.age} tuổi) với nhiều kinh nghiệm sống.`,
            86,
            world.day * 1440 + world.minuteOfDay
          );
          world.logs.unshift(
            makeLog(
              world.day,
              world.minuteOfDay,
              'life',
              `${c.name} tròn ${c.age} tuổi, chính thức bước vào độ tuổi Trưởng thành chững chạc với nghề ${c.job}.`
            )
          );
        } else if (newStage === 'Cao tuổi') {
          c.job = 'Cố vấn làng';
          recordLifeMilestone(
            world,
            c,
            'civic',
            'Bước vào tuổi Cao tuổi, trở thành Cố vấn làng',
            `Ở tuổi ${c.age}, mái tóc đã điểm bạc, khép lại những năm tháng lao động miệt mài để truyền lại kinh nghiệm và chuyện xưa cho lớp trẻ thung lũng.`,
            'peaceful'
          );
          setCitizenEmotion(
            c,
            'peaceful',
            `Mỉm cười đón tuổi cao niên (${c.age} tuổi) bên con cháu và hàng xóm.`,
            84,
            world.day * 1440 + world.minuteOfDay
          );
          writeDiaryEntry(
            world,
            c,
            'milestone',
            `Bước sang tuổi ${c.age} an nhiên`,
            `Tóc đã ngả bạc và bước chân chậm lại, nhưng nhìn thung lũng ngày một xanh tươi cùng lớp trẻ lớn lên khiến lòng mình thấy thật mãn nguyện.`
          );
          world.logs.unshift(
            makeLog(
              world.day,
              world.minuteOfDay,
              'life',
              `${c.name} tròn ${c.age} tuổi, bước vào nhóm Cao tuổi và trở thành Cố vấn truyền cảm hứng cho thế hệ trẻ.`
            )
          );
        }
      }
    }

    // Daily community economy (babies under 5 don't earn/spend currency)
    if (c.age < 5) {
      c.wealth = 0;
      c.economicTier = 'Đủ đầy';
    } else {
      if (typeof c.wealth !== 'number') c.wealth = 50;
      const ambBonus = Math.round(((c.traits?.ambition ?? 50) - 50) * 0.06);
      const baseIncome =
        c.stage === 'Trẻ em'
          ? 4
          : c.stage === 'Cao tuổi'
            ? 7
            : c.job === 'Thương nhân' || c.job === 'Nhà sáng chế'
              ? 14 + ambBonus
              : 11 + ambBonus;
      const dailyUpkeep = c.stage === 'Trẻ em' ? 3 : 8;
      const marketVariance = Math.floor(Math.random() * 7) - 3;
      c.wealth = Math.max(0, Math.min(160, c.wealth + baseIncome - dailyUpkeep + marketVariance));
      c.economicTier = getEconomicTier(c.wealth);
    }

    // Grief healing cycle
    if ((c.griefTimer ?? 0) > 0) {
      c.griefTimer -= 1;
      if (c.griefTimer === 0) {
        c.emotionalNote = 'Lòng đã dịu lại, luôn trân trọng những kỷ niệm đẹp về người cũ.';
      }
    } else if (Math.random() < 0.085) {
      // Natural everyday joys, lucky breaks, and small misfortunes
      if (Math.random() < 0.65) {
        const lucky = LUCKY_MOMENTS[Math.floor(Math.random() * LUCKY_MOMENTS.length)];
        c.wealth = Math.max(0, Math.min(160, c.wealth + lucky.wealthDelta));
        c.economicTier = getEconomicTier(c.wealth);
        c.mood = Math.min(100, c.mood + lucky.moodDelta);
        c.emotionalNote = lucky.note;
        addMemory(c, lucky.memory);
        writeDiaryEntry(
          world,
          c,
          'achievement',
          'Một ngày đầy thành tựu & may mắn',
          `${lucky.memory} Lòng mình thấy phấn chấn hẳn lên, có thêm động lực để đóng góp nhiều hơn cho thung lũng.`
        );
      } else {
        const mishap = MISFORTUNE_MOMENTS[Math.floor(Math.random() * MISFORTUNE_MOMENTS.length)];
        c.wealth = Math.max(0, Math.min(160, c.wealth + mishap.wealthDelta));
        c.economicTier = getEconomicTier(c.wealth);
        c.mood = Math.max(20, c.mood + mishap.moodDelta);
        c.emotionalNote = mishap.note;
        addMemory(c, mishap.memory);
        writeDiaryEntry(
          world,
          c,
          'setback',
          'Chút trắc trở trong ngày',
          `${mishap.memory} Tuy có hơi tiếc và mệt một chút, nhưng mình tin ngày mai trời lại sáng và mình sẽ làm tốt hơn.`
        );
      }
    }

    const sickChance = herbalLaw ? 0.02 : 0.04;
    if (!c.isSick && (world.weather === 'rain' || world.weather === 'snow') && Math.random() < sickChance) {
      c.isSick = true;
      c.health = 66;
      world.logs.unshift(
        makeLog(
          world.day,
          world.minuteOfDay,
          'life',
          `${c.name} bị cảm lạnh do thời tiết và tự tìm đến Trạm Y Tế Thảo Mộc.`
        )
      );
      addMemory(c, 'Bị cảm nhẹ và được chăm sóc tận tình tại Trạm Y Tế.');
      writeDiaryEntry(
        world,
        c,
        'setback',
        'Cơn cảm lạnh bất ngờ',
        `Thời tiết trở lạnh làm mình hơi mệt và sốt nhẹ. Mình đã tự ghé Trạm Y Tế Thảo Mộc uống bát trà gừng nóng, mong sớm khỏe lại để tiếp tục công việc.`
      );
    }

    // Natural relationship evolution: heal breakup, dating -> marriage, or real breakup/divorce!
    if (!c.relationshipStatus) {
      c.relationshipStatus = c.partnerId ? 'Đã kết hôn' : 'Độc thân';
    }
    if (c.relationshipStatus === 'Vừa chia tay' && !c.partnerId && Math.random() < 0.35) {
      c.relationshipStatus = 'Độc thân';
      c.dramaNote = 'Đã nguôi ngoai chuyện tình cũ và sẵn sàng đón nhận niềm vui mới.';
    }
    if (c.partnerId) {
      const partner = world.citizens.find((p) => p.id === c.partnerId);
      if (partner && c.id < partner.id) {
        const compat = computeValueCompatibility(c, partner);
        const affinity = c.relationships?.[partner.id] ?? 32;

        if (c.relationshipStatus === 'Đang hẹn hò') {
          if ((affinity >= 46 || compat > 0.1) && Math.random() < 0.28) {
            // Wedding!
            c.relationshipStatus = 'Đã kết hôn';
            partner.relationshipStatus = 'Đã kết hôn';
            c.marriageDay = world.day;
            partner.marriageDay = world.day;
            partner.homeName = c.homeName;
            const wedRecordA: FamilyMarriageRecord = {
              id: `mh-${world.day}-${c.id}-${partner.id}`,
              partnerId: partner.id,
              partnerName: partner.name,
              status: 'married',
              marriedDay: world.day,
              endedDay: null,
              note: `Kết hôn dưới tán hoa Quảng Trường, chung sống tại ${c.homeName}.`,
            };
            const wedRecordB: FamilyMarriageRecord = {
              id: `mh-${world.day}-${partner.id}-${c.id}`,
              partnerId: c.id,
              partnerName: c.name,
              status: 'married',
              marriedDay: world.day,
              endedDay: null,
              note: `Kết hôn dưới tán hoa Quảng Trường, chung sống tại ${c.homeName}.`,
            };
            c.marriageHistory.unshift(wedRecordA);
            partner.marriageHistory.unshift(wedRecordB);
            adjustAffinity(c, partner, 24, world.day);
            c.mood = Math.min(100, c.mood + 16);
            partner.mood = Math.min(100, partner.mood + 16);
            c.emotionalNote = `Hạnh phúc vỡ òa trong ngày cưới cùng ${partner.name}!`;
            partner.emotionalNote = `Hạnh phúc vỡ òa trong ngày cưới cùng ${c.name}!`;
            setCitizenEmotion(
              c,
              'in_love',
              `Hạnh phúc vỡ òa trong lễ cưới ấm cúng bên ${partner.name}!`,
              98,
              world.day * 1440 + world.minuteOfDay
            );
            setCitizenEmotion(
              partner,
              'in_love',
              `Hạnh phúc vỡ òa trong lễ cưới ấm cúng bên ${c.name}!`,
              98,
              world.day * 1440 + world.minuteOfDay
            );
            recordLifeMilestone(
              world,
              c,
              'love',
              `Kết hôn cùng ${partner.name}`,
              `Tổ chức lễ cưới ấm áp dưới tán hoa Quảng Trường và cùng ${partner.name} dựng xây mái ấm chung tại ${c.homeName}.`,
              'in_love'
            );
            recordLifeMilestone(
              world,
              partner,
              'love',
              `Kết hôn cùng ${c.name}`,
              `Tổ chức lễ cưới ấm áp dưới tán hoa Quảng Trường và chuyển về chung sống hạnh phúc cùng ${c.name} tại ${c.homeName}.`,
              'in_love'
            );
            c.dramaNote = `Vừa tổ chức lễ cưới ấm cúng bên Quảng Trường cùng ${partner.name}.`;
            partner.dramaNote = `Vừa tổ chức lễ cưới ấm cúng bên Quảng Trường cùng ${c.name}.`;
            addMemory(c, `Chính thức kết hôn cùng ${partner.name} và về chung một mái nhà (${c.homeName}).`);
            addMemory(partner, `Chính thức kết hôn cùng ${c.name} và về chung một mái nhà (${c.homeName}).`);
            writeDiaryEntry(
              world,
              c,
              'love',
              `Ngày cưới hạnh phúc bên ${partner.name}`,
              `Hôm nay là ngày đẹp nhất đời mình! Dưới tán hoa Quảng Trường đầy tiếng hát và lời chúc phúc của bà con, mình và ${partner.name} đã chính thức nên duyên vợ chồng và về chung tổ ấm ${c.homeName}.`
            );
            writeDiaryEntry(
              world,
              partner,
              'love',
              `Nên duyên vợ chồng cùng ${c.name}`,
              `Trái tim mình vẫn còn đập rộn ràng sau lễ cưới ấm cúng hôm nay. Cảm ơn ${c.name} đã nắm tay mình bước vào chặng đường mới tại ${c.homeName}.`
            );
            pushSocialEvent(world, {
              kind: 'marriage',
              title: `Lễ cưới của ${c.name} & ${partner.name}`,
              detail: `Hai cư dân chính thức kết hôn dưới tán hoa Quảng Trường và chuyển về chung sống tại ${c.homeName}.`,
              citizenIds: [c.id, partner.id],
            });
            world.logs.unshift(
              makeLog(
                world.day,
                world.minuteOfDay,
                'social',
                `Lễ cưới rộn ràng! ${c.name} và ${partner.name} chính thức kết hôn và chuyển về chung sống tại ${c.homeName}.`
              )
            );
          } else if ((affinity < 16 || compat < -0.18 || c.mood < 64 || partner.mood < 64) && Math.random() < 0.22) {
            // Dating breakup!
            c.partnerId = null;
            partner.partnerId = null;
            c.relationshipStatus = 'Vừa chia tay';
            partner.relationshipStatus = 'Vừa chia tay';
            c.exPartnerName = partner.name;
            partner.exPartnerName = c.name;
            adjustAffinity(c, partner, -32, world.day);
            c.mood = Math.max(25, c.mood - 14);
            partner.mood = Math.max(25, partner.mood - 14);
            c.emotionalNote = `Hơi chạnh lòng sau khi chia tay ${partner.name}.`;
            partner.emotionalNote = `Cần thời gian bình tĩnh lại sau khi chia tay ${c.name}.`;
            setCitizenEmotion(
              c,
              'sad',
              `Lòng trống trải sau khi khép lại chuyện tình với ${partner.name}.`,
              88,
              world.day * 1440 + world.minuteOfDay
            );
            setCitizenEmotion(
              partner,
              'sad',
              `Chạnh lòng sau khi chia tay ${c.name}, cần thời gian bình tâm.`,
              88,
              world.day * 1440 + world.minuteOfDay
            );
            recordLifeMilestone(
              world,
              c,
              'hardship',
              `Khép lại mối tình với ${partner.name}`,
              `Cả hai thẳng thắn trò chuyện và chọn dừng bước vì khác biệt lối sống, giữ lại kỷ niệm đẹp cho nhau.`,
              'sad'
            );
            recordLifeMilestone(
              world,
              partner,
              'hardship',
              `Khép lại mối tình với ${c.name}`,
              `Quyết định chia tay trong êm đẹp do khác biệt dự định tương lai, dành thời gian lắng nghe lại chính mình.`,
              'sad'
            );
            c.dramaNote = `Vừa chia tay ${partner.name} vì khác biệt lối sống và dự định tương lai.`;
            partner.dramaNote = `Vừa chia tay ${c.name} trong êm đẹp nhưng cả làng đều bàn tán tiếc nuối.`;
            addMemory(c, `Quyết định chia tay ${partner.name} do không còn chung tiếng nói.`);
            addMemory(partner, `Quyết định chia tay ${c.name} do khác biệt quan điểm sống.`);
            writeDiaryEntry(
              world,
              c,
              'setback',
              `Khép lại chuyện tình với ${partner.name}`,
              `Mình và ${partner.name} vừa ngồi nói chuyện thẳng thắn và quyết định dừng lại. Tuy lòng còn trống trải, nhưng cả hai hiểu rằng mỗi người có một lý tưởng sống riêng.`
            );
            writeDiaryEntry(
              world,
              partner,
              'setback',
              `Một chút chạnh lòng khi chia tay ${c.name}`,
              `Hôm nay mình chia tay ${c.name}. Mình sẽ dành ít ngày đi dạo bên bờ sông để bình tâm và chăm sóc bản thân thật tốt.`
            );
            pushSocialEvent(world, {
              kind: 'breakup',
              title: `${c.name} & ${partner.name} chia tay`,
              detail: `Cả hai quyết định dừng hẹn hò sau nhiều khác biệt về lối sống và dự định tương lai.`,
              citizenIds: [c.id, partner.id],
            });
            world.logs.unshift(
              makeLog(
                world.day,
                world.minuteOfDay,
                'social',
                `Chuyện tình cảm: ${c.name} và ${partner.name} quyết định chia tay sau nhiều lần bất đồng quan điểm.`
              )
            );
          }
        } else if (
          c.relationshipStatus === 'Đã kết hôn' &&
          (affinity < 8 || compat < -0.35 || (c.mood < 58 && partner.mood < 58)) &&
          Math.random() < 0.08
        ) {
          // Rare realistic marriage divorce/separation
          c.partnerId = null;
          partner.partnerId = null;
          c.relationshipStatus = 'Vừa chia tay';
          partner.relationshipStatus = 'Vừa chia tay';
          const prevMarDay = c.marriageDay ?? 1;
          c.marriageDay = null;
          partner.marriageDay = null;
          c.exPartnerName = partner.name;
          partner.exPartnerName = c.name;
          const activeRecA = c.marriageHistory.find(
            (r) => r.partnerId === partner.id && r.status === 'married'
          );
          if (activeRecA) {
            activeRecA.status = 'divorced';
            activeRecA.endedDay = world.day;
            activeRecA.note = 'Ly hôn văn minh do khác biệt quan điểm sống.';
          } else {
            c.marriageHistory.unshift({
              id: `mh-div-${world.day}-${c.id}-${partner.id}`,
              partnerId: partner.id,
              partnerName: partner.name,
              status: 'divorced',
              marriedDay: prevMarDay,
              endedDay: world.day,
              note: 'Ly hôn văn minh do khác biệt quan điểm sống.',
            });
          }
          const activeRecB = partner.marriageHistory.find(
            (r) => r.partnerId === c.id && r.status === 'married'
          );
          if (activeRecB) {
            activeRecB.status = 'divorced';
            activeRecB.endedDay = world.day;
            activeRecB.note = 'Ly hôn văn minh dưới sự lắng nghe của Người Hòa Giải.';
          } else {
            partner.marriageHistory.unshift({
              id: `mh-div-${world.day}-${partner.id}-${c.id}`,
              partnerId: c.id,
              partnerName: c.name,
              status: 'divorced',
              marriedDay: prevMarDay,
              endedDay: world.day,
              note: 'Ly hôn văn minh dưới sự lắng nghe của Người Hòa Giải.',
            });
          }
          adjustAffinity(c, partner, -38, world.day);
          c.mood = Math.max(22, c.mood - 16);
          partner.mood = Math.max(22, partner.mood - 16);
          setCitizenEmotion(
            c,
            'sad',
            `Buồn lắng khi khép lại cuộc hôn nhân cùng ${partner.name}.`,
            90,
            world.day * 1440 + world.minuteOfDay
          );
          setCitizenEmotion(
            partner,
            'sad',
            `Bắt đầu chương mới với nhiều trăn trở sau ly hôn cùng ${c.name}.`,
            90,
            world.day * 1440 + world.minuteOfDay
          );
          recordLifeMilestone(
            world,
            c,
            'hardship',
            `Ly hôn văn minh với ${partner.name}`,
            `Sau nhiều bất đồng không thể dung hòa, cả hai chọn chia tay trong sự tôn trọng dưới sự lắng nghe của Người Hòa Giải.`,
            'sad'
          );
          recordLifeMilestone(
            world,
            partner,
            'hardship',
            `Ly hôn văn minh với ${c.name}`,
            `Khép lại chặng đường hôn nhân với ${c.name} trong hòa khí để cả hai tìm thấy sự bình yên riêng.`,
            'sad'
          );
          c.dramaNote = `Vừa ly hôn trong văn minh với ${partner.name} sau thời gian dài rạn nứt.`;
          partner.dramaNote = `Vừa chia tay ${c.name}, Người Hòa Giải đã giúp hai bên giữ hòa khí.`;
          addMemory(c, `Khép lại cuộc hôn nhân với ${partner.name}, cả hai chọn tôn trọng lối đi riêng.`);
          addMemory(partner, `Khép lại cuộc hôn nhân với ${c.name} và bắt đầu chương mới.`);
          writeDiaryEntry(
            world,
            c,
            'setback',
            `Quyết định ly hôn văn minh với ${partner.name}`,
            `Cuộc hôn nhân giữa mình và ${partner.name} đã khép lại trong sự lắng nghe và tôn trọng lẫn nhau. Cảm ơn những năm tháng đã qua, chúc cả hai đều tìm thấy sự an yên.`
          );
          writeDiaryEntry(
            world,
            partner,
            'setback',
            `Bắt đầu chương mới sau ly hôn`,
            `Hôm nay mình và ${c.name} chọn đi hai con đường riêng. Dẫu buồn nhưng mình vẫn trân trọng những kỷ niệm cũ và sự chia sẻ chân thành của bà con trong làng.`
          );
          pushSocialEvent(world, {
            kind: 'breakup',
            title: `Rạn nứt hôn nhân: ${c.name} & ${partner.name}`,
            detail: `Sau nhiều bất đồng không thể dung hòa, cả hai chọn chia tay văn minh dưới sự lắng nghe của Người Hòa Giải.`,
            citizenIds: [c.id, partner.id],
          });
          world.logs.unshift(
            makeLog(
              world.day,
              world.minuteOfDay,
              'social',
              `Rạn nứt hôn nhân: ${c.name} và ${partner.name} quyết định chia tay sau nhiều bất đồng, khiến hàng xóm không khỏi bàn tán.`
            )
          );
        }
      }
    }

    // Births (only married couples!)
    if (
      c.partnerId &&
      c.relationshipStatus === 'Đã kết hôn' &&
      c.age >= 22 &&
      c.age <= 45 &&
      world.citizens.length < 28 &&
      Math.random() < 0.08
    ) {
      const partner = world.citizens.find((p) => p.id === c.partnerId);
      if (partner && c.id < partner.id) {
        const existingSiblingIds = Array.from(
          new Set([...(c.childrenIds || []), ...(partner.childrenIds || [])])
        );
        const baby = createCitizenInternal(world.nextCitizenId++, {
          birthDay: world.day,
          age: 0,
          parents: [c.name, partner.name],
          parentIds: [c.id, partner.id],
          siblingIds: existingSiblingIds,
          homeName: c.homeName,
          memories: [
            `Chào đời ngày ${world.day} trong vòng tay yêu thương của ${c.name} và ${partner.name}.`,
          ],
          milestones: [
            {
              id: `ms-birth-${world.day}-${c.id}-${partner.id}`,
              day: world.day,
              ageAtEvent: 0,
              season: SEASONS[world.seasonIndex % SEASONS.length] || 'Xuân',
              category: 'origin',
              title: 'Cất tiếng khóc chào đời tại thung lũng',
              detail: `Chào đời khỏe mạnh ngày ${world.day} trong niềm hạnh phúc ngập tràn của cha mẹ ${c.name} & ${partner.name} tại ${c.homeName}.`,
              emotionTag: 'joyful',
            },
          ],
        });
        world.citizens.push(baby);
        c.childrenIds.push(baby.id);
        partner.childrenIds.push(baby.id);
        // Symmetrically update siblingIds on all existing brothers & sisters
        for (const sibId of existingSiblingIds) {
          const sib = world.citizens.find((s) => s.id === sibId);
          if (sib) {
            if (!Array.isArray(sib.siblingIds)) sib.siblingIds = [];
            if (!sib.siblingIds.includes(baby.id)) sib.siblingIds.push(baby.id);
          }
        }
        setCitizenEmotion(
          c,
          'joyful',
          `Vỡ òa hạnh phúc đón bé ${baby.name} chào đời!`,
          99,
          world.day * 1440 + world.minuteOfDay
        );
        setCitizenEmotion(
          partner,
          'joyful',
          `Vỡ òa hạnh phúc đón bé ${baby.name} chào đời!`,
          99,
          world.day * 1440 + world.minuteOfDay
        );
        recordLifeMilestone(
          world,
          c,
          'family',
          `Đón con nhỏ ${baby.name} chào đời`,
          `Ngôi nhà ${c.homeName} ngập tràn tiếng cười khi bé ${baby.name} chào đời khỏe mạnh trong lời chúc phúc của cả thung lũng.`,
          'joyful'
        );
        recordLifeMilestone(
          world,
          partner,
          'family',
          `Đón con nhỏ ${baby.name} chào đời`,
          `Khoảnh khắc thiêng liêng đón bé ${baby.name} đến với thế giới cùng ${c.name} tại ${c.homeName}.`,
          'joyful'
        );
        world.logs.unshift(
          makeLog(
            world.day,
            world.minuteOfDay,
            'life',
            `Tin vui! Gia đình ${c.name} & ${partner.name} đón chào thành viên mới bé ${baby.name}.`
          )
        );
        addMemory(c, `Hạnh phúc đón bé ${baby.name} chào đời.`);
        addMemory(partner, `Hạnh phúc đón bé ${baby.name} chào đời.`);
        writeDiaryEntry(
          world,
          c,
          'milestone',
          `Đón thiên thần nhỏ ${baby.name} chào đời`,
          `Cả ngôi nhà ${c.homeName} hôm nay ngập tràn tiếng cười! Bé ${baby.name} đã chào đời khỏe mạnh. Mình và ${partner.name} sẽ nuôi dạy con lớn lên thật tự do và nhân ái.`
        );
        writeDiaryEntry(
          world,
          partner,
          'milestone',
          `Niềm hạnh phúc mang tên bé ${baby.name}`,
          `Được bế bé ${baby.name} trên tay là khoảnh khắc kỳ diệu nhất đời mình. Hàng xóm ai cũng mang bánh mật và hoa tươi sang chúc mừng gia đình.`
        );
      }
    }

    // Peaceful elder passing — archive into deceasedAncestors so the Family Tree preserves every generation!
    if (c.age > 78 && Math.random() < (c.age - 76) * 0.06 && world.citizens.length > 8) {
      const departedName = c.name;
      const vacatedOffice = c.civicOffice;
      const partnerId = c.partnerId;
      const childrenIds = [...c.childrenIds];
      const ancestorRecord: DeceasedAncestor = {
        id: c.id,
        name: c.name,
        birthDay: c.birthDay,
        ageAtPassing: c.age,
        passedDay: world.day,
        job: c.job,
        parents: [...c.parents],
        parentIds: [...c.parentIds],
        siblingIds: [...(c.siblingIds || [])],
        childrenIds: [...c.childrenIds],
        marriageHistory: [...c.marriageHistory],
      };
      world.deceasedAncestors.unshift(ancestorRecord);
      if (world.deceasedAncestors.length > 48) {
        world.deceasedAncestors.length = 48;
      }
      world.logs.unshift(
        makeLog(
          world.day,
          world.minuteOfDay,
          'life',
          `Cụ ${departedName} (${c.age} tuổi) đã khép lại hành trình trọn vẹn và ra đi thanh thản giữa vườn hoa. Cả thung lũng lặng lẽ tưởng nhớ.`
        )
      );
      world.citizens.splice(i, 1);

      const mourners = new Set<number>();
      if (partnerId) {
        const survivingPartner = world.citizens.find((p) => p.id === partnerId);
        if (survivingPartner) {
          survivingPartner.partnerId = null;
          survivingPartner.relationshipStatus = 'Độc thân';
          const widRec = survivingPartner.marriageHistory.find(
            (r) => r.partnerId === c.id && r.status === 'married'
          );
          if (widRec) {
            widRec.status = 'widowed';
            widRec.endedDay = world.day;
            widRec.note = `Trọn nghĩa phu thê cho tới ngày cụ ${departedName} ra đi thanh thản.`;
          }
          mourners.add(survivingPartner.id);
        }
      }
      childrenIds.forEach((cid) => mourners.add(cid));
      // 3 close neighbors also grieve the departed elder
      for (const n of world.citizens) {
        if (mourners.size >= 5) break;
        if (!mourners.has(n.id)) mourners.add(n.id);
      }
      for (const m of world.citizens) {
        if (mourners.has(m.id)) {
          m.griefTimer = 5;
          m.mood = Math.max(24, m.mood - 18);
          m.emotionalNote = `Đang thương tiếc cụ ${departedName} vừa ra đi.`;
          setCitizenEmotion(
            m,
            'grieving',
            `Đang thương tiếc cụ ${departedName} vừa ra đi thanh thản.`,
            95,
            world.day * 1440 + world.minuteOfDay
          );
          recordLifeMilestone(
            world,
            m,
            'hardship',
            `Tiễn biệt cụ ${departedName}`,
            `Lặng lẽ đặt nhành hoa bên bờ sông tiễn đưa cụ ${departedName} sau một đời trọn vẹn, mãi ghi nhớ những câu chuyện xưa của cụ.`,
            'grieving'
          );
          addMemory(m, `Tiễn biệt và thầm tưởng nhớ cụ ${departedName} bên bờ sông.`);
          writeDiaryEntry(
            world,
            m,
            'setback',
            `Tiễn biệt cụ ${departedName}`,
            `Chiều nay thung lũng lặng gió để tiễn đưa cụ ${departedName} về với đất trời. Mình sẽ mãi nhớ nụ cười hiền hậu và những câu chuyện xưa cụ hay kể bên hiên nhà.`
          );
        }
      }

      if (vacatedOffice) {
        // Assign an interim acting official from living citizens until the special election finishes
        const interim =
          world.citizens.find((cit) => cit.age >= 20 && cit.civicOffice === null) ||
          world.citizens.find((cit) => cit.age >= 15);
        if (interim) {
          const vMeta = OFFICE_META[vacatedOffice];
          interim.civicOffice = vacatedOffice;
          world.government[vacatedOffice] = {
            officeId: vacatedOffice,
            officeTitle: vMeta.title,
            citizenId: interim.id,
            citizenName: interim.name,
            electedDay: world.day,
            voteShare: 60,
            currentDuty: `Tạm quyền: ${vMeta.dutySummary}`,
          };
        }
        world.nextElectionRound += 1;
        world.citizens.forEach((cit) => {
          cit.hasVotedCurrentRound = false;
        });
        world.currentElection = buildNextElectionSession(world, vacatedOffice);
        world.logs.unshift(
          makeLog(
            world.day,
            world.minuteOfDay,
            'government',
            `Cư dân mở cuộc bầu cử bổ sung ${OFFICE_META[vacatedOffice].title} để tiếp nối trách nhiệm cộng đồng.`
          )
        );
        pushCivicNotification(world, {
          kind: 'government',
          title: `Bầu cử bổ sung ${OFFICE_META[vacatedOffice].shortTitle}`,
          message: `Thung lũng mở kỳ bầu cử mới để chọn ${OFFICE_META[vacatedOffice].title} kế nhiệm.`,
          targetTab: 'ballot',
        });
      }
    }
  }

  onCivilizationNewDay(world, buildCivHooks(world));

  if (world.logs.length > 60) {
    world.logs.length = 60;
  }

  recordStatsSample(world);
}

function buildCivHooks(world: WorldState): CivEventHooks {
  return {
    pushLog: (category, text) => {
      world.logs.unshift(makeLog(world.day, world.minuteOfDay, category, text));
      if (world.logs.length > 60) world.logs.length = 60;
    },
    pushNotify: (payload) => {
      pushCivicNotification(world, payload);
    },
  };
}

export function stepSimulation(world: WorldState, dt: number) {
  if ((world.fireworksTimer ?? 0) > 0) {
    world.fireworksTimer = Math.max(0, (world.fireworksTimer ?? 0) - Math.min(0.1, dt));
  }
  if (world.speed === 0) return;
  const simDt = Math.min(0.25, dt) * world.speed;

  const prevMinute = world.minuteOfDay;
  world.minuteOfDay += simDt * 12;
  if (world.minuteOfDay >= 1440) {
    world.minuteOfDay -= 1440;
    onNewDay(world);
  }

  // Gentle organic weather transitions every 6 in-game hours
  if (Math.floor(prevMinute / 360) !== Math.floor(world.minuteOfDay / 360)) {
    const r = Math.random();
    if (SEASONS[world.seasonIndex] === 'Đông') {
      world.weather = r < 0.56 ? 'snow' : r < 0.78 ? 'fog' : 'sunny';
    } else if (SEASONS[world.seasonIndex] === 'Thu') {
      world.weather = r < 0.55 ? 'sunny' : r < 0.8 ? 'fog' : 'rain';
    } else {
      world.weather = r < 0.64 ? 'sunny' : r < 0.84 ? 'rain' : 'fog';
    }
  }

  // Snow accumulation / melting
  if (world.weather === 'snow') {
    world.snowCover = Math.min(1, world.snowCover + simDt * 0.035);
  } else {
    world.snowCover = Math.max(0, world.snowCover - simDt * 0.025);
  }

  // Resource generation influenced by inventions & democratically enacted laws
  const farmBonus = (world.inventions[0].unlocked ? 1.25 : 1.0) * (hasLaw(world, 'river_orchard') ? 1.2 : 1.0);
  const labBonus = hasLaw(world, 'youth_apprenticeship') ? 1.3 : 1.0;
  const windBonus = world.inventions[3].unlocked ? 0.5 : 0;

  world.foodStock = Math.min(999, world.foodStock + (0.28 * farmBonus + windBonus) * simDt);
  world.knowledgePoints += (0.22 * labBonus + windBonus * 0.4) * simDt;

  // Civilization Evolution & Resource Extraction tick
  stepCivilization(world, simDt * 12, dt, buildCivHooks(world));

  const plaza = LANDMARKS.find((l) => l.id === 'plaza')!;
  const clinic = LANDMARKS.find((l) => l.id === 'clinic')!;

  let complianceSum = 0;
  let moodSum = 0;

  for (let i = 0; i < world.citizens.length; i++) {
    const c = world.citizens[i];
    const distToGoal = Math.hypot(c.targetGx - c.gx, c.targetGy - c.gy);
    // Arrive-and-finish rhythm: stay committed while walking to destination, then spend real time doing the activity!
    const timerRate = distToGoal < 0.85 ? 1.0 : 0.24;
    c.decisionTimer -= simDt * timerRate;
    c.chatCooldown -= simDt;
    if (c.speechTimer > 0) c.speechTimer = Math.max(0, c.speechTimer - dt);
    if (c.petPlayTimer > 0) c.petPlayTimer = Math.max(0, c.petPlayTimer - dt);

    c.hunger = Math.max(12, c.hunger - 0.3 * simDt);
    c.energy = Math.max(18, c.energy - 0.22 * simDt);

    // Healing at Clinic
    if (c.isSick && Math.hypot(c.gx - clinic.gx, c.gy - clinic.gy) < 2.2) {
      const healRate = world.inventions[2].unlocked ? 15 : 8;
      c.health = Math.min(100, c.health + healRate * simDt);
      if (c.health >= 100) {
        c.isSick = false;
        recordSpeech(world, c, 'Cảm ơn thầy thuốc, mình khỏe hẳn rồi!', 4.0);
        addMemory(c, 'Được chữa khỏi bệnh tại Trạm Y Tế Thảo Mộc.');
        setCitizenEmotion(
          c,
          'peaceful',
          'Nhẹ nhõm và khỏe khoắn trở lại sau khi khỏi bệnh tại Trạm Y Tế.',
          86,
          world.day * 1440 + world.minuteOfDay
        );
        recordLifeMilestone(
          world,
          c,
          'hardship',
          'Vượt qua cơn bệnh tại Trạm Y Tế Thảo Mộc',
          'Được chăm sóc tận tình bằng thảo dược ấm áp cho tới khi bình phục hoàn toàn, thêm trân quý sức khỏe mỗi ngày.',
          'peaceful'
        );
      }
    }

    // Cast ballot when arriving at the Council Plaza!
    if (
      !c.hasVotedCurrentRound &&
      c.age >= 15 &&
      Math.hypot(c.gx - plaza.gx, c.gy - plaza.gy) < 2.3
    ) {
      castFreeWillBallot(c, world);
    }

    if (c.decisionTimer <= 0) {
      decideFreeWillAction(c, world);
      recordCitizenActivity(world, c);
      c.emotion = computeCitizenEmotion(c, world);
      c.decisionTimer = 8.5 + Math.random() * 7.5;
    } else if (
      !c.emotion ||
      Math.floor(prevMinute / 20) !== Math.floor(world.minuteOfDay / 20)
    ) {
      // Smoothly evolve emotion every 20 in-game minutes in response to weather, energy, mood, and surroundings
      c.emotion = computeCitizenEmotion(c, world);
    }

    // Smooth movement toward autonomous destination — route across Wooden Footbridge (9.7, 7.6) instead of wading through the river!
    const riverSideOf = (gx: number, gy: number) => {
      // Piecewise linear centerline matching RIVER_CONTROL_WORLD in grid space
      const riverX =
        gy < 5.5
          ? 8.5 - ((gy - 1.0) / 4.5) * 0.3
          : gy < 9.2
            ? 8.2 + ((gy - 5.5) / 3.7) * 2.6
            : gy < 11.4
              ? 10.8 + ((gy - 9.2) / 2.2) * 3.2
              : 14.0 + ((gy - 11.4) / 1.4) * 3.4;
      return gx - riverX;
    };
    const curSide = riverSideOf(c.gx, c.gy);
    const goalSide = riverSideOf(c.targetGx, c.targetGy);
    const crossingRiver = curSide * goalSide < -0.55;
    const distToBridge = Math.hypot(9.7 - c.gx, 7.6 - c.gy);
    const moveGoalGx = crossingRiver && distToBridge > 0.9 ? 9.7 : c.targetGx;
    const moveGoalGy = crossingRiver && distToBridge > 0.9 ? 7.6 : c.targetGy;

    const dx = moveGoalGx - c.gx;
    const dy = moveGoalGy - c.gy;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.12) {
      const baseSpeed =
        c.age <= 1
          ? 0.35
          : c.age <= 3
            ? 0.62
            : c.stage === 'Trẻ em'
              ? 1.66
              : c.stage === 'Thanh niên'
                ? 1.78
                : c.stage === 'Cao tuổi'
                  ? 0.92
                  : 1.48;
      const moveSpd = baseSpeed * simDt;
      c.gx += (dx / dist) * Math.min(dist, moveSpd);
      c.gy += (dy / dist) * Math.min(dist, moveSpd);
      c.heading = Math.atan2(dx, dy);
    }

    // Complex Social Relationship, Drama & Reconciliation Simulation
    if (c.chatCooldown <= 0) {
      for (let j = i + 1; j < world.citizens.length; j++) {
        const other = world.citizens[j];
        if (other.chatCooldown <= 0 && Math.hypot(c.gx - other.gx, c.gy - other.gy) < 1.35) {
          // Extraversion controls how eagerly a citizen chats vs needs quiet recharge time
          const extA = c.traits?.extraversion ?? 55;
          const extB = other.traits?.extraversion ?? 55;
          c.chatCooldown = Math.max(12, 34 - extA * 0.22) + Math.random() * 14;
          other.chatCooldown = Math.max(12, 34 - extB * 0.22) + Math.random() * 14;

          // Tender age-appropriate guard: infants & toddlers (0-4) never enter adult debates or drama!
          if (c.age <= 4 || other.age <= 4) {
            const baby = c.age <= 4 ? c : other;
            const grownup = c.age <= 4 ? other : c;
            if (grownup.age > 4) {
              recordSpeech(
                world,
                grownup,
                baby.age <= 1
                  ? `Bé ${baby.name} ngoan quá, cười một cái nào!`
                  : `Bé ${baby.name} đi cẩn thận kẻo ngã nhé, giỏi quá!`,
                3.8
              );
              baby.speech = baby.age <= 1 ? 'Bi bô... hihi!' : 'Hihi! Mẹ ơi!';
              baby.speechTimer = 3.5;
              grownup.mood = Math.min(100, grownup.mood + 4);
              baby.mood = Math.min(100, baby.mood + 4);
              adjustAffinity(grownup, baby, 3, world.day, 1);
            }
            break;
          }

          const compat = computeValueCompatibility(c, other);
          const currentAffinity = c.relationships?.[other.id] ?? 0;

          // 1. Mediation & Reconciliation if they were rivals OR if an elected Mediator/Order Chief steps in!
          if (c.rivalId === other.id && (c.mood > 68 || Math.random() < 0.32)) {
            adjustAffinity(c, other, 32, world.day);
            c.rivalId = null;
            other.rivalId = null;
            c.mood = Math.min(100, c.mood + 8);
            other.mood = Math.min(100, other.mood + 8);
            recordSpeech(world, c, `Hôm trước mình hơi nóng tính, uống chén trà làm hòa nhé ${other.name}!`, 4.6);
            other.speech = `Mình cũng vậy, cùng sống một thung lũng nên hiểu nhau hơn!`;
            other.speechTimer = 4.6;
            c.dramaNote = `Đã chủ động bắt tay làm hòa với ${other.name}, xóa bỏ hiềm khích cũ.`;
            other.dramaNote = `Cùng ${c.name} ngồi uống trà giải tỏa mọi bất đồng trước đây.`;
            addMemory(c, `Làm hòa vui vẻ với ${other.name} sau cuộc tranh luận trước đó.`);
            addMemory(other, `Làm hòa vui vẻ với ${c.name} sau cuộc tranh luận trước đó.`);
            pushSocialEvent(world, {
              kind: 'reconcile',
              title: `${c.name} & ${other.name} bắt tay làm hòa`,
              detail: `Hai cư dân ngồi lại lắng nghe nhau bên tách trà nóng, hóa giải xung đột quan điểm trước đây.`,
              citizenIds: [c.id, other.id],
            });
            world.logs.unshift(
              makeLog(
                world.day,
                world.minuteOfDay,
                'social',
                `Hòa giải ấm lòng: ${c.name} và ${other.name} chủ động làm hòa sau bất đồng quan điểm.`
              )
            );
            break;
          }

          if (
            (c.civicOffice === 'order_chief' || c.job === 'Người hòa giải') &&
            other.rivalId !== null &&
            Math.random() < 0.45
          ) {
            const rivalCit = world.citizens.find((r) => r.id === other.rivalId);
            if (rivalCit) {
              adjustAffinity(other, rivalCit, 30, world.day);
              other.rivalId = null;
              rivalCit.rivalId = null;
              recordSpeech(
                world,
                c,
                `Mình đã lắng nghe cả ${other.name} và ${rivalCit.name}, hai bạn đều muốn tốt cho làng mà!`,
                4.8
              );
              other.speech = `Cảm ơn ${c.name} đã giúp tụi mình hiểu nhau hơn!`;
              other.speechTimer = 4.5;
              other.dramaNote = `Được ${c.name} hòa giải thành công mâu thuẫn với ${rivalCit.name}.`;
              rivalCit.dramaNote = `Đã giải tỏa bất đồng với ${other.name} nhờ sự hòa giải của ${c.name}.`;
              pushSocialEvent(world, {
                kind: 'reconcile',
                title: `${c.name} hòa giải giữa ${other.name} & ${rivalCit.name}`,
                detail: `Cuộc trò chuyện chân thành giúp hai bên tôn trọng khác biệt và giữ hòa khí cộng đồng.`,
                citizenIds: [c.id, other.id, rivalCit.id],
              });
              break;
            }
          }

          const hnStats = ensureHumanNature(world);
          hnStats.totalSocialChecks += 1;
          const nowSocialMin = Math.round(world.day * 1440 + world.minuteOfDay);
          const cFlaws = c.flaws || generateHumanFlaws(c.id, c.age);
          const oFlaws = other.flaws || generateHumanFlaws(other.id, other.age);
          c.flaws = cFlaws;
          other.flaws = oFlaws;

          // 1B. Raw Human Nature Social Clashes: Infidelity Discovery / Secret Affair / Violence / Envy / Greed
          let handledHumanFlawEvent = false;

          // (a) Catching a spouse/partner's secret affair!
          if (
            !handledHumanFlawEvent &&
            c.partnerId === other.id &&
            other.affairPartnerId &&
            other.affairPartnerId !== c.id &&
            Math.random() < 0.42
          ) {
            const third = world.citizens.find((x) => x.id === other.affairPartnerId);
            const thirdName = third ? third.name : 'người ngoài';
            handledHumanFlawEvent = true;
            other.affairPartnerId = null;
            if (third && third.affairPartnerId === other.id) third.affairPartnerId = null;
            adjustAffinity(c, other, -45, world.day);
            c.mood = Math.max(15, c.mood - 24);
            other.mood = Math.max(20, other.mood - 15);
            world.harmony = Math.max(30, Math.round(world.harmony - 3));
            setCitizenEmotion(
              c,
              'angry',
              `Phát hiện ${other.name} lén lút ngoại tình với ${thirdName}!`,
              98,
              nowSocialMin
            );
            setCitizenEmotion(
              other,
              'anxious',
              `Bị ${c.name} phát giác chuyện tình vụng trộm với ${thirdName}.`,
              90,
              nowSocialMin
            );
            recordSpeech(world, c, `Sao bạn dám phản bội tôi, lén lút qua lại với ${thirdName}?!`, 5.2);
            other.speech = `Mình sai rồi ${c.name}, xin hãy nghe mình giải thích...`;
            other.speechTimer = 4.8;
            c.dramaNote = `Phát hiện ${other.name} ngoại tình với ${thirdName}, nổi trận lôi đình!`;
            other.dramaNote = `Bị ${c.name} bắt gặp ngoại tình với ${thirdName}, cả làng xôn xao.`;
            recordLifeMilestone(
              world,
              c,
              'hardship',
              `Phát giác ${other.name} ngoại tình`,
              `Cú sốc tinh thần lớn khi phát hiện bạn đời ${other.name} có quan hệ ngoài luồng với ${thirdName}.`,
              'angry'
            );
            pushSocialEvent(world, {
              kind: 'drama',
              title: `Bê bối ngoại tình: ${other.name} bị ${c.name} phát hiện`,
              detail: `${c.name} nổi giận chất vấn ${other.name} giữa làng sau khi phát giác chuyện lén lút với ${thirdName}.`,
              citizenIds: [c.id, other.id],
            });
            world.logs.unshift(
              makeLog(
                world.day,
                world.minuteOfDay,
                'social',
                `Bê bối ngoại tình: ${c.name} phát hiện ${other.name} lén lút qua lại với ${thirdName}.`
              )
            );
            recordHumanNatureIncident(
              world,
              'infidelity',
              other,
              `${other.name} bị ${c.name} phát hiện ngoại tình lén lút với ${thirdName}.`,
              c
            );
          }

          // (b) Secret Infidelity Temptation (married/dating citizen with high lust & restless marriage)
          if (
            !handledHumanFlawEvent &&
            c.age >= 20 &&
            other.age >= 20 &&
            c.partnerId !== null &&
            c.partnerId !== other.id &&
            !c.affairPartnerId &&
            !(c.parentIds || []).includes(other.id) &&
            !(c.childrenIds || []).includes(other.id) &&
            !(c.siblingIds || []).includes(other.id) &&
            cFlaws.lust >= 50 &&
            Math.random() < (cFlaws.lust - 38) * 0.012
          ) {
            handledHumanFlawEvent = true;
            c.affairPartnerId = other.id;
            adjustAffinity(c, other, 16, world.day);
            const spouse = world.citizens.find((s) => s.id === c.partnerId);
            c.dramaNote = `Đang lén lút ngoại tình sau lưng ${spouse ? spouse.name : 'bạn đời'} cùng ${other.name}.`;
            other.dramaNote = `Vướng vào mối quan hệ mập mờ, bí mật với ${c.name}.`;
            recordSpeech(world, c, `Đừng nói cho ${spouse ? spouse.name : 'ai'} biết nhé, tối nay gặp nhau sau đồi...`, 4.6);
            other.speech = `Mạo hiểm thật đấy, nhưng mình sẽ giữ bí mật.`;
            other.speechTimer = 4.4;
            world.harmony = Math.max(35, Math.round(world.harmony - 2));
            pushSocialEvent(world, {
              kind: 'drama',
              title: `Nghi vấn ngoại tình: ${c.name} & ${other.name}`,
              detail: `Vài người thấy ${c.name} lén lút hẹn hò riêng với ${other.name} sau lưng ${spouse ? spouse.name : 'bạn đời'}.`,
              citizenIds: [c.id, other.id],
            });
            recordHumanNatureIncident(
              world,
              'infidelity',
              c,
              `${c.name} lén lút bắt đầu mối quan hệ ngoài luồng với ${other.name} sau lưng ${spouse ? spouse.name : 'bạn đời'}.`,
              other
            );
          }

          // (c) Physical Violence / Brawl (high wrath + conflict/rivalry or provocation)
          if (
            !handledHumanFlawEvent &&
            c.age >= 15 &&
            other.age >= 15 &&
            (cFlaws.wrath >= 58 || oFlaws.wrath >= 58) &&
            (c.rivalId === other.id || currentAffinity < 5 || Math.random() < 0.14) &&
            Math.random() < (Math.max(cFlaws.wrath, oFlaws.wrath) - 42) * 0.0055
          ) {
            handledHumanFlawEvent = true;
            const aggressor = cFlaws.wrath >= oFlaws.wrath ? c : other;
            const victim = aggressor.id === c.id ? other : c;
            adjustAffinity(aggressor, victim, -28, world.day);
            aggressor.rivalId = victim.id;
            victim.rivalId = aggressor.id;
            aggressor.health = Math.max(45, aggressor.health - 6);
            victim.health = Math.max(40, victim.health - 12);
            aggressor.mood = Math.max(20, aggressor.mood - 12);
            victim.mood = Math.max(18, victim.mood - 16);
            aggressor.lawCompliance = Math.max(20, aggressor.lawCompliance - 12);
            world.lawOrderIndex = Math.max(35, Math.round(world.lawOrderIndex - 3));
            world.harmony = Math.max(30, Math.round(world.harmony - 3));
            setCitizenEmotion(
              aggressor,
              'angry',
              `Mất kiểm soát cơn giận, lao vào xô xát với ${victim.name}!`,
              97,
              nowSocialMin
            );
            setCitizenEmotion(
              victim,
              'angry',
              `Bị ${aggressor.name} gây sự và xô đẩy ngay giữa đường làng!`,
              93,
              nowSocialMin
            );
            recordSpeech(world, aggressor, `Nói thêm một câu nữa là đừng trách tôi động tay động chân đấy!`, 4.8);
            victim.speech = `Quá đáng lắm rồi! Đừng tưởng lớn tiếng mà dọa được tôi!`;
            victim.speechTimer = 4.6;
            aggressor.dramaNote = `Vừa nổi nóng ẩu đả, xô xát với ${victim.name} khiến cả xóm hoảng hốt.`;
            victim.dramaNote = `Vừa bị ${aggressor.name} xô xát trong cơn nóng giận.`;
            recordLifeMilestone(
              world,
              aggressor,
              'hardship',
              `Xô xát ẩu đả với ${victim.name}`,
              `Không kiềm chế được cơn giận dữ, xảy ra xô xát trực tiếp với ${victim.name} làm ảnh hưởng trật tự làng.`,
              'angry'
            );
            pushSocialEvent(world, {
              kind: 'drama',
              title: `Xô xát bạo lực: ${aggressor.name} & ${victim.name}`,
              detail: `Tranh cãi leo thang thành xô đẩy tay chân giữa ${aggressor.name} và ${victim.name}, bà con phải chạy tới can ngăn.`,
              citizenIds: [aggressor.id, victim.id],
            });
            world.logs.unshift(
              makeLog(
                world.day,
                world.minuteOfDay,
                'social',
                `Bạo lực cộng đồng: ${aggressor.name} mất bình tĩnh xô xát với ${victim.name}, trật tự làng giảm nhẹ.`
              )
            );
            recordHumanNatureIncident(
              world,
              'violence',
              aggressor,
              `${aggressor.name} nổi nóng lao vào xô xát tay chân với ${victim.name}.`,
              victim
            );
          }

          // (d) Direct Envy / Jealousy Confrontation
          if (
            !handledHumanFlawEvent &&
            c.age >= 15 &&
            cFlaws.envy >= 56 &&
            (other.wealth > c.wealth + 12 || other.civicOffice !== null || other.mood > c.mood + 10) &&
            Math.random() < (cFlaws.envy - 42) * 0.006
          ) {
            handledHumanFlawEvent = true;
            adjustAffinity(c, other, -16, world.day);
            c.mood = Math.max(25, c.mood - 8);
            other.mood = Math.max(30, other.mood - 5);
            setCitizenEmotion(
              c,
              'envious',
              `Ghen tỵ cay cú trước sự giàu có và danh tiếng của ${other.name}.`,
              92,
              nowSocialMin
            );
            recordSpeech(world, c, `Nhìn bạn sung túc thế kia chắc lại được ưu ái hơn người thường rồi!`, 4.6);
            other.speech = `Mình làm việc vất vả mới có được, sao bạn lại nói lời đố kỵ như thế?`;
            other.speechTimer = 4.6;
            c.dramaNote = `Vừa buông lời mỉa mai đầy đố kỵ với ${other.name}.`;
            other.dramaNote = `Cảm thấy chạnh lòng vì thái độ ghen tỵ của ${c.name}.`;
            pushSocialEvent(world, {
              kind: 'drama',
              title: `So bì đố kỵ: ${c.name} mỉa mai ${other.name}`,
              detail: `${c.name} tỏ thái độ ghen tỵ ra mặt trước sự dư dả và vị thế của ${other.name}.`,
              citizenIds: [c.id, other.id],
            });
            recordHumanNatureIncident(
              world,
              'envy',
              c,
              `${c.name} công khai mỉa mai, đố kỵ với sự sung túc của ${other.name}.`,
              other
            );
          }

          // (e) Greedy Exploitation / Overcharging Neighbor
          if (
            !handledHumanFlawEvent &&
            c.age >= 15 &&
            cFlaws.greed >= 56 &&
            other.wealth >= 22 &&
            Math.random() < (cFlaws.greed - 42) * 0.0058
          ) {
            handledHumanFlawEvent = true;
            const skim = Math.min(12, Math.max(4, Math.round(other.wealth * 0.12)));
            c.wealth = Math.min(160, c.wealth + skim);
            other.wealth = Math.max(6, other.wealth - skim);
            c.economicTier = getEconomicTier(c.wealth);
            other.economicTier = getEconomicTier(other.wealth);
            adjustAffinity(c, other, -15, world.day);
            c.lawCompliance = Math.max(25, c.lawCompliance - 6);
            world.harmony = Math.max(35, Math.round(world.harmony - 2));
            setCitizenEmotion(
              c,
              'greedy',
              `Vừa chèn ép trao đổi lấy thêm ${skim} Đồng Nắng từ ${other.name}.`,
              92,
              nowSocialMin
            );
            setCitizenEmotion(
              other,
              'angry',
              `Bực tức vì bị ${c.name} ép giá lấy mất ${skim} Đồng Nắng!`,
              86,
              nowSocialMin
            );
            recordSpeech(world, c, `Muốn đổi hàng thì trả thêm ${skim} Đồng Nắng đi, cơ hội không đợi ai đâu!`, 4.6);
            other.speech = `Bạn tham lam quá đáng rồi đấy, giá này cao vô lý!`;
            other.speechTimer = 4.6;
            c.dramaNote = `Vừa ép giá thu lợi thêm ${skim} Đồng Nắng từ ${other.name}.`;
            other.dramaNote = `Ấm ức vì bị ${c.name} trục lợi ép giá ngoài Chợ.`;
            pushSocialEvent(world, {
              kind: 'drama',
              title: `Trục lợi tham lam: ${c.name} ép giá ${other.name}`,
              detail: `${c.name} đòi thêm ${skim} Đồng Nắng trong giao dịch khiến ${other.name} bức xúc.`,
              citizenIds: [c.id, other.id],
            });
            recordHumanNatureIncident(
              world,
              'greed',
              c,
              `${c.name} ép giá thu lợi thêm ${skim} Đồng Nắng từ ${other.name}.`,
              other
            );
          }

          // 2. Singles sparks -> Dating!
          if (
            !handledHumanFlawEvent &&
            !c.partnerId &&
            !other.partnerId &&
            c.age >= 20 &&
            other.age >= 20 &&
            Math.abs(c.age - other.age) <= 14 &&
            c.exPartnerName !== other.name &&
            compat > -0.25 &&
            (currentAffinity >= 18 || Math.random() < 0.16)
          ) {
            c.partnerId = other.id;
            other.partnerId = c.id;
            c.relationshipStatus = 'Đang hẹn hò';
            other.relationshipStatus = 'Đang hẹn hò';
            adjustAffinity(c, other, 28, world.day);
            c.mood = Math.min(100, c.mood + 10);
            other.mood = Math.min(100, other.mood + 10);
            setCitizenEmotion(
              c,
              'in_love',
              `Rung động ngọt ngào khi bắt đầu hẹn hò cùng ${other.name}!`,
              92,
              world.day * 1440 + world.minuteOfDay
            );
            setCitizenEmotion(
              other,
              'in_love',
              `Rung động ngọt ngào khi bắt đầu hẹn hò cùng ${c.name}!`,
              92,
              world.day * 1440 + world.minuteOfDay
            );
            recordLifeMilestone(
              world,
              c,
              'love',
              `Bắt đầu hẹn hò cùng ${other.name}`,
              `Tình cảm chớm nở sau những buổi trò chuyện hợp ý bên cầu gỗ, cùng nhau đi ngắm đom đóm ven sông.`,
              'in_love'
            );
            recordLifeMilestone(
              world,
              other,
              'love',
              `Bắt đầu hẹn hò cùng ${c.name}`,
              `Mở lòng đón nhận tình cảm ấm áp từ ${c.name} sau bao ngày sẻ chia chuyện đời thường.`,
              'in_love'
            );
            recordSpeech(world, c, `Tối nay cùng đi ngắm đom đóm ven sông nhé ${other.name}?`, 4.8);
            other.speech = `Mình thích lắm, mình đồng ý!`;
            other.speechTimer = 4.8;
            c.dramaNote = `Đang trong giai đoạn hẹn hò ngọt ngào với ${other.name}.`;
            other.dramaNote = `Đang hẹn hò cùng ${c.name}, cả hai thường đi dạo quanh cầu gỗ.`;
            pushSocialEvent(world, {
              kind: 'dating',
              title: `${c.name} & ${other.name} bắt đầu hẹn hò`,
              detail: `Tình cảm nảy nở sau những buổi trò chuyện hợp ý bên cầu gỗ và Quảng Trường.`,
              citizenIds: [c.id, other.id],
            });
            world.logs.unshift(
              makeLog(
                world.day,
                world.minuteOfDay,
                'social',
                `Tình yêu chớm nở: ${c.name} và ${other.name} chính thức hẹn hò sau những buổi trò chuyện bên sông.`
              )
            );
            addMemory(c, `Bắt đầu hẹn hò ngọt ngào cùng ${other.name}.`);
            addMemory(other, `Bắt đầu hẹn hò ngọt ngào cùng ${c.name}.`);
          } else if (c.partnerId === other.id && Math.random() < 0.34) {
            // 3. Couple Moment: Sweet affection OR lovers' quarrel (drama that lowers affinity!)
            if (Math.random() < 0.38) {
              adjustAffinity(c, other, -14, world.day);
              recordSpeech(world, c, `Sao hôm qua bạn đi chơi muộn mà không nhắn mình một tiếng?`, 4.6);
              other.speech = `Đừng giận mà, mình bận phụ việc ngoài Quảng Trường thôi!`;
              other.speechTimer = 4.6;
              c.mood = Math.max(30, c.mood - 6);
              other.mood = Math.max(30, other.mood - 5);
              c.dramaNote = `Vừa giận dỗi với ${other.name} vì chuyện về muộn, đang chờ làm hòa.`;
              other.dramaNote = `Đang tìm cách dỗ dành ${c.name} sau cuộc tranh cãi nhỏ.`;
              pushSocialEvent(world, {
                kind: 'drama',
                title: `Giận dỗi tình cảm: ${c.name} & ${other.name}`,
                detail: `Hai người lời qua tiếng lại gần Quảng Trường vì hiểu lầm nhỏ chuyện giờ giấc.`,
                citizenIds: [c.id, other.id],
              });
              world.logs.unshift(
                makeLog(
                  world.day,
                  world.minuteOfDay,
                  'social',
                  `Drama tình cảm: ${c.name} và ${other.name} hơi giận dỗi nhau gần Quảng Trường vì hiểu lầm nhỏ.`
                )
              );
            } else {
              adjustAffinity(c, other, 12, world.day);
              recordSpeech(world, c, `Ở bên ${other.name} ngày nào cũng thấy thật bình yên!`, 4.2);
              other.speech = `Mình cũng vậy, tối nay về nhà nấu bữa ngon nhé!`;
              other.speechTimer = 4.2;
              c.mood = Math.min(100, c.mood + 6);
              other.mood = Math.min(100, other.mood + 6);
            }
          } else if (
            compat < -0.1 ||
            c.rivalId === other.id ||
            Math.abs(c.values.ecology - other.values.trade) > 22 ||
            Math.random() < 0.2
          ) {
            // 4. Ideological Conflict, Belief/Origin Debate, or Relatable Village Drama!
            const dramaPool = [
              {
                title: `Xung đột quan điểm bầu cử: ${c.name} & ${other.name}`,
                detail: `${c.name} cho rằng cần ưu tiên bảo vệ thiên nhiên tuyệt đối, còn ${other.name} lại muốn đẩy mạnh giao thương tại Chợ.`,
                a: `Quan điểm bỏ phiếu của bạn thiên vị quá, phải nghĩ cho cả thung lũng chứ!`,
                b: `Mỗi người có lý do riêng mà, cứ để Hòm Phiếu quyết định công bằng!`,
                noteA: `Tranh luận gay gắt với ${other.name} về định hướng phát triển thung lũng.`,
                noteB: `Không đồng tình với quan điểm của ${c.name} trong cuộc tranh luận ngoài Quảng Trường.`,
                log: `Xung đột quan điểm: ${c.name} và ${other.name} tranh luận nảy lửa về định hướng luật sắp tới.`,
                affinityDelta: -16,
                moodDelta: -4,
              },
              {
                title: `Drama hàng xóm: Vườn rau & đàn gà`,
                detail: `Đàn gà nhà ${other.name} chạy sang mổ rau vườn của ${c.name}, gây ra màn tranh cãi rôm rả cả xóm.`,
                a: `Gà nhà ${other.name} sáng nay lại sang mổ rau vườn mình rồi đó!`,
                b: `Ôi ngại quá, để chiều nay mình đóng lại hàng rào ngay!`,
                noteA: `Vừa nhắc nhở thẳng thắn ${other.name} chuyện đàn gà chạy sang vườn rau.`,
                noteB: `Hơi bối rối vì đàn gà nhà mình quậy phá vườn của ${c.name}.`,
                log: `Chuyện xóm giềng: ${c.name} và ${other.name} tranh cãi vì đàn gà chạy sang vườn rau hàng xóm.`,
                affinityDelta: -10,
                moodDelta: -3,
              },
              {
                title: `Tranh cãi giá Đồng Nắng ngoài Chợ`,
                detail: `${c.name} góp ý thẳng thắn khi thấy gian hàng của ${other.name} niêm yết cao hơn quy ước chung.`,
                a: `Hôm qua thấy bạn đổi giá ngoài chợ hơi cao hơn quy ước đấy nhé!`,
                b: `Mùa này thu hoạch khó hơn mà, nhưng mình sẽ niêm yết lại cho minh bạch!`,
                noteA: `Vừa góp ý thẳng thắn với ${other.name} về giá trao đổi tại Chợ.`,
                noteB: `Hơi chạnh lòng khi bị ${c.name} nhắc nhở chuyện buôn bán ngoài Chợ.`,
                log: `Drama ngoài Chợ: ${c.name} tranh luận với ${other.name} về giá cả trao đổi Đồng Nắng.`,
                affinityDelta: -14,
                moodDelta: -3,
              },
              {
                title: `Tranh luận niềm tin & truyền thuyết nguồn gốc`,
                detail: `${c.name} tin vào dấu tích tổ tiên vượt biển, còn ${other.name} lại thiên về góc nhìn khoa học và thực nghiệm.`,
                a: `Mình tin tổ tiên xưa vượt sương mù tìm ra thung lũng này nhờ Thần Sông dẫn lối!`,
                b: `Mình lại nghĩ nhờ địa hình núi chắn gió và tri thức trồng trọt nên làng mới trù phú thế này!`,
                noteA: `Tranh luận thú vị với ${other.name} về niềm tin và nguồn gốc của thung lũng.`,
                noteB: `Khác biệt góc nhìn tâm linh — khoa học với ${c.name}, nhưng cả hai đều bảo vệ ý kiến của mình.`,
                log: `Thảo luận triết lý: ${c.name} và ${other.name} tranh luận sôi nổi về tín ngưỡng và nguồn gốc tổ tiên.`,
                affinityDelta: -8,
                moodDelta: 1,
              },
              {
                title: `Tin đồn tình cảm xôn xao đầu làng`,
                detail: `${c.name} và ${other.name} rỉ tai nhau chuyện một cặp đôi sắp cầu hôn bên cầu gỗ khiến cả khu phố bàn tán.`,
                a: `Nghe đồn trong làng sắp có cặp đôi cầu hôn bên cầu gỗ đấy!`,
                b: `Thật không vậy? Để tối nay mình ghé Quảng Trường hóng chuyện mới được!`,
                noteA: `Đang rỉ tai bàn tán chuyện tình cảm trong làng cùng ${other.name}.`,
                noteB: `Vừa nghe ${c.name} kể tin đồn thú vị về cặp đôi sắp kết hôn.`,
                log: `Tin đồn đầu làng: ${c.name} và ${other.name} xôn xao bàn tán chuyện tình cảm của các cặp đôi.`,
                affinityDelta: 6,
                moodDelta: 3,
              },
            ];
            const d = dramaPool[Math.floor(Math.random() * dramaPool.length)];
            adjustAffinity(c, other, d.affinityDelta, world.day);
            recordSpeech(world, c, d.a, 4.4);
            other.speech = d.b;
            other.speechTimer = 4.4;
            c.mood = Math.max(25, Math.min(100, c.mood + d.moodDelta));
            other.mood = Math.max(25, Math.min(100, other.mood + d.moodDelta));
            c.dramaNote = d.noteA;
            other.dramaNote = d.noteB;
            addMemory(c, d.noteA);
            pushSocialEvent(world, {
              kind: 'drama',
              title: d.title,
              detail: d.detail,
              citizenIds: [c.id, other.id],
            });
            world.logs.unshift(makeLog(world.day, world.minuteOfDay, 'social', d.log));
          } else {
            // 5. Warm Friendly Conversation (shaped by Personality Traits: optimism, extraversion, ambition!)
            adjustAffinity(c, other, compat >= 0 ? 8 : 3, world.day);
            c.mood = Math.min(100, c.mood + 5);
            other.mood = Math.min(100, other.mood + 5);
            const cTraits = c.traits || { extraversion: 55, optimism: 60, ambition: 50 };
            const phoneUnlocked = hasTech(world, 'valley_phone');
            const spaceUnlocked = hasTech(world, 'orbital_satellite') || hasTech(world, 'starship_program');
            const topics =
              spaceUnlocked && Math.random() < 0.35
                ? [
                    SPACE_CHAT_LINES[Math.floor(Math.random() * SPACE_CHAT_LINES.length)],
                    `Thật kỳ diệu, thế hệ trẻ sau này sẽ còn khám phá xa hơn nữa!`,
                  ]
                : phoneUnlocked && Math.random() < 0.35
                  ? [
                      PHONE_CHAT_LINES[Math.floor(Math.random() * PHONE_CHAT_LINES.length)],
                      `Nhận được tin nhắn điện thoại của bạn rồi nha, tiện quá chừng!`,
                    ]
                  : cTraits.ambition >= 68 && Math.random() < 0.45
                    ? [
                        `Mình đang ấp ủ cải tiến công việc ${c.job.toLowerCase()} để đạt bước tiến mới!`,
                        `Nghe đầy nhiệt huyết đó ${c.name}, có cần phụ một tay cứ bảo nhé!`,
                      ]
                    : cTraits.optimism <= 38 && Math.random() < 0.45
                      ? [
                          `Dạo này mình hơi lo chuyện thời tiết với mùa màng sắp tới...`,
                          `Đừng lo quá ${c.name}, cả thung lũng luôn đùm bọc nhau mà!`,
                        ]
                      : cTraits.extraversion <= 36 && Math.random() < 0.45
                        ? [
                            `Chào ${other.name}, hôm nay yên bình quá nhỉ, mình chỉ dạo một lát rồi về nhà.`,
                            `Thỉnh thoảng sống chậm vậy thật dễ chịu, chúc bạn một buổi chiều an yên!`,
                          ]
                        : world.weather === 'snow'
                          ? ['Tuyết rơi đẹp quá, nhớ giữ ấm nhé!', 'Tối nay uống trà gừng ở Quảng Trường nha!']
                          : world.weather === 'rain'
                            ? ['Mưa này vườn rau xanh tốt lắm đây!', 'Che chung tán lá với mình nào!']
                            : world.weather === 'fog'
                              ? ['Sương mù phủ kín sông đẹp như tranh vậy!', 'Đi chậm thôi nhé, sương sớm còn dày lắm!']
                              : [
                                  `Bạn định bỏ phiếu cho đề xuất nào kỳ này?`,
                                  `Mình tự chọn theo điều tốt nhất cho thung lũng và tôn trọng luật chung!`,
                                ];
            recordSpeech(world, c, topics[0], 3.8);
            other.speech = topics[1];
            other.speechTimer = 3.8;
            addMemory(c, `Trò chuyện cởi mở cùng ${other.name}.`);
          }
          break;
        }
      }
    }

    complianceSum += c.lawCompliance;
    moodSum += c.mood;
  }

  if (world.citizens.length > 0) {
    world.lawOrderIndex = Math.round(complianceSum / world.citizens.length);
    world.freeWillIndex = Math.round(moodSum / world.citizens.length);
    world.harmony = Math.round(world.lawOrderIndex * 0.5 + world.freeWillIndex * 0.5);
  }

  // Self-Governing Automatic Ballot Counting:
  // Once all eligible citizens (age >= 15) have cast their ballots, the Ballot Committee
  // automatically counts, announces, and begins executing the mandate after 20 in-game minutes!
  const eligibleCount = world.citizens.filter((c) => c.age >= 15).length;
  const election = world.currentElection;
  if (election && eligibleCount > 0 && election.ballots.length >= eligibleCount) {
    if (election.allVotedSinceMinute === null) {
      election.allVotedSinceMinute = world.day * 1440 + world.minuteOfDay;
      world.logs.unshift(
        makeLog(
          world.day,
          world.minuteOfDay,
          'ballot',
          `100% cử tri (${election.ballots.length}/${eligibleCount}) đã hoàn tất bỏ phiếu cho ${election.title}. Ban Kiểm Phiếu bắt đầu tổng hợp kết quả.`
        )
      );
      pushCivicNotification(world, {
        kind: 'ballot',
        title: 'Hoàn tất bỏ phiếu 100%',
        message: `${election.ballots.length}/${eligibleCount} cử tri đã bỏ phiếu cho ${election.title} — đang kiểm phiếu.`,
        targetTab: 'ballot',
      });
    } else if (world.day * 1440 + world.minuteOfDay - election.allVotedSinceMinute >= 20) {
      tallyAndEnactElection(world);
    }
  }

  // Record a real-time D3 analytics sample every 60 in-game minutes (1 in-game hour)
  if (Math.floor(prevMinute / 60) !== Math.floor(world.minuteOfDay / 60)) {
    recordStatsSample(world);
  }
}

export function setWorldWeather(world: WorldState, weather: WeatherType) {
  world.weather = weather;
  const label =
    weather === 'rain'
      ? 'Mưa rào tưới mát'
      : weather === 'snow'
        ? 'Tuyết rơi phủ trắng'
        : weather === 'fog'
          ? 'Sương mù dày phủ thung lũng'
          : 'Nắng ấm chan hòa';
  world.logs.unshift(
    makeLog(world.day, world.minuteOfDay, 'weather', `Thời tiết chuyển sang: ${label}.`)
  );
  recordStatsSample(world);
}

export function setWorldSeason(world: WorldState, seasonIndex: number) {
  const idx = ((seasonIndex % 4) + 4) % 4;
  world.seasonIndex = idx;
  const festival = SEASON_FESTIVALS[idx];
  world.activeFestival = festival;
  if (idx === 3 && world.weather === 'rain') {
    world.weather = 'snow';
  } else if (idx === 1 && world.weather === 'snow') {
    world.weather = 'sunny';
  }
  world.logs.unshift(
    makeLog(
      world.day,
      world.minuteOfDay,
      'weather',
      `Chuyển sang Mùa ${SEASONS[idx]} · ${festival.name} — ${festival.tagline}`
    )
  );
  recordStatsSample(world);
}

export function focusCivilizationTech(world: WorldState, id: TechNodeId): boolean {
  return setFocusTech(world, id);
}

export function boostCivilizationResearch(world: WorldState): boolean {
  return grantExpeditionSupply(world, buildCivHooks(world));
}

export function triggerStarshipLaunch(world: WorldState): boolean {
  return launchStarshipMission(world, buildCivHooks(world));
}

export const SPECIALIZATION_PROFILES: Record<
  SkillDomain,
  {
    title: string;
    valueAxis: ValueAxis;
    landmarkId: string;
    trainingActivity: string;
    trainingThought: string;
    speech: string;
    bonusDesc: string;
  }
> = {
  agriculture: {
    title: 'Nông nghiệp sinh thái',
    valueAxis: 'ecology',
    landmarkId: 'farm',
    trainingActivity: 'Thực hành chuyên sâu chăm sóc rau nhà kính & bào chế thảo mộc',
    trainingThought: 'Áp dụng kỹ thuật canh tác xanh mới giúp vườn cây tươi tốt và giữ độ ẩm đất tốt hơn nhiều.',
    speech: 'Mình đang rèn thêm tay nghề nông nghiệp xanh tại Nhà Kính!',
    bonusDesc: '+35% tốc độ tiến bộ Nông nghiệp & sản lượng lương thực',
  },
  construction: {
    title: 'Chế tạo & Xây dựng',
    valueAxis: 'trade',
    landmarkId: 'lab',
    trainingActivity: 'Huấn luyện chế tạo cơ khí & lắp ráp khung gỗ bằng búa cờ-lê',
    trainingThought: 'Đo đạc chuẩn từng khớp nối gỗ và khung thép để công trình trong thung lũng thật vững chắc.',
    speech: 'Mình vừa luyện tay nghề chế tạo với bộ búa cờ-lê mới!',
    bonusDesc: '+35% tốc độ tiến bộ Xây dựng & thu nhập chế tác',
  },
  technology: {
    title: 'Công nghệ & Lập trình',
    valueAxis: 'innovation',
    landmarkId: 'lab',
    trainingActivity: 'Huấn luyện viết code & mô phỏng hệ thống trên máy tính tại Viện Sáng Chế',
    trainingThought: 'Viết thêm đoạn code tối ưu cảm biến năng lượng mặt trời trên máy tính, chạy mượt quá!',
    speech: 'Mình đang thực hành viết code trên máy tính tại Viện Sáng Chế!',
    bonusDesc: '+35% tốc độ tiến bộ Công nghệ & điểm Tri thức làng',
  },
  art: {
    title: 'Nghệ thuật & Sáng tác',
    valueAxis: 'culture',
    landmarkId: 'plaza',
    trainingActivity: 'Huấn luyện vẽ tranh màu nước & ký họa nghệ thuật tại Quảng Trường',
    trainingThought: 'Phối sắc ánh nắng buổi sớm lên khung vẽ, mỗi nét cọ đều mang hơi thở của thung lũng.',
    speech: 'Mình đang tập vẽ tranh màu nước và sáng tác bên Quảng Trường!',
    bonusDesc: '+35% tốc độ tiến bộ Nghệ thuật & lan tỏa niềm vui',
  },
};

function getSkillTierName(val: number): string {
  if (val >= 80) return 'Bậc thầy';
  if (val >= 60) return 'Thành thạo';
  if (val >= 35) return 'Vững tay';
  if (val >= 12) return 'Đang rèn luyện';
  return 'Mới làm quen';
}

export function assignCitizenSpecialization(
  world: WorldState,
  citizenId: number,
  domain: SkillDomain | null
): { ok: boolean; message: string } {
  const cit = world.citizens.find((c) => c.id === citizenId);
  if (!cit) return { ok: false, message: 'Không tìm thấy cư dân.' };
  if (domain && cit.age < 5) {
    return {
      ok: false,
      message: `${cit.name} mới ${cit.age} tuổi, còn quá nhỏ để gán chuyên môn học nghề.`,
    };
  }

  cit.assignedSpecialization = domain;

  if (!domain) {
    cit.dailyIntention = `Tự do khám phá nhịp sống thường nhật theo cảm hứng riêng của mình.`;
    world.logs.unshift(
      makeLog(
        world.day,
        world.minuteOfDay,
        'life',
        `${cit.name} chuyển sang chế độ phát triển tự do, không gò bó một chuyên môn cố định.`
      )
    );
    return {
      ok: true,
      message: `Đã gỡ định hướng chuyên môn — ${cit.name} sẽ tự do lựa chọn hoạt động.`,
    };
  }

  const profile = SPECIALIZATION_PROFILES[domain];
  if (!cit.skills) {
    cit.skills = computeInitialSkills(cit.id, cit.age, cit.job, cit.activityHistory || []);
  }
  const prevVal = Math.round(cit.skills[domain] ?? 0);
  cit.skills[domain] = Math.min(100, Math.round((cit.skills[domain] + 2) * 10) / 10);
  cit.values[profile.valueAxis] = Math.min(100, (cit.values[profile.valueAxis] ?? 55) + 4);
  cit.dailyIntention = `Tập trung trau dồi chuyên môn ${profile.title} và ứng dụng vào đời sống thung lũng.`;

  const lm = LANDMARKS.find((l) => l.id === profile.landmarkId) || LANDMARKS[3];
  cit.targetGx = lm.gx + (Math.random() - 0.5) * 1.4;
  cit.targetGy = lm.gy + (Math.random() - 0.5) * 1.4;
  cit.activity = profile.trainingActivity;
  cit.freeWillThought = profile.trainingThought;
  cit.decisionTimer = 14;

  setCitizenEmotion(
    cit,
    'excited',
    `Vừa nhận định hướng chuyên môn ${profile.title}, tràn đầy hứng khởi học hỏi.`,
    86,
    world.day * 1440 + world.minuteOfDay
  );
  recordSpeech(world, cit, profile.speech, 4.8);
  recordCitizenActivity(world, cit);
  writeDiaryEntry(
    world,
    cit,
    'achievement',
    `Bắt đầu theo đuổi chuyên môn ${profile.title}`,
    `Từ Ngày ${world.day}, mình quyết tâm rèn luyện sâu hơn mảng ${profile.title.toLowerCase()} (hiện đạt ${Math.round(cit.skills[domain])}/100) để góp sức nhiều hơn cho cả thung lũng.`
  );
  world.logs.unshift(
    makeLog(
      world.day,
      world.minuteOfDay,
      'life',
      `${cit.name} được gán chuyên môn ${profile.title} (${prevVal} → ${Math.round(cit.skills[domain])}/100).`
    )
  );
  if (world.logs.length > 90) world.logs.length = 90;

  return {
    ok: true,
    message: `Đã gán chuyên môn ${profile.title} cho ${cit.name} (+35% tốc độ tiến bộ).`,
  };
}

export function trainCitizenSkill(
  world: WorldState,
  citizenId: number,
  domain: SkillDomain
): {
  ok: boolean;
  gain: number;
  newValue: number;
  reachedNewTier: boolean;
  newTier: string;
  message: string;
} {
  const cit = world.citizens.find((c) => c.id === citizenId);
  if (!cit) {
    return {
      ok: false,
      gain: 0,
      newValue: 0,
      reachedNewTier: false,
      newTier: '',
      message: 'Không tìm thấy cư dân.',
    };
  }
  if (cit.age < 5) {
    return {
      ok: false,
      gain: 0,
      newValue: Math.round(cit.skills?.[domain] ?? 0),
      reachedNewTier: false,
      newTier: getSkillTierName(cit.skills?.[domain] ?? 0),
      message: `${cit.name} (${cit.age} tuổi) còn bé, cần vui chơi và ngủ nghỉ tự nhiên thay vì huấn luyện.`,
    };
  }
  if (cit.energy < 14) {
    return {
      ok: false,
      gain: 0,
      newValue: Math.round(cit.skills?.[domain] ?? 0),
      reachedNewTier: false,
      newTier: getSkillTierName(cit.skills?.[domain] ?? 0),
      message: `${cit.name} đang thấm mệt (${Math.round(cit.energy)}% năng lượng), hãy để cư dân nghỉ ngơi chút nhé.`,
    };
  }

  if (!cit.skills) {
    cit.skills = computeInitialSkills(cit.id, cit.age, cit.job, cit.activityHistory || []);
  }

  const profile = SPECIALIZATION_PROFILES[domain];
  const prevVal = cit.skills[domain] ?? 0;
  const prevTier = getSkillTierName(prevVal);

  if (prevVal >= 100) {
    return {
      ok: false,
      gain: 0,
      newValue: 100,
      reachedNewTier: false,
      newTier: 'Bậc thầy',
      message: `${cit.name} đã đạt đỉnh cao 100/100 ở mảng ${profile.title}!`,
    };
  }

  const ambitionFactor = ((cit.traits?.ambition ?? 50) - 50) * 0.035;
  const specBonus = cit.assignedSpecialization === domain ? 2.2 : 0;
  const rawGain = Math.max(4, Math.min(10, Math.round((5.5 + ambitionFactor + specBonus) * 10) / 10));
  const newVal = Math.min(100, Math.round((prevVal + rawGain) * 10) / 10);
  const actualGain = Math.round((newVal - prevVal) * 10) / 10;
  const newTier = getSkillTierName(newVal);
  const reachedNewTier = newTier !== prevTier;

  cit.skills[domain] = newVal;
  cit.trainingSessionsCount = (cit.trainingSessionsCount || 0) + 1;
  cit.energy = Math.max(10, cit.energy - 8);
  cit.mood = Math.min(100, cit.mood + 4);
  cit.values[profile.valueAxis] = Math.min(100, (cit.values[profile.valueAxis] ?? 55) + 2);

  // Tangible valley yield from hands-on training
  if (domain === 'technology') {
    world.knowledgePoints += 1.8;
  } else if (domain === 'agriculture') {
    world.foodStock = Math.min(999, world.foodStock + 3);
  } else if (domain === 'construction') {
    cit.wealth = Math.min(160, cit.wealth + 5);
    cit.economicTier = getEconomicTier(cit.wealth);
  } else {
    world.harmony = Math.min(100, world.harmony + 0.6);
  }

  // Send citizen to landmark & start matching 3D practice animation immediately
  const lm = LANDMARKS.find((l) => l.id === profile.landmarkId) || LANDMARKS[3];
  cit.targetGx = lm.gx + (Math.random() - 0.5) * 1.4;
  cit.targetGy = lm.gy + (Math.random() - 0.5) * 1.4;
  cit.activity = profile.trainingActivity;
  cit.freeWillThought = profile.trainingThought;
  cit.decisionTimer = 16;

  setCitizenEmotion(
    cit,
    reachedNewTier ? 'joyful' : 'excited',
    reachedNewTier
      ? `Vừa thăng cấp tay nghề ${profile.title} lên mức ${newTier} (${Math.round(newVal)}/100)!`
      : `Vừa hoàn thành buổi huấn luyện ${profile.title}, cảm thấy tự tin và tiến bộ rõ rệt.`,
    reachedNewTier ? 92 : 85,
    world.day * 1440 + world.minuteOfDay
  );
  recordSpeech(
    world,
    cit,
    reachedNewTier
      ? `Tuyệt quá! Tay nghề ${profile.title} của mình đã đạt mức ${newTier}!`
      : profile.speech,
    4.6
  );

  // Record in activity history without double-awarding passive skill on top of explicit training
  if (!Array.isArray(cit.activityHistory)) cit.activityHistory = [];
  cit.activityHistory.unshift({
    id: `train-${world.day}-${Math.floor(world.minuteOfDay)}-${cit.id}-${Math.random().toString(36).slice(2, 6)}`,
    day: world.day,
    timeLabel: formatClock(world.minuteOfDay),
    season: SEASONS[world.seasonIndex % 4] || 'Xuân',
    kind: 'work',
    activity: profile.trainingActivity,
    thought: profile.trainingThought,
    mood: Math.round(cit.mood),
    energy: Math.round(cit.energy),
  });
  if (cit.activityHistory.length > 32) cit.activityHistory.length = 32;

  if (reachedNewTier && (newTier === 'Thành thạo' || newTier === 'Bậc thầy')) {
    if (!Array.isArray(cit.milestones)) cit.milestones = [];
    const msTitle = `Đạt mức ${newTier} chuyên môn ${profile.title}`;
    const alreadyHas = cit.milestones.some((m) => m.title === msTitle);
    if (!alreadyHas) {
      cit.milestones.unshift({
        id: `ms-skill-${domain}-${world.day}-${cit.id}`,
        day: world.day,
        ageAtEvent: cit.age,
        season: SEASONS[world.seasonIndex % 4] || 'Xuân',
        category: 'career',
        title: msTitle,
        detail: `Sau nhiều buổi rèn luyện kiên trì, ${cit.name} đạt ${Math.round(newVal)}/100 điểm kỹ năng ${profile.title} và trở thành nguồn cảm hứng cho cả làng.`,
        emotionTag: 'joyful',
      });
    }
    writeDiaryEntry(
      world,
      cit,
      'achievement',
      msTitle,
      `Hôm nay thật đáng nhớ — buổi thực hành ${profile.title.toLowerCase()} đã giúp mình chạm mốc ${newTier} (${Math.round(newVal)}/100)!`
    );
  }

  world.logs.unshift(
    makeLog(
      world.day,
      world.minuteOfDay,
      'life',
      `${cit.name} hoàn thành buổi huấn luyện ${profile.title} (+${actualGain} → ${Math.round(newVal)}/100${reachedNewTier ? ` · ${newTier}` : ''}).`
    )
  );
  if (world.logs.length > 90) world.logs.length = 90;

  return {
    ok: true,
    gain: actualGain,
    newValue: Math.round(newVal),
    reachedNewTier,
    newTier,
    message: reachedNewTier
      ? `+${actualGain} ${profile.title} · Thăng hạng ${newTier} (${Math.round(newVal)}/100)!`
      : `+${actualGain} ${profile.title} (${Math.round(newVal)}/100)${specBonus > 0 ? ' · thưởng chuyên môn' : ''}`,
  };
}

export function encourageCitizenMeetup(
  world: WorldState,
  citizenAId: number,
  citizenBId: number
): { ok: boolean; affinity: number; interactions: number; message: string } {
  if (citizenAId === citizenBId) {
    return { ok: false, affinity: 0, interactions: 0, message: 'Hãy chọn hai cư dân khác nhau.' };
  }
  const a = world.citizens.find((c) => c.id === citizenAId);
  const b = world.citizens.find((c) => c.id === citizenBId);
  if (!a || !b) {
    return { ok: false, affinity: 0, interactions: 0, message: 'Không tìm thấy cư dân.' };
  }

  const prevAff = a.relationships?.[b.id] ?? 0;
  const delta = prevAff < 0 ? 10 : 7;
  adjustAffinity(
    a,
    b,
    delta,
    world.day,
    2,
    prevAff < 0 ? 'Gặp gỡ trò chuyện & làm dịu hiểu lầm' : 'Hẹn gặp gắn kết tại Quảng Trường'
  );

  // If they were rivals and warmed back up past 5, reconcile naturally
  if (a.rivalId === b.id && (a.relationships[b.id] ?? 0) >= 5) {
    a.rivalId = null;
    if (b.rivalId === a.id) b.rivalId = null;
  }

  const plaza = LANDMARKS.find((l) => l.id === 'plaza') || LANDMARKS[3];
  const meetGx = plaza.gx + (Math.random() - 0.5) * 1.6;
  const meetGy = plaza.gy + (Math.random() - 0.5) * 1.6;
  if (a.age > 3) {
    a.targetGx = meetGx - 0.35;
    a.targetGy = meetGy;
    a.activity = `Trò chuyện gắn kết cùng ${b.name} tại Quảng Trường`;
    a.freeWillThought = `Gặp ${b.name} tán gẫu một lát thấy vui và hiểu nhau hơn hẳn.`;
    a.decisionTimer = 12;
  }
  if (b.age > 3) {
    b.targetGx = meetGx + 0.35;
    b.targetGy = meetGy;
    b.activity = `Trò chuyện gắn kết cùng ${a.name} tại Quảng Trường`;
    b.freeWillThought = `Thật quý những phút giây sẻ chia chân thành cùng ${a.name}.`;
    b.decisionTimer = 12;
  }

  a.mood = Math.min(100, a.mood + 5);
  b.mood = Math.min(100, b.mood + 5);
  const nowMin = world.day * 1440 + world.minuteOfDay;
  setCitizenEmotion(a, 'joyful', `Vừa có cuộc trò chuyện ấm áp cùng ${b.name}.`, 84, nowMin);
  setCitizenEmotion(b, 'joyful', `Vừa gặp gỡ và chia sẻ niềm vui với ${a.name}.`, 84, nowMin);
  recordSpeech(world, a, `${b.name} ơi, ra Quảng Trường uống trà trò chuyện chút nhé!`, 4.5);

  const entry = (a.friendshipList || []).find((f) => f.citizenId === b.id);
  const affinity = Math.round(entry?.affinity ?? a.relationships[b.id] ?? 0);
  const interactions = entry?.interactions ?? 1;

  world.logs.unshift(
    makeLog(
      world.day,
      world.minuteOfDay,
      'social',
      `${a.name} và ${b.name} gặp gỡ trò chuyện tại Quảng Trường (thân thiết ${affinity >= 0 ? `+${affinity}` : affinity}, ${interactions} lần tương tác).`
    )
  );
  if (world.logs.length > 90) world.logs.length = 90;

  return {
    ok: true,
    affinity,
    interactions,
    message: `${a.name} & ${b.name} đã hẹn gặp trò chuyện (+${delta} thân thiết).`,
  };
}

export interface ExemplaryCitizenRank {
  rank: number;
  citizen: Citizen;
  contributions: number;
  satisfaction: number;
  workAndCivicActions: number;
  ballotsCast: number;
  milestonesCount: number;
  avgSkill: number;
  topSkillLabel: string;
  officeShortTitle: string | null;
  compositeScore: number;
  highlightSummary: string;
}

export function computeExemplaryCitizens(
  world: WorldState,
  limit = 5
): ExemplaryCitizenRank[] {
  // Count historical + current democratic ballots cast per citizen
  const ballotsByCitizen = new Map<number, number>();
  for (const b of world.currentElection?.ballots || []) {
    ballotsByCitizen.set(b.citizenId, (ballotsByCitizen.get(b.citizenId) || 0) + 1);
  }
  for (const past of world.electionHistory || []) {
    for (const b of past.ballots || []) {
      ballotsByCitizen.set(b.citizenId, (ballotsByCitizen.get(b.citizenId) || 0) + 1);
    }
  }

  const eligible = world.citizens.filter((c) => c.age >= 5);
  const scored: Omit<ExemplaryCitizenRank, 'rank'>[] = eligible.map((c) => {
    const workAndCivicActions = (c.activityHistory || []).filter(
      (a) => a.kind === 'work' || a.kind === 'civic' || a.kind === 'culture'
    ).length;
    const ballotsCast = ballotsByCitizen.get(c.id) || (c.hasVotedCurrentRound ? 1 : 0);
    const milestonesCount = (c.milestones || []).filter(
      (m) => m.category === 'career' || m.category === 'civic' || m.category === 'discovery'
    ).length;
    const trainingCount = c.trainingSessionsCount || 0;
    const officeBonus = c.civicOffice ? 4 : 0;

    // Quantitative contribution tally grounded directly in recorded actions & civic service
    const contributions =
      workAndCivicActions +
      ballotsCast * 2 +
      milestonesCount * 2 +
      trainingCount * 2 +
      officeBonus;

    const satisfaction = Math.max(0, Math.min(100, Math.round(c.mood)));

    const sk = c.skills || { agriculture: 30, construction: 30, technology: 30, art: 30 };
    const avgSkill = Math.round(
      (sk.agriculture + sk.construction + sk.technology + sk.art) / 4
    );
    const topMeta = SKILL_DOMAINS_META.reduce((best, item) =>
      (sk[item.key] ?? 0) > (sk[best.key] ?? 0) ? item : best
    );
    const officeShortTitle = c.civicOffice ? OFFICE_META[c.civicOffice].shortTitle : null;

    const compositeScore = Math.round(
      contributions * 2.5 + satisfaction * 0.7 + avgSkill * 0.35
    );

    const reasons: string[] = [];
    if (officeShortTitle) reasons.push(officeShortTitle);
    if (ballotsCast > 0) reasons.push(`${ballotsCast} kỳ bầu cử`);
    if (trainingCount > 0) reasons.push(`${trainingCount} buổi rèn nghề`);
    reasons.push(`Thế mạnh ${topMeta.label}`);

    return {
      citizen: c,
      contributions,
      satisfaction,
      workAndCivicActions,
      ballotsCast,
      milestonesCount,
      avgSkill,
      topSkillLabel: topMeta.label,
      officeShortTitle,
      compositeScore,
      highlightSummary: reasons.slice(0, 3).join(' · '),
    };
  });

  scored.sort(
    (a, b) =>
      b.compositeScore - a.compositeScore ||
      b.contributions - a.contributions ||
      b.satisfaction - a.satisfaction
  );

  return scored.slice(0, limit).map((item, idx) => ({
    rank: idx + 1,
    ...item,
  }));
}

export interface HumanNatureMetrics {
  /** % tỷ lệ cư dân có xu hướng hoặc từng gây bạo lực */
  violenceRate: number;
  /** % tỷ lệ cư dân trưởng thành ngoại tình / thiếu chung thủy */
  infidelityRate: number;
  /** % tỷ lệ cư dân biểu hiện lòng tham tiền bạc */
  greedRate: number;
  /** % tỷ lệ cư dân biểu hiện thói đố kỵ */
  envyRate: number;
  /** % tỷ lệ 3 tật xấu bổ sung */
  gluttonyRate: number;
  prideRate: number;
  slothRate: number;
  violenceCount: number;
  infidelityCount: number;
  greedCount: number;
  envyCount: number;
  gluttonyCount: number;
  prideCount: number;
  slothCount: number;
  activeAffairsCount: number;
  angryNowCount: number;
  enviousNowCount: number;
  greedyNowCount: number;
  avgFlawIntensity: number;
  recentIncidents: HumanNatureIncident[];
}

export function computeHumanNatureMetrics(world: WorldState): HumanNatureMetrics {
  const hn = world.humanNature || createInitialHumanNatureStats();
  const citizens = world.citizens || [];
  const eligible = citizens.filter((c) => c.age >= 15);
  const denom = Math.max(1, eligible.length);
  const adultPairs = citizens.filter((c) => c.age >= 20);
  const affairDenom = Math.max(1, adultPairs.length);

  let highWrath = 0;
  let highLust = 0;
  let highGreed = 0;
  let highEnvy = 0;
  let highGluttony = 0;
  let highPride = 0;
  let highSloth = 0;
  let activeAffairs = 0;
  let flawSum = 0;

  let angryNowCount = 0;
  let enviousNowCount = 0;
  let greedyNowCount = 0;

  for (const c of citizens) {
    if (c.emotion?.type === 'angry') angryNowCount += 1;
    else if (c.emotion?.type === 'envious') enviousNowCount += 1;
    else if (c.emotion?.type === 'greedy') greedyNowCount += 1;

    if (c.age < 15) continue;
    const f = c.flaws;
    if (!f) continue;
    if (f.wrath >= 55) highWrath += 1;
    if (f.lust >= 55) highLust += 1;
    if (f.greed >= 55) highGreed += 1;
    if (f.envy >= 55) highEnvy += 1;
    if (f.gluttony >= 55) highGluttony += 1;
    if (f.pride >= 55) highPride += 1;
    if (f.sloth >= 55) highSloth += 1;
    if (c.affairPartnerId) activeAffairs += 1;
    flawSum += (f.wrath + f.lust + f.greed + f.envy + f.gluttony + f.pride + f.sloth) / 7;
  }

  // Blend real citizen trait prevalence + live recorded incidents (capped cleanly to 0..100%)
  const clampPct = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));
  const incidentBoost = (count: number) => Math.min(28, (count / Math.max(4, denom)) * 18);

  const violenceRate = clampPct((highWrath / denom) * 72 + incidentBoost(hn.violenceCount) + angryNowCount * 2.5);
  const infidelityRate = clampPct(
    (highLust / affairDenom) * 58 + (activeAffairs / affairDenom) * 35 + incidentBoost(hn.infidelityCount)
  );
  const greedRate = clampPct((highGreed / denom) * 72 + incidentBoost(hn.greedCount) + greedyNowCount * 2.5);
  const envyRate = clampPct((highEnvy / denom) * 72 + incidentBoost(hn.envyCount) + enviousNowCount * 2.5);
  const gluttonyRate = clampPct((highGluttony / denom) * 75 + incidentBoost(hn.gluttonyCount));
  const prideRate = clampPct((highPride / denom) * 75 + incidentBoost(hn.prideCount));
  const slothRate = clampPct((highSloth / denom) * 75 + incidentBoost(hn.slothCount));

  return {
    violenceRate,
    infidelityRate,
    greedRate,
    envyRate,
    gluttonyRate,
    prideRate,
    slothRate,
    violenceCount: hn.violenceCount,
    infidelityCount: hn.infidelityCount,
    greedCount: hn.greedCount,
    envyCount: hn.envyCount,
    gluttonyCount: hn.gluttonyCount,
    prideCount: hn.prideCount,
    slothCount: hn.slothCount,
    activeAffairsCount: activeAffairs,
    angryNowCount,
    enviousNowCount,
    greedyNowCount,
    avgFlawIntensity: Math.round(flawSum / denom),
    recentIncidents: hn.recentIncidents || [],
  };
}



