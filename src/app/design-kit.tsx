import { LinearGradient } from 'expo-linear-gradient';
import { Lock, ShieldCheck, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { CARD_THEMES, PaymentCardArt, type CardThemeName } from '@/components/cards/PaymentCardArt';
import {
  Button,
  Chip,
  FadeIn,
  GlassCard,
  GradientIcon,
  Screen,
  SectionHeader,
  Text,
  TextField,
} from '@/components/ui';
import { CATEGORY_LIST } from '@/features/vault/categories';
import { gradients, layout, palette, radii, spacing, typography, type TypographyVariant } from '@/theme';

const SWATCHES: { name: string; color: string }[] = [
  { name: 'Ink', color: palette.ink },
  { name: 'Sky', color: palette.sky },
  { name: 'Sky deep', color: palette.skyDeep },
  { name: 'Mint', color: palette.mint },
  { name: 'Mint deep', color: palette.mintDeep },
  { name: 'Aqua', color: palette.aqua },
  { name: 'Canvas', color: palette.canvas },
  { name: 'Danger', color: palette.danger },
];

const TYPE_SAMPLES: TypographyVariant[] = [
  'display',
  'title',
  'headline',
  'body',
  'caption',
  'overline',
  'monoLarge',
];

export default function DesignKitScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, layout.maxContentWidth) * 0.72;

  return (
    <Screen back title={t('designKit.title')} subtitle={t('designKit.subtitle')}>
      <FadeIn index={1} style={styles.block}>
        <SectionHeader title="Colour" />
        <View style={styles.swatches}>
          {SWATCHES.map((s) => (
            <View key={s.name} style={styles.swatch}>
              <View style={[styles.swatchColor, { backgroundColor: s.color }]} />
              <Text variant="caption" tone="secondary">
                {s.name}
              </Text>
              <Text variant="caption" tone="muted" style={styles.hex}>
                {s.color}
              </Text>
            </View>
          ))}
        </View>
      </FadeIn>

      <FadeIn index={2} style={styles.block}>
        <SectionHeader title="Gradients" />
        <View style={styles.swatches}>
          {(Object.keys(gradients) as (keyof typeof gradients)[]).map((g) => (
            <View key={g} style={styles.swatch}>
              <LinearGradient
                colors={gradients[g]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.swatchColor}
              />
              <Text variant="caption" tone="secondary">
                {g}
              </Text>
            </View>
          ))}
        </View>
      </FadeIn>

      <FadeIn index={3} style={styles.block}>
        <SectionHeader title="Type" />
        <GlassCard style={{ gap: spacing.md }}>
          {TYPE_SAMPLES.map((v) => (
            <View key={v}>
              <Text variant="overline" tone="muted">
                {v} · {typography[v].fontSize}
              </Text>
              <Text variant={v}>{v.startsWith('mono') ? '4291 8821 3307' : 'Quietly safe'}</Text>
            </View>
          ))}
        </GlassCard>
      </FadeIn>

      <FadeIn index={4} style={styles.block}>
        <SectionHeader title="Buttons & chips" />
        <View style={{ gap: spacing.md }}>
          <Button label="Unlock vault" icon={Lock} />
          <Button label="Secondary action" variant="secondary" />
          <View style={styles.row}>
            <Button label="Ghost" variant="ghost" size="md" />
            <Button label="Delete" variant="danger" size="md" />
          </View>
          <View style={[styles.row, { flexWrap: 'wrap' }]}>
            <Chip label="Encrypted" tone="positive" icon={ShieldCheck} />
            <Chip label="Phase 3" tone="accent" dot />
            <Chip label="Expires soon" tone="warning" />
            <Chip label="Neutral" tone="neutral" />
            <Chip label="Glass" tone="glass" icon={Sparkles} />
          </View>
        </View>
      </FadeIn>

      <FadeIn index={5} style={styles.block}>
        <SectionHeader title="Inputs" />
        <GlassCard style={{ gap: spacing.lg }}>
          <TextField label="Cardholder name" placeholder="As printed on the card" />
          <TextField label="Card number" placeholder="0000 0000 0000 0000" mono keyboardType="number-pad" />
          <TextField label="IFSC" value="HDFC1001234" error="Check the IFSC — the 5th character must be 0" />
        </GlassCard>
      </FadeIn>

      <FadeIn index={6} style={styles.block}>
        <SectionHeader title="Category icons" />
        <View style={[styles.row, { flexWrap: 'wrap', gap: spacing.lg }]}>
          {CATEGORY_LIST.map((c) => (
            <GradientIcon key={c.id} icon={c.icon} gradient={c.gradient} size={54} />
          ))}
        </View>
      </FadeIn>

      <FadeIn index={7} style={styles.block}>
        <SectionHeader title="Card themes" />
      </FadeIn>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cardsScroll}
        style={styles.cardsScrollWrap}
      >
        {(Object.keys(CARD_THEMES) as CardThemeName[]).map((theme) => (
          <PaymentCardArt
            key={theme}
            width={cardWidth}
            theme={theme}
            bankName={theme[0]!.toUpperCase() + theme.slice(1)}
            last4="4291"
            expiry="09/29"
            holder="ANAYA SHARMA"
          />
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { marginBottom: spacing.xxl },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  swatch: { width: '22%', gap: 4 },
  swatchColor: {
    height: 56,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: 'rgba(14,42,63,0.06)',
  },
  hex: { fontSize: 10.5 },
  row: { flexDirection: 'row', gap: spacing.md },
  cardsScrollWrap: { marginHorizontal: -spacing.gutter, marginTop: -spacing.md },
  cardsScroll: { paddingHorizontal: spacing.gutter, paddingVertical: spacing.xxl, gap: spacing.lg },
});
