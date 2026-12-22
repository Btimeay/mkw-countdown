# Wansan Countdown (Windows app)

Electron app built on LED Scroller's code. Free + Pro. Brief: `studio/briefs/service-countdown.md`.

## Run

```
npm install      # once: downloads Electron and electron-builder
npm test         # licence tests (no internet needed)
npm start        # open the app
npm run dist     # build dist/Wansan-Countdown-v1.0-Portable.exe
```

## Before selling

Create "Wansan Countdown Pro" on Gumroad (with licence keys), then paste its product ID into
`GUMROAD_PRODUCT_ID` at the top of `app/main.js`. Until then, Activate Pro says Pro is not set up.

## Files

- `app/main.js` - windows, screen placement, Pro check, shortcuts (Ctrl+Alt+C start/stop, Ctrl+Alt+P pause)
- `app/preload.js` - `window.mkw` bridge
- `app/index.html` - control window, and the countdown window with `?mode=show`
- `app/licence.js` - Gumroad licence (same as LED Scroller)
- `app/fonts/` - local fonts (offline)
