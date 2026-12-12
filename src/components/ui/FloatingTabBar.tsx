import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { CreditCard, House, Images, Plus, Settings2, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { GlassRim, LiquidGlass } from '@/components/glass';
import { haptics } from '@/lib/haptics';
import { colors, isDark, layout, shadows, spacing } from '@/theme';
import { springs } from '@/theme/motion';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

const ICONS: Record<string, LucideIcon> = {
  index: House,
  cards: CreditCard,
  photos: Images,
  settings: Settings2,
};

const LABEL_KEYS: Record<string, 'tabs.home' | 'tabs.cards' | 'tabs.photos' | 'tabs.settings'> = {
  index: 'tabs.home',
  cards: 'tabs.cards',
  photos: 'tabs.photos',
  settings: 'tabs.settings',
};

const SLOTS = 4;
const LENS_W = 0.9;
const LENS_H = 54;
/** Space between the tab capsule and the round + button. */
const SPLIT_GAP = 10;

/** The lens settles a beat after the finger lifts, so you see it travel. */
const LENS_SETTLE = { damping: 14, stiffness: 190, mass: 0.7 } as const;

function slotForRoute(routeIndex: number) {
  return routeIndex;
}

function routeForSlot(slot: number) {
  'worklet';
  return slot;
}

/** One tab. Icons near the lifted lens are magnified, as if seen through it. */
function TabSlot({
  index,
  slotWidth,
  lensX,
  lift,
  children,
}: {
  index: number;
  slotWidth: number;
  lensX: SharedValue<number>;
  lift: SharedValue<number>;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const centre = index * slotWidth + slotWidth / 2;
    const lensCentre = lensX.value + slotWidth / 2;
    const near = Math.max(0, 1 - Math.abs(centre - lensCentre) / slotWidth);
    return { transform: [{ scale: 1 + 0.16 * lift.value * near }] };
  });
  return <Animated.View style={[styles.slotInner, style]}>{children}</Animated.View>;
}

/**
 * The iOS 26 tab bar: a floating capsule of liquid glass for the four tabs,
 * and a separate round + button beside it. The capsule's highlight is a lens:
 * touch or drag along the bar and it lifts, turns clear, stretches with your
 * speed and magnifies the icon beneath it, then drops into place on the tab
 * you chose (after liquid_glass_widgets' `GlassTabBar`).
 */
