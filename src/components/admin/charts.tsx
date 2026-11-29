import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { GlassCard, Text } from '@/components/ui';
import { colors, fonts, isDark, radii, shadows, spacing } from '@/theme';

/**
 * The admin dashboard's chart kit, built to the dataviz rules: one hue per
 * chart (the sage accent) so identity never rests on colour, thin marks,
 * 4px rounded data-ends on one baseline, hairline recessive grid, a hover /
 * focus tooltip on every mark (value first), and a table view for every chart.
 */
export const VIZ = {
  accent: colors.accent,
  accentHover: isDark ? '#B3D1C0' : '#5C8572',
  wash: isDark ? 'rgba(156,192,172,0.14)' : 'rgba(63,102,86,0.10)',
  muted: isDark ? '#5F5A52' : '#B8B2A7',
  grid: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(26,25,22,0.08)',
  surface: isDark ? '#22201C' : '#FBFAF7',
} as const;

function niceMax(v: number) {
  if (v <= 4) return Math.max(1, Math.ceil(v));
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

const useWidth = () => {
  const [w, setW] = useState(0);
  return [w, (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)] as const;
};

function Tooltip({ x, width, value, label }: { x: number; width: number; value: string; label: string }) {
  const W = 150;
  const left = Math.max(0, Math.min(width - W, x - W / 2));
  return (
    <View pointerEvents="none" style={[styles.tooltip, { left, width: W }]}>
      <Text variant="bodyStrong">{value}</Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

/** A card with a title, an optional subtitle and a Chart / Table switch. */
export function ChartCard({
  title,
  subtitle,
  children,
  table,
  wide,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  table?: { columns: string[]; rows: (string | number)[][] };
  wide?: boolean;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <GlassCard padding={spacing.xl} radius={22} style={[styles.card, wide && styles.wide]}>
      <View style={styles.cardHead}>
        <View style={styles.flex}>
          <Text variant="headline">{title}</Text>
          {subtitle ? (
            <Text variant="caption" tone="muted">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {table ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={asTable ? `Show ${title} as a chart` : `Show ${title} as a table`}
            onPress={() => setAsTable((v) => !v)}
            style={styles.toggle}
          >
            <Text variant="caption" style={styles.toggleText}>
              {asTable ? 'Chart' : 'Table'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {asTable && table ? <DataTable columns={table.columns} rows={table.rows} /> : children}
    </GlassCard>
  );
}

export function DataTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return (
    <View style={styles.table} accessibilityRole="list">
      <View style={[styles.tr, styles.th]}>
        {columns.map((c, i) => (
          <Text key={c} variant="caption" tone="muted" style={[styles.td, i > 0 && styles.num]}>
            {c}
          </Text>
        ))}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={styles.tr}>
          {r.map((v, j) => (
            <Text key={j} variant="callout" style={[styles.td, j > 0 && styles.num]} numberOfLines={1}>
              {String(v)}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Stat tile: label, value, an optional note and a sparkline (de-emphasis gray, current point in accent). */
export function StatTile({
  label,
  value,
  note,
  trend,
}: {
  label: string;
  value: string;
  note?: string;
  trend?: number[];
}) {
  const [w, onLayout] = useWidth();
  const pts = trend && trend.length > 1 ? trend : null;
  const H = 34;
  const max = pts ? Math.max(1, ...pts) : 1;
  const xy = (v: number, i: number, n: number) =>
    [(i / (n - 1)) * (w - 6) + 3, H - 3 - (v / max) * (H - 8)] as const;
  return (
    <GlassCard padding={spacing.lg} radius={20} style={styles.tile}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text style={styles.tileValue}>{value}</Text>
      {note ? (
        <Text variant="caption" tone="secondary" numberOfLines={1}>
          {note}
        </Text>
      ) : null}
      {pts ? (
        <View onLayout={onLayout} style={{ height: H, marginTop: spacing.sm }}>
          {w > 0 ? (
            <Svg width={w} height={H}>
              <Path
                d={pts.map((v, i) => `${i ? 'L' : 'M'}${xy(v, i, pts.length).join(',')}`).join(' ')}
                stroke={VIZ.muted}
                strokeWidth={1.5}
                fill="none"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <Circle
                cx={xy(pts.at(-1)!, pts.length - 1, pts.length)[0]}
                cy={xy(pts.at(-1)!, pts.length - 1, pts.length)[1]}
                r={3.5}
                fill={VIZ.accent}
                stroke={VIZ.surface}
                strokeWidth={2}
              />
            </Svg>
          ) : null}
        </View>
      ) : null}
    </GlassCard>
  );
}

const PAD_L = 36;
const PAD_B = 22;

function YGrid({
  width,
  height,
  max,
  format,
}: {
  width: number;
  height: number;
  max: number;
  format: (n: number) => string;
}) {
  const ticks = [0, max / 2, max];
  return (
    <>
      {ticks.map((t) => {
        const y = height - PAD_B - (t / max) * (height - PAD_B - 8);
        return (
          <View key={t} pointerEvents="none" style={[styles.tick, { top: y - 8, width: PAD_L - 6 }]}>
            <Text variant="caption" tone="muted" style={styles.tickText}>
              {format(t)}
            </Text>
          </View>
        );
      })}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        {ticks.map((t) => {
          const y = height - PAD_B - (t / max) * (height - PAD_B - 8);
          return <Line key={t} x1={PAD_L} x2={width} y1={y} y2={y} stroke={VIZ.grid} strokeWidth={1} />;
        })}
      </Svg>
    </>
  );
}

function XLabels({
  labels,
  width,
  height,
}: {
  labels: { x: number; text: string }[];
  width: number;
  height: number;
}) {
  return (
    <>
      {labels.map((l, i) => (
        <View
          key={i}
          pointerEvents="none"
          style={[
            styles.xLabel,
            { top: height - PAD_B + 4, left: Math.max(PAD_L - 10, Math.min(width - 70, l.x - 35)) },
          ]}
        >
          <Text variant="caption" tone="muted" align="center">
            {l.text}
          </Text>
        </View>
      ))}
    </>
  );
}

/** Single-series trend: 2px line, a 10% wash, an end value, and a snapping crosshair + tooltip. */
export function LineChart({
  data,
  height = 200,
  format,
  label,
}: {
  data: { x: string; y: number; xLabel: string }[];
  height?: number;
  format: (n: number) => string;
  label: string;
}) {
  const [w, onLayout] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const n = data.length;
  const max = niceMax(Math.max(0, ...data.map((d) => d.y)));
  const plotW = Math.max(1, w - PAD_L - 12);
  const plotH = height - PAD_B - 8;
  const px = (i: number) => PAD_L + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const py = (v: number) => height - PAD_B - (v / max) * plotH;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${px(i)},${py(d.y)}`).join(' ');
  const area = n ? `${line} L${px(n - 1)},${height - PAD_B} L${px(0)},${height - PAD_B} Z` : '';
  const last = data[n - 1];
  const step = Math.max(1, Math.ceil(n / 6));
  return (
    <View onLayout={onLayout} style={{ height }} accessibilityLabel={label}>
      {w > 0 && n ? (
        <>
          <YGrid width={w} height={height} max={max} format={format} />
          <Svg width={w} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path d={area} fill={VIZ.wash} />
            <Path
              d={line}
              stroke={VIZ.accent}
              strokeWidth={2}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {hover !== null ? (
              <Line
                x1={px(hover)}
                x2={px(hover)}
                y1={8}
                y2={height - PAD_B}
                stroke={colors.textMuted}
                strokeWidth={1}
              />
            ) : null}
            <Circle
              cx={px(hover ?? n - 1)}
              cy={py(data[hover ?? n - 1]!.y)}
              r={4.5}
              fill={VIZ.accent}
              stroke={VIZ.surface}
              strokeWidth={2}
            />
          </Svg>
          {last && hover === null ? (
            <View
              pointerEvents="none"
              style={[styles.endLabel, { top: py(last.y) - 26, left: Math.min(w - 64, px(n - 1) - 30) }]}
            >
              <Text variant="label">{format(last.y)}</Text>
            </View>
          ) : null}
          <XLabels
            width={w}
            height={height}
            labels={data
              .map((d, i) => ({ x: px(i), text: d.xLabel }))
              .filter((_, i) => i % step === 0 || i === n - 1)}
          />
          {/* Hit columns: the pointer only has to be nearest an X, never on the 2px line. */}
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.hitRow,
              { left: PAD_L - plotW / (2 * Math.max(1, n - 1)) },
            ]}
          >
            {data.map((d, i) => (
              <Pressable
                key={d.x}
                accessibilityLabel={`${d.xLabel}: ${format(d.y)}`}
                onHoverIn={() => setHover(i)}
                onHoverOut={() => setHover((h) => (h === i ? null : h))}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onPressIn={() => setHover(i)}
                style={{ width: n > 1 ? plotW / (n - 1) : plotW, height: height - PAD_B }}
              />
            ))}
          </View>
          {hover !== null ? (
            <View style={styles.tooltipLayer} pointerEvents="none">
              <Tooltip x={px(hover)} width={w} value={format(data[hover]!.y)} label={data[hover]!.xLabel} />
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** Columns: ≤24px, 4px rounded tops, one baseline; the column is its own hover target. */
export function ColumnChart({
  data,
  height = 180,
  format,
  label,
  labelEvery,
}: {
  data: { key: string; value: number; label: string; tick?: string }[];
  height?: number;
  format: (n: number) => string;
  label: string;
  labelEvery?: number;
}) {
  const [w, onLayout] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const n = data.length;
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const plotW = Math.max(1, w - PAD_L - 4);
  const slot = plotW / Math.max(1, n);
  const bw = Math.min(24, Math.max(2, slot - 2));
  const plotH = height - PAD_B - 8;
  const every = labelEvery ?? Math.max(1, Math.ceil(n / 7));
  return (
    <View onLayout={onLayout} style={{ height }} accessibilityLabel={label}>
      {w > 0 && n ? (
        <>
          <YGrid width={w} height={height} max={max} format={format} />
          <Svg width={w} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
            {data.map((d, i) => {
              const h = (d.value / max) * plotH;
              if (h <= 0) return null;
              const x = PAD_L + i * slot + (slot - bw) / 2;
              const y = height - PAD_B - h;
              const r = Math.min(4, h, bw / 2);
              // 4px rounded data-end, square at the baseline.
              const path = `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + bw - r},${y} Q${x + bw},${y} ${x + bw},${y + r} L${x + bw},${y + h} Z`;
              return <Path key={d.key} d={path} fill={hover === i ? VIZ.accentHover : VIZ.accent} />;
            })}
          </Svg>
          <XLabels
            width={w}
            height={height}
            labels={data
              .map((d, i) => ({
                x: PAD_L + i * slot + slot / 2,
                text: data.some((x) => x.tick !== undefined) ? (d.tick ?? '') : d.label,
              }))
              .filter((l, i) => l.text && (data.some((x) => x.tick !== undefined) || i % every === 0))}
          />
          <View style={[StyleSheet.absoluteFill, styles.hitRow, { left: PAD_L }]}>
            {data.map((d, i) => (
              <Pressable
                key={d.key}
                accessibilityLabel={`${d.label}: ${format(d.value)}`}
                onHoverIn={() => setHover(i)}
                onHoverOut={() => setHover((h) => (h === i ? null : h))}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onPressIn={() => setHover(i)}
                style={{ width: slot, height: height - PAD_B }}
              />
            ))}
          </View>
          {hover !== null ? (
            <View style={styles.tooltipLayer} pointerEvents="none">
              <Tooltip
                x={PAD_L + hover * slot + slot / 2}
                width={w}
                value={format(data[hover]!.value)}
                label={data[hover]!.label}
              />
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** Ranked horizontal bars (one hue, largest first, value at the tip). */
export function BarList({
  rows,
  format,
  empty = 'Nothing yet',
}: {
  rows: { label: string; value: number; note?: string }[];
  format: (n: number) => string;
  empty?: string;
}) {
  if (!rows.length)
    return (
      <Text variant="callout" tone="muted">
        {empty}
      </Text>
    );
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <View style={styles.barList}>
      {rows.map((r) => (
        <View key={r.label} style={styles.barRow} accessibilityLabel={`${r.label}: ${format(r.value)}`}>
          <View style={styles.barLabel}>
            <Text variant="callout" numberOfLines={1}>
              {r.label}
            </Text>
            {r.note ? (
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {r.note}
              </Text>
            ) : null}
          </View>
          <View style={styles.barTrack}>
            <View style={styles.barArea}>
              <View style={[styles.bar, { width: `${Math.max(2, (r.value / max) * 100)}%` }]} />
            </View>
            <Text variant="label" style={styles.barValue}>
              {format(r.value)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.lg, flexGrow: 1, flexBasis: 420, minWidth: 300 },
  wide: { flexBasis: '100%' },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  toggle: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  toggleText: { fontFamily: fonts.semibold },
  tile: { flexGrow: 1, flexBasis: 180, minWidth: 160, gap: 2 },
  tileValue: {
    fontFamily: fonts.semibold,
    fontSize: 30,
    lineHeight: 36,
    color: colors.text,
    letterSpacing: -0.6,
  },
  tick: { position: 'absolute', left: 0, alignItems: 'flex-end' },
  tickText: { fontVariant: ['tabular-nums'] },
  xLabel: { position: 'absolute', width: 70 },
  endLabel: { position: 'absolute', width: 60, alignItems: 'center' },
  hitRow: { flexDirection: 'row', right: undefined },
  tooltipLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 5 },
  tooltip: {
    position: 'absolute',
    top: -6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surface,
    boxShadow: shadows.md,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  barList: { gap: spacing.md },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  barLabel: { width: '38%' },
  barTrack: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barArea: { flex: 1 },
  bar: { height: 14, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: VIZ.accent },
  barValue: { minWidth: 44, fontVariant: ['tabular-nums'] },
  table: { gap: 0 },
  tr: {
    flexDirection: 'row',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  th: { paddingTop: 0 },
  td: { flex: 1 },
  num: { textAlign: 'right', fontVariant: ['tabular-nums'] },
});
