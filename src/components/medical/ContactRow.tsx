import { LinearGradient } from 'expo-linear-gradient';
import { Phone, Star } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { telUri, type ContactItem } from '@/features/medical/model';
import { monogramHue } from '@/features/passwords/model';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('') || '?'
  );
}

/** An emergency contact with a big call button. */
export function ContactRow({
  contact,
  onPress,
  large,
}: {
  contact: ContactItem;
  onPress?: () => void;
  large?: boolean;
}) {
  const { t } = useTranslation();
  const d = contact.data;
  const hue = monogramHue(d.name.toLowerCase());
  const size = large ? 52 : 44;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityLabel={`${d.name}, ${d.relation}`}
      style={styles.row}
    >
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        <LinearGradient
          colors={[`hsl(${hue},75%,68%)`, `hsl(${(hue + 30) % 360},65%,52%)`]}
          style={StyleSheet.absoluteFill}
        />
        <Text style={[styles.initials, { fontSize: size * 0.36 }]}>{initials(d.name)}</Text>
      </View>
      <View style={styles.flex}>
        <View style={styles.nameRow}>
          <Text variant={large ? 'headline' : 'bodyStrong'} numberOfLines={1} style={styles.shrink}>
            {d.name}
          </Text>
          {d.primary && <Star size={13} color="#F2A93B" fill="#F2A93B" strokeWidth={2} />}
        </View>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {[d.relation, d.phone].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {d.phone ? (
        <PressableScale
          onPress={() => void Linking.openURL(telUri(d.phone))}
          scaleTo={0.88}
          haptic="press"
          accessibilityLabel={t('medical.callName', { name: d.name })}
          style={styles.call}
        >
          <Phone size={18} color="#FFFFFF" strokeWidth={2.4} fill="#FFFFFF" />
        </PressableScale>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.xs,
  },
  avatar: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#FFFFFF', fontFamily: fonts.bold },
  flex: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  call: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.positive,
    boxShadow: shadows.glowMint,
  },
});
