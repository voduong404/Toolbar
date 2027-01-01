export type CommandType = 'app' | 'url' | 'command' | 'task';

export type AccentKey = 'default' | 'blue' | 'green' | 'amber' | 'violet' | 'rose';

export interface ToolItem {
  id: string;
  name: string;
  description: string;
  commandType: CommandType;
  command: string;
  iconKey: string;
  accent: AccentKey;
  isSystem?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CommandTypeOption {
  value: CommandType;
  label: string;
  placeholder: string;
}

export const COMMAND_TYPE_OPTIONS: CommandTypeOption[] = [
  {
    value: 'app',
    label: 'Ứng dụng',
    placeholder: 'VD: code.exe hoặc "Visual Studio Code"',
  },
  {
    value: 'url',
    label: 'Liên kết',
    placeholder: 'VD: https://github.com',
  },
  {
    value: 'command',
    label: 'Lệnh',
    placeholder: 'VD: wt.exe -d C:\\Projects',
  },
  {
    value: 'task',
    label: 'Tác vụ',
    placeholder: 'VD: Chụp vùng màn hình',
  },
];

export const COMMAND_TYPE_LABEL: Record<CommandType, string> = {
  app: 'Ứng dụng',
  url: 'Liên kết',
  command: 'Lệnh',
  task: 'Tác vụ',
};

export interface AccentOption {
  key: AccentKey;
  label: string;
  swatchClass: string;
  iconTintClass: string;
  activeBgClass: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  {
    key: 'default',
    label: 'Mặc định',
    swatchClass: 'bg-slate-600 dark:bg-slate-300',
    iconTintClass: 'text-slate-800 dark:text-slate-100',
    activeBgClass:
      'bg-sky-600 text-white shadow-[0_2px_8px_-1px_rgba(2,132,199,0.55),inset_0_1px_0_rgba(255,255,255,0.28)] dark:bg-sky-500 dark:text-white',
  },
  {
    key: 'blue',
    label: 'Xanh dương',
    swatchClass: 'bg-sky-500',
    iconTintClass: 'text-sky-600 dark:text-sky-400',
    activeBgClass:
      'bg-sky-600 text-white shadow-[0_2px_8px_-1px_rgba(2,132,199,0.55)] dark:bg-sky-500',
  },
  {
    key: 'green',
    label: 'Xanh lá',
    swatchClass: 'bg-emerald-500',
    iconTintClass: 'text-emerald-600 dark:text-emerald-400',
    activeBgClass:
      'bg-emerald-600 text-white shadow-[0_2px_8px_-1px_rgba(5,150,105,0.5)] dark:bg-emerald-500',
  },
  {
    key: 'amber',
    label: 'Hổ phách',
    swatchClass: 'bg-amber-500',
    iconTintClass: 'text-amber-600 dark:text-amber-400',
    activeBgClass:
      'bg-amber-500 text-white shadow-[0_2px_8px_-1px_rgba(217,119,6,0.5)] dark:bg-amber-500',
  },
  {
    key: 'violet',
    label: 'Tím',
    swatchClass: 'bg-violet-500',
    iconTintClass: 'text-violet-600 dark:text-violet-400',
    activeBgClass:
      'bg-violet-600 text-white shadow-[0_2px_8px_-1px_rgba(124,58,237,0.5)] dark:bg-violet-500',
  },
  {
    key: 'rose',
    label: 'Đỏ',
    swatchClass: 'bg-rose-500',
    iconTintClass: 'text-rose-600 dark:text-rose-400',
    activeBgClass:
      'bg-rose-600 text-white shadow-[0_2px_8px_-1px_rgba(225,29,72,0.5)] dark:bg-rose-500',
  },
];

export function getAccentOption(key: AccentKey): AccentOption {
  return ACCENT_OPTIONS.find((item) => item.key === key) ?? ACCENT_OPTIONS[0];
}
