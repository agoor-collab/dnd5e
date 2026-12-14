/*
 * state.js — хранилище данных: localStorage с резервом в память.
 * Держит персонажей, пользовательские каталоги и черновик редактора.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const schema = Codex.schema;

  const KEY_CHARS = "codex.characters.v1";
  const KEY_CATS = "codex.catalogs.v1";
  const KEY_DRAFT = "codex.draft.v1";
  const KEY_META = "codex.meta.v1";

  // Резервное хранилище в памяти, если localStorage недоступен.
  const mem = {};
  let usingMemory = false;

  const store = {
    get(key) {
      try {
        const v = localStorage.getItem(key);
        return v === null ? (key in mem ? mem[key] : null) : v;
      } catch (e) { usingMemory = true; return key in mem ? mem[key] : null; }
    },
    set(key, val) {
      mem[key] = val;
      try { localStorage.setItem(key, val); } catch (e) { usingMemory = true; }
    },
    remove(key) {
      delete mem[key];
      try { localStorage.removeItem(key); } catch (e) { usingMemory = true; }
    },
  };

  function readJSON(key, fallback) {
    const raw = store.get(key);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }
  function writeJSON(key, val) { store.set(key, JSON.stringify(val)); }

  // --- Персонажи ---------------------------------------------------------
  function getCharacters() {
    const list = readJSON(KEY_CHARS, null);
    if (!Array.isArray(list)) return [];
    return list.map((d) => schema.normalize(d));
  }
  function saveCharacters(list) {
    writeJSON(KEY_CHARS, list.map((d) => schema.normalize(d)));
  }
  function getCharacter(id) {
    return getCharacters().find((c) => c.id === id) || null;
  }
  function upsertCharacter(doc) {
    const list = getCharacters();
    const normalized = schema.normalize(doc);
    const idx = list.findIndex((c) => c.id === normalized.id);
    const now = schema.nowIso();
    if (idx >= 0) {
      normalized.createdAt = list[idx].createdAt || normalized.createdAt;
      normalized.updatedAt = now;
      list[idx] = normalized;
    } else {
      normalized.createdAt = normalized.createdAt || now;
      normalized.updatedAt = now;
      list.push(normalized);
    }
    saveCharacters(list);
    return normalized;
  }
  function deleteCharacter(id) {
    const list = getCharacters().filter((c) => c.id !== id);
    saveCharacters(list);
  }
  function duplicateCharacter(id) {
    const src = getCharacter(id);
    if (!src) return null;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = schema.genId();
    copy.name = (src.name || "Без имени") + " (копия)";
    copy.published = false;
    copy.createdAt = schema.nowIso();
    copy.updatedAt = schema.nowIso();
    return upsertCharacter(copy);
  }
  function publishedCharacters() {
    return getCharacters().filter((c) => c.published && (c.name || "").trim());
  }

  // --- Каталоги (пользовательские дополнения поверх встроенных) -----------
  function getCatalogs() {
    const defaults = { abilities: [], spells: [], items: [], races: [], classes: [] };
    const stored = readJSON(KEY_CATS, null);
    if (!stored) return defaults;
    return { ...defaults, ...stored };
  }
  function saveCatalogs(cats) { writeJSON(KEY_CATS, cats); }

  // --- Черновик редактора -------------------------------------------------
  function setDraft(doc) { writeJSON(KEY_DRAFT, doc); }
  function getDraft() { return readJSON(KEY_DRAFT, null); }
  function clearDraft() { store.remove(KEY_DRAFT); }

  function isMemoryMode() { return usingMemory; }

  // --- Сиды: демо-персонажи при первом запуске ----------------------------
  function seedIfEmpty() {
    const meta = readJSON(KEY_META, {});
    if (meta.seeded) return;
    const existing = readJSON(KEY_CHARS, null);
    if (!Array.isArray(existing) || existing.length === 0) {
      const seeds = (Codex.seedCharacters && Codex.seedCharacters()) || [];
      const normalized = seeds.map((s) => schema.normalize(s));
      saveCharacters(normalized);
    }
    meta.seeded = true;
    writeJSON(KEY_META, meta);
  }

  function resetAll() {
    store.remove(KEY_CHARS);
    store.remove(KEY_DRAFT);
    // catalogs и auth не трогаем — это пользовательские настройки.
    writeJSON(KEY_META, { seeded: false });
  }

  function importMerge(doc) {
    const list = getCharacters();
    // Дубликат id → создаём новый id, чтобы не затирать чужую карточку.
    if (list.some((c) => c.id === doc.id)) {
      doc = JSON.parse(JSON.stringify(doc));
      doc.id = schema.genId();
      doc.name = (doc.name || "Без имени") + " (импорт)";
    }
    return upsertCharacter(doc);
  }

  Codex.state = {
    getCharacters, saveCharacters, getCharacter, upsertCharacter, deleteCharacter,
    duplicateCharacter, publishedCharacters, getCatalogs, saveCatalogs,
    setDraft, getDraft, clearDraft, seedIfEmpty, resetAll, importMerge, isMemoryMode,
    store,
  };
})();