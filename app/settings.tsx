import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/IconButton';
import { PressableScale } from '@/components/PressableScale';
import { ProviderCard, type ProviderState } from '@/components/ProviderCard';
import { SegmentedControl, type SegmentOption } from '@/components/SegmentedControl';
import { useI18n } from '@/hooks/useI18n';
import { useSettings, type ThemePreference } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { LOCALE_NAMES, type LanguagePreference } from '@/lib/i18n';
import { getProvider, PROVIDERS } from '@/lib/providers';
import { fonts, radius } from '@/lib/theme';

/** Réglages : IA (parmi celles dont la clé API est configurée), thème et langue. */
export default function SettingsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const {
    themePreference,
    setThemePreference,
    languagePreference,
    setLanguagePreference,
    provider,
    preferredProvider,
    availability,
    availabilityStatus,
    availabilityError,
    isAvailable,
    setProvider,
    refreshAvailability,
  } = useSettings();

  // Revérifie à l'ouverture : une clé a pu être ajoutée depuis le démarrage.
  useEffect(() => {
    refreshAvailability();
  }, [refreshAvailability]);

  const stateOf = (id: (typeof PROVIDERS)[number]['id']): ProviderState => {
    if (isAvailable(id)) return 'available';
    if (availability) return 'missing';
    return availabilityStatus === 'loading' ? 'checking' : 'unknown';
  };

  const noneConfigured = availability !== null && PROVIDERS.every((p) => !availability[p.id]);
  const fellBack = availability !== null && !noneConfigured && preferredProvider !== provider;
  const themeOptions: SegmentOption<ThemePreference>[] = [
    { value: 'system', label: t.settings.theme.system, icon: 'phone-portrait-outline' },
    { value: 'light', label: t.settings.theme.light, icon: 'sunny-outline' },
    { value: 'dark', label: t.settings.theme.dark, icon: 'moon-outline' },
  ];
  // Les langues sont toujours nommées dans leur propre langue.
  const languageOptions: SegmentOption<LanguagePreference>[] = [
    { value: 'system', label: t.settings.systemLanguage },
    { value: 'fr', label: LOCALE_NAMES.fr },
    { value: 'en', label: LOCALE_NAMES.en },
  ];

  // iOS présente le modal en « feuille » déjà sous la barre d'état.
  const topPadding = Platform.OS === 'ios' ? 14 : insets.top + 10;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {Platform.OS === 'ios' ? <View style={[styles.grabber, { backgroundColor: colors.textTertiary }]} /> : null}

      <View style={[styles.header, { paddingTop: topPadding }]}>
        <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
          {t.settings.title}
        </Text>
        <IconButton
          icon="close"
          size={20}
          onPress={() => router.back()}
          accessibilityLabel={t.settings.close}
          style={{ backgroundColor: colors.surface }}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.section, { color: colors.textTertiary }]}>{t.settings.assistantSection}</Text>
        <Text style={[styles.caption, { color: colors.textSecondary }]}>{t.settings.assistantCaption}</Text>

        {availabilityStatus === 'error' ? (
          <Animated.View
            entering={FadeInDown.duration(250)}
            exiting={FadeOut.duration(150)}
            style={[styles.banner, { backgroundColor: colors.dangerSoft }]}
          >
            <Ionicons name="cloud-offline-outline" size={18} color={colors.danger} />
            <View style={styles.bannerTexts}>
              <Text style={[styles.bannerTitle, { color: colors.text }]}>{t.settings.checkFailed}</Text>
              <Text style={[styles.bannerText, { color: colors.textSecondary }]}>{availabilityError}</Text>
            </View>
            <PressableScale
              onPress={refreshAvailability}
              haptic="light"
              accessibilityRole="button"
              accessibilityLabel={t.settings.retryCheck}
              style={[styles.retry, { borderColor: colors.border, backgroundColor: colors.surface }]}
            >
              <Text style={[styles.retryText, { color: colors.text }]}>{t.common.retry}</Text>
            </PressableScale>
          </Animated.View>
        ) : null}

        <View style={styles.cards} accessibilityRole="radiogroup">
          {PROVIDERS.map((p, i) => (
            <ProviderCard
              key={p.id}
              provider={p}
              index={i}
              state={stateOf(p.id)}
              selected={p.id === provider && stateOf(p.id) !== 'missing'}
              onSelect={() => setProvider(p.id)}
            />
          ))}
        </View>

        {noneConfigured ? (
          <Animated.Text entering={FadeIn.duration(250)} style={[styles.note, { color: colors.danger }]}>
            {t.settings.noneAvailable}
          </Animated.Text>
        ) : null}
        {fellBack ? (
          <Animated.Text entering={FadeIn.duration(250)} style={[styles.note, { color: colors.textSecondary }]}>
            {t.settings.fellBack(getProvider(preferredProvider).name, getProvider(provider).name)}
          </Animated.Text>
        ) : null}

        <Text style={[styles.section, styles.sectionSpaced, { color: colors.textTertiary }]}>
          {t.settings.appearanceSection}
        </Text>
        <SegmentedControl
          options={themeOptions}
          value={themePreference}
          onChange={setThemePreference}
          accessibilityLabel={t.settings.appearanceSection}
        />

        <Text style={[styles.section, styles.sectionSpaced, { color: colors.textTertiary }]}>
          {t.settings.languageSection}
        </Text>
        <SegmentedControl
          options={languageOptions}
          value={languagePreference}
          onChange={setLanguagePreference}
          accessibilityLabel={t.settings.languageSection}
        />

        <Text style={[styles.version, { color: colors.textTertiary }]}>
          Lueur {Constants.expoConfig?.version ?? ''}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: 3, marginTop: 6, opacity: 0.5 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 6,
  },
  title: { fontFamily: fonts.bold, fontSize: 28, letterSpacing: -0.5 },
  content: { paddingHorizontal: 18, paddingTop: 12 },
  section: {
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 6,
    marginLeft: 4,
  },
  sectionSpaced: { marginTop: 28, marginBottom: 10 },
  caption: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, marginBottom: 16, marginLeft: 4 },
  cards: { gap: 10 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    marginBottom: 14,
  },
  bannerTexts: { flex: 1, gap: 2 },
  bannerTitle: { fontFamily: fonts.semibold, fontSize: 14 },
  bannerText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  retry: {
    paddingHorizontal: 12,
    height: 32,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
  },
  retryText: { fontFamily: fonts.semibold, fontSize: 13 },
  note: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, marginTop: 12, marginHorizontal: 4 },
  version: { fontFamily: fonts.regular, fontSize: 12, textAlign: 'center', marginTop: 28 },
});
