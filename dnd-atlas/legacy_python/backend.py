"""Local-first Flask API for D&D Atlas. Run: python backend.py"""
import hmac
import ipaddress
import json
import os
import secrets
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, abort, g, jsonify, request, send_from_directory, session
from werkzeug.exceptions import HTTPException
from werkzeug.security import check_password_hash, generate_password_hash

from schema import CATALOGS, SCHEMA_SQL, TEMPLATE, Invalid, calculate, character, require, text

ROOT = Path(__file__).resolve().parent


def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def body(optional=False):
    raw=request.get_data()
    if optional and not raw: return {}
    require(request.is_json,'$','Нужен Content-Type: application/json')
    try:
        def unique(pairs):
            result={}
            for k,v in pairs:
                require(k not in result, '$.'+k, 'Повторяющийся ключ')
                result[k]=v
            return result
        def invalid_number(_): raise ValueError('number')
        data=json.loads(raw.decode('utf-8'),object_pairs_hook=unique,parse_constant=invalid_number)
        # Reject unpaired UTF-16 surrogates, overflow (1e999), and excessively nested JSON.
        dump(data).encode('utf-8')
    except Invalid: raise
    except (ValueError, RecursionError, UnicodeError): raise Invalid('$','Некорректный UTF-8 JSON')
    require(type(data) is dict,'$','Ожидается JSON-объект')
    return data


def now(): return datetime.now(timezone.utc).isoformat(timespec='microseconds')


