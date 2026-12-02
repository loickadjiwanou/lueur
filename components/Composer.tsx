import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { ASSISTANT_NAME } from '@/lib/providers';
import { fonts, radius, springs } from '@/lib/theme';

import { PressableScale } from './PressableScale';

const LINE_HEIGHT = 22;
const MAX_LINES = 6;
const INPUT_PADDING_V = 10;

interface SendButtonProps {
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}

/** Bouton d'envoi qui se transforme en « Stop » pendant la génération. */
function SendButton({ busy, disabled, onPress }: SendButtonProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const mode = useSharedValue(busy ? 1 : 0);
  const enabled = useSharedValue(disabled ? 0 : 1);

  useEffect(() => {
    mode.value = withSpring(busy ? 1 : 0, springs.snappy);
  }, [busy, mode]);
  useEffect(() => {
    enabled.value = withSpring(disabled ? 0 : 1, springs.snappy);
  }, [disabled, enabled]);

  const sendIcon = useAnimatedStyle(() => ({
    opacity: 1 - mode.value,
    transform: [
      { scale: interpolate(mode.value, [0, 1], [1, 0.3]) },
      { rotate: `${interpolate(mode.value, [0, 1], [0, -90])}deg` },
    ],
  }));
  const stopIcon = useAnimatedStyle(() => ({
    opacity: mode.value,
    transform: [{ scale: interpolate(mode.value, [0, 1], [0.3, 1]) }],
  }));
  const gradient = useAnimatedStyle(() => ({ opacity: Math.max(enabled.value, mode.value) }));

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="light"
      scaleTo={0.84}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={busy ? t.composer.stop : t.composer.send}
      style={[styles.send, { backgroundColor: colors.surfaceElevated }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, gradient]}>
        <LinearGradient
          colors={[colors.accent, colors.accentEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View style={[styles.icon, sendIcon]}>
        <Ionicons name="arrow-up" size={20} color={disabled ? colors.textTertiary : colors.onAccent} />
      </Animated.View>
      <Animated.View style={[styles.icon, stopIcon]}>
        <View style={[styles.stopSquare, { backgroundColor: colors.onAccent }]} />
      </Animated.View>
    </PressableScale>
  );
}

interface ComposerProps {
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
  /** Hauteur du clavier (UI thread) : le composer la suit à 60 fps. */
  keyboardHeight: SharedValue<number>;
  onHeightChange?: (height: number) => void;
  /** Élément flottant au-dessus du composer (bouton « ↓ »). */
  accessory?: ReactNode;
}

/** Zone de saisie flottante en verre dépoli, qui grandit jusqu'à 6 lignes. */
export function Composer({ busy, onSend, onStop, keyboardHeight, onHeightChange, accessory }: ComposerProps) {
  const theme = useTheme();
  const { colors } = theme;
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const bottomPadding = Math.max(insets.bottom, 12);

  const container = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(0, keyboardHeight.value - bottomPadding + 10) }],
  }));

  const canSend = text.trim().length > 0;

  const submit = () => {
    if (busy) {
      onStop();
      return;
    }
    if (!canSend) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <Animated.View
      style={[styles.wrapper, { paddingBottom: bottomPadding }, container]}
      onLayout={(e) => onHeightChange?.(e.nativeEvent.layout.height)}
      pointerEvents="box-none"
    >
      <View style={styles.accessory} pointerEvents="box-none">
        {accessory}
      </View>
      <View style={[styles.shadow, { shadowColor: colors.shadow }]}>
        <BlurView
          intensity={theme.dark ? 50 : 70}
          tint={theme.dark ? 'dark' : 'light'}
          style={[styles.glass, { borderColor: colors.border }]}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: Platform.OS === 'android' ? colors.glass : `${colors.surface}99` },
            ]}
          />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t.composer.placeholder(ASSISTANT_NAME)}
            placeholderTextColor={colors.textTertiary}
            multiline
            style={[styles.input, { color: colors.text }]}
            selectionColor={colors.accent}
            cursorColor={colors.accent}
            textAlignVertical="center"
            accessibilityLabel={t.composer.input}
            submitBehavior="newline"
          />
          <View style={styles.sendWrap}>
            <SendButton busy={busy} disabled={!busy && !canSend} onPress={submit} />
          </View>
        </BlurView>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 8 },
  accessory: { position: 'absolute', left: 0, right: 0, top: -48, alignItems: 'center' },
  shadow: {
    borderRadius: 26,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
  glass: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: LINE_HEIGHT,
    minHeight: LINE_HEIGHT + INPUT_PADDING_V * 2,
    maxHeight: LINE_HEIGHT * MAX_LINES + INPUT_PADDING_V * 2,
    paddingTop: INPUT_PADDING_V,
    paddingBottom: INPUT_PADDING_V,
    paddingRight: 8,
  },
  sendWrap: { paddingBottom: 3 },
  send: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  stopSquare: { width: 12, height: 12, borderRadius: 3 },
});
