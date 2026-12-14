/*
 * view-public.js — публичный режим: галерея опубликованных персонажей,
 * красивый лист персонажа, работа с предпросмотром и печатью.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const ui = Codex.ui;
  const rules = Codex.rules;
  const esc = ui.esc;

  function nl(s) {
    return esc(s || "").replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>");
  }

  function chip(text, cls) {
    if (!text) return "";
    return `<span class="chip ${cls || ""}">${esc(text)}</span>`;
  }

  function subtitle(doc) {
    const bits = [];
    if (doc.race) bits.push(doc.race + (doc.subrace ? " (" + doc.subrace + ")" : ""));
    if (doc.class) bits.push(doc.class + (doc.subclass ? " · " + doc.subclass : ""));
    bits.push(doc.level + " ур.");
    return bits.join(" • ");
  }

  function statCells(doc) {
    const mods = rules.modifiers(doc.stats);
    return rules.STATS.map((s) => {
      const m = mods[s];
      return `<div class="ability">
        <div class="ability-name">${esc(rules.STAT_LABELS[s])}</div>
        <div class="ability-score">${doc.stats[s] ?? 10}</div>
        <div class="ability-mod ${m >= 0 ? "pos" : "neg"}">${rules.signed(m)}</div>
      </div>`;
    }).join("");
  }

  // --- Галерея ------------------------------------------------------------
  function renderGallery(root, opts) {
    opts = opts || {};
    root = ui.fresh(root);
    const list = Codex.state.publishedCharacters();
    root.innerHTML = `
      <section class="gallery">
        <div class="gallery-hero">
          <p class="eyebrow">Кодекс героев</p>
          <h1>Персонажи D&amp;D 5e</h1>
          <p class="hero-sub">Коллекция опубликованных листов. Только чтение — красиво, удобно, на любом экране.</p>
          <div class="hero-controls">
            <label class="search">
              ${ui.icon("search", 18)}
              <input type="search" id="gallery-search" placeholder="Поиск по имени, расе, классу…" autocomplete="off">
            </label>
            <select id="gallery-class" class="select">
              <option value="">Все классы</option>
              ${[...new Set(list.map((c) => c.class).filter(Boolean))].sort().map((c) => `<option>${esc(c)}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="gallery-grid" id="gallery-grid"></div>
        <div class="empty-state" id="gallery-empty" hidden>
          <div class="empty-rune">${ui.icon("layers", 40)}</div>
          <h3>Пока никого нет в кодексе</h3>
          <p>Опубликуйте персонажа в админке — и он появится здесь.</p>
        </div>
      </section>`;

    const grid = root.querySelector("#gallery-grid");
    const empty = root.querySelector("#gallery-empty");
    const searchInput = root.querySelector("#gallery-search");
    const classSelect = root.querySelector("#gallery-class");

    function draw() {
      const q = (searchInput.value || "").trim().toLowerCase();
      const cls = classSelect.value;
      const filtered = list.filter((c) => {
        if (cls && c.class !== cls) return false;
        if (!q) return true;
        const hay = [c.name, c.race, c.subrace, c.class, c.subclass, c.description, c.background].join(" ").toLowerCase();
        return hay.includes(q);
      });
      if (!list.length) {
        grid.innerHTML = "";
        empty.hidden = false;
        grid.hidden = true;
        return;
      }
      empty.hidden = filtered.length > 0;
      empty.innerHTML = `<div class="empty-rune">${ui.icon("search", 40)}</div>
        <h3>Ничего не найдено</h3><p>Попробуйте другой запрос или класс.</p>`;
      grid.hidden = filtered.length === 0;
      grid.innerHTML = filtered.map(cardHtml).join("");
    }

    function cardHtml(doc) {
      const computed = rules.calculate(doc);
      const classes = [doc.class, doc.subclass].filter(Boolean).join(" · ");
      const desc = (doc.description || "").trim();
      return `<a class="hero-card" href="#/hero/${encodeURIComponent(doc.id)}">
        <div class="hero-card-art">
          ${ui.avatarHtml(doc, "hero-art")}
          <span class="level-badge">${doc.level} ур.</span>
        </div>
        <div class="hero-card-body">
          <h3>${esc(doc.name || "Без имени")}</h3>
          <div class="hero-meta">${esc([doc.race, doc.subrace].filter(Boolean).join(" · ") || "Раса не указана")}</div>
          <div class="hero-meta dim">${esc(classes || "Класс не указан")}</div>
          ${desc ? `<p class="hero-desc">${nl(desc.length > 150 ? desc.slice(0, 150) + "…" : desc)}</p>` : ""}
          <div class="hero-stats">
            <span title="Класс брони"><b>${computed.armorClass}</b> КД</span>
            <span title="Хиты"><b>${doc.combat.hpMax}</b> ХИТ</span>
            <span title="Бонус мастерства"><b>${rules.signed(computed.proficiencyBonus)}</b> МАСТ</span>
          </div>
        </div>
      </a>`;
    }

    searchInput.addEventListener("input", draw);
    classSelect.addEventListener("change", draw);
    draw();
  }

  // --- Лист персонажа -----------------------------------------------------
  function renderSheet(root, doc, opts) {
    opts = opts || {};
    root = ui.fresh(root);
    const c = rules.calculate(doc);
    const ap = doc.appearance || {};
    const tr = doc.traits || {};
    const cur = doc.currency || {};
    const spellsByLevel = groupBy((doc.spells || []), (s) => s.level ?? 0);
    const hasSpells = (doc.spells || []).length > 0;
    const spellLevels = Object.keys(spellsByLevel).map(Number).sort((a, b) => a - b);

    const skillsRows = Object.entries(rules.SKILLS).map(([key]) => {
      const sk = c.skills[key];
      const mark = sk.rank === "expertise" ? "◆◆" : sk.rank === "proficient" ? "◆" : "";
      return `<tr class="${sk.rank !== "none" ? "prof" : ""}">
        <td class="skill-mark">${mark}</td>
        <td class="skill-name">${esc(sk.label)} <em>${esc(rules.STAT_SHORT[sk.stat])}</em></td>
        <td class="skill-val">${rules.signed(sk.bonus)}</td></tr>`;
    }).join("");

    const savesRows = rules.STATS.map((s) => {
      const sv = c.savingThrows[s];
      return `<div class="save ${sv.proficient ? "prof" : ""}">
        <span class="save-mark">${sv.proficient ? "◆" : ""}</span>
        <span class="save-label">${esc(rules.STAT_LABELS[s])}</span>
        <span class="save-val">${rules.signed(sv.bonus)}</span></div>`;
    }).join("");

    const attacks = (c.attacks || []).length
      ? `<table class="attacks-table"><thead><tr><th>Атака</th><th>Бонус</th><th>Урон</th><th>Примечание</th></tr></thead><tbody>
        ${c.attacks.map((a) => `<tr><td>${esc(a.name || "Атака")}</td>
        <td class="num">${rules.signed(a.attackBonus)}</td>
        <td>${esc(a.damage)}</td>
        <td class="dim">${esc(a.description || "")}</td></tr>`).join("")}
      </tbody></table>`
      : `<p class="muted">Атаки не указаны.</p>`;

    const spellBlock = hasSpells
      ? spellLevels.map((lvl) => {
          const title = lvl === 0 ? "Заговоры" : `${lvl} круг`;
          return `<div class="spell-group"><h4>${title}</h4>${spellsByLevel[lvl].map((s) => `
            <div class="spell ${s.prepared === false ? "unprepared" : ""}">
              <div class="spell-line"><strong>${esc(s.name || "Заклинание")}</strong>
                ${s.school ? `<span class="dim">· ${esc(s.school)}</span>` : ""}
                ${s.prepared === false ? `<span class="tag">не подготовлено</span>` : ""}
              </div>
              ${s.description ? `<p class="spell-desc">${nl(s.description)}</p>` : ""}
            </div>`).join("")}</div>`;
        }).join("")
      : `<p class="muted">Заклинаний нет.</p>`;

    const abilitiesList = (doc.abilities || []).length
      ? doc.abilities.map((a) => `<div class="ability-item">
          <div class="ability-head"><strong>${esc(a.name || "Способность")}</strong>
            ${a.source ? `<span class="dim">· ${esc(a.source)}</span>` : ""}
            ${a.usage ? `<span class="tag">${esc(a.usage)}</span>` : ""}</div>
          ${a.description ? `<p>${nl(a.description)}</p>` : ""}
        </div>`).join("")
      : `<p class="muted">Способности не указаны.</p>`;

    const inventoryRows = (doc.inventory || []).length
      ? `<table class="inv-table"><thead><tr><th>Предмет</th><th class="num">Кол.</th><th class="num">Вес</th><th>Статус</th></tr></thead><tbody>
        ${doc.inventory.map((it) => `<tr class="${it.equipped ? "equipped" : ""}">
          <td><span class="inv-name">${esc(it.name || "Предмет")}</span>${it.description ? `<span class="inv-desc">${esc(it.description)}</span>` : ""}</td>
          <td class="num">${it.quantity ?? 1}</td>
          <td class="num">${it.weightLb ? (it.weightLb * (it.quantity || 1)) + " фн" : "—"}</td>
          <td>${it.equipped ? '<span class="tag gold">экипировано</span>' : '<span class="dim">в сумке</span>'}</td>
        </tr>`).join("")}
      </tbody></table>`
      : `<p class="muted">Инвентарь пуст.</p>`;

    const currencyStr = Object.keys(cur).filter((k) => cur[k]).map((k) => `${cur[k]} ${k}`).join(" · ") || "—";

    const spellHeader = c.spellcasting
      ? `<div class="spell-header">
          <div class="mini-stat"><span>Сл. спасброска</span><b>${c.spellcasting.saveDC}</b></div>
          <div class="mini-stat"><span>Бонус атаки</span><b>${rules.signed(c.spellcasting.attackBonus)}</b></div>
          <div class="mini-stat"><span>Характеристика</span><b>${esc(rules.STAT_LABELS[c.spellcasting.ability])}</b></div>
        </div>`
      : "";

    const previewBanner = opts.preview
      ? `<div class="preview-banner">
          <span>${ui.icon("eye", 18)} Предпросмотр — так карточку увидят читатели</span>
          <button class="btn btn-ghost" id="preview-close">Закрыть предпросмотр</button>
        </div>`
      : "";

    root.innerHTML = `
      <article class="sheet ${opts.preview ? "sheet-preview" : ""}">
        ${previewBanner}
        <nav class="sheet-nav">
          ${opts.preview
            ? `<button class="back-link" id="preview-back">${ui.icon("arrow", 16)} <span>Назад к редактору</span></button>`
            : `<a class="back-link" href="#/">${ui.icon("arrow", 16)} <span>К кодексу</span></a>`}
          <div class="sheet-actions">
            <button class="btn btn-ghost" id="sheet-print">${ui.icon("print", 16)} Печать</button>
            ${!opts.preview && doc.id ? `<button class="btn btn-ghost" id="sheet-export">${ui.icon("download", 16)} JSON</button>` : ""}
          </div>
        </nav>

        <header class="sheet-head">
          ${ui.avatarHtml(doc, "sheet-avatar")}
          <div class="sheet-title">
            <h1>${esc(doc.name || "Без имени")}</h1>
            <p class="sheet-sub">${esc(subtitle(doc))}</p>
            <div class="chips">
              ${chip(doc.alignment)}${chip(doc.background, "dim")}
              ${doc.published ? chip("опубликован", "gold") : chip("черновик", "dim")}
            </div>
            ${doc.description ? `<p class="sheet-desc">${nl(doc.description)}</p>` : ""}
          </div>
        </header>

        <div class="sheet-grid">
          <section class="panel panel-abilities">
            <h2>Характеристики</h2>
            <div class="abilities">${statCells(doc)}</div>
            <div class="prof-line">Бонус мастерства <b>${rules.signed(c.proficiencyBonus)}</b>
              <span class="dim">· уровень ${doc.level}</span></div>
            <h3>Спасброски</h3>
            <div class="saves">${savesRows}</div>
          </section>

          <section class="panel panel-skills">
            <h2>Навыки</h2>
            <table class="skills-table">${skillsRows}</table>
            <div class="passive">Пассивная Внимательность <b>${c.passivePerception}</b></div>
          </section>

          <section class="panel panel-combat">
            <h2>Бой</h2>
            <div class="combat-grid">
              <div class="combat-stat"><span>КД</span><b>${c.armorClass}</b></div>
              <div class="combat-stat"><span>Хиты</span><b>${doc.combat.hpMax}</b><small>/${doc.combat.hpCurrent ?? doc.combat.hpMax}</small></div>
              <div class="combat-stat"><span>Инициатива</span><b>${rules.signed(c.initiative)}</b></div>
              <div class="combat-stat"><span>Скорость</span><b>${c.speed}</b><small>фт</small></div>
              <div class="combat-stat"><span>Кость хитов</span><b>${c.hitDice.label}</b></div>
              <div class="combat-stat"><span>Нагрузка</span><b>${c.encumbrance}</b><small>/${c.carryingCapacity.carry} фн</small></div>
            </div>
            ${doc.combat.hpTemp ? `<div class="temp-hp">Временные хиты: <b>${doc.combat.hpTemp}</b></div>` : ""}
            ${doc.combat.conditions && doc.combat.conditions.length ? `<div class="conditions">${doc.combat.conditions.map((x) => chip(x, "danger")).join("")}</div>` : ""}
            <h3>Атаки</h3>
            ${attacks}
            ${doc.combat.notes ? `<p class="sheet-note">${nl(doc.combat.notes)}</p>` : ""}
          </section>

          <section class="panel panel-spells">
            <h2>Заклинания</h2>
            ${spellHeader}
            ${spellBlock}
          </section>

          <section class="panel panel-features">
            <h2>Способности и черты</h2>
            ${abilitiesList}
          </section>

          <section class="panel panel-inventory">
            <h2>Инвентарь</h2>
            ${inventoryRows}
            <div class="currency">Монеты: <b>${esc(currencyStr)}</b></div>
          </section>

          <section class="panel panel-persona">
            <h2>Личность</h2>
            <dl class="persona">
              <dt>Черты характера</dt><dd>${tr.personality ? nl(tr.personality) : "—"}</dd>
              <dt>Идеалы</dt><dd>${tr.ideals ? nl(tr.ideals) : "—"}</dd>
              <dt>Привязанности</dt><dd>${tr.bonds ? nl(tr.bonds) : "—"}</dd>
              <dt>Слабости</dt><dd>${tr.flaws ? nl(tr.flaws) : "—"}</dd>
            </dl>
          </section>

          <section class="panel panel-appearance">
            <h2>Внешность</h2>
            <dl class="facts">
              <dt>Возраст</dt><dd>${esc(ap.age || "—")}</dd>
              <dt>Рост</dt><dd>${esc(ap.height || "—")}</dd>
              <dt>Вес</dt><dd>${esc(ap.weight || "—")}</dd>
              <dt>Глаза</dt><dd>${esc(ap.eyes || "—")}</dd>
              <dt>Волосы</dt><dd>${esc(ap.hair || "—")}</dd>
              <dt>Кожа</dt><dd>${esc(ap.skin || "—")}</dd>
            </dl>
            ${ap.description ? `<p class="sheet-note">${nl(ap.description)}</p>` : ""}
          </section>

          <section class="panel panel-backstory">
            <h2>История</h2>
            ${doc.backstory ? `<p class="prose">${nl(doc.backstory)}</p>` : '<p class="muted">История не записана.</p>'}
          </section>
        </div>
        <footer class="sheet-foot">
          <span>Кодекс героев · D&amp;D 5e</span>
          <span class="dim">схема ${esc(doc.schemaVersion || "—")} · обновлено ${ui.fmtDate(doc.updatedAt)}</span>
        </footer>
      </article>`;

    const printBtn = root.querySelector("#sheet-print");
    if (printBtn) printBtn.addEventListener("click", () => window.print());
    const exportBtn = root.querySelector("#sheet-export");
    if (exportBtn) exportBtn.addEventListener("click", () => Codex.importexport.exportCharacter(doc));
    if (opts.preview) {
      const closeBtn = root.querySelector("#preview-back");
      if (closeBtn && opts.onClose) closeBtn.addEventListener("click", opts.onClose);
      const closeBtn2 = root.querySelector("#preview-close");
      if (closeBtn2 && opts.onClose) closeBtn2.addEventListener("click", opts.onClose);
    }
  }

  function groupBy(arr, keyFn) {
    const out = {};
    for (const item of arr) {
      const k = keyFn(item);
      (out[k] = out[k] || []).push(item);
    }
    return out;
  }

  Codex.publicView = { renderGallery, renderSheet };
})();