/*
 * rules.js — D&D 5e (2014) автоподсчёт модификаторов, бонусов и производных значений.
 * Чистые функции, без DOM. Используются редактором и предпросмотром.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});

  const STATS = ["str", "dex", "con", "int", "wis", "cha"];
  const SKILLS = {
    acrobatics: "dex", animalHandling: "wis", arcana: "int", athletics: "str",
    deception: "cha", history: "int", insight: "wis", intimidation: "cha",
    investigation: "int", medicine: "wis", nature: "int", perception: "wis",
    performance: "cha", persuasion: "cha", religion: "int", sleightOfHand: "dex",
    stealth: "dex", survival: "wis",
  };

  const SKILL_LABELS = {
    acrobatics: "Акробатика", animalHandling: "Уход за животными", arcana: "Магия",
    athletics: "Атлетика", deception: "Обман", history: "История", insight: "Проницательность",
    intimidation: "Запугивание", investigation: "Анализ", medicine: "Медицина",
    nature: "Природа", perception: "Внимательность", performance: "Выступление",
    persuasion: "Убеждение", religion: "Религия", sleightOfHand: "Ловкость рук",
    stealth: "Скрытность", survival: "Выживание",
  };

  const STAT_LABELS = {
    str: "Сила", dex: "Ловкость", con: "Телосложение", int: "Интеллект",
    wis: "Мудрость", cha: "Харизма",
  };

  const STAT_SHORT = { str: "СИЛ", dex: "ЛОВ", con: "ТЕЛ", int: "ИНТ", wis: "МУД", cha: "ХАР" };

  // Бонус мастерства по уровню: 1-4→2, 5-8→3, 9-12→4, 13-16→5, 17-20→6.
  function proficiencyBonus(level) {
    const lvl = clampInt(level, 1, 20);
    return 2 + Math.floor((lvl - 1) / 4);
  }

  function abilityModifier(score) {
    return Math.floor((clampInt(score, 1, 30) - 10) / 2);
  }

  function modifiers(stats) {
    const out = {};
    for (const s of STATS) out[s] = abilityModifier(stats[s] ?? 10);
    return out;
  }

  // Таблица порогов опыта по уровням (2014).
  const XP_THRESHOLDS = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

  function xpForLevel(level) {
    return XP_THRESHOLDS[clampInt(level, 1, 20) - 1] ?? 0;
  }

  function levelFromXp(xp) {
    const v = Math.max(0, Math.floor(Number(xp) || 0));
    for (let i = XP_THRESHOLDS.length - 1; i >= 0; i--) {
      if (v >= XP_THRESHOLDS[i]) return i + 1;
    }
    return 1;
  }

  // Бонус навыка: модификатор + (none|proficient|expertise)*бонус мастерства.
  function skillRank(rank) {
    return rank === "expertise" ? 2 : rank === "proficient" ? 1 : 0;
  }

  function skills(stats, skillsMap, level) {
    const mods = modifiers(stats);
    const pb = proficiencyBonus(level);
    const out = {};
    for (const key of Object.keys(SKILLS)) {
      const stat = SKILLS[key];
      const rank = (skillsMap && skillsMap[key]) || "none"; // "none" | "proficient" | "expertise"
      const rankValue = skillRank(rank); // 0 | 1 | 2 — множитель бонуса мастерства
      out[key] = {
        stat, label: SKILL_LABELS[key],
        mod: mods[stat],
        bonus: mods[stat] + pb * rankValue,
        rank, rankValue,
      };
    }
    return out;
  }

  function savingThrows(stats, savesMap, level) {
    const mods = modifiers(stats);
    const pb = proficiencyBonus(level);
    const out = {};
    for (const s of STATS) {
      const prof = !!(savesMap && savesMap[s]);
      out[s] = { mod: mods[s], bonus: mods[s] + (prof ? pb : 0), proficient: prof };
    }
    return out;
  }

  // Класс брони: 10 без доспеха, иначе baseAC; модификатор ловкости ограничен типом.
  function armorClass(combat, mods) {
    const c = combat || {};
    const dex = (mods && mods.dex) ?? 0;
    const type = c.armorType || "none";
    const base = type === "none" ? 10 : clampInt(c.baseAC ?? 10, 0, 40);
    const cap = type === "none" ? dex : type === "light" ? dex : type === "medium" ? Math.min(2, dex) : 0;
    const shield = c.shield ? 2 : 0;
    const bonus = clampInt(c.acBonus ?? 0, -20, 20);
    let ac = base + cap + shield + bonus;
    if (typeof c.acOverride === "number") ac = clampInt(c.acOverride, -10, 60);
    return ac;
  }

  function initiative(combat, mods) {
    const c = combat || {};
    const dex = (mods && mods.dex) ?? 0;
    if (typeof c.initiativeOverride === "number") return clampInt(c.initiativeOverride, -20, 30);
    return dex + clampInt(c.initiativeBonus ?? 0, -30, 30);
  }

  function spellcasting(combat, mods, level) {
    const c = combat || {};
    const ability = c.spellAbility;
    if (!ability || !STATS.includes(ability)) return null;
    const pb = proficiencyBonus(level);
    const mod = (mods && mods[ability]) ?? abilityModifier(10);
    return { ability, mod, saveDC: 8 + pb + mod, attackBonus: pb + mod, proficiencyBonus: pb };
  }

  function passivePerception(skillsResult) {
    const perc = skillsResult && skillsResult.perception;
    const bonus = perc ? perc.bonus : 0;
    return 10 + bonus;
  }

  function carryingCapacity(stats) {
    const str = clampInt(stats && stats.str, 1, 30);
    return { carry: str * 15, pushDragLift: str * 30 };
  }

  // Очки здоровья по кости хитов (среднее значение за уровень после первого).
  function averageHitPoints(combat, stats, level, classHitDie) {
    const c = combat || {};
    if (typeof c.hpOverride === "number") return clampInt(c.hpOverride, 0, 1000);
    const die = clampInt(classHitDie || (c.hitDie && c.hitDie.sides) || 8, 1, 20);
    const conMod = abilityModifier((stats && stats.con) ?? 10);
    const lvl = clampInt(level, 1, 20);
    const perLevel = Math.floor(die / 2) + 1; // среднее кости (округлённое вверх)
    let hp = die + conMod; // первый уровень — максимум кости
    if (lvl > 1) hp += (lvl - 1) * (perLevel + conMod);
    return Math.max(1, hp);
  }

  function hitDicePool(level, classHitDie) {
    const die = classHitDie || 8;
    return { count: clampInt(level, 1, 20), sides: die, label: `${clampInt(level, 1, 20)}d${die}` };
  }

  // Бонус атаки оружием: prof (если proficient) + мод способности + магический бонус.
  function attackBonus(atk, mods, level) {
    const pb = proficiencyBonus(level);
    const ability = atk.ability || "str";
    const mod = (mods && mods[ability]) ?? abilityModifier(10);
    const prof = atk.proficient === false ? 0 : pb;
    const magic = clampInt(atk.attackBonus || 0, -10, 20);
    return mod + prof + magic;
  }

  function attackDamage(atk, mods) {
    const ability = atk.ability || "str";
    const mod = (mods && mods[ability]) ?? abilityModifier(10);
    const dice = atk.damageDice || "1d8";
    const flat = clampInt(atk.damageBonus || 0, -20, 50);
    let str = dice;
    const sign = mod >= 0 ? "+" : "−";
    str += ` ${sign} ${Math.abs(mod)}`;
    if (flat) str += ` ${flat >= 0 ? "+" : "−"} ${Math.abs(flat)}`;
    return str;
  }

  // Главная функция: все производные значения документа персонажа.
  function calculate(doc) {
    const level = clampInt(doc.level, 1, 20);
    const stats = doc.stats || {};
    const mods = modifiers(stats);
    const combat = doc.combat || {};
    const skillsR = skills(stats, doc.skills, level);
    const savesR = savingThrows(stats, doc.saves, level);
    const ac = armorClass(combat, mods);
    const init = initiative(combat, mods);
    const spell = spellcasting(combat, mods, level);
    const passPerc = passivePerception(skillsR);
    const carry = carryingCapacity(stats);
    const cl = doc.class ? (Codex.catalog ? Codex.catalog.findClass(doc.class) : null) : null;
    const hitDie = cl ? cl.hitDie : null;
    return {
      modifiers: mods,
      proficiencyBonus: proficiencyBonus(level),
      skills: skillsR,
      savingThrows: savesR,
      armorClass: ac,
      initiative: init,
      spellcasting: spell,
      passivePerception: passPerc,
      carryingCapacity: carry,
      suggestedHitPoints: averageHitPoints(combat, stats, level, hitDie),
      hitDice: hitDicePool(level, hitDie),
      speed: combat.speed == null ? 30 : clampInt(combat.speed, 0, 200),
      attacks: (combat.attacks || []).map((a) => ({
        ...a,
        attackBonus: attackBonus(a, mods, level),
        damage: attackDamage(a, mods),
      })),
      xpThreshold: xpForLevel(level),
      encumbrance: inventoryWeight(doc.inventory),
    };
  }

  function inventoryWeight(inventory) {
    if (!Array.isArray(inventory)) return 0;
    let total = 0;
    for (const it of inventory) {
      const qty = Math.max(0, Math.floor(Number(it && it.quantity) || 1) || 1);
      const w = Number(it && it.weightLb) || 0;
      total += w * qty;
    }
    return Math.round(total * 100) / 100;
  }

  function clampInt(v, lo, hi) {
    let n = Math.floor(Number(v));
    if (!isFinite(n)) n = lo;
    if (n < lo) n = lo;
    if (n > hi) n = hi;
    return n;
  }

  function signed(n) {
    n = Math.floor(Number(n) || 0);
    return (n >= 0 ? "+" : "−") + Math.abs(n);
  }

  Codex.rules = {
    STATS, SKILLS, SKILL_LABELS, STAT_LABELS, STAT_SHORT, XP_THRESHOLDS,
    proficiencyBonus, abilityModifier, modifiers, skills, savingThrows,
    armorClass, initiative, spellcasting, passivePerception, carryingCapacity,
    averageHitPoints, hitDicePool, attackBonus, attackDamage, calculate,
    inventoryWeight, clampInt, signed, xpForLevel, levelFromXp,
  };
})();
