import {
  CivicNotification,
  CivilizationState,
  CivilizationTechNode,
  ExpeditionLog,
  LogEntry,
  ResourceStock,
  TechEraId,
  TechNodeId,
  WorldState,
} from './types';

export const ERA_TITLES: Record<TechEraId, string> = {
  gathering: 'Kỷ Nguyên I · Khai Thác & Thủ Công',
  transit: 'Kỷ Nguyên II · Hàng Hải & Tàu Điện Xanh',
  telecom: 'Kỷ Nguyên III · Viễn Thông & Điện Thoại',
  orbital: 'Kỷ Nguyên IV · Vệ Tinh Quỹ Đạo',
  interstellar: 'Kỷ Nguyên V · Chinh Phục Vũ Trụ',
};

const NEW_LANDS_POOL: Array<{ name: string; story: string }> = [
  {
    name: 'Quần Đảo San Hô Lam',
    story: 'Tìm thấy rặng san hô phát sáng và mỏ cát thạch anh trắng tinh khiết, ký hiệp ước trao đổi hạt giống.',
  },
  {
    name: 'Thương Cảng Nắng Vàng',
    story: 'Gặp gỡ cư dân đất liền hiếu khách, trao đổi tinh dầu thảo mộc lấy quặng sắt và bản đồ hải lưu.',
  },
  {
    name: 'Bờ Biển Rừng Tùng Tuyết',
    story: 'Khám phá vùng đất phương Bắc nhiều gỗ quý, suối nước nóng và kỹ thuật luyện hợp kim nhẹ.',
  },
  {
    name: 'Liên Bang Gió Bắc',
    story: 'Thiết lập tuyến giao thương năng lượng sạch đầu tiên giữa hai quốc gia bên kia đại dương.',
  },
  {
    name: 'Đảo Đá Quý Hoàng Hôn',
    story: 'Phát hiện mạch khoáng sản hiếm giúp chế tạo pin mặt trời hiệu suất cao và vi mạch silic.',
  },
  {
    name: 'Vịnh Thác Bạc',
    story: 'Mở trạm dừng chân hàng hải mới giúp các chuyến tàu thám hiểm vượt đại dương an toàn quanh năm.',
  },
];

const EXOPLANETS_POOL: Array<{ name: string; story: string }> = [
  {
    name: 'Hành tinh Lam Ngọc Kepler-9',
    story: 'Kính viễn vọng tàu thăm dò phát hiện đại dương nước lỏng, bầu khí quyển giàu oxy và mây trắng dịu mát.',
  },
  {
    name: 'Thế giới Rừng Mây Aurora',
    story: 'Hành tinh có thảm thực vật phát quang sinh học tự nhiên, nhiệt độ ôn hòa giống Thung Lũng Nắng Xanh.',
  },
  {
    name: 'Đại Dương Ánh Sao Veridia',
    story: 'Tàu vũ trụ gửi về tín hiệu rõ nét qua mạng vệ tinh: tìm thấy hai lục địa xanh chưa có dấu chân người.',
  },
  {
    name: 'Siêu Trái Đất Solara-IV',
    story: 'Quỹ đạo quanh ngôi sao lùn vàng ổn định, dồi dào khoáng sản và ánh nắng chan hòa 300 ngày/năm.',
  },
  {
    name: 'Hành tinh Cánh Đồng Tím Lyra',
    story: 'Ghi nhận dấu hiệu sinh quyển cổ đại và lập bản đồ hạ cánh đầu tiên cho thế hệ cư dân tương lai.',
  },
];

export const PHONE_CHAT_LINES: string[] = [
  'Alo, tối nay tan làm ra Quảng Trường ăn bánh nướng cùng mình nhé!',
  'Mình vừa nhắn tin qua điện thoại cho bạn ở bên kia sông rồi đấy!',
  'Sóng điện thoại từ tháp lá xanh hôm nay căng đét, gọi nghe rõ mồn một!',
  'Chờ chút mình mở điện thoại xem lịch bỏ phiếu mới của Hội Đồng nha!',
  'Vừa gọi video cho người nhà ở xóm bên, công nghệ mới tiện thật sự!',
];

