import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
} from '@expo-google-fonts/jetbrains-mono';
import { useFonts } from 'expo-font';
import * as NavigationBar from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { setStatusBarStyle, StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConversationsProvider } from '@/hooks/useConversations';
import { SettingsProvider, useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <SettingsProvider>
          <AppShell fontsReady={fontsLoaded || fontError != null} />
        </SettingsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Contenu de l'app, rendu une fois les polices et les réglages (thème, langue) chargés. */
function AppShell({ fontsReady }: { fontsReady: boolean }) {
  const theme = useTheme();
  const { loaded: settingsLoaded, themePreference } = useSettings();
  const ready = fontsReady && settingsLoaded;

  // Applique aussi le thème choisi aux éléments natifs (clavier, alertes, feuilles iOS).
  useEffect(() => {
    Appearance.setColorScheme(themePreference === 'system' ? 'auto' : themePreference);
  }, [themePreference]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.colors.backdrop).catch(() => {});
  }, [theme.colors.backdrop]);

  // Le thème peut changer app ouverte (réglages ou appareil). Sur Android, le
  // système réapplique ses propres couleurs de barres juste après le
  // changement : on réimpose donc explicitement le style des icônes.
  useEffect(() => {
    const content = theme.dark ? 'light' : 'dark';
    const apply = () => {
      setStatusBarStyle(content, true);
      if (Platform.OS === 'android') NavigationBar.setStyle(content);
    };
    apply();
    const timer = setTimeout(apply, 300);
    return () => clearTimeout(timer);
  }, [theme.dark]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.backdrop }]}>
      <ConversationsProvider>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors.backdrop },
          }}
        >
          <Stack.Screen name="(main)" />
          {/* Réglages : modal au-dessus du chat (et hors du drawer, donc sans conflit de geste). */}
          <Stack.Screen
            name="settings"
            options={{
              presentation: 'modal',
              animation: Platform.OS === 'android' ? 'slide_from_bottom' : 'default',
              contentStyle: { backgroundColor: theme.colors.background },
            }}
          />
        </Stack>
      </ConversationsProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
