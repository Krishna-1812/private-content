/**
 * The liquid-glass optics, as a Skia runtime shader (SkSL).
 *
 * It draws only the *light* on top of a frosted surface: the blur itself comes
 * from the platform (expo-blur, or Apple's real Liquid Glass on iOS 26+). The
 * model is ported from two open-source projects:
 *
 *  - liquid_glass_widgets (MIT, Sebastian Degenaar), `lightweight_glass.frag`:
 *    rounded-rect SDF and analytic surface normals, a hairline rim that is
 *    bright on the lit side and shaded on the far side, a dual-lobe specular
 *    ("primary" highlight on the lit edge plus a weaker "kick" on the opposite
 *    inner edge, where light leaves the glass), and Beer–Lambert meniscus
 *    absorption that darkens the rim slightly more on the shadow side.
 *  - liquidGL (naughtyduk): the bevel zone measured as a fraction of the
 *    shortest side with a steep `pow(edge, n)` profile, and the two soft
 *    specular pools that drift across the pane — here they follow the phone's
 *    tilt instead of the clock.
 *
 * Coordinates are in density-independent points, y pointing down. `uLight` is
 * a unit vector pointing *towards* the light (0,-1 = lit from the top).
 */
export const GLASS_SKSL = `
uniform float2 uSize;
uniform float uRadius;
uniform float2 uLight;
uniform float uRimLight;
uniform float uRimShade;
uniform float uAbsorb;
uniform float uBevel;
uniform float uSheen;
uniform float2 uSpot;
uniform float uLift;
uniform float uDark;

float sdRoundRect(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Analytic outward normal of the rounded rect (the SDF gradient).
float2 roundRectNormal(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  float2 s = float2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  if (q.x > 0.0 && q.y > 0.0) return s * normalize(q);
  return q.x > q.y ? float2(s.x, 0.0) : float2(0.0, s.y);
}

half4 main(float2 xy) {
  float2 b = uSize * 0.5;
  float2 p = xy - b;
  float r = min(uRadius, min(b.x, b.y));
  float d = sdRoundRect(p, b, r);
  float mask = 1.0 - smoothstep(-0.9, 0.0, d);
  if (mask <= 0.0) return half4(0.0);

  float inset = -d;
  float2 n = roundRectNormal(p, b, r);
  float lit = dot(n, uLight);
  float litPos = max(lit, 0.0);
  float litNeg = max(-lit, 0.0);

  // Bevel zone (liquidGL): 1 at the edge, 0 at the inner end of the bevel.
  float bw = max(uBevel, 1.0);
  float zone = clamp(1.0 - inset / bw, 0.0, 1.0);
  float profile = zone * zone * zone;

  // Dual-lobe specular (liquid_glass_widgets): primary + 0.4 kick.
  float primary = pow(litPos, 6.0);
  float kick = pow(litNeg, 8.0) * 0.4;
  float lift = clamp(uLift, 0.0, 1.0);
  float rimGain = uRimLight * (1.0 + 0.8 * lift);

  // Hairline rim, about 1pt wide.
  float hair = (1.0 - smoothstep(0.35, 1.35, inset));
  float rimWhite = hair * (0.42 + 0.58 * primary + 0.35 * kick) * rimGain;
  float rimDark = hair * litNeg * uRimShade * (0.16 - 0.1 * uDark);

  // Inner bevel highlight.
  float bevelWhite = profile * (0.30 * primary + 0.55 * kick) * rimGain;

  // Meniscus absorption: hemisphere lens profile, stronger on the shadow side.
  float rn = clamp(inset / bw, 0.0, 1.0);
  float lensTh = sqrt(max(0.0, 1.0 - rn * rn));
  float dirScale = mix(1.4, 0.6, lit * 0.5 + 0.5);
  float absorb = lensTh * uAbsorb * dirScale * (1.0 - 0.6 * uDark);

  // Lifted lens: a little depth on the lower inner edge.
  float depth = lift * profile * litNeg * 0.12;

  // Soft specular pools (liquidGL), moved by tilt.
  float m = min(uSize.x, uSize.y);
  float2 uv = xy / uSize;
  float2 aspect = uSize / m;
  float2 lp1 = float2(0.28, 0.12) + uSpot * float2(0.34, 0.22);
  float2 lp2 = float2(0.82, 0.96) - uSpot * float2(0.26, 0.18);
  float h1 = smoothstep(0.62, 0.0, length((uv - lp1) * aspect) / max(aspect.x, aspect.y) * 1.6);
  float h2 = smoothstep(0.5, 0.0, length((uv - lp2) * aspect) / max(aspect.x, aspect.y) * 1.6);
  float sheen = (h1 * 0.11 + h2 * 0.05) * uSheen * (1.0 + 0.6 * uDark);

  float aW = clamp(rimWhite + bevelWhite + sheen, 0.0, 1.0);
  float aD = clamp(rimDark + absorb + depth, 0.0, 1.0);
  half3 ink = half3(0.10, 0.098, 0.086);
  half3 rgb = half3(aW * (1.0 - aD)) + ink * aD;
  float a = aW + aD - aW * aD;
  return half4(rgb, a) * mask;
}
`;

/** The shader's uniforms, in the order SkSL declares them. */
export interface GlassUniforms {
  uSize: [number, number];
  uRadius: number;
  uLight: [number, number];
  uRimLight: number;
  uRimShade: number;
  uAbsorb: number;
  uBevel: number;
  uSheen: number;
  uSpot: [number, number];
  uLift: number;
  uDark: number;
}
