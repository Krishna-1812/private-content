import { KeyRound, ScrollText, Sprout, Wifi, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text, Tint } from '@/components/ui';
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
  login: ['#4F7F84', '#4F7F84'],
  wifi: ['#5C6F86', '#5C6F86'],
  codes: ['#86698A', '#86698A'],
  seed: ['#A97A42', '#A97A42'],
  licence: ['#5F8270', '#2AA98C'],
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
        <Tint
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
      <Tint
        colors={[`hsl(${hue}, 18%, 44%)`, `hsl(${hue}, 18%, 44%)`]}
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
