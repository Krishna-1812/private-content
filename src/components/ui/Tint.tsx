import { View, type ViewProps } from 'react-native';

export interface TintProps extends ViewProps {
  /** A colour list; Pearl Glass uses the first as a solid fill (no gradients). */
  colors: readonly string[];
  /** Accepted (and ignored) so old gradient call sites stay drop-in. */
  start?: unknown;
  end?: unknown;
  locations?: unknown;
}

/** A solid colour fill. */
export function Tint({ colors, style, children, start: _s, end: _e, locations: _l, ...rest }: TintProps) {
  return (
    <View {...rest} style={[{ backgroundColor: colors[0] }, style]}>
      {children}
    </View>
  );
}
