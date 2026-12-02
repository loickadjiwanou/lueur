import { Image, StyleSheet } from 'react-native';

const LOGO = require('@/assets/avatar.png');

/** Avatar de l'assistant (quelle que soit l'IA) : la tuile du logo de l'app (même dessin que l'icône). */
export function Avatar({ size = 26 }: { size?: number }) {
  return (
    <Image
      source={LOGO}
      style={[styles.avatar, { width: size, height: size }]}
      accessibilityIgnoresInvertColors
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  avatar: { resizeMode: 'contain' },
});
