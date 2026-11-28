import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { CreditCard, House, Images, Plus, Settings2, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { colors, gradients, layout, radii, shadows, spacing } from '@/theme';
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

/** Slot index of the centre "+" button. Routes after it shift right by one. */
const ADD_SLOT = 2;
const SLOTS = 5;

function slotForRoute(routeIndex: number) {
  return routeIndex < ADD_SLOT ? routeIndex : routeIndex + 1;
}

/**
 * A floating frosted-glass pill with a sliding highlight and a raised
 * gradient "+" button in the centre.
 */
export function FloatingTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { t } = useTranslation();
  const [width, setWidth] = useState(0);
  const slotWidth = width / SLOTS;
  const indicatorX = useSharedValue(0);

  useEffect(() => {
    if (slotWidth > 0) {
      indicatorX.set(withSpring(slotForRoute(state.index) * slotWidth, springs.gentle));
    }
  }, [state.index, slotWidth, indicatorX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  }));

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const buttons = state.routes.map((route, index) => {
    const focused = index === state.index;
    const Icon = ICONS[route.name] ?? House;
    const labelKey = LABEL_KEYS[route.name];
    const label = labelKey ? t(labelKey) : route.name;
    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };
    return (
      <PressableScale
        key={route.key}
        onPress={onPress}
        haptic="select"
        scaleTo={0.88}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        style={styles.slot}
      >
        <Icon
          size={22}
          color={focused ? colors.accentDeep : colors.textMuted}
          strokeWidth={focused ? 2.4 : 2}
        />
        <Text
          variant="caption"
          style={[styles.label, { color: focused ? colors.accentDeep : colors.textMuted }]}
        >
          {label}
        </Text>
      </PressableScale>
    );
  });

  const addButton = (
    <View key="add" style={styles.slot}>
      <PressableScale
        onPress={() => router.push('/add')}
        haptic="press"
        scaleTo={0.86}
        accessibilityLabel={t('tabs.add')}
        style={styles.addButton}
      >
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
        />
        <LinearGradient
          colors={['rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.7 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 26 }]}
        />
        <View style={styles.addIcon}>
          <Plus size={26} color="#FFFFFF" strokeWidth={2.6} />
        </View>
      </PressableScale>
    </View>
  );

  buttons.splice(ADD_SLOT, 0, addButton);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { bottom: Math.max(insets.bottom, spacing.md) + layout.tabBarBottomGap - 8 }]}
    >
      <View style={styles.bar} onLayout={onLayout}>
        <BlurView
          intensity={Platform.OS === 'ios' ? 60 : 40}
          tint="light"
          style={[StyleSheet.absoluteFill, { borderRadius: radii.pill }]}
        />
        <View style={[StyleSheet.absoluteFill, styles.fill]} />
        {slotWidth > 0 && (
          <Animated.View style={[styles.indicatorWrap, { width: slotWidth }, indicatorStyle]}>
            <View style={styles.indicator} />
          </Animated.View>
        )}
        {buttons}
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
  bar: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    height: layout.tabBarHeight,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.lg,
  },
  fill: {
    borderRadius: radii.pill,
    backgroundColor: Platform.OS === 'android' ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.55)',
  },
  indicatorWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicator: {
    width: '78%',
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(59,168,245,0.12)',
  },
  slot: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  label: { fontSize: 11, lineHeight: 13, fontFamily: 'PlusJakartaSans_700Bold' },
  addIcon: { alignItems: 'center', justifyContent: 'center' },
  addButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.glow,
  },
});
