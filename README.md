# DAILY WORK — Personal Digital Operating System

**DAILY WORK** is a modern, local-first personal productivity workspace built with **React, TypeScript, Vite, Tailwind CSS v4, IndexedDB (`idb`), and Web Crypto API (PBKDF2-SHA256 + AES-256-GCM)**.

## Features

1. **Main Dashboard (`Make Today Count`)**
   - Live digital clock, current date, dynamic daily progress percentage, quick action shortcuts, and overview cards for all four core modules.
   - Dark navy & vibrant purple/blue/pink/teal glassmorphism UI with Dark, Light, and System themes + 4 customizable accent palettes.
   - Responsive desktop sidebar and mobile bottom navigation.
   - Global Search (`Ctrl+K`) across **My Ideas**, **Tomorrow's Work**, and **My Timetable** (Confidential vault records are excluded).

2. **My Timetable**
   - Pre-seeded with your daily focus schedule (`DSA Practice`, `Aptitude`, `Artificial Intelligence`, `Machine Learning`, `AIML/B.Tech Projects`, `Communication Practice with ChatGPT`) plus editable `Fresh-up & Break` blocks.
   - Add, edit, delete, complete, drag-and-drop or arrow-reorder schedule blocks, and reset to defaults anytime.

3. **Tomorrow's Work**
   - Task planner with priorities (`High`, `Medium`, `Low`), due dates, descriptions, visual reminder badges, Pending/Completed/Archived views, date rescheduling (`Move Today`, `+1 Day`), and bulk archiving.

4. **My Ideas**
   - Unlimited folders (`Project Ideas`, `Business Ideas`, `AI Ideas`, `Personal Thoughts`, `Future Plans`, plus custom folders) and unlimited rich-text notes.
   - Rich Text Editor with text colors, highlight colors, bold/italic/underline/strikethrough, headings, lists, alignment, font sizes, emoji picker, distraction-free Zen mode, and debounced autosave.

5. **Confidential Vault (Encrypted)**
   - Separate IndexedDB object stores (`confidential_meta`, `confidential_folders`, `confidential_notes`).
   - Protected by a PIN screen (uses your configured vault PIN, changeable anytime in Settings).
   - **Security Architecture**:
     - Plaintext PINs and encryption keys are **never** stored in source code or IndexedDB.
     - Authentication uses **PBKDF2-SHA256 (310,000 iterations)** with a 16-byte random salt to derive a 256-bit verifier hash and a non-extractable **AES-256-GCM** `CryptoKey` in memory.
     - Every confidential folder and note is encrypted with **AES-256-GCM** and a unique random 96-bit IV before persistence.
     - Includes manual **Lock Vault** and configurable **inactivity auto-lock** that clears the in-memory `CryptoKey` and decrypted state.
     - Note: For multi-device cloud sync, pair this client-side E2EE model with an authenticated backend API storing only ciphertext blobs.

## Setup & Development

```bash
npm install
npm run dev
```

## Build & Test

```bash
npm test
npm run build
```

## Deployment

The production build outputs static assets to `dist/` (`npm run build`), ready to deploy on Vercel, Netlify, Cloudflare Pages, or any static host. Because all storage and Web Crypto operations run locally in the browser, ensure the site is served over **HTTPS** (or `localhost` during development) so `crypto.subtle` is available.
