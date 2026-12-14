/*
 * view-editor.js — редактор персонажа: все поля, живые автоподсчёты,
 * выбор из каталогов, автосохранение.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const ui = Codex.ui;
  const rules = Codex.rules;
  const schema = Codex.schema;
  const state = Codex.state;
  const esc = ui.esc;

  let doc = null;
  let saveTimer = null;
  let dirty = false;

  function deep(o) { return JSON.parse(JSON.stringify(o)); }

  function open(id) {
    if (id === "new") {
      doc = schema.emptyTemplate();
    } else {
      const found = state.getCharacter(id);
      if (!found) { ui.toast("Персонаж не найден", "error"); location.hash = "#/admin"; return; }
      doc = deep(found);
    }
    dirty = false;
    render();
  }

  // --- Генерация секций ---------------------------------------------------
  function statSteppers() {
    return rules.STATS.map((s) => `
      <div class="stat-box">
        <label class="stat-label">${esc(rules.STAT_LABELS[s])}</label>
        <div class="stepper">
          <button type="button" class="step-btn" data-step="${s}" data-delta="-1">−</button>
          <input type="number" class="stat-input" min="1" max="30" data-bind="stats.${s}" value="${doc.stats[s] ?? 10}">
          <button type="button" class="step-btn" data-step="${s}" data-delta="1">+</button>
        </div>
        <span class="stat-mod" data-live="mod.${s}">—</span>
      </div>`).join("");
  }

  function skillsEditor() {
    return Object.entries(rules.SKILLS).map(([k]) => `
      <div class="skill-edit">
        <label class="skill-name">${esc(rules.SKILL_LABELS[k])} <em>${esc(rules.STAT_SHORT[rules.SKILLS[k]])}</em></label>
        <select data-bind="skills.${k}" class="select skill-select">
          ${["none", "proficient", "expertise"].map((r) => `<option value="${r}" ${doc.skills[k] === r ? "selected" : ""}>${r === "none" ? "—" : r === "proficient" ? "владение" : "эксперт"}</option>`).join("")}
        </select>
      </div>`).join("");
  }

  function savesEditor() {
    return rules.STATS.map((s) => `
      <label class="save-edit">
        <input type="checkbox" data-bind="saves.${s}" ${doc.saves[s] ? "checked" : ""}>
        <span>${esc(rules.STAT_LABELS[s])}</span>
      </label>`).join("");
  }

  const SCHOOLS = schema.SCHOOLS;

  function abilityRow(a, i) {
    return `<div class="row-edit row-ability">
      <input class="in-name" data-bind="abilities.${i}.name" value="${esc(a.name || "")}" placeholder="Название способности">
      <input class="in-short" data-bind="abilities.${i}.source" value="${esc(a.source || "")}" placeholder="Источник">
      <input class="in-short" data-bind="abilities.${i}.usage" value="${esc(a.usage || "")}" placeholder="Использование">
      <textarea class="in-desc" rows="2" data-bind="abilities.${i}.description" placeholder="Описание">${esc(a.description || "")}</textarea>
      <button class="icon-btn danger" title="Удалить" data-cmd="del-row" data-arr="abilities" data-idx="${i}">${ui.icon("trash", 15)}</button>
    </div>`;
  }

  function spellRow(s, i) {
    return `<div class="row-edit row-spell">
      <input class="in-name" data-bind="spells.${i}.name" value="${esc(s.name || "")}" placeholder="Название заклинания">
      <select class="in-short" data-bind="spells.${i}.level">
        ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => `<option value="${l}" ${(s.level ?? 0) === l ? "selected" : ""}>${l === 0 ? "заговор" : l + " круг"}</option>`).join("")}
      </select>
      <select class="in-short" data-bind="spells.${i}.school">
        ${SCHOOLS.map((sc) => `<option ${s.school === sc ? "selected" : ""}>${sc}</option>`).join("")}
      </select>
      <label class="in-check" title="Подготовлено"><input type="checkbox" data-bind="spells.${i}.prepared" ${s.prepared !== false ? "checked" : ""}> готово</label>
      <textarea class="in-desc" rows="2" data-bind="spells.${i}.description" placeholder="Описание">${esc(s.description || "")}</textarea>
      <button class="icon-btn danger" title="Удалить" data-cmd="del-row" data-arr="spells" data-idx="${i}">${ui.icon("trash", 15)}</button>
    </div>`;
  }

  function itemRow(it, i) {
    return `<div class="row-edit row-item">
      <input class="in-name" data-bind="inventory.${i}.name" value="${esc(it.name || "")}" placeholder="Название предмета">
      <input class="in-num" data-bind="inventory.${i}.quantity" type="number" min="0" value="${it.quantity ?? 1}" title="Количество">
      <input class="in-num" data-bind="inventory.${i}.weightLb" type="number" min="0" step="0.5" value="${it.weightLb ?? ""}" title="Вес, фунты">
      <label class="in-check" title="Экипирован"><input type="checkbox" data-bind="inventory.${i}.equipped" ${it.equipped ? "checked" : ""}> экип.</label>
      <textarea class="in-desc" rows="2" data-bind="inventory.${i}.description" placeholder="Описание">${esc(it.description || "")}</textarea>
      <button class="icon-btn danger" title="Удалить" data-cmd="del-row" data-arr="inventory" data-idx="${i}">${ui.icon("trash", 15)}</button>
    </div>`;
  }

  function attackRow(a, i) {
    return `<div class="row-edit row-attack">
      <input class="in-name" data-bind="combat.attacks.${i}.name" value="${esc(a.name || "")}" placeholder="Название атаки">
      <select class="in-short" data-bind="combat.attacks.${i}.ability" title="Способность">
        ${rules.STATS.map((s) => `<option value="${s}" ${(a.ability || "str") === s ? "selected" : ""}>${esc(rules.STAT_SHORT[s])}</option>`).join("")}
      </select>
      <input class="in-short" data-bind="combat.attacks.${i}.damageDice" value="${esc(a.damageDice || "1d8")}" placeholder="1d8">
      <input class="in-num" data-bind="combat.attacks.${i}.attackBonus" type="number" value="${a.attackBonus ?? 0}" title="Доп. бонус атаки">
      <label class="in-check" title="Владение"><input type="checkbox" data-bind="combat.attacks.${i}.proficient" ${a.proficient !== false ? "checked" : ""}> влад.</label>
      <span class="live-inline" data-live="atk.${i}">—</span>
      <button class="icon-btn danger" title="Удалить" data-cmd="del-atk" data-idx="${i}">${ui.icon("trash", 15)}</button>
    </div>`;
  }

  function listSection(kind, rowsHtml, emptyText) {
    const labels = { abilities: "Способности", spells: "Заклинания", inventory: "Инвентарь" };
    return `<div class="list-block" id="list-${kind}">
      <div class="list-head">
        <h3>${labels[kind]} <span class="count-badge">${doc[kind].length}</span></h3>
        <div class="list-btns">
          <button class="btn btn-ghost btn-sm" data-cmd="pick" data-arr="${kind}">${ui.icon("book", 15)} Из каталога</button>
          <button class="btn btn-ghost btn-sm" data-cmd="add-row" data-arr="${kind}">${ui.icon("plus", 15)} Вручную</button>
        </div>
      </div>
      ${doc[kind].length ? rowsHtml : `<p class="muted pad">${emptyText}</p>`}
    </div>`;
  }

  function render() {
    const host = document.getElementById("view");
    const root = ui.fresh(host);
    const c = rules.calculate(doc);
    const cat = Codex.catalog;
    const published = !!doc.published;

    root.innerHTML = `
    <section class="editor-page">
      <nav class="sheet-nav">
        <a class="back-link" href="#/admin">${ui.icon("arrow", 16)} <span>К списку</span></a>
        <div class="sheet-actions">
          <span class="status ${published ? "published" : "draft"}">${published ? "опубликован" : "черновик"}</span>
          <span class="save-state" id="save-state">${dirty ? "не сохранён" : "сохранено"}</span>
          <button class="btn btn-ghost" data-cmd="export">${ui.icon("download", 16)} Экспорт JSON</button>
          <button class="btn btn-ghost" data-cmd="preview">${ui.icon("eye", 16)} Предпросмотр</button>
          <button class="btn btn-primary" data-cmd="save">${ui.icon("check", 16)} Сохранить</button>
        </div>
      </nav>

      <div class="editor-grid">
        <div class="editor-main">
          <section class="panel">
            <h2>Основное</h2>
            <div class="form-grid">
              <div class="field field-avatar">
                <span>Аватар</span>
                <div class="avatar-controls">
                  <div class="avatar-wrap">${ui.avatarHtml(doc, "avatar-md")}</div>
                  <div class="avatar-btns">
                    <button class="btn btn-ghost btn-sm" data-cmd="pick-avatar">${ui.icon("upload", 15)} Загрузить</button>
                    ${doc.avatar ? `<button class="btn btn-ghost btn-sm" data-cmd="clear-avatar">Убрать</button>` : ""}
                  </div>
                </div>
              </div>
              <label class="field field-wide"><span>Имя персонажа *</span>
                <input class="in-name" data-bind="name" value="${esc(doc.name)}" placeholder="Имя, прозвище…"></label>
              <label class="field"><span>Раса</span>
                <input list="dl-races" data-bind="race" value="${esc(doc.race)}" placeholder="Раса"></label>
              <label class="field"><span>Подраса / разновидность</span>
                <input data-bind="subrace" value="${esc(doc.subrace)}" placeholder="Лесной эльф…"></label>
              <label class="field"><span>Класс</span>
                <input list="dl-classes" data-bind="class" value="${esc(doc.class)}" placeholder="Класс">
                <button class="btn btn-ghost btn-sm apply-class" data-cmd="apply-class">Применить данные класса</button></label>
              <label class="field"><span>Подкласс / архетип</span>
                <input list="dl-subclasses" data-bind="subclass" value="${esc(doc.subclass)}" placeholder="Подкласс"></label>
              <label class="field"><span>Уровень (1–20)</span>
                <input type="number" min="1" max="20" data-bind="level" value="${doc.level}"></label>
              <label class="field"><span>Мировоззрение</span>
                <input list="dl-align" data-bind="alignment" value="${esc(doc.alignment)}"></label>
              <label class="field"><span>Предыстория (бэкграунд)</span>
                <input list="dl-bg" data-bind="background" value="${esc(doc.background)}"></label>
              <label class="field"><span>Опыт</span>
                <input type="number" min="0" data-bind="experience" value="${doc.experience}"></label>
              <label class="field field-wide"><span>Краткое описание</span>
                <textarea rows="3" data-bind="description" placeholder="Одна-две фразы для карточки в галерее">${esc(doc.description)}</textarea></label>
            </div>
          </section>

          <section class="panel">
            <h2>Характеристики</h2>
            <div class="stat-grid">${statSteppers()}</div>
            <p class="muted small">Модификаторы пересчитываются автоматически: <code>(значение − 10) / 2</code>.</p>
          </section>

          <section class="panel">
            <h2>Спасброски и навыки</h2>
            <div class="saves-editor">${savesEditor()}</div>
            <div class="skills-editor">${skillsEditor()}</div>
          </section>

          <section class="panel">
            <h2>Боевые параметры</h2>
            <div class="form-grid">
              <label class="field"><span>Доспех</span>
                <select class="select" data-bind="combat.armorType">
                  ${schema.ARMOR_TYPES.map((t) => `<option value="${t}" ${doc.combat.armorType === t ? "selected" : ""}>${t === "none" ? "без доспеха" : t === "light" ? "лёгкий" : t === "medium" ? "средний" : "тяжёлый"}</option>`).join("")}
                </select></label>
              <label class="field"><span>Базовое КД доспеха</span>
                <input type="number" min="0" max="40" data-bind="combat.baseAC" value="${doc.combat.baseAC}" ${doc.combat.armorType === "none" ? "disabled" : ""}></label>
              <label class="field in-check-field"><span>Щит (+2 КД)</span>
                <input type="checkbox" data-bind="combat.shield" ${doc.combat.shield ? "checked" : ""}></label>
              <label class="field"><span>Прочий бонус КД</span>
                <input type="number" data-bind="combat.acBonus" value="${doc.combat.acBonus ?? 0}"></label>
              <label class="field"><span>Скорость, футы</span>
                <input type="number" min="0" data-bind="combat.speed" value="${doc.combat.speed}"></label>
              <label class="field"><span>Кость хитов</span>
                <select class="select" data-bind="combat.hitDie.sides">
                  ${[4, 6, 8, 10, 12].map((d) => `<option value="${d}" ${(doc.combat.hitDie?.sides ?? 8) === d ? "selected" : ""}>d${d}</option>`).join("")}
                </select></label>
              <label class="field"><span>Хиты (максимум)</span>
                <input type="number" min="1" data-bind="combat.hpMax" value="${doc.combat.hpMax}"></label>
              <label class="field"><span>Текущие хиты</span>
                <input type="number" min="0" data-bind="combat.hpCurrent" value="${doc.combat.hpCurrent}"></label>
              <label class="field"><span>Временные хиты</span>
                <input type="number" min="0" data-bind="combat.hpTemp" value="${doc.combat.hpTemp ?? 0}"></label>
              <label class="field"><span>Бонус инициативы</span>
                <input type="number" data-bind="combat.initiativeBonus" value="${doc.combat.initiativeBonus ?? 0}"></label>
              <label class="field"><span>Заклинательная характеристика</span>
                <select class="select" data-bind="combat.spellAbility">
                  <option value="">— нет —</option>
                  ${rules.STATS.map((s) => `<option value="${s}" ${doc.combat.spellAbility === s ? "selected" : ""}>${esc(rules.STAT_LABELS[s])}</option>`).join("")}
                </select></label>
              <label class="field field-wide"><span>Заметки по бою (состояния и прочее)</span>
                <textarea rows="2" data-bind="combat.notes">${esc(doc.combat.notes || "")}</textarea></label>
            </div>
            <div class="list-block" id="list-attacks">
              <div class="list-head">
                <h3>Атаки <span class="count-badge">${(doc.combat.attacks || []).length}</span></h3>
                <button class="btn btn-ghost btn-sm" data-cmd="add-atk">${ui.icon("plus", 15)} Добавить атаку</button>
              </div>
              ${(doc.combat.attacks || []).map((a, i) => attackRow(a, i)).join("") || '<p class="muted pad">Атаки не заданы.</p>'}
            </div>
          </section>

          <section class="panel">
            <h2>Инвентарь, способности и заклинания</h2>
            ${listSection("abilities", doc.abilities.map((a, i) => abilityRow(a, i)).join(""), "Добавьте способности из каталога или вручную.")}
            ${listSection("spells", doc.spells.map((s, i) => spellRow(s, i)).join(""), "Выберите заклинания из каталога — заодно подставятся круг и школа.")}
            ${listSection("inventory", doc.inventory.map((it, i) => itemRow(it, i)).join(""), "Соберите снаряжение из каталога или добавьте своё.")}
            <div class="currency-edit">
              <h3>Монеты</h3>
              ${["pp", "gp", "ep", "sp", "cp"].map((k) => `
                <label class="field in-num"><span>${k}</span>
                <input type="number" min="0" data-bind="currency.${k}" value="${doc.currency?.[k] ?? 0}"></label>`).join("")}
            </div>
          </section>

          <section class="panel">
            <h2>Личность и история</h2>
            <div class="form-grid four">
              <label class="field field-wide"><span>Черты характера</span><textarea rows="2" data-bind="traits.personality">${esc(doc.traits?.personality || "")}</textarea></label>
              <label class="field field-wide"><span>Идеалы</span><textarea rows="2" data-bind="traits.ideals">${esc(doc.traits?.ideals || "")}</textarea></label>
              <label class="field field-wide"><span>Привязанности</span><textarea rows="2" data-bind="traits.bonds">${esc(doc.traits?.bonds || "")}</textarea></label>
              <label class="field field-wide"><span>Слабости</span><textarea rows="2" data-bind="traits.flaws">${esc(doc.traits?.flaws || "")}</textarea></label>
            </div>
            <div class="form-grid four">
              ${["age", "height", "weight", "eyes", "hair", "skin"].map((k) => `<label class="field"><span>${({ age: "Возраст", height: "Рост", weight: "Вес", eyes: "Глаза", hair: "Волосы", skin: "Кожа" })[k]}</span>
                <input data-bind="appearance.${k}" value="${esc(doc.appearance?.[k] || "")}"></label>`).join("")}
              <label class="field field-wide"><span>Внешность (описание)</span><textarea rows="2" data-bind="appearance.description">${esc(doc.appearance?.description || "")}</textarea></label>
            </div>
            <label class="field field-wide"><span>История персонажа</span><textarea rows="5" data-bind="backstory" placeholder="Откуда герой родом и как оказался в путь…">${esc(doc.backstory)}</textarea></label>
            <label class="field field-wide"><span>Заметки мастера</span><textarea rows="2" data-bind="gmNotes" placeholder="Скрытые подробности для мастера">${esc(doc.gmNotes || "")}</textarea></label>
          </section>
        </div>

        <aside class="editor-side">
          <div class="calc-panel" id="calc-panel">
            <h2>Автоподсчёт</h2>
            <div class="calc-hero">
              <div class="calc-stat"><span>КД</span><b data-live="ac">${c.armorClass}</b></div>
              <div class="calc-stat"><span>Иниц.</span><b data-live="init">${rules.signed(c.initiative)}</b></div>
              <div class="calc-stat"><span>Мастерство</span><b data-live="pb">${rules.signed(c.proficiencyBonus)}</b></div>
            </div>
            <div class="calc-rows">
              <div class="calc-row"><span>Хиты (тек./макс.)</span><b data-live="hp">${doc.combat.hpCurrent}/${doc.combat.hpMax}</b></div>
              <div class="calc-row"><span>Средние хиты по кости</span><b data-live="hpSuggest">${c.suggestedHitPoints}</b></div>
              <div class="calc-row"><span>Кость хитов</span><b data-live="hitDice">${c.hitDice.label}</b></div>
              <div class="calc-row"><span>Пассивная Внимательность</span><b data-live="passive">${c.passivePerception}</b></div>
              <div class="calc-row"><span>Скорость</span><b data-live="speed">${c.speed} фт</b></div>
              <div class="calc-row"><span>Нагрузка / предел</span><b data-live="carry">${c.encumbrance} / ${c.carryingCapacity.carry} фн</b></div>
              <div class="calc-row"><span>Порог опыта</span><b data-live="xp">${c.xpThreshold} XP</b></div>
              ${c.spellcasting ? `
                <div class="calc-row"><span>Сл спасброска магии</span><b data-live="spellDC">${c.spellcasting.saveDC}</b></div>
                <div class="calc-row"><span>Бонус атаки магии</span><b data-live="spellAtk">${rules.signed(c.spellcasting.attackBonus)}</b></div>` : ""}
            </div>
            <h3>Модификаторы</h3>
            <div class="calc-mods">
              ${rules.STATS.map((s) => `<div class="calc-mod"><span>${esc(rules.STAT_SHORT[s])}</span><b data-live="mod.${s}">${rules.signed(c.modifiers[s])}</b></div>`).join("")}
            </div>
            <p class="muted small">Правила D&D 5e (2014): бонус мастерства растёт с уровнем, КД зависит от доспеха и Ловкости, средние хиты — по кости класса.</p>
          </div>
          <div class="editor-side-actions">
            ${!published
              ? `<button class="btn btn-primary btn-block" data-cmd="publish">${ui.icon("spark", 16)} Опубликовать</button>`
              : `<button class="btn btn-ghost btn-block" data-cmd="unpublish">Снять с публикации</button>`}
            <button class="btn btn-ghost btn-block" data-cmd="preview">Предпросмотр</button>
            <button class="btn btn-ghost btn-block" data-cmd="save">Сохранить</button>
          </div>
        </aside>
      </div>

      <datalist id="dl-races">${cat.races.map((r) => `<option value="${esc(r.name)}">`).join("")}</datalist>
      <datalist id="dl-classes">${cat.classNames().map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
      <datalist id="dl-subclasses">${cat.classes.flatMap((c2) => c2.subclasses.map((s) => `<option value="${esc(s)}">`)).join("")}</datalist>
      <datalist id="dl-align">${cat.alignments.map((a) => `<option value="${esc(a)}">`).join("")}</datalist>
      <datalist id="dl-bg">${cat.backgrounds.map((b) => `<option value="${esc(b)}">`).join("")}</datalist>
      <input type="file" id="avatar-file" accept="image/*" hidden>
    </section>`;

    updateComputed();
    bind(root);
  }

  function renderList(kind) {
    const container = document.getElementById("list-" + kind);
    if (!container) return;
    if (kind === "attacks") {
      render();
      return;
    }
    const gens = { abilities: abilityRow, spells: spellRow, inventory: itemRow };
    container.innerHTML = `
      <div class="list-head">
        <h3>${({ abilities: "Способности", spells: "Заклинания", inventory: "Инвентарь" })[kind]} <span class="count-badge">${doc[kind].length}</span></h3>
        <div class="list-btns">
          <button class="btn btn-ghost btn-sm" data-cmd="pick" data-arr="${kind}">${ui.icon("book", 15)} Из каталога</button>
          <button class="btn btn-ghost btn-sm" data-cmd="add-row" data-arr="${kind}">${ui.icon("plus", 15)} Вручную</button>
        </div>
      </div>
      ${doc[kind].length ? doc[kind].map((x, i) => gens[kind](x, i)).join("") : `<p class="muted pad">Пусто.</p>`}`;
  }

  // --- Привязка событий ---------------------------------------------------
  function bind(root) {
    root.addEventListener("input", (e) => {
      const b = e.target.closest("[data-bind]");
      if (b) {
        applyBind(b);
        if (b.dataset.bind === "class") refreshSubclasses();
        if (b.dataset.bind === "combat.armorType") toggleArmorAC();
        updateComputed();
        scheduleAutosave();
      }
    });

    root.addEventListener("click", (e) => {
      const step = e.target.closest("[data-step]");
      if (step) {
        const s = step.dataset.step, delta = Number(step.dataset.delta);
        doc.stats[s] = rules.clampInt((doc.stats[s] ?? 10) + delta, 1, 30);
        const input = step.parentElement.querySelector("input");
        input.value = doc.stats[s];
        updateComputed();
        scheduleAutosave();
        return;
      }
      const btn = e.target.closest("[data-cmd]");
      if (!btn) return;
      const cmd = btn.dataset.cmd;
      if (cmd === "save") saveNow();
      else if (cmd === "publish") openPublishFlow();
      else if (cmd === "unpublish") { doc.published = false; saveNow(); render(); }
      else if (cmd === "preview") openPreviewSheet();
      else if (cmd === "export") Codex.importexport.exportCharacter(doc);
      else if (cmd === "pick") openCatalogPicker(btn.dataset.arr);
      else if (cmd === "add-row") { addBlankRow(btn.dataset.arr); }
      else if (cmd === "del-row") { doc[btn.dataset.arr].splice(Number(btn.dataset.idx), 1); renderList(btn.dataset.arr); scheduleAutosave(); }
      else if (cmd === "add-atk") { doc.combat.attacks.push({ name: "", ability: "str", proficient: true, damageDice: "1d8", damageBonus: 0 }); render(); }
      else if (cmd === "del-atk") { doc.combat.attacks.splice(Number(btn.dataset.idx), 1); render(); }
      else if (cmd === "apply-class") applyClassData();
      else if (cmd === "pick-avatar") root.querySelector("#avatar-file").click();
      else if (cmd === "clear-avatar") { doc.avatar = ""; render(); scheduleAutosave(); }
    });

    root.querySelector("#avatar-file").addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!file) return;
      if (!/^image\//.test(file.type)) { ui.toast("Ожидалось изображение", "error"); return; }
      if (file.size > 500 * 1024) { ui.toast("Картинка слишком большая (лимит 500 КБ)", "error"); return; }
      const r = new FileReader();
      r.onload = () => {
        doc.avatar = String(r.result);
        const wrap = root.querySelector(".avatar-wrap");
        if (wrap) wrap.innerHTML = ui.avatarHtml(doc, "avatar-md");
        scheduleAutosave();
        ui.toast("Аватар обновлён", "success");
      };
      r.onerror = () => ui.toast("Не удалось прочитать файл", "error");
      r.readAsDataURL(file);
    });
  }

  function applyBind(b) {
    const path = b.dataset.bind;
    let val;
    if (b.type === "checkbox") val = b.checked;
    else if (b.type === "number") val = b.value === "" ? null : Number(b.value);
    else if (b.type === "select-one") {
      val = b.value;
      const isNum = path.endsWith("level") || path.endsWith("sides") || /quantity|weightLb|Bonus$|AC$|Max|Current|Temp|speed/.test(path.split(".").pop() || "");
      if (isNum) val = b.value === "" ? null : Number(b.value);
    } else val = b.value;
    setPath(doc, path, val);
  }

  function setPath(obj, path, val) {
    const parts = path.split(".");
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      cur[k] = cur[k] || (Number.isInteger(Number(parts[i + 1])) ? [] : {});
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = val;
  }

  function refreshSubclasses() {
    const dl = document.getElementById("dl-subclasses");
    if (!dl) return;
    const cls = Codex.catalog.findClass(doc.class);
    dl.innerHTML = cls ? cls.subclasses.map((s) => `<option value="${esc(s)}">`).join("") : Codex.catalog.classes.flatMap((c) => c.subclasses.map((s) => `<option value="${esc(s)}">`)).join("");
  }

  function toggleArmorAC() {
    const input = document.querySelector('[data-bind="combat.baseAC"]');
    if (input) input.disabled = doc.combat.armorType === "none";
  }

  function addBlankRow(kind) {
    const blanks = {
      abilities: { name: "", source: "", usage: "", description: "" },
      spells: { name: "", level: 0, school: "Ограждение", prepared: true, description: "" },
      inventory: { name: "", quantity: 1, equipped: false, weightLb: null, description: "" },
    };
    doc[kind].push(blanks[kind]);
    renderList(kind);
    const rows = document.querySelectorAll(`#list-${kind} .row-edit`);
    if (rows.length) rows[rows.length - 1].querySelector("input").focus();
  }

  function applyClassData() {
    const cls = Codex.catalog.findClass(doc.class);
    if (!cls) { ui.toast("Выберите класс из списка встроенных", "error"); return; }
    doc.saves = Object.fromEntries(rules.STATS.map((s) => [s, cls.saves.includes(s)]));
    doc.combat = doc.combat || {};
    doc.combat.hitDie = { sides: cls.hitDie };
    if (cls.spellAbility) doc.combat.spellAbility = cls.spellAbility;
    doc.updatedAt = schema.nowIso();
    render();
    ui.toast(`Данные класса «${cls.name}» применены: спасброски, кость d${cls.hitDie}${cls.spellAbility ? ", заклинательная характеристика" : ""}`, "success");
  }

  // --- Живой пересчёт ------------------------------------------------------
  function updateComputed() {
    const c = rules.calculate(doc);
    const set = (k, v) => {
      const nodes = document.querySelectorAll(`[data-live="${k}"]`);
      nodes.forEach((n) => { n.textContent = v; });
    };
    set("ac", c.armorClass);
    set("init", rules.signed(c.initiative));
    set("pb", rules.signed(c.proficiencyBonus));
    set("hp", `${doc.combat.hpCurrent ?? doc.combat.hpMax}/${doc.combat.hpMax}`);
    set("hpSuggest", c.suggestedHitPoints);
    set("hitDice", c.hitDice.label);
    set("passive", c.passivePerception);
    set("speed", c.speed + " фт");
    set("carry", `${c.encumbrance} / ${c.carryingCapacity.carry} фн`);
    set("xp", c.xpThreshold + " XP");
    if (c.spellcasting) {
      set("spellDC", c.spellcasting.saveDC);
      set("spellAtk", rules.signed(c.spellcasting.attackBonus));
    }
    rules.STATS.forEach((s) => set("mod." + s, rules.signed(c.modifiers[s])));
    c.attacks.forEach((a, i) => set("atk." + i, `${rules.signed(a.attackBonus)} · ${a.damage}`));
    updateSaveState();
  }

  function updateSaveState() {
    const el = document.getElementById("save-state");
    if (el) el.textContent = dirty ? "не сохранён" : "сохранено";
  }

  function scheduleAutosave() {
    dirty = true;
    updateSaveState();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveNow(true), 1200);
  }

  function saveNow(silent) {
    const res = schema.validate(doc);
    if (res.errors.length) {
      ui.toast(`Исправьте ошибки: ${res.errors[0].path} — ${res.errors[0].message}`, "error");
      return false;
    }
    state.upsertCharacter(doc);
    doc = state.getCharacter(doc.id) ? deep(state.getCharacter(doc.id)) : doc;
    dirty = false;
    updateSaveState();
    if (!silent) ui.toast("Персонаж сохранён", "success");
    return true;
  }

  // --- Предпросмотр и публикация -------------------------------------------
  function openPreviewSheet() {
    const m = ui.openModal({
      title: "Предпросмотр",
      wide: true,
      body: `<div id="preview-container"></div>`,
      footer: `<button class="btn btn-ghost" data-role="close">Закрыть</button>
               ${doc.published ? "" : `<button class="btn btn-primary" data-role="publish">${ui.icon("spark", 16)} Опубликовать</button>`}`,
    });
    Codex.publicView.renderSheet(m.body.querySelector("#preview-container"), doc, { preview: true, onClose: m.close });
    m.foot.querySelector('[data-role="close"]').addEventListener("click", m.close);
    const pub = m.foot.querySelector('[data-role="publish"]');
    if (pub) pub.addEventListener("click", () => {
      if (!(doc.name || "").trim()) { ui.toast("Укажите имя персонажа перед публикацией", "error"); return; }
      doc.published = true;
      saveNow(true);
      ui.toast("Персонаж опубликован", "success");
      m.close();
      render();
    });
  }

  function openPublishFlow() {
    if (!(doc.name || "").trim()) { ui.toast("Укажите имя персонажа перед публикацией", "error"); return; }
    openPreviewSheet();
  }

  // --- Каталог-пикер -------------------------------------------------------
  function openCatalogPicker(kind) {
    const labels = { abilities: "способность", spells: "заклинание", inventory: "предмет" };
    const catalogKey = kind === "inventory" ? "items" : kind;
    const builtin = kind === "abilities" ? Codex.catalog.builtinAbilities : kind === "spells" ? Codex.catalog.builtinSpells : Codex.catalog.builtinItems;
    const custom = state.getCatalogs()[catalogKey] || [];
    const all = [...custom.map((x) => ({ ...x, _custom: true })), ...builtin];
    const m = ui.openModal({
      title: "Выбрать " + labels[kind] + " из каталога",
      wide: true,
      body: `
        <label class="search modal-search">${ui.icon("search", 18)}
          <input id="picker-search" type="search" placeholder="Поиск…"></label>
        <div class="picker-list" id="picker-list"></div>`,
      footer: `<button class="btn btn-ghost" data-role="close">Закрыть</button>`,
    });
    m.foot.querySelector('[data-role="close"]').addEventListener("click", m.close);
    const searchEl = m.body.querySelector("#picker-search");
    const listEl = m.body.querySelector("#picker-list");

    function draw() {
      const q = (searchEl.value || "").trim().toLowerCase();
      const items = all.filter((x) => !q || (x.name + " " + (x.description || "")).toLowerCase().includes(q));
      listEl.innerHTML = items.map((x, i) => `<button class="picker-row" data-pick="${i}">
        <strong>${esc(x.name)}</strong>
        <span class="dim">${metaOf(x, kind)}</span>
        ${x.description ? `<span class="picker-desc">${esc(x.description)}</span>` : ""}
      </button>`).join("") || `<p class="muted pad">Ничего не найдено.</p>`;
      listEl.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => {
        const item = items[Number(b.dataset.pick)];
        if (!item) return;
        addToCharacter(kind, item);
        m.close();
        renderList(kind);
        ui.toast(`«${item.name}» добавлен`, "success");
      }));
    }

    function metaOf(x, k) {
      if (k === "spells") return `${Number(x.level) === 0 ? "заговор" : (x.level ?? 0) + " круг"} · ${esc(x.school || "")}`;
      if (k === "inventory") return `${esc(x.kind || "")}${x.weightLb ? " · " + x.weightLb + " фн" : ""}`;
      return esc((x.source || "") + (x.usage ? " · " + x.usage : ""));
    }

    searchEl.addEventListener("input", draw);
    draw();
  }

  function addToCharacter(kind, item) {
    if (kind === "abilities") {
      doc.abilities.push({ name: item.name, source: item.source || "", usage: item.usage || "", description: item.description || "" });
    } else if (kind === "spells") {
      doc.spells.push({ name: item.name, level: item.level ?? 0, school: item.school || "Ограждение", prepared: true, description: item.description || "" });
    } else {
      doc.inventory.push({ name: item.name, quantity: 1, equipped: false, weightLb: item.weightLb ?? null, description: item.description || "" });
    }
    scheduleAutosave();
  }

  Codex.editor = { open };
})();