import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { fonts, radius } from '@/lib/theme';

import { PressableScale } from './PressableScale';

interface ErrorCardProps {
  message: string;
  onRetry: () => void;
}

/** Erreur réseau ou API, avec bouton « Réessayer ». */
export function ErrorCard({ message, onRetry }: ErrorCardProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOut.duration(150)}
      style={[styles.card, { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}
      accessibilityRole="alert"
    >
      <View style={styles.row}>
        <Ionicons name="alert-circle" size={20} color={colors.danger} />
        <View style={styles.texts}>
          <Text style={[styles.title, { color: colors.text }]}>{t.message.errorTitle}</Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
        </View>
      </View>
      <PressableScale
        onPress={onRetry}
        haptic="light"
        accessibilityRole="button"
        accessibilityLabel={t.common.retry}
        style={[styles.retry, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <Ionicons name="refresh" size={15} color={colors.text} />
        <Text style={[styles.retryText, { color: colors.text }]}>{t.common.retry}</Text>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
    marginVertical: 10,
  },
  row: { flexDirection: 'row', gap: 10 },
  texts: { flex: 1, gap: 3 },
  title: { fontFamily: fonts.semibold, fontSize: 15 },
  message: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  retry: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    marginLeft: 30,
  },
  retryText: { fontFamily: fonts.semibold, fontSize: 14 },
});
