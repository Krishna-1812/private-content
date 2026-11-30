import { router } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { CARD_THEMES, isCardTheme } from '@/components/cards/cardThemes';
import { AnimatedNumber, PressableScale, Text } from '@/components/ui';
import { isBankItem, type BankItem } from '@/features/bank/model';
import { designFor, designSwatch } from '@/features/cards/catalog';
import { isCardItem, type CardItem } from '@/features/cards/model';
import { isContactItem, isMedicalItem, type MedicalItem } from '@/features/medical/model';
import { isNoteItem, type NoteItem } from '@/features/notes/model';
import { isSecretItem, passwordInsights, type SecretItem } from '@/features/passwords/model';
import { isPhotoItem, isTrashed } from '@/features/photos/model';
import { isDocItem } from '@/features/docs/model';
import { CATEGORIES, CATEGORY_ROUTES, type CategoryId } from '@/features/vault/categories';
import type { ExpiringEntry } from '@/features/vault/expiring';
import type { VaultItem } from '@/features/vault/repository';
import { colors, fonts, isDark, radii, spacing, tints } from '@/theme';

const GRAIN = require('../../../assets/textures/grain.png') as number;
const UNIT = 118;
const GAP = spacing.md;

const open = (id: CategoryId) => {
  const route = CATEGORY_ROUTES[id];
  if (route) router.push(route);
  else router.push({ pathname: '/category/[id]', params: { id } });
};

/** A slow band of light that crosses the tile now and then. */
function Shine({ delay }: { delay: number }) {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(-1);
  useEffect(() => {
    if (reduceMotion) return;
    x.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.cubic) }),
            withTiming(1, { duration: 5200 }),
            withTiming(-1, { duration: 0 }),
          ),
          -1,
        ),
      ),
    );
  }, [delay, reduceMotion, x]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value * 260 }, { rotate: '18deg' }],
  }));
  if (reduceMotion) return null;
  return <Animated.View pointerEvents="none" style={[styles.shine, style]} />;
}

function Tile({
  id,
  count,
  index,
  height,
  sub,
  children,
}: {
  id: CategoryId;
  count: number;
  index: number;
  height: number;
  /** One live line under the title. */
  sub?: string | null;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const def = CATEGORIES[id];
  const Icon: LucideIcon = def.icon;
  const title = t(`categories.${id}.short`);
  const tint = tints[id as keyof typeof tints];

  return (
    <Animated.View
      style={{ height }}
      entering={
        reduceMotion
          ? undefined
          : ZoomIn.springify()
              .damping(14)
              .stiffness(170)
              .delay(140 + index * 60)
      }
    >
      <PressableScale
        onPress={() => open(id)}
        scaleTo={0.95}
        haptic="tap"
        accessibilityRole="button"
        accessibilityLabel={`${t(`categories.${id}.title`)}, ${t('common.items', { count })}`}
        style={[styles.tile, { backgroundColor: tint }]}
      >
        <Image source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, styles.grain]} />
        <Shine delay={1200 + index * 900} />
        <View style={styles.tileTop}>
          <View style={styles.iconChip}>
            <Icon size={16} color={colors.onTint} strokeWidth={2.3} />
          </View>
          <AnimatedNumber value={count} delay={260 + index * 60} style={styles.count} />
        </View>
        {children ? <View style={styles.art}>{children}</View> : <View style={styles.flex} />}
        <View>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {sub ? (
            <Text style={styles.sub} numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
        </View>
        <View pointerEvents="none" style={styles.rim} />
      </PressableScale>
    </Animated.View>
  );
}

/** Up to three of your real cards, fanned like a hand. */
function CardFan({ cards }: { cards: CardItem[] }) {
  const reduceMotion = useReducedMotion();
  const finishes = cards.length
    ? cards
        .slice(0, 3)
        .map((c) => {
          const design = designFor(c.data.variant);
          if (design) return designSwatch(design)[0];
          return isCardTheme(c.data.theme) ? CARD_THEMES[c.data.theme].colors[0] : '#1F2F4A';
        })
    : ['#CDB98F', '#1E3A2F', '#EFE8DA'];
  const fan = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (!reduceMotion)
      fan.set(withDelay(420, withTiming(1, { duration: 700, easing: Easing.out(Easing.back(1.6)) })));
  }, [fan, reduceMotion]);
  return (
    <View style={styles.fan}>
      {finishes.map((c, i) => (
        <FanCard key={i} color={c} i={i} n={finishes.length} fan={fan} ghost={!cards.length} />
      ))}
    </View>
  );
}

