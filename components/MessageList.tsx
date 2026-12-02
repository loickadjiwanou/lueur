import { useCallback, useImperativeHandle, useRef, type Ref } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  runOnJS,
  scrollTo,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import type { ChatStatus } from '@/hooks/useChat';
import type { ChatMessage } from '@/lib/types';

import { ErrorCard } from './ErrorCard';
import { MessageBubble } from './MessageBubble';
import { TypingIndicator } from './TypingIndicator';

/** Distance (px) en dessous de laquelle on considère être « en bas ». */
const BOTTOM_THRESHOLD = 80;

export interface MessageListHandle {
  scrollToEnd: (animated?: boolean) => void;
}

interface MessageListProps {
  ref?: Ref<MessageListHandle>;
  messages: ChatMessage[];
  streamingId: string | null;
  status: ChatStatus;
  error: string | null;
  onRetry: () => void;
  onRegenerate: () => void;
  /** Ids des messages chargés depuis l'historique (pas d'animation d'entrée). */
  initialIds: ReadonlySet<string>;
  topInset: number;
  bottomInset: number;
  keyboardHeight: SharedValue<number>;
  safeBottom: number;
  onAtBottomChange: (atBottom: boolean) => void;
}

export function MessageList({
  ref,
  messages,
  streamingId,
  status,
  error,
  onRetry,
  onRegenerate,
  initialIds,
  topInset,
  bottomInset,
  keyboardHeight,
  safeBottom,
  onAtBottomChange,
}: MessageListProps) {
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  /** L'utilisateur « colle » au bas de la liste : on suit le streaming. */
  const stick = useSharedValue(true);
  const userScrolling = useSharedValue(false);
  const stickRef = useRef(true);

  const setStickJS = useCallback(
    (value: boolean) => {
      stickRef.current = value;
      onAtBottomChange(value);
    },
    [onAtBottomChange],
  );

  const scrollToEnd = useCallback(
    (animated = true) => {
      stick.value = true;
      stickRef.current = true;
      onAtBottomChange(true);
      scrollRef.current?.scrollToEnd({ animated });
    },
    [onAtBottomChange, scrollRef, stick],
  );

  useImperativeHandle(ref, () => ({ scrollToEnd }), [scrollToEnd]);

  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: () => {
      userScrolling.value = true;
    },
    onEndDrag: (e) => {
      userScrolling.value = e.velocity != null && Math.abs(e.velocity.y) > 0.05;
    },
    onMomentumEnd: () => {
      userScrolling.value = false;
    },
    onScroll: (e) => {
      scrollY.value = e.contentOffset.y;
      // Seul un défilement manuel peut détacher la liste du bas : la croissance
      // du contenu pendant le streaming ne doit pas désactiver le suivi.
      if (!userScrolling.value) return;
      const distance = e.contentSize.height - e.layoutMeasurement.height - e.contentOffset.y;
      const atBottom = distance < BOTTOM_THRESHOLD;
      if (atBottom !== stick.value) {
        stick.value = atBottom;
        runOnJS(setStickJS)(atBottom);
      }
    },
  });

  // Quand le clavier s'ouvre, on décale le contenu d'autant (sur le thread UI).
  useAnimatedReaction(
    () => keyboardHeight.value,
    (height, previous) => {
      if (previous == null || !stick.value) return;
      const delta = height - previous;
      if (delta !== 0) scrollTo(scrollRef, 0, Math.max(0, scrollY.value + delta), false);
    },
  );

  const keyboardSpacer = useAnimatedStyle(() => ({
    height: Math.max(0, keyboardHeight.value - safeBottom),
  }));

  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id;
  const lastIsAssistant = messages.at(-1)?.role === 'assistant';

  return (
    <Animated.ScrollView
      ref={scrollRef}
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.content, { paddingTop: topInset + 8, paddingBottom: bottomInset + 20 }]}
      onContentSizeChange={() => {
        if (stickRef.current) scrollRef.current?.scrollToEnd({ animated: true });
      }}
    >
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          message={message}
          streaming={message.id === streamingId}
          canRegenerate={status === 'idle' && lastIsAssistant && message.id === lastAssistantId}
          onRegenerate={onRegenerate}
          animateEntry={!initialIds.has(message.id)}
        />
      ))}
      {status === 'waiting' ? <TypingIndicator /> : null}
      {error && status === 'idle' ? <ErrorCard message={error} onRetry={onRetry} /> : null}
      <Animated.View style={keyboardSpacer} />
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18 },
});
