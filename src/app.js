{
  "name": "card-a-rowt",
  "version": "0.2.0",
  "private": true,
  "description": "Card-a-Rowt - the Rowdy card app by Jayden Imel.",
  "author": "Jayden Imel <palmyflask@outlook.com>",
  "type": "module",
  "main": "electron/main.cjs",
  "scripts": {
    "start": "node src/server.js",
    "desktop": "electron .",
    "test": "node --test",
    "dist": "electron-builder",
    "dist:win": "electron-builder --win",
    "dist:mac": "electron-builder --mac",
    "dist:linux": "electron-builder --linux"
  },
  "devDependencies": {
    "electron": "^33.2.0",
    "electron-builder": "^25.1.8"
  },
  "build": {
    "appId": "com.jaydenimel.cardarowt",
    "productName": "Card-a-Rowt",
    "files": ["public/**", "src/**", "electron/**", "package.json"],
    "directories": { "output": "dist" },
    "win": { "target": ["nsis", "portable"], "artifactName": "Card-a-Rowt-Setup-${version}-${arch}.${ext}" },
    "nsis": { "oneClick": false, "allowToChangeInstallationDirectory": true },
    "mac": { "target": ["dmg", "zip"], "category": "public.app-category.games", "artifactName": "Card-a-Rowt-${version}-mac-${arch}.${ext}" },
    "linux": { "target": ["AppImage", "deb", "tar.gz"], "category": "Game", "artifactName": "Card-a-Rowt-${version}-linux-${arch}.${ext}" }
  },
  "engines": { "node": ">=18" }
}
