import React, { useEffect, useState } from 'react';
import { Rocket, Scale, ShieldCheck, Vote, X } from 'lucide-react';
import { CivicNotification } from '../sim/types';

export interface CivicEventChannel {
  subscribe: (fn: (event: CivicNotification) => void) => () => void;
}

interface CivicEventToastsProps {
  channel: CivicEventChannel;
  initialEvents?: CivicNotification[];
  onInspectEvent: (event: CivicNotification) => void;
}

const TOAST_TTL_MS = 7000;
const MAX_VISIBLE_TOASTS = 3;

const KIND_STYLES: Record<
  CivicNotification['kind'],
  {
    accent: string;
    iconColor: string;
    badgeLabel: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  government: {
    accent: 'border-l-[#247a50] dark:border-l-[#66d99e]',
    iconColor: 'text-[#1f7046] dark:text-[#6fdba3]',
    badgeLabel: 'Chính quyền',
    Icon: ShieldCheck,
  },
  law: {
    accent: 'border-l-[#3d5a9e] dark:border-l-[#8eaaf2]',
    iconColor: 'text-[#365294] dark:text-[#96b2f5]',
    badgeLabel: 'Pháp luật',
    Icon: Scale,
  },
  ballot: {
    accent: 'border-l-[#c4831d] dark:border-l-[#f0c56c]',
    iconColor: 'text-[#b87816] dark:text-[#f0c56c]',
    badgeLabel: 'Bầu cử',
    Icon: Vote,
  },
  tech: {
    accent: 'border-l-[#6b4eb8] dark:border-l-[#b79cff]',
    iconColor: 'text-[#6145ad] dark:text-[#c2abff]',
    badgeLabel: 'Tiến hóa',
    Icon: Rocket,
  },
};

/**
 * Compact, zero-lag corner notification stack for major legal & political milestones.
 * Isolated via pub-sub channel so toast appearance & auto-dismiss never re-render App or 3D scene.
 */
export const CivicEventToasts: React.FC<CivicEventToastsProps> = React.memo(
  ({ channel, initialEvents, onInspectEvent }) => {
    const [items, setItems] = useState<CivicNotification[]>(() =>
      (initialEvents || []).slice(0, MAX_VISIBLE_TOASTS)
    );

    useEffect(() => {
      const timers = new Map<number, number>();

      const scheduleDismiss = (id: number) => {
        if (timers.has(id)) return;
        const t = window.setTimeout(() => {
          timers.delete(id);
          setItems((prev) => prev.filter((item) => item.id !== id));
        }, TOAST_TTL_MS);
        timers.set(id, t);
      };

      // Schedule auto-dismiss for any initial seed notifications
      (initialEvents || []).slice(0, MAX_VISIBLE_TOASTS).forEach((ev) => {
        scheduleDismiss(ev.id);
      });

      const unsubscribe = channel.subscribe((ev) => {
        setItems((prev) => {
          if (prev.some((p) => p.id === ev.id)) return prev;
          return [ev, ...prev].slice(0, MAX_VISIBLE_TOASTS);
        });
        scheduleDismiss(ev.id);
      });

      return () => {
        unsubscribe();
        timers.forEach((t) => clearTimeout(t));
        timers.clear();
      };
    }, [channel, initialEvents]);

    if (items.length === 0) return null;

    const dismiss = (id: number) => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    };

    return (
      <div
        aria-live="polite"
        aria-label="Thông báo sự kiện pháp luật và chính trị"
        className="pointer-events-none fixed left-4 top-[68px] z-20 flex w-[340px] max-w-[calc(100vw-32px)] flex-col gap-2"
      >
        {items.map((ev) => {
          const style = KIND_STYLES[ev.kind] || KIND_STYLES.government;
          const IconComp = style.Icon;
          return (
            <div
              key={ev.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border border-[#cfd9cf] border-l-[3.5px] bg-[#fbfaf6]/95 px-3 py-2.5 text-xs text-[#17231d] shadow-sm transition-opacity duration-200 dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#eef5f0] ${style.accent}`}
            >
              <IconComp className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
              <button
                type="button"
                onClick={() => {
                  onInspectEvent(ev);
                  dismiss(ev.id);
                }}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-[#17231d] dark:text-[#f2f8f4]">
                    {ev.title}
                  </span>
                  <span className="font-mono-tabular shrink-0 text-[10px] text-[#5c7065] dark:text-[#9bb5a7]">
                    {ev.time}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[#394c41] dark:text-[#cfe2d7]">
                  {ev.message}
                </p>
              </button>
              <button
                type="button"
                onClick={() => dismiss(ev.id)}
                aria-label="Đóng thông báo"
                className="shrink-0 rounded p-0.5 text-[#667a6f] hover:bg-[#e6ede5] hover:text-[#17231d] dark:text-[#98b2a4] dark:hover:bg-[#1c2f27] dark:hover:text-[#f2f8f4]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    );
  }
);

CivicEventToasts.displayName = 'CivicEventToasts';
