const { app, BrowserWindow } = require('electron');
const path = require('path');
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1366, height: 820, backgroundColor: '#171a1f', autoHideMenuBar: true, title: 'مخطط الأراضي' });
  w.loadFile(path.join(__dirname, 'assets', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
