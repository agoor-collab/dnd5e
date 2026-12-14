/*
 * seed.js — демонстрационные персонажи для первого запуска.
 * Оригинальные примеры; опубликованы, чтобы публичный режим сразу был живым.
 */
(function () {
  const NS = (typeof globalThis !== "undefined") ? globalThis : this;
  const Codex = (NS.Codex = NS.Codex || {});

  function base(over) {
    const t = Codex.schema.emptyTemplate();
    return Codex.schema.normalize(Object.assign(t, over));
  }

  Codex.seedCharacters = function () {
    return [
      base({
        name: "Эйрен Тихий Шаг",
        avatar: "",
        race: "Эльф",
        subrace: "Лесной эльф",
        class: "Следопыт",
        subclass: "Охотник",
        level: 5,
        alignment: "Нейтральный добрый",
        background: "Чужеземец",
        experience: 6500,
        description: "Проводник Серебряного бора. Читает сломанные ветви, как другие читают письма.",
        stats: { str: 12, dex: 18, con: 14, int: 10, wis: 16, cha: 8 },
        saves: { str: true, dex: true, con: false, int: false, wis: false, cha: false },
        skills: { perception: "proficient", survival: "proficient", stealth: "proficient", nature: "proficient", athletics: "none", animalHandling: "proficient" },
        combat: {
          armorType: "light", baseAC: 12, shield: false, hpMax: 44, hpCurrent: 44, hpTemp: 0,
          hitDie: { sides: 10 }, speed: 35, spellAbility: "wis",
          attacks: [
            { name: "Тисовый лук", ability: "dex", proficient: true, damageDice: "1d8", damageBonus: 0, description: "Дальнобойное, 45/180 м." },
            { name: "Короткий меч", ability: "dex", proficient: true, damageDice: "1d6", damageBonus: 0, description: "Лёгкое оружие." },
          ],
        },
        abilities: [
          { name: "Знаток лесных троп", source: "Класс", usage: "постоянно", description: "Удвоенный бонус мастерства к проверкам следов и природы в родных местах." },
          { name: "Обострённые чувства", source: "Раса", usage: "постоянно", description: "Владение навыком Внимательность." },
          { name: "Тёмное зрение", source: "Раса", usage: "постоянно", description: "Видит в темноте на 18 метров." },
          { name: "Точный взгляд", source: "Класс", usage: "постоянно", description: "Бонус +2 к первой атаке в свой ход." },
        ],
        spells: [
          { name: "Следопытская метка", level: 1, school: "Прорицание", prepared: true, description: "+1d6 к урону по помеченной цели, лучше её находите." },
          { name: "Защитная стрела", level: 1, school: "Ограждение", prepared: true, description: "Реакция: снижает урон от атаки на 1d10 + мод Мудрости." },
        ],
        inventory: [
          { name: "Тисовый лук", quantity: 1, equipped: true, weightLb: 2, description: "На рукояти вырезаны инициалы проводников." },
          { name: "Колчан со стрелами", quantity: 1, equipped: true, weightLb: 1, description: "20 стрел." },
          { name: "Плащ путешественника", quantity: 1, equipped: true, weightLb: 3 },
          { name: "Набор путешественника", quantity: 1, equipped: false, weightLb: 6 },
        ],
        currency: { pp: 0, gp: 32, ep: 0, sp: 14, cp: 5 },
        traits: {
          personality: "Перед незнакомой тропой всегда снимает перчатку и касается земли.",
          ideals: "Каждая дорога заслуживает быть пройденной до конца.",
          bonds: "Серебряный бор — мой дом, и я вернусь, когда закончу дело.",
          flaws: "Не доверяет тем, кто не смотрит под ноги.",
        },
        appearance: { age: "127", height: "1,78 м", weight: "63 кг", eyes: "зелёные", hair: "каштановые", skin: "светлая", description: "По краю дорожного плаща вышиты листья ольхи. На плече — лук из гнутого тиса." },
        backstory: "Когда исчезла тропа к зимнему лагерю, Эйрен первым услышал под снегом плеск реки. С тех пор он наносит на карты не дороги, а места, где стоит остановиться и прислушаться.",
        published: true,
      }),

      base({
        name: "Мира из Обсерватории",
        race: "Человек",
        class: "Волшебник",
        subclass: "Школа прорицания",
        level: 7,
        alignment: "Законопослушный нейтральный",
        background: "Мудрец",
        experience: 23000,
        description: "Картограф ночного неба. Ищет созвездие, которого нет ни в одном альманахе.",
        stats: { str: 8, dex: 14, con: 14, int: 18, wis: 13, cha: 11 },
        saves: { str: false, dex: false, con: false, int: true, wis: true, cha: false },
        skills: { arcana: "proficient", investigation: "proficient", insight: "proficient", history: "proficient", perception: "none" },
        combat: {
          armorType: "none", baseAC: 10, shield: false, hpMax: 44, hpCurrent: 44, hitDie: { sides: 6 },
          speed: 30, spellAbility: "int",
          attacks: [{ name: "Огненный снаряд", ability: "int", proficient: true, damageDice: "1d10", description: "Заговор «Огонь»." }],
        },
        abilities: [
          { name: "Раскрытые письмена", source: "Класс", usage: "постоянно", description: "Читает любой текст, включая неизвестные языки." },
          { name: "Портент (предзнаменование)", source: "Класс", usage: "2/долгий отдых", description: "Заменяет бросок d20 после долгого отдыха." },
        ],
        spells: [
          { name: "Огонь", level: 0, school: "Преобразование", prepared: true, description: "Снаряд пламени, 1d10 урона." },
          { name: "Свет", level: 0, school: "Преобразование", prepared: true, description: "Предмет светит 6/9 м." },
          { name: "Щит", level: 1, school: "Ограждение", prepared: true, description: "Реакция: +5 к КД до начала хода." },
          { name: "Волшебная стрела", level: 1, school: "Преобразование", prepared: true, description: "Три дротика 3×(1d4+1)." },
          { name: "Необнаружимость", level: 2, school: "Ограждение", prepared: true, description: "Скрывает цель от магии прорицания." },
          { name: "Огненный шар", level: 3, school: "Преобразование", prepared: true, description: "8d6 огнём в сфере 6 м." },
          { name: "Прорицание", level: 7, school: "Прорицание", prepared: false, description: "Вопрос о событии в течение 7 дней." },
        ],
        inventory: [
          { name: "Книга заклинаний", quantity: 1, equipped: true, weightLb: 3 },
          { name: "Астролябия", quantity: 1, equipped: true, weightLb: 2 },
          { name: "Звёздный атлас", quantity: 1, equipped: false, weightLb: 2 },
          { name: "Зелье лечения", quantity: 2, equipped: false, weightLb: 0.5 },
        ],
        currency: { pp: 0, gp: 120, ep: 0, sp: 8, cp: 0 },
        traits: {
          personality: "Даёт имена звёздам, даже когда знает их номера.",
          ideals: "Знание, которое нельзя проверить, — всего лишь слух.",
          bonds: "Обсерватория, где я впервые увидела сдвиг звезды.",
          flaws: "Не может оставить нерешённую загадку.",
        },
        appearance: { age: "34", height: "1,68 м", weight: "58 кг", eyes: "серые", hair: "тёмные, собраны", skin: "бледная", description: "Чернильные пятна на манжетах, латунная астролябия на цепочке." },
        backstory: "В ночь, когда звезда над башней сдвинулась на ширину ладони, все приборы показали одно и то же. Мира закрыла обсерваторию и отправилась проверить, одинаково ли выглядит небо по ту сторону гор.",
        published: true,
      }),

      base({
        name: "Бран Медный Щит",
        race: "Дварф",
        subrace: "Горный дварф",
        class: "Воин",
        subclass: "Мастер боевых искусств",
        level: 4,
        alignment: "Законопослушный добрый",
        background: "Солдат",
        experience: 2700,
        description: "Страж Каменного брода. Помнит имя каждого, кого перевёл через перевал.",
        stats: { str: 18, dex: 10, con: 16, int: 10, wis: 12, cha: 9 },
        saves: { str: true, dex: false, con: true, int: false, wis: false, cha: false },
        skills: { athletics: "proficient", insight: "proficient", intimidation: "proficient", perception: "none" },
        combat: {
          armorType: "heavy", baseAC: 18, shield: false, hpMax: 40, hpCurrent: 40, hitDie: { sides: 10 },
          speed: 25, spellAbility: "",
          attacks: [
            { name: "Длинный меч", ability: "str", proficient: true, damageDice: "1d8", description: "В одной руке." },
            { name: "Медный щит (удар)", ability: "str", proficient: true, damageDice: "1d4", description: "Толчок щитом." },
          ],
        },
        abilities: [
          { name: "Боевое преимущество", source: "Класс", usage: "постоянно", description: "Критический удар на 19-20." },
          { name: "Второе дыхание", source: "Класс", usage: "1/короткий отдых", description: "Восстанавливает 1d10 + уровень хитов." },
          { name: "Дварфская устойчивость", source: "Раса", usage: "постоянно", description: "Преимущество к спасброскам от яда, сопротивление яду." },
          { name: "Каменное чутьё", source: "Раса", usage: "постоянно", description: "Удвоенный бонус мастерства к проверкам, связанным с камнем." },
        ],
        spells: [],
        inventory: [
          { name: "Медный щит", quantity: 1, equipped: true, weightLb: 6, description: "Покрыт старыми путевыми метками." },
          { name: "Полулаты", quantity: 1, equipped: true, weightLb: 45 },
          { name: "Длинный меч", quantity: 1, equipped: true, weightLb: 3 },
          { name: "Молот", quantity: 1, equipped: false, weightLb: 2 },
        ],
        currency: { pp: 0, gp: 18, ep: 0, sp: 30, cp: 12 },
        traits: {
          personality: "Сначала проверяет крепления моста, потом здоровается.",
          ideals: "Слово дварфа крепче камня.",
          bonds: "Каменный брод и застава, где прошла вся моя служба.",
          flaws: "Упрям до последнего, даже когда правда против него.",
        },
        appearance: { age: "142", height: "1,42 м", weight: "88 кг", eyes: "карие", hair: "седая борода", skin: "загорелая", description: "Седая борода перехвачена медным кольцом; щит покрыт старыми путевыми метками." },
        backstory: "Бран вышел на мост в свой последний караул и обнаружил вместо реки сухое русло. Отложив ключи от заставы, он отправился вверх по течению.",
        published: true,
      }),

      base({
        name: "Сайла Ночная Тень",
        race: "Тифлинг",
        class: "Плут",
        subclass: "Мистический ловкач",
        level: 6,
        alignment: "Хаотичный нейтральный",
        background: "Преступник",
        experience: 14000,
        description: "Взломщик, который ценит тишину и хорошие замки. Работает по контракту, но не с злыми.",
        stats: { str: 9, dex: 18, con: 12, int: 14, wis: 11, cha: 16 },
        saves: { str: false, dex: true, con: false, int: true, wis: false, cha: false },
        skills: { stealth: "expertise", sleightOfHand: "expertise", perception: "proficient", deception: "proficient", acrobatics: "proficient", persuasion: "proficient", investigation: "proficient" },
        combat: {
          armorType: "light", baseAC: 12, shield: false, hpMax: 39, hpCurrent: 39, hitDie: { sides: 8 },
          speed: 30, spellAbility: "cha",
          attacks: [
            { name: "Рапира", ability: "dex", proficient: true, damageDice: "1d8", description: "Фехтовальное оружие." },
            { name: "Кинжал", ability: "dex", proficient: true, damageDice: "1d4", description: "Лёгкое, метательное." },
          ],
        },
        abilities: [
          { name: "Скрытая атака", source: "Класс", usage: "1/ход", description: "Дополнительный урон 3d6 по условию." },
          { name: "Хитрое действие", source: "Класс", usage: "1/ход", description: "Рывок, Отход или Засада бонусным действием." },
          { name: "Тёмное насыщение", source: "Раса", usage: "постоянно", description: "Сопротивление огню, заговоры тьмы." },
          { name: "Опасный ум", source: "Класс", usage: "постоянно", description: "Владение инструментами и навыками ремесла." },
        ],
        spells: [
          { name: "Малая иллюзия", level: 0, school: "Иллюзия", prepared: true, description: "Звук или образ предмета." },
          { name: "Волшебная рука", level: 0, school: "Вызов", prepared: true, description: "Призрачная рука переносит предметы." },
          { name: "Огонь", level: 0, school: "Преобразование", prepared: true, description: "1d10 огнём." },
        ],
        inventory: [
          { name: "Рапира", quantity: 1, equipped: true, weightLb: 2 },
          { name: "Кинжал", quantity: 2, equipped: false, weightLb: 1 },
          { name: "Воровские инструменты", quantity: 1, equipped: true, weightLb: 1 },
          { name: "Кожаный доспех", quantity: 1, equipped: true, weightLb: 10 },
          { name: "Плащ эльфов", quantity: 1, equipped: true, weightLb: 1 },
        ],
        currency: { pp: 1, gp: 240, ep: 0, sp: 6, cp: 0 },
        traits: {
          personality: "Всегда стучит дважды, даже в собственную дверь.",
          ideals: "Свобода — единственная собственность, которую нельзя украсть.",
          bonds: "Старый учитель, что научил её вскрывать замки, не вскрывая доверия.",
          flaws: "Не устоит перед хорошим замком — и хорошей шуткой.",
        },
        appearance: { age: "24", height: "1,70 м", weight: "60 кг", eyes: "золотистые", hair: "тёмно-синие", skin: "смуглая", description: "Рога обёрнуты кожей, хвост прячется под плащом. На пальцах — следы отмычек." },
        backstory: "Сайла выросла в переулках Порта Мурен, где замок — это обещание, а не преграда. Однажды она вскрыла сундук, в котором не было золота, только письмо. Письмо изменило её жизнь сильнее, чем любая добыча.",
        published: true,
      }),

      base({
        name: "Астрид Огненное Слово",
        race: "Аасимар",
        class: "Жрец",
        subclass: "Домен света",
        level: 3,
        alignment: "Законопослушный добрый",
        background: "Отшельник",
        experience: 900,
        description: "Скиталица, что несёт свет в места, куда он давно не заглядывал. Черновик — ещё не опубликован.",
        stats: { str: 12, dex: 10, con: 14, int: 11, wis: 17, cha: 13 },
        saves: { str: false, dex: false, con: false, int: false, wis: true, cha: true },
        skills: { insight: "proficient", religion: "proficient", medicine: "proficient", persuasion: "proficient" },
        combat: {
          armorType: "medium", baseAC: 15, shield: true, hpMax: 27, hpCurrent: 27, hitDie: { sides: 8 },
          speed: 30, spellAbility: "wis",
          attacks: [{ name: "Булава", ability: "str", proficient: true, damageDice: "1d6", description: "Дробящее." }],
        },
        abilities: [
          { name: "Небесное сопротивление", source: "Раса", usage: "постоянно", description: "Сопротивление урону некротикой и излучением." },
          { name: "Небесное оружие", source: "Раса", usage: "1/долгий отдых", description: "Превращает оружие в светящуюся форму." },
          { name: "Светоносный", source: "Класс", usage: "постоянно", description: "Световые заговоры и изгнание тьмы." },
        ],
        spells: [
          { name: "Свет", level: 0, school: "Преобразование", prepared: true, description: "Предмет светит." },
          { name: "Исцеление", level: 1, school: "Вызов", prepared: true, description: "Восстанавливает 1d8 + мод Мудрости." },
          { name: "Благословение", level: 1, school: "Чары", prepared: true, description: "+1d4 к атакам и спасброскам трёх целей." },
          { name: "Порча", level: 1, school: "Ограждение", prepared: true, description: "−1d4 к атакам и спасброскам цели." },
        ],
        inventory: [
          { name: "Булава", quantity: 1, equipped: true, weightLb: 1 },
          { name: "Кольчужная рубаха", quantity: 1, equipped: true, weightLb: 14 },
          { name: "Щит", quantity: 1, equipped: true, weightLb: 6 },
          { name: "Символ веры", quantity: 1, equipped: true, weightLb: 0.5 },
        ],
        currency: { pp: 0, gp: 24, ep: 0, sp: 10, cp: 0 },
        traits: {
          personality: "Говорит тихо, но её слова будто освещают комнату.",
          ideals: "Свет нужно делить, иначе он гаснет.",
          bonds: "Обитель на перевале, где её приняли без вопросов.",
          flaws: "Верит, что в каждом можно найти искру добра.",
        },
        appearance: { age: "29", height: "1,75 м", weight: "64 кг", eyes: "янтарные", hair: "золотистые", skin: "оливковая", description: "Над бровью едва заметный светящийся знак. Плащ подшит серебром." },
        backstory: "Астрид провела семь лет в уединённой обители, читая забытые тексты о свете. Одна страница оказалась пророчеством о городе, где солнце погаснет. Она сложила вещи и ушла.",
        published: false,
      }),
    ];
  };
})();