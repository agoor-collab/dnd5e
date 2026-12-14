/*
 * importexport.js — импорт персонажа из JSON с проверкой файла,
 * экспорт шаблона JSON, готового персонажа и полного бэкапа.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});
  const schema = Codex.schema;
  const state = Codex.state;

  const MAX_FILE_BYTES = 3 * 1024 * 1024; // 3 МБ

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // --- Чтение файла -------------------------------------------------------
  function readFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error("Файл не выбран"));
      if (file.size > MAX_FILE_BYTES) return reject(new Error(`Файл больше ${MAX_FILE_BYTES / 1024 / 1024} МБ — слишком крупный`));
      const name = (file.name || "").toLowerCase();
      if (name && !name.endsWith(".json")) return reject(new Error("Ожидается файл .json"));
      const type = (file.type || "").toLowerCase();
      if (type && !/^(application\/(json|octet-stream|text\+json)|text\/plain)$/.test(type)) {
        return reject(new Error(`Неожиданный тип файла: ${file.type}`));
      }
      const r = new FileReader();
      r.onerror = () => reject(new Error("Не удалось прочитать файл"));
      r.onload = () => {
        try { resolve(String(r.result)); }
        catch (e) { reject(new Error("Ошибка чтения файла")); }
      };
      r.readAsText(file, "utf-8");
    });
  }

  function parseFile(file) {
    return readFile(file).then((text) => parseAndValidateText(text));
  }

  function parseAndValidateText(text) {
    const result = schema.parseAndValidate(text);
    // Доп. проверка: не пытается ли файл быть списком персонажей (бэкап).
    if (result.document === null || result.document === undefined) {
      // возможно массив — проверим отдельно
      let data = null;
      try { data = JSON.parse(text); } catch (e) { data = null; }
      if (Array.isArray(data)) {
        const results = data.map((d) => schema.parseAndValidate(JSON.stringify(d)));
        return { ok: results.every((r) => r.ok), kind: "array", items: results, errors: results.flatMap((r) => r.errors), warnings: results.flatMap((r) => r.warnings) };
      }
    }
    return { ...result, kind: "single", document: result.document };
  }

  // Разбор входного JSON: один персонаж, массив персонажей или бэкап.
  function extractDocuments(text) {
    let data;
    try { data = JSON.parse(text); }
    catch (e) { return { ok: false, error: "Ошибка JSON: " + e.message, docs: [] }; }
    if (Array.isArray(data)) return { ok: true, docs: data, kind: "array" };
    if (data && typeof data === "object" && Array.isArray(data.characters)) {
      return { ok: true, docs: data.characters, kind: "backup", catalogs: data.catalogs };
    }
    if (data && typeof data === "object") return { ok: true, docs: [data], kind: "single" };
    return { ok: false, error: "Ожидается объект персонажа, массив или бэкап", docs: [] };
  }

  // --- Экспорт ------------------------------------------------------------
  function download(filename, text, mime) {
    const blob = new Blob([text], { type: (mime || "application/json") + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 50);
  }

  function safeName(name) {
    const base = (name || "").trim().replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, "_");
    return base || "character";
  }

  function exportTemplate() {
    download("dnd-character-template.json", schema.exportTemplate());
  }

  function exportCharacter(doc) {
    const d = schema.normalize(doc);
    download(`character-${safeName(d.name)}.json`, schema.exportDocument(d));
  }

  function exportBackup() {
    const payload = {
      kind: "dnd-atlas-backup",
      schemaVersion: schema.SCHEMA_VERSION,
      exportedAt: schema.nowIso(),
      characters: state.getCharacters(),
      catalogs: state.getCatalogs(),
    };
    download(`dnd-atlas-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2));
  }

  // --- Форматирование отчёта валидации -----------------------------------
  function formatReport(result) {
    const lines = [];
    if (result.ok) {
      lines.push('<div class="report-ok">✓ Проверка пройдена</div>');
    } else {
      lines.push('<div class="report-err">✗ Обнаружены ошибки</div>');
    }
    const groups = [["errors", "Ошибки"], ["warnings", "Предупреждения"]];
    for (const [key, label] of groups) {
      const items = result[key] || [];
      if (!items.length) continue;
      lines.push(`<div class="report-group">${label} (${items.length})</div><ul>`);
      for (const it of items.slice(0, 30)) {
        lines.push(`<li><code>${esc(it.path || "$")}</code> — ${esc(it.message)}</li>`);
      }
      if (items.length > 30) lines.push(`<li>… и ещё ${items.length - 30}</li>`);
      lines.push("</ul>");
    }
    return lines.join("");
  }

  Codex.importexport = {
    MAX_FILE_BYTES, readFile, parseFile, parseAndValidateText, extractDocuments,
    exportTemplate, exportCharacter, exportBackup, download, formatReport, safeName,
  };
})();
