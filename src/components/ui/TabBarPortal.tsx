import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useLayoutEffect } from 'react';
import { create } from 'zustand';

import { GlassBackdrop, type GlassTarget } from '@/components/glass';

import { FloatingTabBar } from './FloatingTabBar';

const useTabBarProps = create<{ props: BottomTabBarProps | null }>(() => ({ props: null }));

/**
 * The navigator renders this in place of the tab bar; it only hands its props
 * to `TabBarHost`, which draws the real bar *outside* the screens. On Android
 * that lets the bar's glass blur the screens (a blur can't live inside its
 * own target).
 */
export function TabBarBridge(props: BottomTabBarProps) {
  useLayoutEffect(() => {
    useTabBarProps.setState({ props });
  });
  useLayoutEffect(() => () => useTabBarProps.setState({ props: null }), []);
  return null;
}

export function TabBarHost({ target }: { target: GlassTarget }) {
  const props = useTabBarProps((s) => s.props);
  if (!props) return null;
  return (
    <GlassBackdrop target={target}>
      <FloatingTabBar {...props} />
    </GlassBackdrop>
  );
}
