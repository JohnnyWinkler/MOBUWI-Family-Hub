const defaults=['Migros','Coop','Aldi','Lidl','Denner','OTTO’S','Andere'];
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async str=>hex(await crypto.subtle.digest('SHA-256',enc.encode(str)));
const passwordHash=async(password,salt)=>{const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256))};
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const fail=(msg,status=400)=>json({error:msg},status);
const publicUser=u=>({id:u.id,username:u.username,name:u.display_name,avatar:u.avatar,role:u.role});
const validUsername=x=>typeof x==='string'&&/^[a-z0-9._-]{3,32}$/.test(x);
const validPassword=x=>typeof x==='string'&&x.length>=12&&x.length<=128;
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==='https:'?u.href.slice(0,1500):''}catch{return ''}};
const readBody=async req=>{if(Number(req.headers.get('content-length')||0)>20000)throw Error('Zu grosse Anfrage');const text=await req.text();if(text.length>20000)throw Error('Zu grosse Anfrage');return JSON.parse(text)};
async function session(req,db){const match=(req.headers.get('cookie')||'').match(/(?:^|;\s*)mbw_session=([a-f0-9]{64})(?:;|$)/);if(!match)return null;const hash=await digest(match[1]);return db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(hash,Date.now()).first()}
const cookie=(token,seconds)=>`mbw_session=${token}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;
async function issue(db,user){const token=random();await db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await digest(token),user.id,Date.now()+7*86400000).run();return cookie(token,7*86400)}
async function api(req,env,url){const db=env.DB;if(!db)return fail('D1-Binding DB fehlt',503);const method=req.method;const path=url.pathname;const host=url.hostname;
if(host!=='shopping.mobuwi.party'&&!host.endsWith('.workers.dev')&&host!=='localhost'&&host!=='127.0.0.1')return fail('Nicht gefunden',404);
if(!['GET','POST','PUT','DELETE'].includes(method))return fail('Methode nicht erlaubt',405);
if(method!=='GET'){const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==url.host)return fail('Ungültiger Ursprung',403);if(!req.headers.get('content-type')?.startsWith('application/json'))return fail('JSON erforderlich',415)}
if(path==='/api/bootstrap'&&method==='POST'){
if(!env.BOOTSTRAP_SECRET||env.BOOTSTRAP_SECRET.length<24)return fail('Bootstrap Secret nicht konfiguriert',503);
const count=await db.prepare('SELECT COUNT(*) AS n FROM users').first();if(count.n)return fail('Bereits eingerichtet',403);
const body=await readBody(req);if(body.secret!==env.BOOTSTRAP_SECRET)return fail('Nicht autorisiert',403);
const username=String(body.username||'').toLowerCase(),name=String(body.name||'').trim();if(!validUsername(username)||!validPassword(body.password)||!name||name.length>70)return fail('Ungültige Benutzerdaten');
const salt=random(),hash=await passwordHash(body.password,salt),id=crypto.randomUUID();await db.prepare('INSERT INTO users(id,username,display_name,avatar,role,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,username,name,'🏡','admin',salt,hash,Date.now()).run();return json({ok:true},201)}
if(path==='/api/login'&&method==='POST'){
const body=await readBody(req),username=String(body.username||'').toLowerCase();if(!validUsername(username)||typeof body.password!=='string')return fail('Ungültige Anmeldung',401);
const attempt=await db.prepare('SELECT * FROM login_attempts WHERE username=?').bind(username).first();if(attempt&&attempt.locked_until>Date.now())return fail('Zu viele Versuche. Bitte später erneut versuchen.',429);
const user=await db.prepare('SELECT * FROM users WHERE username=?').bind(username).first();const salt=user?.salt||'00000000000000000000000000000000';const hashed=await passwordHash(body.password,salt);
if(!user||hashed!==user.password_hash){const tries=(attempt?.locked_until&&attempt.locked_until<Date.now()?0:attempt?.attempts||0)+1;await db.prepare('INSERT INTO login_attempts(username,attempts,locked_until) VALUES(?,?,?) ON CONFLICT(username) DO UPDATE SET attempts=excluded.attempts,locked_until=excluded.locked_until').bind(username,tries,tries>=5?Date.now()+15*60000:0).run();return fail('Benutzername oder Passwort falsch',401)}
await db.prepare('DELETE FROM login_attempts WHERE username=?').bind(username).run();return json({user:publicUser(user)},200,{'set-cookie':await issue(db,user)})}
const user=await session(req,db);if(!user)return fail('Bitte anmelden',401);
if(path==='/api/me'&&method==='GET')return json({user:publicUser(user)});
if(path==='/api/logout'&&method==='POST'){const match=(req.headers.get('cookie')||'').match(/mbw_session=([a-f0-9]{64})/);if(match)await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(match[1])).run();return json({ok:true},200,{'set-cookie':cookie('',0)})}
if(path==='/api/users'&&method==='GET')return json({users:(await db.prepare('SELECT id,username,display_name,avatar,role FROM users ORDER BY created_at').all()).results.map(publicUser)});
if(path==='/api/users'&&method==='POST'){
if(user.role!=='admin')return fail('Nur Administratoren',403);const b=await readBody(req),username=String(b.username||'').toLowerCase(),name=String(b.name||'').trim();if(!validUsername(username)||!validPassword(b.password)||!name||name.length>70)return fail('Benutzername (3-32), Name und Passwort (mind. 12 Zeichen) erforderlich');const salt=random(),id=crypto.randomUUID();try{await db.prepare('INSERT INTO users(id,username,display_name,avatar,role,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,username,name,String(b.avatar||'🏡').slice(0,12),'member',salt,await passwordHash(b.password,salt),Date.now()).run();return json({ok:true},201)}catch{return fail('Benutzername bereits vergeben')}}
if(path==='/api/profile'&&method==='PUT'){const b=await readBody(req);const name=String(b.name||'').trim(),avatar=String(b.avatar||'🏡').slice(0,12);if(!name||name.length>70)return fail('Ungültiger Name');await db.prepare('UPDATE users SET display_name=?,avatar=? WHERE id=?').bind(name,avatar,user.id).run();return json({ok:true})}
if(path==='/api/shops'&&method==='GET'){const rows=(await db.prepare('SELECT name FROM shops ORDER BY created').all()).results.map(r=>r.name);return json({shops:[...new Set([...defaults,...rows])]})}
if(path==='/api/shops'&&method==='POST'){const b=await readBody(req),name=String(b.name||'').trim().slice(0,40);if(!name)return fail('Ladenname fehlt');await db.prepare('INSERT OR IGNORE INTO shops(name,created) VALUES(?,?)').bind(name,Date.now()).run();return json({ok:true},201)}
if(path==='/api/items'&&method==='GET'){const rows=(await db.prepare('SELECT * FROM items ORDER BY done ASC,created DESC LIMIT 2000').all()).results;return json({items:rows.map(r=>({...r,done:!!r.done,price:r.price===null?'':r.price}))})}
if(path==='/api/items'&&method==='POST'||path.startsWith('/api/items/')&&['PUT','DELETE'].includes(method)){
const id=path==='/api/items'?crypto.randomUUID():path.slice('/api/items/'.length);if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return fail('Ungültige ID');if(method==='DELETE'){await db.prepare('DELETE FROM items WHERE id=?').bind(id).run();return json({ok:true})}
const b=await readBody(req);const name=String(b.name||'').trim().slice(0,150),shop=String(b.shop||'Andere').slice(0,40),unit=String(b.unit||'Stk.').slice(0,30),quantity=Number(b.quantity),price=b.price===''||b.price===null||b.price===undefined?null:Number(b.price),note=String(b.note||'').slice(0,200),image=safeUrl(b.image),link=safeUrl(b.url),done=b.done?1:0;
if(!name||!shop||!Number.isFinite(quantity)||quantity<=0||quantity>9999||price!==null&&(!Number.isFinite(price)||price<0||price>100000))return fail('Ungültige Produktdaten');
if(method==='POST'){await db.prepare('INSERT INTO items(id,name,shop,quantity,unit,price,image,url,note,done,created,updated,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,name,shop,quantity,unit,price,image,link,note,done,Date.now(),Date.now(),user.id).run();return json({id},201)}
await db.prepare('UPDATE items SET name=?,shop=?,quantity=?,unit=?,price=?,image=?,url=?,note=?,done=?,updated=? WHERE id=?').bind(name,shop,quantity,unit,price,image,link,note,done,Date.now(),id).run();return json({ok:true})}
return fail('Nicht gefunden',404)}
const domains=new Map([['mobuwi.party','hub'],['www.mobuwi.party','hub'],['shopping.mobuwi.party','shopping']]);
export default{async fetch(request,env){try{const url=new URL(request.url);if(url.pathname.startsWith('/api/'))return await api(request,env,url);const app=domains.get(url.hostname)||'hub';const prefix=`/${app}`;let path=url.pathname;if(path.startsWith(prefix+'/'))path=path.slice(prefix.length);if(path.includes('..')||path.includes('\\'))return new Response('Bad request',{status:400});const assetUrl=new URL(request.url);assetUrl.pathname=prefix+(path==='/'?'/':path);let response=await env.ASSETS.fetch(new Request(assetUrl,request));if(response.status===404&&request.method==='GET'&&(request.headers.get('accept')||'').includes('text/html')&&!path.includes('.')){assetUrl.pathname=prefix+'/';response=await env.ASSETS.fetch(new Request(assetUrl,request))}return response}catch(e){console.error(e);return fail('Serverfehler',500)}}};
