import { useCallback, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedKeyboard } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDrawer } from '@/components/AppDrawer';
import { ChatHeader, HEADER_CONTENT_HEIGHT } from '@/components/ChatHeader';
import { Composer } from '@/components/Composer';
import { MessageList, type MessageListHandle } from '@/components/MessageList';
import { ModelPickerMenu } from '@/components/ModelPicker';
import { ScrollToBottomButton } from '@/components/ScrollToBottomButton';
import { WelcomeScreen } from '@/components/WelcomeScreen';
import { useChat } from '@/hooks/useChat';
import { useConversations } from '@/hooks/useConversations';
import { useTheme } from '@/hooks/useTheme';

const DEFAULT_COMPOSER_HEIGHT = 96;

export default function ChatScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Edge-to-edge est toujours actif sur Android (SDK 54) : hauteur du clavier réelle.
  const keyboard = useAnimatedKeyboard();
  const { openConversation } = useConversations();
  const drawer = useDrawer();
  const chat = useChat();
  const listRef = useRef<MessageListHandle>(null);

  const [composerHeight, setComposerHeight] = useState(DEFAULT_COMPOSER_HEIGHT);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [atBottom, setAtBottom] = useState(true);

  const headerHeight = insets.top + HEADER_CONTENT_HEIGHT;
  const busy = chat.status !== 'idle';
  const showWelcome = chat.conversationId === null && chat.messages.length === 0 && !busy;

  const handleSend = useCallback(
    (text: string) => {
      listRef.current?.scrollToEnd(true);
      void chat.send(text);
    },
    [chat],
  );

  const handleNewChat = useCallback(() => {
    Keyboard.dismiss();
    openConversation(null);
  }, [openConversation]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.body}>
        {/* Fondu enchaîné à chaque changement de conversation. */}
        <Animated.View
          key={`view-${chat.viewKey}-${showWelcome ? 'welcome' : 'chat'}`}
          entering={FadeIn.duration(260)}
          exiting={FadeOut.duration(180)}
          style={StyleSheet.absoluteFill}
        >
          {showWelcome ? (
            <WelcomeScreen onSelect={handleSend} topInset={headerHeight} bottomInset={composerHeight} />
          ) : (
            <MessageList
              ref={listRef}
              messages={chat.messages}
              streamingId={chat.streamingId}
              status={chat.status}
              error={chat.error}
              onRetry={chat.retry}
              onRegenerate={chat.regenerate}
              initialIds={chat.initialIds}
              topInset={headerHeight}
              bottomInset={composerHeight}
              keyboardHeight={keyboard.height}
              safeBottom={insets.bottom}
              onAtBottomChange={setAtBottom}
            />
          )}
        </Animated.View>
      </View>

      <ChatHeader
        model={chat.model}
        pickerOpen={pickerOpen}
        onMenu={() => {
          setPickerOpen(false);
          drawer.toggle();
        }}
        onTogglePicker={() => setPickerOpen((open) => !open)}
        onNewChat={handleNewChat}
        newChatDisabled={showWelcome}
      />

      <Composer
        busy={busy}
        onSend={handleSend}
        onStop={chat.stop}
        keyboardHeight={keyboard.height}
        onHeightChange={setComposerHeight}
        accessory={
          <ScrollToBottomButton
            visible={!showWelcome && !atBottom}
            onPress={() => listRef.current?.scrollToEnd(true)}
          />
        }
      />

      <ModelPickerMenu
        visible={pickerOpen}
        model={chat.model}
        top={headerHeight + 6}
        onSelect={chat.setModel}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
});
