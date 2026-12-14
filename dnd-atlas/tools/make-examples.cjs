// Генерирует examples/template.json и examples/example-hero.json из самой схемы,
// чтобы примеры гарантированно проходили валидацию.
const fs = require("node:fs");
const path = require("node:path");
const ROOT = path.join(__dirname, "..");
const DIR = path.join(ROOT, "js");
const load = (n) => (0, eval)(fs.readFileSync(path.join(DIR, n), "utf8"));
["rules.js", "schema.js", "catalog.js", "seed.js"].forEach(load);
const Codex = globalThis.Codex;

const outDir = path.join(ROOT, "examples");
fs.mkdirSync(outDir, { recursive: true });

const tpl = JSON.parse(Codex.schema.exportTemplate());
fs.writeFileSync(path.join(outDir, "template.json"), JSON.stringify(tpl, null, 2), "utf8");

const hero = Codex.schema.normalize(Codex.seedCharacters()[0]);
hero.id = Codex.schema.genId();
hero.name = "Пример для импорта";
hero.published = false;
const text = JSON.stringify(hero, null, 2);
const check = Codex.schema.parseAndValidate(text);
if (!check.ok) {
  console.error("Пример не проходит валидацию:", check.errors);
  process.exit(1);
}
fs.writeFileSync(path.join(outDir, "example-hero.json"), text, "utf8");
console.log("examples/template.json и examples/example-hero.json созданы и валидны.");
console.log("Полей в схеме:", Object.keys(tpl).length, "· версия", tpl.schemaVersion);