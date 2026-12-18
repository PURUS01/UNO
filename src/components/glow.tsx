import { StyleSheet, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

/** A soft round light that fades to nothing at its edge (decoration only). */
export function Glow({ size, color, opacity = 0.35, style }: { size: number; color: string; opacity?: number; style?: ViewStyle }) {
  return (
    <Svg width={size} height={size} style={[styles.glow, style]} pointerEvents="none">
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.4} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#glow)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  glow: {
    position: 'absolute',
  },
});
