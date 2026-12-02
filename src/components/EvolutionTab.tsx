import React from 'react';
import {
  Anchor,
  CheckCircle2,
  Compass,
  Cpu,
  Flame,
  Globe,
  Lock,
  Pickaxe,
  Radio,
  Rocket,
  Satellite,
  TrainFront,
  Trees,
  Zap,
} from 'lucide-react';
import { hasTech, isTechAvailable } from '../sim/civilization';
import { CivilizationTechNode, TechNodeId, WorldState } from '../sim/types';

interface EvolutionTabProps {
  world: WorldState;
  onFocusSpaceport: () => void;
}

const NODE_ICONS: Record<TechNodeId, React.ComponentType<{ className?: string }>> = {
  resource_mining: Pickaxe,
  explorer_ship: Anchor,
  solar_tram: TrainFront,
  valley_phone: Radio,
  orbital_satellite: Satellite,
  starship_program: Rocket,
};

export const EvolutionTab: React.FC<EvolutionTabProps> = ({
  world,
  onFocusSpaceport,
}) => {
  const civ = world.civilization;
  const r = civ.resources;
  const unlockedCount = civ.techTree.filter((n) => n.unlocked).length;
  const starshipReady = hasTech(world, 'starship_program');

  const renderCostSummary = (node: CivilizationTechNode) => {
    const parts: Array<{ label: string; have: number; need: number }> = [];
    if (node.costs.knowledge > 0)
      parts.push({ label: 'Tri thức', have: Math.floor(world.knowledgePoints), need: node.costs.knowledge });
    if (node.costs.timber > 0)
      parts.push({ label: 'Gỗ/Tre', have: Math.floor(r.timber), need: node.costs.timber });
    if (node.costs.ore > 0)
      parts.push({ label: 'Quặng', have: Math.floor(r.ore), need: node.costs.ore });
    if (node.costs.silicon > 0)
      parts.push({ label: 'Silic', have: Math.floor(r.silicon), need: node.costs.silicon });
    if (node.costs.energy > 0)
      parts.push({ label: 'Năng lượng', have: Math.floor(r.energy), need: node.costs.energy });
    if (node.costs.alloy > 0)
      parts.push({ label: 'Hợp kim', have: Math.floor(r.alloy), need: node.costs.alloy });

    return (
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono-tabular">
        {parts.map((p) => {
          const met = p.have >= p.need;
          return (
            <span
              key={p.label}
              className={
                met
                  ? 'text-[#1c6b42] dark:text-[#78e0aa]'
                  : 'text-[#66786e] dark:text-[#96afa1]'
              }
            >
              {p.label} {Math.min(p.have, p.need)}/{p.need}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Current Civilization Era Header — 100% Pure Observation of Autonomous Citizens */}
      <section className="rounded-xl border border-[#d6e0d6] bg-[#ffffff] p-3.5 dark:border-[#2a3f34] dark:bg-[#14231d]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#247a50] dark:text-[#72dfa6]">
              Tiến Hóa Văn Minh · {unlockedCount}/{civ.techTree.length} mốc
            </div>
            <h3 className="font-display mt-0.5 text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              {civ.eraTitle}
            </h3>
          </div>
          <Rocket className="h-5 w-5 shrink-0 text-[#247a50] dark:text-[#72dfa6]" />
        </div>

        <p className="mt-2 text-[11.5px] leading-relaxed text-[#4f6358] dark:text-[#a8c3b4]">
          Cư dân tự do khai thác vật liệu, tự chọn hướng nghiên cứu và tự quyết định thời điểm phóng vệ tinh hay tàu vũ trụ theo ý chí của riêng họ.
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#e8efe8] pt-2.5 text-center dark:border-[#22352c]">
          <div>
            <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              {civ.discoveredLands.length}
            </div>
            <div className="text-[11px] text-[#55695e] dark:text-[#9db8a9]">Vùng đất mới</div>
          </div>
          <div>
            <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              {civ.satellitesInOrbit}
            </div>
            <div className="text-[11px] text-[#55695e] dark:text-[#9db8a9]">Vệ tinh quỹ đạo</div>
          </div>
          <div>
            <div className="font-mono-tabular text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              {civ.discoveredPlanets.length}
            </div>
            <div className="text-[11px] text-[#55695e] dark:text-[#9db8a9]">Hành tinh mới</div>
          </div>
        </div>

        {starshipReady && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#d9e5da] bg-[#f6faf6] px-3 py-2 dark:border-[#294034] dark:bg-[#101f19]">
            <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#2c4236] dark:text-[#cde2d6]">
              <Flame className="h-3.5 w-3.5 text-[#c46b1d] dark:text-[#f2a855]" />
              <span>
                {civ.rocketLaunchTimer > 0
                  ? `Cư dân đang tự phóng tàu vũ trụ (${Math.ceil(civ.rocketLaunchTimer)}s)`
                  : `Đã phóng tự động ${civ.spaceMissionsLaunched} chuyến du hành vũ trụ`}
              </span>
            </div>
            <button
              type="button"
              onClick={onFocusSpaceport}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#cad7cb] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#24362c] hover:bg-[#edf3ec] dark:border-[#344d40] dark:bg-[#172922] dark:text-[#d7e8df] dark:hover:bg-[#1f342b]"
            >
              <Compass className="h-3 w-3" />
              <span>Xem bệ phóng</span>
            </button>
          </div>
        )}
      </section>

      {/* Resource Stockpile */}
      <section className="rounded-xl border border-[#d6e0d6] bg-[#ffffff] p-3.5 dark:border-[#2a3f34] dark:bg-[#14231d]">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#42554a] dark:text-[#a8c3b4]">
            Kho Vật Liệu & Năng Lượng Chế Tạo
          </h4>
          <span className="font-mono-tabular text-[11px] text-[#1f7046] dark:text-[#78e0aa]">
            Tri thức: {Math.floor(world.knowledgePoints)}
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 text-center">
          {[
            { label: 'Gỗ/Tre', val: Math.floor(r.timber), Icon: Trees, color: 'text-[#2b7d4b] dark:text-[#78e0aa]' },
            { label: 'Quặng', val: Math.floor(r.ore), Icon: Pickaxe, color: 'text-[#5b6670] dark:text-[#b7c4cf]' },
            { label: 'Silic', val: Math.floor(r.silicon), Icon: Cpu, color: 'text-[#217a9c] dark:text-[#6fd8f5]' },
            { label: 'Điện', val: Math.floor(r.energy), Icon: Zap, color: 'text-[#c4831d] dark:text-[#f2c86b]' },
            { label: 'Hợp kim', val: Math.floor(r.alloy), Icon: Globe, color: 'text-[#7351b3] dark:text-[#c2a8ff]' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#e5ede5] bg-[#f7faf7] px-1.5 py-2 dark:border-[#253a30] dark:bg-[#101c17]"
            >
              <item.Icon className={`mx-auto h-3.5 w-3.5 ${item.color}`} />
              <div className="font-mono-tabular mt-1 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                {item.val}
              </div>
              <div className="text-[10px] text-[#5c7065] dark:text-[#98b2a4]">{item.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Evolution Tech Tree (Pure Observation) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#42554a] dark:text-[#a8c3b4]">
            Cây Tiến Hóa Công Nghệ (I → V)
          </h4>
          <span className="text-[11px] text-[#5c7065] dark:text-[#98b2a4]">
            100% cư dân tự quyết
          </span>
        </div>

        <div className="space-y-2">
          {civ.techTree.map((node) => {
            const IconComp = NODE_ICONS[node.id];
            const available = isTechAvailable(civ.techTree, node);
            const isActive = civ.activeResearchId === node.id && !node.unlocked;
            const locked = !node.unlocked && !available;

            return (
              <div
                key={node.id}
                className={`rounded-xl border p-3 transition-colors ${
                  node.unlocked
                    ? 'border-[#b9d9c4] bg-[#f2f9f4] dark:border-[#2c5740] dark:bg-[#12281e]'
                    : isActive
                      ? 'border-[#247a50] bg-[#ffffff] shadow-xs dark:border-[#62d49a] dark:bg-[#162922]'
                      : available
                        ? 'border-[#d4ded4] bg-[#ffffff] dark:border-[#2a3f34] dark:bg-[#14231d]'
                        : 'border-[#e4ebe4] bg-[#f8faf8]/70 opacity-75 dark:border-[#22342b] dark:bg-[#111d18]/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        node.unlocked
                          ? 'bg-[#247a50] text-white'
                          : isActive
                            ? 'bg-[#e3f4ea] text-[#1c6b42] dark:bg-[#1e3d2f] dark:text-[#78e0aa]'
                            : 'bg-[#edf2ed] text-[#667a6f] dark:bg-[#1b2c25] dark:text-[#8ea89a]'
                      }`}
                    >
                      <IconComp className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#5c7065] dark:text-[#98b2a4]">
                        <span>{node.eraLabel}</span>
                        <span>·</span>
                        {node.unlocked ? (
                          <span className="font-semibold text-[#1c6b42] dark:text-[#78e0aa]">
                            Đã hoàn thành (Ngày {node.unlockedDay ?? 1})
                          </span>
                        ) : isActive ? (
                          <span className="font-semibold text-[#247a50] dark:text-[#78e0aa]">
                            Cư dân đang nghiên cứu ({Math.round(node.progress)}%)
                          </span>
                        ) : available ? (
                          <span>Đang chờ cư dân khởi xướng</span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5">
                            <Lock className="h-2.5 w-2.5" /> Cần mở mốc trước
                          </span>
                        )}
                      </div>
                      <h5 className="text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                        {node.name}
                      </h5>
                    </div>
                  </div>

                  {node.unlocked && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#247a50] dark:text-[#78e0aa]" />
                  )}
                </div>

                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#42554a] dark:text-[#bdd3c7]">
                  {node.shortDesc}
                </p>

                <div className="mt-1.5 text-[11px] font-medium text-[#21634a] dark:text-[#8de0b6]">
                  Hiệu ứng 3D: {node.unlockBenefit}
                </div>

                {!node.unlocked && !locked && (
                  <>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#e4ece5] dark:bg-[#1e3128]">
                      <div
                        className="h-full rounded-full bg-[#247a50] transition-all duration-300 dark:bg-[#66d99e]"
                        style={{ width: `${Math.max(4, Math.min(100, node.progress))}%` }}
                      />
                    </div>
                    {renderCostSummary(node)}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Discovered Lands & Exoplanets */}
      {(civ.discoveredLands.length > 0 || civ.discoveredPlanets.length > 0) && (
        <section className="rounded-xl border border-[#d6e0d6] bg-[#ffffff] p-3.5 dark:border-[#2a3f34] dark:bg-[#14231d]">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[#42554a] dark:text-[#a8c3b4]">
            Bản Đồ Khám Phá Đại Dương & Vũ Trụ
          </h4>
          {civ.discoveredLands.length > 0 && (
            <div className="mt-2">
              <div className="text-[11px] font-medium text-[#217a9c] dark:text-[#7adcf5]">
                Vùng đất & Quốc gia mới ngoài đại dương:
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#25362c] dark:text-[#d8ebe0]">
                {civ.discoveredLands.join(' · ')}
              </p>
            </div>
          )}
          {civ.discoveredPlanets.length > 0 && (
            <div className="mt-2.5 border-t border-[#e8efe8] pt-2 dark:border-[#22352c]">
              <div className="text-[11px] font-medium text-[#7c56c2] dark:text-[#c7b0ff]">
                Hành tinh tiềm năng ngoài hệ mặt trời:
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#25362c] dark:text-[#d8ebe0]">
                {civ.discoveredPlanets.join(' · ')}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Expedition & Space Chronicle */}
      <section className="rounded-xl border border-[#d6e0d6] bg-[#ffffff] p-3.5 dark:border-[#2a3f34] dark:bg-[#14231d]">
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#42554a] dark:text-[#a8c3b4]">
          Nhật Ký Khai Khoáng, Thám Hiểm & Vũ Trụ
        </h4>
        <div className="space-y-2.5">
          {civ.expeditionLogs.slice(0, 8).map((item) => (
            <div
              key={item.id}
              className="border-b border-[#edf2ed] pb-2 last:border-b-0 last:pb-0 dark:border-[#21332a]"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                  {item.title}
                </span>
                <span className="font-mono-tabular shrink-0 text-[10px] text-[#667a6f] dark:text-[#96afa1]">
                  {item.time}
                </span>
              </div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-[#42554a] dark:text-[#c2d7cb]">
                {item.discovery}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
