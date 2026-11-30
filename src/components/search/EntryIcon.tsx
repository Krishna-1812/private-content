import {
  Contact,
  CreditCard,
  HeartPulse,
  Images,
  Landmark,
  NotebookPen,
  type LucideIcon,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { CARD_THEMES, isCardTheme } from '@/components/cards/cardThemes';
import { TemplateBadge } from '@/components/docs/TemplateBadge';
import { SecretBadge } from '@/components/passwords/SecretBadge';
import { BANK_THEMES, type BankTheme } from '@/features/bank/model';
import { designFor, designSwatch } from '@/features/cards/catalog';
import type { SecretKind } from '@/features/passwords/model';
import { ALBUM_THEMES, type AlbumTheme } from '@/features/photos/model';
import type { SearchEntry } from '@/features/vault/search';
import { colors, isDark } from '@/theme';
import { Tint } from '@/components/ui/Tint';
import { noteColors } from '@/components/notes/noteColors';

function Tile({
  colorsPair,
  icon: Icon,
  size,
  dark,
}: {
  colorsPair: readonly [string, string];
  icon: LucideIcon;
  size: number;
  dark?: boolean;
}) {
  const r = size * 0.3;
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: r }]}>
      <Tint
        colors={colorsPair}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: r }]}
      />
      <View>
        <Icon size={size * 0.46} color={dark ? colors.textSecondary : '#FFFFFF'} strokeWidth={2.2} />
      </View>
    </View>
  );
}

const cardPair = (theme?: string): readonly [string, string] => {
  const design = designFor(theme);
  if (design) return designSwatch(design);
  const c = CARD_THEMES[theme && isCardTheme(theme) ? theme : 'sky'].colors;
  return [c[0]!, c[c.length - 1]!];
};

/** The right little picture for any search result. */
export function EntryIcon({
  entry,
  size = 40,
}: {
  entry: Pick<SearchEntry, 'meta' | 'title'>;
  size?: number;
}) {
  const { kind, extra } = entry.meta;
  switch (kind) {
    case 'doc':
      return <TemplateBadge template={extra ?? 'custom'} size={size} />;
    case 'secret':
      return (
        <SecretBadge
          data={{ kind: (extra ?? 'login') as SecretKind, title: entry.title, url: '', username: '' }}
          size={size}
        />
      );
    case 'card':
      return <Tile colorsPair={cardPair(extra)} icon={CreditCard} size={size} />;
    case 'bank':
      return (
        <Tile
          colorsPair={BANK_THEMES[(extra ?? 'ocean') as BankTheme] ?? BANK_THEMES.ocean}
          icon={Landmark}
          size={size}
        />
      );
    case 'note':
      return (
        <Tile colorsPair={noteColors(extra ?? 'butter')} icon={NotebookPen} size={size} dark={!isDark} />
      );
    case 'medical':
      return <Tile colorsPair={['#B0645F', '#B0645F']} icon={HeartPulse} size={size} />;
    case 'contact':
      return <Tile colorsPair={['#5F8270', '#5F8270']} icon={Contact} size={size} />;
    case 'album':
      return (
        <Tile
          colorsPair={ALBUM_THEMES[(extra ?? 'lilac') as AlbumTheme] ?? ALBUM_THEMES.lilac}
          icon={Images}
          size={size}
        />
      );
    default:
      return <Tile colorsPair={['#5C6F86', '#5C6F86']} icon={NotebookPen} size={size} />;
  }
}

const styles = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center' } });
