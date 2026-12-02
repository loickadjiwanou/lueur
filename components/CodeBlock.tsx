import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useI18n } from '@/hooks/useI18n';
import { useTheme } from '@/hooks/useTheme';
import { haptics } from '@/lib/haptics';
import { colorForTypes, highlight, normalizeLanguage } from '@/lib/highlight';
import { fonts, radius } from '@/lib/theme';

import { PressableScale } from './PressableScale';
import { StreamingCursor } from './StreamingCursor';

interface CodeBlockProps {
  code: string;
  language?: string;
  showCursor?: boolean;
}

/** Bloc de code coloré, défilable horizontalement, avec bouton « Copier ». */
export const CodeBlock = memo(function CodeBlock({ code, language, showCursor }: CodeBlockProps) {
  const { colors, syntax } = useTheme();
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tokens = useMemo(() => highlight(code, language), [code, language]);
  const label = normalizeLanguage(language) || 'code';

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copy = async () => {
    await Clipboard.setStringAsync(code);
    haptics.success();
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.codeBackground, borderColor: colors.border }]}>
      <View style={[styles.header, { backgroundColor: colors.codeHeader }]}>
        <Text style={[styles.language, { color: colors.textSecondary }]}>{label}</Text>
        <PressableScale
          onPress={copy}
          scaleTo={0.9}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t.message.copyCode}
          style={styles.copy}
        >
          {copied ? (
            <Animated.View key="copied" entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.copyInner}>
              <Ionicons name="checkmark" size={14} color={colors.accent} />
              <Text style={[styles.copyText, { color: colors.accent }]}>{t.common.copied}</Text>
            </Animated.View>
          ) : (
            <Animated.View key="copy" entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.copyInner}>
              <Ionicons name="copy-outline" size={13} color={colors.textSecondary} />
              <Text style={[styles.copyText, { color: colors.textSecondary }]}>{t.common.copy}</Text>
            </Animated.View>
          )}
        </PressableScale>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.body}>
        <Text style={[styles.code, { color: syntax.plain }]} selectable>
          {tokens.map((token, i) => (
            <Text key={i} style={{ color: colorForTypes(token.types, syntax) }}>
              {token.content}
            </Text>
          ))}
          {showCursor ? <StreamingCursor height={15} /> : null}
        </Text>
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginVertical: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 14,
    paddingRight: 10,
    height: 36,
  },
  language: { fontFamily: fonts.monoMedium, fontSize: 12, letterSpacing: 0.3 },
  copy: { paddingHorizontal: 6, paddingVertical: 4, minWidth: 70, alignItems: 'flex-end' },
  copyInner: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  copyText: { fontFamily: fonts.medium, fontSize: 12 },
  body: { paddingHorizontal: 14, paddingVertical: 12 },
  code: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 20 },
});
