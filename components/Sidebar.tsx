import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  ZoomIn,
  ZoomOut,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useConversations } from '@/hooks/useConversations';
import { useSettings } from '@/hooks/useSettings';
import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { groupConversations } from '@/lib/dates';
import { getProvider } from '@/lib/providers';
import { fonts, radius } from '@/lib/theme';
import type { Conversation } from '@/lib/types';

import { useDrawer } from './AppDrawer';
import { Avatar } from './Avatar';
import { ConversationRow } from './ConversationRow';
import { PressableScale } from './PressableScale';
import { RenameModal } from './RenameModal';

/** Historique des conversations, révélé par le drawer. */
export function Sidebar() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { close, openCount } = useDrawer();
  const {
    conversations,
    loaded,
    query,
    setQuery,
    activeId,
    openConversation,
    renameConversation,
    deleteConversation,
  } = useConversations();
  const { provider } = useSettings();
  const activeProvider = getProvider(provider);
  const [renaming, setRenaming] = useState<Conversation | null>(null);

  const groups = useMemo(
    () => groupConversations(conversations, t.sidebar.groups),
    [conversations, t.sidebar.groups],
  );

  const select = useCallback(
    (id: string) => {
      openConversation(id);
      close();
    },
    [close, openConversation],
  );

  const newChat = useCallback(() => {
    openConversation(null);
    close();
  }, [close, openConversation]);

  const openSettings = useCallback(() => {
    close();
    router.push('/settings');
  }, [close]);

  const remove = useCallback((id: string) => void deleteConversation(id), [deleteConversation]);
  const rename = useCallback((id: string, title: string) => void renameConversation(id, title), [renameConversation]);

  let rank = 0;

  return (
    <View style={[styles.container, { paddingTop: insets.top + 10 }]}>
      <View style={styles.brand}>
        <Avatar size={30} />
        <Text style={[styles.brandText, { color: colors.text }]}>Lueur</Text>
      </View>

      <PressableScale
        onPress={newChat}
        haptic="medium"
        scaleTo={0.97}
        accessibilityRole="button"
        accessibilityLabel={t.sidebar.newChat}
        style={styles.newChatShadow}
      >
        <LinearGradient
          colors={[colors.accent, colors.accentEnd]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.newChat}
        >
          <Ionicons name="add" size={20} color={colors.onAccent} />
          <Text style={[styles.newChatText, { color: colors.onAccent }]}>{t.sidebar.newChat}</Text>
        </LinearGradient>
      </PressableScale>

      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search" size={16} color={colors.textTertiary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t.sidebar.search}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          returnKeyType="search"
          autoCorrect={false}
          style={[styles.searchInput, { color: colors.text }]}
          accessibilityLabel={t.sidebar.searchA11y}
        />
        {query.length > 0 ? (
          <Animated.View entering={ZoomIn.duration(150)} exiting={ZoomOut.duration(120)}>
            <PressableScale onPress={() => setQuery('')} hitSlop={10} accessibilityLabel={t.sidebar.clearSearch}>
              <Ionicons name="close-circle" size={17} color={colors.textTertiary} />
            </PressableScale>
          </Animated.View>
        ) : null}
      </View>

      {/* `key` : la liste est remontée à chaque ouverture pour rejouer la cascade. */}
      <Animated.ScrollView
        key={openCount}
        style={styles.list}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {groups.map((group) => (
          <Animated.View key={group.key} layout={LinearTransition.springify().damping(20)}>
            <Animated.Text
              entering={FadeIn.delay(Math.min(rank, 12) * 35).duration(250)}
              style={[styles.section, { color: colors.textTertiary }]}
            >
              {group.title}
            </Animated.Text>
            {group.data.map((conversation) => (
              <ConversationRow
                key={conversation.id}
                conversation={conversation}
                active={conversation.id === activeId}
                index={rank++}
                onSelect={select}
                onRename={setRenaming}
                onDelete={remove}
              />
            ))}
          </Animated.View>
        ))}

        {loaded && groups.length === 0 ? (
          <Animated.View entering={FadeInDown.duration(300)} exiting={FadeOut} style={styles.empty}>
            <Ionicons
              name={query ? 'search-outline' : 'chatbubbles-outline'}
              size={28}
              color={colors.textTertiary}
            />
            <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>
              {query ? t.sidebar.noResults : t.sidebar.noConversations}
            </Text>
            <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
              {query ? t.sidebar.tryOtherWords : t.sidebar.emptyHint}
            </Text>
          </Animated.View>
        ) : null}
      </Animated.ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 10, borderColor: colors.border }]}>
        <PressableScale
          onPress={openSettings}
          haptic="light"
          scaleTo={0.97}
          accessibilityRole="button"
          accessibilityLabel={t.sidebar.settingsA11y(activeProvider.name)}
          style={[styles.settings, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <Ionicons name="settings-outline" size={18} color={colors.text} />
          <Text style={[styles.settingsText, { color: colors.text }]}>{t.sidebar.settings}</Text>
          <Animated.View
            key={provider}
            entering={FadeIn.duration(200)}
            style={[styles.providerChip, { backgroundColor: colors.surfaceElevated }]}
          >
            <View style={[styles.providerDot, { backgroundColor: activeProvider.color }]} />
            <Text style={[styles.providerChipText, { color: colors.textSecondary }]}>{activeProvider.name}</Text>
          </Animated.View>
          <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
        </PressableScale>
        <View style={styles.privacy}>
          <Ionicons name="lock-closed-outline" size={12} color={colors.textTertiary} />
          <Text style={[styles.footerText, { color: colors.textTertiary }]}>
            {t.sidebar.privacy}
          </Text>
        </View>
      </View>

      <RenameModal conversation={renaming} onClose={() => setRenaming(null)} onSubmit={rename} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 14 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, marginBottom: 18 },
  brandText: { fontFamily: fonts.bold, fontSize: 20, letterSpacing: -0.3 },
  newChatShadow: {
    borderRadius: radius.md,
    shadowColor: '#D97757',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  newChat: {
    height: 48,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  newChatText: { fontFamily: fonts.semibold, fontSize: 16 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    marginTop: 14,
    marginBottom: 6,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 15, paddingVertical: 0 },
  list: { flex: 1 },
  section: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginTop: 18,
    marginBottom: 6,
    marginLeft: 14,
  },
  empty: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  emptyText: { fontFamily: fonts.regular, fontSize: 13.5, textAlign: 'center' },
  footer: {
    gap: 10,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  settings: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  settingsText: { flex: 1, fontFamily: fonts.semibold, fontSize: 15 },
  providerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  providerDot: { width: 7, height: 7, borderRadius: 3.5 },
  providerChipText: { fontFamily: fonts.medium, fontSize: 12.5 },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  footerText: { fontFamily: fonts.regular, fontSize: 12 },
});
