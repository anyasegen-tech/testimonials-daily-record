import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {api} from '../worker/api.js';
const folder=mkdtempSync(join(tmpdir(),'testimonials-api-')),file=join(folder,'test.sqlite');
const python=`import sqlite3,json,sys
data=json.load(sys.stdin)
db=sqlite3.connect(data['file'])
db.row_factory=sqlite3.Row
if 'schema' in data:
 db.executescript(data['schema']);db.commit();print('{}')
else:
 cursor=db.execute(data['sql'],data['args'])
 if data['mode']=='all': result={'results':[dict(row) for row in cursor.fetchall()]}
 else: result={'meta':{'changes':cursor.rowcount}}
 db.commit();print(json.dumps(result))
`;
function sql(data){const result=spawnSync('python3',['-c',python],{input:JSON.stringify({file,...data}),encoding:'utf8'});if(result.status)throw Error(result.stderr);return JSON.parse(result.stdout);}
sql({schema:readFileSync(new URL('../drizzle/0000_records.sql',import.meta.url),'utf8')});
const DB={prepare(statement){let args=[];return {bind(...values){args=values;return this;},async all(){return sql({sql:statement,args,mode:'all'});},async run(){return sql({sql:statement,args,mode:'run'});}};}};
const day={date:'2026-12-23',civilian:[8,5,2],army:[4,3,1],locations:['Dehradun','Mussoorie']};
const req=(body,options={})=>new Request('https://test.example/api/records',{method:'PUT',headers:{'content-type':'application/json',origin:'https://test.example','oai-authenticated-user-id':'visitor',...options},body:JSON.stringify(body)});
test('shared records enforce auth, origin, validation and optimistic concurrency',async()=>{
 let response=await api(new Request('https://test.example/api/records'),{DB});assert.deepEqual((await response.json()).days,[]);
 response=await api(req({day,revision:0},{'oai-authenticated-user-id':''}),{DB});assert.equal(response.status,401);
 response=await api(req({day,revision:0},{origin:'https://evil.example'}),{DB});assert.equal(response.status,403);
 response=await api(req({day:{...day,civilian:[1,2,0]},revision:0}),{DB});assert.equal(response.status,400);
 response=await api(req({day:{...day,date:'2026-12-32'},revision:0}),{DB});assert.equal(response.status,400);
 response=await api(req({day,revision:0}),{DB});assert.equal(response.status,200);assert.equal((await response.json()).revision,1);
 response=await api(new Request('https://test.example/api/records'),{DB});const saved=(await response.json()).days[0];assert.deepEqual(saved.locations,day.locations);assert.deepEqual(saved.civilian,day.civilian);
 response=await api(req({day:{...day,civilian:[9,5,2]},revision:0}),{DB});assert.equal(response.status,409);
 response=await api(req({day:{...day,civilian:[9,5,2]},revision:1}),{DB});assert.equal(response.status,200);assert.equal((await response.json()).revision,2);
 response=await api(req({day:{...day,civilian:[10,5,2]},revision:1}),{DB});assert.equal(response.status,409);
 response=await api(req({day:{...day,date:'2026-12-24'},revision:0}),{DB});assert.equal(response.status,200);
 response=await api(new Request('https://test.example/api/records'),{DB});assert.equal((await response.json()).days.length,2);
});
after(()=>rmSync(folder,{recursive:true,force:true}));