function FanCard({
  color,
  i,
  n,
  fan,
  ghost,
}: {
  color: string;
  i: number;
  n: number;
  fan: ReturnType<typeof useSharedValue<number>>;
  ghost: boolean;
}) {
  const spread = n === 1 ? 0 : (i - (n - 1) / 2) * 9;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: fan.value * i * 7 },
      { translateY: fan.value * i * 13 },
      { rotate: `${spread * fan.value - 4}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[styles.fanCard, { backgroundColor: color, zIndex: i }, ghost && styles.ghost, style]}
    >
      <View style={styles.fanChip} />
      <View style={styles.fanLine} />
    </Animated.View>
  );
}

function Mosaic() {
  return (
    <View style={styles.mosaic}>
      {[0.32, 0.18, 0.5, 0.24].map((a, i) => (
        <View key={i} style={[styles.mosaicCell, { backgroundColor: `rgba(255,255,255,${a})` }]} />
      ))}
    </View>
  );
}

function Dots() {
  return <Text style={styles.dots}>••••••••</Text>;
}

function Blood({ group }: { group: string }) {
  return (
    <View style={styles.blood}>
      <Text style={styles.bloodText}>{group}</Text>
    </View>
  );
}

/**
 * The home bento: every section as a solid tile in its own colour, with a
 * live glimpse of what's inside (your card finishes, the next ID to renew,
 * password health, your latest note, your blood group).
 */
export function Bento({ items, expiring }: { items: VaultItem[]; expiring: ExpiringEntry[] }) {
  const { t } = useTranslation();

  const s = useMemo(() => {
    const cards: CardItem[] = [];
    const secrets: SecretItem[] = [];
    const banks: BankItem[] = [];
    const notes: NoteItem[] = [];
    const medical: MedicalItem[] = [];
    let photos = 0;
    let docs = 0;
    let contacts = 0;
    for (const i of items) {
      if (isCardItem(i)) cards.push(i);
      else if (isPhotoItem(i)) photos += isTrashed(i) ? 0 : 1;
      else if (isDocItem(i)) docs += 1;
      else if (isSecretItem(i)) secrets.push(i);
      else if (isBankItem(i)) banks.push(i);
      else if (isNoteItem(i)) notes.push(i);
      else if (isMedicalItem(i)) medical.push(i);
      else if (isContactItem(i)) contacts += 1;
    }
    const insights = passwordInsights(secrets);
    const issues = new Set([...insights.weak, ...insights.reused.flat(), ...insights.breached]).size;
    notes.sort((a, b) => b.updatedAt - a.updatedAt);
    return {
      cards: cards.sort((a, b) => b.updatedAt - a.updatedAt),
      secrets: secrets.length,
      issues,
      banks,
      notes,
      medical,
      photos,
      docs,
      contacts,
    };
  }, [items]);

  const nextDoc = expiring.find((e) => e.kind === 'doc');
  const blood = s.medical.find((m) => m.data.bloodGroup)?.data.bloodGroup;
  const bankNames = [...new Set(s.banks.map((b) => b.data.nickname || b.data.bank).filter(Boolean))];
  const latestNote = s.notes[0];

  const daysText = (e: ExpiringEntry) =>
    e.days < 0 ? t('home.bento.expired') : t('home.bento.renewIn', { count: e.days });

  return (
    <View style={styles.grid}>
      <View style={styles.row}>
        <View style={styles.col}>
          <Tile
            id="cards"
            count={s.cards.length}
            index={0}
            height={UNIT * 2 + GAP}
            sub={
              s.cards[0]
                ? s.cards[0].data.nickname || s.cards[0].data.issuer || null
                : t('home.bento.addCard')
            }
          >
            <CardFan cards={s.cards} />
          </Tile>
        </View>
        <View style={[styles.col, styles.stack]}>
          <Tile id="photos" count={s.photos} index={1} height={UNIT}>
            <Mosaic />
          </Tile>
          <Tile
            id="ids"
            count={s.docs}
            index={2}
            height={UNIT}
            sub={nextDoc ? `${nextDoc.title} · ${daysText(nextDoc)}` : null}
          />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.col}>
          <Tile
            id="passwords"
            count={s.secrets}
            index={3}
            height={UNIT}
            sub={
              s.secrets === 0
                ? null
                : s.issues
                  ? t('home.bento.needAttention', { count: s.issues })
                  : t('home.bento.allStrong')
            }
          >
            {s.secrets && !s.issues ? <Dots /> : null}
          </Tile>
        </View>
        <View style={styles.col}>
          <Tile
            id="bank"
            count={s.banks.length}
            index={4}
            height={UNIT}
            sub={bankNames.slice(0, 2).join(' · ') || null}
          />
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.col}>
          <Tile
            id="notes"
            count={s.notes.length}
            index={5}
            height={UNIT}
            sub={latestNote ? latestNote.data.title || t('home.bento.untitled') : null}
          />
        </View>
        <View style={styles.col}>
          <Tile
            id="medical"
            count={s.medical.length + s.contacts}
            index={6}
            height={UNIT}
            sub={s.contacts ? t('home.bento.contacts', { count: s.contacts }) : null}
          >
            {blood ? <Blood group={blood} /> : null}
          </Tile>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  col: { flex: 1, minWidth: 0 },
  stack: { gap: GAP },
  flex: { flex: 1 },
  tile: {
    flex: 1,
    borderRadius: radii.xl,
    padding: 14,
    overflow: 'hidden',
    justifyContent: 'space-between',
    boxShadow: isDark ? '0px 10px 24px rgba(0,0,0,0.4)' : '0px 10px 24px rgba(40,36,30,0.14)',
  },
  grain: { opacity: isDark ? 0.18 : 0.22 },
  rim: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.32)',
    borderLeftColor: 'rgba(255,255,255,0.12)',
    borderRightColor: 'rgba(255,255,255,0.12)',
    borderBottomColor: 'rgba(0,0,0,0.12)',
  },
  shine: {
    position: 'absolute',
    top: -80,
    bottom: -80,
    left: '35%',
    width: 34,
    backgroundColor: 'rgba(255,255,255,0.13)',
  },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconChip: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: colors.tintWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    fontFamily: fonts.displayHeavy,
    fontSize: 26,
    lineHeight: 30,
    letterSpacing: -0.8,
    color: colors.onTint,
  },
  art: { flex: 1, justifyContent: 'center' },
  title: { fontFamily: fonts.semibold, fontSize: 15.5, lineHeight: 20, color: colors.onTint },
  sub: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16, color: colors.onTintSoft, marginTop: 1 },
  fan: { height: 120, marginTop: 4 },
  fanCard: {
    position: 'absolute',
    left: 2,
    top: 10,
    width: '86%',
    aspectRatio: 1.586,
    borderRadius: 11,
    padding: 10,
    boxShadow: '0px 6px 14px rgba(0,0,0,0.28)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  ghost: { opacity: 0.9 },
  fanChip: { width: 20, height: 15, borderRadius: 4, backgroundColor: '#D8C89E' },
  fanLine: {
    position: 'absolute',
    left: 10,
    bottom: 12,
    width: '55%',
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  mosaic: {
    position: 'absolute',
    right: 0,
    top: -6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 52,
    gap: 4,
  },
  mosaicCell: { width: 24, height: 24, borderRadius: 7 },
  dots: {
    position: 'absolute',
    right: 0,
    bottom: -2,
    fontFamily: fonts.monoMedium,
    color: colors.onTintSoft,
    letterSpacing: 1,
  },
  blood: {
    position: 'absolute',
    right: 0,
    top: -4,
    minWidth: 40,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: 15,
    backgroundColor: colors.tintWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloodText: { fontFamily: fonts.displayHeavy, fontSize: 15, color: colors.onTint },
});
