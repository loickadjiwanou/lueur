import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';

import { PressableScale } from './PressableScale';

/** Bouton « ↓ » qui apparaît quand l'utilisateur est remonté dans la conversation. */
export function ScrollToBottomButton({ visible, onPress }: { visible: boolean; onPress: () => void }) {
  const theme = useTheme();
  const { colors } = theme;
  const { t } = useI18n();
  if (!visible) return null;
  return (
    <Animated.View entering={ZoomIn.springify().damping(15)} exiting={ZoomOut.duration(160)}>
      <PressableScale
        onPress={onPress}
        haptic="selection"
        scaleTo={0.88}
        accessibilityRole="button"
        accessibilityLabel={t.composer.scrollToBottom}
        style={[styles.button, { borderColor: colors.border, shadowColor: colors.shadow }]}
      >
        <BlurView intensity={60} tint={theme.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.surfaceElevated}CC` }]} />
        <Ionicons name="arrow-down" size={18} color={colors.text} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 38,
    height: 38,
    borderRadius: 19,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
});
