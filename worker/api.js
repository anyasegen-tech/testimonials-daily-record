const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const json = (body, status=200) => new Response(JSON.stringify(body), { status, headers });
export function validDay(day) {
  if (!day || !/^202[6-9]-\d{2}-\d{2}$/.test(day.date) || day.date < '2026-12-01') return false;
  const time = Date.parse(day.date+'T12:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0,10)!==day.date) return false;
  for (const category of ['civilian','army']) {
    const row=day[category];
    if (!Array.isArray(row)||row.length!==3||!row.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000)||row[2]>row[1]||row[1]>row[0]) return false;
  }
  return Array.isArray(day.locations)&&day.locations.length<=30&&day.locations.every(name=>typeof name==='string'&&name.trim()===name&&name.length>0&&name.length<=80)&&new Set(day.locations.map(x=>x.toLowerCase())).size===day.locations.length;
}
export const decode = row => ({date:row.date,civilian:JSON.parse(row.civilian),army:JSON.parse(row.army),locations:JSON.parse(row.locations),revision:row.revision});
export async function api(request,env) {
  const path=new URL(request.url).pathname;
  if(path==='/api/session'&&request.method==='GET') return json({canEdit:!!request.headers.get('oai-authenticated-user-id')});
  if(path==='/api/records'&&request.method==='GET') {
    const result=await env.DB.prepare('SELECT * FROM records ORDER BY date').all();
    return json({days:result.results.map(decode)});
  }
  if(path!=='/api/records'||request.method!=='PUT')return json({error:'Not found'},404);
  if(!request.headers.get('oai-authenticated-user-id'))return json({error:'Sign in to edit this shared record.'},401);
  if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'Invalid request origin.'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Expected JSON.'},415);
  if(Number(request.headers.get('content-length')||0)>12000)return json({error:'Record too large.'},413);
  const text=await request.text();if(text.length>12000)return json({error:'Record too large.'},413);
  let body;try{body=JSON.parse(text);}catch{return json({error:'Invalid JSON.'},400);}
  const {day,revision}=body||{};
  if(!validDay(day)||!Number.isSafeInteger(revision)||revision<0)return json({error:'Check counts and locations. Posted cannot exceed edited, and edited cannot exceed collected.'},400);
  const values=[JSON.stringify(day.civilian),JSON.stringify(day.army),JSON.stringify(day.locations),new Date().toISOString()];
  const result=revision===0
    ?await env.DB.prepare('INSERT OR IGNORE INTO records (date,civilian,army,locations,updated_at,revision) VALUES (?,?,?,?,?,1)').bind(day.date,...values).run()
    :await env.DB.prepare('UPDATE records SET civilian=?,army=?,locations=?,updated_at=?,revision=revision+1 WHERE date=? AND revision=?').bind(...values,day.date,revision).run();
  if(!result.meta.changes)return json({error:'Someone else updated this date. Your unsaved edits are kept on this device. Reload to review the shared record before editing again.'},409);
  return json({revision:revision+1});
}