export const SPACE_CHAT_LINES: string[] = [
  'Đêm nay nhìn lên bầu trời thấy vệ tinh của làng mình bay lấp lánh kìa!',
  'Tự hào quá, từ làng nhỏ ven sông mà nay chúng ta đã phóng tàu lên vũ trụ!',
  'Không biết trên hành tinh mới tàu vũ trụ vừa tìm ra có bầu trời xanh như ở đây không?',
];

export function createDefaultTechTree(): CivilizationTechNode[] {
  return [
    {
      id: 'resource_mining',
      era: 'gathering',
      eraLabel: 'Kỷ Nguyên I',
      name: 'Khai Thác Quặng & Vật Liệu',
      shortDesc:
        'Lập xưởng khai khoáng sinh thái ven đồi Bắc để khai thác gỗ, quặng sắt và cát thạch anh phục vụ chế tạo.',
      requires: [],
      costs: { knowledge: 25, timber: 40, ore: 18, silicon: 0, energy: 25, alloy: 0 },
      progress: 18,
      unlocked: false,
      unlockedDay: null,
      unlockBenefit: 'Xây Xưởng Khai Khoáng 3D · tăng gấp đôi sản lượng quặng, silic & mở luyện hợp kim',
    },
    {
      id: 'explorer_ship',
      era: 'transit',
      eraLabel: 'Kỷ Nguyên II',
      name: 'Đóng Thuyền Thám Hiểm Biển Xa',
      shortDesc:
        'Đóng tàu buồm năng lượng mặt trời ba thân cỡ lớn để cư dân vượt đại dương tìm vùng đất & quốc gia mới.',
      requires: ['resource_mining'],
      costs: { knowledge: 48, timber: 75, ore: 38, silicon: 8, energy: 45, alloy: 0 },
      progress: 0,
      unlocked: false,
      unlockedDay: null,
      unlockBenefit: 'Hạ thủy Tàu Thám Hiểm 3D ngoài vịnh · tự động khám phá quần đảo mới & giao thương',
    },
    {
      id: 'solar_tram',
      era: 'transit',
      eraLabel: 'Kỷ Nguyên II',
      name: 'Tàu Điện Năng Lượng Mặt Trời',
      shortDesc:
        'Xây tuyến đường ray xanh và tàu điện chạy bằng nắng kết nối các khu dân cư, chợ và phòng nghiên cứu.',
      requires: ['resource_mining'],
      costs: { knowledge: 56, timber: 55, ore: 62, silicon: 20, energy: 68, alloy: 6 },
      progress: 0,
      unlocked: false,
      unlockedDay: null,
      unlockBenefit: 'Xuất hiện Tàu Điện Xanh 3D chạy vòng quanh làng · tăng tốc nghiên cứu & năng suất',
    },
    {
      id: 'valley_phone',
      era: 'telecom',
      eraLabel: 'Kỷ Nguyên III',
      name: 'Điện Thoại Cầm Tay & Tháp Sóng',
      shortDesc:
        'Chế tạo vi mạch silic và dựng tháp viễn thông hình lá để mọi cư dân gọi điện, nhắn tin khắp thung lũng.',
      requires: ['solar_tram'],
      costs: { knowledge: 82, timber: 40, ore: 55, silicon: 52, energy: 90, alloy: 18 },
      progress: 0,
      unlocked: false,
      unlockedDay: null,
      unlockBenefit: 'Dựng Tháp Sóng Viễn Thông 3D phát sóng · cư dân dùng điện thoại liên lạc & tăng gắn kết',
    },
    {
      id: 'orbital_satellite',
      era: 'orbital',
      eraLabel: 'Kỷ Nguyên IV',
      name: 'Vệ Tinh Phủ Sóng Toàn Cầu',
      shortDesc:
        'Luyện hợp kim hàng không và đưa vệ tinh cánh mặt trời lên quỹ đạo phủ sóng viễn thông khắp hành tinh.',
      requires: ['valley_phone', 'explorer_ship'],
      costs: { knowledge: 118, timber: 35, ore: 75, silicon: 92, energy: 128, alloy: 44 },
      progress: 0,
      unlocked: false,
      unlockedDay: null,
      unlockBenefit: 'Vệ Tinh 3D bay trên quỹ đạo bầu trời · phủ sóng toàn cầu & nhân đôi tốc độ tri thức',
    },
    {
      id: 'starship_program',
      era: 'interstellar',
      eraLabel: 'Kỷ Nguyên V',
      name: 'Tàu Vũ Trụ Tìm Hành Tinh Mới',
      shortDesc:
        'Xây bệ phóng vũ trụ năng lượng sạch ven biển Đông và phóng tàu thám hiểm liên hành tinh vượt bầu khí quyển.',
      requires: ['orbital_satellite'],
      costs: { knowledge: 165, timber: 40, ore: 110, silicon: 125, energy: 190, alloy: 95 },
      progress: 0,
      unlocked: false,
      unlockedDay: null,
      unlockBenefit: 'Xây Bệ Phóng & Tàu Vũ Trụ 3D phóng lên bầu trời · tìm kiếm các hành tinh có thể sinh sống',
    },
  ];
}

