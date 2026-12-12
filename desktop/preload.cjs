const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('radiowiki', { desktop: true });
