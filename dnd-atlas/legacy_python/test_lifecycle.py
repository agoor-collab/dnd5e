"""Integration tests use a fresh database and the same HTTP API as the SPA."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from backend import create_app


class AtlasLifecycle(unittest.TestCase):
    def setUp(self):
        self.tmp = TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.config = {'TESTING': True, 'DATABASE': str(Path(self.tmp.name) / 'atlas.sqlite')}
        self.app = create_app(self.config)
        self.a, self.reader = self.app.test_client(), self.app.test_client()

    def write(self, method, path, body=None):
        status = self.a.get('/api/auth/status').get_json()
        return self.a.open(path, method=method, json=body, headers={'X-CSRF-Token': status.get('csrfToken', '')})

    def login(self):
        r = self.write('POST','/api/auth/setup',{'username':'keeper','password':'Keep-this-for-the-test-75'})
        self.assertIn(r.status_code, (200, 201), r.get_data(as_text=True))
        if not self.a.get('/api/auth/status').json['authenticated']:
            r=self.write('POST','/api/auth/login',{'username':'keeper','password':'Keep-this-for-the-test-75'});self.assertEqual(r.status_code,200)

    def test_public_lifecycle(self):
        self.login()
        base='/api/admin/characters'
        d=self.a.get('/api/admin/template').get_json(); d['name']='Ольха'; d['level']=5
        response=self.write('POST',base,d); self.assertIn(response.status_code,(200,201),response.get_data(as_text=True)); c=response.json['character']; uri=base+'/'+c['id']; pub=uri.replace('/admin','')
        self.assertEqual(self.reader.get(pub).status_code,404)
        self.assertEqual(self.write('POST',uri+'/publish',d).status_code,200)
        self.assertEqual(self.reader.get(pub).json['character']['name'],'Ольха')
        d['name']='Новое имя'; self.assertEqual(self.write('PUT',uri,d).status_code,200)
        self.assertEqual(self.reader.get(pub).json['character']['name'],'Ольха')
        second=create_app(self.config).test_client();self.assertEqual(second.get(pub).json['character']['name'],'Ольха')
        exp=self.a.get(uri+'/export'); self.assertEqual(exp.status_code,200); exported=exp.get_json();self.assertEqual(exported['schemaVersion'],1)
        imported=self.write('POST','/api/admin/import',exported);self.assertIn(imported.status_code,(200,201),imported.get_data(as_text=True)); clone=imported.json['character'];self.assertNotEqual(c['id'],clone['id']);self.assertFalse(clone['published']);self.assertEqual(clone['name'],d['name'])
        self.assertEqual(self.write('POST',uri+'/unpublish',{}).status_code,200); self.assertEqual(self.reader.get(pub).status_code,404)
        self.assertIn(self.write('DELETE',uri).status_code,(200,204));self.assertEqual(self.a.get(uri).status_code,404)

    def test_invalid_import_and_permissions(self):
        self.assertIn(self.reader.get('/api/admin/characters').status_code,(401,403)); self.login()
        self.assertIn(self.a.post('/api/admin/characters',json={}).status_code,(400,403));t=self.a.get('/api/admin/template').json
        before=self.a.get('/api/admin/characters').json
        for key,bad in [('schemaVersion',999),('level',True),('stats',{}),('avatar','javascript:alert(1)')]:
            with self.subTest(key=key):
                r=self.write('POST','/api/admin/import',{**t,key:bad}); self.assertIn(r.status_code,(400,422));self.assertTrue(r.is_json)
        headers={'X-CSRF-Token':self.a.get('/api/auth/status').json.get('csrfToken','')}; path='/api/admin/import'
        for data in [b'{"schemaVersion":', b' '*1048577]:
            r=self.a.post(path,data=data,content_type='application/json',headers=headers);self.assertIn(r.status_code,(400,413,422))
        self.assertEqual(before,self.a.get('/api/admin/characters').json)

if __name__=='__main__': unittest.main()
