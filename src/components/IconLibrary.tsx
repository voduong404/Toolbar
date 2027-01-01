import {
  Bookmark,
  Calculator,
  Calendar,
  Camera,
  Clock,
  Code2,
  Compass,
  Download,
  FileText,
  Folder,
  Globe,
  Image,
  Layers,
  Lock,
  Mail,
  MousePointer2,
  Music,
  Palette,
  Paperclip,
  Pin,
  Scissors,
  Search,
  Settings,
  Share2,
  StickyNote,
  Terminal,
  Video,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Translations } from '../i18n';
import type { ToolItem } from '../types/toolbar';

export interface IconTemplate {
  key: string;
  label: string;
  icon: LucideIcon;
}

export const ICON_TEMPLATES: IconTemplate[] = [
  { key: 'pointer', label: 'Con trỏ', icon: MousePointer2 },
  { key: 'note', label: 'Ghi chú', icon: StickyNote },
  { key: 'search', label: 'Tìm kiếm', icon: Search },
  { key: 'bookmark', label: 'Đánh dấu', icon: Bookmark },
  { key: 'pin', label: 'Ghim', icon: Pin },
  { key: 'layers', label: 'Lớp', icon: Layers },
  { key: 'camera', label: 'Chụp ảnh', icon: Camera },
  { key: 'video', label: 'Ghi hình', icon: Video },
  { key: 'scissors', label: 'Cắt', icon: Scissors },
  { key: 'paperclip', label: 'Đính kèm', icon: Paperclip },
  { key: 'folder', label: 'Thư mục', icon: Folder },
  { key: 'file', label: 'Tệp tin', icon: FileText },
  { key: 'image', label: 'Hình ảnh', icon: Image },
  { key: 'palette', label: 'Màu sắc', icon: Palette },
  { key: 'terminal', label: 'Terminal', icon: Terminal },
  { key: 'code', label: 'Mã nguồn', icon: Code2 },
  { key: 'globe', label: 'Trình duyệt', icon: Globe },
  { key: 'mail', label: 'Thư điện tử', icon: Mail },
  { key: 'calendar', label: 'Lịch', icon: Calendar },
  { key: 'clock', label: 'Đồng hồ', icon: Clock },
  { key: 'calculator', label: 'Máy tính', icon: Calculator },
  { key: 'music', label: 'Âm nhạc', icon: Music },
  { key: 'download', label: 'Tải xuống', icon: Download },
  { key: 'share', label: 'Chia sẻ', icon: Share2 },
  { key: 'compass', label: 'Điều hướng', icon: Compass },
  { key: 'zap', label: 'Chạy nhanh', icon: Zap },
  { key: 'lock', label: 'Khóa', icon: Lock },
  { key: 'settings', label: 'Cài đặt', icon: Settings },
];

const ICON_MAP = new Map<string, LucideIcon>(
  ICON_TEMPLATES.map((item) => [item.key, item.icon])
);

export function renderToolIcon(
  iconKey: string,
  className = 'h-[18px] w-[18px]',
  strokeWidth = 1.75
) {
  const Icon = ICON_MAP.get(iconKey) ?? MousePointer2;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}

const NOW = 1798630000000;

export const SYSTEM_SCREENSHOT_ID = 'system-screenshot';
export const SYSTEM_RECORD_ID = 'system-record';

export const SYSTEM_TOOL_IDS: string[] = [
  SYSTEM_SCREENSHOT_ID,
  SYSTEM_RECORD_ID,
];

export const SYSTEM_TOOL_ID_SET = new Set<string>(SYSTEM_TOOL_IDS);

export const SYSTEM_TOOLS: ToolItem[] = [
  {
    id: SYSTEM_SCREENSHOT_ID,
    name: 'Chụp màn hình',
    description: 'Công cụ hệ thống · Chụp nhanh màn hình',
    commandType: 'task',
    command: 'system:screenshot',
    iconKey: 'camera',
    accent: 'rose',
    isSystem: true,
    createdAt: NOW - 2,
    updatedAt: NOW - 2,
  },
  {
    id: SYSTEM_RECORD_ID,
    name: 'Ghi màn hình',
    description: 'Công cụ hệ thống · Ghi video màn hình',
    commandType: 'task',
    command: 'system:record',
    iconKey: 'video',
    accent: 'rose',
    isSystem: true,
    createdAt: NOW - 1,
    updatedAt: NOW - 1,
  },
];

export const STARTER_LIBRARY: ToolItem[] = [
  {
    id: 'starter-select',
    name: 'Chọn',
    description: 'Chế độ chọn và thao tác mặc định',
    commandType: 'task',
    command: 'action:select',
    iconKey: 'pointer',
    accent: 'default',
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'starter-note',
    name: 'Ghi chú nhanh',
    description: 'Mở cửa sổ ghi chú tức thì',
    commandType: 'app',
    command: 'notepad.exe',
    iconKey: 'note',
    accent: 'amber',
    createdAt: NOW + 1,
    updatedAt: NOW + 1,
  },
  {
    id: 'starter-search',
    name: 'Tìm kiếm',
    description: 'Tìm nhanh tệp tin hoặc ứng dụng',
    commandType: 'task',
    command: 'action:quick-search',
    iconKey: 'search',
    accent: 'blue',
    createdAt: NOW + 2,
    updatedAt: NOW + 2,
  },
  {
    id: 'starter-bookmark',
    name: 'Đánh dấu',
    description: 'Lưu nhanh liên kết hiện tại',
    commandType: 'task',
    command: 'action:bookmark-current',
    iconKey: 'bookmark',
    accent: 'violet',
    createdAt: NOW + 3,
    updatedAt: NOW + 3,
  },
  {
    id: 'starter-terminal',
    name: 'Terminal',
    description: 'Mở cửa sổ dòng lệnh làm việc',
    commandType: 'command',
    command: 'wt.exe',
    iconKey: 'terminal',
    accent: 'green',
    createdAt: NOW + 4,
    updatedAt: NOW + 4,
  },
];

export const STARTER_TOOLBAR_IDS: string[] = [
  'starter-select',
  'starter-note',
  'starter-search',
  'starter-bookmark',
];

export function isSystemToolId(id: string): boolean {
  return SYSTEM_TOOL_ID_SET.has(id);
}

/**
 * Ensures the permanent system tools always exist at the front of the library
 * (never lost, never duplicated, and cleanly migrating old starter-camera).
 */
export function ensureSystemTools(items: ToolItem[]): ToolItem[] {
  const userItems = items.filter(
    (item) => !isSystemToolId(item.id) && item.id !== 'starter-camera'
  );
  return [...SYSTEM_TOOLS, ...userItems];
}

export function getToolDisplayName(tool: ToolItem, t: Translations): string {
  if (tool.id === SYSTEM_SCREENSHOT_ID) return t.systemScreenshotName;
  if (tool.id === SYSTEM_RECORD_ID) return t.systemRecordName;
  const starter = t.starterTools[tool.id];
  if (starter && tool.updatedAt === tool.createdAt) {
    return starter.name;
  }
  return tool.name;
}

export function getToolDisplayDescription(tool: ToolItem, t: Translations): string {
  if (tool.id === SYSTEM_SCREENSHOT_ID) return t.systemScreenshotDesc;
  if (tool.id === SYSTEM_RECORD_ID) return t.systemRecordDesc;
  const starter = t.starterTools[tool.id];
  if (starter && tool.updatedAt === tool.createdAt) {
    return starter.description;
  }
  return tool.description;
}
