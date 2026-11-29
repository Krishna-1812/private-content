import { LinearGradient } from 'expo-linear-gradient';
import { KeyRound, ScrollText, Sprout, Wifi, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import {
  hostOf,
  monogramHue,
  secretTitle,
  type SecretData,
  type SecretKind,
} from '@/features/passwords/model';
import { fonts } from '@/theme';

const KIND_ICONS: Record<Exclude<SecretKind, 'login'>, LucideIcon> = {
  wifi: Wifi,
  codes: KeyRound,
  seed: Sprout,
  licence: ScrollText,
};

const KIND_COLORS: Record<SecretKind, readonly [string, string]> = {
  login: ['#62D9EA', '#4A8FF5'],
  wifi: ['#6CC2FF', '#3B98F0'],
  codes: ['#A28BFF', '#6556D8'],
  seed: ['#FFC75A', '#F08A3C'],
  licence: ['#45DDB6', '#2AA98C'],
};

export const kindColors = (k: SecretKind) => KIND_COLORS[k];

function KindGlyph({ kind, size }: { kind: Exclude<SecretKind, 'login'>; size: number }) {
  const Icon = KIND_ICONS[kind];
  return <Icon size={size} color="#FFFFFF" strokeWidth={2.2} />;
}

/** A login's monogram in a colour of its own; other kinds show their icon. */
export function SecretBadge({
  data,
  size = 44,
}: {
  data: Pick<SecretData, 'kind' | 'title' | 'url' | 'username'>;
  size?: number;
}) {
  const r = size * 0.3;
  if (data.kind !== 'login') {
    const c = KIND_COLORS[data.kind];
    return (
      <View style={[styles.wrap, { width: size, height: size, borderRadius: r }]}>
        <LinearGradient
          colors={c}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: r }]}
        />
        <View>
          <KindGlyph kind={data.kind} size={size * 0.46} />
        </View>
      </View>
    );
  }
  const name = secretTitle(data as SecretData) || hostOf(data.url) || data.username || '?';
  const hue = monogramHue(name.toLowerCase());
  return (
    <View style={[styles.wrap, { width: size, height: size, borderRadius: r }]}>
      <LinearGradient
        colors={[`hsl(${hue}, 80%, 66%)`, `hsl(${(hue + 30) % 360}, 70%, 50%)`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: r }]}
      />
      <Text style={[styles.letter, { fontSize: size * 0.44, lineHeight: size * 0.56 }]}>
        {name[0]!.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  letter: { color: '#FFFFFF', fontFamily: fonts.extrabold },
});
