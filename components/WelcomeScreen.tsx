import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { ASSISTANT_NAME } from '@/lib/providers';
import { fonts, radius } from '@/lib/theme';

import { Avatar } from './Avatar';
import type { IconName } from './IconButton';
import { PressableScale } from './PressableScale';

/** Icônes des 4 suggestions, dans l'ordre de `t.welcome.suggestions`. */
const SUGGESTION_ICONS: IconName[] = ['bulb-outline', 'create-outline', 'code-slash-outline', 'compass-outline'];

function GlowingAvatar() {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);

  const glow = useAnimatedStyle(() => ({
    opacity: 0.18 + pulse.value * 0.22,
    transform: [{ scale: 1 + pulse.value * 0.18 }],
  }));

  return (
    <View style={styles.avatarWrap}>
      <Animated.View style={[styles.glow, { backgroundColor: colors.accent }, glow]} />
      <Avatar size={56} />
    </View>
  );
}

interface WelcomeScreenProps {
  onSelect: (prompt: string) => void;
  topInset: number;
  bottomInset: number;
}

/** Écran d'un nouveau chat : accueil + 4 suggestions qui apparaissent en cascade. */
export function WelcomeScreen({ onSelect, topInset, bottomInset }: WelcomeScreenProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: topInset + 24, paddingBottom: bottomInset + 24 }]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
    >
      <Animated.View entering={FadeIn.duration(400)} style={styles.hero}>
        <GlowingAvatar />
        <Text style={[styles.title, { color: colors.text }]}>{t.welcome.title(ASSISTANT_NAME)}</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t.welcome.subtitle}
        </Text>
      </Animated.View>

      <View style={styles.grid}>
        {t.welcome.suggestions.map((s, i) => (
          <Animated.View
            key={s.title}
            entering={FadeInDown.delay(180 + i * 90).springify().damping(16).stiffness(140)}
            style={styles.cell}
          >
            <PressableScale
              onPress={() => onSelect(s.prompt)}
              haptic="light"
              scaleTo={0.95}
              accessibilityRole="button"
              accessibilityLabel={`${s.title} ${s.subtitle}`}
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <View style={[styles.iconWrap, { backgroundColor: colors.surfaceElevated }]}>
                <Ionicons name={SUGGESTION_ICONS[i] ?? 'sparkles-outline'} size={18} color={colors.accent} />
              </View>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{s.title}</Text>
              <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]} numberOfLines={2}>
                {s.subtitle}
              </Text>
            </PressableScale>
          </Animated.View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18 },
  hero: { alignItems: 'center', marginBottom: 32 },
  avatarWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  glow: { position: 'absolute', width: 80, height: 80, borderRadius: 40 },
  title: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -0.4, textAlign: 'center' },
  subtitle: { fontFamily: fonts.regular, fontSize: 16, marginTop: 8, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cell: { width: '50%', padding: 6 },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    minHeight: 124,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 15, marginBottom: 3 },
  cardSubtitle: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
});