def create_app(config=None):
    app=Flask(__name__,static_folder=str(ROOT/'static'))
    app.config.from_mapping(DATABASE=os.environ.get('DND_ATLAS_DB',str(ROOT/'instance'/'atlas.sqlite3')), MAX_CONTENT_LENGTH=1024**2, SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SAMESITE='Strict',SESSION_COOKIE_NAME='atlas_session')
    app.config.update(config or {})
    app.json.ensure_ascii=False
    def connect():
        db=sqlite3.connect(app.config['DATABASE'],timeout=10)
        db.row_factory=sqlite3.Row
        return db
    def db():
        if 'db' not in g: g.db=connect()
        return g.db
    @app.teardown_appcontext
    def close(_):
        conn=g.pop('db',None)
        if conn is not None: conn.close()
    Path(app.config['DATABASE']).parent.mkdir(parents=True,exist_ok=True)
    conn=connect()
    try:
        with conn:
            conn.executescript(SCHEMA_SQL)
            conn.execute('INSERT OR IGNORE INTO settings VALUES(?,?)',('secret',secrets.token_hex(32)))
            if not app.config.get('SECRET_KEY'):
                app.config['SECRET_KEY']=conn.execute("SELECT value FROM settings WHERE key='secret'").fetchone()[0]
            if conn.execute("INSERT OR IGNORE INTO settings VALUES('seed_v1','1')").rowcount:
                for kind,names in CATALOGS.items():
                    for name in names: conn.execute('INSERT INTO catalogs(kind,name,data) VALUES(?,?,?)',(kind,name,'{}'))
                if app.config.get('SEED_HEROES',True):
                    from demo_data import heroes
                    for raw in heroes():
                        blob=dump(character(raw,publishing=True))
                        conn.execute('INSERT INTO characters VALUES(?,?,?,?)',(str(uuid.uuid4()),blob,blob,now()))
    finally: conn.close()

    @app.errorhandler(Invalid)
    def invalid(e): return jsonify(error=str(e),errors=[dict(path=e.path,message=str(e))]),400
    @app.errorhandler(HTTPException)
    def http_error(e): return jsonify(error=e.description),e.code
    @app.before_request
    def protect():
        if request.path.startswith('/api/admin/') and not session.get('user'): abort(401,description='Необходим вход')
        if request.path.startswith('/api/') and request.method in ('POST','PUT','PATCH','DELETE'):
            token=session.get('csrf',''); offered=request.headers.get('X-CSRF-Token','')
            if not token or not hmac.compare_digest(token.encode(),offered.encode()): abort(403,description='Обновите сессию: неверный CSRF-токен')
    @app.after_request
    def headers(resp):
        if request.path.startswith('/api/'):
            resp.headers['Cache-Control']='no-store'
        resp.headers['X-Content-Type-Options']='nosniff'
        resp.headers['Referrer-Policy']='same-origin'
        return resp
    @app.get('/')
    def index(): return send_from_directory(ROOT,'index.html')
    @app.get('/styles.css')
    @app.get('/app.js')
    def assets(): return send_from_directory(ROOT,request.path[1:])
    @app.get('/art/<name>')
    def art(name): return send_from_directory(ROOT/'art',name)

    def admin(): return db().execute('SELECT * FROM admin WHERE id=1').fetchone()
    def status():
        if 'csrf' not in session: session['csrf']=secrets.token_urlsafe(32)
        return jsonify(authenticated=bool(session.get('user')),username=session.get('user'),setupRequired=admin() is None,csrfToken=session['csrf'])
    app.add_url_rule('/api/auth/status','auth_status',status)
    def credentials():
        data=body(); name=data.get('username','admin'); pwd=data.get('password')
        text(name,'$.username',100); text(pwd,'$.password',256); require(name.strip(),'$.username','Пустое имя'); return name.strip(),pwd
    def signed_in(name):
        session.clear(); session['user']=name
        return status()
    @app.post('/api/auth/setup')
    def setup():
        try: local=ipaddress.ip_address(request.remote_addr or '').is_loopback
        except ValueError: local=False
        if not local: abort(403,description='Первичная настройка разрешена только с loopback')
        if admin(): abort(409,description='Администратор уже создан')
        name,pwd=credentials(); require(len(pwd)>=8,'$.password','Минимум 8 символов')
        try:
            with db(): db().execute('INSERT INTO admin VALUES(1,?,?)',(name,generate_password_hash(pwd)))
        except sqlite3.IntegrityError: abort(409,description='Администратор уже создан')
        return signed_in(name)
    @app.post('/api/auth/login')
    def login():
        name,pwd=credentials(); row=admin()
        if not row or not check_password_hash(row['password_hash'],pwd) or name!=row['username']: abort(401,description='Неверное имя или пароль')
        return signed_in(name)
    @app.post('/api/auth/logout')
    def logout(): session.clear(); return status()

    def row_for(id):
        row=db().execute('SELECT * FROM characters WHERE id=?',(id,)).fetchone()
        if row is None: abort(404)
        return row
    def view(row, public=False):
        blob=row['snapshot' if public else 'draft']
        if blob is None: abort(404)
        doc=json.loads(blob); doc.update(id=row['id'],published=row['snapshot'] is not None,status='published' if row['snapshot'] else 'draft',calculated=calculate(doc))
        if not public: doc.update(updatedAt=row['updated'],hasUnpublishedChanges=row['snapshot']!=row['draft'])
        return doc
    @app.get('/api/characters')
    @app.get('/api/admin/characters')
    def listing():
        public=request.path=='/api/characters'
        rows=db().execute('SELECT * FROM characters '+('WHERE snapshot IS NOT NULL ORDER BY id' if public else 'ORDER BY updated DESC'))
        return jsonify(characters=[view(row,public) for row in rows])
    @app.get('/api/characters/<id>')
    @app.get('/api/admin/characters/<id>')
    def detail(id): return jsonify(character=view(row_for(id),request.path.startswith('/api/characters/')))
    def insert(doc):
        id=str(uuid.uuid4())
        with db(): db().execute('INSERT INTO characters(id,draft,updated) VALUES(?,?,?)',(id,dump(doc),now()))
        return jsonify(character=view(row_for(id))),201
    @app.post('/api/admin/characters')
    def create(): return insert(character(body(optional=True)))
    @app.route('/api/admin/characters/<id>',methods=['PUT','PATCH','DELETE'])
    def update(id):
        with db():
            db().execute('BEGIN IMMEDIATE'); row=row_for(id)
            if request.method=='DELETE':
                db().execute('DELETE FROM characters WHERE id=?',(id,)); return jsonify(ok=True)
            data=body()
            if request.method=='PATCH':
                old=json.loads(row['draft'])
                for k,v in data.items():
                    if k in ('combat','skills','saves','stats') and type(v) is dict: old[k].update(v)
                    else: old[k]=v
                data=old
            doc=character(data)
            db().execute('UPDATE characters SET draft=?,updated=? WHERE id=?',(dump(doc),now(),id))
        return jsonify(character=view(row_for(id)))
    @app.post('/api/admin/characters/<id>/publish')
    @app.post('/api/admin/characters/<id>/unpublish')
    def publish(id):
        with db():
            db().execute('BEGIN IMMEDIATE'); row=row_for(id); blob=None
            if request.path.endswith('/publish'): blob=dump(character(json.loads(row['draft']),publishing=True))
            db().execute('UPDATE characters SET snapshot=?,updated=? WHERE id=?',(blob,now(),id))
        return jsonify(character=view(row_for(id)))
    @app.get('/api/admin/template')
    def template(): return jsonify(TEMPLATE)
    @app.post('/api/admin/preview')
    def preview():
        doc=character(body()); doc['calculated']=calculate(doc); return jsonify(character=doc,calculated=doc['calculated'])
    @app.get('/api/admin/characters/<id>/export')
    def export(id):
        row=row_for(id); response=jsonify({**json.loads(row['draft']),'id':id,'published':row['snapshot'] is not None}); response.headers['Content-Disposition']=f'attachment; filename="character-{id}.json"'; return response
    @app.post('/api/admin/import')
    def import_doc(): return insert(character(body(),importing=True))

    def kind_of(kind):
        kind={'items':'inventory'}.get(kind,kind)
        if kind not in CATALOGS: abort(404,description='Неизвестный каталог')
        return kind
    def cat_view(row): return {**json.loads(row['data']),'id':row['id'],'name':row['name']}
    def items(kind): return [cat_view(r) for r in db().execute('SELECT * FROM catalogs WHERE kind=? ORDER BY name,id',(kind,))]
    @app.get('/api/admin/catalogs')
    def all_catalogs(): return jsonify(catalogs={k:items(k) for k in CATALOGS})
    @app.route('/api/admin/catalogs/<kind>',methods=['GET','POST'])
    @app.route('/api/admin/catalogs/<kind>/<int:id>',methods=['PUT','PATCH','DELETE'])
    def catalog(kind,id=None):
        kind=kind_of(kind)
        if request.method=='GET': return jsonify(items=items(kind))
        try:
            with db():
                db().execute('BEGIN IMMEDIATE'); old={}
                if id is not None:
                    row=db().execute('SELECT * FROM catalogs WHERE kind=? AND id=?',(kind,id)).fetchone()
                    if not row: abort(404)
                    if request.method=='DELETE':
                        db().execute('DELETE FROM catalogs WHERE id=?',(id,)); return jsonify(ok=True)
                    if request.method=='PATCH': old=cat_view(row)
                data={**old,**body()}; data.pop('id',None); name=data.pop('name',None)
                text(name,'$.name',240); name=name.strip(); require(name,'$.name','Укажите название')
                if id is None: id=db().execute('INSERT INTO catalogs(kind,name,data) VALUES(?,?,?)',(kind,name,dump(data))).lastrowid
                else: db().execute('UPDATE catalogs SET name=?,data=? WHERE id=?',(name,dump(data),id))
        except sqlite3.IntegrityError: abort(409,description='Такое название уже существует')
        return jsonify(item=dict(**data,id=id,name=name)),201 if request.method=='POST' else 200
    return app


if __name__=='__main__':
    create_app().run(host='127.0.0.1',port=int(os.environ.get('PORT','5000')),debug=False)
