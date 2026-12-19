# Frog Leap: Leap to Win

A jungle river game built with React and TypeScript. Bet, press **LEAP**, and the frog hops across 15 lily pads. Every pad raises the multiplier; cash out before the frog falls in, or reach the 15th pad and win the crown at 50x.

The game plays with a demo balance of KSh 1,000. No real money is involved.

## Run it

```sh
npm install
npm run dev       # local dev server
npm run build     # type-check and build to dist/
npm run preview   # serve the built game
```

## Controls

- **LEAP** or Space: start a round, or leap to the next pad
- **CASH OUT** or C: collect bet × current multiplier
- **− / +** and the 1 / 10 / 50 / 100 chips: set the bet between rounds
- Top icons: sound effects, music, how to play, full screen
- History, Rules and Settings sit along the bottom (Settings has fast leaps and a demo balance reset)

## How it works

- `src/game/config.ts`: the multiplier ladder, odds (97% return over time), pad positions and timings.
- `src/game/useGame.ts`: the round state machine (ready → jump → land → slide → idle, or fall → sink → lost), balance and history. Balance, bet, history and settings are kept in `localStorage`.
- `src/components/Scene.tsx`: lily pads, the animated frog sprite, the leap trail, ripples and splash.
- `src/App.tsx`: HUD and controls laid over the background art on a 1536×1024 stage that scales to the window.
- `src/game/audio.ts`: sound effects and music, synthesised with Web Audio.

The art is taken from the design mockup and frog sprite sheet in `art/source/`; see `tools/README.md` for how the assets are produced.
