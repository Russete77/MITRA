// ============================================================================
// MITRA App — Metro Bundler Config (monorepo support)
// ============================================================================
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "..");

const config = getDefaultConfig(projectRoot);

// Monorepo: resolve packages do workspace
config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

// Evitar duplicatas de pacotes
config.resolver.disableHierarchicalLookup = true;

module.exports = config;
