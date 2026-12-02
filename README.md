# Lueur

**Lueur** (French for "glimmer") is an AI chat mobile app (iOS / Android) built with **Expo SDK 54**. It talks to **Claude** (Anthropic), **ChatGPT** (OpenAI) or **DeepSeek**, with streaming responses.

- Choose the AI in **Réglages** (Settings, at the bottom of the sidebar). Only the AIs whose API key is set on the server can be selected.
- The assistant is called **Lueur** everywhere in the app ("Bonjour, je suis Lueur", "Lueur réfléchit…"), whichever AI answers. Its instructions tell it to introduce itself as Lueur. If asked, it says which model it runs on.
- Replies appear word by word with a blinking cursor, and "Lueur réfléchit…" (Lueur is thinking…) shows before the first token.
- Local history (SQLite) in a gesture-driven sidebar: search, grouping by date, swipe to delete, long press to rename.
- Conversation titles generated automatically by the active AI's fast model.
- Model picker, showing the active AI's models:

  | AI | Default model | Fast model (also used for titles) |
  | --- | --- | --- |
  | Claude | Sonnet 5.5 (`claude-sonnet-5-5`) | Haiku 5.5 (`claude-haiku-5-5`) |
  | ChatGPT | GPT-6.2 Sol (`gpt-6.2-sol`) | GPT-6 Luna (`gpt-6-luna`) |
  | DeepSeek | V4 Pro (`deepseek-v4-pro`) | Flash (`deepseek-flash`) |

- Markdown, syntax-highlighted code blocks with a "Copy" button, and copy / regenerate / stop actions on replies.
- **Réglages** (Settings) also has:
  - **Appearance**: System (default), Light or Dark. The choice is applied to native elements too, such as the keyboard and alerts.
  - **Language**: System (default), Français or English. With "System", the app follows the device language: French if the device is in French, English otherwise.
- Reanimated animations that respect "Reduce Motion".

> The interface is available in French and English. The texts live in `lib/i18n/fr.ts` (reference) and `lib/i18n/en.ts`, and TypeScript fails if a key is missing from the English file. The app sends its language to the API routes (`Accept-Language`), so server error messages are translated too.

## Requirements

- Node.js 20 or later
- At least one API key:
  - Anthropic (Claude): <https://platform.claude.com/settings/keys>
  - OpenAI (ChatGPT): <https://platform.openai.com/api-keys>
  - DeepSeek: <https://platform.deepseek.com/api_keys>
- Expo Go (SDK 54) on your phone, or an iOS simulator / Android emulator

## Installation

```bash
npm install
cp .env.example .env
```

Then open `.env` and add the keys you have. Leave a line empty for an AI you don't use: it will show as unavailable in Réglages.

```dotenv
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
DEEPSEEK_API_KEY=sk-...
```

## Running the app

```bash
npx expo start
```

Then press `i` (iOS simulator) or `a` (Android emulator), or scan the QR code with Expo Go. Your phone must be on the same Wi‑Fi network as your computer.

> `.env` is read at startup: after changing a key, restart `npx expo start`. The app checks again which AIs are available when it returns to the foreground and when Réglages opens.

## API key security

The keys are **never** bundled into the app:

1. The app only calls Expo Router API routes: `app/api/chat+api.ts`, `app/api/title+api.ts` and `app/api/providers+api.ts`.
2. These routes run server-side (on the Expo dev server, then on your hosting in production). They read the keys from `process.env` and call the AIs: `@anthropic-ai/sdk` for Claude, and the `openai` SDK for ChatGPT and DeepSeek (DeepSeek's API is OpenAI-compatible).
3. `GET /api/providers` only returns, for each AI, whether its key is set (`true` / `false`). It never returns the keys.
4. `.env` is listed in `.gitignore`. Never prefix a key with `EXPO_PUBLIC_`: those variables are embedded in the app bundle.

The code that uses the SDKs lives in `lib/server/` and is imported only by the API routes.

## Production

In development, the app reaches the API routes through the Metro server (`npx expo start`). For a production build, you need to host these routes, for example with [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/):

```bash
npx expo export --platform web
npx eas-cli@latest deploy
```

Set `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` and/or `DEEPSEEK_API_KEY` in your hosting's environment variables, then give the app its URL through `EXPO_PUBLIC_API_URL` (see `.env.example`) before running `eas build`.

## Project structure

```
app/
  _layout.tsx          # fonts, theme, settings + conversations providers, stack
  (main)/_layout.tsx   # drawer (sidebar)
  (main)/index.tsx     # chat screen
  settings.tsx         # Réglages (modal): AI choice
  api/chat+api.ts      # streaming (SSE) proxy to the selected AI
  api/title+api.ts     # title generation (fast model of the AI)
  api/providers+api.ts # which AIs have a key on the server
components/            # AppDrawer, Sidebar, ConversationRow, MessageBubble, MarkdownView,
                       # CodeBlock, Composer, ModelPicker, ProviderCard, TypingIndicator…
hooks/                 # useChat, useConversations, useSettings (AI, theme, language), useI18n, useTheme
lib/                   # db.ts (SQLite), stream.ts (SSE reader), providers.ts, models.ts…
lib/i18n/              # fr.ts, en.ts: translated texts (shared with the API routes)
lib/server/            # server-side only: one adapter per AI (anthropic.ts,
                       # openai-compatible.ts), keys.ts, providers.ts
```

### How streaming works

1. `useChat` sends the conversation history to `POST /api/chat` using `expo/fetch`.
2. The route finds the model's AI and opens a stream through its adapter in `lib/server/`, with `client.beta.messages.stream(...)` for Claude or `client.chat.completions.create({ stream: true })` for ChatGPT and DeepSeek. It returns the same SSE events for all three (`data: {"type":"text","text":"…"}`).
3. `lib/stream.ts` reads the stream (`getReader()` + `TextDecoder`) and yields events as they arrive; the UI refreshes about every 50 ms.
4. The Stop button cancels the request. The server then aborts the call to the AI, and the partial reply is kept (marked "Réponse interrompue", reply interrupted).

Each reply stores the model that wrote it (used for title generation). With DeepSeek, the model's reasoning (`reasoning_content`) is not shown: the app shows "Lueur réfléchit…" until the answer starts.

### Adding a model

Add an entry to `MODELS` in `lib/models.ts`, with its `provider`. The first model of each AI is its default. For example, OpenAI's flagship `gpt-6.2-astra` (more expensive) can be added in one line.

With Sonnet 5.5, the route enables server-side fallback (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`): if the safety filters decline a request, the API retries it on a fallback model. If Claude still declines, the app shows a clear message.

## Scripts

| Command | Purpose |
| --- | --- |
| `npx expo start` | Development server (app + API routes) |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run lint` | ESLint (Expo config) |

## Troubleshooting

- **An AI shows "Indisponible pour le moment"** (unavailable for now) in Réglages, or the chat says "… n'est pas disponible pour le moment": its key is missing from `.env`, or the server wasn't restarted after you added it. The server logs which variable is missing.
- **"Connexion impossible"** (cannot connect) on a physical phone: make sure the phone and the computer are on the same network, or set `EXPO_PUBLIC_API_URL`.
- **Code changes don't reload**: on macOS, a broken `watchman` stops Metro from seeing file changes. Reinstall it (`brew reinstall watchman`) or uninstall it.
