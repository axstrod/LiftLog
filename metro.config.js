// Learn more https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web loads a WebAssembly build of SQLite.
config.resolver.assetExts.push('wasm');
// The coach server is a separate Node package; keep Metro out of it.
const serverDir = new RegExp(`^${path.resolve(__dirname, 'server').replace(/[/\\]/g, '[/\\\\]')}[/\\\\].*`);
config.resolver.blockList = [serverDir];
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  // SharedArrayBuffer (used by expo-sqlite web) needs cross-origin isolation.
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
