import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Eye, Scale, ShieldCheck, Vote } from 'lucide-react';
import { OFFICE_META, OFFICE_ORDER, VALUE_LABELS } from '../sim/engine';
import { WorldState } from '../sim/types';

interface BallotTabProps {
  world: WorldState;
  onSelectCitizen: (citizenId: number) => void;
}

export const BallotTab: React.FC<BallotTabProps> = ({
  world,
  onSelectCitizen,
}) => {
  const [filterProposalId, setFilterProposalId] = useState<string>('all');

  const election = world.currentElection;
  const eligibleCount = world.citizens.filter((c) => c.age >= 15).length;

  useEffect(() => {
    setFilterProposalId('all');
  }, [election.id]);

  const voteCounts = new Map<string, number>();
  election.proposals.forEach((p) => voteCounts.set(p.id, 0));
  election.ballots.forEach((b) => {
    voteCounts.set(b.proposalId, (voteCounts.get(b.proposalId) || 0) + 1);
  });

  const visibleBallots =
    filterProposalId === 'all'
      ? election.ballots
      : election.ballots.filter((b) => b.proposalId === filterProposalId);

  const allVoted = eligibleCount > 0 && election.ballots.length >= eligibleCount;

  return (
    <div className="flex flex-col gap-4">
      {/* Pure Observer Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#cde0d3] bg-[#edf6f0] px-3.5 py-2.5 text-xs text-[#1d4d34] dark:border-[#2e4c3d] dark:bg-[#14271f] dark:text-[#cde8d8]">
        <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[#23754b] dark:text-[#72dfa6]" />
        <div className="leading-relaxed">
          <span className="font-semibold">Chế độ Quan sát Thuần túy:</span> Cư dân tự sống bình thường, tự ứng cử, tự bỏ phiếu và tự kiểm phiếu — không hề biết có người quan sát từ bên ngoài.
        </div>
      </div>

      {/* Active Self-Governing Election */}
      <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#24754b] dark:text-[#72dfa6]">
              {election.kind === 'office'
                ? 'Bầu cử bộ máy chính quyền tự quản'
                : 'Trưng cầu luật pháp cộng đồng'}
            </div>
            <h3 className="mt-0.5 font-display text-base font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              {election.title}
            </h3>
            <p className="mt-1 text-xs text-[#4b5f54] dark:text-[#b2c9bc]">
              Mở Ngày {election.openedDay} · Hạn chót Ngày {election.closesDay} ·{' '}
              <span className="font-mono-tabular font-semibold text-[#1e6e44] dark:text-[#72dfa6]">
                {election.ballots.length}/{eligibleCount}
              </span>{' '}
              lá phiếu
            </p>
          </div>
          <Vote className="h-4 w-4 shrink-0 text-[#24754b] dark:text-[#72dfa6]" />
        </div>

        {/* Presiding Ballot Committee Status */}
        <div className="mt-3 rounded-lg border border-[#e3eae2] bg-[#f7f9f6] px-3 py-2 text-[11.5px] leading-relaxed text-[#384b40] dark:border-[#2a4035] dark:bg-[#101c17] dark:text-[#cce0d5]">
          <div className="font-semibold text-[#17231d] dark:text-[#eef6f1]">
            Ban Kiểm Phiếu tự quản:
          </div>
          <div>{election.presidingOfficial}</div>
          <div className="mt-1 text-[11px] text-[#4e6357] dark:text-[#a2bcad]">
            {allVoted
              ? 'Tất cả cử tri đã bỏ phiếu xong — Ban Kiểm Phiếu đang tự động công bố kết quả và bàn giao thực thi...'
              : 'Khi đủ 100% cử tri bỏ phiếu hoặc hết hạn, Ban Kiểm Phiếu sẽ tự động kiểm phiếu và phân công người thực hiện.'}
          </div>
        </div>

        {/* Proposals / Candidates Tallies */}
        <div className="mt-3.5 space-y-2.5">
          {election.proposals.map((prop) => {
            const count = voteCounts.get(prop.id) || 0;
            const pct =
              election.ballots.length > 0
                ? Math.round((count / election.ballots.length) * 100)
                : 0;
            const isActiveFilter = filterProposalId === prop.id;
            const execOfficeMeta = prop.executorOffice
              ? OFFICE_META[prop.executorOffice]
              : null;

            return (
              <button
                key={prop.id}
                type="button"
                onClick={() =>
                  setFilterProposalId(isActiveFilter ? 'all' : prop.id)
                }
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  isActiveFilter
                    ? 'border-[#267a50] bg-[#e9f5ee] dark:border-[#63d499] dark:bg-[#1a3327]'
                    : 'border-[#dfe7de] bg-[#fafbf9] hover:border-[#b5cabd] dark:border-[#2a4035] dark:bg-[#101c17] dark:hover:border-[#3e5e4f]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    {prop.title}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-xs font-bold text-[#1f7046] dark:text-[#72dfa6]">
                    {count} phiếu ({pct}%)
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#45594e] dark:text-[#bfd4c8]">
                  {prop.ruleText}
                </p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#596e62] dark:text-[#9eb7a9]">
                  <span>
                    {VALUE_LABELS[prop.category]} · {prop.proposedBy}
                  </span>
                  {execOfficeMeta && election.kind === 'law' && (
                    <span className="font-medium text-[#226e47] dark:text-[#72dfa6]">
                      Thực thi: {execOfficeMeta.shortTitle}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e2e9e1] dark:bg-[#24392f]">
                  <div
                    className="h-full rounded-full bg-[#247a50] transition-all duration-300 dark:bg-[#62d69a]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Self-Elected Cabinet Overview (Answers: Who executes everything?) */}
      {world.government && (
        <section className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 dark:border-[#2c4338] dark:bg-[#16241f]">
          <div className="mb-2.5 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#24754b] dark:text-[#72dfa6]" />
            <h4 className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              Bộ Máy Tự Quản Đương Nhiệm (Do Dân Bầu)
            </h4>
          </div>
          <div className="divide-y divide-[#e6ece5] dark:divide-[#263b31]">
            {OFFICE_ORDER.map((officeId) => {
              const appt = world.government[officeId];
              if (!appt) return null;
              return (
                <div
                  key={officeId}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#236f48] dark:text-[#72dfa6]">
                      {appt.officeTitle}
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectCitizen(appt.citizenId)}
                      className="mt-0.5 text-left text-xs font-bold text-[#17231d] hover:underline dark:text-[#f2f8f4]"
                    >
                      {appt.citizenName}
                    </button>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#4e6257] dark:text-[#b2c9bc]">
                      {appt.currentDuty}
                    </p>
                  </div>
                  <span className="font-mono-tabular shrink-0 rounded-md bg-[#edf4ee] px-2 py-0.5 text-[10.5px] font-semibold text-[#236f48] dark:bg-[#1c3328] dark:text-[#7de0ac]">
                    {appt.voteShare}% phiếu
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Individual Citizen Ballots & Wishes */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold text-[#17231d] dark:text-[#f0f7f3]">
            Từng lá phiếu & tâm tư cư dân ({visibleBallots.length})
          </h4>
          {filterProposalId !== 'all' && (
            <button
              type="button"
              onClick={() => setFilterProposalId('all')}
              className="text-xs font-medium text-[#226e47] hover:underline dark:text-[#72dfa6]"
            >
              Xem tất cả
            </button>
          )}
        </div>

        {visibleBallots.length === 0 ? (
          <div className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-4 text-xs text-[#51655a] dark:border-[#2c4338] dark:bg-[#16241f] dark:text-[#b2c9bc]">
            Chưa có lá phiếu nào cho lựa chọn này. Cư dân đang tự do suy nghĩ và ghé Quảng Trường bỏ phiếu.
          </div>
        ) : (
          <div className="divide-y divide-[#e6ece5] rounded-xl border border-[#d6dfd5] bg-[#ffffff] dark:divide-[#263b31] dark:border-[#2c4338] dark:bg-[#16241f]">
            {visibleBallots.map((b) => (
              <div key={`${b.citizenId}-${b.proposalId}`} className="p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCitizen(b.citizenId)}
                    className="text-left text-xs font-bold text-[#1d6640] hover:underline dark:text-[#78e0aa]"
                  >
                    {b.citizenName}
                  </button>
                  <span className="font-mono-tabular text-[11px] text-[#5c7065] dark:text-[#a2bcad]">
                    {b.citizenAge}t · {b.citizenJob} · {b.castAtLabel}
                  </span>
                </div>
                <div className="mt-1 text-[11.5px] font-semibold text-[#293c31] dark:text-[#dfede5]">
                  Chọn: {b.proposalTitle}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#1f3026] dark:text-[#e6f1eb]">
                  “{b.wishStatement}”
                </p>
                <div className="mt-1.5 flex items-start gap-1.5 text-[11px] text-[#4e6257] dark:text-[#acc4b7]">
                  <Scale className="mt-0.5 h-3 w-3 shrink-0 text-[#24754b] dark:text-[#72dfa6]" />
                  <span>{b.lawPledge}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completed Election History */}
      {world.electionHistory.length > 0 && (
        <section>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#17231d] dark:text-[#f0f7f3]">
            <Award className="h-3.5 w-3.5 text-[#c7861f] dark:text-[#f0c05a]" />
            Kết quả bầu cử đã kiểm phiếu & triển khai ({world.electionHistory.length})
          </h4>
          <div className="space-y-2">
            {world.electionHistory.slice(0, 6).map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-[#d6dfd5] bg-[#ffffff] p-3.5 text-xs dark:border-[#2c4338] dark:bg-[#16241f]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    {h.winningTitle}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-[11px] text-[#5c7065] dark:text-[#a2bcad]">
                    Ngày {h.closedDay} · {h.totalVotes} phiếu
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-[#1f7046] dark:text-[#72dfa6]">
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>Người thực hiện: {h.executedBy}</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#4b5f54] dark:text-[#b6cdc0]">
                  {h.winningRuleText}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
