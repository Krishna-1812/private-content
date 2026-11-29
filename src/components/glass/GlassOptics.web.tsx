import { Suspense, lazy, useEffect, useState } from 'react';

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

export function GlassOptics(props: GlassOpticsProps) {
  const [isReady, setReady] = useState(ready);
  useEffect(() => {
    if (!isReady) void loadSkia().then(() => setReady(ready));
  }, [isReady]);
  if (!isReady) return null;
  return (
    <Suspense fallback={null}>
      <Canvas {...props} />
    </Suspense>
  );
}
