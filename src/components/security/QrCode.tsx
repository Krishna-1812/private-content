import createQr from 'qrcode-generator';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

/** QR codes are always dark on white, in either theme, or scanners can't read them. */
const QR_INK = '#1A1916';

/** Builds the dark-module path for a QR code (also used by the PDF export). */
export function qrPath(data: string): { size: number; d: string } {
  const qr = createQr(0, 'M');
  qr.addData(data);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    }
  }
  return { size: n, d };
}

export function QrCode({
  value,
  size = 160,
  color = QR_INK,
}: {
  value: string;
  size?: number;
  color?: string;
}) {
  const { size: n, d } = useMemo(() => qrPath(value), [value]);
  const pad = 2;
  return (
    <Svg width={size} height={size} viewBox={`${-pad} ${-pad} ${n + pad * 2} ${n + pad * 2}`}>
      <Rect x={-pad} y={-pad} width={n + pad * 2} height={n + pad * 2} fill="#FFFFFF" />
      <Path d={d} fill={color} />
    </Svg>
  );
}
