"use strict";

// Source-level tests inspect the HTTP layer as text. The routes used to live in
// server.js; several groups now live in their own route modules, so these
// tests read server.js together with those modules.
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const SERVER_SOURCE_FILES = [
  "server.js",
  "routes/admin-session.js",
  "routes/public-catalog.js",
  "routes/site-settings.js",
];

function readServerSource() {
  return SERVER_SOURCE_FILES.map((file) =>
    fs.readFileSync(path.join(root, file), "utf8"),
  ).join("\n");
}

module.exports = { readServerSource, SERVER_SOURCE_FILES };
