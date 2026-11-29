"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = (file) =>
  fs.readFileSync(path.join(__dirname, "..", file), "utf8");

test("admin visual system keeps its brand tokens and consistent focus treatment", () => {
  const css = read("assets/homs-admin.css");
  assert.match(css, /--ht-navy:\s*#071d2d/i);
  assert.match(css, /--ht-blue:\s*#2563eb/i);
  assert.match(css, /--ht-shadow-card:/);
  assert.match(css, /--ht-focus:/);
  assert.match(
    css,
    /#dashboard input:focus[\s\S]*?box-shadow:var\(--ht-focus\)/,
  );
});

test("admin layout has desktop and small-screen responsive safeguards", () => {
  const css = read("assets/homs-admin.css");
  assert.match(css, /@media\s*\(max-width:\s*900px\)/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(max-width:\s*420px\)/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /#dashboard \.orders-toolbar/);
  assert.match(css, /#dashboard \.order-card/);
});

test("admin page references the current stylesheet version", () => {
  const html = read("admin/legacy.html");
  assert.match(html, /homs-admin\.css\?v=[^"]+/);
});

test("orders and inkoop workspace keeps mobile actions accessible", () => {
  const css = read("assets/homs-admin.css");
  assert.match(
    css,
    /#page-buyback-orders \.ht-inkoop-detail-foot\s*\{[\s\S]*?position:\s*sticky/,
  );
  assert.match(css, /#page-buyback-orders \.ht-inkoop-toolbar/);
  assert.match(css, /#page-phone-orders \.ht-phone-status-chip\.is-shipped/);
  assert.match(
    css,
    /@media\s*\(max-width:\s*560px\)[\s\S]*?#page-phone-orders \.ht-phone-sale-head\{display:none\}/,
  );
  assert.match(css, /env\(safe-area-inset-bottom\)/);
});

test("admin HTML uses matching versioned CSS and JavaScript assets", () => {
  const html = read("admin/legacy.html");
  assert.match(html, /homs-admin\.css\?v=[^"]+/);
  assert.match(html, /homs-admin\.js\?v=[^"]+/);
});

test("admin login and dashboard expose keyboard and assistive-technology labels", () => {
  const html = read("admin/legacy.html");
  const css = read("assets/homs-admin.css");
  assert.match(html, /class="ht-admin-skip-link" href="#dashboard"/);
  assert.match(html, /id="dashboard"[^>]*role="main"[^>]*tabindex="-1"/);
  assert.match(html, /<label for="username">/);
  assert.match(html, /<label for="password">/);
  assert.match(
    html,
    /id="loginStatus"[^>]*role="status"[^>]*aria-live="polite"/,
  );
  assert.match(css, /\.ht-admin-skip-link:focus/);
});

test("admin JavaScript has no duplicate top-level function declarations", () => {
  const js = read("assets/homs-admin.js");
  const names = [
    ...js.matchAll(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm),
  ].map((match) => match[1]);
  assert.equal(
    new Set(names).size,
    names.length,
    "duplicate top-level function declaration detected",
  );
});

test("admin stylesheet has balanced rule braces", () => {
  const css = read("assets/homs-admin.css");
  let depth = 0;
  for (const char of css) {
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    assert.ok(depth >= 0, "unexpected closing brace in stylesheet");
  }
  assert.equal(depth, 0, "unclosed CSS rule");
});

test("admin navigation announces the currently selected page", () => {
  const js = read("assets/homs-admin.js");
  assert.match(js, /b\.setAttribute\("aria-current","page"\)/);
  assert.match(js, /b\.removeAttribute\("aria-current"\)/);
});

test("unified orders workspace is built once and reuses existing order sections", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function setupUnifiedOrdersAdmin(){");
  const end = js.indexOf("\nfunction setupOrdersSubmenu()", start);
  assert.ok(
    start >= 0 && end > start,
    "unified orders setup function should exist",
  );
  const setup = js.slice(start, end);
  assert.match(
    setup,
    /if\(document\.getElementById\("page-all-orders"\)\)return/,
  );
  assert.match(setup, /parent\.id="page-all-orders"/);
  assert.match(setup, /host\.appendChild\(section\)/);
  assert.match(setup, /if\(!hasPermission\(item\.permission\)\)/);
  assert.match(setup, /setupOrdersSubmenu\(\)/);
});

test("order submenu only exposes categories allowed by the current administrator", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function setupOrdersSubmenu(){");
  const end = js.indexOf("\nfunction toggleOrdersMenu()", start);
  assert.ok(
    start >= 0 && end > start,
    "order submenu setup function should exist",
  );
  const setup = js.slice(start, end);
  assert.match(setup, /unifiedOrderCategories\.forEach\(item=>\{/);
  assert.match(setup, /if\(!hasPermission\(item\.permission\)\)return/);
  assert.match(setup, /button\.dataset\.orderSubpage=item\.key/);
});

test("every admin navigation destination is backed by a page or a generated workspace", () => {
  const html = read("admin/legacy.html");
  const js = read("assets/homs-admin.js");
  const destinations = [...html.matchAll(/data-page="([^"]+)"/g)].map(
    (match) => match[1],
  );
  const pageIds = new Set(
    [...html.matchAll(/id="page-([^"]+)"/g)].map((match) => match[1]),
  );
  const dynamicallyGenerated = new Set(["all-orders"]);
  const missing = [...new Set(destinations)].filter(
    (page) => !pageIds.has(page) && !dynamicallyGenerated.has(page),
  );
  assert.deepEqual(missing, []);
  assert.match(js, /parent\.id="page-all-orders"/);
});

test("CI workflow runs syntax, admin asset, local asset and test checks", () => {
  const workflow = read(".github/workflows/homs-tech-tests.yml");
  assert.match(workflow, /work\/homs-tech-code-cleanup-professional/);
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /timeout-minutes:\s*15/);
  assert.match(workflow, /node --check/);
  assert.match(workflow, /scripts\/check-admin-inline\.js/);
  assert.match(workflow, /scripts\/check-local-assets\.js/);
  assert.match(workflow, /npm test/);
});

test("invoice workspace keeps accessible fields, live totals and responsive structure", () => {
  const html = read("admin/legacy.html");
  const css = read("assets/homs-admin.css");
  const js = read("assets/homs-admin.js");
  assert.match(html, /id="page-invoices"[^>]*data-permission="site\.save"/);
  assert.match(html, /for="invCustomerName"/);
  assert.match(html, /for="invCustomerEmail"/);
  assert.match(html, /id="invoiceFormStatus"[^>]*aria-live="polite"/);
  assert.match(html, /class="ht-invoice-lines-table"/);
  assert.match(html, /id="invoiceList" aria-live="polite"/);
  assert.match(css, /\.ht-invoice-form-grid/);
  assert.match(css, /\.ht-invoice-table-wrap/);
  assert.match(css, /@media\(max-width:480px\)/);
  assert.match(js, /function invoiceValidateLines\(/);
  assert.match(js, /function invoiceRoundMoney\(/);
  assert.match(js, /async function sendInvoiceTest\(id,button\)/);
  assert.match(js, /if\(opened\)\{opened\.opener=null;\}/);
});

test("invoice draft validation rejects unsupported VAT and invalid quantities", () => {
  const js = read("assets/homs-admin.js");
  assert.match(js, /!\[0,9,21\]\.includes\(line\.vatRate\)/);
  assert.match(js, /!Number\.isInteger\(line\.quantity\)/);
  assert.match(js, /line\.quantity<1\|\|line\.quantity>999/);
  assert.match(js, /line\.unitPrice<0\|\|line\.unitPrice>1000000/);
});

test("invoice calculations round each line and total to two decimal places", () => {
  const js = read("assets/homs-admin.js");
  assert.match(js, /Math\.round\(\(number\+Number\.EPSILON\)\*100\)\/100/);
  assert.match(
    js,
    /lineVat=invoiceRoundMoney\(lineSubtotal\*line\.vatRate\/100\)/,
  );
});

test("inventory workspace is permission-gated and wired to the admin navigation", () => {
  const html = read("admin/legacy.html");
  const js = read("assets/homs-admin.js");
  const css = read("assets/homs-admin.css");
  assert.match(html, /data-page="inventory"\s+data-permission="site\.save"/);
  assert.match(html, /id="page-inventory"\s+data-permission="site\.save"/);
  assert.match(html, /id="inventoryItems"/);
  assert.match(html, /id="inventoryMovementForm"/);
  assert.match(html, /id="inventoryMovements"/);
  assert.match(js, /inventory:"site\.save"/);
  assert.match(js, /if\(page==="inventory"\)loadInventory\(\)/);
  assert.match(js, /async function loadInventory\(/);
  assert.match(js, /async function saveInventoryMovement\(/);
  assert.match(css, /\.ht-inventory-summary/);
  assert.match(css, /\.ht-inventory-history-table/);
  assert.match(css, /@media\(max-width:480px\)/);
});

test("inventory UI supports search, low-stock filters and signed corrections", () => {
  const html = read("admin/legacy.html");
  const js = read("assets/homs-admin.js");
  assert.match(html, /id="inventorySearch"/);
  assert.match(html, /id="inventoryStockFilter"/);
  assert.match(html, /value="correction"/);
  assert.match(js, /stockFilter==="low"/);
  assert.match(js, /type==="correction"/);
  assert.match(js, /movementType:type,quantity,note,reference/);
});

test("inventory movements have a persistent audit table and automatic payment integration", () => {
  const schema = read("utils/database-schema.js");
  const paidInventory = read("utils/paid-order-inventory.js");
  const routes = read("routes/admin-inventory.js");
  assert.match(schema, /CREATE TABLE IF NOT EXISTS inventory_movements/);
  assert.match(schema, /movement_type TEXT NOT NULL CHECK/);
  assert.match(schema, /stock_before INTEGER NOT NULL/);
  assert.match(schema, /stock_after INTEGER NOT NULL/);
  assert.match(paidInventory, /INSERT INTO inventory_movements/);
  assert.match(paidInventory, /'webshop_sale'/);
  assert.match(
    routes,
    /data->'phones' AS phones, data->'shopProducts' AS shop_products FROM site_settings WHERE id=1 FOR UPDATE/,
  );
  assert.match(routes, /INSERT INTO inventory_movements/);
  assert.match(routes, /stockAfter < 0/);
});

test("admin save operation remains bound to the page where it started", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("async function save(isAuto=false){");
  const end = js.indexOf(
    "\n/* ---------------- SEARCH + ADMIN USERS ---------------- */",
    start,
  );
  assert.ok(start >= 0 && end > start, "save function should exist");
  const save = js.slice(start, end);
  assert.match(save, /const savePage=currentPage/);
  assert.match(save, /saveHeaders\["X-Homs-Admin-Section"\]=savePage/);
  assert.match(save, /if\(currentPage===savePage\)\{/);
});

test("live chat polling stops when the administrator leaves the live chat page", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function showPage(page){");
  const end = js.indexOf(
    "\n/* ---------------- LOGIN ---------------- */",
    start,
  );
  assert.ok(start >= 0 && end > start, "showPage function should exist");
  const showPage = js.slice(start, end);
  assert.match(
    showPage,
    /currentPage==="live-chat"&&page!=="live-chat"\)stopLiveChatPolling\(\)/,
  );
  const stopPolling = js.slice(
    js.indexOf("function stopLiveChatPolling()"),
    js.indexOf("function startLiveChatPolling()"),
  );
  assert.match(stopPolling, /clearInterval\(liveChatRefreshTimer\)/);
  assert.match(stopPolling, /liveChatRefreshTimer=null/);
});

test("custom phone option image reader releases handlers after upload", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function handleCustomOptionImage(");
  const end = js.indexOf("\nfunction handlePhoneImage", start);
  assert.ok(start >= 0 && end > start);
  const handler = js.slice(start, end);
  assert.match(handler, /reader\.onload=null/);
  assert.match(handler, /reader\.onerror=null/);
  assert.match(handler, /reader\.onabort=null/);
  assert.match(handler, /input\.value=''/);
});

test("phone setup wizard image reader releases handlers after upload", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function phoneWizardUpload(event");
  const end = js.indexOf("\nfunction phoneWizardSetList", start);
  assert.ok(start >= 0 && end > start);
  const handler = js.slice(start, end);
  assert.match(handler, /reader\.onload=null/);
  assert.match(handler, /reader\.onerror=null/);
  assert.match(handler, /reader\.onabort=null/);
  assert.match(handler, /input\.value=""/);
});

test("bulk color image upload releases FileReader handlers and file input", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function phoneBulkHandleColorImage(");
  const end = js.indexOf("\nfunction phoneBulkRemoveColorImage", start);
  assert.ok(start >= 0 && end > start);
  const handler = js.slice(start, end);
  assert.match(handler, /reader\.onload=null/);
  assert.match(handler, /reader\.onerror=null/);
  assert.match(handler, /reader\.onabort=null/);
  assert.match(handler, /input\.value=''/);
});

test("phone folder image upload releases FileReader handlers and file input", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function handlePhoneFolderImage(");
  const end = js.indexOf("\nfunction addPhoneInFolder", start);
  assert.ok(start >= 0 && end > start);
  const handler = js.slice(start, end);
  assert.match(handler, /reader\.onload=null/);
  assert.match(handler, /reader\.onerror=null/);
  assert.match(handler, /reader\.onabort=null/);
  assert.match(handler, /input\.value=''/);
});

test("remaining admin image uploads release FileReader handlers and file inputs", () => {
  const js = read("assets/homs-admin.js");
  const handlers = [
    ["handleGlobalConditionOverviewImage", "renderGlobalConditionDetails"],
    ["handleCategoryImage", "addDeviceCategory"],
    ["handleRepairImage", "addRepairCoverageArea"],
    ["handleBuybackBrandImage", "handleBuybackImageForModel"],
    ["handleBuybackImageForModel", "addBuybackPhone"],
    ["handleBuybackImage", "orderSearchText"],
  ];
  for (const [name, nextName] of handlers) {
    const start = js.indexOf("function " + name + "(");
    const end = js.indexOf(
      nextName.startsWith("/*") ? nextName : "function " + nextName,
      start + 1,
    );
    assert.ok(start >= 0 && end > start, name + " should exist");
    const handler = js.slice(start, end);
    assert.match(handler, /\.onload=null/);
    assert.match(handler, /\.onerror=null/);
    assert.match(handler, /\.onabort=null/);
    assert.match(handler, /input\.value=/);
    assert.match(handler, /readAsDataURL/);
  }
});

test("phone image readers release handlers and file references after completion", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function handlePhoneImage(event,i,j){");
  const end = js.indexOf("\nfunction removePhoneImage", start);
  assert.ok(
    start >= 0 && end > start,
    "phone image upload handler should exist",
  );
  const handler = js.slice(start, end);
  assert.match(handler, /reader\.onload=null/);
  assert.match(handler, /reader\.onerror=null/);
  assert.match(handler, /reader\.onabort=null/);
  assert.match(handler, /input\.value=''/);
  assert.match(
    handler,
    /try\{reader\.readAsDataURL\(file\);\}catch\(error\)\{finish\(error\);\}/,
  );
});

test("battery option image readers release handlers even when the option is no longer available", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf(
    "function handleBatteryOptionImage(event, phoneIndex, optionIndex){",
  );
  const end = js.indexOf("\nfunction removeBatteryOptionImage", start);
  assert.ok(
    start >= 0 && end > start,
    "battery option image upload handler should exist",
  );
  const handler = js.slice(start, end);
  assert.match(handler, /reader\.onload=null/);
  assert.match(handler, /reader\.onerror=null/);
  assert.match(handler, /reader\.onabort=null/);
  assert.match(handler, /input\.value=""/);
  assert.match(handler, /if\(!option\)return/);
  assert.match(
    handler,
    /try\{reader\.readAsDataURL\(file\);\}catch\(error\)\{finish\(error\);\}/,
  );
});

test("phone save clones only the phone catalog and deep-clones only the edited product", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf('const payload=savePage==="buyback"');
  const end = js.indexOf('if(savePage==="phones"){', start);
  assert.ok(start >= 0 && end > start);
  const payload = js.slice(start, end);
  assert.match(payload, /savePage===\"phones\"/);
  assert.match(
    payload,
    /JSON\.parse\(JSON\.stringify\(data\.phones\|\|\[\]\)\)/,
  );
  assert.match(
    payload,
    /map\(\(phone,index\)=>index===selectedPhoneIndex\?JSON\.parse\(JSON\.stringify\(phone\)\):phone\)/,
  );
  const phoneBranch = payload.slice(
    payload.indexOf(': savePage==="phones"'),
    payload.indexOf(": JSON.parse(JSON.stringify(data))"),
  );
  assert.ok(phoneBranch.length > 0);
  assert.doesNotMatch(phoneBranch, /JSON\.parse\(JSON\.stringify\(data\)\)/);
  assert.match(phoneBranch, /sharedData/);
  const saveStart = js.indexOf("async function save(isAuto=false){");
  const saveEnd = js.indexOf(
    "/* ---------------- SEARCH + ADMIN USERS ---------------- */",
    saveStart,
  );
  const save = js.slice(saveStart, saveEnd);
  assert.ok(save.includes('adminSharedDirtyFields.has("phoneFolders")'));
  assert.ok(
    save.includes('adminSharedDirtyFields.has("globalConditionDetails")'),
  );
  assert.ok(
    save.includes('adminSharedDirtyFields.has("globalConditionOverviewImage")'),
  );
});

test("full phone catalog save preserves photos from a compact SQL projection and avoids returning the catalog", () => {
  const server = read("server.js");
  const start = server.indexOf("if (isPhoneCatalogPatch) {");
  const end = server.indexOf("// Save only the buyback catalog keys", start);
  assert.ok(start >= 0 && end > start);
  const handler = server.slice(start, end);
  assert.match(handler, /jsonb_build_object/);
  for (const field of [
    "images",
    "colorImages",
    "colorGalleryImages",
    "colorGallery",
    "galleryImages",
    "variantImages",
  ]) {
    assert.match(handler, new RegExp("'" + field + "'"));
  }
  assert.match(handler, /preserveExistingCatalogPhotos/);
  assert.match(handler, /RETURNING id/);
  assert.doesNotMatch(handler, /RETURNING data->'phones'/);
  assert.match(handler, /return res\.json\(\{ success: true \}\)/);
  assert.doesNotMatch(handler, /return res\.json\(\{ success: true, phones:/);
  assert.match(handler, /phoneSharedJson/);
  assert.match(handler, /\|\| \$2::jsonb/);
});

test("single-phone save reads and returns only the selected phone instead of the full image catalog", () => {
  const source = read("server.js");
  const start = source.indexOf("const isSinglePhonePatch");
  const end = source.indexOf("const isPhoneCatalogPatch", start);
  assert.ok(start >= 0 && end > start, "single-phone patch route should exist");
  const patch = source.slice(start, end);
  assert.match(patch, /jsonb_array_length\(COALESCE\(data->'phones'/);
  assert.match(patch, /data->'phones'->\(\$1::int\) AS phone/);
  assert.match(patch, /ARRAY\['phones', \$2::text\]/);
  assert.match(patch, /RETURNING data->'phones'->\(\$2::int\) AS phone/);
  assert.doesNotMatch(patch, /SELECT data->'phones' AS phones/);
  assert.doesNotMatch(patch, /RETURNING data->'phones' AS phones/);
  assert.match(patch, /phoneSharedJson/);
  assert.match(patch, /\|\| \$3::jsonb/);
});

test("Shop catalog save clones only Shop products instead of the full admin data object", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("async function save(isAuto=false){");
  const end = js.indexOf(
    "\n/* ---------------- SEARCH + ADMIN USERS ---------------- */",
    start,
  );
  assert.ok(start >= 0 && end > start, "save function should exist");
  const save = js.slice(start, end);
  assert.match(
    save,
    /savePage==="shop"\s*\?\s*\{\s*shopProducts:\s*JSON\.parse\(JSON\.stringify\(data\.shopProducts\|\|\[\]\)\)\s*\}/,
  );
  assert.match(
    save,
    /else if\(savePage==="shop"\)\{[\s\S]*?payload\.shopProducts=await compressShopCatalogPhotos/,
  );
});

test("phone and Shop image compression release temporary browser image and canvas resources", () => {
  const js = read("assets/homs-admin.js");
  for (const name of ["compressPhonePhotoData", "compressShopPhotoData"]) {
    const start = js.indexOf("function " + name + "(");
    const end = js.indexOf("\n}", start) + 2;
    assert.ok(start >= 0 && end > start, name + " should exist");
    const helper = js.slice(start, end);
    assert.match(helper, /img\.onload=null/);
    assert.match(helper, /img\.onerror=null/);
    assert.match(helper, /img\.removeAttribute\("src"\)/);
    assert.match(helper, /canvas\.width=0/);
    assert.match(helper, /canvas\.height=0/);
  }
});

test("Shop image upload releases FileReader handlers and selected file after reading", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf(
    "function shopProductImageUpload(event,index,slot){",
  );
  const end = js.indexOf("\nfunction renderShopProductsAdmin(){", start);
  assert.ok(
    start >= 0 && end > start,
    "Shop image upload handler should exist",
  );
  const handler = js.slice(start, end);
  assert.match(handler, /reader\.onload=null/);
  assert.match(handler, /reader\.onerror=null/);
  assert.match(handler, /input\.value=""/);
  assert.match(handler, /const imageData=String\(reader\.result\|\|""\)/);
  assert.match(
    handler,
    /shopImageUploadsPending=Math\.max\(0,shopImageUploadsPending-1\)/,
  );
});

test("email attachment preview object URLs are revoked before rerender and on page exit", () => {
  const js = read("assets/homs-admin.js");
  assert.match(js, /adminEmailPreviewUrls=\[\]/);
  const releaseStart = js.indexOf("function releaseEmailPreviewUrls(){");
  const renderStart = js.indexOf("function renderEmailFiles(){", releaseStart);
  const renderEnd = js.indexOf("\nfunction removeEmailFile(", renderStart);
  assert.ok(
    releaseStart >= 0 && renderStart > releaseStart && renderEnd > renderStart,
  );
  const release = js.slice(releaseStart, renderStart);
  const render = js.slice(renderStart, renderEnd);
  assert.match(release, /URL\.revokeObjectURL\(url\)/);
  assert.match(release, /adminEmailPreviewUrls=\[\]/);
  assert.match(render, /releaseEmailPreviewUrls\(\)/);
  assert.match(render, /adminEmailPreviewUrls\.push\(url\)/);
  assert.match(
    js,
    /window\.addEventListener\("pagehide",releaseEmailPreviewUrls\)/,
  );
});

test("email attachment FileReader handlers are released after conversion", () => {
  const js = read("assets/homs-admin.js");
  const start = js.indexOf("function emailFileToBase64(file){");
  const end = js.indexOf("\n}", start) + 2;
  assert.ok(start >= 0 && end > start, "email FileReader helper should exist");
  const helper = js.slice(start, end);
  assert.match(helper, /reader\.onload=null/);
  assert.match(helper, /reader\.onerror=null/);
  assert.match(helper, /const result=String\(reader\.result\|\|""\)/);
  assert.match(helper, /result\.slice\(separator\+1\)/);
  assert.match(helper, /reader\.readAsDataURL\(file\)/);
});

test("repair request photos are lazy-loaded and decoded asynchronously", () => {
  const js = read("assets/homs-admin.js");
  const css = read("assets/homs-admin.css");
  const start = js.indexOf("function renderRepairRequests(){");
  const end = js.indexOf("\nfunction setRepairQuickReply", start);
  assert.ok(start >= 0 && end > start, "repair request renderer should exist");
  const renderer = js.slice(start, end);
  assert.match(renderer, /loading="lazy"/);
  assert.match(renderer, /decoding="async"/);
  assert.match(renderer, /rel="noopener noreferrer"/);
  assert.match(
    css,
    /\.repair-request-details\[hidden\]\{display:none!important\}/,
  );
});
