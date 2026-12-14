"""Versioned D&D 5e (2014) character document and deterministic calculations."""
from copy import deepcopy
import re
from urllib.parse import urlsplit
from uuid import UUID

SCHEMA_SQL = '''
CREATE TABLE IF NOT EXISTS admin(id INTEGER PRIMARY KEY CHECK(id=1), username TEXT NOT NULL, password_hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS characters(id TEXT PRIMARY KEY, draft TEXT NOT NULL, snapshot TEXT, updated TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS catalogs(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, name TEXT NOT NULL COLLATE NOCASE, data TEXT NOT NULL, UNIQUE(kind,name));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
'''
STATS = ('str','dex','con','int','wis','cha')
SKILLS = dict(acrobatics='dex', animalHandling='wis', arcana='int', athletics='str', deception='cha', history='int', insight='wis', intimidation='cha', investigation='int', medicine='wis', nature='int', perception='wis', performance='cha', persuasion='cha', religion='int', sleightOfHand='dex', stealth='dex', survival='wis')
CATALOGS = {'races':['Человек','Эльф','Дварф'], 'classes':['Воин','Волшебник','Плут'], 'subclasses':[], 'abilities':[], 'spells':[], 'inventory':[], 'traits':[]}
TEMPLATE = dict(schemaVersion=1, name='', avatar='', description='', race='', subclass='', level=1, stats=dict.fromkeys(STATS,10), skills=dict.fromkeys(SKILLS,'none'), saves=dict.fromkeys(STATS,False), combat=dict(armor='none',baseAC=10,shield=False,initiativeBonus=0,spellAbility='',hp=1,speed=30), abilities=[], spells=[], inventory=[], traits=[], appearance='', backstory='')
TEMPLATE['class'] = ''
META = {'id','published','status','updatedAt','calculated','hasUnpublishedChanges'}

class Invalid(ValueError):
    def __init__(self, path, message):
        super().__init__(message)
        self.path = path


def require(ok, path, message):
    if not ok:
        raise Invalid(path,message)


def bounded(value, lo, hi, path):
    require(type(value) is int and lo <= value <= hi, path, f'Ожидается целое число от {lo} до {hi}')


def text(value,path,limit=40000):
    require(type(value) is str and len(value)<=limit,path,f'Ожидается строка до {limit} символов')


def obj(value,path,keys):
    require(type(value) is dict,path,'Ожидается объект')
    for key in value:
        require(key in keys, f'{path}.{key}', 'Неизвестное поле')


ENTRY_FIELDS = {'name','description','quantity','equipped','level','school','rarity','type'}


def entry(item,p):
    obj(item,p,ENTRY_FIELDS)
    text(item.get('name'),p+'.name',240)
    require(item['name'].strip(),p+'.name','Пустое название')
    for key,v in item.items():
        path=p+'.'+key
        if key=='quantity': bounded(v,0,10000,path)
        elif key=='level': bounded(v,0,9,path)
        elif key=='equipped': require(type(v) is bool,path,'Ожидается true или false')
        else: text(v,path,40000 if key=='description' else 240)


def character(data, *, importing=False, publishing=False):
    obj(data,'$',TEMPLATE.keys() | META)
    if importing:
        for field in ('schemaVersion','name','level','stats'):
            require(field in data,'$.'+field,'Отсутствует обязательное поле')
    doc = deepcopy(TEMPLATE)
    for key,value in data.items():
        if key in META:
            p='$.'+key
            if key=='id':
                try: valid=type(value) is str and str(UUID(value))==value
                except ValueError: valid=False
                require(valid,p,'Ожидается UUID')
            elif key in ('published','hasUnpublishedChanges'): require(type(value) is bool,p,'Ожидается true или false')
            elif key=='status': require(value in ('draft','published'),p,'Неизвестный статус')
            elif key=='updatedAt': text(value,p,80)
            elif key=='calculated': require(type(value) is dict,p,'Ожидается объект')
            continue
        path = '$.'+key
        if key == 'schemaVersion':
            bounded(value,1,1,path)
        elif key == 'level':
            bounded(value,1,20,path)
        elif key in ('stats','skills','saves','combat'):
            obj(value,path,TEMPLATE[key])
            if key=='stats' and importing:
                for k in STATS: require(k in value,path+'.'+k,'Не указана характеристика')
            for k,v in value.items():
                p = f'{path}.{k}'
                if key=='stats': bounded(v,1,30,p)
                elif key=='saves' or k=='shield': require(type(v) is bool,p,'Ожидается true или false')
                elif key=='skills': require(v in ('none','proficient','expertise'),p,'Допустимы none, proficient, expertise')
                elif k=='armor': require(v in ('none','light','medium','heavy'),p,'Неизвестная категория доспеха')
                elif k=='spellAbility': require(v in ('',*STATS),p,'Неизвестная характеристика')
                elif k=='initiativeBonus': bounded(v,-30,30,p)
                elif k=='baseAC': bounded(v,0,40,p)
                else: bounded(v,0,10000,p)
            doc[key].update(value)
            continue
        elif isinstance(TEMPLATE[key],list):
            require(type(value) is list and len(value)<=500,path,'Ожидается список до 500 записей')
            for i,item in enumerate(value):
                p=f'{path}[{i}]'
                if type(item) is str: text(item,p)
                else:
                    require(type(item) is dict,p,'Ожидается строка или объект с названием')
                    entry(item,p)
        else:
            text(value,path,240 if key in ('race','class','subclass','name') else 40000)
            if key=='avatar' and value:
                try:
                    parsed=urlsplit(value)
                    valid=(len(value)<=2048 and (bool(re.fullmatch(r'/art/[\w-]+\.(?:svg|png|jpe?g|webp)',value)) or (parsed.scheme=='https' and bool(parsed.hostname) and not parsed.username and not parsed.password and not re.search(r'[\s\\\x00-\x1f]',value))))
                except ValueError: valid=False
                require(valid,path,'Разрешены только https URL или путь /art/имя.svg (png, jpg, webp)')
        doc[key]=value
    if publishing:
        require(doc['name'].strip(),'$.name','Для публикации укажите имя')
    return doc


def calculate(doc):
    mods = {k:(v-10)//2 for k,v in doc['stats'].items()}
    prof = 2+(doc['level']-1)//4
    skills = {k:mods[stat]+prof*('none','proficient','expertise').index(doc['skills'][k]) for k,stat in SKILLS.items()}
    saves = {k:v+prof*doc['saves'][k] for k,v in mods.items()}
    c=doc['combat']; dex=mods['dex']; spell=(mods[c['spellAbility']]+prof) if c['spellAbility'] else None
    ac=(10 if c['armor']=='none' else c['baseAC'])+{'none':dex,'light':dex,'medium':min(2,dex),'heavy':0}[c['armor']]+2*c['shield']
    return dict(modifiers=mods,proficiencyBonus=prof,skills=skills,saves=saves,initiative=dex+c['initiativeBonus'],passivePerception=10+skills['perception'],ac=ac,spellDC=(8+spell if spell is not None else None),spellAttack=spell)