export function FloatingTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const slotWidth = width / SLOTS;
  const lensX = useSharedValue(0);
  const lift = useSharedValue(0);
  const speed = useSharedValue(0);
  const dragging = useSharedValue(false);
  const hoverSlot = useSharedValue(-1);

  useEffect(() => {
    if (slotWidth > 0 && !dragging.value) {
      lensX.set(withSpring(slotForRoute(state.index) * slotWidth, springs.gentle));
    }
  }, [state.index, slotWidth, lensX, dragging]);

  const goTo = (routeIndex: number) => {
    const route = state.routes[routeIndex];
    if (!route) return;
    const focused = routeIndex === state.index;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    if (focused && slotWidth > 0) lensX.set(withSpring(slotForRoute(routeIndex) * slotWidth, LENS_SETTLE));
  };
  const tick = () => haptics.detent();

  const pan = usePanGesture({
    activeOffsetX: [-8, 8],
    failOffsetY: [-24, 24],
    onActivate: () => {
      'worklet';
      dragging.set(true);
      lift.set(withSpring(1, springs.press));
    },
    onUpdate: (e) => {
      'worklet';
      if (slotWidth <= 0) return;
      const x = Math.max(0, Math.min(width - slotWidth, e.x - slotWidth / 2));
      lensX.set(x);
      speed.set(Math.min(1, Math.abs(e.velocityX) / 2600));
      const slot = Math.round(x / slotWidth);
      if (slot !== hoverSlot.value) {
        hoverSlot.set(slot);
        scheduleOnRN(tick);
      }
    },
    onDeactivate: () => {
      'worklet';
      if (slotWidth <= 0) return;
      const slot = Math.round(lensX.value / slotWidth);
      lensX.set(withSpring(slot * slotWidth, LENS_SETTLE));
      scheduleOnRN(goTo, routeForSlot(slot));
    },
    onFinalize: () => {
      'worklet';
      dragging.set(false);
      hoverSlot.set(-1);
      speed.set(withSpring(0, springs.press));
      lift.set(withDelay(90, withSpring(0, LENS_SETTLE)));
    },
  });

  const lensStyle = useAnimatedStyle(() => {
    const s = speed.value;
    return {
      transform: [
        { translateX: lensX.value },
        { scaleX: 1 + 0.12 * lift.value + 0.22 * s },
        { scaleY: 1 + 0.2 * lift.value - 0.1 * s },
      ],
    };
  });
  // At rest the lens is a soft white pill; lifted it turns to clear glass.
  const lensFill = useAnimatedStyle(() => ({ opacity: 0.9 - 0.78 * lift.value }));
  const lensShadow = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * lift.value }));
  const lensEdge = useAnimatedStyle(() => ({ opacity: lift.value }));

  // Skip the 0 width a hidden screen reports on web, so going back does not re-render the bar.
  const onLayout = (e: LayoutChangeEvent) => {
    if (e.nativeEvent.layout.width > 0) setWidth(e.nativeEvent.layout.width);
  };

  const slots = state.routes.map((route, index) => {
    const focused = index === state.index;
    const Icon = ICONS[route.name] ?? House;
    const labelKey = LABEL_KEYS[route.name];
    const label = labelKey ? t(labelKey) : route.name;
    return (
      <PressableScale
        key={route.key}
        onPress={() => goTo(index)}
        onPressIn={() => {
          if (focused) lift.set(withSpring(1, springs.press));
        }}
        onPressOut={() => {
          if (!dragging.value) lift.set(withDelay(140, withSpring(0, LENS_SETTLE)));
        }}
        haptic="select"
        scaleTo={1}
        jelly={0}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        style={styles.slot}
      >
        <TabSlot index={slotForRoute(index)} slotWidth={slotWidth} lensX={lensX} lift={lift}>
          <Icon size={22} color={focused ? colors.text : colors.textMuted} strokeWidth={focused ? 2.4 : 2} />
          <Text variant="caption" style={[styles.label, { color: focused ? colors.text : colors.textMuted }]}>
            {label}
          </Text>
        </TabSlot>
      </PressableScale>
    );
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { bottom: Math.max(insets.bottom, spacing.md) + layout.tabBarBottomGap - 8 }]}
    >
      <View pointerEvents="box-none" style={styles.split}>
        <GestureDetector gesture={pan}>
          <LiquidGlass radius="pill" shadow={shadows.lg} style={styles.bar} onLayout={onLayout}>
            {slotWidth > 0 && (
              <Animated.View pointerEvents="none" style={[styles.lensWrap, { width: slotWidth }, lensStyle]}>
                <View style={styles.lens}>
                  <Animated.View style={[StyleSheet.absoluteFill, styles.lensShadow, lensShadow]} />
                  <Animated.View style={[StyleSheet.absoluteFill, styles.lensFill, lensFill]} />
                  <Animated.View style={[StyleSheet.absoluteFill, styles.lensEdge, lensEdge]} />
                  <GlassRim variant="clear" radius="pill" lift={lift} />
                </View>
              </Animated.View>
            )}
            {slots}
          </LiquidGlass>
        </GestureDetector>
        <PressableScale
          onPress={() => router.push('/add')}
          haptic="press"
          scaleTo={1.08}
          accessibilityLabel={t('tabs.add')}
          style={styles.addButton}
        >
          <GlassRim variant="tinted" radius={layout.tabBarHeight / 2} sheen={0.7} />
          <Plus size={26} color={colors.onInk} strokeWidth={2.4} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  split: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPLIT_GAP,
  },
  bar: {
    flex: 1,
    height: layout.tabBarHeight,
    flexDirection: 'row',
    alignItems: 'center',
  },
  lensWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lens: {
    width: `${LENS_W * 100}%`,
    height: LENS_H,
    borderRadius: LENS_H / 2,
  },
  lensFill: { borderRadius: LENS_H / 2, backgroundColor: isDark ? '#3A3631' : '#FFFFFF' },
  lensEdge: {
    borderRadius: LENS_H / 2,
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.95)',
    boxShadow: isDark ? 'inset 0px -2px 6px rgba(0,0,0,0.3)' : 'inset 0px -2px 6px rgba(40,36,30,0.10)',
  },
  lensShadow: {
    borderRadius: LENS_H / 2,
    boxShadow: isDark ? '0px 8px 18px rgba(0,0,0,0.45)' : '0px 8px 18px rgba(40,36,30,0.16)',
  },
  slot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotInner: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 11, lineHeight: 13, fontFamily: 'Geist_600SemiBold' },
  addButton: {
    width: layout.tabBarHeight,
    height: layout.tabBarHeight,
    borderRadius: layout.tabBarHeight / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
    boxShadow: shadows.lg,
  },
});
