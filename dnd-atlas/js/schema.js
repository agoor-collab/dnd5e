/*
 * schema.js — версия схемы, валидация, нормализация, шаблон, миграции.
 * Валидация не бросает исключений: возвращает { ok, errors[], warnings[] }.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const rules = Codex.rules;
  const STATS = rules.STATS;
  const SKILLS = Object.keys(rules.SKILLS);

  const SCHEMA_VERSION = "1.0";

  const SKILL_RANKS = ["none", "proficient", "expertise"];
  const ARMOR_TYPES = ["none", "light", "medium", "heavy"];
  const SCHOOLS = ["Ограждение", "Вызов", "Прорицание", "Чары", "Изменение", "Некромантия", "Иллюзия", "Преобразование"];

  function emptyTemplate() {
    return {
      schemaVersion: SCHEMA_VERSION,
      id: genId(),
      name: "",
      avatar: "",
      description: "",
      race: "",
      subrace: "",
      class: "",
      subclass: "",
      level: 1,
      alignment: "",
      background: "",
      experience: 0,
      stats: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      saves: { str: false, dex: false, con: false, int: false, wis: false, cha: false },
      skills: Object.fromEntries(SKILLS.map((k) => [k, "none"])),
      combat: {
        armorType: "none", baseAC: 10, shield: false, acBonus: 0, acOverride: null,
        hpMax: 1, hpCurrent: 1, hpTemp: 0, hpOverride: null,
        hitDie: { sides: 8 },
        speed: 30, initiativeBonus: 0, initiativeOverride: null,
        spellAbility: "",
        attacks: [], conditions: [], notes: "",
      },
      abilities: [],
      spells: [],
      inventory: [],
      currency: { pp: 0, gp: 0, ep: 0, sp: 0, cp: 0 },
      traits: { personality: "", ideals: "", bonds: "", flaws: "" },
      appearance: { age: "", height: "", weight: "", eyes: "", hair: "", skin: "", description: "" },
      backstory: "",
      gmNotes: "",
      published: false,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
  }

  function genId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return "c_" + crypto.randomUUID();
    return "c_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function nowIso() { return new Date().toISOString(); }

  // --- Валидация ---------------------------------------------------------
  function isObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function isStr(v) { return typeof v === "string"; }
  function isInt(v) { return typeof v === "number" && Number.isInteger(v); }
  function isBool(v) { return typeof v === "boolean"; }

  function validate(doc) {
    const errors = [];
    const warnings = [];
    const p = (path) => (path === "$" ? "$" : path);

    function err(path, msg) { errors.push({ path, message: msg, level: "error" }); }
    function warn(path, msg) { warnings.push({ path, message: msg, level: "warning" }); }

    if (!isObj(doc)) { err("$", "Ожидается объект персонажа"); return { ok: false, errors, warnings }; }

    // Схема-версия (обязательна при импорте; мягкая проверка).
    if (doc.schemaVersion === undefined) {
      warn("$.schemaVersion", "Отсутствует версия схемы — будет принята " + SCHEMA_VERSION);
    } else if (!isStr(doc.schemaVersion) && !isInt(doc.schemaVersion)) {
      err("$.schemaVersion", "Ожидается строка версии схемы");
    }

    // id
    if (doc.id !== undefined && !isStr(doc.id)) err("$.id", "Ожидается строка-идентификатор");
    if (doc.id !== undefined && !doc.id.trim()) err("$.id", "Идентификатор не может быть пустым");

    // Текстовые поля с лимитами.
    const shortText = ["name", "race", "subrace", "class", "subclass", "alignment", "background"];
    for (const f of shortText) {
      if (doc[f] !== undefined) {
        if (!isStr(doc[f])) err("$." + f, "Ожидается строка");
        else if (doc[f].length > 120) err("$." + f, "Не длиннее 120 символов");
      }
    }
    for (const f of ["description", "backstory", "gmNotes"]) {
      if (doc[f] !== undefined) {
        if (!isStr(doc[f])) err("$." + f, "Ожидается строка");
        else if (doc[f].length > 20000) err("$." + f, "Не длиннее 20000 символов");
      }
    }
    if (isStr(doc.name) && !doc.name.trim()) warn("$.name", "Имя пустое — обязательно для публикации");

    // avatar
    if (doc.avatar !== undefined) {
      if (!isStr(doc.avatar)) err("$.avatar", "Ожидается строка-URL аватара");
      else if (doc.avatar && !validAvatar(doc.avatar)) err("$.avatar", "Допустимы https/data:/путь к изображению");
    }

    // level
    if (doc.level !== undefined) {
      if (!isInt(doc.level)) err("$.level", "Ожидается целое число");
      else if (doc.level < 1 || doc.level > 20) err("$.level", "Уровень от 1 до 20");
    }
    // experience
    if (doc.experience !== undefined) {
      if (!isInt(doc.experience) || doc.experience < 0) err("$.experience", "Ожидается неотрицательное целое");
    }

    // stats
    if (doc.stats !== undefined) {
      if (!isObj(doc.stats)) err("$.stats", "Ожидается объект характеристик");
      else for (const s of STATS) {
        const v = doc.stats[s];
        if (v === undefined) warn("$.stats." + s, "Характеристика не указана, принято 10");
        else if (!isInt(v) || v < 1 || v > 30) err("$.stats." + s, "Значение от 1 до 30");
      }
    }

    // saves / skills
    if (doc.saves !== undefined) {
      if (!isObj(doc.saves)) err("$.saves", "Ожидается объект");
      else for (const s of STATS) if (doc.saves[s] !== undefined && !isBool(doc.saves[s])) err("$.saves." + s, "Ожидается true/false");
    }
    if (doc.skills !== undefined) {
      if (!isObj(doc.skills)) err("$.skills", "Ожидается объект");
      else for (const k of Object.keys(doc.skills)) {
        if (!SKILLS.includes(k)) warn("$.skills." + k, "Неизвестный навык — будет пропущен");
        else if (!SKILL_RANKS.includes(doc.skills[k])) err("$.skills." + k, "Допустимы: none, proficient, expertise");
      }
    }

    // combat
    if (doc.combat !== undefined) {
      if (!isObj(doc.combat)) err("$.combat", "Ожидается объект боевых параметров");
      else validateCombat(doc.combat, errors, warnings);
    }

    // Списки записей: abilities, spells, inventory, attacks внутри combat.
    if (doc.abilities !== undefined) validateList(doc.abilities, "$.abilities", abilityEntry, errors, warnings);
    if (doc.spells !== undefined) validateList(doc.spells, "$.spells", spellEntry, errors, warnings);
    if (doc.inventory !== undefined) validateList(doc.inventory, "$.inventory", inventoryEntry, errors, warnings);

    // currency
    if (doc.currency !== undefined) {
      if (!isObj(doc.currency)) err("$.currency", "Ожидается объект");
      else for (const c of ["pp", "gp", "ep", "sp", "cp"]) {
        if (doc.currency[c] !== undefined && (!isInt(doc.currency[c]) || doc.currency[c] < 0))
          err("$.currency." + c, "Ожидается неотрицательное целое");
      }
    }

    // traits / appearance
    if (doc.traits !== undefined) {
      if (!isObj(doc.traits)) err("$.traits", "Ожидается объект");
      else for (const f of ["personality", "ideals", "bonds", "flaws"]) {
        if (doc.traits[f] !== undefined && !isStr(doc.traits[f])) err("$.traits." + f, "Ожидается строка");
      }
    }
    if (doc.appearance !== undefined) {
      if (!isObj(doc.appearance)) err("$.appearance", "Ожидается объект");
      else {
        for (const f of ["age", "height", "weight", "eyes", "hair", "skin"]) {
          if (doc.appearance[f] !== undefined && !isStr(doc.appearance[f])) err("$.appearance." + f, "Ожидается строка");
        }
        if (doc.appearance.description !== undefined && !isStr(doc.appearance.description))
          err("$.appearance.description", "Ожидается строка");
      }
    }

    if (doc.published !== undefined && !isBool(doc.published)) err("$.published", "Ожидается true/false");
    for (const f of ["createdAt", "updatedAt"]) {
      if (doc[f] !== undefined && !isStr(doc[f])) err("$." + f, "Ожидается строка даты ISO");
    }

    // Неизвестные поля — предупреждение (прямой совместимости), не ошибка.
    const known = new Set(templateKeys());
    if (isObj(doc)) for (const k of Object.keys(doc)) {
      if (!known.has(k)) warn("$." + k, "Неизвестное поле — будет сохранено, но не используется");
    }

    return { ok: errors.length === 0, errors, warnings };
  }

  function templateKeys() {
    return Object.keys(emptyTemplate());
  }

  // Обёртки над массивами отчёта для вспомогательных валидаторов.
  function push(errors, warnings) {
    return {
      err: (path, msg) => errors.push({ path, message: msg, level: "error" }),
      warn: (path, msg) => warnings.push({ path, message: msg, level: "warning" }),
    };
  }

  function validateCombat(c, errors, warnings) {
    const { err } = push(errors, warnings);
    if (c.armorType !== undefined && !ARMOR_TYPES.includes(c.armorType)) err("$.combat.armorType", "Тип: none/light/medium/heavy");
    for (const f of ["baseAC", "acBonus", "speed", "initiativeBonus"]) {
      if (c[f] !== undefined && !isInt(c[f])) err("$.combat." + f, "Ожидается целое число");
    }
    for (const f of ["shield"]) {
      if (c[f] !== undefined && !isBool(c[f])) err("$.combat." + f, "Ожидается true/false");
    }
    for (const f of ["acOverride", "hpOverride", "initiativeOverride"]) {
      if (c[f] !== undefined && c[f] !== null && !isInt(c[f])) err("$.combat." + f, "Ожидается целое или null");
    }
    for (const f of ["hpMax", "hpCurrent", "hpTemp"]) {
      if (c[f] !== undefined && (!isInt(c[f]) || c[f] < 0)) err("$.combat." + f, "Ожидается неотрицательное целое");
    }
    if (c.spellAbility !== undefined && c.spellAbility !== "" && !STATS.includes(c.spellAbility))
      err("$.combat.spellAbility", "Способность: str/dex/con/int/wis/cha");
    if (c.attacks !== undefined) validateList(c.attacks, "$.combat.attacks", attackEntry, errors, warnings);
    if (c.conditions !== undefined) {
      if (!Array.isArray(c.conditions)) err("$.combat.conditions", "Ожидается список строк");
      else c.conditions.forEach((x, i) => { if (!isStr(x)) err("$.combat.conditions[" + i + "]", "Ожидается строка"); });
    }
    if (c.notes !== undefined && !isStr(c.notes)) err("$.combat.notes", "Ожидается строка");
  }

  function validateList(list, path, entryFn, errors, warnings) {
    const { err, warn } = push(errors, warnings);
    if (!Array.isArray(list)) { err(path, "Ожидается список"); return; }
    if (list.length > 500) warn(path, "Слишком длинный список (ограничение 500) — лишнее будет отброшено");
    list.forEach((item, i) => entryFn(item, path + "[" + i + "]", errors, warnings));
  }

  function entryBase(item, path, errors, warnings) {
    const { err } = push(errors, warnings);
    if (!isObj(item)) { err(path, "Ожидается объект"); return false; }
    if (item.name !== undefined && !isStr(item.name)) err(path + ".name", "Ожидается строка");
    if (item.description !== undefined && !isStr(item.description)) err(path + ".description", "Ожидается строка");
    return true;
  }

  function abilityEntry(item, path, errors, warnings) {
    const { err } = push(errors, warnings);
    if (!entryBase(item, path, errors, warnings)) return;
    if (item.source !== undefined && !isStr(item.source)) err(path + ".source", "Ожидается строка");
    if (item.usage !== undefined && !isStr(item.usage)) err(path + ".usage", "Ожидается строка");
  }

  function spellEntry(item, path, errors, warnings) {
    const { err } = push(errors, warnings);
    if (!entryBase(item, path, errors, warnings)) return;
    if (item.level !== undefined && (!isInt(item.level) || item.level < 0 || item.level > 9))
      err(path + ".level", "Круг 0-9");
    if (item.school !== undefined && !SCHOOLS.includes(item.school)) err(path + ".school", "Неизвестная школа");
    if (item.prepared !== undefined && !isBool(item.prepared)) err(path + ".prepared", "Ожидается true/false");
  }

  function inventoryEntry(item, path, errors, warnings) {
    const { err } = push(errors, warnings);
    if (!entryBase(item, path, errors, warnings)) return;
    if (item.quantity !== undefined && (!isInt(item.quantity) || item.quantity < 0))
      err(path + ".quantity", "Неотрицательное целое");
    if (item.equipped !== undefined && !isBool(item.equipped)) err(path + ".equipped", "Ожидается true/false");
    if (item.weightLb !== undefined && (typeof item.weightLb !== "number")) err(path + ".weightLb", "Ожидается число");
  }

  function attackEntry(item, path, errors, warnings) {
    const { err } = push(errors, warnings);
    if (!entryBase(item, path, errors, warnings)) return;
    if (item.ability !== undefined && !STATS.includes(item.ability)) err(path + ".ability", "Способность: str/dex/...");
    if (item.proficient !== undefined && !isBool(item.proficient)) err(path + ".proficient", "Ожидается true/false");
    if (item.damageDice !== undefined && !isStr(item.damageDice)) err(path + ".damageDice", "Ожидается строка, напр. 1d8");
  }

  function validAvatar(v) {
    if (v.length > 4096) return false;
    if (/^https:\/\/.+/i.test(v)) return true;
    if (/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/i.test(v)) return true;
    if (/^\/?art\/[\w\-.]+\.(svg|png|jpe?g|webp)$/i.test(v)) return true;
    return false;
  }

  // --- Нормализация: привести импортированный документ к актуальной схеме ---
  function normalize(doc) {
    const base = emptyTemplate();
    const out = mergeDeep(base, doc, true);
    out.schemaVersion = SCHEMA_VERSION;
    // Гарантии целостности.
    if (!out.id || !isStr(out.id)) out.id = genId();
    out.level = rules.clampInt(out.level, 1, 20);
    for (const s of STATS) out.stats[s] = rules.clampInt(out.stats[s] ?? 10, 1, 30);
    out.combat = out.combat || {};
    out.combat.attacks = Array.isArray(out.combat.attacks) ? out.combat.attacks : [];
    out.abilities = Array.isArray(out.abilities) ? out.abilities.slice(0, 500) : [];
    out.spells = Array.isArray(out.spells) ? out.spells.slice(0, 500) : [];
    out.inventory = Array.isArray(out.inventory) ? out.inventory.slice(0, 500) : [];
    out.published = !!out.published;
    out.createdAt = out.createdAt || nowIso();
    out.updatedAt = nowIso();
    return out;
  }

  // Глубокое слияние: источник перекрывает базу; preserveUnknown сохраняет лишние поля.
  function mergeDeep(base, src, preserveUnknown) {
    if (!isObj(src)) return base;
    const out = Array.isArray(base) ? base.slice() : { ...base };
    for (const k of Object.keys(src)) {
      const sv = src[k];
      if (sv === null || sv === undefined) continue;
      if (isObj(sv) && isObj(base[k])) out[k] = mergeDeep(base[k], sv, preserveUnknown);
      else if (Array.isArray(sv)) out[k] = sv.slice();
      else out[k] = sv;
    }
    return out;
  }

  // Миграции на будущее: формат версии→актуальная. Пока одна версия.
  function migrate(doc) {
    if (!isObj(doc)) return emptyTemplate();
    let v = doc.schemaVersion;
    if (typeof v === "number") v = "1.0";
    if (!v) v = "1.0";
    // В будущем: if (v === "1.0") doc = migrateTo_1_1(doc);
    doc.schemaVersion = SCHEMA_VERSION;
    return doc;
  }

  // Экспорт шаблона (пустой персонаж) и готового персонажа в строку JSON.
  function exportTemplate() {
    const t = emptyTemplate();
    return JSON.stringify(t, null, 2);
  }

  function exportDocument(doc) {
    return JSON.stringify(normalize(doc), null, 2);
  }

  // Проверка строки JSON: разбор + валидация.
  function parseAndValidate(text) {
    let data;
    try { data = JSON.parse(text); }
    catch (e) { return { ok: false, errors: [{ path: "$", message: "Ошибка JSON: " + e.message, level: "error" }], warnings: [], document: null }; }
    const migrated = migrate(data);
    const res = validate(migrated);
    return { ...res, document: res.ok ? normalize(migrated) : migrated };
  }

  Codex.schema = {
    SCHEMA_VERSION, SKILL_RANKS, ARMOR_TYPES, SCHOOLS,
    emptyTemplate, genId, nowIso, validate, normalize, migrate,
    mergeDeep, exportTemplate, exportDocument, parseAndValidate,
    isObj, isStr, isInt, isBool,
  };
})();
