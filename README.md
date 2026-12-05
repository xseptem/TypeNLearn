# TypeNLearn

Learn a language by retyping real text.

Paste a chapter of a novel, an article or a single paragraph. TypeNLearn shows it line by line in grey, and you type each line underneath. Along the way you mark words you don't know, build your own flash cards, and practise them by writing sentences.

Japanese comes first. Chinese and English are partly supported, and other languages can be added later.

## Features

### Typing
- **Paste and split.** Paste any text and split it into sentences at `。！？`. Merge or split lines by hand before saving.
- **Type line by line.** Each character turns dark when correct and red when wrong. A perfectly typed line moves you to the next one.
- **Strict checking.** Typing `かんじ` for `漢字` counts as wrong, so you find out which kanji you didn't recall.
- **IME-aware.** Text is checked only after a Japanese or Chinese input-method conversion is confirmed. The Enter that confirms a conversion never skips to the next line.
- **Progress is saved automatically.** You can close the tab and continue later.
- **Edit a passage after saving.** Lines you don't change keep what you've already typed.

### Vocab
- **Select text** in a grey line to get a small toolbar: **Copy** / **+ Vocab**. Your selection stays, so you can copy it to a dictionary or an AI first.
- **Flash card fields:** reading (shown as furigana), meaning and an optional note.
- **Saved once per language.** A word is underlined in every passage where it appears. Click the underline to open its card.
- **Fix a selection.** Grow or shrink a word one character at a time with ◀ ▶, or select the correct text again and choose **Replace**.
- **🔊 pronunciation** uses the browser's built-in voice.

### Vocab page
- **Collapsible tree.** Words are grouped by passage (in reading order) or by status. Meanings stay hidden until you open a card, so there are no spoilers.
- **Status:** New, Learning or Known.
- **"I forgot it"** records each time you forget a word.
- **Sentence practice:**
  - Write sentences that use the word.
  - Copy a ready-made prompt to check them with an AI.
  - Paste the AI's feedback.
  - Mark each sentence ✓ or ✗.

### Layout
- **Collapsible passage sidebar.** Collapse it for distraction-free typing.
- **Light and dark themes** follow your system setting.

## Getting started

Requires a recent [Node.js](https://nodejs.org/) (22 or newer recommended).

```bash
git clone https://github.com/xseptem/TypeNLearn.git
cd TypeNLearn
npm install
npm run dev
```

Open the URL it prints (usually http://localhost:5173).

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm run lint` | Lint with oxlint |

## Where your data lives

Everything is stored **in your browser** (IndexedDB). There is no server and no account, and nothing leaves your machine.

This means:
- **Not synced.** Data stays in the browser and on the computer where you created it.
- **Can be lost.** Clearing site data for `localhost` deletes it. An export/backup feature is planned.

## Tech stack

- [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/), built with [Vite](https://vite.dev/)
- [Dexie.js](https://dexie.org/) for IndexedDB storage
- Web Speech API (`speechSynthesis`) for pronunciation
- [Noto Sans JP / SC](https://fonts.google.com/noto) fonts. The `lang` attribute picks the right glyph style for kanji and hanzi.

## Project structure

```
src/
  App.tsx                 Top bar and routes
  db.ts                   Data model and IndexedDB schema (passages, vocab, sentences)
  lib/
    text.ts               Sentence splitting, character-by-character comparison
    vocab.ts              Finding vocab in a line, text-to-speech
    router.ts             Tiny hash router (#/p/1, #/vocab/3, …)
  components/
    TypingView.tsx        Typing screen, selection toolbar, vocab popover
    NewPassage.tsx        Create / edit passage
    PassageList.tsx       Passage sidebar and home
    VocabPage.tsx         Vocab tree and flash card
    VocabForm.tsx         Add/edit word form with ◀ ▶ edge adjuster
    SentencePractice.tsx  Practice sentences with ✓ / ✗
    SplitLayout.tsx       Collapsible sidebar layout
```

## Roadmap

- [x] Paste, split and type line by line
- [x] Vocab marking, flash cards, vocab page, sentence practice
- [ ] **Notes:** select a phrase or line, ask an AI, and save the answer plus your own understanding
- [ ] **Recap:** review a passage's notes and vocab after typing
- [ ] **Trial mode:** retype without hints, mark each word or note as remembered ✓ or forgot ✗, and get a score
- [ ] Review schedule based on status and forget history
- [ ] Export / import backup (JSON)
- [ ] Better support for Chinese and English
