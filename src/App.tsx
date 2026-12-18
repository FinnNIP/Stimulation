import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudRain,
  CloudSnow,
  Compass,
  LineChart,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  Rocket,
  Scale,
  Sparkles,
  Sun,
  Sunrise,
  Users,
  Video,
  Volume2,
  VolumeX,
  Vote,
  X,
} from 'lucide-react';
import { ValleyAudioEngine } from './audio/ValleyAudio';
import { BallotTab } from './components/BallotTab';
import { CitizenTab } from './components/CitizenTab';
import { CivicEventChannel, CivicEventToasts } from './components/CivicEventToasts';
import { CloudNotesTab } from './components/CloudNotesTab';
import { EvolutionTab } from './components/EvolutionTab';
import { SocietyTab } from './components/SocietyTab';
import { SpeechOverlay, SelectedTagChannel } from './components/SpeechOverlay';
import { StatsTab } from './components/StatsTab';
import { StudioTab } from './components/StudioTab';
import {
  getFirebaseIdToken,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthState,
} from './lib/firebase';
import {
  requestCitizenAIDailyDiary,
  requestCitizenAIThought,
} from './lib/citizenAi';
import {
  createInitialWorld,
  formatClock,
  getDayPeriod,
  hydrateWorldState,
  SEASONS,
  setWorldSeason,
  setWorldWeather,
  stepSimulation,
} from './sim/engine';
import { CivicNotification, WeatherType, WorldState } from './sim/types';
import {
  CameraPreset,
  SelectedCitizenOverlayFrame,
  ValleySceneController,
} from './three/ValleyScene';

type DrawerTab = 'ballot' | 'tech' | 'stats' | 'citizen' | 'society' | 'cloud' | 'studio';

const DRAWER_TABS: Array<{
  id: DrawerTab;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'ballot', label: 'Hòm Phiếu', icon: <Vote className="h-3.5 w-3.5" /> },
  { id: 'tech', label: 'Tiến Hóa', icon: <Rocket className="h-3.5 w-3.5" /> },
  { id: 'citizen', label: 'Cư Dân', icon: <Users className="h-3.5 w-3.5" /> },
  { id: 'society', label: 'Pháp Luật', icon: <Scale className="h-3.5 w-3.5" /> },
  { id: 'stats', label: 'Thống Kê', icon: <LineChart className="h-3.5 w-3.5" /> },
  { id: 'cloud', label: 'Lưu Trữ', icon: <Cloud className="h-3.5 w-3.5" /> },
  { id: 'studio', label: 'Xưởng AI', icon: <Sparkles className="h-3.5 w-3.5" /> },
];

const LOCAL_AUTOSAVE_KEY = 'valley_world_autosave_v2';

