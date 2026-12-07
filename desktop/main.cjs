const { app, BrowserWindow, net, protocol } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const origin = 'blockdash://game';
const assets = path.join(__dirname, '..', 'dist');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([
  { scheme: 'blockdash', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

app.whenReady().then(() => {
  protocol.handle('blockdash', request => {
    const url = new URL(request.url);
    if (url.host !== 'game') return new Response(null, { status: 404 });

    const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = path.resolve(assets, relative);
    if (!file.startsWith(assets + path.sep)) return new Response(null, { status: 404 });
    return net.fetch(pathToFileURL(file).href);
  });

  const window = new BrowserWindow({
    title: 'BLOCKDASH',
    width: 1280,
    height: 760,
    minWidth: 760,
    minHeight: 400,
    backgroundColor: '#090b10',
    autoHideMenuBar: true,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  window.removeMenu();
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.loadURL(origin + '/');
});

app.on('window-all-closed', () => app.quit());
