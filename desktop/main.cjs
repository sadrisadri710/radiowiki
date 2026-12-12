// Radiowiki desktop shell: loads the Radiowiki web app from the server and lets
// site tabs open as real browser views (<webview>), where each user signs in with their own account.
const { app, BrowserWindow, session, shell } = require('electron');
const path = require('node:path');
const { autoUpdater } = require('electron-updater');
const config = require('./config.json');

const serverUrl = process.env.RADIOWIKI_SERVER_URL || config.serverUrl;
const appOrigin = new URL(serverUrl).origin;

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Radiowiki',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      plugins: true, // built-in PDF viewer for the Kaynaklar tab
    },
  });
  win.loadURL(serverUrl);

  // Links that try to leave the app window open in the system browser.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    if (new URL(url).origin !== appOrigin) { e.preventDefault(); shell.openExternal(url); }
  });
}

app.whenReady().then(() => {
  // Camera only for the Radiowiki app itself (face verification), never for the site tabs.
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => {
    const origin = details.requestingUrl ? new URL(details.requestingUrl).origin : '';
    cb(permission === 'media' && origin === appOrigin);
  });
  session.fromPartition('persist:sites').setPermissionRequestHandler((wc, permission, cb) => cb(false));

  // Harden webviews: no node, no preload injected by pages.
  app.on('web-contents-created', (_e, contents) => {
    contents.on('will-attach-webview', (_ev, webPreferences, params) => {
      delete webPreferences.preload;
      webPreferences.nodeIntegration = false;
      webPreferences.contextIsolation = true;
      params.partition = 'persist:sites';
    });
    if (contents.getType() === 'webview') {
      // Popups from sites (e.g. a video in a new window) open in the same tab.
      contents.setWindowOpenHandler(({ url }) => { contents.loadURL(url); return { action: 'deny' }; });
    }
  });

  createWindow();
  if (app.isPackaged) autoUpdater.checkForUpdatesAndNotify().catch(() => {});
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
