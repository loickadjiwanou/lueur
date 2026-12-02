import { memo, useMemo } from 'react';
import { StyleSheet, Text } from 'react-native';
import Markdown, { MarkdownIt, type ASTNode, type RenderRules } from 'react-native-markdown-display';

import { useTheme } from '@/hooks/useTheme';
import { fonts, radius, type Theme } from '@/lib/theme';

import { CodeBlock } from './CodeBlock';
import { StreamingCursor } from './StreamingCursor';

/**
 * Caractère sentinelle (zone d'usage privé Unicode) ajouté à la fin du texte
 * pendant le streaming : le rendu le remplace par un curseur clignotant,
 * exactement là où s'arrête le texte, même dans une liste ou un bloc de code.
 */
const CURSOR = '';

const markdownIt = MarkdownIt({ typographer: true, linkify: true, breaks: false });

function withoutTrailingNewline(value: string): string {
  return value.endsWith('\n') ? value.slice(0, -1) : value;
}

function withCursor(content: string): string {
  // Une ligne de fermeture « ``` » suivie du curseur ne fermerait plus le bloc :
  // on place alors le curseur sur la ligne suivante.
  const lastLine = content.slice(content.lastIndexOf('\n') + 1);
  if (/^\s*(```|~~~)\s*$/.test(lastLine)) return `${content}\n\n${CURSOR}`;
  return content + CURSOR;
}

function buildRules(): RenderRules {
  const renderCode = (node: ASTNode & { sourceInfo?: string }) => {
    const raw = withoutTrailingNewline(node.content);
    return (
      <CodeBlock
        key={node.key}
        code={raw.replace(CURSOR, '')}
        language={node.sourceInfo}
        showCursor={raw.includes(CURSOR)}
      />
    );
  };

  return {
    text: (node, _children, _parent, styles, inheritedStyles = {}) => {
      const hasCursor = node.content.includes(CURSOR);
      return (
        <Text key={node.key} style={[inheritedStyles, styles.text]}>
          {hasCursor ? node.content.replace(CURSOR, '') : node.content}
          {hasCursor ? <StreamingCursor /> : null}
        </Text>
      );
    },
    fence: (node) => renderCode(node),
    code_block: (node) => renderCode(node),
    // Pas de chargement d'image distante dans le chat : on affiche le texte alternatif.
    image: (node, _children, _parent, styles) => (
      <Text key={node.key} style={styles.link}>
        {String(node.attributes.alt ?? node.attributes.src ?? 'image')}
      </Text>
    ),
  };
}

function buildStyles({ colors }: Theme) {
  return StyleSheet.create({
    body: { color: colors.text, fontFamily: fonts.regular, fontSize: 16, lineHeight: 25 },
    paragraph: { marginTop: 0, marginBottom: 10 },
    heading1: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 30, marginTop: 10, marginBottom: 8, color: colors.text },
    heading2: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 27, marginTop: 10, marginBottom: 6, color: colors.text },
    heading3: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 25, marginTop: 8, marginBottom: 4, color: colors.text },
    heading4: { fontFamily: fonts.semibold, fontSize: 16, marginTop: 6, marginBottom: 4 },
    strong: { fontFamily: fonts.semibold, fontWeight: 'normal' },
    em: { fontStyle: 'italic' },
    s: { textDecorationLine: 'line-through' },
    link: { color: colors.accent, textDecorationLine: 'underline' },
    blockquote: {
      backgroundColor: colors.surface,
      borderLeftColor: colors.accent,
      borderLeftWidth: 3,
      borderRadius: radius.sm,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginVertical: 6,
      marginLeft: 0,
    },
    bullet_list: { marginBottom: 8 },
    ordered_list: { marginBottom: 8 },
    list_item: { marginVertical: 2 },
    bullet_list_icon: { color: colors.accent, marginLeft: 2, marginRight: 8, fontSize: 16, lineHeight: 25 },
    ordered_list_icon: { color: colors.accent, fontFamily: fonts.semibold, marginRight: 8, lineHeight: 25 },
    code_inline: {
      fontFamily: fonts.mono,
      fontSize: 14,
      backgroundColor: colors.surfaceElevated,
      color: colors.accentEnd,
      borderRadius: 6,
      paddingHorizontal: 5,
      borderWidth: 0,
    },
    hr: { backgroundColor: colors.border, height: 1, marginVertical: 12 },
    table: { borderColor: colors.border, borderWidth: 1, borderRadius: radius.sm, marginVertical: 8 },
    thead: { backgroundColor: colors.surface },
    th: { padding: 8, borderColor: colors.border },
    tr: { borderColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
    td: { padding: 8, borderColor: colors.border },
  });
}

interface MarkdownViewProps {
  content: string;
  streaming?: boolean;
}

export const MarkdownView = memo(function MarkdownView({ content, streaming }: MarkdownViewProps) {
  const theme = useTheme();
  const style = useMemo(() => buildStyles(theme), [theme]);
  const rules = useMemo(() => buildRules(), []);
  const source = streaming ? withCursor(content) : content;

  return (
    <Markdown style={style} rules={rules} markdownit={markdownIt} mergeStyle>
      {source}
    </Markdown>
  );
});
