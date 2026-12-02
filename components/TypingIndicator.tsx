import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { ASSISTANT_NAME } from '@/lib/providers';
import { fonts } from '@/lib/theme';

import { Avatar } from './Avatar';

const BOUNCE = 5;

function Dot({ index, color }: { index: number; color: string }) {
  const reduceMotion = useReducedMotion();
  const y = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    y.value = withDelay(
      index * 140,
      withRepeat(
        withSequence(
          withTiming(-BOUNCE, { duration: 280, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 280, easing: Easing.in(Easing.quad) }),
          withTiming(0, { duration: 280 }),
        ),
        -1,
      ),
    );
    return () => cancelAnimation(y);
  }, [index, reduceMotion, y]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
    opacity: interpolate(y.value, [-BOUNCE, 0], [1, 0.45]),
  }));

  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

/** « Lueur réfléchit… » / « Lueur is thinking… » : trois points qui rebondissent avant le premier token. */
export function TypingIndicator() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const label = t.message.thinking(ASSISTANT_NAME);
  return (
    <Animated.View
      entering={FadeIn.duration(220)}
      exiting={FadeOut.duration(120)}
      style={styles.row}
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
    >
      <Avatar size={26} />
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (
          <Dot key={i} index={i} color={colors.accent} />
        ))}
      </View>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 20, paddingHorizontal: 2 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  label: { fontFamily: fonts.medium, fontSize: 14 },
});
