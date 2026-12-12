import { useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Dimensions,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { create } from 'zustand';

import { useSession } from '@/features/security/session';
import { colors, isDark, worlds, type World } from '@/theme';
import { springs } from '@/theme/motion';

/**
 * Hero motion, like Apple Wallet and the iOS home screen:
 *
 * - **card**: tap a card and it lifts out of the stack and flies into its
 *   page; going back flies it home again.
 * - **zoom**: tap a Home tile and it grows into its section's page; going
 *   back shrinks the page into the tile.
 *
 * It works the same on iPhone, Android and the web: the source and the
 * target measure themselves on screen, and a copy flies between them on an
 * overlay above every screen while the real ones stay hidden.
 */

export type Rect = { x: number; y: number; width: number; height: number };
type Measurable = { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void };

interface Flight {
  id: string;
  kind: 'card' | 'zoom';
  dir: 'in' | 'out';
  from: Rect;
  /** Unknown until the target page has laid out (card, going in). */
  to: Rect | null;
  render?: () => ReactNode;
  radius: number;
  world?: World;
  /** Runs once a zoom has covered the screen (it opens the page). */
  onCovered?: () => void;
  n: number;
}

type ViewRef = React.ComponentRef<typeof View>;

interface Source {
  ref: React.RefObject<ViewRef | null>;
  render?: () => ReactNode;
  radius: number;
  world?: World;
}

interface HeroState {
  flight: Flight | null;
  setFlight: (f: Flight | null) => void;
  setTo: (n: number, to: Rect) => void;
}

const useHeroStore = create<HeroState>((set) => ({
  flight: null,
  setFlight: (flight) => set({ flight }),
  setTo: (n, to) => set((s) => (s.flight && s.flight.n === n ? { flight: { ...s.flight, to } } : s)),
}));

/** Live sources, by id, so a return flight can find where its card is now. */
const sources = new Map<string, Source>();
let counter = 0;

function measure(ref: React.RefObject<ViewRef | null>): Promise<Rect | null> {
  return new Promise((resolve) => {
    const node = ref.current as unknown as Measurable | null;
    if (!node?.measureInWindow) return resolve(null);
    node.measureInWindow((x, y, width, height) => resolve(width > 0 ? { x, y, width, height } : null));
  });
}

/** True while a card or tile is in the air (the page it opens is already moving). */
export const heroInFlight = () => useHeroStore.getState().flight !== null;

const isHidden = (id: string) => (s: HeroState) =>
  s.flight?.id === id && !(s.flight.kind === 'card' && s.flight.dir === 'out' && !s.flight.to);

/**
 * Marks something that flies: a card in the wallet or a Home tile. Pass
 * `attach` as the wrapper's ref, and call `launch` from its onPress instead of navigating.
 */
export function useHeroSource(
  id: string,
  opts: { kind: 'card' | 'zoom'; radius: number; render?: () => ReactNode; world?: World },
) {
  const ref = useRef<ViewRef>(null);
  const reduceMotion = useReducedMotion();
  const hidden = useHeroStore(isHidden(id));
  const { kind, radius, render, world } = opts;

  useEffect(() => {
    sources.set(id, { ref, render, radius, world });
    return () => {
      if (sources.get(id)?.ref === ref) sources.delete(id);
    };
  }, [id, render, radius, world]);

  /** Fly, then open the page with `navigate`. */
  const launch = (navigate: () => void) => {
    if (reduceMotion) return navigate();
    void measure(ref).then((from) => {
      if (!from) return navigate();
      const n = ++counter;
      if (kind === 'card') {
        useHeroStore.getState().setFlight({ id, kind, dir: 'in', from, to: null, render, radius, n });
        navigate();
      } else {
        // A zoom covers the screen first, then opens the page underneath.
        useHeroStore.getState().setFlight({
          id,
          kind,
          dir: 'in',
          from,
          to: null,
          render,
          radius,
          world,
          onCovered: navigate,
          n,
        });
      }
    });
  };

  // A callback ref, so callers never hold the ref object during render.
  const attach = useCallback((node: unknown) => {
    ref.current = node as ViewRef | null;
  }, []);

  return { attach, launch, hiddenStyle: hidden ? styles.hidden : undefined };
}

/**
 * Where a card lands on its page. Hidden while the copy is in the air, and
 * sends it home again when the page closes.
 */
export function HeroTarget({
  id,
  style,
  children,
}: {
  id: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const ref = useRef<ViewRef>(null);
  const hidden = useHeroStore(isHidden(id));
  useHeroReturn(id, ref);

  const onLayout = () => {
    const f = useHeroStore.getState().flight;
    if (!f || f.id !== id || f.dir !== 'in' || f.to) return;
    void measure(ref).then((to) => {
      if (to) useHeroStore.getState().setTo(f.n, to);
      else useHeroStore.getState().setFlight(null);
    });
  };

  return (
    <View ref={ref} onLayout={onLayout} style={[style, hidden ? styles.hidden : null]}>
      {children}
    </View>
  );
}

/** Measures again on the next few frames until the view is on screen. */
async function measureSoon(ref: React.RefObject<ViewRef | null>, tries = 6): Promise<Rect | null> {
  for (let i = 0; i < tries; i++) {
    const r = await measure(ref);
    if (r) return r;
    await new Promise((done) => requestAnimationFrame(done));
  }
  return null;
}

interface ClosingEvent {
  data: { closing: boolean };
}

/** Where a view is right now, read at once. Only the web can (from the DOM). */
function rectNow(ref: React.RefObject<ViewRef | null>): Rect | null {
  const node = ref.current as unknown as { getBoundingClientRect?: () => DOMRect } | null;
  const r = node?.getBoundingClientRect?.();
  return r && r.width > 0 ? { x: r.left, y: r.top, width: r.width, height: r.height } : null;
}

/** Sends a copy home from `from`, once the source has been found again. */
function flyHome(id: string, kind: 'card' | 'zoom', from: Rect, source: Source, to: Rect | null) {
  // A page closing because the app locked has nowhere to fly back to.
  if (useSession.getState().status !== 'unlocked') return;
  const n = ++counter;
  // Hide the source straight away; the copy shows once it knows where to land.
  useHeroStore.getState().setFlight({
    id,
    kind,
    dir: 'out',
    from,
    to,
    render: source.render,
    radius: source.radius,
    world: source.world,
    n,
  });
  if (to) return;
  void measureSoon(source.ref).then((found) => {
    if (found) useHeroStore.getState().setTo(n, found);
    else done(n);
  });
}

/**
 * On a page opened by a hero, plays the way back as the page closes (back
 * button or swipe): the card flies home, or the page shrinks into its tile.
 * `target` is the card on the page; leave it out for a zoom. Nothing flies
 * when the source is gone too, as when the whole app locks.
 *
 * Native stacks say when a page starts to close. The web stack closes at
 * once, so there the page is read as it unmounts, while still on screen.
 */
export function useHeroReturn(id: string, target?: React.RefObject<ViewRef | null>) {
  const navigation = useNavigation<{
    addListener: (type: 'transitionStart', cb: (e: ClosingEvent) => void) => () => void;
  }>();
  const reduceMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const started = useRef(false);
  const kind = target ? 'card' : 'zoom';

  // A zoom waits under its cover until the page it opened is mounted.
  useEffect(() => {
    if (target) return;
    const f = useHeroStore.getState().flight;
    if (f && f.id === id && f.kind === 'zoom' && f.dir === 'in' && !f.to) {
      const win = Dimensions.get('window');
      useHeroStore.getState().setTo(f.n, { x: 0, y: 0, width: win.width, height: win.height });
    }
  }, [id, target]);

  useEffect(() => {
    if (reduceMotion) return;
    return navigation.addListener('transitionStart', (e) => {
      if (!e.data.closing) return;
      const source = sources.get(id);
      if (!source) return;
      started.current = true;
      const full: Rect = { x: 0, y: 0, width, height };
      void Promise.all([target ? measure(target) : Promise.resolve(full), measureSoon(source.ref)]).then(
        ([from, to]) => {
          if (from && to) flyHome(id, kind, from, source, to);
        },
      );
    });
  }, [navigation, id, kind, target, reduceMotion, width, height]);

  useLayoutEffect(() => {
    if (reduceMotion) return;
    const flag = started;
    return () => {
      const source = sources.get(id);
      if (flag.current || !source) return;
      const win = Dimensions.get('window');
      const from = target ? rectNow(target) : { x: 0, y: 0, width: win.width, height: win.height };
      if (from) flyHome(id, kind, from, source, null);
    };
    // Only on unmount: these never change while the page is open.
  }, [id, kind, target, reduceMotion]);
}

/**
 * Calls `go` once frames are flowing again. Opening or closing a screen can
 * hold the JS thread for a moment, and a spring started inside that pause
 * would jump to its end. Waits at most `max` ms.
 */
function whenSmooth(go: () => void, max = 700): () => void {
  let raf = 0;
  let last = 0;
  let calm = 0;
  const start = Date.now();
  const tick = (now: number) => {
    calm = last && now - last < 40 ? calm + 1 : 0;
    last = now;
    if (calm >= 2 || Date.now() - start > max) return go();
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

/** The overlay the copies fly on. Mount once, above every screen. */
export function HeroLayer() {
  const flight = useHeroStore((s) => s.flight);
  // A card on its way home waits until it knows where home is. A page
  // shrinking into its tile stays up meanwhile, so the screen never flashes.
  if (!flight || (flight.kind === 'card' && flight.dir === 'out' && !flight.to)) return null;
  return flight.kind === 'card' ? (
    <CardFlight key={flight.n} flight={flight} />
  ) : (
    <ZoomFlight key={flight.n} flight={flight} />
  );
}

const done = (n: number) => {
  const f = useHeroStore.getState().flight;
  if (f && f.n === n) useHeroStore.getState().setFlight(null);
};

function CardFlight({ flight }: { flight: Flight }) {
  const p = useSharedValue(0);
  const { from, to, n } = flight;

  // Fly once the target is known; give up quietly if it never appears.
  useEffect(() => {
    if (!to) {
      const t = setTimeout(() => done(n), 700);
      return () => clearTimeout(t);
    }
    return whenSmooth(() =>
      p.set(
        withSpring(1, { ...springs.hero, reduceMotion: ReduceMotion.Never }, (fin) => {
          if (fin) scheduleOnRN(done, n);
        }),
      ),
    );
  }, [to, n, p]);

  const style = useAnimatedStyle(() => {
    const t = to ?? from;
    const k = p.get();
    // A small lift at mid-flight, as if picked up.
    const lift = 1 + 0.035 * Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
    const scale = interpolate(k, [0, 1], [1, t.width / from.width]) * lift;
    return {
      transform: [
        { translateX: interpolate(k, [0, 1], [from.x, t.x]) },
        { translateY: interpolate(k, [0, 1], [from.y, t.y]) },
        { scale },
      ],
      boxShadow: `0px ${Math.round(10 + 18 * (lift - 1) * 28)}px ${Math.round(28 + 30 * (lift - 1) * 28)}px rgba(0,0,0,${isDark ? 0.45 : 0.2})`,
    };
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        testID="hero-flight"
        style={[styles.card, { width: from.width, height: from.height, borderRadius: flight.radius }, style]}
      >
        {flight.render?.()}
      </Animated.View>
    </View>
  );
}

function ZoomFlight({ flight }: { flight: Flight }) {
  const { width, height } = useWindowDimensions();
  const p = useSharedValue(0);
  const fade = useSharedValue(1);
  const { dir, n, onCovered } = flight;
  const full: Rect = { x: 0, y: 0, width, height };
  const from = dir === 'in' ? flight.from : full;
  const to = dir === 'in' ? full : (flight.to ?? flight.from);

  const [covered, setCovered] = useState(false);
  const arrived = dir === 'in' && !!flight.to;
  const landing = dir === 'out' && !!flight.to;

  useEffect(() => {
    if (dir === 'in') {
      // Grow over the screen and open the page under the cover while it is
      // still growing, so the page is ready to show when the cover melts.
      const open = setTimeout(() => onCovered?.(), 140);
      p.set(
        withSpring(1, { ...springs.snappy, reduceMotion: ReduceMotion.Never }, (fin) => {
          if (fin) scheduleOnRN(setCovered, true);
        }),
      );
      return () => clearTimeout(open);
    }
    // Going home, hold the page's place until the tile has been found.
    if (!landing) return;
    return whenSmooth(() =>
      p.set(
        withSpring(1, { ...springs.fluid, reduceMotion: ReduceMotion.Never }, (fin) => {
          if (fin) scheduleOnRN(done, n);
        }),
      ),
    );
  }, [dir, n, onCovered, p, landing]);

  // Melt once the page is there (or soon after, if it is slow to say so).
  useEffect(() => {
    if (!covered) return;
    const melt = () =>
      fade.set(
        withTiming(0, { duration: 240, reduceMotion: ReduceMotion.Never }, (f2) => {
          if (f2) scheduleOnRN(done, n);
        }),
      );
    if (arrived) return melt();
    const t = setTimeout(melt, 600);
    return () => clearTimeout(t);
  }, [covered, arrived, fade, n]);

  const pool = worlds[flight.world ?? 'home'][0];
  const style = useAnimatedStyle(() => {
    const k = p.get();
    return {
      left: interpolate(k, [0, 1], [from.x, to.x]),
      top: interpolate(k, [0, 1], [from.y, to.y]),
      width: interpolate(k, [0, 1], [from.width, to.width]),
      height: interpolate(k, [0, 1], [from.height, to.height]),
      borderRadius: interpolate(k, [0, 1], dir === 'in' ? [flight.radius, 0] : [0, flight.radius]),
      opacity: dir === 'in' ? fade.get() : 1,
    };
  });
  // Going back, the page's colour fades as it lands, leaving the tile's face.
  const wash = useAnimatedStyle(() => ({
    opacity:
      (isDark ? 0.35 : 0.3) *
      (dir === 'in' ? 1 : interpolate(p.get(), [0.5, 1], [1, 0], Extrapolation.CLAMP)),
  }));

  // The tile's own face rides along at its corner, so it reads as the tile
  // opening up: it fades as the tile grows, and returns as the page shrinks.
  const tile = dir === 'in' ? flight.from : (flight.to ?? flight.from);
  const faceStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      p.get(),
      dir === 'in' ? [0, 0.55] : [0.35, 0.85],
      dir === 'in' ? [1, 0] : [0, 1],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <View pointerEvents={dir === 'in' ? 'auto' : 'none'} style={StyleSheet.absoluteFill}>
      <Animated.View testID="hero-flight" style={[styles.zoom, style]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: pool }, wash]} />
        {flight.render ? (
          <Animated.View style={[styles.face, { width: tile.width, height: tile.height }, faceStyle]}>
            {flight.render()}
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: { position: 'absolute', left: 0, top: 0 },
  hidden: { opacity: 0 },
  card: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top', overflow: 'hidden' },
  zoom: { position: 'absolute', overflow: 'hidden', backgroundColor: colors.background },
});
