import { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  ChevronDown,
  Globe,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  getTranslations,
  LANGUAGE_OPTIONS,
  type Language,
} from '../i18n';
import {
  ACCENT_OPTIONS,
  COMMAND_TYPE_OPTIONS,
  getAccentOption,
  type AccentKey,
  type CommandType,
  type ToolItem,
} from '../types/toolbar';
import {
  getToolDisplayDescription,
  getToolDisplayName,
  ICON_TEMPLATES,
  isSystemToolId,
  renderToolIcon,
} from './IconLibrary';
import { ScrollableBar } from './ScrollableBar';
import { HStack, VStack } from './StackPrimitives';

export type ControlMenuTab = 'create' | 'library';

export interface ToolFormPayload {
  id?: string;
  name: string;
  description: string;
  commandType: CommandType;
  command: string;
  iconKey: string;
  accent: AccentKey;
}

export interface ControlMenuModalProps {
  isOpen: boolean;
  initialTab?: ControlMenuTab;
  lang: Language;
  library: ToolItem[];
  toolbarIds: string[];
  onClose: () => void;
  onChangeLanguage: (lang: Language) => void;
  onSaveTool: (payload: ToolFormPayload, addToToolbar: boolean) => void;
  onToggleOnToolbar: (id: string) => void;
  onDeletePermanent: (id: string) => void;
}

const EMPTY_FORM: ToolFormPayload = {
  name: '',
  description: '',
  commandType: 'app',
  command: '',
  iconKey: 'zap',
  accent: 'blue',
};

/**
 * macOS NSPanel-inspired 2-tab Control Menu built purely with VStack/HStack and plain state.
 * Tab 1: Create / Edit custom icon template with name, description, command/task, and icon style.
 * Tab 2: Library — all saved templates, with pinned system tools clearly protected from removal.
 */
