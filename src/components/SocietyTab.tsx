import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, HeartHandshake, Lightbulb, Scale, ShieldCheck } from 'lucide-react';
import { OFFICE_META, OFFICE_ORDER, VALUE_LABELS } from '../sim/engine';
import { SocialEventKind, WorldState } from '../sim/types';

interface SocietyTabProps {
  world: WorldState;
  onSelectCitizen: (citizenId: number) => void;
}

type SocialFilter = 'all' | 'romance' | 'drama';

const SOCIAL_KIND_META: Record<SocialEventKind, { label: string; colorClass: string }> = {
  marriage: { label: 'Kết hôn', colorClass: 'text-[#9e6b10] dark:text-[#f2c464]' },
  dating: { label: 'Hẹn hò', colorClass: 'text-[#b54d6d] dark:text-[#f59cb7]' },
  breakup: { label: 'Chia tay', colorClass: 'text-[#a34d3b] dark:text-[#f09d8d]' },
  drama: { label: 'Drama · Xung đột', colorClass: 'text-[#a85a1c] dark:text-[#f2b372]' },
  reconcile: { label: 'Hòa giải', colorClass: 'text-[#1f7046] dark:text-[#72dfa6]' },
  kindness: { label: 'Sẻ chia', colorClass: 'text-[#2b7a9b] dark:text-[#7ac4e0]' },
};

