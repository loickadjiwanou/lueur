import { BlurView } from 'expo-blur';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import type { ModelId } from '@/lib/models';

import { IconButton } from './IconButton';
import { ModelPickerTrigger } from './ModelPicker';

export const HEADER_CONTENT_HEIGHT = 56;

interface ChatHeaderProps {
  model: ModelId;
  pickerOpen: boolean;
  onMenu: () => void;
  onTogglePicker: () => void;
  onNewChat: () => void;
  newChatDisabled: boolean;
}

/** En-tête flottant en verre dépoli : menu, sélecteur de modèle, nouveau chat. */
export function ChatHeader({
  model,
  pickerOpen,
  onMenu,
  onTogglePicker,
  onNewChat,
  newChatDisabled,
}: ChatHeaderProps) {
  const theme = useTheme();
  const { colors } = theme;
  const { t } = useI18n();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.wrapper, { paddingTop: insets.top }]}>
      <BlurView
        intensity={theme.dark ? 45 : 65}
        tint={theme.dark ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: Platform.OS === 'android' ? colors.glass : `${colors.background}B3` },
        ]}
      />
      <View style={styles.bar}>
        <IconButton icon="menu" onPress={onMenu} accessibilityLabel={t.header.openHistory} />
        <ModelPickerTrigger model={model} open={pickerOpen} onPress={onTogglePicker} />
        <IconButton
          icon="create-outline"
          onPress={onNewChat}
          disabled={newChatDisabled}
          accessibilityLabel={t.header.newChat}
        />
      </View>
      <View style={[styles.hairline, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, overflow: 'hidden' },
  bar: {
    height: HEADER_CONTENT_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  hairline: { height: StyleSheet.hairlineWidth },
});
