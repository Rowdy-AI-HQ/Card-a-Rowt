/* palmAi Space desktop - Electron main process. Original code. */
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 840, minWidth: 900, minHeight: 600,
    backgroundColor: '#0d0d0f', title: 'palmAi Space', autoHideMenuBar: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, '..', 'desktop', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  const template = [
    { label: 'palmAi Space', submenu: [
      { label: 'New Chat', accelerator: 'CmdOrCtrl+N', click: () => win.webContents.executeJavaScript("document.getElementById('newChatBtn').click()") },
      { type: 'separator' },
      { label: 'Open Website', click: () => shell.openExternal('https://palmyflask.github.io/Card-a-Rowt/') },
      { label: 'Downloads', click: () => shell.openExternal('https://palmyflask.github.io/Card-a-Rowt/download.html') },
      { type: 'separator' }, { role: 'quit' }
    ] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }] },
    { label: 'Help', submenu: [
      { label: 'Features', click: () => shell.openExternal('https://palmyflask.github.io/Card-a-Rowt/features.html') },
      { label: 'Contact', click: () => shell.openExternal('https://palmyflask.github.io/Card-a-Rowt/contact.html') },
      { label: 'GitHub Repository', click: () => shell.openExternal('https://github.com/palmyflask/Card-a-Rowt/tree/main/palmAi') }
    ] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
