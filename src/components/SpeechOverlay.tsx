import React, { useEffect, useRef } from 'react';
import { Eye, EyeOff, MessageCircle } from 'lucide-react';
import { LatestSpeechItem } from '../sim/types';
import { SelectedCitizenOverlayFrame } from '../three/ValleyScene';

export interface SelectedTagChannel {
  subscribe: (fn: (frame: SelectedCitizenOverlayFrame) => void) => () => void;
}

interface SpeechOverlayProps {
  tagChannel: SelectedTagChannel;
  latestSpeech: LatestSpeechItem | null;
  showTicker: boolean;
  onToggleTicker: () => void;
  onFocusCitizen: (citizenId: number) => void;
}

/**
 * Zero-lag Speech & Selected-Citizen Overlay:
 * 1) Never floats multiple DOM popups over the WebGL canvas.
 * 2) Tracks ONLY the currently selected citizen at native 60 FPS via direct DOM ref mutations
 *    (zero React setState, zero layout thrash, zero box-shadow compositing overhead).
 * 3) Displays ambient village remarks in a quiet, fixed-position bottom-left 1-line ticker
 *    that only updates when a genuinely new remark occurs.
 */
export const SpeechOverlay: React.FC<SpeechOverlayProps> = React.memo(
  ({ tagChannel, latestSpeech, showTicker, onToggleTicker, onFocusCitizen }) => {
    const tagBoxRef = useRef<HTMLDivElement | null>(null);
    const nameRef = useRef<HTMLDivElement | null>(null);
    const subRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
      let lastVisible = false;
      let lastName = '';
      let lastSub = '';

      return tagChannel.subscribe((frame) => {
        const box = tagBoxRef.current;
        if (!box) return;

        if (!frame.visible) {
          if (lastVisible) {
            box.style.opacity = '0';
            lastVisible = false;
          }
          return;
        }

        box.style.transform = `translate3d(${Math.round(frame.x)}px, ${Math.round(frame.y)}px, 0) translate(-50%, -100%)`;
        if (!lastVisible) {
          box.style.opacity = '1';
          lastVisible = true;
        }
        if (nameRef.current && frame.name !== lastName) {
          nameRef.current.textContent = frame.name;
          lastName = frame.name;
        }
        if (subRef.current && frame.subtitle !== lastSub) {
          subRef.current.textContent = frame.subtitle;
          lastSub = frame.subtitle;
        }
      });
    }, [tagChannel]);

    return (
      <>
        {/* 60 FPS Direct-DOM Selected Citizen Badge (Zero React Re-renders) */}
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          <div
            ref={tagBoxRef}
            style={{
              opacity: 0,
              willChange: 'transform',
              contain: 'layout style paint',
            }}
            className="absolute left-0 top-0 max-w-[240px] rounded-lg border border-[#d6a336] bg-[#fffdf7] px-2.5 py-1.5 text-[#17231d] dark:border-[#e6b95c] dark:bg-[#14231c] dark:text-[#eef5f0]"
          >
            <div
              ref={nameRef}
              className="text-[10.5px] font-semibold text-[#1f6e46] dark:text-[#78dfa9]"
            />
            <div
              ref={subRef}
              className="truncate text-[11px] leading-snug text-[#26382e] dark:text-[#d8eae0]"
            />
          </div>
        </div>

        {/* Static Zero-Lag Village Conversation Ticker (Bottom-Left) */}
        <div className="pointer-events-none fixed bottom-20 left-4 z-20 max-w-[360px] sm:bottom-4">
          {showTicker && latestSpeech ? (
            <div className="pointer-events-auto flex items-start gap-2 rounded-xl border border-[#cfd9cf] bg-[#fbfaf6]/95 px-3 py-2 text-xs text-[#17231d] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#eef5f0]">
              <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#247a50] dark:text-[#72dfa6]" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onFocusCitizen(latestSpeech.citizenId)}
                    className="truncate font-semibold text-[#1d6640] hover:underline dark:text-[#78e0aa]"
                  >
                    {latestSpeech.citizenName}
                  </button>
                  <span className="text-[10.5px] text-[#5c7065] dark:text-[#9cb6a8]">
                    · {latestSpeech.citizenJob} · {latestSpeech.time}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[#27392f] dark:text-[#dcece3]">
                  “{latestSpeech.text}”
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleTicker}
                title="Ẩn dòng trò chuyện"
                aria-label="Ẩn dòng trò chuyện"
                className="shrink-0 rounded p-1 text-[#5f7368] hover:bg-[#e8efe7] hover:text-[#17231d] dark:text-[#9cb6a8] dark:hover:bg-[#1c2f27] dark:hover:text-[#f2f8f4]"
              >
                <EyeOff className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleTicker}
              title="Hiện dòng trò chuyện cư dân"
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-[#cfd9cf] bg-[#fbfaf6]/95 px-2.5 py-1.5 text-[11px] font-medium text-[#45594e] hover:text-[#17231d] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#aec5b8] dark:hover:text-[#f2f8f4]"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Lời thoại</span>
            </button>
          )}
        </div>
      </>
    );
  }
);

SpeechOverlay.displayName = 'SpeechOverlay';
