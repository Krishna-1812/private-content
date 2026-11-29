import {
  CreditCard,
  HeartPulse,
  IdCard,
  Images,
  KeyRound,
  Landmark,
  NotebookPen,
  type LucideIcon,
} from 'lucide-react-native';

import type { GradientName } from '@/theme';

export const CATEGORY_IDS = ['cards', 'photos', 'ids', 'passwords', 'bank', 'notes', 'medical'] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export interface CategoryDefinition {
  id: CategoryId;
  icon: LucideIcon;
  gradient: GradientName;
  /** Phase in which the section becomes fully functional. */
  phase: number;
}

export const CATEGORIES: Record<CategoryId, CategoryDefinition> = {
  cards: { id: 'cards', icon: CreditCard, gradient: 'cards', phase: 3 },
  photos: { id: 'photos', icon: Images, gradient: 'photos', phase: 4 },
  ids: { id: 'ids', icon: IdCard, gradient: 'ids', phase: 6 },
  passwords: { id: 'passwords', icon: KeyRound, gradient: 'passwords', phase: 7 },
  bank: { id: 'bank', icon: Landmark, gradient: 'bank', phase: 7 },
  notes: { id: 'notes', icon: NotebookPen, gradient: 'notes', phase: 8 },
  medical: { id: 'medical', icon: HeartPulse, gradient: 'medical', phase: 8 },
};

export const CATEGORY_LIST: CategoryDefinition[] = CATEGORY_IDS.map((id) => CATEGORIES[id]);

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === 'string' && (CATEGORY_IDS as readonly string[]).includes(value);
}

/** Where each section's screen lives (sections still to come use the generic category screen). */
export const CATEGORY_ROUTES: Partial<
  Record<CategoryId, '/cards' | '/photos' | '/docs' | '/passwords' | '/bank' | '/notes' | '/medical'>
> = {
  cards: '/cards',
  photos: '/photos',
  ids: '/docs',
  passwords: '/passwords',
  bank: '/bank',
  notes: '/notes',
  medical: '/medical',
};
