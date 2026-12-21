// Card-a-Rowt DESKTOP entry point (Electron).
// This is deliberately different from the mobile/PWA version:
//  - loads /?platform=desktop, which turns on the full three-column
//    layout (always-open chat sidebar + messages + deck inspector)
//  - a large resizable window with a native menu and keyboard shortcuts
//  - no bottom navigation, no install prompt, no service worker
// The mobile version (public/manifest.webmanifest, start_url
// /?platform=mobile) instead uses a drawer sidebar, bottom nav and a
// separate Cards view. See docs/DESKTOP-VS-MOBILE.md.
// Packaged by electron-builder into Windows .exe, macOS .dmg/.zip and
// Linux AppImage/.deb/.tar.gz.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function createWindow() {
  const serverModule = await import(pathToFileURL(path.join(__dirname, '..', 'src', 'server.js')).href);
  const server = serverModule.createCardServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1024,
    minHeight: 640,
    title: 'Card-a-Rowt — Desktop',
    autoHideMenuBar: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  const sendShortcut = (key) => () => win.webContents.executeJavaScript(
    "document.dispatchEvent(new KeyboardEvent('keydown', { key: '" + key + "', ctrlKey: true, shiftKey: true, bubbles: true }))"
  );
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: 'Card-a-Rowt',
      submenu: [
        { label: 'New chat', accelerator: 'CmdOrCtrl+Shift+O', click: sendShortcut('o') },
        { label: 'Search chats', accelerator: 'CmdOrCtrl+K', click: () => win.webContents.executeJavaScript("document.getElementById('search-chats').focus()") },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }] }
  ]));
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
  await win.loadURL('http://127.0.0.1:' + port + '/?platform=desktop');
  win.on('closed', () => server.close());
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