function loadInitialWorldFromStorage(): WorldState {
  if (typeof window === 'undefined') return createInitialWorld();
  try {
    const raw = window.localStorage.getItem(LOCAL_AUTOSAVE_KEY);
    if (!raw) return createInitialWorld();
    const parsed = JSON.parse(raw) as Partial<WorldState>;
    return hydrateWorldState(parsed);
  } catch {
    return createInitialWorld();
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ValleySceneController | null>(null);
  const audioRef = useRef<ValleyAudioEngine | null>(null);
  const worldRef = useRef<WorldState>(loadInitialWorldFromStorage());
  const selectedCitizenIdRef = useRef<number | null>(null);
  const darkModeRef = useRef<boolean>(false);
  const userRef = useRef<User | null>(null);
  const archivedElectionIdsRef = useRef<Set<string>>(new Set());
  const aiCursorRef = useRef<number>(0);
  const aiBusyRef = useRef<boolean>(false);
  const lastAiDiaryDayRef = useRef<number>(worldRef.current.day);

  // Zero-React-state imperative pub-sub channel for 60 FPS selected-citizen tag
  const tagListenersRef = useRef<Set<(frame: SelectedCitizenOverlayFrame) => void>>(new Set());
  const tagChannel = useMemo<SelectedTagChannel>(
    () => ({
      subscribe: (fn) => {
        tagListenersRef.current.add(fn);
        return () => {
          tagListenersRef.current.delete(fn);
        };
      },
    }),
    []
  );

  // Isolated pub-sub channel for legal & political milestone toasts (zero App re-renders)
  const lastSeenNotifIdRef = useRef<number>(worldRef.current.nextNotificationId || 0);
  const civicEventListenersRef = useRef<Set<(ev: CivicNotification) => void>>(new Set());
  const civicEventChannel = useMemo<CivicEventChannel>(
    () => ({
      subscribe: (fn) => {
        civicEventListenersRef.current.add(fn);
        return () => {
          civicEventListenersRef.current.delete(fn);
        };
      },
    }),
    []
  );
  const initialCivicEvents = useMemo(
    () => worldRef.current.civicNotifications || [],
    []
  );

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    }
    return false;
  });
  const [audioOn, setAudioOn] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DrawerTab>('ballot');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showSpeechTicker, setShowSpeechTicker] = useState(true);
  const [selectedCitizenId, setSelectedCitizenId] = useState<number | null>(null);
  const [followingCitizenId, setFollowingCitizenId] = useState<number | null>(null);
  const [, setUiTick] = useState(0);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [hasDriveToken, setHasDriveToken] = useState(false);

  const triggerUiRefresh = useCallback(() => {
    setUiTick((v) => v + 1);
  }, []);

  // Sync Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    darkModeRef.current = darkMode;
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    selectedCitizenIdRef.current = selectedCitizenId;
  }, [selectedCitizenId]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Firebase Auth listener
  useEffect(() => {
    return subscribeAuthState((u, driveOk) => {
      setUser(u);
      setHasDriveToken(driveOk);
    });
  }, []);

  // Continuous persistence (every 2.5s + tab hide/unload) so server restarts or reloads never rewind citizens' lives
  useEffect(() => {
    const saveNow = () => {
      try {
        window.localStorage.setItem(LOCAL_AUTOSAVE_KEY, JSON.stringify(worldRef.current));
      } catch {
        // Ignore storage quota errors quietly
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    const interval = window.setInterval(saveNow, 2500);
    window.addEventListener('beforeunload', saveNow);
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', saveNow);
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', onVisibility);
      saveNow();
    };
  }, []);

  // Autonomous background Gemini AI mind & daily 1-sentence diary cycle (non-blocking)
  useEffect(() => {
    const controller = new AbortController();

    const runAutonomousAiPulse = async () => {
      const w = worldRef.current;
      if (
        w.speed <= 0 ||
        aiBusyRef.current ||
        w.citizens.length === 0 ||
        document.visibilityState === 'hidden'
      ) {
        return;
      }

      aiBusyRef.current = true;
      try {
        // When a new day starts, automatically write a 1-sentence Gemini diary entry for the observed or next citizen
        if (w.day > lastAiDiaryDayRef.current) {
          lastAiDiaryDayRef.current = w.day;
          const selected =
            selectedCitizenIdRef.current !== null
              ? w.citizens.find((c) => c.id === selectedCitizenIdRef.current) || null
              : null;
          const diaryTarget =
            (selected && !(selected.aiDiaryDays || []).includes(w.day) ? selected : null) ||
            w.citizens.find((c) => !(c.aiDiaryDays || []).includes(w.day)) ||
            null;
          if (diaryTarget) {
            await requestCitizenAIDailyDiary(w, diaryTarget, controller.signal);
            triggerUiRefresh();
            return;
          }
        }

        // Otherwise let one citizen reason independently about their current day, emotion & traits
        const selected =
          selectedCitizenIdRef.current !== null
            ? w.citizens.find((c) => c.id === selectedCitizenIdRef.current) || null
            : null;
        const useSelected = Boolean(selected && aiCursorRef.current % 2 === 0);
        const target = useSelected
          ? selected!
          : w.citizens[aiCursorRef.current % w.citizens.length];
        aiCursorRef.current += 1;

        if (target) {
          await requestCitizenAIThought(w, target, controller.signal);
          triggerUiRefresh();
        }
      } catch {
        // Background pulse errors stay non-intrusive; explicit triggers in CitizenTab surface full error details
      } finally {
        aiBusyRef.current = false;
      }
    };

    const interval = window.setInterval(runAutonomousAiPulse, 26000);
    return () => {
      window.clearInterval(interval);
      controller.abort();
    };
  }, [triggerUiRefresh]);

  // Mount Three.js 3D world ONCE inside isolated container ref
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    audioRef.current = new ValleyAudioEngine();
    let uiSyncAccum = 0;

    const controller = new ValleySceneController(mountEl, {
      getWorld: () => worldRef.current,
      getSelectedCitizenId: () => selectedCitizenIdRef.current,
      getDarkMode: () => darkModeRef.current,
      onSelectCitizen: (cid) => {
        setSelectedCitizenId(cid);
        setActiveTab('citizen');
        setDrawerOpen(true);
      },
      onFollowChange: (cid) => {
        setFollowingCitizenId(cid);
      },
      onStep: (dt) => {
        const w = worldRef.current;
        const prevHistoryLen = w.electionHistory.length;
        stepSimulation(w, dt);

        // If citizens just automatically finished counting a ballot, chime & archive quietly
        if (w.electionHistory.length > prevHistoryLen) {
          audioRef.current?.playBallotChime();
          const latest = w.electionHistory[0];
          if (latest && userRef.current && !archivedElectionIdsRef.current.has(latest.id)) {
            archivedElectionIdsRef.current.add(latest.id);
            getFirebaseIdToken()
              .then((idToken) => {
                if (!idToken) return;
                return fetch('/api/ballots', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${idToken}`,
                  },
                  body: JSON.stringify({
                    day: latest.closedDay,
                    electionTitle: latest.title,
                    winningProposal: `${latest.winningTitle} — ${latest.executedBy}`,
                    totalVotes: latest.totalVotes,
                    ballotsJson: JSON.stringify(latest.ballots),
                  }),
                });
              })
              .catch(() => {
                // Non-blocking background archive
              });
          }
        }

        // Emit any newly generated legal/political milestone notifications directly to toast stack
        if ((w.nextNotificationId || 0) > lastSeenNotifIdRef.current) {
          const fresh = (w.civicNotifications || [])
            .filter((n) => n.id > lastSeenNotifIdRef.current)
            .reverse();
          lastSeenNotifIdRef.current = w.nextNotificationId || lastSeenNotifIdRef.current;
          fresh.forEach((ev) => {
            civicEventListenersRef.current.forEach((fn) => fn(ev));
          });
        }

        if (w.speed > 0) {
          uiSyncAccum += dt;
          if (uiSyncAccum >= 1.1) {
            uiSyncAccum = 0;
            const h = (w.minuteOfDay / 60) % 24;
            audioRef.current?.setEnvironment(w.weather, h >= 19 || h < 5.5);
            setUiTick((n) => n + 1);
          }
        }
      },
      onSelectedTagFrame: (frame) => {
        tagListenersRef.current.forEach((fn) => fn(frame));
      },
    });

    sceneRef.current = controller;

    return () => {
      controller.dispose();
      sceneRef.current = null;
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  // Keyboard shortcut 'H' to toggle Zen Mode bottom dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleWeatherChange = (weather: WeatherType) => {
    setWorldWeather(worldRef.current, weather);
    triggerUiRefresh();
  };

  const handleSpeedChange = (speed: number) => {
    worldRef.current.speed = speed;
    triggerUiRefresh();
  };

  const handleToggleDayNight = () => {
    const h = (worldRef.current.minuteOfDay / 60) % 24;
    worldRef.current.minuteOfDay = h >= 7 && h < 19 ? 21 * 60 + 15 : 8 * 60 + 30;
    triggerUiRefresh();
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    sceneRef.current?.setCameraPreset(preset);
  };

  const handleToggleSpeechTicker = useCallback(() => {
    setShowSpeechTicker((s) => !s);
  }, []);

  const handleFocusCitizenFromTicker = useCallback((cid: number) => {
    setSelectedCitizenId(cid);
    setActiveTab('citizen');
    setDrawerOpen(true);
    sceneRef.current?.focusCitizen(cid);
  }, []);

  const handleInspectCivicEvent = useCallback((ev: CivicNotification) => {
    if (ev.citizenId) {
      setSelectedCitizenId(ev.citizenId);
      setActiveTab('citizen');
      setDrawerOpen(true);
      sceneRef.current?.focusCitizen(ev.citizenId);
      return;
    }
    setActiveTab(ev.targetTab);
    setDrawerOpen(true);
  }, []);

  const handleToggleAudio = () => {
    if (!audioRef.current) return;
    const active = audioRef.current.toggle();
    setAudioOn(active);
  };

  const handleSignIn = async () => {
    const res = await signInWithGoogle();
    setUser(res.user);
    setHasDriveToken(Boolean(res.driveAccessToken));
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    setUser(null);
    setHasDriveToken(false);
  };

  const handleRestoreWorld = (restored: WorldState) => {
    worldRef.current = hydrateWorldState(restored);
    try {
      window.localStorage.setItem(LOCAL_AUTOSAVE_KEY, JSON.stringify(worldRef.current));
    } catch {
      // Ignore storage quota errors
    }
    lastSeenNotifIdRef.current = worldRef.current.nextNotificationId;
    setSelectedCitizenId(null);
    sceneRef.current?.stopFollowing();
    triggerUiRefresh();
  };

  const world = worldRef.current;
  const openTab = (tab: DrawerTab) => {
    setActiveTab(tab);
    setDrawerOpen(true);
  };

  const eligibleVoters = world.citizens.filter((c) => c.age >= 15).length;
  const followingCitizen =
    followingCitizenId !== null
      ? world.citizens.find((c) => c.id === followingCitizenId) || null
      : null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#b5e1f7] text-[#17231d] dark:bg-[#0d1714] dark:text-[#eef5f0]">
      {/* Isolated Full-Bleed Three.js 3D Viewport */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Zero-Lag Selected Citizen 60 FPS Tag + Static Bottom-Left Village Speech Ticker */}
      <SpeechOverlay
        tagChannel={tagChannel}
        latestSpeech={world.latestSpeech}
        showTicker={showSpeechTicker}
        onToggleTicker={handleToggleSpeechTicker}
        onFocusCitizen={handleFocusCitizenFromTicker}
      />

      {/* Compact Corner Status Notifications for Legal & Political Milestones */}
      <CivicEventToasts
        channel={civicEventChannel}
        initialEvents={initialCivicEvents}
        onInspectEvent={handleInspectCivicEvent}
      />

      {/* Minimal Top-Left Unboxed World Header */}
      <header className="pointer-events-none absolute left-4 top-4 z-20 flex flex-col gap-1">
        <div className="pointer-events-auto inline-flex items-baseline gap-3 rounded-xl border border-[#d0dad0] bg-[#fbfaf6]/95 px-4 py-2.5 shadow-sm dark:border-[#2c4338] dark:bg-[#111e19]/95">
          <h1 className="font-display text-base font-semibold tracking-tight text-[#17231d] dark:text-[#f2f8f4] whitespace-nowrap">
            Thung Lũng Nắng Xanh
          </h1>
          <div className="hidden items-center gap-2 text-xs text-[#4b5f54] dark:text-[#b4cabe] sm:flex whitespace-nowrap">
            <span className="font-mono-tabular">Ngày {world.day}</span>
            <span aria-hidden="true">·</span>
            <span>Mùa {SEASONS[world.seasonIndex]}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">
              {formatClock(world.minuteOfDay)} {getDayPeriod(world.minuteOfDay)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{world.citizens.length} cư dân</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">Kho {Math.floor(world.foodStock)}</span>
          </div>
        </div>
      </header>

      {/* Top-Right Compact Action Cluster */}
      <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          title={darkMode ? 'Chuyển sang Giao diện Sáng' : 'Chuyển sang Giao diện Tối (Dark Mode)'}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d0dad0] bg-[#fbfaf6]/95 px-3 text-xs font-medium text-[#17231d] shadow-sm transition-colors hover:bg-[#eef2ed] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#eef5f0] dark:hover:bg-[#1c2f27] whitespace-nowrap"
        >
          {darkMode ? <Sun className="h-3.5 w-3.5 text-[#f0c56c]" /> : <Moon className="h-3.5 w-3.5 text-[#385270]" />}
          <span className="hidden md:inline">{darkMode ? 'Sáng' : 'Tối'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleAudio}
          title={audioOn ? 'Tắt âm thanh thung lũng' : 'Bật âm thanh tự nhiên'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#d0dad0] bg-[#fbfaf6]/95 text-[#17231d] shadow-sm transition-colors hover:bg-[#eef2ed] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#eef5f0] dark:hover:bg-[#1c2f27]"
        >
          {audioOn ? (
            <Volume2 className="h-4 w-4 text-[#236b46] dark:text-[#72dfa6]" />
          ) : (
            <VolumeX className="h-4 w-4 text-[#6c7f74] dark:text-[#8ea89a]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => openTab('ballot')}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#d0dad0] bg-[#fbfaf6]/95 px-3 text-xs font-semibold text-[#1c5e3c] shadow-sm transition-colors hover:bg-[#edf6f0] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#78e0aa] dark:hover:bg-[#1b3026] whitespace-nowrap"
        >
          <Vote className="h-3.5 w-3.5" />
          <span>Hòm Phiếu</span>
          <span className="font-mono-tabular text-[11px] opacity-85">
            {world.currentElection.ballots.length}/{eligibleVoters}
          </span>
        </button>

        <button
          type="button"
          onClick={() => openTab('tech')}
          className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#d0dad0] bg-[#fbfaf6]/95 px-3 text-xs font-semibold text-[#5a3fa0] shadow-sm transition-colors hover:bg-[#f1edf9] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#c7b0ff] dark:hover:bg-[#1e2636] sm:inline-flex whitespace-nowrap"
        >
          <Rocket className="h-3.5 w-3.5" />
          <span>Tiến Hóa</span>
        </button>

        <button
          type="button"
          onClick={() => openTab('stats')}
          className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#d0dad0] bg-[#fbfaf6]/95 px-3 text-xs font-medium text-[#17231d] shadow-sm transition-colors hover:bg-[#eef2ed] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#eef5f0] dark:hover:bg-[#1c2f27] lg:inline-flex whitespace-nowrap"
        >
          <LineChart className="h-3.5 w-3.5 text-[#c7861f] dark:text-[#f0c56c]" />
          <span>Thống Kê</span>
        </button>

        <button
          type="button"
          onClick={() => setDrawerOpen((o) => !o)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#247a50] px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1d6441] whitespace-nowrap"
        >
          {drawerOpen ? (
            <PanelRightClose className="h-3.5 w-3.5" />
          ) : (
            <PanelRightOpen className="h-3.5 w-3.5" />
          )}
          <span>Bảng Quan Sát</span>
        </button>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zen Mode) */}
      <div
        className={`fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center transition-transform duration-300 ${
          dockCollapsed ? 'translate-y-[calc(100%-24px)]' : 'translate-y-0'
        }`}
      >
        {followingCitizen && (
          <div className="mb-2 inline-flex max-w-[90vw] items-center gap-2 rounded-lg border border-[#247a50]/40 bg-[#153326]/95 px-3 py-1.5 text-xs text-[#edf8f2] shadow-md backdrop-blur-sm">
            <Video className="h-3.5 w-3.5 shrink-0 text-[#78e0aa]" />
            <span className="truncate font-semibold">
              Đang theo dõi: {followingCitizen.name}
            </span>
            <span className="hidden max-w-[220px] truncate text-[11px] text-[#b4d6c4] sm:inline">
              · {followingCitizen.activity}
            </span>
            <button
              type="button"
              onClick={() => sceneRef.current?.stopFollowing()}
              className="ml-1 inline-flex shrink-0 items-center gap-0.5 rounded bg-[#244c3a] px-2 py-0.5 text-[11px] font-medium text-[#e8f7ef] transition-colors hover:bg-[#2f634b]"
            >
              <X className="h-3 w-3" />
              <span>Dừng</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1.5 inline-flex items-center gap-1 rounded-md border border-[#d0dad0] bg-[#fbfaf6]/95 px-3 py-1 text-[11px] font-medium text-[#4b5f54] shadow-xs hover:text-[#17231d] dark:border-[#2c4338] dark:bg-[#111e19]/95 dark:text-[#aec5b8] dark:hover:text-[#f2f8f4]"
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="h-3 w-3" /> Hiện điều khiển (H)
            </>
          ) : (
            <>
              <ChevronDown className="h-3 w-3" /> Ẩn điều khiển (H)
            </>
          )}
        </button>

        <div className="flex max-w-[95vw] flex-wrap items-center justify-center gap-2 rounded-xl border border-[#d0dad0] bg-[#fbfaf6]/95 px-3 py-2 shadow-md dark:border-[#2c4338] dark:bg-[#111e19]/95">
          {/* Weather controls */}
          <div className="flex items-center gap-1 rounded-lg bg-[#eef2ed] p-0.5 dark:bg-[#1a2b24]">
            {(
              [
                { id: 'sunny', label: 'Nắng', icon: <Sun className="h-3.5 w-3.5" /> },
                { id: 'rain', label: 'Mưa', icon: <CloudRain className="h-3.5 w-3.5" /> },
                { id: 'snow', label: 'Tuyết', icon: <CloudSnow className="h-3.5 w-3.5" /> },
                { id: 'fog', label: 'Sương mù', icon: <CloudFog className="h-3.5 w-3.5" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleWeatherChange(item.id)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  world.weather === item.id
                    ? 'bg-[#2b7a9b] text-white'
                    : 'text-[#3f5247] hover:text-[#17231d] dark:text-[#bdd3c7] dark:hover:text-[#f2f8f4]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* 4-Season Cycle Selector */}
          <div className="flex items-center gap-0.5 rounded-lg bg-[#eef2ed] p-0.5 dark:bg-[#1a2b24]">
            {SEASONS.map((seasonLabel, idx) => (
              <button
                key={seasonLabel}
                type="button"
                onClick={() => {
                  setWorldSeason(worldRef.current, idx);
                  triggerUiRefresh();
                }}
                title={`Chuyển sang Mùa ${seasonLabel}`}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  world.seasonIndex === idx
                    ? 'bg-[#b37422] text-white'
                    : 'text-[#3f5247] hover:text-[#17231d] dark:text-[#bdd3c7] dark:hover:text-[#f2f8f4]'
                }`}
              >
                {seasonLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleToggleDayNight}
            className="inline-flex items-center gap-1 rounded-lg border border-[#d2dad1] px-2.5 py-1.5 text-xs font-medium text-[#25362c] transition-colors hover:bg-[#eef2ed] dark:border-[#324a3e] dark:text-[#dcece3] dark:hover:bg-[#1c2f27] whitespace-nowrap"
          >
            <Sunrise className="h-3.5 w-3.5" />
            <span>Ngày / Đêm</span>
          </button>

          {/* Speed Controls */}
          <div className="flex items-center gap-1 rounded-lg bg-[#eef2ed] p-0.5 dark:bg-[#1a2b24]">
            {[
              { s: 0, label: 'Dừng', icon: <Pause className="h-3 w-3" /> },
              { s: 1, label: '1x', icon: <Play className="h-3 w-3" /> },
              { s: 5, label: '5x', icon: null },
              { s: 15, label: '15x', icon: null },
            ].map((item) => (
              <button
                key={item.s}
                type="button"
                onClick={() => handleSpeedChange(item.s)}
                className={`font-mono-tabular inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  world.speed === item.s
                    ? 'bg-[#247a50] text-white'
                    : 'text-[#3f5247] hover:text-[#17231d] dark:text-[#bdd3c7] dark:hover:text-[#f2f8f4]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Camera Views */}
          <div className="hidden items-center gap-1 border-l border-[#dce3db] pl-2 dark:border-[#2c4338] md:flex">
            <Compass className="h-3.5 w-3.5 text-[#667a6f] dark:text-[#98b2a4]" />
            {(
              [
                { id: 'overview', label: 'Toàn cảnh' },
                { id: 'plaza', label: 'Quảng trường' },
                { id: 'bay', label: 'Vịnh biển' },
                { id: 'airport', label: 'Sân bay' },
                { id: 'harbor', label: 'Bến tàu' },
              ] as const
            ).map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => handleCameraPreset(cam.id)}
                className="rounded-md px-2 py-1 text-xs font-medium text-[#3f5247] transition-colors hover:bg-[#eef2ed] hover:text-[#17231d] dark:text-[#bdd3c7] dark:hover:bg-[#1c2f27] dark:hover:text-[#f2f8f4] whitespace-nowrap"
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Collapsible Right Drawer — Clean 3x2 Grid Tab Bar (Zero Horizontal Scrollbar!) & High-Contrast Dual Theme */}
      <aside
        className={`fixed bottom-4 right-4 top-16 z-30 flex w-[430px] max-w-[calc(100vw-24px)] flex-col rounded-2xl border border-[#cfd9cf] bg-[#f6f8f5] shadow-2xl transition-transform duration-200 dark:border-[#2e463a] dark:bg-[#0f1916] ${
          drawerOpen
            ? 'translate-x-0 opacity-100'
            : 'pointer-events-none translate-x-[calc(100%+28px)] opacity-0'
        }`}
      >
        {/* Dedicated Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#dde4dc] px-4 py-2.5 dark:border-[#24382e]">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-sm font-semibold text-[#17231d] dark:text-[#f2f8f4]">
              Bảng Quan Sát Thung Lũng
            </span>
            <span className="font-mono-tabular text-[11px] text-[#55695e] dark:text-[#a2bcad]">
              Ngày {world.day}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Đóng bảng"
            className="rounded-lg p-1.5 text-[#51655a] transition-colors hover:bg-[#e6ede5] hover:text-[#17231d] dark:text-[#b2c9bc] dark:hover:bg-[#1c2f27] dark:hover:text-[#f2f8f4]"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Balanced 2-Row Tab Bar — Every tab 100% visible with zero horizontal scrolling */}
        <nav
          aria-label="Chuyển mục quan sát"
          className="flex flex-wrap gap-1.5 border-b border-[#dde4dc] bg-[#edf2ec]/60 p-2.5 dark:border-[#24382e] dark:bg-[#12201b]"
        >
          {DRAWER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-w-[92px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#247a50] text-white shadow-xs'
                    : 'border border-transparent bg-[#ffffff] text-[#35483d] hover:border-[#c3d3c6] hover:text-[#17231d] dark:bg-[#192a23] dark:text-[#cde0d5] dark:hover:border-[#395547] dark:hover:text-[#f4faf6]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Drawer Content */}
        <div className="valley-scroll flex-1 overflow-y-auto p-4">
          {activeTab === 'ballot' && (
            <BallotTab
              world={world}
              onSelectCitizen={(cid) => {
                setSelectedCitizenId(cid);
                setActiveTab('citizen');
                sceneRef.current?.focusCitizen(cid);
              }}
            />
          )}

          {activeTab === 'tech' && (
            <EvolutionTab
              world={world}
              onFocusSpaceport={() => {
                sceneRef.current?.setCameraPreset('spaceport');
              }}
            />
          )}

          {activeTab === 'stats' && (
            <StatsTab world={world} darkMode={darkMode} />
          )}

          {activeTab === 'citizen' && (
            <CitizenTab
              world={world}
              selectedCitizenId={selectedCitizenId}
              followingCitizenId={followingCitizenId}
              onSelectCitizen={(cid) => {
                setSelectedCitizenId(cid);
                if (cid === null) {
                  sceneRef.current?.stopFollowing();
                }
              }}
              onFocusCitizen={(cid) => sceneRef.current?.focusCitizen(cid)}
              onStopFollow={() => sceneRef.current?.stopFollowing()}
              onWorldMutated={triggerUiRefresh}
            />
          )}

          {activeTab === 'society' && (
            <SocietyTab
              world={world}
              onSelectCitizen={(cid) => {
                setSelectedCitizenId(cid);
                setActiveTab('citizen');
                sceneRef.current?.focusCitizen(cid);
              }}
            />
          )}

          {activeTab === 'cloud' && (
            <CloudNotesTab
              user={user}
              hasDriveToken={hasDriveToken}
              world={world}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onRestoreWorld={handleRestoreWorld}
            />
          )}

          {activeTab === 'studio' && (
            <StudioTab
              world={world}
              onCaptureValleySnapshot={() =>
                sceneRef.current ? sceneRef.current.captureDataUrl() : null
              }
            />
          )}
        </div>
      </aside>
    </div>
  );
}
