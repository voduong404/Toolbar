import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  Camera,
  ChevronDown,
  Globe,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scan,
  Smartphone,
  Square,
  Sun,
  Trash2,
  Video,
} from 'lucide-react';
import { AndroidInstallModal } from './components/AndroidInstallModal';
import {
  ControlMenuModal,
  type ControlMenuTab,
  type ToolFormPayload,
} from './components/ControlMenuModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { FloatingPanel, type PanelStatus } from './components/FloatingPanel';
import {
  ensureSystemTools,
  getToolDisplayName,
  isSystemToolId,
  renderToolIcon,
  STARTER_LIBRARY,
  STARTER_TOOLBAR_IDS,
} from './components/IconLibrary';
import {
  ReorderableToolList,
  type DragGhostState,
} from './components/ReorderableToolList';
import { HStack, VStack } from './components/StackPrimitives';
import {
  ToolbarDivider,
  ToolbarSlot,
  type TooltipPayload,
} from './components/ToolbarSlot';
import {
  formatDuration,
  getTranslations,
  isValidLanguage,
  LANGUAGE_OPTIONS,
  type Language,
} from './i18n';
import { getAccentOption, type ToolItem } from './types/toolbar';
import lightWallpaper from './assets/images/macos_canvas_light_1798632850938.jpg';
import darkWallpaper from './assets/images/macos_canvas_dark_1798632850079.jpg';

type RecordingState = 'idle' | 'recording' | 'paused';

const LIGHT_WALLPAPER = lightWallpaper;
const DARK_WALLPAPER = darkWallpaper;
const EDGE_MARGIN = 12;
const DEFAULT_PANEL_POS = { x: 36, y: 108 };

const STORAGE_KEYS = {
  theme: 'nspanel-theme',
  lang: 'nspanel-lang',
  collapsed: 'nspanel-collapsed',
  library: 'nspanel-library',
  toolbarIds: 'nspanel-toolbar-ids',
  position: 'nspanel-toolbar-pos',
};

function getInitialTheme(): boolean {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore storage errors
  }
  return false;
}

function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.lang);
    if (isValidLanguage(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'vi';
}

function getInitialCollapsed(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.collapsed) === 'true';
  } catch {
    return false;
  }
}

function getInitialLibrary(): ToolItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.library);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (item): item is ToolItem =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as ToolItem).id === 'string' &&
            typeof (item as ToolItem).name === 'string' &&
            typeof (item as ToolItem).iconKey === 'string'
        );
        if (valid.length > 0) return ensureSystemTools(valid);
      }
    }
  } catch {
    // Ignore storage errors
  }
  return ensureSystemTools(STARTER_LIBRARY);
}

function getInitialToolbarIds(library: ToolItem[]): string[] {
  const validSet = new Set(
    library
      .filter((item) => !isSystemToolId(item.id) && item.id !== 'starter-camera')
      .map((item) => item.id)
  );
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.toolbarIds);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const filtered = parsed.filter(
          (id): id is string => typeof id === 'string' && validSet.has(id)
        );
        return Array.from(new Set(filtered));
      }
    }
  } catch {
    // Ignore storage errors
  }
  return STARTER_TOOLBAR_IDS.filter((id) => validSet.has(id));
}