export function createInitialCivilization(): CivilizationState {
  return {
    currentEra: 'gathering',
    eraTitle: ERA_TITLES.gathering,
    resources: {
      timber: 30,
      ore: 12,
      silicon: 4,
      energy: 22,
      alloy: 0,
    },
    techTree: createDefaultTechTree(),
    activeResearchId: 'resource_mining',
    discoveredLands: [],
    satellitesInOrbit: 0,
    spaceMissionsLaunched: 0,
    discoveredPlanets: [],
    expeditionLogs: [
      {
        id: 'exp-init-1',
        time: 'Ngày 1 · 07:30',
        type: 'mining',
        title: 'Khảo sát mỏ đá & rừng tre phía Bắc',
        discovery:
          'Các kỹ sư đầu tiên đánh dấu những mạch quặng sắt và cát thạch anh ven đồi để chuẩn bị cho kỷ nguyên chế tạo.',
        leaderName: 'Minh Khoa',
      },
    ],
    rocketLaunchTimer: 0,
  };
}

export function hydrateCivilization(
  raw: Partial<CivilizationState> | undefined | null
): CivilizationState {
  const base = createInitialCivilization();
  if (!raw || typeof raw !== 'object') return base;

  const rawById = new Map<string, CivilizationTechNode>();
  if (Array.isArray(raw.techTree)) {
    for (const node of raw.techTree) {
      if (node && typeof node.id === 'string') {
        rawById.set(node.id, node);
      }
    }
  }

  const mergedTree: CivilizationTechNode[] = base.techTree.map((def) => {
    const saved = rawById.get(def.id);
    if (!saved) return def;
    return {
      ...def,
      progress: typeof saved.progress === 'number' ? Math.max(0, Math.min(100, saved.progress)) : def.progress,
      unlocked: Boolean(saved.unlocked),
      unlockedDay: saved.unlockedDay ?? null,
    };
  });

  const safeResources: ResourceStock = {
    timber: Number.isFinite(raw.resources?.timber) ? Number(raw.resources!.timber) : base.resources.timber,
    ore: Number.isFinite(raw.resources?.ore) ? Number(raw.resources!.ore) : base.resources.ore,
    silicon: Number.isFinite(raw.resources?.silicon) ? Number(raw.resources!.silicon) : base.resources.silicon,
    energy: Number.isFinite(raw.resources?.energy) ? Number(raw.resources!.energy) : base.resources.energy,
    alloy: Number.isFinite(raw.resources?.alloy) ? Number(raw.resources!.alloy) : base.resources.alloy,
  };

  const era = computeHighestEra(mergedTree);

  return {
    currentEra: era,
    eraTitle: ERA_TITLES[era],
    resources: safeResources,
    techTree: mergedTree,
    activeResearchId:
      raw.activeResearchId && mergedTree.some((n) => n.id === raw.activeResearchId && !n.unlocked)
        ? raw.activeResearchId
        : pickNextAvailableTechId(mergedTree),
    discoveredLands: Array.isArray(raw.discoveredLands) ? raw.discoveredLands : [],
    satellitesInOrbit: typeof raw.satellitesInOrbit === 'number' ? raw.satellitesInOrbit : 0,
    spaceMissionsLaunched:
      typeof raw.spaceMissionsLaunched === 'number' ? raw.spaceMissionsLaunched : 0,
    discoveredPlanets: Array.isArray(raw.discoveredPlanets) ? raw.discoveredPlanets : [],
    expeditionLogs:
      Array.isArray(raw.expeditionLogs) && raw.expeditionLogs.length > 0
        ? raw.expeditionLogs
        : base.expeditionLogs,
    rocketLaunchTimer:
      typeof raw.rocketLaunchTimer === 'number' && raw.rocketLaunchTimer > 0
        ? raw.rocketLaunchTimer
        : 0,
  };
}

