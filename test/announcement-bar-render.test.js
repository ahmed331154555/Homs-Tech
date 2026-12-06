"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { renderAnnouncementBar } = require("../utils/announcement-bar-render");
const {
  normalizeAnnouncementBarSettings,
} = require("../routes/announcement-bars");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

test("home top bar is rendered with admin settings", () => {
  const settings = normalizeAnnouncementBarSettings({
    messages: ["Hallo <b>", "Tweede"],
    background: "#262c31",
    height: 39,
  });
  const out = renderAnnouncementBar(html, settings);
  assert.match(out, /Hallo &lt;b&gt;/);
  assert.match(out, /height:39px!important/);
  assert.match(out, /background:#262c31/);
  assert.match(out, /window\.__homsBarSettings=/);
  assert.doesNotMatch(out, /Betaalbare prijzen<\/span><\/div><\/div><\/div>/);
});

test("disabled home top bar is removed", () => {
  const settings = normalizeAnnouncementBarSettings({ enabled: false });
  const out = renderAnnouncementBar(html, settings);
  assert.doesNotMatch(out, /id="homeTopBar"/);
});
