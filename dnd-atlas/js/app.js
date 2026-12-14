/*
 * app.js — каркас приложения: роутер, шапка, экраны авторизации,
 * диалог импорта JSON, предпросмотр из админки.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const ui = Codex.ui;
  const auth = Codex.auth;
  const state = Codex.state;
  const esc = ui.esc;

  let pendingAuthRoute = null;

  // --- Инициализация ------------------------------------------------------
  function init() {
    state.seedIfEmpty();
    renderHeader();
    window.addEventListener("hashchange", route);
    if (!location.hash) location.hash = "#/";
    route();
    if (state.isMemoryMode()) {
      ui.toast("Хранилище браузера недоступно — данные будут жить только до перезагрузки", "error");
    }
  }

  function renderHeader() {
    const header = document.getElementById("site-header");
    if (!header) return;
    const logged = auth.isAuthed();
    header.innerHTML = `
      <a class="brand" href="#/">
        <span class="brand-rune">${ui.icon("spark", 20)}</span>
        <span class="brand-text">Кодекс героев</span>
        <span class="brand-sub">D&D 5e</span>
      </a>
      <nav class="site-nav">
        <a href="#/" data-nav="public" class="${logged ? "" : ""}">${ui.icon("eye", 16)} Просмотр</a>
        <a href="#/admin" data-nav="admin" class="${logged ? "" : ""}">${ui.icon("lock", 16)} Админка</a>
      </nav>
      <div class="header-right">
        ${logged ? `<button class="btn btn-ghost btn-sm" data-action="logout">${ui.icon("logout", 15)} Выйти</button>` : ""}
      </div>`;
    header.querySelector('[data-action="logout"]')?.addEventListener("click", () => {
      auth.logout();
      ui.toast("Вы вышли из админки");
      location.hash = "#/";
      renderHeader();
      route();
    });
    markActiveNav();
  }

  function markActiveNav() {
    const isAdmin = location.hash.startsWith("#/admin") || location.hash.startsWith("#/editor");
    const nav = document.querySelector(".site-nav");
    if (nav) {
      nav.querySelectorAll("a").forEach((a) => {
        const key = a.dataset.nav;
        a.classList.toggle("active", (key === "admin") === isAdmin);
      });
    }
  }

  // --- Роутер ---------------------------------------------------------------
  function route() {
    markActiveNav();
    ui.closeModal();
    const hash = (location.hash || "#/").replace(/^#\/?/, "");
    const parts = hash.split("/").filter(Boolean).map((p) => decodeURIComponent(p));
    const view = document.getElementById("view");
    if (!view) return;

    if (parts.length === 0 || parts[0] === "heroes") {
      ui.setMode("public");
      Codex.publicView.renderGallery(view);
      return;
    }
    if (parts[0] === "hero" && parts[1]) {
      ui.setMode("public");
      const doc = state.getCharacter(parts[1]);
      if (!doc || !doc.published || !(doc.name || "").trim()) {
        view.innerHTML = `<section class="notfound"><h1>Карточка не найдена</h1>
          <p>Персонаж не опубликован или был удалён.</p>
          <a class="btn btn-primary" href="#/">В кодекс</a></section>`;
        return;
      }
      Codex.publicView.renderSheet(view, doc);
      return;
    }

    // --- Требуется авторизация ---------------------------------------------
    const adminRoute = parts[0] === "admin" || parts[0] === "editor";
    if (adminRoute && !auth.isAuthed()) {
      ui.setMode("admin");
      renderAuthScreen(view, hash);
      return;
    }
    if (parts[0] === "admin") {
      ui.setMode("admin");
      if (parts[1] === "catalogs") Codex.admin.renderCatalogs(view);
      else Codex.admin.renderDashboard(view);
      return;
    }
    if (parts[0] === "editor") {
      ui.setMode("admin");
      const id = parts[1] || "new";
      Codex.editor.open(id);
      return;
    }
    view.innerHTML = `<section class="notfound"><h1>Страница не найдена</h1><a class="btn btn-primary" href="#/">В кодекс</a></section>`;
  }

  // --- Экраны входа ---------------------------------------------------------
  function renderAuthScreen(root, afterRoute) {
    const configured = auth.isConfigured();
    root.innerHTML = `
      <section class="auth-screen">
        <div class="auth-card">
          <div class="auth-rune">${ui.icon("key", 26)}</div>
          <h1>${configured ? "Вход в админку" : "Первый запуск"}</h1>
          <p class="muted">${configured
            ? "Введите пароль администратора."
            : "Задайте пароль администратора. Он хранится локально в этом браузере."}</p>
          <form id="auth-form" autocomplete="off">
            <label class="field"><span>${configured ? "Пароль" : "Придумайте пароль"}</span>
              <input type="password" id="pw" autocomplete="new-password" required></label>
            ${configured ? `<label class="in-check"><input type="checkbox" id="remember"> Запомнить в этом браузере</label>`
              : `<label class="field"><span>Повторите пароль</span><input type="password" id="pw2" autocomplete="new-password" required></label>`}
            <button class="btn btn-primary btn-block" type="submit">${configured ? "Войти" : "Задать пароль и войти"}</button>
          </form>
          <p class="muted small">Пароль защищает карточки от случайных правок — это локальная проверка, а не серверная безопасность.</p>
        </div>
      </section>`;
    const form = root.querySelector("#auth-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const pw = root.querySelector("#pw").value;
      if (!configured) {
        const pw2 = root.querySelector("#pw2").value;
        if (pw !== pw2) { ui.toast("Пароли не совпадают", "error"); return; }
        const res = auth.setup(pw);
        if (!res.ok) { ui.toast(res.error, "error"); return; }
        auth.login(pw, false);
      } else {
        const remember = root.querySelector("#remember")?.checked;
        const res = auth.login(pw, !!remember);
        if (!res.ok) { ui.toast(res.error, "error"); return; }
      }
      renderHeader();
      ui.toast(configured ? "Добро пожаловать" : "Пароль задан", "success");
      if (afterRoute && afterRoute !== "/") { location.hash = "#" + afterRoute; }
      route();
    });
    root.querySelector("#pw").focus();
  }

  // --- Предпросмотр из админки ----------------------------------------------
  function openPreview(id) {
    const doc = state.getCharacter(id);
    if (!doc) { ui.toast("Персонаж не найден", "error"); return; }
    const m = ui.openModal({
      title: "Предпросмотр: " + (doc.name || "без имени"),
      wide: true,
      body: `<div id="preview-container"></div>`,
      footer: `<button class="btn btn-ghost" data-role="close">Закрыть</button>`,
    });
    Codex.publicView.renderSheet(m.body.querySelector("#preview-container"), doc, { preview: true, onClose: m.close });
    m.foot.querySelector('[data-role="close"]').addEventListener("click", m.close);
  }

  // --- Диалог импорта JSON ---------------------------------------------------
  function openImportDialog() {
    const m = ui.openModal({
      title: "Импорт персонажа из JSON",
      wide: true,
      body: `
        <div class="drop-zone" id="drop-zone">
          <input type="file" id="import-file" accept=".json,application/json" hidden>
          <p>${ui.icon("upload", 24)}</p>
          <strong>Перетащите файл .json сюда</strong>
          <span class="dim">или</span>
          <button class="btn btn-ghost btn-sm" id="choose-file">Выбрать файл</button>
        </div>
        <label class="field"><span>…или вставьте JSON вручную</span>
          <textarea id="import-text" rows="6" placeholder='{"schemaVersion":"1.0", "name":"…", …}'></textarea></label>
        <div id="import-report" class="import-report"></div>`,
      footer: `
        <button class="btn btn-ghost" data-role="close">Закрыть</button>
        <button class="btn btn-ghost" id="btn-check">Проверить</button>
        <button class="btn btn-primary" id="btn-import">${ui.icon("upload", 16)} Импортировать</button>`,
    });

    const drop = m.body.querySelector("#drop-zone");
    const fileInput = m.body.querySelector("#import-file");
    const textArea = m.body.querySelector("#import-text");
    const report = m.body.querySelector("#import-report");
    let lastResult = null;

    m.foot.querySelector('[data-role="close"]').addEventListener("click", m.close);
    m.body.querySelector("#choose-file").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const f = fileInput.files[0];
      fileInput.value = "";
      if (!f) return;
      try {
        const text = await Codex.importexport.readFile(f);
        textArea.value = text;
        check();
      } catch (err) { showReport(false, [{ path: "$", message: err.message }], []); }
    });
    drop.addEventListener("dragover", (e) => { e.preventDefault(); drop.classList.add("drag"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("drag"));
    drop.addEventListener("drop", async (e) => {
      e.preventDefault();
      drop.classList.remove("drag");
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      try {
        const text = await Codex.importexport.readFile(f);
        textArea.value = text;
        check();
      } catch (err) { showReport(false, [{ path: "$", message: err.message }], []); }
    });

    m.foot.querySelector("#btn-check").addEventListener("click", check);

    m.foot.querySelector("#btn-import").addEventListener("click", () => {
      const text = textArea.value.trim();
      if (!text) { ui.toast("Нечего импортировать — вставьте JSON или выберите файл", "error"); return; }
      const ex = Codex.importexport.extractDocuments(text);
      if (!ex.ok) { ui.toast(ex.error, "error"); showReport(false, [{ path: "$", message: ex.error }], []); return; }
      const results = ex.docs.map((d) => ({ doc: d, ...Codex.schema.parseAndValidate(JSON.stringify(d)) }));
      const bad = results.filter((r) => !r.ok);
      if (bad.length) {
        showReport(false, results.flatMap((r) => r.errors), results.flatMap((r) => r.warnings));
        ui.toast(`Отказано в импорте: ошибок ${bad.length}`, "error");
        return;
      }
      let imported = 0;
      let lastId = null;
      for (const r of results) {
        const saved = state.importMerge(r.document);
        imported++;
        lastId = saved.id;
      }
      // Каталоги из бэкапа
      if (ex.kind === "backup" && ex.catalogs) {
        const cur = state.getCatalogs();
        for (const key of Object.keys(ex.catalogs)) {
          if (Array.isArray(ex.catalogs[key])) cur[key] = [...cur[key], ...ex.catalogs[key]];
        }
        state.saveCatalogs(cur);
      }
      ui.toast(`Импортировано персонажей: ${imported}`, "success");
      m.close();
      if (ex.kind === "single" && lastId) location.hash = "#/editor/" + encodeURIComponent(lastId);
      else { location.hash = "#/admin"; Codex.admin.renderDashboard(document.getElementById("view")); }
    });

    function check() {
      const text = textArea.value.trim();
      if (!text) { showReport(true, [], [{ path: "$", message: "Пустой ввод" }]); return; }
      const ex = Codex.importexport.extractDocuments(text);
      if (!ex.ok) { showReport(false, [{ path: "$", message: ex.error }], []); return; }
      const results = ex.docs.map((d) => Codex.schema.parseAndValidate(JSON.stringify(d)));
      const allOk = results.every((r) => r.ok);
      const errors = results.flatMap((r) => r.errors);
      const warnings = results.flatMap((r) => r.warnings);
      showReport(allOk, errors, warnings, results.length);
      lastResult = ex;
    }

    function showReport(ok, errors, warnings, count) {
      report.innerHTML = `
        ${count ? `<div class="report-head">Персонажей во входном файле: <b>${count}</b></div>` : ""}
        ${Codex.importexport.formatReport({ ok: !!ok && errors.length === 0, errors, warnings })}`;
    }
  }

  Codex.app = { init, route, renderHeader, openPreview, openImportDialog };
  if (typeof document !== "undefined" && document.readyState !== "loading") {
    Codex.app.init();
  } else if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", () => Codex.app.init());
  }
})();