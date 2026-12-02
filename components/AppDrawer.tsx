import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  clamp,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import { springs } from '@/lib/theme';

const MAIN_SCALE = 0.92;
const MAIN_RADIUS = 28;
const EDGE_WIDTH = 22;

interface DrawerContextValue {
  open: () => void;
  close: () => void;
  toggle: () => void;
  isOpen: boolean;
  /** Incrémenté à chaque ouverture : relance la cascade d'entrée de la sidebar. */
  openCount: number;
}

const DrawerContext = createContext<DrawerContextValue | null>(null);

export function useDrawer(): DrawerContextValue {
  const ctx = useContext(DrawerContext);
  if (!ctx) throw new Error('useDrawer doit être utilisé dans <AppDrawer>.');
  return ctx;
}

interface AppDrawerProps {
  sidebar: ReactNode;
  children: ReactNode;
}

/**
 * Drawer « à la iOS » : la sidebar est révélée sous l'écran principal, qui
 * recule (scale, coins arrondis, ombre). Le geste suit le doigt et se termine
 * par un ressort qui conserve la vélocité du lâcher.
 */
export function AppDrawer({ sidebar, children }: AppDrawerProps) {
  const { colors, dark } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const drawerWidth = Math.min(width * 0.8, 340);
  // Avec le scale, le bord gauche de l'écran principal se décale de width*(1-scale)/2.
  const mainShift = drawerWidth - (width * (1 - MAIN_SCALE)) / 2;

  const progress = useSharedValue(0);
  const [isOpen, setIsOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  const onOpening = useCallback(() => {
    Keyboard.dismiss();
    setOpenCount((c) => c + 1);
  }, []);

  const onSettled = useCallback((opened: boolean) => {
    setIsOpen(opened);
    haptics.selection();
  }, []);

  const open = useCallback(() => {
    onOpening();
    setIsOpen(true);
    haptics.selection();
    progress.value = withSpring(1, springs.drawer);
  }, [onOpening, progress]);

  const close = useCallback(() => {
    setIsOpen(false);
    haptics.selection();
    progress.value = withSpring(0, springs.drawer);
  }, [progress]);

  const toggle = useCallback(() => {
    if (isOpen) close();
    else open();
  }, [close, isOpen, open]);

  useEffect(() => {
    if (!isOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [close, isOpen]);

  // Ouverture : glisser depuis le bord gauche.
  const edgePan = Gesture.Pan()
    .enabled(!isOpen)
    .activeOffsetX(10)
    .failOffsetY([-16, 16])
    .onStart(() => {
      runOnJS(onOpening)();
    })
    .onUpdate((e) => {
      progress.value = clamp(e.translationX / drawerWidth, 0, 1);
    })
    .onEnd((e) => {
      const shouldOpen = e.velocityX > 500 || (progress.value > 0.4 && e.velocityX > -500);
      progress.value = withSpring(shouldOpen ? 1 : 0, {
        ...springs.drawer,
        velocity: e.velocityX / drawerWidth,
      });
      runOnJS(onSettled)(shouldOpen);
    });

  // Fermeture : glisser l'écran principal vers la gauche, ou le toucher.
  const closePan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .failOffsetY([-16, 16])
    .onUpdate((e) => {
      progress.value = clamp(1 + e.translationX / drawerWidth, 0, 1);
    })
    .onEnd((e) => {
      const shouldClose = e.velocityX < -500 || (progress.value < 0.6 && e.velocityX < 500);
      progress.value = withSpring(shouldClose ? 0 : 1, {
        ...springs.drawer,
        velocity: e.velocityX / drawerWidth,
      });
      runOnJS(onSettled)(!shouldClose);
    });

  const mainStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.value * mainShift },
      { scale: interpolate(progress.value, [0, 1], [1, MAIN_SCALE]) },
    ],
    shadowOpacity: interpolate(progress.value, [0, 1], [0, dark ? 0.6 : 0.22]),
    elevation: interpolate(progress.value, [0, 1], [0, 24]),
  }));

  const clipStyle = useAnimatedStyle(() => ({
    borderRadius: interpolate(progress.value, [0, 1], [0, MAIN_RADIUS]),
  }));

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, dark ? 0.25 : 0.08]),
  }));

  const sidebarStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0.2, 1]),
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-drawerWidth * 0.18, 0]) }],
  }));

  const value = useMemo(
    () => ({ open, close, toggle, isOpen, openCount }),
    [open, close, toggle, isOpen, openCount],
  );

  return (
    <DrawerContext.Provider value={value}>
      <View style={[styles.root, { backgroundColor: colors.backdrop }]}>
        <Animated.View
          style={[styles.sidebar, { width: drawerWidth }, sidebarStyle]}
          pointerEvents={isOpen ? 'auto' : 'none'}
          accessibilityElementsHidden={!isOpen}
          importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
        >
          {sidebar}
        </Animated.View>

        <Animated.View style={[styles.main, { shadowColor: colors.shadow }, mainStyle]}>
          <Animated.View style={[styles.clip, { backgroundColor: colors.background }, clipStyle]}>
            {children}
            {/* Voile purement visuel : jamais interactif. */}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, overlayStyle]}
            />
            {/* Les zones de geste ne sont montées que lorsqu'elles servent : un
                GestureDetector monté capte les touches même en pointerEvents="none". */}
            {isOpen ? (
              // Glisser vers la gauche (geste natif) ou toucher n'importe où sur
              // l'écran principal — y compris l'icône menu — referme le drawer.
              <GestureDetector gesture={closePan}>
                <Pressable
                  // Une View vide est « aplatie » par Android : le geste n'aurait plus de vue native.
                  collapsable={false}
                  onPress={close}
                  style={StyleSheet.absoluteFill}
                  accessibilityLabel={t.sidebar.closeHistory}
                  accessibilityRole="button"
                />
              </GestureDetector>
            ) : (
              <GestureDetector gesture={edgePan}>
                <View
                  collapsable={false}
                  style={[styles.edge, { top: insets.top + 64, bottom: insets.bottom + 90 }]}
                />
              </GestureDetector>
            )}
          </Animated.View>
        </Animated.View>
      </View>
    </DrawerContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  sidebar: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  main: {
    flex: 1,
    shadowOffset: { width: -8, height: 0 },
    shadowRadius: 30,
  },
  clip: { flex: 1, overflow: 'hidden' },
  edge: { position: 'absolute', left: 0, width: EDGE_WIDTH },
});