export function hasTech(world: WorldState, id: TechNodeId): boolean {
  return Boolean(world.civilization?.techTree.find((n) => n.id === id)?.unlocked);
}

export function isTechAvailable(techTree: CivilizationTechNode[], node: CivilizationTechNode): boolean {
  if (node.unlocked) return false;
  return node.requires.every((reqId) => Boolean(techTree.find((n) => n.id === reqId)?.unlocked));
}

function pickNextAvailableTechId(techTree: CivilizationTechNode[]): TechNodeId | null {
  const next = techTree.find((n) => isTechAvailable(techTree, n));
  return next ? next.id : null;
}

function computeHighestEra(techTree: CivilizationTechNode[]): TechEraId {
  const order: TechEraId[] = ['gathering', 'transit', 'telecom', 'orbital', 'interstellar'];
  let highestIdx = 0;
  for (const node of techTree) {
    if (node.unlocked) {
      const idx = order.indexOf(node.era);
      if (idx > highestIdx) highestIdx = idx;
    }
  }
  return order[highestIdx];
}

function canAffordTech(world: WorldState, node: CivilizationTechNode): boolean {
  const r = world.civilization.resources;
  const c = node.costs;
  return (
    world.knowledgePoints >= c.knowledge &&
    r.timber >= c.timber &&
    r.ore >= c.ore &&
    r.silicon >= c.silicon &&
    r.energy >= c.energy &&
    r.alloy >= c.alloy
  );
}

function computeReadinessRatio(world: WorldState, node: CivilizationTechNode): number {
  const r = world.civilization.resources;
  const c = node.costs;
  const checks: number[] = [];
  if (c.knowledge > 0) checks.push(Math.min(1, world.knowledgePoints / c.knowledge));
  if (c.timber > 0) checks.push(Math.min(1, r.timber / c.timber));
  if (c.ore > 0) checks.push(Math.min(1, r.ore / c.ore));
  if (c.silicon > 0) checks.push(Math.min(1, r.silicon / c.silicon));
  if (c.energy > 0) checks.push(Math.min(1, r.energy / c.energy));
  if (c.alloy > 0) checks.push(Math.min(1, r.alloy / c.alloy));
  if (checks.length === 0) return 1;
  return checks.reduce((a, b) => a + b, 0) / checks.length;
}

function pickLeaderName(world: WorldState): string {
  const candidates = world.citizens.filter(
    (c) =>
      c.job.includes('Nghiên cứu') ||
      c.job.includes('Kỹ sư') ||
      c.job.includes('Thủ công') ||
      c.values.innovation >= 65
  );
  const pool = candidates.length > 0 ? candidates : world.citizens;
  if (pool.length === 0) return 'Minh Khoa';
  return pool[Math.floor(Math.random() * pool.length)].name;
}

