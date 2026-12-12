import { useEffect, useId, useLayoutEffect, type ReactNode } from 'react';
import { BackHandler, Modal, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { create } from 'zustand';

const useOverlays = create<{ layers: { id: string; node: ReactNode }[] }>(() => ({ layers: [] }));

/**
 * A modal layer for glass dialogs and sheets.
 *
 * On iOS and web it's a normal transparent `Modal`. On Android a `Modal` is a
 * separate window, and glass there can't blur the app behind it — so the
 * layer is drawn by `OverlayHost` inside the app window instead, above the
 * screens and outside their blur target, where its glass blurs them for real.
 * The hardware back button closes it, as it would a Modal.
 */
export function GlassModal({
  visible,
  onRequestClose,
  children,
}: {
  visible: boolean;
  onRequestClose: () => void;
  children: ReactNode;
}) {
  if (Platform.OS !== 'android') {
    return (
      <Modal
        visible={visible}
        transparent
        animationType="none"
        onRequestClose={onRequestClose}
        statusBarTranslucent
      >
        {/* A Modal is its own root: sheets inside need gestures of their own. */}
        <GestureHandlerRootView style={styles.fill}>{children}</GestureHandlerRootView>
      </Modal>
    );
  }
  return (
    <OverlayLayer visible={visible} onRequestClose={onRequestClose}>
      {children}
    </OverlayLayer>
  );
}

function OverlayLayer({
  visible,
  onRequestClose,
  children,
}: {
  visible: boolean;
  onRequestClose: () => void;
  children: ReactNode;
}) {
  const id = useId();

  useLayoutEffect(() => {
    useOverlays.setState((s) => {
      const others = s.layers.filter((l) => l.id !== id);
      return { layers: visible ? [...others, { id, node: children }] : others };
    });
  });
  useLayoutEffect(
    () => () => useOverlays.setState((s) => ({ layers: s.layers.filter((l) => l.id !== id) })),
    [id],
  );

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onRequestClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onRequestClose]);

  return null;
}

/** Draws Android's glass dialogs and sheets above the app (mounted once, at the root). */
export function OverlayHost() {
  const layers = useOverlays((s) => s.layers);
  if (!layers.length) return null;
  return (
    <>
      {layers.map((l) => (
        <View key={l.id} style={StyleSheet.absoluteFill}>
          {l.node}
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
