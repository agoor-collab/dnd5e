/*
 * Тесты логики «Кодекса героев» (Node.js).
 * Запуск: node tests/run.test.cjs
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const DIR = path.join(__dirname, "..", "js");
function load(name) {
  const src = fs.readFileSync(path.join(DIR, name), "utf8");
  (0, eval)(src); // выполняем в общем scope, модули цепляются к globalThis.Codex
}
["rules.js", "schema.js", "catalog.js", "auth.js", "ui.js", "state.js", "importexport.js"].forEach(load);

const Codex = globalThis.Codex;
const rules = Codex.rules;
const schema = Codex.schema;
const auth = Codex.auth;
const io = Codex.importexport;

function doc(over) {
  return Object.assign(schema.emptyTemplate(), over || {});
}

// --- Правила D&D 5e -------------------------------------------------------
test("бонус мастерства по уровням", () => {
  for (const [lvl, pb] of [[1, 2], [4, 2], [5, 3], [8, 3], [9, 4], [12, 4], [13, 5], [16, 5], [17, 6], [20, 6]]) {
    assert.equal(rules.proficiencyBonus(lvl), pb, `уровень ${lvl}`);
  }
});

test("модификаторы характеристик, включая отрицательные", () => {
  assert.equal(rules.abilityModifier(7), -2);
  assert.equal(rules.abilityModifier(10), 0);
  assert.equal(rules.abilityModifier(11), 0);
  assert.equal(rules.abilityModifier(18), 4);
  assert.equal(rules.abilityModifier(3), -4);
});

test("КД: типы брони, ограничение ловкости, щит", () => {
  const dex18 = { dex: 4 };
  assert.equal(rules.armorClass({ armorType: "none", shield: true }, dex18), 16);
  assert.equal(rules.armorClass({ armorType: "light", baseAC: 12, shield: true }, dex18), 18);
  assert.equal(rules.armorClass({ armorType: "medium", baseAC: 14, shield: true }, dex18), 18);
  assert.equal(rules.armorClass({ armorType: "heavy", baseAC: 16, shield: true }, dex18), 18);
  assert.equal(rules.armorClass({ armorType: "medium", baseAC: 14 }, { dex: -1 }), 13);
});

test("навыки с экспертизой, спасброски, магия, инициатива", () => {
  const d = doc({
    level: 5,
    stats: { wis: 16, dex: 12 },
    skills: { perception: "expertise" },
    saves: { wis: true },
    combat: { spellAbility: "wis", initiativeBonus: 2, attacks: [] },
  });
  const c = rules.calculate(d);
  assert.equal(c.skills.perception.bonus, 9);
  assert.equal(c.passivePerception, 19);
  assert.equal(c.savingThrows.wis.bonus, 6);
  assert.equal(c.spellcasting.saveDC, 14);
  assert.equal(c.spellcasting.attackBonus, 6);
  assert.equal(c.initiative, 3);
});

test("хиты и кость хитов по классу", () => {
  const c = rules.calculate(doc({ level: 5, stats: { con: 14 }, combat: { attacks: [] } }));
  // d8: 1-й уровень 8 + 2 (ТЕЛ) = 10; ещё 4 уровня по (5 + 2) = 28; итого 38
  assert.equal(c.suggestedHitPoints, 38);
  assert.equal(c.hitDice.label, "5d8");
});

test("навыки: ранг — строка, бонус = мод + мастерство × ранг", () => {
  const c = rules.calculate(doc({
    level: 5,
    stats: { dex: 18, str: 10 },
    skills: { stealth: "expertise", perception: "proficient" },
    combat: { attacks: [] },
  }));
  // уровень 5 → бонус мастерства +3, Ловкость 18 → мод +4
  assert.equal(c.skills.stealth.rank, "expertise");
  assert.equal(c.skills.stealth.rankValue, 2);
  assert.equal(c.skills.stealth.bonus, 10); // 4 + 3×2
  assert.equal(c.skills.perception.rank, "proficient");
  assert.equal(c.skills.perception.bonus, 3); // Внимательность на МУД (10 → +0) + мастерство 3
  assert.equal(c.skills.athletics.rank, "none");
  assert.equal(c.skills.athletics.rankValue, 0);
  assert.equal(c.skills.athletics.bonus, 0); // СИЛ 10 → мод 0
});

test("грузоподъёмность и вес инвентаря", () => {
  assert.deepEqual(rules.carryingCapacity({ str: 15 }), { carry: 225, pushDragLift: 450 });
  assert.equal(rules.inventoryWeight([{ quantity: 2, weightLb: 3 }, { quantity: 1, weightLb: 1.5 }]), 7.5);
});

// --- Схема и валидация -----------------------------------------------------
test("валидация: приём корректного документа без ошибок", () => {
  const d = doc({ name: "Герой", class: "Воин" });
  const res = schema.validate(d);
  assert.equal(res.ok, true, JSON.stringify(res.errors));
});

test("валидация: ошибки на некорректных полях", () => {
  const d = doc({ name: "X", level: 99, stats: { str: 0 } });
  const res = schema.validate(d);
  assert.ok(res.errors.some((e) => e.path === "$.level"));
  assert.ok(res.errors.some((e) => e.path === "$.stats.str"));
});

test("валидация: предупреждение о неизвестных полях и пустом имени", () => {
  const d = doc({ name: "", futureField: 1 });
  const res = schema.validate(d);
  assert.ok(res.warnings.some((w) => w.path === "$.futureField"));
  assert.ok(res.warnings.some((w) => w.path === "$.name"));
});

test("нормализация приводит к актуальной схеме", () => {
  const d = doc({ level: 5 });
  delete d.id;
  delete d.combat;
  const n = schema.normalize(d);
  assert.equal(n.schemaVersion, "1.0");
  assert.ok(n.id);
  assert.ok(n.combat && Array.isArray(n.combat.attacks));
  assert.equal(n.level, 5);
});

test("parseAndValidate: плохой JSON возвращает ошибку", () => {
  const r = schema.parseAndValidate("{ not json");
  assert.equal(r.ok, false);
  assert.equal(r.document, null);
});

test("parseAndValidate: разбор и валидация JSON-строки", () => {
  const r = schema.parseAndValidate(JSON.stringify(doc({ name: "Тян" })));
  assert.equal(r.ok, true);
  assert.equal(r.document.name, "Тян");
});

test("экспорт шаблона и документа — валидный JSON", () => {
  const tpl = JSON.parse(schema.exportTemplate());
  assert.equal(tpl.schemaVersion, "1.0");
  const out = JSON.parse(schema.exportDocument(doc({ name: "Экспорт" })));
  assert.equal(out.name, "Экспорт");
});

// --- Импорт/экспорт ---------------------------------------------------------
test("extractDocuments: один персонаж, массив, бэкап", () => {
  const one = io.extractDocuments(JSON.stringify(doc({ name: "A" })));
  assert.equal(one.kind, "single");
  assert.equal(one.docs.length, 1);

  const arr = io.extractDocuments(JSON.stringify([doc({ name: "A" }), doc({ name: "B" })]));
  assert.equal(arr.kind, "array");
  assert.equal(arr.docs.length, 2);

  const bak = io.extractDocuments(JSON.stringify({ kind: "dnd-atlas-backup", characters: [doc({ name: "A" })], catalogs: { spells: [] } }));
  assert.equal(bak.kind, "backup");
  assert.equal(bak.docs.length, 1);
});

test("импорт с ошибкой: лишнее поле — предупреждение, не ошибка", () => {
  const r = io.parseAndValidateText(JSON.stringify(doc({ name: "OK", foo: 1 })));
  assert.equal(r.ok, true);
  assert.ok(r.warnings.some((w) => w.path === "$.foo"));
});

// --- Криптография авторизации ----------------------------------------------
test("SHA-256 известный вектор", () => {
  assert.equal(auth.sha256(new TextEncoder().encode("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("PBKDF2-SHA256 известный вектор (RFC 7914)", () => {
  // PBKDF2-HMAC-SHA256: P="password", S="salt", c=1, dkLen=32
  const expected = "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b";
  assert.equal(auth.pbkdf2("password", "73616c74", 1, 32), expected);
});

// --- Хранилище (в памяти, без localStorage в Node) --------------------------
test("хранилище: upsert/get/delete/duplicate/published", () => {
  const state = Codex.state;
  const d = doc({ name: "Хранилище" });
  const saved = state.upsertCharacter(d);
  assert.equal(state.getCharacter(saved.id).name, "Хранилище");
  assert.equal(state.getCharacters().length, 1);
  const copy = state.duplicateCharacter(saved.id);
  assert.equal(copy.name, "Хранилище (копия)");
  assert.equal(copy.published, false);
  state.upsertCharacter({ ...saved, published: true });
  assert.equal(state.publishedCharacters().length, 1);
  state.deleteCharacter(saved.id);
  state.deleteCharacter(copy.id);
  assert.equal(state.getCharacters().length, 0);
});

test("валидация списков и боевых блоков отчитывается без падения", () => {
  const d = doc({
    combat: { armorType: "xxx", hpMax: -1, attacks: [{ name: 5, ability: "zzz" }] },
  });
  d.abilities = [{ name: 123 }];
  d.spells = [{ name: "X", level: 99, school: "Ложь" }];
  d.inventory = [{ name: "Y", quantity: -3, equipped: "yes" }];
  const res = schema.validate(d);
  const paths = res.errors.map((e) => e.path);
  assert.ok(paths.includes("$.combat.armorType"));
  assert.ok(paths.includes("$.combat.hpMax"));
  assert.ok(paths.some((p) => p.startsWith("$.combat.attacks[0]")));
  assert.ok(paths.includes("$.abilities[0].name"));
  assert.ok(paths.includes("$.spells[0].level"));
  assert.ok(paths.includes("$.spells[0].school"));
  assert.ok(paths.includes("$.inventory[0].quantity"));
  assert.ok(paths.includes("$.inventory[0].equipped"));
  assert.equal(res.ok, false);
});

// --- Каталоги ---------------------------------------------------------------
test("каталог: поиск класса и подклассов", () => {
  const cls = Codex.catalog.findClass("Воин");
  assert.ok(cls);
  assert.equal(cls.hitDie, 10);
  assert.ok(Codex.catalog.subclassesOf("Воин").includes("Чемпион"));
  assert.equal(Codex.catalog.findClass("Нет такой"), null);
});

console.log("\nВсе тесты пройдены.");