export const SocietyTab: React.FC<SocietyTabProps> = ({ world, onSelectCitizen }) => {
  const [socialFilter, setSocialFilter] = useState<SocialFilter>('all');

  const citizenMap = useMemo(() => {
    const map = new Map<number, string>();
    world.citizens.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [world.citizens]);

  const activeCouples = useMemo(() => {
    const pairs: Array<{ aId: number; aName: string; bId: number; bName: string; status: string }> = [];
    for (const c of world.citizens) {
      if (c.partnerId && c.id < c.partnerId) {
        const partner = world.citizens.find((p) => p.id === c.partnerId);
        if (partner) {
          pairs.push({
            aId: c.id,
            aName: c.name,
            bId: partner.id,
            bName: partner.name,
            status: c.relationshipStatus || 'Đã kết hôn',
          });
        }
      }
    }
    return pairs;
  }, [world.citizens]);

  const activeRivals = useMemo(() => {
    const pairs: Array<{ aId: number; aName: string; bId: number; bName: string }> = [];
    for (const c of world.citizens) {
      if (c.rivalId && c.id < c.rivalId) {
        const rival = world.citizens.find((r) => r.id === c.rivalId);
        if (rival) {
          pairs.push({ aId: c.id, aName: c.name, bId: rival.id, bName: rival.name });
        }
      }
    }
    return pairs;
  }, [world.citizens]);

  const filteredFeed = useMemo(() => {
    const feed = Array.isArray(world.socialFeed) ? world.socialFeed : [];
    if (socialFilter === 'romance') {
      return feed.filter(
        (ev) => ev.kind === 'dating' || ev.kind === 'marriage' || ev.kind === 'breakup'
      );
    }
    if (socialFilter === 'drama') {
      return feed.filter(
        (ev) => ev.kind === 'drama' || ev.kind === 'reconcile' || ev.kind === 'breakup'
      );
    }
    return feed;
  }, [world.socialFeed, socialFilter]);

  return (
    <div className="space-y-4">
      {/* Constitutional Balance Metrics */}
      <section className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3 text-center dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="font-mono-tabular text-lg font-bold text-[#1f7046] dark:text-[#72dfa6]">
            {world.freeWillIndex}%
          </div>
          <div className="mt-0.5 text-[11px] text-[#4e6257] dark:text-[#aec5b8]">
            Tự do ý chí
          </div>
        </div>
        <div className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3 text-center dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="font-mono-tabular text-lg font-bold text-[#3a579e] dark:text-[#96b2f5]">
            {world.lawOrderIndex}%
          </div>
          <div className="mt-0.5 text-[11px] text-[#4e6257] dark:text-[#aec5b8]">
            Thượng tôn luật
          </div>
        </div>
        <div className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3 text-center dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="font-mono-tabular text-lg font-bold text-[#b87b18] dark:text-[#f0c56c]">
            {world.harmony}%
          </div>
          <div className="mt-0.5 text-[11px] text-[#4e6257] dark:text-[#aec5b8]">
            Hòa điệu chung
          </div>
        </div>
      </section>

      {/* Social Feed: Marriages, Dating, Breakups, Ideological Drama & Reconciliation */}
      <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HeartHandshake className="h-4 w-4 text-[#b54d6d] dark:text-[#f59cb7]" />
            <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              Bảng Tin Xã Hội · Tình Cảm & Drama
            </h3>
          </div>
        </div>

        {/* Interactive Filter Segmented Control */}
        <div className="mb-3 flex items-center gap-1 rounded-lg bg-[#eef2ed] p-1 dark:bg-[#101c17]">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'romance', label: 'Tình cảm' },
              { id: 'drama', label: 'Drama & Hòa giải' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSocialFilter(tab.id)}
              className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                socialFilter === tab.id
                  ? 'bg-[#ffffff] text-[#17231d] shadow-xs dark:bg-[#1f342a] dark:text-[#f2f8f4]'
                  : 'text-[#4e6257] hover:text-[#17231d] dark:text-[#9cb6a8] dark:hover:text-[#edf6f1]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Current Couples & Active Rivalries Quick Index */}
        {(activeCouples.length > 0 || activeRivals.length > 0) && (
          <div className="mb-3 space-y-1.5 border-b border-[#e6ece5] pb-3 text-[11.5px] dark:border-[#263b31]">
            {activeCouples.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-[#4e6257] dark:text-[#a2bcad]">Cặp đôi:</span>
                {activeCouples.map((pair, idx) => (
                  <span key={`${pair.aId}-${pair.bId}`} className="inline-flex items-center gap-1 text-[#17231d] dark:text-[#edf6f1]">
                    <button
                      type="button"
                      onClick={() => onSelectCitizen(pair.aId)}
                      className="font-medium hover:underline"
                    >
                      {pair.aName}
                    </button>
                    <span className="text-[#8a9e92]">&</span>
                    <button
                      type="button"
                      onClick={() => onSelectCitizen(pair.bId)}
                      className="font-medium hover:underline"
                    >
                      {pair.bName}
                    </button>
                    <span className="text-[10.5px] text-[#5c7065] dark:text-[#98b2a4]">
                      ({pair.status === 'Đã kết hôn' ? 'Vợ chồng' : 'Hẹn hò'})
                    </span>
                    {idx < activeCouples.length - 1 && <span aria-hidden="true" className="text-[#a0b2a7]">·</span>}
                  </span>
                ))}
              </div>
            )}
            {activeRivals.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-[#a84436] dark:text-[#f09d8d]">Đang bất đồng:</span>
                {activeRivals.map((pair, idx) => (
                  <span key={`${pair.aId}-${pair.bId}`} className="inline-flex items-center gap-1 text-[#17231d] dark:text-[#edf6f1]">
                    <button
                      type="button"
                      onClick={() => onSelectCitizen(pair.aId)}
                      className="font-medium hover:underline"
                    >
                      {pair.aName}
                    </button>
                    <span className="text-[#8a9e92]">vs</span>
                    <button
                      type="button"
                      onClick={() => onSelectCitizen(pair.bId)}
                      className="font-medium hover:underline"
                    >
                      {pair.bName}
                    </button>
                    {idx < activeRivals.length - 1 && <span aria-hidden="true" className="text-[#a0b2a7]">·</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Live Social Events Feed */}
        {filteredFeed.length === 0 ? (
          <p className="py-2 text-xs text-[#5d7166] dark:text-[#98b2a4]">
            Chưa có sự kiện nào trong mục này — hãy quan sát thêm khi cư dân gặp gỡ và trò chuyện.
          </p>
        ) : (
          <div className="divide-y divide-[#e6ece5] dark:divide-[#263b31]">
            {filteredFeed.slice(0, 12).map((ev) => {
              const meta = SOCIAL_KIND_META[ev.kind] || SOCIAL_KIND_META.drama;
              return (
                <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-1.5 text-[10.5px]">
                    <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                    <span aria-hidden="true" className="text-[#8ea196]">·</span>
                    <span className="font-mono-tabular text-[#5d7166] dark:text-[#98b2a4]">
                      {ev.time}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    {ev.title}
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-[#45594e] dark:text-[#bfd4c8]">
                    {ev.detail}
                  </p>
                  {ev.citizenIds.length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      {ev.citizenIds.map((cid) => {
                        const cName = citizenMap.get(cid);
                        if (!cName) return null;
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => onSelectCitizen(cid)}
                            className="font-medium text-[#1f7046] hover:underline dark:text-[#72dfa6]"
                          >
                            Xem {cName} →
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Self-Elected Government & Enforcement Cabinet */}
      {world.government && (
        <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#24754b] dark:text-[#72dfa6]" />
            <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              Chính Quyền & Người Thực Thi Tự Bầu
            </h3>
          </div>
          <div className="space-y-2">
            {OFFICE_ORDER.map((officeId) => {
              const appt = world.government[officeId];
              if (!appt) return null;
              return (
                <button
                  key={officeId}
                  type="button"
                  onClick={() => onSelectCitizen(appt.citizenId)}
                  className="flex w-full items-start justify-between gap-2 rounded-lg border border-[#e3eae2] bg-[#f8faf7] p-2.5 text-left transition-colors hover:border-[#b5cabd] dark:border-[#293f34] dark:bg-[#101c17] dark:hover:border-[#3e5e4f]"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#1f7046] dark:text-[#72dfa6]">
                      {appt.officeTitle}
                    </div>
                    <div className="text-xs font-bold text-[#17231d] dark:text-[#f2f8f4]">
                      {appt.citizenName}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-[#4e6257] dark:text-[#b2c9bc]">
                      {appt.currentDuty}
                    </div>
                  </div>
                  <span className="font-mono-tabular shrink-0 text-[10.5px] text-[#5c7065] dark:text-[#9cb6a8]">
                    N{appt.electedDay} · {appt.voteShare}%
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Active Valley Laws with Live Execution Attribution */}
      <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
        <div className="mb-3 flex items-center gap-2">
          <Scale className="h-4 w-4 text-[#24754b] dark:text-[#72dfa6]" />
          <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
            Hiến Chương & Pháp Luật Đang Thực Thi ({world.activeLaws.length})
          </h3>
        </div>
        <div className="divide-y divide-[#e6ece5] dark:divide-[#263b31]">
          {world.activeLaws.map((law) => {
            const execOfficeTitle = law.executorOffice
              ? OFFICE_META[law.executorOffice]?.shortTitle
              : 'Chính Quyền';
            return (
              <div key={law.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    {law.title}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-[11px] text-[#55695e] dark:text-[#a2bcad]">
                    Ngày {law.enactedDay} · {law.voteShare}%
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#45594e] dark:text-[#bfd4c8]">
                  {law.ruleText}
                </p>
                <div className="mt-1.5 flex items-start gap-1.5 rounded-md bg-[#eff6f1] px-2.5 py-1.5 text-[11px] text-[#1c5c3b] dark:bg-[#142b21] dark:text-[#86e4b3]">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong className="font-semibold">
                      {execOfficeTitle} {law.executorName}:
                    </strong>{' '}
                    {law.executionStatus}
                  </span>
                </div>
                <div className="mt-1 text-[10.5px] text-[#5f7368] dark:text-[#96b0a2]">
                  Lĩnh vực: {VALUE_LABELS[law.category]}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Inventions Lab */}
      <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-[#c7861f] dark:text-[#f0c56c]" />
            <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              Viện Sáng Chế Năng Lượng
            </h3>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-[#1f7046] dark:text-[#72dfa6]">
            {Math.floor(world.knowledgePoints)} tri thức
          </span>
        </div>

        <div className="space-y-2.5">
          {world.inventions.map((inv) => {
            const progress = Math.min(
              100,
              Math.round((world.knowledgePoints / inv.cost) * 100)
            );
            return (
              <div
                key={inv.id}
                className="rounded-lg border border-[#e3eae2] bg-[#f8faf7] p-2.5 dark:border-[#293f34] dark:bg-[#101c17]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    {inv.name}
                  </span>
                  <span className="font-mono-tabular text-[11px] font-semibold text-[#1f7046] dark:text-[#72dfa6]">
                    {inv.unlocked
                      ? 'Đã ứng dụng'
                      : `${Math.min(Math.floor(world.knowledgePoints), inv.cost)}/${inv.cost}`}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#4e6257] dark:text-[#b2c9bc]">
                  {inv.desc}
                </p>
                {!inv.unlocked && (
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e2e9e1] dark:bg-[#24392f]">
                    <div
                      className="h-full rounded-full bg-[#247a50] dark:bg-[#62d69a]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Valley Chronicle Logs */}
      <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[#2b7a9b] dark:text-[#7ac4e0]" />
          <h3 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
            Biên Niên Sử Đời Sống Thung Lũng
          </h3>
        </div>
        <div className="divide-y divide-[#e6ece5] dark:divide-[#263b31]">
          {world.logs.slice(0, 24).map((log) => (
            <div key={log.id} className="py-2 first:pt-0 last:pb-0">
              <div className="font-mono-tabular text-[10.5px] text-[#5d7166] dark:text-[#98b2a4]">
                {log.time}
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-[#22342a] dark:text-[#ddebe3]">
                {log.text}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
