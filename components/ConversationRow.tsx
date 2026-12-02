import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  FadeIn,
  FadeInLeft,
  FadeOutLeft,
  interpolate,
  LinearTransition,
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { formatTime } from '@/lib/dates';
import { haptics } from '@/lib/haptics';
import { fonts, radius } from '@/lib/theme';
import type { Conversation } from '@/lib/types';

const ACTION_WIDTH = 92;
/** Au-delà de cette distance, relâcher le doigt supprime directement (comme Mail). */
const FULL_SWIPE = 200;

interface DeleteActionProps {
  progress: SharedValue<number>;
  translation: SharedValue<number>;
  armed: SharedValue<boolean>;
  onDelete: () => void;
}

function DeleteAction({ progress, translation, armed, onDelete }: DeleteActionProps) {
  const { colors } = useTheme();
  const { t } = useI18n();

  useAnimatedReaction(
    () => translation.value < -FULL_SWIPE,
    (isArmed, previous) => {
      if (isArmed === previous) return;
      armed.value = isArmed;
      if (isArmed) runOnJS(haptics.medium)();
    },
  );

  const style = useAnimatedStyle(() => ({
    width: Math.max(ACTION_WIDTH, -translation.value),
    opacity: interpolate(progress.value, [0, 0.4, 1], [0, 0.8, 1]),
  }));
  const content = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.6, 1], 'clamp') }],
  }));

  return (
    <Animated.View style={[styles.actionWrap, style]}>
      <Pressable
        onPress={onDelete}
        style={[styles.action, { backgroundColor: colors.danger }]}
        accessibilityRole="button"
        accessibilityLabel={t.conversation.deleteA11y}
      >
        <Animated.View style={[styles.actionContent, content]}>
          <Ionicons name="trash-outline" size={19} color="#fff" />
          <Text style={styles.actionText}>{t.conversation.delete}</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

interface ConversationRowProps {
  conversation: Conversation;
  active: boolean;
  /** Rang d'apparition (cascade). */
  index: number;
  onSelect: (id: string) => void;
  onRename: (conversation: Conversation) => void;
  onDelete: (id: string) => void;
}

export const ConversationRow = memo(function ConversationRow({
  conversation,
  active,
  index,
  onSelect,
  onRename,
  onDelete,
}: ConversationRowProps) {
  const { colors } = useTheme();
  const { t, locale } = useI18n();
  const swipeRef = useRef<SwipeableMethods>(null);
  const armed = useSharedValue(false);

  const remove = () => {
    haptics.warning();
    onDelete(conversation.id);
  };

  return (
    <Animated.View
      entering={FadeInLeft.delay(Math.min(index, 12) * 35)
        .springify()
        .damping(18)
        .stiffness(160)}
      exiting={FadeOutLeft.duration(200)}
      layout={LinearTransition.springify().damping(20).stiffness(180)}
    >
      <ReanimatedSwipeable
        ref={swipeRef}
        friction={1.4}
        rightThreshold={ACTION_WIDTH / 2}
        overshootRight
        renderRightActions={(progress, translation) => (
          <DeleteAction progress={progress} translation={translation} armed={armed} onDelete={remove} />
        )}
        onSwipeableOpen={() => {
          if (armed.value) remove();
        }}
        containerStyle={styles.swipeContainer}
      >
        <Pressable
          onPress={() => onSelect(conversation.id)}
          onLongPress={() => {
            haptics.medium();
            swipeRef.current?.close();
            onRename(conversation);
          }}
          delayLongPress={380}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          accessibilityHint={t.conversation.rowHint}
          style={({ pressed }) => [
            styles.row,
            { backgroundColor: active ? colors.surfaceElevated : colors.backdrop },
            pressed && !active && { backgroundColor: colors.surface },
          ]}
        >
          {active ? <View style={[styles.activeBar, { backgroundColor: colors.accent }]} /> : null}
          <Animated.Text
            key={conversation.title}
            entering={FadeIn.duration(300)}
            numberOfLines={1}
            style={[styles.title, { color: active ? colors.text : colors.textSecondary }, active && styles.titleActive]}
          >
            {conversation.title}
          </Animated.Text>
          <Text style={[styles.time, { color: colors.textTertiary }]}>{formatTime(conversation.updatedAt, locale)}</Text>
        </Pressable>
      </ReanimatedSwipeable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  swipeContainer: { borderRadius: radius.md, marginVertical: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: radius.md,
  },
  activeBar: { position: 'absolute', left: 4, top: 13, bottom: 13, width: 3, borderRadius: 2 },
  title: { flex: 1, fontFamily: fonts.regular, fontSize: 15 },
  titleActive: { fontFamily: fonts.medium },
  time: { fontFamily: fonts.regular, fontSize: 12 },
  actionWrap: { paddingLeft: 8 },
  action: { flex: 1, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  actionContent: { alignItems: 'center', gap: 2 },
  actionText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 11 },
});
