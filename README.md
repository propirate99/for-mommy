# For Mommy

An interactive apology experience created as a heartfelt gift for a loved one.

The experience moves from a hold-to-bloom rose seed to a 3D flower bouquet, shares
"Sorry" in 117 languages, and opens a warm parchment letter with an apology and original
poems. It combines WebGL visuals, gentle animations, and optional music in a responsive
single-page app.

## Features

- Press-and-hold particle rose with progress and bloom transition
- Interactive 3D flower bouquet with multilingual glyph effects
- "Sorry" in 117 languages, including South Indian languages and regional scripts
- Tap bursts, pixel ripples, orbit, pan, pinch, and zoom interactions
- Optional music controls for both experience stages
- A detailed, scrollable apology card with Genie-style open and close animation
- Two original poems about accountability, forgiveness, listening, and love
- Responsive layout and reduced-motion support

## Run locally

Prerequisites: Node.js 20 or newer.

```bash
npm install
npm run dev
```

The Vite server is available at `http://localhost:3000`.

Optional environment variables are listed in `.env.example`. This version does not require
`GEMINI_API_KEY` for its core experience.

## Controls

- Hold the seed for about 2.5 seconds to bloom.
- Tap the bouquet to advance the language and create a burst.
- Drag to orbit the bouquet; use the mouse wheel or pinch to zoom.
- Double-tap or double-click the bottom "Sorry" button to open the letter.
- Press Escape or tap the close button to close the letter.
- Use the top-right music button to mute or unmute the soundtrack.

## Project structure

```text
src/
  components/       React experience screens and parchment card
  data/             117-language apology dataset
  utils/            WebGL engines, audio, and interaction logic
public/assets/      Bouquet, background, audio, and generated media assets
```

## Build and verify

```bash
npm run lint
npm run build
```

## License

MIT License. Copyright (c) 2026 Punith.
