const { contextBridge } = require('electron');
let version = '1.0.0';
try { version = require('../package.json').version || version; } catch (e) {}
contextBridge.exposeInMainWorld('palmDesktop', { platform: process.platform, version: version });
