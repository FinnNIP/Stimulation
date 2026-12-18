import React, { useMemo, useState } from 'react';
import { ChevronRight, Trophy } from 'lucide-react';
import { computeExemplaryCitizens } from '../sim/engine';
import { WorldState } from '../sim/types';

interface ExemplaryCitizensBoardProps {
  world: WorldState;
  onSelectCitizen: (id: number) => void;
  onFocusCitizen: (id: number) => void;
}

const RANK_STYLE: Record<number, { num: string; bar: string }> = {
  1: {
    num: 'text-[#a36f0c] dark:text-[#f5c85c]',
    bar: 'bg-[#d4961a] dark:bg-[#f2c45a]',
  },
  2: {
    num: 'text-[#4d6257] dark:text-[#b4cabe]',
    bar: 'bg-[#247a50] dark:bg-[#6ee0a5]',
  },
  3: {
    num: 'text-[#96582a] dark:text-[#e8a774]',
    bar: 'bg-[#c27b43] dark:bg-[#e6a673]',
  },
};

export const ExemplaryCitizensBoard: React.FC<ExemplaryCitizensBoardProps> = ({
  world,
  onSelectCitizen,
  onFocusCitizen,
}) => {
  const [expanded, setExpanded] = useState(false);

  const ranked = useMemo(
    () => computeExemplaryCitizens(world, expanded ? 5 : 3),
    [world, expanded]
  );

  if (ranked.length === 0) return null;

  const maxContributions = Math.max(1, ...ranked.map((r) => r.contributions));

  return (
    <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3.5 dark:border-[#2c4338] dark:bg-[#16241f]">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
          <Trophy className="h-3.5 w-3.5 shrink-0 text-[#c48814] dark:text-[#f2c45a]" />
          <span>Bảng Vinh Danh · Cư dân tiêu biểu</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 whitespace-nowrap text-[10.5px] font-semibold text-[#1f6e45] hover:underline dark:text-[#78e0aa]"
        >
          {expanded ? 'Thu gọn Top 3' : 'Xem Top 5'}
        </button>
      </div>

      <p className="mb-2.5 text-[11px] leading-snug text-[#53685d] dark:text-[#9eb8aa]">
        Tôn vinh những cá nhân có nhiều đóng góp lao động, bầu cử và sự hài lòng cao nhất trong thung lũng.
      </p>

      <div className="divide-y divide-[#eaf0ea] border-t border-[#e8efe8] dark:divide-[#23372d] dark:border-[#24382e]">
        {ranked.map((entry) => {
          const style = RANK_STYLE[entry.rank] || {
            num: 'text-[#5c7065] dark:text-[#96b1a3]',
            bar: 'bg-[#2a7d53] dark:bg-[#6ad9a0]',
          };
          const contribPct = Math.max(
            12,
            Math.round((entry.contributions / maxContributions) * 100)
          );

          return (
            <button
              key={entry.citizen.id}
              type="button"
              onClick={() => {
                onSelectCitizen(entry.citizen.id);
                onFocusCitizen(entry.citizen.id);
              }}
              className="group flex w-full items-start gap-2.5 py-2.5 text-left transition-colors first:pt-2.5 last:pb-0.5 hover:bg-[#f4f9f5] dark:hover:bg-[#1b2e25]"
            >
              <span
                className={`font-mono-tabular w-5 shrink-0 pt-0.5 text-xs font-bold ${style.num}`}
              >
                0{entry.rank}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0 truncate text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    <span>{entry.citizen.name}</span>
                    <span className="font-normal text-[#586d62] dark:text-[#9fb9ab]">
                      {' '}
                      · {entry.citizen.job}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 font-mono-tabular text-[10.5px]">
                    <span className="font-semibold text-[#1d6640] dark:text-[#78e0aa]">
                      {entry.contributions} đóng góp
                    </span>
                    <span aria-hidden="true" className="text-[#889e92]">
                      ·
                    </span>
                    <span className="font-semibold text-[#9a6714] dark:text-[#f2c464]">
                      {entry.satisfaction}% hài lòng
                    </span>
                    <ChevronRight className="h-3 w-3 text-[#6a8074] opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1f7046] dark:text-[#92b0a0] dark:group-hover:text-[#78e0aa]" />
                  </div>
                </div>

                <div className="mt-1 truncate text-[10.5px] text-[#55695e] dark:text-[#9bb6a8]">
                  {entry.highlightSummary}
                </div>

                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#e5ede5] dark:bg-[#22362c]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                      style={{ width: `${contribPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
