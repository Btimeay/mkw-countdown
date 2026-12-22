const { app, BrowserWindow, Menu, ipcMain, screen, globalShortcut, net, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const { createLicence } = require('./licence');

// Gumroad product_id of "MKW Countdown Pro", from the License key block in Gumroad.
// Not a secret. If empty, Activate says Pro is not set up.
const GUMROAD_PRODUCT_ID = '4EKbSUUOVciXoAlRMV5wJA==';

// userData folder keeps the old brand name (MKW) on purpose: it holds each buyer's Pro licence and settings.
app.setPath('userData', path.join(app.getPath('appData'), 'MKW Countdown'));

let control = null;   // the settings window
let show = null;      // the countdown window on the chosen screen
let showKind = '';    // 'full' (Free) or 'over' (Pro, see-through over slides)
let topTimer = null;
let settings = {};

const web = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  preload: path.join(__dirname, 'preload.js')
};

function isPro() {
  return !!(licence && licence.status().pro);
}

function defaultDisplay() {
  const primary = screen.getPrimaryDisplay();
  // If a TV is connected in "Extend" mode, prefer it
  return screen.getAllDisplays().find(d => d.id !== primary.id) || primary;
}

function pickDisplay(s) {
  return screen.getAllDisplays().find(d => d.id === s.display) || defaultDisplay();
}

// Pro is decided here, never by the renderer
function effectivePlace(s) {
  const p = s && s.place;
  return isPro() && (p === 'bottom' || p === 'top' || p === 'corner') ? p : 'full';
}

function showBounds(s) {
  const b = pickDisplay(s).bounds;
  const place = effectivePlace(s);
  if (place === 'corner') {
    const w = Math.round(b.width * 0.28), h = Math.round(b.height * 0.22);
    return { x: b.x + b.width - w, y: b.y + b.height - h, width: w, height: h };
  }
  if (place === 'top' || place === 'bottom') {
    const h = Math.max(60, Math.round(b.height * 0.18));
    return { x: b.x, y: place === 'top' ? b.y : b.y + b.height - h, width: b.width, height: h };
  }
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}

// What the countdown window gets: the control window's settings, with Pro and placement set by main
function forShow(s) {
  return Object.assign({}, s, { _pro: isPro(), place: effectivePlace(s) });
}

function sendState() {
  if (control && !control.isDestroyed()) control.webContents.send('state', !!show);
}

function createShow(kind) {
  const bounds = showBounds(settings);
  const over = kind === 'over';
  const win = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: over,             // see-through so the slides show behind the countdown
    backgroundColor: over ? '#00000000' : '#000000',
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,              // never takes the keyboard away from PowerPoint
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    show: false,
    title: 'Wansan Countdown',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { ...web, autoplayPolicy: 'no-user-gesture-required' }
  });
  if (over) {
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setIgnoreMouseEvents(true); // clicks pass through to whatever is underneath
  }
  win.setMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'), { query: { mode: 'show' } });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.once('ready-to-show', () => {
    win.setBounds(showBounds(settings));
    win.webContents.send('settings', forShow(settings));
    win.showInactive();
  });
  win.on('closed', () => {
    if (show !== win) return; // replaced by a new window
    show = null;
    showKind = '';
    clearInterval(topTimer);
    sendState();
  });
  show = win;
  showKind = kind;
  // Keep the see-through countdown above slideshows that start after it
  clearInterval(topTimer);
  if (over) {
    topTimer = setInterval(() => {
      if (show && !show.isDestroyed() && show.isVisible()) { show.setAlwaysOnTop(true, 'screen-saver'); show.moveTop(); }
    }, 1500);
  }
}

function startShow(s) {
  if (s) settings = s;
  const kind = effectivePlace(settings) === 'full' ? 'full' : 'over';
  if (show && showKind === kind) {
    show.setBounds(showBounds(settings));
    show.webContents.send('settings', forShow(settings));
    return;
  }
  // Transparency cannot change on an open window, so swap it
  const old = show;
  createShow(kind);
  if (old && !old.isDestroyed()) old.close();
  sendState();
}

function stopShow() {
  if (show && !show.isDestroyed()) show.close();
}

function createControl() {
  control = new BrowserWindow({
    width: 1100,
    height: 900,
    title: 'Wansan Countdown',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#111111',
    autoHideMenuBar: true,
    webPreferences: web
  });
  control.setMenu(null);
  control.loadFile(path.join(__dirname, 'index.html'));
  control.webContents.on('will-navigate', e => e.preventDefault());
  control.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  control.on('closed', () => { control = null; app.quit(); });
}

// ---------- Pro licence (cached under %APPDATA%\MKW Countdown, encrypted with DPAPI) ----------
let licence = null;
function setupLicence() {
  const file = path.join(app.getPath('userData'), 'licence.dat');
  licence = createLicence({
    productId: GUMROAD_PRODUCT_ID,
    fetch: (url, init) => net.fetch(url, init),
    store: {
      read: () => (fs.existsSync(file) ? fs.readFileSync(file) : null),
      write: buf => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const tmp = file + '.tmp';
        fs.writeFileSync(tmp, buf);
        fs.renameSync(tmp, file);
      }
    },
    crypt: {
      encrypt: str => (safeStorage.isEncryptionAvailable()
        ? Buffer.concat([Buffer.from('E1'), safeStorage.encryptString(str)])
        : Buffer.from('P1' + Buffer.from(str).toString('base64'))),
      decrypt: buf => {
        const tag = buf.subarray(0, 2).toString();
        if (tag === 'E1') return safeStorage.decryptString(buf.subarray(2));
        if (tag === 'P1') return Buffer.from(buf.subarray(2).toString(), 'base64').toString();
        throw new Error('unknown licence file');
      }
    }
  });
}
let activating = null;
ipcMain.handle('licence-status', () => licence.status());
ipcMain.handle('licence-activate', (e, key) => {
  // One request at a time: a double click must not spend two activations
  if (!activating) activating = licence.activate(String(key || '').slice(0, 200)).finally(() => { activating = null; });
  return activating;
});

ipcMain.handle('displays', () => {
  const primary = screen.getPrimaryDisplay();
  const def = defaultDisplay();
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: `Screen ${i + 1} (${d.size.width}×${d.size.height})${d.id === primary.id ? ' – main' : ''}`,
    isDefault: d.id === def.id
  }));
});
ipcMain.handle('start', (e, s) => startShow(s));
ipcMain.handle('stop', () => stopShow());
ipcMain.on('update', (e, s) => {
  settings = s;
  if (show) startShow();
});
ipcMain.on('pause', () => { if (control) control.webContents.send('pause'); });

// Only one copy of the app at a time
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (control) { if (control.isMinimized()) control.restore(); control.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    setupLicence();
    createControl();
    // Work even while PowerPoint has focus
    globalShortcut.register('CommandOrControl+Alt+C', () => (show ? stopShow() : startShow()));
    globalShortcut.register('CommandOrControl+Alt+P', () => { if (control) control.webContents.send('pause'); });
    screen.on('display-removed', () => { if (show) show.setBounds(showBounds(settings)); });
  });
}
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
