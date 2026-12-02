// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    rules: {
      // react-native-reanimated : muter `sharedValue.value` est l'API prévue.
      // La règle d'immutabilité (React Compiler) ne connaît pas les valeurs
      // partagées et signale des faux positifs sur chaque `.value = …`.
      "react-hooks/immutability": "off",
    },
  },
  {
    ignores: ["dist/*"],
  }
]);