function formatTimeLabel(day: number, minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60) % 24;
  const m = Math.floor(minuteOfDay % 60);
  return `Ngày ${day} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface CivEventHooks {
  pushLog: (category: LogEntry['category'], text: string) => void;
  pushNotify: (payload: Omit<CivicNotification, 'id' | 'time'>) => void;
}

function pushExpeditionLog(world: WorldState, entry: Omit<ExpeditionLog, 'id' | 'time'>) {
  world.civilization.expeditionLogs.unshift({
    id: `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: formatTimeLabel(world.day, world.minuteOfDay),
    ...entry,
  });
  if (world.civilization.expeditionLogs.length > 28) {
    world.civilization.expeditionLogs.length = 28;
  }
}

function unlockTechNode(world: WorldState, node: CivilizationTechNode, hooks: CivEventHooks) {
  const civ = world.civilization;
  // Consume half of required physical materials on construction (knowledge is never lost!)
  civ.resources.timber = Math.max(0, Math.round(civ.resources.timber - node.costs.timber * 0.55));
  civ.resources.ore = Math.max(0, Math.round(civ.resources.ore - node.costs.ore * 0.55));
  civ.resources.silicon = Math.max(0, Math.round(civ.resources.silicon - node.costs.silicon * 0.55));
  civ.resources.energy = Math.max(0, Math.round(civ.resources.energy - node.costs.energy * 0.45));
  civ.resources.alloy = Math.max(0, Math.round(civ.resources.alloy - node.costs.alloy * 0.55));

  node.unlocked = true;
  node.progress = 100;
  node.unlockedDay = world.day;

  const newEra = computeHighestEra(civ.techTree);
  civ.currentEra = newEra;
  civ.eraTitle = ERA_TITLES[newEra];
  civ.activeResearchId = pickNextAvailableTechId(civ.techTree);

  const leader = pickLeaderName(world);

  // Milestone-specific immediate world rewards & discoveries
  if (node.id === 'resource_mining') {
    pushExpeditionLog(world, {
      type: 'mining',
      title: 'Khánh thành Xưởng Khai Khoáng Sinh Thái',
      discovery: `${leader} và đội kỹ sư mở mỏ quặng sắt & cát thạch anh thân thiện môi trường ở đồi Bắc, mở ra kỷ nguyên chế tạo phương tiện.`,
      leaderName: leader,
    });
  } else if (node.id === 'explorer_ship') {
    const land = NEW_LANDS_POOL[0];
    if (!civ.discoveredLands.includes(land.name)) {
      civ.discoveredLands.push(land.name);
    }
    pushExpeditionLog(world, {
      type: 'sea',
      title: `Hạ thủy Tàu Thám Hiểm & phát hiện ${land.name}`,
      discovery: `${leader} lái tàu buồm năng lượng mặt trời đầu tiên ra khơi, khám phá ${land.name}. ${land.story}`,
      leaderName: leader,
    });
  } else if (node.id === 'solar_tram') {
    pushExpeditionLog(world, {
      type: 'rail',
      title: 'Khai trương tuyến Tàu Điện Năng Lượng Mặt Trời',
      discovery: `${leader} vận hành chuyến tàu điện xanh đầu tiên chạy vòng quanh thung lũng, kết nối Chợ, Phòng Nghiên Cứu và các khu dân cư.`,
      leaderName: leader,
    });
  } else if (node.id === 'valley_phone') {
    pushExpeditionLog(world, {
      type: 'telecom',
      title: 'Cuộc gọi điện thoại đầu tiên tại thung lũng',
      discovery: `${leader} kích hoạt Tháp Sóng Viễn Thông Hình Lá; cư dân chính thức có điện thoại cầm tay để gọi điện & nhắn tin mọi lúc.`,
      leaderName: leader,
    });
  } else if (node.id === 'orbital_satellite') {
    civ.satellitesInOrbit = Math.max(1, civ.satellitesInOrbit + 1);
    pushExpeditionLog(world, {
      type: 'satellite',
      title: `Phóng thành công Vệ Tinh Nắng Xanh #${civ.satellitesInOrbit}`,
      discovery: `${leader} xác nhận vệ tinh đã vào quỹ đạo ổn định, phủ sóng viễn thông và bản đồ khí tượng toàn cầu!`,
      leaderName: leader,
    });
  } else if (node.id === 'starship_program') {
    civ.spaceMissionsLaunched += 1;
    civ.rocketLaunchTimer = 22; // 22 real seconds of dramatic 3D launch animation!
    const planet = EXOPLANETS_POOL[0];
    if (!civ.discoveredPlanets.includes(planet.name)) {
      civ.discoveredPlanets.push(planet.name);
    }
    pushExpeditionLog(world, {
      type: 'space',
      title: `Phóng Tàu Vũ Trụ #${civ.spaceMissionsLaunched} · Phát hiện ${planet.name}`,
      discovery: `${leader} chỉ huy vụ phóng lịch sử từ Bệ Phóng Ven Biển! ${planet.story}`,
      leaderName: leader,
    });
  }

  // Boost everyone's mood with collective pride
  for (const c of world.citizens) {
    c.mood = Math.min(100, c.mood + 6);
  }

  hooks.pushLog(
    'tech',
    `Bước nhảy văn minh (${node.eraLabel}): Cư dân đã hoàn thành "${node.name}"! ${node.unlockBenefit}.`
  );
  hooks.pushNotify({
    kind: 'tech',
    title: `Tiến hóa: ${node.name}`,
    message: `${node.eraLabel} — ${node.unlockBenefit}.`,
    targetTab: 'tech',
  });
}

