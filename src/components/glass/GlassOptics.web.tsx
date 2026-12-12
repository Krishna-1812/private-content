import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { GlassOpticsProps } from './GlassOpticsCanvas';

export type { GlassOpticsProps };

/**
 * On web Skia runs on CanvasKit (WebAssembly), which must load before any
 * Skia module is evaluated — so the canvas is code-split and only imported
 * once CanvasKit is ready. Until then the glass simply has no rim light.
 */
let loading: Promise<void> | null = null;
let ready = false;

function loadSkia() {
  loading ??= import('@shopify/react-native-skia/lib/module/web')
    .then(({ LoadSkiaWeb }) => LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }))
    .then(() => {
      ready = true;
    })
    .catch(() => {});
  return loading;
}

const Canvas = lazy(() => loadSkia().then(() => import('./GlassOpticsCanvas')));

/**
 * Screens under the top one stay mounted, so their canvases keep their WebGL
 * contexts and going back costs nothing. Browsers cap live contexts, though,
 * and on a deep stack the oldest (hidden) ones get evicted. A canvas whose
 * context was lost is rebuilt when it comes back into view — only then, so
 * hidden canvases never fight the visible ones for a slot.
 */
function useRebuildWhenLost(enabled: boolean) {
  const boxRef = useRef<HTMLElement | null>(null);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!enabled || !el || typeof IntersectionObserver === 'undefined') return;
    let lost = false;
    const onLost = () => {
      lost = true;
    };
    const onRestored = () => {
      lost = false;
    };
    // The context events don't bubble; listening in the capture phase sees them.
    el.addEventListener('webglcontextlost', onLost, true);
    el.addEventListener('webglcontextrestored', onRestored, true);
    const seen = new IntersectionObserver((entries) => {
      if (lost && entries.some((e) => e.isIntersecting)) {
        lost = false;
        setGeneration((g) => g + 1);
      }
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
      el.removeEventListener('webglcontextlost', onLost, true);
      el.removeEventListener('webglcontextrestored', onRestored, true);
    };
  }, [enabled]);
  return { boxRef, generation };
}

export function GlassOptics(props: GlassOpticsProps) {
  const [isReady, setReady] = useState(ready);
  const { boxRef, generation } = useRebuildWhenLost(isReady);
  useEffect(() => {
    if (!isReady) void loadSkia().then(() => setReady(ready));
  }, [isReady]);
  if (!isReady) return null;
  return (
    <View
      ref={(node) => {
        boxRef.current = node as unknown as HTMLElement | null;
      }}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <Suspense fallback={null}>
        <Canvas key={generation} {...props} />
      </Suspense>
    </View>
  );
}
