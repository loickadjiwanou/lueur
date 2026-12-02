import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import { ASSISTANT_NAME } from '@/lib/providers';
import { fonts, radius } from '@/lib/theme';
import type { ChatMessage } from '@/lib/types';

import { Avatar } from './Avatar';
import { MarkdownView } from './MarkdownView';
import { PressableScale } from './PressableScale';

const enteringSpring = FadeInDown.springify().damping(18).stiffness(170).mass(0.9);

function useCopy(text: string) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const copy = async () => {
    await Clipboard.setStringAsync(text);
    haptics.success();
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  };
  return { copied, copy };
}

interface MessageBubbleProps {
  message: ChatMessage;
  /** Ce message est en cours de streaming. */
  streaming: boolean;
  /** Afficher le bouton « Régénérer » (dernière réponse, aucune génération en cours). */
  canRegenerate: boolean;
  onRegenerate: () => void;
  /** Animer l'apparition (désactivé pour les messages chargés depuis l'historique). */
  animateEntry: boolean;
}

export const MessageBubble = memo(function MessageBubble(props: MessageBubbleProps) {
  return props.message.role === 'user' ? <UserBubble {...props} /> : <AssistantMessage {...props} />;
});

function UserBubble({ message, animateEntry }: MessageBubbleProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { copied, copy } = useCopy(message.content);

  return (
    <Animated.View entering={animateEntry ? enteringSpring : undefined} style={styles.userRow}>
      <Pressable
        onLongPress={copy}
        delayLongPress={350}
        accessibilityHint={t.message.copyHint}
        style={styles.userPressable}
      >
        <LinearGradient
          colors={[colors.accent, '#E08A68']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.userBubble}
        >
          <Text style={[styles.userText, { color: colors.onAccent }]} selectable>
            {message.content}
          </Text>
        </LinearGradient>
      </Pressable>
      {copied ? (
        <Animated.Text
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(200)}
          style={[styles.copiedHint, { color: colors.textSecondary }]}
        >
          {t.common.copied}
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

function AssistantMessage({ message, streaming, canRegenerate, onRegenerate, animateEntry }: MessageBubbleProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { copied, copy } = useCopy(message.content);

  return (
    <Animated.View entering={animateEntry ? enteringSpring : undefined} style={styles.assistant}>
      <View style={styles.assistantHeader}>
        <Avatar size={24} />
        <Text style={[styles.assistantName, { color: colors.text }]}>{ASSISTANT_NAME}</Text>
      </View>
      <MarkdownView content={message.content} streaming={streaming} />
      {!streaming ? (
        <Animated.View entering={FadeIn.duration(250).delay(80)} style={styles.actions}>
          <ActionButton
            icon={copied ? 'checkmark' : 'copy-outline'}
            label={copied ? t.common.copied : t.common.copy}
            active={copied}
            onPress={copy}
          />
          {canRegenerate ? (
            <ActionButton icon="refresh" label={t.message.regenerate} onPress={onRegenerate} />
          ) : null}
          {message.status === 'stopped' ? (
            <Text style={[styles.stopped, { color: colors.textTertiary }]}>{t.message.interrupted}</Text>
          ) : null}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  active,
}: {
  icon: 'copy-outline' | 'checkmark' | 'refresh';
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  const { colors } = useTheme();
  const color = active ? colors.accent : colors.textSecondary;
  return (
    <PressableScale
      onPress={onPress}
      haptic={icon === 'refresh' ? 'light' : undefined}
      scaleTo={0.9}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.action, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Ionicons name={icon} size={14} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  userRow: { alignItems: 'flex-end', marginVertical: 10 },
  userPressable: { maxWidth: '84%' },
  userBubble: {
    borderRadius: radius.xl,
    borderBottomRightRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  userText: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  copiedHint: { fontFamily: fonts.medium, fontSize: 12, marginTop: 4, marginRight: 6 },
  assistant: { marginVertical: 10 },
  assistantHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  assistantName: { fontFamily: fonts.semibold, fontSize: 14 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionText: { fontFamily: fonts.medium, fontSize: 12.5 },
  stopped: { fontFamily: fonts.regular, fontSize: 12, marginLeft: 4 },
});
