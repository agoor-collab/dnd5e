/*
 * catalog.js — встроенные каталоги D&D 5e для выбора из списков.
 * Значения — справочные; сохранённые карточки хранят собственные снимки данных.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});

  const classes = [
    { name: "Варвар", hitDie: 12, saves: ["str", "con"], primary: ["str", "con"], spellAbility: "", skills: 2, subclasses: ["Путь берсерка", "Путь тотемного воина", "Путь дикой магии"] },
    { name: "Бард", hitDie: 8, saves: ["dex", "cha"], primary: ["cha", "dex"], spellAbility: "cha", skills: 3, subclasses: ["Коллегия знаний", "Коллегия храбрости", "Коллегия клинка"] },
    { name: "Жрец", hitDie: 8, saves: ["wis", "cha"], primary: ["wis"], spellAbility: "wis", skills: 2, subclasses: ["Домен жизни", "Домен войны", "Домен знания", "Домен обмана", "Домен света", "Домен бури"] },
    { name: "Друид", hitDie: 8, saves: ["int", "wis"], primary: ["wis"], spellAbility: "wis", skills: 2, subclasses: ["Круг земли", "Круг луны"] },
    { name: "Воин", hitDie: 10, saves: ["str", "con"], primary: ["str", "dex"], spellAbility: "", skills: 2, subclasses: ["Мастер боевых искусств", "Чемпион", "Мистический рыцарь", "Рыцарь-заклинатель"] },
    { name: "Монах", hitDie: 8, saves: ["str", "dex"], primary: ["dex", "wis"], spellAbility: "", skills: 2, subclasses: ["Открытый кулак", "Тень", "Четыре стихии"] },
    { name: "Паладин", hitDie: 10, saves: ["wis", "cha"], primary: ["str", "cha"], spellAbility: "cha", skills: 2, subclasses: ["Клятва преданности", "Клятва древних", "Клятва возмездия"] },
    { name: "Следопыт", hitDie: 10, saves: ["str", "dex"], primary: ["dex", "wis"], spellAbility: "wis", skills: 3, subclasses: ["Охотник", "Повелитель зверей", "Глубинный странник"] },
    { name: "Плут", hitDie: 8, saves: ["dex", "int"], primary: ["dex"], spellAbility: "", skills: 4, subclasses: ["Вор", "Убийца", "Мистический ловкач", "Следопыт-разведчик"] },
    { name: "Чародей", hitDie: 6, saves: ["con", "cha"], primary: ["cha"], spellAbility: "cha", skills: 2, subclasses: ["Происхождение дракона", "Дикая магия"] },
    { name: "Колдун", hitDie: 8, saves: ["wis", "cha"], primary: ["cha"], spellAbility: "cha", skills: 2, subclasses: ["Дьявол", "Великий древний", "Иной мир"] },
    { name: "Волшебник", hitDie: 6, saves: ["int", "wis"], primary: ["int"], spellAbility: "int", skills: 2, subclasses: ["Школа прорицания", "Школа огня", "Школа некромантии", "Школа иллюзии", "Школа ограждения"] },
  ];

  const races = [
    { name: "Человек", speed: 30, size: "Средний", bonus: "+1 ко всем характеристикам", features: ["Дополнительный язык"] },
    { name: "Эльф", speed: 30, size: "Средний", bonus: "+2 Ловкость", subraces: ["Высокий эльф", "Лесной эльф", "Тёмный эльф"], features: ["Тёмное зрение 18 м", "Обострённые чувства", "Транс", "Иммунитет к магическому сну"] },
    { name: "Дварф", speed: 25, size: "Средний", bonus: "+2 Телосложение", subraces: ["Горный дварф", "Холмовой дварф"], features: ["Тёмное зрение 18 м", "Дварфская устойчивость", "Знание камня"] },
    { name: "Полурослик", speed: 25, size: "Маленький", bonus: "+2 Ловкость", subraces: ["Легконогий", "Крепкий"], features: ["Везучий", "Отважный", "Проворство полурослика"] },
    { name: "Гном", speed: 25, size: "Маленький", bonus: "+2 Интеллект", subraces: ["Лесной гном", "Скальный гном"], features: ["Тёмное зрение 18 м", "Гномья хитрость"] },
    { name: "Полуорк", speed: 30, size: "Средний", bonus: "+2 Сила, +1 Телосложение", features: ["Тёмное зрение 18 м", "Свирепость", "Устрашающий вид"] },
    { name: "Полуэльф", speed: 30, size: "Средний", bonus: "+2 Харизма, +1 к двум другим", features: ["Тёмное зрение 18 м", "Обострённые чувства", "Иммунитет к магическому сну"] },
    { name: "Тифлинг", speed: 30, size: "Средний", bonus: "+2 Харизма, +1 Интеллект", features: ["Тёмное зрение 18 м", "Устойчивость к огню", "Дьявольское наследие"] },
    { name: "Драконорождённый", speed: 30, size: "Средний", bonus: "+2 Сила, +1 Харизма", features: ["Оружие дыхания", "Сопротивление урону драконьего типа", "Драконье наследие"] },
    { name: "Голиаф", speed: 30, size: "Средний", bonus: "+2 Сила, +1 Телосложение", features: ["Могучий", "Стойкость камня", "Прирождённая акробатика"] },
    { name: "Кованый", speed: 30, size: "Средний", bonus: "+2 Телосложение, +1 Интеллект", features: ["Устойчивость", "Неустанная стойкость", "Встроенное оружие"] },
    { name: "Аасимар", speed: 30, size: "Средний", bonus: "+2 Мудрость, +1 Сила", features: ["Тёмное зрение 18 м", "Небесное сопротивление", "Небесное оружие"] },
  ];

  const backgrounds = ["Артист", "Преступник", "Мудрец", "Чужеземец", "Народный герой", "Солдат", "Благородный", "Отшельник", "Моряк", "Ремесленник", "Шарлатан", "Беспризорник"];

  const alignments = ["Законопослушный добрый", "Нейтральный добрый", "Хаотичный добрый", "Законопослушный нейтральный", "Нейтральный", "Хаотичный нейтральный", "Законопослушный злой", "Нейтральный злой", "Хаотичный злой"];

  // --- Способности (типовые расовые/классовые черты) -------------------
  const builtinAbilities = [
    { name: "Тёмное зрение", source: "Раса", usage: "постоянно", description: "Вы видите в темноте на 18 метров." },
    { name: "Обострённые чувства", source: "Раса", usage: "постоянно", description: "Владение навыком Внимательность." },
    { name: "Транс", source: "Раса", usage: "4 часа", description: "Вы не спите, а медитируете; прочие условия отдыха сохраняются." },
    { name: "Везучий", source: "Раса", usage: "постоянно", description: "При единице на d20 перебрасываете кость." },
    { name: "Свирепость", source: "Раса", usage: "1/долгий отдых", description: "При падении до 0 хитов бросаете д20: 11+ оставляет вас с 1 хитом." },
    { name: "Второе дыхание", source: "Класс", usage: "1/короткий отдых", description: "Восстанавливаете 1d10 + уровень воителя хитов." },
    { name: "Боевое преимущество", source: "Класс", usage: "постоянно", description: "Ходы крит на 19-20 после 3 уровня." },
    { name: "Скрытая атака", source: "Класс", usage: "1/ход", description: "Дополнительный урон 1d6 за каждые два уровня плута." },
    { name: "Ярость", source: "Класс", usage: "1/долгий отдых", description: "Бонус к урону и сопротивление дробящему урону в ярости." },
    { name: "Дикая магия", source: "Класс", usage: "постоянно", description: "Бросок 1d20 после заклинания 1+ круга может вызвать всплеск магии." },
    { name: "Убийство одним ударом", source: "Класс", usage: "1/ход", description: "Преимущество на атаку и крит по неожидавшему цели." },
    { name: "Точный взгляд", source: "Класс", usage: "постоянно", description: "Бонус +2 к первой атаке в свой ход." },
    { name: "Знаток лесных троп", source: "Класс", usage: "постоянно", description: "Удвоенный бонус мастерства к проверкам по следам и природе родных мест." },
    { name: "Тёмное насыщение", source: "Класс", usage: "постоянно", description: "Вы извлекаете силу из тьмы и терзаний." },
    { name: "Раскрытые письмена", source: "Класс", usage: "постоянно", description: "Вы читаете любой текст, включая неизвестные языки." },
    { name: "Плоть бога", source: "Класс", usage: "постоянно", description: "Поглощение магии усиливает ваши удары." },
    { name: "Крепкий хват", source: "Раса", usage: "постоянно", description: "Владение двумя навыками по выбору через обряд кованых." },
  ];

  // --- Заклинания ---------------------------------------------------------
  // level: 0 — заговор. classes — список классов из встроенных.
  const builtinSpells = [
    { name: "Свет", level: 0, school: "Преобразование", castingTime: "1 действие", range: "Касание", components: "В, М", duration: "1 час", concentration: false, classes: ["Бард", "Жрец", "Волшебник", "Чародей"], description: "Предмет горит ровным светом 6 м и тусклым ещё 6 м." },
    { name: "Малая иллюзия", level: 0, school: "Иллюзия", castingTime: "1 действие", range: "9 м", components: "В, С, М", duration: "1 минута", concentration: false, classes: ["Бард", "Волшебник", "Чародей"], description: "Вы создаёте звук или образ предмета." },
    { name: "Насмешка", level: 0, school: "Чары", castingTime: "1 действие", range: "18 м", components: "В", duration: "Мгновенно", concentration: false, classes: ["Бард"], description: "Острота наносит 1d4 психического урона и может сбить цель." },
    { name: "Огонь", level: 0, school: "Преобразование", castingTime: "1 действие", range: "18 м", components: "В, С", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей", "Друид", "Колдун"], description: "Снаряд пламени наносит 1d10 урона огнём." },
    { name: "Символ страха", level: 0, school: "Некромантия", castingTime: "1 действие", range: "18 м", components: "В, С", duration: "1 раунд", concentration: false, classes: ["Волшебник", "Колдун", "Чародей"], description: "Цель получает 1d10 некротического урона и не восстанавливает хиты." },
    { name: "Дружба с животными", level: 0, school: "Чары", castingTime: "1 действие", range: "9 м", components: "В, С", duration: "1 минута", concentration: true, classes: ["Бард", "Друид", "Следопыт"], description: "Зверь проникается к вам и не нападает." },
    { name: "Ледяное прикосновение", level: 0, school: "Некромантия", castingTime: "1 действие", range: "9 м", components: "В, С", duration: "1 раунд", concentration: false, classes: ["Волшебник", "Чародей", "Колдун"], description: "1d8 урона холодом и цели не получить реакций." },
    { name: "Волшебная рука", level: 0, school: "Вызов", castingTime: "1 действие", range: "18 м", components: "В, С", duration: "1 минута", concentration: false, classes: ["Бард", "Волшебник", "Чародей"], description: "Призрачная рука переносит предметы до 5 кг." },
    { name: "Исцеление", level: 1, school: "Вызов", castingTime: "1 действие", range: "Касание", components: "В, С", duration: "Мгновенно", concentration: false, classes: ["Бард", "Жрец", "Друид", "Паладин", "Следопыт"], description: "Цель восстанавливает 1d8 + мод способности хитов, не более 1d8+5." },
    { name: "Щит", level: 1, school: "Ограждение", castingTime: "1 реакция", range: "На себя", components: "В, С", duration: "1 раунд", concentration: false, classes: ["Волшебник", "Чародей"], description: "+5 к КД до начала следующего хода." },
    { name: "Волшебная стрела", level: 1, school: "Воплощение", castingTime: "1 действие", range: "36 м", components: "В, С", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "Три дротика наносят 3×(1d4+1) урона." },
    { name: "Пылающий луч", level: 1, school: "Воплощение", castingTime: "1 действие", range: "36 м", components: "В, С", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "До трёх лучей наносят 2d6 урона огнём каждый." },
    { name: "Благословение", level: 1, school: "Чары", castingTime: "1 бонусное действие", range: "18 м", components: "В, С, М", duration: "1 минута", concentration: true, classes: ["Жрец", "Паладин"], description: "Три существа получают +1d4 к атакам и спасброскам." },
    { name: "Порча", level: 1, school: "Ограждение", castingTime: "1 действие", range: "18 м", components: "В, С, М", duration: "1 минута", concentration: true, classes: ["Жрец", "Волшебник", "Колдун"], description: "Цель получает −1d4 к атакам и спасброскам." },
    { name: "Волшебная броня", level: 1, school: "Ограждение", castingTime: "1 действие", range: "Касание", components: "В, С, М", duration: "8 часов", concentration: false, classes: ["Волшебник", "Чародей"], description: "КД цели 13 + мод Ловкости." },
    { name: "Диссонансный шёпот", level: 1, school: "Чары", castingTime: "1 действие", range: "18 м", components: "В", duration: "Мгновенно", concentration: false, classes: ["Бард", "Волшебник"], description: "3d6 психического урона и цель может отбросить реакцию." },
    { name: "Опутывающий удар", level: 1, school: "Ограждение", castingTime: "1 действие", range: "Касание", components: "В, С", duration: "8 часов", concentration: false, classes: ["Жрец", "Волшебник", "Друид"], description: "Призрачная лоза связывает цель." },
    { name: "Незримый слуга", level: 1, school: "Вызов", castingTime: "1 действие", range: "18 м", components: "В, С, М", duration: "1 час", concentration: false, classes: ["Бард", "Волшебник"], description: "Невидимый слуга выполняет несложные задачи." },
    { name: "Защитная стрела", level: 1, school: "Ограждение", castingTime: "1 реакция", range: "18 м", components: "В, С", duration: "1 раунд", concentration: false, classes: ["Следопыт"], description: "Снижает урон от одной атаки на 1d10 + мод." },
    { name: "Следопытская метка", level: 1, school: "Прорицание", castingTime: "1 бонусное действие", range: "9 м", components: "В", duration: "1 час", concentration: true, classes: ["Следопыт"], description: "Цель получает +1d6 урона от ваших атак, вы лучше её находите." },
    { name: "Огненные ладони", level: 1, school: "Воплощение", castingTime: "1 действие", range: "На себя (конус 9 м)", components: "В, С", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "3d6 урона огнём по конусу." },
    { name: "Необнаружимость", level: 2, school: "Ограждение", castingTime: "1 действие", range: "Касание", components: "В, С, М", duration: "8 часов", concentration: false, classes: ["Бард", "Следопыт", "Волшебник"], description: "Цель не обнаруживается магией прорицания." },
    { name: "Огненный шар", level: 3, school: "Воплощение", castingTime: "1 действие", range: "45 м", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "8d6 урона огнём по сфере радиусом 6 м." },
    { name: "Полёт", level: 3, school: "Преобразование", castingTime: "1 действие", range: "Касание", components: "В, С, М", duration: "10 минут", concentration: false, classes: ["Волшебник", "Чародей", "Бард"], description: "Цель получает скорость полёта 18 м." },
    { name: "Страх", level: 3, school: "Иллюзия", castingTime: "1 действие", range: "9 м (конус)", components: "В, С", duration: "1 минута", concentration: true, classes: ["Бард", "Волшебник", "Чародей"], description: "Цели в конусе испуганы, пока действует заклинание." },
    { name: "Ускорение", level: 3, school: "Преобразование", castingTime: "1 действие", range: "18 м", components: "В, С, М", duration: "1 минута", concentration: true, classes: ["Волшебник", "Чародей"], description: "Скорость +9 м, +2 КД, дополнительная атака." },
    { name: "Оживление", level: 3, school: "Некромантия", castingTime: "1 действие", range: "Касание", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Жрец", "Паладин", "Бард", "Друид", "Следопыт"], description: "Возвращает к жизни существо, умершее не более минуты назад." },
    { name: "Контрзаклинание", level: 3, school: "Ограждение", castingTime: "1 реакция", range: "18 м", components: "С", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей", "Бард", "Жрец", "Паладин", "Друид"], description: "Прерывает заклинание до 3 круга (или проверка для более высоких)." },
    { name: "Изгнание", level: 4, school: "Ограждение", castingTime: "1 действие", range: "18 м", components: "В, С, М", duration: "до 1 минуты", concentration: true, classes: ["Жрец", "Паладин", "Волшебник", "Чародей", "Колдун"], description: "Изгоняет цель на её родной план." },
    { name: "Стенни", level: 4, school: "Воплощение", castingTime: "1 действие", range: "36 м", components: "В, С, М", duration: "10 минут", concentration: true, classes: ["Волшебник", "Чародей", "Друид"], description: "Создаёт каменную стену." },
    { name: "Смятение", level: 4, school: "Чары", castingTime: "1 действие", range: "27 м", components: "В, С, М", duration: "1 минута", concentration: true, classes: ["Бард", "Волшебник", "Чародей", "Друид"], description: "Цели в сфере действуют случайно." },
    { name: "Полное исцеление", level: 5, school: "Вызов", castingTime: "1 действие", range: "18 м", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Бард", "Жрец", "Друид"], description: "Цель восстанавливает 4d8 + мод хитов." },
    { name: "Оживление мёртвых", level: 5, school: "Некромантия", castingTime: "1 час", range: "18 м", components: "В, С, М", duration: "7 дней", concentration: false, classes: ["Жрец", "Волшебник", "Колдун"], description: "Поднимает труп как зомби под вашим контролем." },
    { name: "Стена огня", level: 5, school: "Воплощение", castingTime: "1 действие", range: "36 м", components: "В, С, М", duration: "1 минута", concentration: true, classes: ["Волшебник", "Чародей", "Друид"], description: "Стена огня наносит 5d8 урона огнём при проходе." },
    { name: "Длань", level: 5, school: "Вызов", castingTime: "1 действие", range: "36 м", components: "В, С, М", duration: "1 минута", concentration: true, classes: ["Волшебник", "Чародей"], description: "Призрачная рука сжимает выбранную цель." },
    { name: "Планарный союзник", level: 6, school: "Вызов", castingTime: "10 минут", range: "18 м", components: "В, С", duration: "1 час", concentration: false, classes: ["Жрец", "Волшебник", "Чародей"], description: "Призывает союзника с другого плана." },
    { name: "Цепная молния", level: 6, school: "Воплощение", castingTime: "1 действие", range: "36 м", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "Молния перескакивает на трёх целей по 10d8 электричеством." },
    { name: "Стена льда", level: 6, school: "Воплощение", castingTime: "1 действие", range: "36 м", components: "В, С, М", duration: "10 минут", concentration: true, classes: ["Волшебник", "Чародей"], description: "Ледяная стена блокирует путь." },
    { name: "Прорицание", level: 7, school: "Прорицание", castingTime: "1 действие", range: "На себя", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Бард", "Волшебник", "Жрец", "Колдун"], description: "Задаёте вопрос о событии в течение 7 дней." },
    { name: "Слово возврата", level: 7, school: "Вызов", castingTime: "1 действие", range: "Касание", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Жрец", "Волшебник", "Бард"], description: "Возвращает к жизни умершего или телепортирует союзника." },
    { name: "Радужные брызги", level: 7, school: "Воплощение", castingTime: "1 действие", range: "18 м", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "Семь цветов наносят 8d6 урона разных типов." },
    { name: "Сигил", level: 7, school: "Защита", castingTime: "1 минута", range: "Касание", components: "В, С, М", duration: "Пока не сработает", concentration: false, classes: ["Волшебник", "Жрец"], description: "Наносит на предмет защитную печать-ловушку." },
    { name: "Метеоритный дождь", level: 9, school: "Воплощение", castingTime: "1 действие", range: "90 м", components: "В, С, М", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "Четыре метеора наносят 20d6 урона огнём и дробящего." },
    { name: "Исполнение желания", level: 9, school: "Преобразование", castingTime: "1 действие", range: "На себя", components: "В, С", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Чародей"], description: "Мощнейший эффект по вашему замыслу." },
    { name: "Слово творения", level: 9, school: "Преобразование", castingTime: "1 действие", range: "На себя", components: "В", duration: "Мгновенно", concentration: false, classes: ["Волшебник", "Бард"], description: "Вы произносите слово, меняющее реальность." },
  ];

  // Нормализуем schools: не совпадающие с валидацией строки приводим к списку.
  const SCHOOL_FIX = {
    "Воплощение": "Преобразование", "Очарование": "Чары", "Защита": "Ограждение",
    "Вызов": "Вызов", "Прорицание": "Прорицание", "Иллюзия": "Иллюзия",
    "Некромантия": "Некромантия", "Изменение": "Изменение", "Преобразование": "Преобразование",
  };
  for (const s of builtinSpells) s.school = SCHOOL_FIX[s.school] || s.school;

  // --- Предметы ----------------------------------------------------------
  const builtinItems = [
    // Оружие
    { name: "Кинжал", kind: "weapon", damageDice: "1d4", ability: "dex", weightLb: 1, value: "2 зм", description: "Лёгкое, фехтовальное, метательное (6/18 м)." },
    { name: "Короткий меч", kind: "weapon", damageDice: "1d6", ability: "dex", weightLb: 2, value: "10 зм", description: "Лёгкое оружие." },
    { name: "Длинный меч", kind: "weapon", damageDice: "1d8", ability: "str", weightLb: 3, value: "15 зм", description: "Универсальное (1d10 двумя руками)." },
    { name: "Полуторный меч", kind: "weapon", damageDice: "1d10", ability: "str", weightLb: 3, value: "10 зм", description: "Требует две руки." },
    { name: "Рапира", kind: "weapon", damageDice: "1d8", ability: "dex", weightLb: 2, value: "25 зм", description: "Фехтовальное оружие." },
    { name: "Боевой топор", kind: "weapon", damageDice: "1d8", ability: "str", weightLb: 4, value: "10 зм", description: "Универсальное." },
    { name: "Копьё", kind: "weapon", damageDice: "1d6", ability: "str", weightLb: 1, value: "1 зм", description: "Метательное (6/18 м), универсальное." },
    { name: "Длинный лук", kind: "weapon", damageDice: "1d8", ability: "dex", weightLb: 2, value: "50 зм", description: "Двуручное, дальнобойное (45/180 м)." },
    { name: "Короткий лук", kind: "weapon", damageDice: "1d6", ability: "dex", weightLb: 1, value: "25 зм", description: "Двуручное, дальнобойное (24/96 м)." },
    { name: "Лёгкий арбалет", kind: "weapon", damageDice: "1d8", ability: "dex", weightLb: 2, value: "25 зм", description: "Перезарядка; диапазон 24/96 м." },
    { name: "Боевой посох", kind: "weapon", damageDice: "1d6", ability: "str", weightLb: 1, value: "5 см", description: "Универсальное, фокусировка." },
    { name: "Булава", kind: "weapon", damageDice: "1d6", ability: "str", weightLb: 1, value: "1 зм", description: "Дробящее." },
    { name: "Молот", kind: "weapon", damageDice: "1d8", ability: "str", weightLb: 2, value: "5 зм", description: "Универсальное (1d10)." },
    { name: "Алебарда", kind: "weapon", damageDice: "1d10", ability: "str", weightLb: 4, value: "20 зм", description: "Двуручное, досягаемость 3 м." },
    { name: "Глефа", kind: "weapon", damageDice: "1d10", ability: "str", weightLb: 4, value: "20 зм", description: "Двуручное, досягаемость 3 м." },
    { name: "Праща", kind: "weapon", damageDice: "1d4", ability: "dex", weightLb: 0, value: "1 см", description: "Дальнобойное (9/36 м)." },
    { name: "Дротик", kind: "weapon", damageDice: "1d4", ability: "dex", weightLb: 0.5, value: "5 см", description: "Метательное (6/18 м)." },
    // Доспехи
    { name: "Кожаный доспех", kind: "armor", armorType: "light", baseAC: 11, weightLb: 10, value: "10 зм", description: "Лёгкий доспех." },
    { name: "Шкурный доспех", kind: "armor", armorType: "light", baseAC: 12, weightLb: 13, value: "10 зм", description: "Лёгкий доспех." },
    { name: "Кольчужная рубаха", kind: "armor", armorType: "light", baseAC: 13, weightLb: 14, value: "45 зм", description: "Лёгкий доспех." },
    { name: "Кольчуга", kind: "armor", armorType: "medium", baseAC: 16, weightLb: 55, value: "75 зм", description: "Средний доспех; ловкость не более +2." },
    { name: "Чешуйчатый доспех", kind: "armor", armorType: "medium", baseAC: 14, weightLb: 45, value: "50 зм", description: "Средний доспех, помеха скрытности." },
    { name: "Полулаты", kind: "armor", armorType: "medium", baseAC: 15, weightLb: 45, value: "150 зм", description: "Средний доспех." },
    { name: "Кольчуга (тяжёлая)", kind: "armor", armorType: "heavy", baseAC: 16, weightLb: 45, value: "300 зм", description: "Тяжёлый доспех, ловкость не учитывается." },
    { name: "Пластинчатый доспех", kind: "armor", armorType: "heavy", baseAC: 18, weightLb: 65, value: "1500 зм", description: "Тяжёлый доспех." },
    { name: "Щит", kind: "shield", armorType: "none", weightLb: 6, value: "10 зм", description: "+2 к КД." },
    // Снаряжение
    { name: "Набор путешественника", kind: "gear", weightLb: 6, value: "10 зм", description: "Коврик, одеяло, котелок, 10 факелов, трутница и прочее." },
    { name: "Верёвка пеньковая", kind: "gear", weightLb: 9, value: "1 зм", description: "15 метров." },
    { name: "Факел", kind: "gear", weightLb: 1, value: "1 см", description: "Свет 6/9 м, 1 час." },
    { name: "Зелье лечения", kind: "magic", weightLb: 0.5, value: "50 зм", description: "Восстанавливает 2d4+2 хитов." },
    { name: "Амулет здоровья", kind: "magic", weightLb: 0.5, value: "1000 зм", description: "Владение, приоритет мудрости; слова охраняют вас." },
    { name: "Кольцо защиты", kind: "magic", weightLb: 0, value: "3000 зм", description: "+1 к КД и спасброскам." },
    { name: "Плащ эльфов", kind: "magic", weightLb: 1, value: "2500 зм", description: "Преимущество на проверки Скрытности, тусклая местность." },
    { name: "Книга заклинаний", kind: "gear", weightLb: 3, value: "50 зм", description: "Личный гримуар волшебника." },
    { name: "Астролябия", kind: "gear", weightLb: 2, value: "100 зм", description: "Точные измерения небесных светил." },
  ];

  const currencies = [
    { key: "gp", label: "Золото (зм)" },
    { key: "sp", label: "Серебро (см)" },
    { key: "cp", label: "Медь (мм)" },
    { key: "ep", label: "Электрум (эм)" },
    { key: "pp", label: "Платина (пм)" },
  ];

  // --- Доступ к каталогам -------------------------------------------------
  function findClass(name) {
    if (!name) return null;
    return classes.find((c) => c.name === name) || null;
  }
  function findRace(name) {
    if (!name) return null;
    return races.find((r) => r.name === name) || null;
  }
  function subclassesOf(className) {
    const c = findClass(className);
    return c ? c.subclasses.slice() : [];
  }
  function classNames() { return classes.map((c) => c.name); }
  function raceNames() { return races.map((r) => r.name); }

  Codex.catalog = {
    classes, races, backgrounds, alignments, builtinAbilities, builtinSpells, builtinItems, currencies,
    findClass, findRace, subclassesOf, classNames, raceNames,
    STAT_LABELS: null, // заполняется ниже, чтобы UI не дублировал
  };

  // Удобные ссылки (rules уже загружен к этому моменту).
  if (Codex.rules) {
    Codex.catalog.STAT_LABELS = Codex.rules.STAT_LABELS;
  }
})();