export function stepCivilization(
  world: WorldState,
  dtGameMinutes: number,
  dtRealSec: number,
  hooks: CivEventHooks
) {
  const civ = world.civilization;
  if (!civ) return;

  // Tick down 3D rocket launch animation timer smoothly in real time
  if (civ.rocketLaunchTimer > 0) {
    civ.rocketLaunchTimer = Math.max(0, civ.rocketLaunchTimer - dtRealSec);
  }

  // Resource extraction scales naturally with population, weather, and unlocked eras
  const popScale = Math.max(0.6, world.citizens.length / 16);
  const miningUnlocked = hasTech(world, 'resource_mining');
  const shipUnlocked = hasTech(world, 'explorer_ship');
  const tramUnlocked = hasTech(world, 'solar_tram');
  const phoneUnlocked = hasTech(world, 'valley_phone');
  const satUnlocked = hasTech(world, 'orbital_satellite');

  const dayHours = dtGameMinutes / 60;
  const sunBonus = world.weather === 'sunny' ? 1.35 : world.weather === 'rain' ? 0.9 : 0.85;
  const transitBonus = tramUnlocked ? 1.35 : 1.0;

  const r = civ.resources;
  r.timber = Math.min(999, r.timber + dayHours * (miningUnlocked ? 3.2 : 1.8) * popScale * transitBonus);
  r.ore = Math.min(999, r.ore + dayHours * (miningUnlocked ? 2.8 : 0.9) * popScale * transitBonus);
  r.silicon = Math.min(
    999,
    r.silicon +
      dayHours *
        ((miningUnlocked ? 1.6 : 0.25) + (shipUnlocked ? 0.9 : 0)) *
        popScale *
        transitBonus
  );
  r.energy = Math.min(
    999,
    r.energy +
      dayHours *
        ((miningUnlocked ? 2.6 : 1.4) + (satUnlocked ? 2.2 : 0)) *
        sunBonus *
        popScale
  );
  if (miningUnlocked) {
    r.alloy = Math.min(
      999,
      r.alloy +
        dayHours *
          ((phoneUnlocked ? 1.8 : 0.75) + (satUnlocked ? 1.4 : 0)) *
          popScale *
          transitBonus
    );
  }

  // Extra knowledge boost from telecom & satellites
  if (phoneUnlocked || satUnlocked) {
    world.knowledgePoints += dayHours * (satUnlocked ? 1.8 : 0.7) * popScale;
  }

  // Ensure an active research target is chosen if any node is available
  let activeNode = civ.activeResearchId
    ? civ.techTree.find((n) => n.id === civ.activeResearchId && isTechAvailable(civ.techTree, n))
    : undefined;

  if (!activeNode) {
    const nextId = pickNextAvailableTechId(civ.techTree);
    civ.activeResearchId = nextId;
    activeNode = nextId ? civ.techTree.find((n) => n.id === nextId) : undefined;
  }

  if (activeNode) {
    const readiness = computeReadinessRatio(world, activeNode);
    const speedMult = (tramUnlocked ? 1.35 : 1) * (phoneUnlocked ? 1.25 : 1) * (satUnlocked ? 1.3 : 1);
    // Smoothly approach readiness*96 while gathering, and hit 100% once all costs are met!
    const targetCap = canAffordTech(world, activeNode) ? 100 : Math.min(94, readiness * 94);
    if (activeNode.progress < targetCap) {
      activeNode.progress = Math.min(
        targetCap,
        activeNode.progress + dayHours * (6.5 + readiness * 10) * speedMult
      );
    }

    if (activeNode.progress >= 99.5 && canAffordTech(world, activeNode)) {
      unlockTechNode(world, activeNode, hooks);
    }
  }
}

