import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
  ZoomOut,
} from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import { modelsFor } from '@/lib/models';
import type { ProviderInfo } from '@/lib/providers';
import { fonts, radius } from '@/lib/theme';

import { PressableScale } from './PressableScale';

/**
 * - `available` : clé présente côté serveur, sélectionnable ;
 * - `missing` : clé absente côté serveur, non sélectionnable ;
 * - `checking` : première vérification en cours ;
 * - `unknown` : serveur injoignable, disponibilité inconnue.
 */
export type ProviderState = 'available' | 'missing' | 'checking' | 'unknown';

interface ProviderCardProps {
  provider: ProviderInfo;
  state: ProviderState;
  selected: boolean;
  index: number;
  onSelect: () => void;
}

/** Carte d'une IA dans les réglages : sélection radio, ou raison de l'indisponibilité. */
export function ProviderCard({ provider, state, selected, index, onSelect }: ProviderCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const available = state === 'available';
  const selection = useSharedValue(selected ? 1 : 0);
  const shake = useSharedValue(0);

  useEffect(() => {
    selection.value = withTiming(selected ? 1 : 0, { duration: 220 });
  }, [selected, selection]);

  const cardStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(selection.value, [0, 1], [colors.border, colors.accent]),
    transform: [{ translateX: shake.value }],
  }));

  const handlePress = () => {
    if (available) {
      if (!selected) haptics.selection();
      onSelect();
      return;
    }
    // IA indisponible : petit « non » de la tête, la raison est affichée sur la carte.
    haptics.warning();
    shake.value = withSequence(
      withTiming(-6, { duration: 50 }),
      withTiming(6, { duration: 70 }),
      withTiming(-3, { duration: 60 }),
      withTiming(0, { duration: 50 }),
    );
  };

  const models = modelsFor(provider.id)
    .map((m) => m.label)
    .join(' · ');

  return (
    <Animated.View entering={FadeInDown.delay(80 + index * 70).springify().damping(18).stiffness(160)}>
      <PressableScale
        onPress={handlePress}
        scaleTo={available ? 0.97 : 1}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled: !available }}
        accessibilityLabel={`${provider.name}, ${provider.company}`}
        accessibilityHint={available ? undefined : t.settings.unavailable}
      >
        <Animated.View style={[styles.card, { backgroundColor: colors.surface }, cardStyle]}>
          <View style={[styles.content, !available && state !== 'checking' && styles.dimmed]}>
            <View style={[styles.badge, { backgroundColor: provider.color }]}>
              <Text style={styles.badgeText}>{provider.name.charAt(0)}</Text>
            </View>
            <View style={styles.texts}>
              <View style={styles.titleRow}>
                <Text style={[styles.name, { color: colors.text }]}>{provider.name}</Text>
                <Text style={[styles.company, { color: colors.textTertiary }]}>{provider.company}</Text>
              </View>
              <Text style={[styles.description, { color: colors.textSecondary }]}>{t.providers[provider.id]}</Text>
              <Text
                style={[styles.meta, { color: state === 'missing' ? colors.danger : colors.textTertiary }]}
                numberOfLines={1}
              >
                {state === 'missing'
                  ? t.settings.unavailable
                  : state === 'unknown'
                    ? t.settings.unknown
                    : models}
              </Text>
            </View>
          </View>

          <View style={styles.trailing}>
            {state === 'checking' ? (
              <ActivityIndicator size="small" color={colors.textTertiary} />
            ) : state === 'missing' ? (
              <Ionicons name="lock-closed" size={18} color={colors.textTertiary} />
            ) : (
              <View style={[styles.radio, { borderColor: selected ? colors.accent : colors.textTertiary }]}>
                {selected ? (
                  <Animated.View
                    entering={ZoomIn.springify().damping(14)}
                    exiting={ZoomOut.duration(120)}
                    style={[styles.radioDot, { backgroundColor: colors.accent }]}
                  >
                    <Ionicons name="checkmark" size={13} color={colors.onAccent} />
                  </Animated.View>
                ) : null}
              </View>
            )}
          </View>
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1.5,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 16,
  },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  dimmed: { opacity: 0.55 },
  badge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bold, fontSize: 20, color: '#FFFFFF' },
  texts: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  name: { fontFamily: fonts.semibold, fontSize: 16.5 },
  company: { fontFamily: fonts.medium, fontSize: 12.5 },
  description: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 18 },
  meta: { fontFamily: fonts.medium, fontSize: 12, marginTop: 3 },
  trailing: { width: 26, alignItems: 'flex-end', marginLeft: 10 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
