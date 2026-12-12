# MKW Countdown - Notes

Brief: `studio/briefs/service-countdown.md` (see "Update 2026-12-12: web + .exe plan").

## Layout
- `web/index.html` - free web demo. One file, Free features only, no Pro or licence code. A "Windows app (PRO)" card links to `#get-pro` (`<!-- TODO MK: Gumroad link -->`). Badge always shown.
- `desktop/` - Electron app (Free + Pro), built on LED Scroller's main/preload/licence/fonts. See `desktop/README.md`.
- The old single-file `index.html` (browser Free + Pro) was split into these two and deleted.

## Shared behaviour (both versions)
- Preview of the show screen at the top, cards below. Big controls (44 px+), light and dark mode.
- Countdown "At a time" (past time -> tomorrow) or "For a number of minutes" (Start / Reset). Time left is always `target - Date.now()`, checked every 250 ms. No tick counter.
- At zero: end message (default "Welcome!") replaces the clock, title hidden, optional 880 Hz beep. End message held 60 minutes, then the next target.
- Logo: canvas, max 800 px, near-white pixels made transparent, saved in `sc_logo`. Settings in `sc_settings`.
- User text only through `textContent` / `value`. No `innerHTML`.

## Web demo
- "Show on TV (full screen)": Fullscreen API + fixed full-viewport show mode. Esc leaves, Space pauses, double-tap leaves, cursor hidden.

## Desktop app
- Control window: all cards + Screen picker + Placement (Full screen / Bottom strip / Top strip / Corner box, the last three PRO) + Start countdown / Stop + Pause.
- Countdown window (`index.html?mode=show`): only the stage, settings over IPC from main.
  - Free: frameless, black, full size of the chosen screen, focusable false, always on top. Badge shown.
  - Pro "over slides": transparent, click-through, always on top at 'screen-saver' level, re-asserted every 1.5 s. Bottom/top strip = full width x 18% height (one-row layout). Corner box = bottom-right, 28% x 22%. Text gets a dark shadow so it reads over slides.
  - Switching between full and over-slides replaces the window (transparency is fixed at creation).
- Pro is decided only by `licence.status()` in main. Main overwrites `_pro` and `place` in every settings message it sends to the countdown window, so the renderer cannot unlock Pro look, schedule, messages, no-badge or see-through placement.
- Pause is owned by the control window (button and Ctrl+Alt+P both go through main -> control). The paused state is sent to the countdown window.
- Beep plays in the countdown window (autoplay allowed for that window only). The control window beeps only when no countdown window is open.
- Shortcuts: Ctrl+Alt+C start/stop, Ctrl+Alt+P pause. Esc in the control window stops. Single instance. userData `%APPDATA%\MKW Countdown`. Strict CSP, local fonts.
- `GUMROAD_PRODUCT_ID = ''` in `desktop/app/main.js` until MK creates "MKW Countdown Pro".

## What Dev checked (2026-12-12)
- [x] `node --check` on main.js, preload.js and the extracted `<script>` of both HTML files.
- [x] `node --test test/` (in desktop/): 14/14 pass, no Electron needed.
- [x] licence.js and licence.test.js are byte-identical to LED Scroller's.
- [x] Web file: no isPro, sc_pro, Gumroad, schedule, messages, look, licence or innerHTML (grep).
- [x] Headless Chrome, web demo at 375 px wide: fits, no sideways scroll, PRO card visible.
- [x] Headless Chrome, desktop page with a stub `window.mkw`:
  - Free show window at 1920x1080: Inter, badge, black. Sending place "bottom" + font Bungee with `_pro:false` still gives Free full screen.
  - Pro bottom strip 1920x194: one row, transparent, Bungee, custom colour, message.
  - Pro corner box 538x238: transparent, fits.
  - At zero: "Welcome!", title hidden.
  - Title `<b>x</b><img onerror>` shows as plain text.
  - Control window: Screen and Placement cards, Pro options greyed out in Free.

## Not tested yet (needs `npm install` + Electron)
- [ ] App starts; countdown window on a second screen; Start/Stop; Ctrl+Alt+C / Ctrl+Alt+P while PowerPoint has focus.
- [ ] Over-slides window is really see-through and click-through over a PowerPoint slideshow.
- [ ] Beep in the countdown window without a click.
- [ ] Activate with an empty product ID shows "not set up". A real Gumroad key (needs the product).
- [ ] `npm run dist` builds `dist/MKW-Countdown-v1.0-Portable.exe`.
- [ ] Web demo by hand: fullscreen, Esc, Space, logo upload, background tab, light/dark.

## Known limits
- Free full-screen countdown window is not click-through. On a single-screen laptop it covers the control window; Ctrl+Alt+C closes it.
- Local Inter has weight 700 only (same as LED Scroller), so all control-window text is bold.
- Web demo loads Inter from Google Fonts; offline it falls back to system fonts.
- In over-slides placements the Look background is ignored (always see-through).
- Pause in "At a time" / schedule freezes the display only; on resume it jumps to the real time left.
- Large logo / background images may not fit in localStorage; shown for this session only.
- Reloading after zero in "At a time" mode counts to tomorrow (60-minute hold is in memory).
- Logo and background images are sent to the countdown window with every settings change (same as LED Scroller).

## Ideas (not built)
- Show "Next: Sun 10:30" on the show screen in schedule mode.
- Option to set the end-message hold time.
- Setting for strip height.

## Real-world checks by MK
- [x] 2026-12-12: real Gumroad key (test purchase) unlocks Pro in v1.0.1 (tested on MK's second PC; the build PC has no licence).
- [x] 2026-12-12: Pro "Over slides" strip works over a running PowerPoint slideshow.
- [x] 2026-12-12: Pro stays on after restart with Wi-Fi off.
