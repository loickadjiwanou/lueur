import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { fonts, radius } from '@/lib/theme';
import type { Conversation } from '@/lib/types';

import { PressableScale } from './PressableScale';

interface RenameModalProps {
  conversation: Conversation | null;
  onClose: () => void;
  onSubmit: (id: string, title: string) => void;
}

/** Fenêtre de renommage d'une conversation (appui long dans la sidebar). */
export function RenameModal({ conversation, onClose, onSubmit }: RenameModalProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [value, setValue] = useState('');

  // Réinitialise le champ sur le titre courant à chaque ouverture (y compris une
  // réouverture de la même conversation), en ajustant l'état pendant le rendu
  // plutôt que dans un effet. https://react.dev/learn/you-might-not-need-an-effect
  const [lastId, setLastId] = useState<string | null>(null);
  const currentId = conversation?.id ?? null;
  if (currentId !== lastId) {
    setLastId(currentId);
    if (conversation) setValue(conversation.title);
  }

  const canSave = value.trim().length > 0;
  const save = () => {
    if (!conversation || !canSave) return;
    onSubmit(conversation.id, value.trim());
    onClose();
  };

  return (
    <Modal
      visible={conversation !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.center}
      >
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={onClose}
          accessibilityLabel={t.common.cancel}
        />
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{t.conversation.renameTitle}</Text>
          <TextInput
            value={value}
            onChangeText={setValue}
            autoFocus
            selectTextOnFocus
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={save}
            placeholder={t.conversation.renamePlaceholder}
            placeholderTextColor={colors.textTertiary}
            selectionColor={colors.accent}
            style={[
              styles.input,
              { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
            ]}
          />
          <View style={styles.buttons}>
            <PressableScale
              onPress={onClose}
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.surfaceElevated }]}
            >
              <Text style={[styles.buttonText, { color: colors.text }]}>{t.common.cancel}</Text>
            </PressableScale>
            <PressableScale
              onPress={save}
              disabled={!canSave}
              haptic="success"
              accessibilityRole="button"
              style={[styles.button, { backgroundColor: colors.accent, opacity: canSave ? 1 : 0.5 }]}
            >
              <Text style={[styles.buttonText, { color: colors.onAccent }]}>{t.common.save}</Text>
            </PressableScale>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    gap: 16,
  },
  title: { fontFamily: fonts.semibold, fontSize: 17 },
  input: {
    fontFamily: fonts.regular,
    fontSize: 16,
    height: 48,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
  },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: fonts.semibold, fontSize: 15 },
});