export function onCivilizationNewDay(world: WorldState, hooks: CivEventHooks) {
  const civ = world.civilization;
  if (!civ) return;

  // 1. Overseas sea expeditions discover new islands & trading nations
  if (hasTech(world, 'explorer_ship') && civ.discoveredLands.length < NEW_LANDS_POOL.length) {
    if (Math.random() < 0.55) {
      const nextLand = NEW_LANDS_POOL.find((l) => !civ.discoveredLands.includes(l.name));
      if (nextLand) {
        civ.discoveredLands.push(nextLand.name);
        civ.resources.ore = Math.min(999, civ.resources.ore + 18);
        civ.resources.silicon = Math.min(999, civ.resources.silicon + 15);
        world.knowledgePoints += 12;
        const leader = pickLeaderName(world);
        pushExpeditionLog(world, {
          type: 'sea',
          title: `Thám hiểm đại dương: Tìm thấy ${nextLand.name}`,
          discovery: `Thuyền trưởng ${leader} cập bến ${nextLand.name}. ${nextLand.story}`,
          leaderName: leader,
        });
        hooks.pushLog(
          'tech',
          `Thám hiểm biển xa: ${leader} cùng Tàu Thám Hiểm phát hiện ${nextLand.name} và mang về khoáng sản quý.`
        );
      }
    }
  }

  // 2. Additional orbital satellites for full planetary coverage
  if (hasTech(world, 'orbital_satellite') && civ.satellitesInOrbit < 6 && Math.random() < 0.42) {
    civ.satellitesInOrbit += 1;
    const leader = pickLeaderName(world);
    pushExpeditionLog(world, {
      type: 'satellite',
      title: `Vệ Tinh Quỹ Đạo #${civ.satellitesInOrbit} hòa mạng toàn cầu`,
      discovery: `${leader} hiệu chỉnh thành công vệ tinh mới, nâng độ phủ sóng liên lạc đại dương lên ${Math.min(100, civ.satellitesInOrbit * 18)}%.`,
      leaderName: leader,
    });
  }

  // 3. Autonomous Starship launches discovering new planets
  if (hasTech(world, 'starship_program') && Math.random() < 0.48) {
    launchStarshipMission(world, hooks);
  }
}

export function setFocusTech(world: WorldState, id: TechNodeId): boolean {
  const civ = world.civilization;
  if (!civ) return false;
  const node = civ.techTree.find((n) => n.id === id);
  if (!node || !isTechAvailable(civ.techTree, node)) return false;
  civ.activeResearchId = id;
  return true;
}

