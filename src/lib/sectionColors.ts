/** Maps the Tailwind-key strings stored in Supabase `sections.color` to hex colors. */
export const SECTION_COLOR_MAP: Record<string, string> = {
  'bg-white-100': '#f8fafc',
  'bg-orange-100': '#ffedd5',
  'bg-yellow-100': '#fef9c3',
  'bg-blue-100': '#dbeafe',
  'bg-green-100': '#dcfce7',
  'bg-pink-100': '#fce7f3',
  'bg-purple-100': '#f3e8ff',
  'bg-red-100': '#fee2e2',
  'bg-slate-200': '#e2e8f0',
  'bg-cyan-100': '#cffafe',
  'bg-lime-100': '#ecfccb',
};

/** Fallback background color when a section's `color` key is null or unknown. */
export const DEFAULT_SECTION_COLOR = '#f1f5f9';

/** Resolves a DB section color key string to its hex background color. */
export function resolveSectionColor(key: string | null | undefined): string {
  if (!key) return DEFAULT_SECTION_COLOR;
  return SECTION_COLOR_MAP[key] ?? DEFAULT_SECTION_COLOR;
}

/** Color picker options (DB stores `value`, UI displays `label` and resolved swatch). */
export const COLOR_OPTIONS = [
  { label: 'أبيض', value: 'bg-white-100' },
  { label: 'برتقالي', value: 'bg-orange-100' },
  { label: 'أصفر', value: 'bg-yellow-100' },
  { label: 'أزرق', value: 'bg-blue-100' },
  { label: 'أخضر', value: 'bg-green-100' },
  { label: 'وردي', value: 'bg-pink-100' },
  { label: 'بنفسجي', value: 'bg-purple-100' },
  { label: 'أحمر', value: 'bg-red-100' },
  { label: 'رمادي', value: 'bg-slate-200' },
  { label: 'سماوي', value: 'bg-cyan-100' },
  { label: 'ليموني', value: 'bg-lime-100' },
] as const;