function generateToolId(): string {
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(getInitialTheme);
  const [lang, setLang] = useState<Language>(getInitialLanguage);
  const [isCollapsed, setIsCollapsed] = useState<boolean>(getInitialCollapsed);
  const [library, setLibrary] = useState<ToolItem[]>(getInitialLibrary);
  const [toolbarIds, setToolbarIds] = useState<string[]>(() =>
    getInitialToolbarIds(getInitialLibrary())
  );
  const [activeToolId, setActiveToolId] = useState<string>('starter-select');
  const [recordingState, setRecordingState] = useState<RecordingState>('idle');
  const [recordSeconds, setRecordSeconds] = useState<number>(0);
  const [captureFlash, setCaptureFlash] = useState<boolean>(false);
  const [showBounds, setShowBounds] = useState<boolean>(false);
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [lightImgError, setLightImgError] = useState<boolean>(false);
  const [darkImgError, setDarkImgError] = useState<boolean>(false);
  const [tooltip, setTooltip] = useState<TooltipPayload | null>(null);
  const [dragGhost, setDragGhost] = useState<DragGhostState | null>(null);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [menuTab, setMenuTab] = useState<ControlMenuTab>('create');
  const [androidModalOpen, setAndroidModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const { isInstallable, isInstalled, isIOS, isNative, install: installPWA } =
    usePWAInstall();

  const isReorderingRef = useRef<boolean>(false);
  const deleteZoneRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const t = getTranslations(lang);

  const [panelStatus, setPanelStatus] = useState<PanelStatus>({
    x: DEFAULT_PANEL_POS.x,
    y: DEFAULT_PANEL_POS.y,
    width: 60,
    height: 360,
    isDragging: false,
    clampedEdges: { left: false, right: false, top: false, bottom: false },
    tooltipSide: 'right',
  });

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  // Tick elapsed duration strictly while actively recording
  useEffect(() => {
    if (recordingState !== 'recording') return;
    const timer = window.setInterval(() => {
      setRecordSeconds((sec) => sec + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recordingState]);

  // Persist theme, language, collapse, archive library, and toolbar ids
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEYS.lang, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.collapsed, String(isCollapsed));
    } catch {
      // Ignore storage errors
    }
  }, [isCollapsed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(library));
    } catch {
      // Ignore storage errors
    }
  }, [library]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.toolbarIds, JSON.stringify(toolbarIds));
    } catch {
      // Ignore storage errors
    }
  }, [toolbarIds]);

  const handleToggleCollapse = useCallback(() => {
    setTooltip(null);
    setIsCollapsed((prev) => !prev);
  }, []);

  const handleStatusChange = useCallback((status: PanelStatus) => {
    setPanelStatus(status);
    if (status.isDragging) {
      setTooltip(null);
    }
  }, []);

  const openMenu = useCallback((tab: ControlMenuTab) => {
    setTooltip(null);
    setMenuTab(tab);
    setMenuOpen(true);
  }, []);

  const handleLanguageSelect = useCallback((nextLang: Language) => {
    setLang(nextLang);
  }, []);

  const handleScreenshot = useCallback(() => {
    setTooltip(null);
    setCaptureFlash(true);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setCaptureFlash(false);
      flashTimerRef.current = null;
    }, 180);
    showToast(t.toastScreenshotTaken);
  }, [showToast, t.toastScreenshotTaken]);

  const handleStartRecording = useCallback(() => {
    setTooltip(null);
    setRecordSeconds(0);
    setRecordingState('recording');
    showToast(t.toastRecordStarted);
  }, [showToast, t.toastRecordStarted]);

  const handleTogglePauseRecording = useCallback(() => {
    setTooltip(null);
    setRecordingState((prev) => {
      if (prev === 'recording') {
        showToast(t.toastRecordPaused);
        return 'paused';
      }
      if (prev === 'paused') {
        showToast(t.toastRecordResumed);
        return 'recording';
      }
      return prev;
    });
  }, [showToast, t.toastRecordPaused, t.toastRecordResumed]);

  const handleStopRecording = useCallback(() => {
    setTooltip(null);
    const formatted = formatDuration(recordSeconds);
    setRecordingState('idle');
    setRecordSeconds(0);
    showToast(t.toastRecordStopped(formatted));
  }, [recordSeconds, showToast, t]);

  const libraryMap = new Map(library.map((item) => [item.id, item]));
  const visibleTools = toolbarIds
    .filter((id) => !isSystemToolId(id))
    .map((id) => libraryMap.get(id))
    .filter((item): item is ToolItem => Boolean(item));
  const activeTool =
    visibleTools.find((item) => item.id === activeToolId) ?? null;

  const handleSelectTool = useCallback(
    (id: string) => {
      setActiveToolId(id);
      const item = library.find((tool) => tool.id === id);
      if (item && item.command) {
        const displayName = getToolDisplayName(item, t);
        const typeLabel = t.commandTypes[item.commandType].label;
        showToast(`${displayName} · ${typeLabel}: ${item.command}`);
      }
    },
    [library, showToast, t]
  );

  const handleSaveTool = useCallback(
    (payload: ToolFormPayload, addToToolbar: boolean) => {
      const now = Date.now();
      if (payload.id) {
        if (isSystemToolId(payload.id)) {
          showToast(t.toastSystemLocked);
          return;
        }
        setLibrary((prev) =>
          ensureSystemTools(
            prev.map((item) =>
              item.id === payload.id
                ? {
                    ...item,
                    name: payload.name,
                    description: payload.description,
                    commandType: payload.commandType,
                    command: payload.command,
                    iconKey: payload.iconKey,
                    accent: payload.accent,
                    updatedAt: now,
                  }
                : item
            )
          )
        );
        if (addToToolbar) {
          setToolbarIds((prev) =>
            prev.includes(payload.id!) ? prev : [...prev, payload.id!]
          );
        }
        showToast(t.toastUpdated(payload.name));
      } else {
        const newItem: ToolItem = {
          id: generateToolId(),
          name: payload.name,
          description: payload.description,
          commandType: payload.commandType,
          command: payload.command,
          iconKey: payload.iconKey,
          accent: payload.accent,
          createdAt: now,
          updatedAt: now,
        };
        setLibrary((prev) => ensureSystemTools([newItem, ...prev]));
        if (addToToolbar) {
          setToolbarIds((prev) => [...prev, newItem.id]);
          setActiveToolId(newItem.id);
          showToast(t.toastAddedToBar(newItem.name));
        } else {
          showToast(t.toastSavedToArchive(newItem.name));
        }
      }
    },
    [showToast, t]
  );

  const handleToggleOnToolbar = useCallback(
    (id: string) => {
      if (isSystemToolId(id)) {
        showToast(t.toastSystemLocked);
        return;
      }
      const item = library.find((tool) => tool.id === id);
      const displayName = item ? getToolDisplayName(item, t) : '';
      setToolbarIds((prev) => {
        if (prev.includes(id)) {
          if (item) showToast(t.toastRemovedToArchive(displayName));
          return prev.filter((itemId) => itemId !== id);
        }
        if (item) showToast(t.toastAddedToBar(displayName));
        return [...prev, id];
      });
    },
    [library, showToast, t]
  );

  const handleRemoveToArchive = useCallback(
    (id: string) => {
      if (isSystemToolId(id)) {
        showToast(t.toastSystemLocked);
        return;
      }
      const item = library.find((tool) => tool.id === id);
      setToolbarIds((prev) => prev.filter((itemId) => itemId !== id));
      if (item) {
        showToast(t.toastRemovedToArchive(getToolDisplayName(item, t)));
      }
    },
    [library, showToast, t]
  );

  const handleDeletePermanent = useCallback(
    (id: string) => {
      if (isSystemToolId(id)) {
        showToast(t.toastSystemLocked);
        return;
      }
      const item = library.find((tool) => tool.id === id);
      setToolbarIds((prev) => prev.filter((itemId) => itemId !== id));
      setLibrary((prev) => ensureSystemTools(prev.filter((tool) => tool.id !== id)));
      if (item) {
        showToast(t.toastDeletedPermanent(getToolDisplayName(item, t)));
      }
    },
    [library, showToast, t]
  );

  const handleReorderTools = useCallback((fromIndex: number, toIndex: number) => {
    setToolbarIds((prev) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleResetPosition = () => {
    setResetSignal((n) => n + 1);
  };

  const { clampedEdges, isDragging, tooltipSide } = panelStatus;
  const isHoldingIcon = Boolean(dragGhost);
  const currentLangMeta =
    LANGUAGE_OPTIONS.find((opt) => opt.code === lang) ?? LANGUAGE_OPTIONS[0];

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#dfe5ec] text-slate-900 transition-colors duration-300 dark:bg-[#14161c] dark:text-slate-100">
      {/* Light desktop wallpaper with clean CSS fallback */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          isDark ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          background:
            'radial-gradient(circle at 75% 25%, #f4f6f9 0%, #dce3ec 55%, #c9d2de 100%)',
        }}
      >
        {!lightImgError && (
          <img
            src={LIGHT_WALLPAPER}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setLightImgError(true)}
            className="h-full w-full object-cover"
          />
        )}
      </div>

      {/* Dark desktop wallpaper with clean CSS fallback */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
          isDark ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 65%, #2a2d3a 0%, #171920 55%, #0f1116 100%)',
        }}
      >
        {!darkImgError && (
          <img
            src={DARK_WALLPAPER}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setDarkImgError(true)}
            className="h-full w-full object-cover"
          />
        )}
      </div>

      {/* Lightweight GPU-only screenshot flash feedback */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[70] bg-white transition-opacity duration-150 ${
          captureFlash ? 'opacity-45' : 'opacity-0'
        }`}
      />

      {/* Safe-area boundary guide */}
      <div
        aria-hidden="true"
        style={{ inset: `${EDGE_MARGIN}px` }}
        className={`pointer-events-none fixed z-10 rounded-[28px] border border-dashed transition-opacity duration-200 ${
          showBounds || isDragging
            ? 'border-slate-900/20 opacity-100 dark:border-white/20'
            : 'opacity-0'
        }`}
      />

      {/* Active edge-stop feedback hairlines */}
      <div
        aria-hidden="true"
        style={{ left: `${EDGE_MARGIN}px`, top: `${EDGE_MARGIN}px`, bottom: `${EDGE_MARGIN}px` }}
        className={`pointer-events-none fixed z-20 w-[2px] rounded-full bg-sky-500/80 transition-opacity duration-120 ${
          clampedEdges.left ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        style={{ right: `${EDGE_MARGIN}px`, top: `${EDGE_MARGIN}px`, bottom: `${EDGE_MARGIN}px` }}
        className={`pointer-events-none fixed z-20 w-[2px] rounded-full bg-sky-500/80 transition-opacity duration-120 ${
          clampedEdges.right ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        style={{ top: `${EDGE_MARGIN}px`, left: `${EDGE_MARGIN}px`, right: `${EDGE_MARGIN}px` }}
        className={`pointer-events-none fixed z-20 h-[2px] rounded-full bg-sky-500/80 transition-opacity duration-120 ${
          clampedEdges.top ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <div
        aria-hidden="true"
        style={{ bottom: `${EDGE_MARGIN}px`, left: `${EDGE_MARGIN}px`, right: `${EDGE_MARGIN}px` }}
        className={`pointer-events-none fixed z-20 h-[2px] rounded-full bg-sky-500/80 transition-opacity duration-120 ${
          clampedEdges.bottom ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Minimal top title using pure VStack */}
      <VStack
        spacing={4}
        align="center"
        className="pointer-events-none fixed left-1/2 top-14 z-20 max-w-[calc(100vw-32px)] -translate-x-1/2 text-center sm:top-7"
      >
        <h1 className="whitespace-nowrap text-sm font-semibold tracking-tight text-slate-900/80 dark:text-white/85">
          NSPanel Toolbar
        </h1>
        <p className="truncate text-xs text-slate-700/65 dark:text-slate-300/65">
          {t.appSubtitle}
        </p>
      </VStack>

      {/* Compact recording timer badge shown only while recording or paused */}
      {recordingState !== 'idle' && (
        <HStack
          spacing={8}
          paddingX={12}
          paddingY={6}
          align="center"
          role="status"
          aria-live="polite"
          className="fixed right-4 top-4 z-30 rounded-full border border-white/75 bg-white/90 text-xs font-medium text-slate-800 shadow-md backdrop-blur-md dark:border-white/14 dark:bg-[#1c1e24]/92 dark:text-slate-100"
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              recordingState === 'recording' ? 'bg-rose-500' : 'bg-amber-500'
            }`}
          />
          <span>
            {recordingState === 'recording'
              ? t.recordStatusActive
              : t.recordStatusPaused}
          </span>
          <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
            {formatDuration(recordSeconds)}
          </span>
        </HStack>
      )}

      {/* Always-visible Android APK / macOS export button (hidden inside native app) */}
      {!isNative && (
        <button
          type="button"
          onClick={() => setAndroidModalOpen(true)}
          aria-label={lang === 'vi' ? 'Xuất app Android APK & macOS' : 'Export Android APK & macOS app'}
          className={`fixed right-4 z-30 flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-sky-500/35 bg-white/90 px-3.5 text-xs font-semibold text-sky-700 shadow-md backdrop-blur-md transition-[top,background-color,transform] hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 active:scale-95 dark:border-sky-400/30 dark:bg-[#1c1e24]/92 dark:text-sky-300 dark:hover:bg-sky-950/60 ${
            recordingState !== 'idle' ? 'top-14' : 'top-4'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
          <span>APK · Mac</span>
        </button>
      )}

      {/* Brief non-blocking feedback toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-[76px] z-40 max-w-[calc(100vw-32px)] -translate-x-1/2 truncate rounded-xl border border-white/75 bg-white/90 px-3.5 py-1.5 text-xs font-medium text-slate-800 shadow-md backdrop-blur-md dark:border-white/14 dark:bg-[#1c1e24]/92 dark:text-slate-100"
        >
          {toastMessage}
        </div>
      )}

      {/* Main draggable vertical pill toolbar */}
      <FloatingPanel
        defaultPosition={DEFAULT_PANEL_POS}
        edgeMargin={EDGE_MARGIN}
        storageKey={STORAGE_KEYS.position}
        resetSignal={resetSignal}
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        onHeaderTooltipChange={setTooltip}
        isReorderingRef={isReorderingRef}
        ariaLabel={t.toolbarAriaLabel}
        collapseTooltip={t.collapseTooltip}
        expandTooltip={t.expandTooltip}
        collapseAriaLabel={t.collapseAriaLabel}
        expandAriaLabel={t.expandAriaLabel}
        collapsedStatusDot={recordingState === 'idle' ? 'none' : recordingState}
        onStatusChange={handleStatusChange}
      >
        {/* Pinned system tools: always present on toolbar and never deletable */}
        <VStack spacing={6} align="center" className="w-full touch-none">
          <ToolbarSlot
            icon={<Camera className="h-[18px] w-[18px]" strokeWidth={1.8} />}
            label={t.systemScreenshotName}
            tooltipSide={tooltipSide}
            isDragging={isDragging || isHoldingIcon}
            iconTintClass="text-slate-800 dark:text-slate-100"
            onTooltipChange={setTooltip}
            onClick={handleScreenshot}
          />

          {recordingState === 'idle' ? (
            <ToolbarSlot
              icon={<Video className="h-[18px] w-[18px]" strokeWidth={1.8} />}
              label={t.systemRecordName}
              tooltipSide={tooltipSide}
              isDragging={isDragging || isHoldingIcon}
              iconTintClass="text-rose-600 dark:text-rose-400"
              onTooltipChange={setTooltip}
              onClick={handleStartRecording}
            />
          ) : (
            <VStack spacing={6} align="center" className="w-full touch-none">
              <ToolbarSlot
                icon={
                  recordingState === 'recording' ? (
                    <Pause className="h-[17px] w-[17px]" strokeWidth={2} />
                  ) : (
                    <Play className="h-[17px] w-[17px]" strokeWidth={2} />
                  )
                }
                label={
                  recordingState === 'recording' ? t.recordPause : t.recordResume
                }
                active={recordingState === 'paused'}
                tooltipSide={tooltipSide}
                isDragging={isDragging || isHoldingIcon}
                iconTintClass="text-amber-600 dark:text-amber-400"
                activeBgClass="bg-sky-600 text-white shadow-[0_2px_8px_-1px_rgba(2,132,199,0.5)] dark:bg-sky-500"
                onTooltipChange={setTooltip}
                onClick={handleTogglePauseRecording}
              />

              <ToolbarSlot
                icon={
                  <Square
                    className="h-[14px] w-[14px] fill-current"
                    strokeWidth={1.8}
                  />
                }
                label={t.recordStop}
                active
                tooltipSide={tooltipSide}
                isDragging={isDragging || isHoldingIcon}
                activeBgClass="bg-rose-600 text-white shadow-[0_2px_8px_-1px_rgba(225,29,72,0.5)] dark:bg-rose-500"
                onTooltipChange={setTooltip}
                onClick={handleStopRecording}
              />
            </VStack>
          )}
        </VStack>

        <ToolbarDivider />

        <ReorderableToolList
          items={visibleTools.map((tool) => {
            const accent = getAccentOption(tool.accent);
            return {
              id: tool.id,
              label: getToolDisplayName(tool, t),
              icon: renderToolIcon(tool.iconKey),
              iconTintClass: accent.iconTintClass,
              activeBgClass: accent.activeBgClass,
            };
          })}
          activeId={activeTool?.id ?? ''}
          tooltipSide={tooltipSide}
          isPanelDragging={isDragging}
          isReorderingRef={isReorderingRef}
          deleteZoneRef={deleteZoneRef}
          ghostRef={ghostRef}
          onSelect={handleSelectTool}
          onReorder={handleReorderTools}
          onRemoveToArchive={handleRemoveToArchive}
          onDragGhostChange={setDragGhost}
          onTooltipChange={setTooltip}
        />

        {visibleTools.length > 0 && <ToolbarDivider />}

        <ToolbarSlot
          icon={<Plus className="h-[18px] w-[18px]" strokeWidth={1.85} />}
          label={t.openMenuTooltip}
          variant="subtle"
          tooltipSide={tooltipSide}
          isDragging={isDragging || isHoldingIcon}
          onTooltipChange={setTooltip}
          onClick={() => openMenu('create')}
        />
      </FloatingPanel>

      {/* Root-level tooltip (never clipped or offset by panel transform) */}
      {tooltip && !isDragging && !isHoldingIcon && !menuOpen && (
        <span
          role="tooltip"
          style={{
            top: tooltip.top,
            left: tooltip.left,
            right: tooltip.right,
          }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/70 bg-white/92 px-2.5 py-1 text-xs font-medium tracking-tight text-slate-900 shadow-lg backdrop-blur-md dark:border-white/15 dark:bg-slate-900/94 dark:text-slate-100"
        >
          {tooltip.label}
        </span>
      )}

      {/* Root-level compact floating drag ghost moved directly via ghostRef on GPU */}
      {dragGhost && (
        <div
          ref={ghostRef}
          aria-hidden="true"
          style={{
            transform: `translate3d(${dragGhost.clientX - 18}px, ${
              dragGhost.clientY - 18
            }px, 0) scale(${dragGhost.overDeleteZone ? 0.82 : 0.92})`,
            willChange: 'transform',
          }}
          className={`pointer-events-none fixed left-0 top-0 z-[60] flex h-9 w-9 items-center justify-center rounded-full transition-[background-color,color] duration-120 ${
            dragGhost.overDeleteZone
              ? 'bg-rose-600 text-white shadow-[0_8px_20px_-4px_rgba(225,29,72,0.5)] ring-2 ring-rose-300'
              : `border border-white/90 bg-white/95 shadow-[0_8px_20px_-4px_rgba(15,23,42,0.28)] ring-1 ring-sky-500/60 dark:border-white/20 dark:bg-slate-800/95 dark:shadow-[0_10px_24px_-4px_rgba(0,0,0,0.6)] ${
                  dragGhost.iconTintClass ?? 'text-slate-800 dark:text-slate-100'
                }`
          }`}
        >
          <span className="flex h-[16px] w-[16px] items-center justify-center">
            {dragGhost.icon}
          </span>
        </div>
      )}

      {/* Red Delete Drop Zone shown during press-and-hold on any removable user icon */}
      <div
        ref={deleteZoneRef}
        aria-hidden={!isHoldingIcon}
        className={`fixed bottom-6 left-1/2 z-40 -translate-x-1/2 transition-[transform,opacity] duration-180 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isHoldingIcon
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-4 opacity-0'
        }`}
      >
        <HStack
          spacing={10}
          paddingX={24}
          paddingY={14}
          align="center"
          className={`whitespace-nowrap rounded-full border backdrop-blur-md transition-[transform,background-color,border-color,color] duration-150 ${
            dragGhost?.overDeleteZone
              ? 'scale-105 border-rose-300/90 bg-rose-600 text-white shadow-[0_14px_32px_-8px_rgba(225,29,72,0.55)]'
              : 'border-rose-500/40 bg-rose-50/92 text-rose-700 shadow-[0_10px_24px_-8px_rgba(225,29,72,0.24)] dark:border-rose-400/35 dark:bg-rose-950/86 dark:text-rose-200'
          }`}
        >
          <Trash2 className="h-[18px] w-[18px] shrink-0" strokeWidth={2} />
          <span className="text-sm font-medium">
            {dragGhost?.overDeleteZone ? t.deleteZoneActive : t.deleteZoneIdle}
          </span>
        </HStack>
      </div>

      {/* Compact single-row bottom bar (hidden smoothly while red delete zone is active) */}
      <HStack
        spacing={8}
        paddingX={12}
        paddingY={8}
        align="center"
        className={`no-scrollbar fixed bottom-6 left-1/2 z-30 max-w-[calc(100vw-24px)] -translate-x-1/2 overflow-x-auto rounded-2xl border border-white/75 bg-white/78 shadow-[0_10px_26px_-8px_rgba(15,23,42,0.16)] backdrop-blur-md transition-[transform,opacity] duration-180 dark:border-white/14 dark:bg-[#1c1e24]/82 dark:shadow-[0_12px_30px_-8px_rgba(0,0,0,0.48)] ${
          isHoldingIcon
            ? 'pointer-events-none translate-y-3 opacity-0'
            : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Live tabular readout */}
        <HStack
          spacing={6}
          paddingX={8}
          className="font-mono-tabular hidden shrink-0 whitespace-nowrap text-xs text-slate-700 dark:text-slate-300 sm:flex"
        >
          <span>x:{panelStatus.x}</span>
          <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
          <span>y:{panelStatus.y}</span>
          <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
          <span>
            {panelStatus.width}×{panelStatus.height}
          </span>
        </HStack>

        <span
          aria-hidden="true"
          className="hidden h-4 w-px shrink-0 bg-slate-900/12 dark:bg-white/15 sm:block"
        />

        {/* Quick access to Tab 2: Library */}
        <button
          type="button"
          onClick={() => openMenu('library')}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <Archive className="h-3.5 w-3.5" strokeWidth={1.8} />
          <span>{t.dockLibrary(library.length)}</span>
        </button>

        {/* Reset position */}
        <button
          type="button"
          onClick={handleResetPosition}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.8} />
          <span>{t.dockReset}</span>
        </button>

        {/* Toggle viewport boundary hairline */}
        <button
          type="button"
          onClick={() => setShowBounds((v) => !v)}
          aria-pressed={showBounds}
          className={`flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
            showBounds
              ? 'bg-sky-600/14 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300'
              : 'text-slate-700 hover:bg-slate-900/[0.07] hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white'
          }`}
        >
          <Scan className="h-3.5 w-3.5" strokeWidth={1.8} />
          <span>{t.dockBounds}</span>
        </button>

        {/* Direct multi-language selector dropdown */}
        <div
          title={currentLangMeta.nativeLabel}
          className="relative flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-950 focus-within:ring-2 focus-within:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <Globe className="pointer-events-none h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
          <span className="pointer-events-none">{currentLangMeta.shortLabel}</span>
          <ChevronDown className="pointer-events-none h-3 w-3 shrink-0 opacity-65" strokeWidth={2} />
          <select
            value={lang}
            onChange={(e) => handleLanguageSelect(e.target.value as Language)}
            aria-label={t.dockLanguageAria}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option
                key={opt.code}
                value={opt.code}
                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
              >
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </div>

        {/* Light / Dark NSPanel vibrancy switch */}
        <button
          type="button"
          onClick={() => setIsDark((d) => !d)}
          aria-label={isDark ? t.dockSwitchToLight : t.dockSwitchToDark}
          className="flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white"
        >
          {isDark ? (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.8} />
          ) : (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.8} />
          )}
          <span>{isDark ? t.dockLight : t.dockDark}</span>
        </button>
      </HStack>

      {/* 2-tab Control Menu Modal */}
      <ControlMenuModal
        isOpen={menuOpen}
        initialTab={menuTab}
        lang={lang}
        library={library}
        toolbarIds={toolbarIds}
        onClose={() => setMenuOpen(false)}
        onChangeLanguage={setLang}
        onSaveTool={handleSaveTool}
        onToggleOnToolbar={handleToggleOnToolbar}
        onDeletePermanent={handleDeletePermanent}
      />

      {/* Android APK / PWA Install Modal */}
      <AndroidInstallModal
        isOpen={androidModalOpen}
        lang={lang}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onInstallPWA={installPWA}
        onClose={() => setAndroidModalOpen(false)}
      />
    </div>
  );
}
