import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { TemplateIcon, templateColors } from './templateIcons';

/** A template's icon on its own gradient. */
export function TemplateBadge({
  template,
  size = 48,
  radius,
}: {
  template: string;
  size?: number;
  radius?: number;
}) {
  const colors = templateColors(template);
  const r = radius ?? size * 0.32;
  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius: r,
          boxShadow: `0px ${size * 0.14}px ${size * 0.32}px ${colors[1]}55`,
        },
      ]}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: r }]}
      />
      <View style={[StyleSheet.absoluteFill, styles.shine, { borderRadius: r }]} />
      <View>
        <TemplateIcon template={template} size={size * 0.48} color="#FFFFFF" strokeWidth={2} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  shine: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
});
