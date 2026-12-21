// Card-a-Rowt desktop entry point (Electron).
// Serves the web app on a local ephemeral port so ES modules load,
// then opens it in a desktop window. Packaged by electron-builder
// into Windows .exe, macOS .dmg/.zip and Linux AppImage/.deb/.tar.gz.
const { app, BrowserWindow, shell } = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

async function createWindow() {
  const serverModule = await import(pathToFileURL(path.join(__dirname, "..", "src", "server.js")).href);
  const server = serverModule.createCardServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const win = new BrowserWindow({
    width: 1100,
    height: 820,
    title: "Card-a-Rowt",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  await win.loadURL("http://127.0.0.1:" + port + "/");
  win.on("closed", () => server.close());
}

app.whenReady().then(createWindow);
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
