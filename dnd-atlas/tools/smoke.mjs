// End-to-end smoke-проверка «Кодекса героев» через CDP (headless Edge/Chrome).
// node tools/smoke.mjs http://127.0.0.1:8123 http://127.0.0.1:9222
const [base, cdp] = process.argv.slice(2);
if (!base || !cdp) throw new Error("usage: node tools/smoke.mjs <appUrl> <cdpUrl>");

async function waitFor(fn, label, timeout = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await fn()) return; } catch { /* не готово */ }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error("Таймаут ожидания: " + label);
}

async function getPageTarget() {
  await waitFor(async () => {
    const r = await fetch(cdp + "/json/version");
    return r.ok;
  }, "CDP /json/version");
  const list = await (await fetch(cdp + "/json")).json();
  const page = list.find((t) => t.type === "page");
  if (!page) throw new Error("Нет вкладки для подключения");
  return page;
}

const page = await getPageTarget();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });

let seq = 0;
const pending = new Map();
const problems = [];
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.method === "Runtime.exceptionThrown") {
    problems.push("exception: " + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  }
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    problems.push("console.error: " + m.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
  }
  if (m.id && pending.has(m.id)) {
    const [ok, no] = pending.get(m.id);
    pending.delete(m.id);
    m.error ? no(new Error(m.error.message)) : ok(m.result);
  }
};
const call = (method, params = {}) => new Promise((ok, no) => {
  const id = ++seq;
  pending.set(id, [ok, no]);
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error("Eval: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};

const results = [];
function check(name, cond, extra) {
  results.push({ name, ok: !!cond, extra });
  if (!cond) throw new Error("ПРОВАЛ: " + name + (extra ? " — " + JSON.stringify(extra) : ""));
}

const settle = async () => {
  await waitFor(async () => (await evaluate("document.readyState === 'complete'")), "readyState");
  await new Promise((r) => setTimeout(r, 250));
};
const noOverflow = async () => {
  const o = await evaluate("({sw: document.documentElement.scrollWidth, iw: window.innerWidth})");
  return o.sw <= o.iw + 2 ? { ...o } : null;
};

try {
  await call("Page.enable");
  await call("Runtime.enable");
  await call("Log.enable");

  for (const width of [1280, 390]) {
    await call("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: width < 500 });
    await call("Page.navigate", { url: base + "/index.html" });
    await settle();
    await waitFor(async () => (await evaluate("document.querySelectorAll('.hero-card').length")) >= 4, "галерея: карточки");

    const cards = await evaluate("document.querySelectorAll('.hero-card').length");
    check(`[${width}] галерея отрисована (${cards} карточек)`, cards >= 4, { cards });
    const of1 = await noOverflow();
    check(`[${width}] нет горизонтального переполнения на галерее`, !!of1, of1);

    // Переход в карточку опубликованного персонажа
    await evaluate("document.querySelector('.hero-card').click()");
    await waitFor(async () => !!(await evaluate("document.querySelector('.sheet')")), "лист персонажа");
    const sheet = await evaluate(`({
      title: (document.querySelector('.sheet-title h1')||{}).textContent||'',
      abilities: document.querySelectorAll('.panel-abilities .ability').length,
      skills: document.querySelectorAll('.skills-table tr').length,
      panels: document.querySelectorAll('.sheet-grid .panel').length
    })`);
    check(`[${width}] лист: заголовок и блоки`, sheet.title.trim().length > 0 && sheet.abilities === 6 && sheet.skills === 18 && sheet.panels >= 8, sheet);
    const of2 = await noOverflow();
    check(`[${width}] нет переполнения на листе`, !!of2, of2);
  }

  // --- Админка: первый запуск, установка пароля ----------------------------
  await call("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("location.hash = '#/admin'");
  await settle();
  await waitFor(async () => !!(await evaluate("document.querySelector('#auth-form')")), "экран первого запуска");
  await evaluate(`(() => {
    document.querySelector('#pw').value = 'secret123';
    document.querySelector('#pw2').value = 'secret123';
    document.querySelector('#auth-form').dispatchEvent(new Event('submit', {cancelable:true, bubbles:true}));
  })()`);
  await waitFor(async () => (await evaluate("document.querySelectorAll('.admin-table tbody tr').length")) >= 5, "дашборд после входа");
  const dash = await evaluate(`({
    rows: document.querySelectorAll('.admin-table tbody tr').length,
    published: document.querySelectorAll('.status.published').length,
    actions: document.querySelectorAll('.row-actions .icon-btn').length
  })`);
  check("дашборд: строки и статусы", dash.rows >= 5 && dash.published >= 4 && dash.actions >= 12, dash);

  // --- Редактор: открыть, проверить live-пересчёт -------------------------
  await evaluate("document.querySelector('[data-action=\"edit\"]').click()");
  await waitFor(async () => !!(await evaluate("document.querySelector('.editor-page')")), "редактор");
  const editor = await evaluate(`({
    panels: document.querySelectorAll('.editor-main .panel').length,
    liveAC: (document.querySelector('[data-live="ac"]')||{}).textContent||'',
    bindings: document.querySelectorAll('[data-bind]').length,
    recommend: (document.querySelector('[data-live="hpSuggest"]')||{}).textContent||''
  })`);
  check("редактор: панели и поля на месте", editor.panels >= 6 && editor.bindings > 60 && editor.liveAC.trim().length > 0, editor);
  check("редактор: автоподсчёт хитов не пустой", Number(editor.recommend) > 0, editor);

  // Изменение характеристики пересчитывает производные значения
  const before = await evaluate("document.querySelector('[data-live=\"ac\"]').textContent");
  await evaluate(`(() => {
    const el = document.querySelector('[data-bind="stats.dex"]');
    el.value = '20';
    el.dispatchEvent(new Event('input', {bubbles:true}));
  })()`);
  const after = await evaluate(`({
    ac: document.querySelector('[data-live="ac"]').textContent,
    mod: document.querySelector('[data-live="mod.dex"]').textContent
  })`);
  check("автопересчёт: рост Ловкости меняет КД и модификатор", after.ac !== before && after.mod.indexOf("+5") === 0, { before, after });

  // --- Публичный режим после выхода ---------------------------------------
  await evaluate("location.hash = '#/'");
  await settle();
  await waitFor(async () => (await evaluate("document.querySelectorAll('.hero-card').length")) >= 4, "возврат в галерею");
  check("возврат в публичный режим", true);

  if (problems.length) throw new Error("Ошибки в консоли:\n" + problems.join("\n"));
  console.log("\nВсе проверки пройдены:");
  for (const r of results) console.log("  ✔ " + r.name);
  console.log("\nКонсольных ошибок нет.");
} finally {
  try { await call("Page.close"); } catch { /* ignore */ }
  ws.close();
}