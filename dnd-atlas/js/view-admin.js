/*
 * view-admin.js — панель администратора: список персонажей, действия,
 * публикация и менеджер пользовательских каталогов.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const ui = Codex.ui;
  const rules = Codex.rules;
  const state = Codex.state;
  const auth = Codex.auth;
  const esc = ui.esc;

  let currentFilter = "all";
  let currentQuery = "";

  function renderDashboard(root) {
    root = ui.fresh(document.getElementById("view"));
    root.innerHTML = `
      <section class="admin-page">
        <header class="admin-head">
          <div>
            <p class="eyebrow">Админка</p>
            <h1>Кодекс героев</h1>
            <p class="muted">Создавайте, редактируйте и публикуйте карточки персонажей.</p>
          </div>
          <div class="admin-actions">
            <button class="btn btn-ghost" data-action="catalogs">${ui.icon("book", 16)} Каталоги</button>
            <button class="btn btn-ghost" data-action="password">${ui.icon("key", 16)} Пароль</button>
            <button class="btn btn-ghost" data-action="import">${ui.icon("upload", 16)} Импорт JSON</button>
            <button class="btn btn-ghost" data-action="template">${ui.icon("download", 16)} Шаблон</button>
            <button class="btn btn-primary" data-action="new">${ui.icon("plus", 16)} Новый персонаж</button>
          </div>
        </header>

        <div class="admin-toolbar">
          <label class="search">
            ${ui.icon("search", 18)}
            <input type="search" id="admin-search" placeholder="Поиск по имени, расе, классу…" autocomplete="off">
          </label>
          <div class="filters" id="admin-filters">
            <button class="filter-chip active" data-filter="all">Все <span class="count"></span></button>
            <button class="filter-chip" data-filter="published">Опубликованные <span class="count"></span></button>
            <button class="filter-chip" data-filter="draft">Черновики <span class="count"></span></button>
          </div>
          <button class="btn btn-ghost btn-sm" data-action="backup">${ui.icon("download", 15)} Экспорт всех</button>
        </div>

        <div class="table-wrap">
          <table class="admin-table">
            <thead><tr><th>Персонаж</th><th>Класс</th><th class="num">Ур.</th><th>Статус</th><th>Обновлён</th><th class="col-actions">Действия</th></tr></thead>
            <tbody id="admin-rows"></tbody>
          </table>
        </div>
        <div class="empty-state" id="admin-empty" hidden>
          <div class="empty-rune">${ui.icon("book", 40)}</div>
          <h3>Пока пусто</h3>
          <p>Создайте первого персонажа или импортируйте JSON.</p>
        </div>
      </section>`;

    const search = root.querySelector("#admin-search");
    search.addEventListener("input", () => { currentQuery = search.value; draw(); });
    root.querySelector("#admin-filters").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      currentFilter = btn.dataset.filter;
      root.querySelectorAll(".filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      draw();
    });

    root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === "new") {
        location.hash = "#/editor/new";
      } else if (action === "import") {
        Codex.app.openImportDialog();
      } else if (action === "template") {
        Codex.importexport.exportTemplate();
        ui.toast("Шаблон JSON скачан");
      } else if (action === "backup") {
        Codex.importexport.exportBackup();
        ui.toast("Бэкап всех персонажей скачан");
      } else if (action === "catalogs") {
        location.hash = "#/admin/catalogs";
      } else if (action === "password") {
        openPasswordDialog();
      } else if (action === "edit") {
        location.hash = "#/editor/" + encodeURIComponent(btn.dataset.id);
      } else if (action === "preview") {
        Codex.app.openPreview(btn.dataset.id);
      } else if (action === "publish") {
        togglePublish(btn.dataset.id);
      } else if (action === "duplicate") {
        const copy = state.duplicateCharacter(btn.dataset.id);
        if (copy) { ui.toast("Создана копия"); draw(); }
      } else if (action === "export") {
        const doc = state.getCharacter(btn.dataset.id);
        if (doc) Codex.importexport.exportCharacter(doc);
      } else if (action === "delete") {
        removeCharacter(btn.dataset.id);
      }
    });

    function counts() {
      const all = state.getCharacters();
      return { all: all.length, published: all.filter((c) => c.published).length, draft: all.filter((c) => !c.published).length };
    }

    function draw() {
      const all = state.getCharacters();
      const cs = counts();
      root.querySelectorAll(".filter-chip").forEach((b) => {
        b.querySelector(".count").textContent = cs[b.dataset.filter];
      });
      const filtered = all.filter((c) => {
        if (currentFilter === "published" && !c.published) return false;
        if (currentFilter === "draft" && c.published) return false;
        if (currentQuery) {
          const hay = [c.name, c.race, c.subrace, c.class, c.subclass].join(" ").toLowerCase();
          if (!hay.includes(currentQuery.toLowerCase())) return false;
        }
        return true;
      }).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

      const rows = root.querySelector("#admin-rows");
      const empty = root.querySelector("#admin-empty");
      empty.hidden = all.length > 0;
      if (!all.length) { rows.innerHTML = ""; return; }
      if (!filtered.length) {
        rows.innerHTML = `<tr><td colspan="6" class="no-results">Ничего не найдено по текущему фильтру.</td></tr>`;
        return;
      }
      rows.innerHTML = filtered.map((c) => {
        const cls = [c.class, c.subclass].filter(Boolean).join(" · ");
        return `<tr data-id="${esc(c.id)}">
          <td>
            <div class="cell-hero">
              ${ui.avatarHtml(c, "avatar-sm")}
              <div>
                <div class="cell-name">${esc(c.name || "Без имени")}</div>
                <div class="cell-sub">${esc(c.race || "—")}</div>
              </div>
            </div>
          </td>
          <td>${esc(cls || "—")}</td>
          <td class="num">${c.level}</td>
          <td><span class="status ${c.published ? "published" : "draft"}">${c.published ? "опубликован" : "черновик"}</span></td>
          <td class="dim">${ui.fmtDate(c.updatedAt)}</td>
          <td class="col-actions">
            <div class="row-actions">
              <button class="icon-btn" title="Редактировать" data-action="edit" data-id="${esc(c.id)}">${ui.icon("edit", 16)}</button>
              <button class="icon-btn" title="Предпросмотр" data-action="preview" data-id="${esc(c.id)}">${ui.icon("eye", 16)}</button>
              <button class="icon-btn" title="${c.published ? "Снять с публикации" : "Опубликовать"}" data-action="publish" data-id="${esc(c.id)}">${ui.icon(c.published ? "eye" : "check", 16)}</button>
              <button class="icon-btn" title="Дублировать" data-action="duplicate" data-id="${esc(c.id)}">${ui.icon("copy", 16)}</button>
              <button class="icon-btn" title="Экспорт JSON" data-action="export" data-id="${esc(c.id)}">${ui.icon("download", 16)}</button>
              <button class="icon-btn danger" title="Удалить" data-action="delete" data-id="${esc(c.id)}">${ui.icon("trash", 16)}</button>
            </div>
          </td>
        </tr>`;
      }).join("");
    }

    draw();
  }

  function togglePublish(id) {
    const list = state.getCharacters();
    const doc = list.find((c) => c.id === id);
    if (!doc) return;
    if (!doc.published && !(doc.name || "").trim()) {
      ui.toast("Укажите имя персонажа перед публикацией", "error");
      return;
    }
    doc.published = !doc.published;
    doc.updatedAt = Codex.schema.nowIso();
    state.upsertCharacter(doc);
    ui.toast(doc.published ? "Персонаж опубликован" : "Публикация снята", "success");
    location.hash = "#/admin";
    renderDashboard(document.getElementById("view"));
  }

  async function removeCharacter(id) {
    const doc = state.getCharacter(id);
    if (!doc) return;
    const ok = await ui.confirmDialog("Удалить персонажа?", `«${doc.name || "Без имени"}» будет удалён без возможности восстановления.`, "Удалить");
    if (!ok) return;
    state.deleteCharacter(id);
    ui.toast("Персонаж удалён");
    renderDashboard(document.getElementById("view"));
  }

  function openPasswordDialog() {
    const m = ui.openModal({
      title: "Смена пароля администратора",
      body: `<div class="form-grid one">
        <label class="field"><span>Текущий пароль</span><input type="password" name="old" autocomplete="current-password"></label>
        <label class="field"><span>Новый пароль</span><input type="password" name="new" autocomplete="new-password"></label>
        <label class="field"><span>Повторите новый пароль</span><input type="password" name="new2" autocomplete="new-password"></label>
      </div>`,
      footer: `<button class="btn btn-ghost" data-role="cancel">Отмена</button>
               <button class="btn btn-primary" data-role="save">Сменить пароль</button>`,
    });
    m.foot.querySelector('[data-role="cancel"]').addEventListener("click", m.close);
    m.foot.querySelector('[data-role="save"]').addEventListener("click", () => {
      const get = (n) => { const f = m.body.querySelector(`[name="${n}"]`); return f ? f.value : ""; };
      const nv = get("new");
      if (nv.length < 4) { ui.toast("Новый пароль должен быть не короче 4 символов", "error"); return; }
      if (nv !== get("new2")) { ui.toast("Новые пароли не совпадают", "error"); return; }
      const res = auth.changePassword(get("old"), nv);
      if (!res.ok) { ui.toast(res.error, "error"); return; }
      m.close();
      ui.toast("Пароль изменён", "success");
    });
    m.body.querySelector('[name="old"]').focus();
  }

  // --- Каталоги -----------------------------------------------------------
  const CAT_TABS = [
    { key: "abilities", label: "Способности" },
    { key: "spells", label: "Заклинания" },
    { key: "items", label: "Предметы" },
  ];
  let catTab = "abilities";
  let catQuery = "";

  function renderCatalogs(root) {
    root = ui.fresh(document.getElementById("view"));
    root.innerHTML = `
      <section class="admin-page">
        <header class="admin-head">
          <div>
            <p class="eyebrow">Админка</p>
            <h1>Каталоги</h1>
            <p class="muted">Свои способности, заклинания и предметы — чтобы выбирать их из списка, а не вводить заново.</p>
          </div>
          <div class="admin-actions">
            <a class="btn btn-ghost" href="#/admin">${ui.icon("arrow", 16)} К списку</a>
          </div>
        </header>
        <div class="tabs" id="cat-tabs">
          ${CAT_TABS.map((t) => `<button class="tab ${t.key === catTab ? "active" : ""}" data-tab="${t.key}">${t.label}</button>`).join("")}
        </div>
        <div class="admin-toolbar">
          <label class="search">${ui.icon("search", 18)}<input id="cat-search" type="search" placeholder="Поиск по каталогу…"></label>
          <button class="btn btn-primary btn-sm" id="cat-add">${ui.icon("plus", 16)} Добавить</button>
        </div>
        <div id="cat-body"></div>
      </section>`;

    root.querySelector("#cat-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      catTab = b.dataset.tab;
      catQuery = "";
      renderCatalogs(root);
    });
    root.querySelector("#cat-search").addEventListener("input", (e) => { catQuery = e.target.value; drawList(); });
    root.querySelector("#cat-add").addEventListener("click", () => openCatalogEditor(root, null));

    function builtinList() {
      if (catTab === "abilities") return Codex.catalog.builtinAbilities;
      if (catTab === "spells") return Codex.catalog.builtinSpells;
      return Codex.catalog.builtinItems;
    }

    function customList() {
      return state.getCatalogs()[catTab] || [];
    }

    function drawList() {
      const body = root.querySelector("#cat-body");
      if (!body) return;
      const q = catQuery.trim().toLowerCase();
      const builtin = builtinList().filter((x) => !q || (x.name + " " + (x.description || "")).toLowerCase().includes(q));
      const custom = customList().filter((x) => !q || (x.name + " " + (x.description || "")).toLowerCase().includes(q));

      body.innerHTML = `
        <div class="catalog-columns">
          <div class="catalog-col">
            <h3>Ваши записи <span class="count-badge">${custom.length}</span></h3>
            ${custom.length ? `<div class="catalog-list">${custom.map((it, i) => catalogRow(it, i, true)).join("")}</div>`
              : `<p class="muted pad">Пока нет своих записей. Добавьте первую — она появится в выборе в редакторе.</p>`}
          </div>
          <div class="catalog-col">
            <h3>Встроенный каталог <span class="count-badge">${builtin.length}</span></h3>
            <div class="catalog-list">${builtin.map((it) => catalogRow(it, null, false)).join("")}</div>
          </div>
        </div>`;
      body.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
        const idx = Number(b.dataset.del);
        const cats = state.getCatalogs();
        cats[catTab].splice(idx, 1);
        state.saveCatalogs(cats);
        ui.toast("Запись удалена");
        drawList();
      }));
      body.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => {
        openCatalogEditor(root, Number(b.dataset.edit));
      }));
    }

    function catalogRow(it, idx, editable) {
      let meta = "";
      if (catTab === "spells") meta = `${it.level ?? 0} круг · ${esc(it.school || "")}`;
      else if (catTab === "items") meta = `${esc(it.kind || "")}${it.damageDice ? " · " + esc(it.damageDice) : ""}${it.armorType && it.armorType !== "none" ? " · КД " + esc(it.baseAC) : ""}`;
      else meta = esc(it.source || "");
      return `<div class="catalog-row">
        <div class="catalog-info">
          <div><strong>${esc(it.name)}</strong> ${meta ? `<span class="dim">· ${meta}</span>` : ""}</div>
          ${it.description ? `<div class="catalog-desc">${esc(it.description)}</div>` : ""}
        </div>
        ${editable ? `<div class="row-actions">
          <button class="icon-btn" title="Изменить" data-edit="${idx}">${ui.icon("edit", 15)}</button>
          <button class="icon-btn danger" title="Удалить" data-del="${idx}">${ui.icon("trash", 15)}</button>
        </div>` : ""}
      </div>`;
    }

    drawList();
  }

  function openCatalogEditor(root, idx) {
    const cats = state.getCatalogs();
    const existing = idx == null ? null : (cats[catTab] || [])[idx];
    const kind = catTab;
    const title = (existing ? "Изменить" : "Добавить") + " " + (kind === "abilities" ? "способность" : kind === "spells" ? "заклинание" : "предмет");

    const fields = kind === "spells"
      ? `<label class="field"><span>Круг</span><input name="level" type="number" min="0" max="9" value="${existing ? existing.level ?? 0 : 0}"></label>
         <label class="field"><span>Школа</span><select name="school">${Codex.schema.SCHOOLS.map((s) => `<option ${existing && existing.school === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>`
      : kind === "items"
      ? `<label class="field"><span>Тип</span><select name="kind">
          ${["weapon", "armor", "shield", "gear", "magic"].map((k) => `<option ${existing && existing.kind === k ? "selected" : ""}>${k}</option>`).join("")}
        </select></label>
         <label class="field"><span>Кость урона</span><input name="damageDice" value="${esc(existing?.damageDice || "")}" placeholder="1d8"></label>
         <label class="field"><span>КД</span><input name="baseAC" type="number" value="${existing?.baseAC ?? ""}"></label>`
      : `<label class="field"><span>Источник</span><input name="source" value="${esc(existing?.source || "")}" placeholder="Класс, раса…"></label>
         <label class="field"><span>Использование</span><input name="usage" value="${esc(existing?.usage || "")}" placeholder="1/долгий отдых"></label>`;

    const m = ui.openModal({
      title,
      wide: true,
      body: `<div class="form-grid">
        <label class="field"><span>Название</span><input name="name" id="cat-name" value="${esc(existing?.name || "")}"></label>
        ${fields}
        <label class="field field-wide"><span>Описание</span><textarea name="description" rows="4">${esc(existing?.description || "")}</textarea></label>
      </div>`,
      footer: `<button class="btn btn-ghost" data-role="cancel">Отмена</button>
               <button class="btn btn-primary" data-role="save">Сохранить</button>`,
    });
    m.body.querySelector("#cat-name").focus();
    m.foot.querySelector('[data-role="cancel"]').addEventListener("click", m.close);
    m.foot.querySelector('[data-role="save"]').addEventListener("click", () => {
      const get = (n) => { const f = m.body.querySelector(`[name="${n}"]`); return f ? f.value.trim() : ""; };
      const name = get("name");
      if (!name) { ui.toast("Укажите название", "error"); return; }
      const entry = { name };
      if (kind === "spells") {
        entry.level = Math.max(0, Math.min(9, Number(get("level")) || 0));
        entry.school = get("school");
      } else if (kind === "items") {
        entry.kind = get("kind");
        if (get("damageDice")) entry.damageDice = get("damageDice");
        if (get("baseAC")) entry.baseAC = Number(get("baseAC"));
      } else {
        entry.source = get("source");
        entry.usage = get("usage");
      }
      const desc = get("description");
      if (desc) entry.description = desc;
      const catsNow = state.getCatalogs();
      catsNow[kind] = catsNow[kind] || [];
      if (idx == null) catsNow[kind].push(entry);
      else catsNow[kind][idx] = entry;
      state.saveCatalogs(catsNow);
      m.close();
      ui.toast("Каталог обновлён", "success");
      renderCatalogs(root);
    });
  }

  Codex.admin = { renderDashboard, renderCatalogs };
})();