const { app, BrowserWindow, WebContentsView, ipcMain, Menu, session } = require('electron');
const path = require('node:path');
const createStore = require('./store');
const { toUrl, isWeb } = require('./url');

const TOP = 84, ROW = 32;
let win, store, activeId, nextId = 1, rows = 0;
const tabs = new Map();
const active = () => tabs.get(activeId);
const wc = () => active().view.webContents;

function layout() {
  const [width, height] = win.getContentSize();
  const y = TOP + rows * ROW; // подсказки сдвигают страницу вниз
  for (const [id, t] of tabs) {
    t.view.setBounds({ x: 0, y, width, height: Math.max(0, height - y) });
    t.view.setVisible(id === activeId && !t.error && t.url !== '');
  }
}

function update() {
  if (win.isDestroyed()) return;
  layout();
  const t = active(), h = t.view.webContents.navigationHistory;
  win.webContents.send('state', {
    tabs: [...tabs].map(([id, x]) => ({ id, title: x.title, loading: x.loading })),
    activeId, url: t.url, error: t.error,
    canBack: h.canGoBack(), canForward: h.canGoForward(),
    bookmarked: store.data.bookmarks.some((b) => b.url === t.url),
    bookmarks: store.data.bookmarks.slice(0, 20), recent: store.data.history.slice(0, 20),
  });
}

function load(t, url) {
  t.url = url; t.error = null;
  t.view.webContents.loadURL(url).catch(() => {}); // ошибки ловит did-fail-load
  update();
}

function newTab(url) {
  const view = new WebContentsView({
    webPreferences: { partition: 'persist:web', sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const id = nextId++, t = { view, url: '', title: 'Новая вкладка', loading: false, error: null };
  const c = view.webContents;
  tabs.set(id, t);
  activeId = id;
  view.setBackgroundColor('#ffffff');
  win.contentView.addChildView(view);

  c.on('did-start-loading', () => { t.loading = true; update(); });
  c.on('did-stop-loading', () => { t.loading = false; update(); });
  c.on('did-start-navigation', (e) => {
    if (e.isMainFrame && !e.isSameDocument) { t.url = e.url; t.error = null; update(); }
  });
  const visited = (url) => { t.url = url; if (isWeb(url)) store.visit(url, c.getTitle() || url); update(); };
  c.on('did-navigate', (_e, url) => visited(url));
  c.on('did-navigate-in-page', (_e, url, main) => { if (main) visited(url); });
  c.on('page-title-updated', (_e, title) => { t.title = title; store.retitle(t.url, title); update(); });
  c.on('did-fail-load', (_e, code, desc, url, main) => {
    if (!main || code === -3) return; // -3: загрузку отменили
    Object.assign(t, { url, title: 'Ошибка загрузки', error: `${desc} (${code})` });
    update();
  });
  c.on('render-process-gone', (_e, d) => { t.error = 'Процесс страницы завершился: ' + d.reason; update(); });
  const guard = (e) => { if (!isWeb(e.url)) e.preventDefault(); };
  c.on('will-navigate', guard);
  c.on('will-redirect', guard);
  c.setWindowOpenHandler(({ url: u }) => {
    if (isWeb(u)) setImmediate(() => newTab(u));
    return { action: 'deny' };
  });

  if (url) load(t, url); else { update(); focusAddress(); }
}

function focusAddress() {
  win.webContents.focus();
  win.webContents.send('focus-address');
}

function closeTab(id) {
  const t = tabs.get(id);
  if (!t) return;
  const ids = [...tabs.keys()], i = ids.indexOf(id);
  tabs.delete(id);
  win.contentView.removeChildView(t.view);
  t.view.webContents.close();
  if (!tabs.size) return newTab();
  if (id === activeId) activeId = ids[i + 1] ?? ids[i - 1];
  update();
}

const actions = {
  ready: () => (tabs.size ? update() : newTab()),
  new: () => newTab(),
  close: (id) => closeTab(id ?? activeId),
  switch: (id) => { if (tabs.has(id)) { activeId = id; update(); } },
  next: () => { const ids = [...tabs.keys()]; actions.switch(ids[(ids.indexOf(activeId) + 1) % ids.length]); },
  go: (text) => { const u = toUrl(text); if (u) { load(active(), u); wc().focus(); } },
  back: () => wc().navigationHistory.goBack(),
  forward: () => wc().navigationHistory.goForward(),
  reload: () => { const t = active(); if (t.error) load(t, t.url); else if (t.url) wc().reload(); },
  bookmark: () => { const t = active(); if (t.url && !t.error) { store.toggleBookmark(t.url, t.title); update(); } },
  clearHistory: () => { store.clearHistory(); update(); },
  rows: (n) => { rows = Math.min(6, Math.max(0, n | 0)); layout(); },
};

app.whenReady().then(() => {
  store = createStore(path.join(app.getPath('userData'), 'data.json'));
  const web = session.fromPartition('persist:web');
  web.setPermissionRequestHandler((_c, _p, done) => done(false));
  web.setPermissionCheckHandler(() => false);

  win = new BrowserWindow({
    width: 1200, height: 800, minWidth: 600, minHeight: 400, backgroundColor: '#1b1d23',
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, '../preload.js'), sandbox: true },
  });
  const key = (accelerator, click) => ({ label: accelerator, accelerator, click });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'editMenu' },
    { label: 'Браузер', submenu: [
      key('CmdOrCtrl+T', () => actions.new()), key('CmdOrCtrl+W', () => actions.close()),
      key('CmdOrCtrl+L', focusAddress), key('CmdOrCtrl+R', () => actions.reload()),
      key('CmdOrCtrl+D', () => actions.bookmark()), key('Ctrl+Tab', () => actions.next()),
      key('Alt+Left', () => actions.back()), key('Alt+Right', () => actions.forward()),
    ] },
  ]));
  win.setMenuBarVisibility(false);

  const mine = (e) => e.sender === win.webContents;
  ipcMain.on('action', (e, name, arg) => { if (mine(e) && Object.hasOwn(actions, name)) actions[name](arg); });
  ipcMain.handle('suggest', (e, q) => (mine(e) ? store.suggest(q) : []));
  win.on('resize', layout);
  win.loadFile(path.join(__dirname, '../renderer/index.html'));
});
app.on('before-quit', () => store?.flush());
app.on('window-all-closed', () => app.quit());