export function ControlMenuModal({
  isOpen,
  initialTab = 'create',
  lang,
  library,
  toolbarIds,
  onClose,
  onChangeLanguage,
  onSaveTool,
  onToggleOnToolbar,
  onDeletePermanent,
}: ControlMenuModalProps) {
  const [activeTab, setActiveTab] = useState<ControlMenuTab>(initialTab);
  const [form, setForm] = useState<ToolFormPayload>(EMPTY_FORM);
  const [nameError, setNameError] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setForm(EMPTY_FORM);
      setNameError(false);
      setConfirmDeleteId(null);
      setSearchQuery('');
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const t = getTranslations(lang);
  const isEditing = Boolean(form.id);
  const toolbarSet = new Set(toolbarIds);
  const currentAccent = getAccentOption(form.accent);
  const currentCommandMeta = t.commandTypes[form.commandType];

  const handleSubmit = (addToToolbar: boolean) => {
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setNameError(true);
      return;
    }
    setNameError(false);
    onSaveTool(
      {
        ...form,
        name: trimmedName,
        description: form.description.trim(),
        command: form.command.trim(),
      },
      addToToolbar
    );
    setForm(EMPTY_FORM);
    if (!addToToolbar && !isEditing) {
      setActiveTab('library');
    } else if (isEditing) {
      setActiveTab('library');
    } else {
      onClose();
    }
  };

  const handleStartEdit = (item: ToolItem) => {
    if (item.isSystem || isSystemToolId(item.id)) return;
    setForm({
      id: item.id,
      name: item.name,
      description: item.description,
      commandType: item.commandType,
      command: item.command,
      iconKey: item.iconKey,
      accent: item.accent,
    });
    setNameError(false);
    setConfirmDeleteId(null);
    setActiveTab('create');
  };

  const handleCancelEdit = () => {
    setForm(EMPTY_FORM);
    setNameError(false);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredLibrary = library.filter((item) => {
    if (!normalizedQuery) return true;
    const displayName = getToolDisplayName(item, t).toLowerCase();
    const displayDesc = getToolDisplayDescription(item, t).toLowerCase();
    const cmdLabel = t.commandTypes[item.commandType].label.toLowerCase();
    return (
      displayName.includes(normalizedQuery) ||
      displayDesc.includes(normalizedQuery) ||
      item.command.toLowerCase().includes(normalizedQuery) ||
      cmdLabel.includes(normalizedQuery)
    );
  });

  const isEditedItemOnToolbar = form.id ? toolbarSet.has(form.id) : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/32 p-4 dark:bg-black/56"
      onClick={onClose}
    >
      <VStack
        role="dialog"
        aria-modal="true"
        aria-label={t.menuAriaLabel}
        align="stretch"
        spacing={0}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[min(90dvh,680px)] w-full max-w-[540px] overflow-hidden rounded-[22px] border border-white/80 bg-white/92 shadow-[0_24px_60px_-14px_rgba(15,23,42,0.3)] backdrop-blur-md dark:border-white/15 dark:bg-[#1b1d24]/94 dark:shadow-[0_28px_68px_-14px_rgba(0,0,0,0.68)]"
      >
        {/* Header with inline language switch */}
        <VStack
          align="stretch"
          spacing={4}
          paddingX={20}
          paddingY={16}
          className="shrink-0 border-b border-slate-900/10 dark:border-white/10"
        >
          <HStack justify="between" align="center" spacing={10} className="w-full min-w-0">
            <h2 className="min-w-0 flex-1 truncate text-base font-semibold tracking-tight text-slate-900 dark:text-white">
              {t.menuTitle}
            </h2>

            <HStack spacing={6} align="center" className="shrink-0">
              <div className="relative flex h-8 items-center rounded-lg bg-slate-900/[0.06] px-2 text-slate-700 transition-colors hover:bg-slate-900/[0.1] dark:bg-white/[0.08] dark:text-slate-200 dark:hover:bg-white/[0.14]">
                <Globe className="pointer-events-none h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                <span className="pointer-events-none ml-1.5 mr-1 text-[11px] font-semibold">
                  {LANGUAGE_OPTIONS.find((opt) => opt.code === lang)?.shortLabel ?? 'VI'}
                </span>
                <ChevronDown className="pointer-events-none h-3 w-3 shrink-0 opacity-65" strokeWidth={2} />
                <select
                  value={lang}
                  onChange={(e) => onChangeLanguage(e.target.value as Language)}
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

              <button
                type="button"
                onClick={onClose}
                aria-label={t.menuCloseAria}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-white/12 dark:hover:text-white"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </HStack>
          </HStack>

          <p className="w-full text-xs leading-snug text-slate-600 dark:text-slate-400">
            {t.menuSubtitle}
          </p>
        </VStack>

        {/* 2-tab segmented switcher */}
        <div className="shrink-0 border-b border-slate-900/[0.07] pb-3.5 pt-3.5 dark:border-white/[0.08]">
          <ScrollableBar
            scrollStep={120}
            scrollLeftLabel={t.scrollLeft}
            scrollRightLabel={t.scrollRight}
            innerClassName="px-5"
          >
            <HStack
              spacing={4}
              padding={4}
              className="w-full rounded-xl bg-slate-900/[0.06] dark:bg-white/[0.07]"
            >
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                aria-selected={activeTab === 'create'}
                role="tab"
                className={`flex h-9 min-w-[132px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  activeTab === 'create'
                    ? 'bg-white text-slate-950 shadow-sm dark:bg-white/16 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                <span>{isEditing ? t.tabEdit : t.tabCreate}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('library')}
                aria-selected={activeTab === 'library'}
                role="tab"
                className={`flex h-9 min-w-[132px] flex-1 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  activeTab === 'library'
                    ? 'bg-white text-slate-950 shadow-sm dark:bg-white/16 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Archive className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
                <span>{t.tabLibrary}</span>
                <span className="font-mono-tabular text-[11px] opacity-70">
                  {library.length}
                </span>
              </button>
            </HStack>
          </ScrollableBar>
        </div>

        {/* Body */}
        {activeTab === 'create' ? (
          <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <VStack align="stretch" spacing={16}>
              {/* Live preview strip */}
              <HStack
                spacing={14}
                paddingX={14}
                paddingY={12}
                align="center"
                className="rounded-xl bg-slate-900/[0.04] dark:bg-white/[0.05]"
              >
                <div
                  className={`flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border border-white/80 bg-white shadow-sm dark:border-white/15 dark:bg-slate-800 ${currentAccent.iconTintClass}`}
                >
                  {renderToolIcon(form.iconKey, 'h-[20px] w-[20px]', 1.8)}
                </div>
                <VStack align="start" spacing={2} className="min-w-0 flex-1">
                  <span className="w-full truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {form.name.trim() || t.previewNameFallback}
                  </span>
                  <span className="w-full truncate text-xs text-slate-600 dark:text-slate-400">
                    {form.description.trim() ||
                      `${currentCommandMeta.label} · ${
                        form.command.trim() || t.previewNoCommand
                      }`}
                  </span>
                </VStack>
              </HStack>

              {/* Icon template picker */}
              <VStack align="stretch" spacing={8}>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.labelIconTemplate}
                </label>
                <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
                  {ICON_TEMPLATES.map((tpl) => {
                    const Icon = tpl.icon;
                    const selected = form.iconKey === tpl.key;
                    const iconLabel = t.iconLabels[tpl.key] ?? tpl.label;
                    return (
                      <button
                        key={tpl.key}
                        type="button"
                        title={iconLabel}
                        aria-label={iconLabel}
                        aria-pressed={selected}
                        onClick={() => setForm((f) => ({ ...f, iconKey: tpl.key }))}
                        className={`flex h-10 w-full cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          selected
                            ? 'bg-sky-600 text-white shadow-sm dark:bg-sky-500'
                            : 'bg-slate-900/[0.04] text-slate-700 hover:bg-slate-900/[0.09] hover:text-slate-950 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12] dark:hover:text-white'
                        }`}
                      >
                        <Icon className="h-[17px] w-[17px]" strokeWidth={1.75} />
                      </button>
                    );
                  })}
                </div>
              </VStack>

              {/* Accent color selector */}
              <VStack align="stretch" spacing={8}>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.labelAccentColor}
                </label>
                <HStack spacing={10} align="center" wrap>
                  {ACCENT_OPTIONS.map((opt) => {
                    const selected = form.accent === opt.key;
                    const accentLabel = t.accents[opt.key];
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, accent: opt.key }))}
                        aria-label={accentLabel}
                        aria-pressed={selected}
                        title={accentLabel}
                        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          opt.swatchClass
                        } ${
                          selected
                            ? 'scale-110 ring-2 ring-slate-900/35 ring-offset-2 ring-offset-white dark:ring-white/60 dark:ring-offset-[#1b1d24]'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        {selected && (
                          <Check className="h-3.5 w-3.5 text-white dark:text-slate-950" strokeWidth={2.5} />
                        )}
                      </button>
                    );
                  })}
                </HStack>
              </VStack>

              {/* Name & description */}
              <VStack align="stretch" spacing={12}>
                <VStack align="stretch" spacing={6}>
                  <label
                    htmlFor="tool-name-input"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {t.labelToolName}
                  </label>
                  <input
                    id="tool-name-input"
                    type="text"
                    value={form.name}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, name: e.target.value }));
                      if (nameError) setNameError(false);
                    }}
                    placeholder={t.placeholderToolName}
                    className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-slate-500"
                  />
                  {nameError && (
                    <span className="text-xs text-rose-600 dark:text-rose-400">
                      {t.errorNameRequired}
                    </span>
                  )}
                </VStack>

                <VStack align="stretch" spacing={6}>
                  <label
                    htmlFor="tool-desc-input"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {t.labelDescription}
                  </label>
                  <input
                    id="tool-desc-input"
                    type="text"
                    value={form.description}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, description: e.target.value }))
                    }
                    placeholder={t.placeholderDescription}
                    className="h-10 w-full rounded-xl border border-slate-900/12 bg-white/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-slate-500"
                  />
                </VStack>
              </VStack>

              {/* Command type & action command */}
              <VStack align="stretch" spacing={8}>
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t.labelCommand}
                </label>
                <HStack
                  spacing={4}
                  padding={3}
                  className="w-full rounded-lg bg-slate-900/[0.05] dark:bg-white/[0.06]"
                >
                  {COMMAND_TYPE_OPTIONS.map((opt) => {
                    const selected = form.commandType === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setForm((f) => ({ ...f, commandType: opt.value }))
                        }
                        className={`h-7 flex-1 cursor-pointer whitespace-nowrap rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                          selected
                            ? 'bg-white text-slate-950 shadow-xs dark:bg-white/18 dark:text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {t.commandTypes[opt.value].label}
                      </button>
                    );
                  })}
                </HStack>

                <input
                  id="tool-cmd-input"
                  type="text"
                  value={form.command}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, command: e.target.value }))
                  }
                  placeholder={currentCommandMeta.placeholder}
                  className="font-mono-tabular h-10 w-full rounded-xl border border-slate-900/12 bg-white/80 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-white dark:placeholder:text-slate-500"
                />
              </VStack>
            </VStack>
          </div>
        ) : (
          <VStack
            align="stretch"
            spacing={0}
            className="min-h-0 flex-1 overflow-hidden"
          >
            {/* Search input */}
            <div className="shrink-0 px-5 pb-3 pt-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.placeholderSearch}
                  className="h-9 w-full rounded-xl border border-slate-900/10 bg-slate-900/[0.03] pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:placeholder:text-slate-500 dark:focus:bg-white/[0.08]"
                />
              </div>
            </div>

            {/* Archive list */}
            <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-4">
              {filteredLibrary.length === 0 ? (
                <VStack
                  align="center"
                  justify="center"
                  spacing={10}
                  paddingY={48}
                  className="text-center"
                >
                  <Archive className="h-7 w-7 text-slate-400 dark:text-slate-500" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {library.length === 0 ? t.emptyLibrary : t.emptySearch}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setForm(EMPTY_FORM);
                      setActiveTab('create');
                    }}
                    className="h-9 cursor-pointer rounded-xl bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    {t.createNewButton}
                  </button>
                </VStack>
              ) : (
                <VStack align="stretch" spacing={0}>
                  {filteredLibrary.map((item) => {
                    const isSystem = Boolean(item.isSystem) || isSystemToolId(item.id);
                    const onToolbar = isSystem || toolbarSet.has(item.id);
                    const accent = getAccentOption(item.accent);
                    const isConfirming = confirmDeleteId === item.id;
                    const displayName = getToolDisplayName(item, t);
                    const displayDesc = getToolDisplayDescription(item, t);

                    return (
                      <HStack
                        key={item.id}
                        spacing={12}
                        paddingY={12}
                        align="center"
                        className="border-b border-slate-900/[0.08] last:border-b-0 dark:border-white/[0.08]"
                      >
                        {/* Icon preview */}
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900/[0.05] dark:bg-white/[0.08] ${accent.iconTintClass}`}
                        >
                          {renderToolIcon(item.iconKey, 'h-[18px] w-[18px]', 1.8)}
                        </div>

                        {/* Unboxed clean info stack */}
                        <VStack align="start" spacing={2} className="min-w-0 flex-1">
                          <HStack spacing={6} align="center" className="w-full min-w-0">
                            <span className="truncate text-sm font-medium text-slate-900 dark:text-white">
                              {displayName}
                            </span>
                            <span
                              aria-hidden="true"
                              className="text-slate-300 dark:text-slate-600"
                            >
                              ·
                            </span>
                            <span
                              className={`shrink-0 whitespace-nowrap text-[11px] font-medium ${
                                isSystem
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : onToolbar
                                    ? 'text-sky-600 dark:text-sky-400'
                                    : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {isSystem
                                ? t.statusSystem
                                : onToolbar
                                  ? t.statusOnToolbar
                                  : t.statusArchived}
                            </span>
                          </HStack>

                          {displayDesc && (
                            <span className="w-full truncate text-xs text-slate-600 dark:text-slate-400">
                              {displayDesc}
                            </span>
                          )}

                          <span className="font-mono-tabular w-full truncate text-[11px] text-slate-500 dark:text-slate-500">
                            {t.commandTypes[item.commandType].label}
                            {item.command ? ` · ${item.command}` : ''}
                          </span>
                        </VStack>

                        {/* Row actions: system items are permanently pinned and read-only */}
                        {isSystem ? (
                          <HStack
                            spacing={6}
                            align="center"
                            paddingX={10}
                            title={t.btnLockedTitle}
                            className="h-8 shrink-0 rounded-lg bg-slate-900/[0.04] text-slate-500 dark:bg-white/[0.06] dark:text-slate-400"
                          >
                            <Lock className="h-3.5 w-3.5" strokeWidth={1.9} />
                          </HStack>
                        ) : (
                          <HStack spacing={4} align="center" className="shrink-0">
                            <button
                              type="button"
                              onClick={() => onToggleOnToolbar(item.id)}
                              className={`h-8 cursor-pointer whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                                onToolbar
                                  ? 'bg-slate-900/[0.06] text-slate-700 hover:bg-slate-900/[0.11] dark:bg-white/[0.09] dark:text-slate-200 dark:hover:bg-white/[0.15]'
                                  : 'bg-sky-600 text-white hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400'
                              }`}
                            >
                              {onToolbar ? t.btnRemove : t.btnAdd}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              aria-label={t.btnEditAria(displayName)}
                              title={t.btnEdit}
                              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />
                            </button>

                            {isConfirming ? (
                              <button
                                type="button"
                                onClick={() => {
                                  onDeletePermanent(item.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="h-8 cursor-pointer whitespace-nowrap rounded-lg bg-rose-600 px-2 text-xs font-medium text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                              >
                                {t.btnDeleteConfirm}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                aria-label={t.btnDeleteAria(displayName)}
                                title={t.btnDeleteTitle}
                                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-500/12 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-slate-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                              </button>
                            )}
                          </HStack>
                        )}
                      </HStack>
                    );
                  })}
                </VStack>
              )}
            </div>
          </VStack>
        )}

        {/* Footer actions on create/edit tab: flush edge-to-edge scroll with edge-hugged arrows */}
        {activeTab === 'create' && (
          <div className="shrink-0 border-t border-slate-900/10 bg-slate-900/[0.02] py-3.5 dark:border-white/10 dark:bg-white/[0.02]">
            <ScrollableBar
              scrollStep={130}
              scrollLeftLabel={t.scrollLeft}
              scrollRightLabel={t.scrollRight}
              innerClassName="justify-between gap-2 px-5"
            >
              <button
                type="button"
                onClick={isEditing ? handleCancelEdit : onClose}
                className="h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-xl px-3.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-900/[0.07] hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                {isEditing ? t.btnCancelEdit : t.btnClose}
              </button>

              <HStack spacing={8} align="center" className="shrink-0">
                {isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSubmit(false)}
                      className="h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-slate-900/[0.07] px-3.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-900/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:bg-white/12 dark:text-white dark:hover:bg-white/18"
                    >
                      {t.btnSaveChanges}
                    </button>
                    {!isEditedItemOnToolbar && (
                      <button
                        type="button"
                        onClick={() => handleSubmit(true)}
                        className="h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-sky-600 px-4 text-xs font-medium text-white shadow-sm transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                      >
                        {t.btnSaveAndAdd}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSubmit(false)}
                      className="h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-slate-900/[0.07] px-3.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-900/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:bg-white/12 dark:text-white dark:hover:bg-white/18"
                    >
                      {t.btnSaveArchiveOnly}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubmit(true)}
                      className="h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-sky-600 px-4 text-xs font-medium text-white shadow-sm transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    >
                      {t.btnSaveAndAdd}
                    </button>
                  </>
                )}
              </HStack>
            </ScrollableBar>
          </div>
        )}
      </VStack>
    </div>
  );
}