export function grantExpeditionSupply(world: WorldState, hooks: CivEventHooks): boolean {
  const civ = world.civilization;
  if (!civ) return false;

  const target =
    (civ.activeResearchId &&
      civ.techTree.find((n) => n.id === civ.activeResearchId && isTechAvailable(civ.techTree, n))) ||
    civ.techTree.find((n) => isTechAvailable(civ.techTree, n));

  const r = civ.resources;
  if (target) {
    // Generously top up materials & progress toward the active era so the player can experience every milestone smoothly
    r.timber = Math.min(999, Math.max(r.timber + 35, target.costs.timber));
    r.ore = Math.min(999, Math.max(r.ore + 32, target.costs.ore));
    r.silicon = Math.min(999, Math.max(r.silicon + 28, target.costs.silicon));
    r.energy = Math.min(999, Math.max(r.energy + 45, target.costs.energy));
    r.alloy = Math.min(999, Math.max(r.alloy + 24, target.costs.alloy));
    world.knowledgePoints = Math.max(world.knowledgePoints + 25, target.costs.knowledge);
    target.progress = Math.min(100, target.progress + 55);

    if (target.progress >= 100 && canAffordTech(world, target)) {
      unlockTechNode(world, target, hooks);
    } else {
      hooks.pushLog(
        'tech',
        `Cung ứng vật liệu & tri thức cho dự án "${target.name}" (tiến độ ${Math.round(target.progress)}%).`
      );
    }
    return true;
  }

  // All tech unlocked: boost resources for next space mission
  r.energy = Math.min(999, r.energy + 60);
  r.alloy = Math.min(999, r.alloy + 35);
  r.silicon = Math.min(999, r.silicon + 30);
  return true;
}

export function launchStarshipMission(world: WorldState, hooks: CivEventHooks): boolean {
  const civ = world.civilization;
  if (!civ || !hasTech(world, 'starship_program')) return false;

  civ.spaceMissionsLaunched += 1;
  civ.rocketLaunchTimer = 22;

  const nextPlanet = EXOPLANETS_POOL.find((p) => !civ.discoveredPlanets.includes(p.name));
  const leader = pickLeaderName(world);

  if (nextPlanet) {
    civ.discoveredPlanets.push(nextPlanet.name);
    pushExpeditionLog(world, {
      type: 'space',
      title: `Sứ mệnh Tàu Vũ Trụ #${civ.spaceMissionsLaunched} · Phát hiện ${nextPlanet.name}`,
      discovery: `Phi hành đoàn của ${leader} gửi tín hiệu về từ không gian sâu! ${nextPlanet.story}`,
      leaderName: leader,
    });
    hooks.pushLog(
      'tech',
      `Phóng Tàu Vũ Trụ #${civ.spaceMissionsLaunched}: ${leader} phát hiện hành tinh mới "${nextPlanet.name}"!`
    );
    hooks.pushNotify({
      kind: 'tech',
      title: `Phát hiện hành tinh: ${nextPlanet.name}`,
      message: `Tàu Vũ Trụ #${civ.spaceMissionsLaunched} do ${leader} chỉ huy vừa rời bệ phóng!`,
      targetTab: 'tech',
    });
  } else {
    pushExpeditionLog(world, {
      type: 'space',
      title: `Sứ mệnh Liên Hành Tinh #${civ.spaceMissionsLaunched}`,
      discovery: `Tàu vũ trụ năng lượng sạch của ${leader} tiếp tế cho các trạm nghiên cứu ngoài quỹ đạo và vẽ bản đồ tinh vân mới.`,
      leaderName: leader,
    });
    hooks.pushLog(
      'tech',
      `Tàu Vũ Trụ #${civ.spaceMissionsLaunched} rời bệ phóng ven biển Đông trong tiếng reo hò của cư dân!`
    );
  }
  return true;
}
