// Janela do programa PokéDex Clã (Electron). Carrega o index.html local — funciona offline.
const { app, BrowserWindow, ipcMain, clipboard, shell, Menu } = require("electron");
const path = require("path");

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: "PokéDex Clã",
    backgroundColor: "#12141a",
    icon: path.join(__dirname, "sprites", "25.png"),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, "index.html"));
  // Links externos abrem no navegador padrão, nunca dentro do programa.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith("file:")) { e.preventDefault(); shell.openExternal(url); }
  });
}

Menu.setApplicationMenu(null);
ipcMain.handle("copy", (_e, text) => clipboard.writeText(String(text)));
app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
