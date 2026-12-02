import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import { getModel, modelsFor, type ModelId } from '@/lib/models';
import { fonts, radius, springs } from '@/lib/theme';

import { PressableScale } from './PressableScale';

const ROW_HEIGHT = 60;
const MENU_PADDING = 6;

interface TriggerProps {
  model: ModelId;
  open: boolean;
  onPress: () => void;
}

/** Pastille de l'en-tête affichant le modèle courant. */
export function ModelPickerTrigger({ model, open, onPress }: TriggerProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const rotation = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    rotation.value = withSpring(open ? 1 : 0, springs.snappy);
  }, [open, rotation]);

  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value * 180}deg` }] }));
  const info = getModel(model);

  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={t.header.modelA11y(info.label)}
      style={[styles.trigger, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <Ionicons name={info.icon} size={13} color={colors.accent} />
      <Animated.Text
        key={model}
        entering={FadeIn.duration(180)}
        style={[styles.triggerText, { color: colors.text }]}
      >
        {info.label}
      </Animated.Text>
      <Animated.View style={chevron}>
        <Ionicons name="chevron-down" size={14} color={colors.textSecondary} />
      </Animated.View>
    </PressableScale>
  );
}

const menuEntering: EntryExitAnimationFunction = () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateY: -10 }, { scale: 0.94 }] },
    animations: {
      opacity: withTiming(1, { duration: 160 }),
      transform: [
        { translateY: withSpring(0, springs.snappy) },
        { scale: withSpring(1, springs.snappy) },
      ],
    },
  };
};

const menuExiting: EntryExitAnimationFunction = () => {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
    animations: {
      opacity: withTiming(0, { duration: 140 }),
      transform: [
        { translateY: withTiming(-8, { duration: 140 }) },
        { scale: withTiming(0.96, { duration: 140 }) },
      ],
    },
  };
};

interface MenuProps {
  visible: boolean;
  model: ModelId;
  top: number;
  onSelect: (model: ModelId) => void;
  onClose: () => void;
}

/**
 * Menu déroulant : modèles de l'IA active (choisie dans les réglages). Une
 * pastille de sélection glisse vers le modèle choisi.
 */
export function ModelPickerMenu({ visible, model, top, onSelect, onClose }: MenuProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const models = modelsFor(getModel(model).provider);
  const index = Math.max(0, models.findIndex((m) => m.id === model));
  const highlight = useSharedValue(index);

  useEffect(() => {
    highlight.value = withSpring(index, springs.snappy);
  }, [highlight, index]);

  const highlightStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: highlight.value * ROW_HEIGHT }],
  }));

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={StyleSheet.absoluteFill}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={onClose}
          accessibilityLabel={t.header.closeMenu}
        />
      </Animated.View>
      <Animated.View
        entering={menuEntering}
        exiting={menuExiting}
        style={[
          styles.menu,
          { top, backgroundColor: colors.surface, borderColor: colors.border, shadowColor: colors.shadow },
        ]}
      >
        <Animated.View
          style={[styles.highlight, { backgroundColor: colors.surfaceElevated }, highlightStyle]}
        />
        {models.map((m) => {
          const selected = m.id === model;
          return (
            <Pressable
              key={m.id}
              onPress={() => {
                haptics.selection();
                onSelect(m.id);
                setTimeout(onClose, 200);
              }}
              accessibilityRole="menuitem"
              accessibilityState={{ selected }}
              style={styles.row}
            >
              <View style={[styles.rowIcon, { backgroundColor: selected ? colors.accent : colors.background }]}>
                <Ionicons name={m.icon} size={16} color={selected ? colors.onAccent : colors.textSecondary} />
              </View>
              <View style={styles.rowTexts}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>{m.label}</Text>
                <Text style={[styles.rowSubtitle, { color: colors.textSecondary }]}>{t.models[m.id]}</Text>
              </View>
              {selected ? (
                <Animated.View entering={FadeIn.duration(150)}>
                  <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
                </Animated.View>
              ) : null}
            </Pressable>
          );
        })}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  triggerText: { fontFamily: fonts.semibold, fontSize: 14 },
  menu: {
    position: 'absolute',
    alignSelf: 'center',
    width: 280,
    padding: MENU_PADDING,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 16,
  },
  highlight: {
    position: 'absolute',
    top: MENU_PADDING,
    left: MENU_PADDING,
    right: MENU_PADDING,
    height: ROW_HEIGHT,
    borderRadius: radius.md,
  },
  row: { height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10 },
  rowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowTexts: { flex: 1 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 15 },
  rowSubtitle: { fontFamily: fonts.regular, fontSize: 13, marginTop: 1 },
});
