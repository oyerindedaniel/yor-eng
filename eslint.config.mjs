const { dirname } = require("path");
const { fileURLToPath } = require("url");
const rootDir = dirname(fileURLToPath(import.meta.url));

module.exports = [
  ...require("eslint-config-next/core-web-vitals"),
  ...require("eslint-config-next/typescript"),
  { ignores: [".next/**", "node_modules/**"] },
];
