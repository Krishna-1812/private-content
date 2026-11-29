import { BlurTargetView } from 'expo-blur';
import { Tabs } from 'expo-router/js-tabs';
import { useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { TabBarBridge, TabBarHost } from '@/components/ui/TabBarPortal';
import { colors } from '@/theme';

export default function TabsLayout() {
  // Everything the floating glass tab bar blurs on Android.
  const backdrop = useRef<ComponentRef<typeof View>>(null);
  return (
    <View style={styles.root}>
      <BlurTargetView ref={backdrop} style={styles.root}>
        <Tabs
          tabBar={(props) => <TabBarBridge {...props} />}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.background },
            animation: 'shift',
          }}
        >
          <Tabs.Screen name="index" />
          <Tabs.Screen name="cards" />
          <Tabs.Screen name="photos" />
          <Tabs.Screen name="settings" />
        </Tabs>
      </BlurTargetView>
      <TabBarHost target={backdrop} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
