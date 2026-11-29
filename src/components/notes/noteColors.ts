import { NOTE_THEMES, type NoteTheme } from '@/features/notes/model';
import { isDark } from '@/theme';

/**
 * Note paper in the dark: the same seven colours as deep, muted tints, so
 * pearl text stays readable (the light pastels would put pearl on cream).
 */
const DARK: Record<NoteTheme, readonly [string, string]> = {
  paper: ['#24221E', '#24221E'],
  butter: ['#3A3320', '#3A3320'],
  peach: ['#3D2C22', '#3D2C22'],
  rose: ['#3C2627', '#3C2627'],
  lilac: ['#302A37', '#302A37'],
  sky: ['#232C36', '#232C36'],
  mint: ['#223026', '#223026'],
};

/** The paper colour for a note theme, in the current look. */
export function noteColors(theme: string | undefined): readonly [string, string] {
  const key = (theme && theme in NOTE_THEMES ? theme : 'paper') as NoteTheme;
  return isDark ? DARK[key] : NOTE_THEMES[key];
}
