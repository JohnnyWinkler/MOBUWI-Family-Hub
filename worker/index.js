const defaults=['Migros','Coop','Aldi','Lidl','Denner','OTTO’S','Andere'];
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async str=>hex(await crypto.subtle.digest('SHA-256',enc.encode(str)));
const passwordHash=async(password,salt)=>{const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:100000,hash:'SHA-256'},key,256))};
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const fail=(msg,status=400)=>json({error:msg},status);
const publicUser=u=>({id:u.id,username:u.username,name:u.display_name,avatar:u.avatar,avatarKey:u.avatar_key||null,role:u.role,mustChange:!!u.must_change_password});
const validUsername=x=>typeof x==='string'&&/^[a-z0-9._-]{3,32}$/.test(x);
const validPassword=x=>typeof x==='string'&&x.length>=12&&x.length<=128;
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==='https:'?u.href.slice(0,1500):''}catch{return ''}};
const readBody=async req=>{if(Number(req.headers.get('content-length')||0)>20000)throw Error('Zu grosse Anfrage');const text=await req.text();if(text.length>20000)throw Error('Zu grosse Anfrage');return JSON.parse(text)};
async function session(req,db){const match=(req.headers.get('cookie')||'').match(/(?:^|;\s*)mbw_session=([a-f0-9]{64})(?:;|$)/);if(!match)return null;const hash=await digest(match[1]);return db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(hash,Date.now()).first()}
const cookie=(token,seconds)=>`mbw_session=${token}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;
async function issue(db,user){const token=random();await db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(await digest(token),user.id,Date.now()+7*86400000).run();return cookie(token,7*86400)}
async function api(req,env,url){const db=env.DB;if(!db)return fail('D1-Binding DB fehlt',503);const method=req.method;const path=url.pathname;const host=url.hostname;
if(host!=='shopping.mobuwi.party'&&host!=='food.mobuwi.party'&&!host.endsWith('.workers.dev')&&host!=='localhost'&&host!=='127.0.0.1')return fail('Nicht gefunden',404);
if(!['GET','POST','PUT','DELETE'].includes(method))return fail('Methode nicht erlaubt',405);
if(method!=='GET'){const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==url.host)return fail('Ungültiger Ursprung',403);if(path!=='/api/avatar'&&!req.headers.get('content-type')?.startsWith('application/json'))return fail('JSON erforderlich',415)}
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
if(!user||user.disabled||hashed!==user.password_hash){const tries=(attempt?.locked_until&&attempt.locked_until<Date.now()?0:attempt?.attempts||0)+1;await db.prepare('INSERT INTO login_attempts(username,attempts,locked_until) VALUES(?,?,?) ON CONFLICT(username) DO UPDATE SET attempts=excluded.attempts,locked_until=excluded.locked_until').bind(username,tries,tries>=5?Date.now()+15*60000:0).run();return fail('Benutzername oder Passwort falsch',401)}
await db.prepare('DELETE FROM login_attempts WHERE username=?').bind(username).run();return json({user:publicUser(user)},200,{'set-cookie':await issue(db,user)})}
const user=await session(req,db);if(!user||user.disabled)return fail('Bitte anmelden',401);
// MOBUWI_USER_MGMT_V2
// Additional endpoints for MOBUWI; inserted into the existing authenticated API handler.
// `db`, `req`, `env`, `url`, `path`, `method`, `user`, `json`, `fail`,
// `passwordHash`, `random`, `validPassword`, `publicUser`, `readBody`, `digest` are provided by worker/index.js.
if (path === '/api/password' && method === 'PUT') {
  const b = await readBody(req);
  if (!validPassword(b.password)) return fail('Neues Passwort: 12 bis 128 Zeichen erforderlich');
  if (!user.must_change_password) {
    if (typeof b.currentPassword !== 'string' || await passwordHash(b.currentPassword, user.salt) !== user.password_hash) return fail('Aktuelles Passwort falsch',403);
  }
  const salt = random();
  await db.prepare('UPDATE users SET salt=?,password_hash=?,must_change_password=0 WHERE id=?').bind(salt,await passwordHash(b.password,salt),user.id).run();
  // Revoke all other sessions; keep current session so user can proceed.
  const currentToken = (req.headers.get('cookie')||'').match(/(?:^|;\s*)mbw_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (currentToken) await db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').bind(user.id,await digest(currentToken)).run();
  return json({ok:true});
}
if (user.must_change_password && !['/api/logout','/api/me'].includes(path)) return fail('Passwortänderung erforderlich',403);
if (path === '/api/admin/users' && method === 'GET') {
  if (user.role !== 'admin') return fail('Nur Administratoren',403);
  const rows=(await db.prepare('SELECT id,username,display_name,avatar,avatar_key,role,disabled,must_change_password,created_at FROM users ORDER BY created_at').all()).results;
  return json({users:rows.map(r=>({id:r.id,username:r.username,name:r.display_name,avatar:r.avatar,avatarKey:r.avatar_key,role:r.role,disabled:!!r.disabled,mustChange:!!r.must_change_password,created:r.created_at}))});
}
if (path.startsWith('/api/admin/users/') && method === 'PUT') {
  if (user.role !== 'admin') return fail('Nur Administratoren',403);
  const id=path.slice('/api/admin/users/'.length);
  if (!/^[a-z0-9-]{1,80}$/i.test(id)) return fail('Ungültige ID');
  const target=await db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
  if (!target) return fail('Benutzer nicht gefunden',404);
  const b=await readBody(req);
  if (b.action==='reset') {
    if (!validPassword(b.password)) return fail('Temporäres Passwort: 12 bis 128 Zeichen');
    const salt=random();
    await db.prepare('UPDATE users SET salt=?,password_hash=?,must_change_password=1 WHERE id=?').bind(salt,await passwordHash(b.password,salt),id).run();
    await db.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run();
    return json({ok:true});
  }
  if (b.action==='disable') {
    if (id===user.id) return fail('Eigenes Administratorkonto kann nicht deaktiviert werden');
    await db.prepare('UPDATE users SET disabled=? WHERE id=?').bind(b.disabled?1:0,id).run();
    if (b.disabled) await db.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run();
    return json({ok:true});
  }
  if (b.action==='rename') {
    const name=String(b.name||'').trim();
    if (!name||name.length>70) return fail('Ungültiger Anzeigename');
    await db.prepare('UPDATE users SET display_name=? WHERE id=?').bind(name,id).run();
    return json({ok:true});
  }
  return fail('Unbekannte Aktion');
}
if (path.startsWith('/api/admin/users/') && method === 'DELETE') {
  if (user.role !== 'admin') return fail('Nur Administratoren',403);
  const id=path.slice('/api/admin/users/'.length);
  if (!/^[a-z0-9-]{1,80}$/i.test(id)||id===user.id) return fail('Eigenes Konto kann nicht gelöscht werden');
  const target=await db.prepare('SELECT avatar_key FROM users WHERE id=?').bind(id).first();
  if (!target) return fail('Benutzer nicht gefunden',404);
  await db.prepare('DELETE FROM sessions WHERE user_id=?').bind(id).run();
  await db.prepare('UPDATE items SET created_by=NULL WHERE created_by=?').bind(id).run();
  await db.prepare('DELETE FROM users WHERE id=?').bind(id).run();
  if(target.avatar_key && env.AVATARS) await env.AVATARS.delete(target.avatar_key);
  return json({ok:true});
}
if (path==='/api/avatar' && method==='POST') {
  if (!env.AVATARS) return fail('R2-Binding AVATARS fehlt',503);
  const type=(req.headers.get('content-type')||'').split(';')[0].toLowerCase();
  if (!['image/jpeg','image/png','image/webp'].includes(type)) return fail('Nur JPG, PNG oder WebP erlaubt',415);
  if (Number(req.headers.get('content-length')||0)>2*1024*1024) return fail('Bild zu gross (max. 2 MB)',413);
  const bytes=new Uint8Array(await req.arrayBuffer());
  if (bytes.length<16||bytes.length>2*1024*1024) return fail('Ungültige Bildgrösse',413);
  const jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const png=bytes.slice(0,8).every((v,i)=>v===[137,80,78,71,13,10,26,10][i]);
  const webp=String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  if (!(type==='image/jpeg'&&jpg||type==='image/png'&&png||type==='image/webp'&&webp)) return fail('Bildformat stimmt nicht mit Datei überein',415);
  const key=`avatars/${user.id}/${crypto.randomUUID()}`;
  await env.AVATARS.put(key,bytes,{httpMetadata:{contentType:type}});
  const previous=await db.prepare('SELECT avatar_key FROM users WHERE id=?').bind(user.id).first();
  await db.prepare('UPDATE users SET avatar_key=? WHERE id=?').bind(key,user.id).run();
  if(previous?.avatar_key) await env.AVATARS.delete(previous.avatar_key);
  return json({ok:true});
}
if (path.startsWith('/api/avatar/') && method==='GET') {
  if(!env.AVATARS) return fail('R2-Binding AVATARS fehlt',503);
  const id=path.slice('/api/avatar/'.length);
  if(!/^[a-z0-9-]{1,80}$/i.test(id)) return fail('Ungültige ID');
  const target=await db.prepare('SELECT avatar_key FROM users WHERE id=?').bind(id).first();
  if(!target?.avatar_key) return fail('Kein Profilbild',404);
  const object=await env.AVATARS.get(target.avatar_key);
  if(!object)return fail('Bild nicht gefunden',404);
  return new Response(object.body,{headers:{'content-type':object.httpMetadata?.contentType||'application/octet-stream','cache-control':'private, no-store','x-content-type-options':'nosniff'}});
}

  // MOBUWI_SHOPPING_V3: All endpoints below run AFTER the existing session check.
  if(path==='/api/shopping/assignments'&&method==='GET'){
    const rows=(await db.prepare('SELECT item_id AS itemId,user_id AS userId FROM shopping_assignments').all()).results;
    return json({assignments:rows});
  }
  if(path==='/api/shopping/assign'&&method==='POST'){
    const b=await readBody(req);
    if(typeof b.itemId!=='string'||!(/^[a-zA-Z0-9-]{1,80}$/).test(b.itemId))return fail('Ungültiges Produkt');
    const item=await db.prepare('SELECT id,name FROM items WHERE id=?').bind(b.itemId).first();
    if(!item)return fail('Produkt nicht gefunden',404);
    const uid=b.userId==null||b.userId===''?null:String(b.userId);
    let assignedName='niemandem';
    if(uid){const target=await db.prepare('SELECT id,display_name,disabled FROM users WHERE id=?').bind(uid).first();
      if(!target||target.disabled)return fail('Bewohner nicht verfügbar',404);assignedName=target.display_name;}
    await db.prepare('INSERT INTO shopping_assignments(item_id,user_id,assigned_by,updated_at) VALUES(?,?,?,?) ON CONFLICT(item_id) DO UPDATE SET user_id=excluded.user_id,assigned_by=excluded.assigned_by,updated_at=excluded.updated_at').bind(item.id,uid,user.id,Date.now()).run();
    await db.prepare('INSERT INTO shopping_events(id,actor_id,item_id,message,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,item.id,`${user.display_name} hat ${item.name} ${uid?'an '+assignedName+' zugewiesen':'freigegeben'}.`,Date.now()).run();
    return json({ok:true});
  }
  if(path==='/api/shopping/events'&&method==='GET'){
    const rows=(await db.prepare('SELECT id,actor_id AS actorId,message,created_at AS createdAt FROM shopping_events ORDER BY created_at DESC LIMIT 100').all()).results;
    return json({events:rows});
  }
  if(path==='/api/catalog/search'&&method==='GET'){
    const q=String(url.searchParams.get('q')||'').trim().slice(0,80);
    if(q.length<2)return json({products:[],source:'saved-prices'});
    const pattern='%'+q.replace(/[\\%_]/g,'\\$&')+'%';
    const rows=(await db.prepare(`SELECT p.item_name AS name,p.shop,p.unit,p.price,p.image,p.url,p.recorded_at AS fetchedAt
      FROM shopping_prices p JOIN (SELECT item_name,shop,MAX(recorded_at) AS latest FROM shopping_prices GROUP BY item_name,shop) x
      ON p.item_name=x.item_name AND p.shop=x.shop AND p.recorded_at=x.latest
      WHERE p.item_name LIKE ? ESCAPE '\\' ORDER BY p.item_name,p.price LIMIT 100`).bind(pattern).all()).results;
    return json({products:rows,source:'saved-prices',notice:'Gespeicherte Preise, keine Live-Händlerpreise'});
  }
  if(path==='/api/shopping/stats'&&method==='GET'){
    const since=Date.now()-90*86400000;
    const shops=(await db.prepare('SELECT shop,COUNT(*) AS entries,SUM(price) AS total FROM shopping_prices WHERE recorded_at>=? GROUP BY shop ORDER BY total DESC').bind(since).all()).results;
    const days=(await db.prepare(`SELECT strftime('%Y-%m',recorded_at/1000,'unixepoch') AS month,COUNT(*) AS entries,SUM(price) AS total FROM shopping_prices WHERE recorded_at>=? GROUP BY month ORDER BY month DESC`).bind(since).all()).results;
    return json({shops,months:days,source:'recorded-item-prices',notice:'Erfasste Einzelpreise, keine Kassenausgaben'});
  }

    // MOBUWI_FOOD_V1: authenticated food inventory API.
  if(path==='/api/food/items'&&method==='GET'){
    const rows=(await db.prepare('SELECT * FROM food_items ORDER BY CASE WHEN expiry IS NULL THEN 1 ELSE 0 END,expiry,name LIMIT 3000').all()).results;
    return json({items:rows});
  }
  if(path==='/api/food/items'&&method==='POST'||path.startsWith('/api/food/items/')&&['PUT','DELETE'].includes(method)){
    const id=path==='/api/food/items'?crypto.randomUUID():path.slice('/api/food/items/'.length);
    if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return fail('Ungültige ID');
    if(method==='DELETE'){await db.prepare('DELETE FROM food_items WHERE id=?').bind(id).run();return json({ok:true})}
    const b=await readBody(req);
    const name=String(b.name||'').trim().slice(0,150),quantity=Number(b.quantity),unit=String(b.unit||'Stk.').slice(0,24),location=String(b.location||'Vorratsschrank').slice(0,50),min=Number(b.min_quantity??0),note=String(b.note||'').slice(0,200),expiry=b.expiry?String(b.expiry):null;
    if(!name||!Number.isFinite(quantity)||quantity<0||quantity>100000||!Number.isFinite(min)||min<0||min>100000||!unit||!location)return fail('Ungültige Vorratsdaten');
    if(expiry&&!/^\d{4}-\d{2}-\d{2}$/.test(expiry))return fail('Ungültiges Ablaufdatum');
    if(expiry){const d=new Date(expiry+'T00:00:00Z');if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==expiry)return fail('Ungültiges Ablaufdatum');}
    if(method==='POST'){
      await db.prepare('INSERT INTO food_items(id,name,quantity,unit,location,expiry,min_quantity,note,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').bind(id,name,quantity,unit,location,expiry,min,note,user.id,Date.now(),Date.now()).run();return json({id},201);
    }
    const old=await db.prepare('SELECT id FROM food_items WHERE id=?').bind(id).first();if(!old)return fail('Lebensmittel nicht gefunden',404);
    await db.prepare('UPDATE food_items SET name=?,quantity=?,unit=?,location=?,expiry=?,min_quantity=?,note=?,updated_at=? WHERE id=?').bind(name,quantity,unit,location,expiry,min,note,Date.now(),id).run();return json({ok:true});
  }
  if(path==='/api/food/to-shopping'&&method==='POST'){
    const b=await readBody(req),id=String(b.id||'');if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return fail('Ungültige ID');
    const food=await db.prepare('SELECT * FROM food_items WHERE id=?').bind(id).first();if(!food)return fail('Lebensmittel nicht gefunden',404);
    const shop=String(b.shop||'Migros').trim().slice(0,40);if(!shop)return fail('Geschäft fehlt');
    const qty=Math.max(1,Number(b.quantity)||1);
    if(!Number.isFinite(qty)||qty>10000)return fail('Ungültige Menge');
    const existing=await db.prepare('SELECT id FROM items WHERE name=? AND shop=? AND done=0 LIMIT 1').bind(food.name,shop).first();
    if(existing)return json({ok:true,alreadyExists:true});
    await db.prepare('INSERT INTO items(id,name,shop,quantity,unit,price,image,url,note,done,created,updated,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),food.name,shop,qty,food.unit,null,'','','Aus MOBUWI Food',0,Date.now(),Date.now(),user.id).run();
    return json({ok:true,alreadyExists:false},201);
  }

  if(path==='/api/me'&&method==='GET')return json({user:publicUser(user)});
if(path==='/api/logout'&&method==='POST'){const match=(req.headers.get('cookie')||'').match(/mbw_session=([a-f0-9]{64})/);if(match)await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await digest(match[1])).run();return json({ok:true},200,{'set-cookie':cookie('',0)})}
if(path==='/api/users'&&method==='GET')return json({users:(await db.prepare('SELECT id,username,display_name,avatar,role FROM users ORDER BY created_at').all()).results.map(publicUser)});
if(path==='/api/users'&&method==='POST'){
if(user.role!=='admin')return fail('Nur Administratoren',403);const b=await readBody(req),username=String(b.username||'').toLowerCase(),name=String(b.name||'').trim();if(!validUsername(username)||!validPassword(b.password)||!name||name.length>70)return fail('Benutzername (3-32), Name und Passwort (mind. 12 Zeichen) erforderlich');const salt=random(),id=crypto.randomUUID();try{await db.prepare('INSERT INTO users(id,username,display_name,avatar,role,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(id,username,name,String(b.avatar||'🏡').slice(0,12),'member',salt,await passwordHash(b.password,salt),Date.now()).run();await db.prepare('UPDATE users SET must_change_password=1 WHERE id=?').bind(id).run();return json({ok:true},201)}catch{return fail('Benutzername bereits vergeben')}}
if(path==='/api/profile'&&method==='PUT'){const b=await readBody(req);const name=String(b.name||'').trim(),avatar=String(b.avatar||'🏡').slice(0,12);if(!name||name.length>70)return fail('Ungültiger Name');await db.prepare('UPDATE users SET display_name=?,avatar=? WHERE id=?').bind(name,avatar,user.id).run();return json({ok:true})}
if(path==='/api/shops'&&method==='GET'){const rows=(await db.prepare('SELECT name FROM shops ORDER BY created').all()).results.map(r=>r.name);return json({shops:[...new Set([...defaults,...rows])]})}
if(path==='/api/shops'&&method==='POST'){const b=await readBody(req),name=String(b.name||'').trim().slice(0,40);if(!name)return fail('Ladenname fehlt');await db.prepare('INSERT OR IGNORE INTO shops(name,created) VALUES(?,?)').bind(name,Date.now()).run();return json({ok:true},201)}
if(path==='/api/items'&&method==='GET'){const rows=(await db.prepare('SELECT * FROM items ORDER BY done ASC,created DESC LIMIT 2000').all()).results;return json({items:rows.map(r=>({...r,done:!!r.done,price:r.price===null?'':r.price}))})}
if(path==='/api/items'&&method==='POST'||path.startsWith('/api/items/')&&['PUT','DELETE'].includes(method)){
const id=path==='/api/items'?crypto.randomUUID():path.slice('/api/items/'.length);if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return fail('Ungültige ID');if(method==='DELETE'){
    const old=await db.prepare('SELECT name FROM items WHERE id=?').bind(id).first();
    await db.prepare('DELETE FROM shopping_assignments WHERE item_id=?').bind(id).run();
    await db.prepare('DELETE FROM items WHERE id=?').bind(id).run();
    if(old)await db.prepare('INSERT INTO shopping_events(id,actor_id,item_id,message,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,null,`${user.display_name} hat ${old.name} gelöscht.`,Date.now()).run();
    return json({ok:true})}
const b=await readBody(req);const name=String(b.name||'').trim().slice(0,150),shop=String(b.shop||'Andere').slice(0,40),unit=String(b.unit||'Stk.').slice(0,30),quantity=Number(b.quantity),price=b.price===''||b.price===null||b.price===undefined?null:Number(b.price),note=String(b.note||'').slice(0,200),image=safeUrl(b.image),link=safeUrl(b.url),done=b.done?1:0;
if(!name||!shop||!Number.isFinite(quantity)||quantity<=0||quantity>9999||price!==null&&(!Number.isFinite(price)||price<0||price>100000))return fail('Ungültige Produktdaten');
if(method==='POST'){await db.prepare('INSERT INTO items(id,name,shop,quantity,unit,price,image,url,note,done,created,updated,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,name,shop,quantity,unit,price,image,link,note,done,Date.now(),Date.now(),user.id).run();await db.prepare('INSERT INTO shopping_events(id,actor_id,item_id,message,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,id,`${user.display_name} hat ${name} hinzugefügt.`,Date.now()).run();
  if(price!==null)await db.prepare('INSERT INTO shopping_prices(id,item_name,shop,unit,price,image,url,recorded_at,recorded_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),name,shop,unit,price,image,link,Date.now(),user.id).run();
  return json({id},201)}
await db.prepare('UPDATE items SET name=?,shop=?,quantity=?,unit=?,price=?,image=?,url=?,note=?,done=?,updated=? WHERE id=?').bind(name,shop,quantity,unit,price,image,link,note,done,Date.now(),id).run();
  await db.prepare('INSERT INTO shopping_events(id,actor_id,item_id,message,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,id,`${user.display_name} hat ${name} aktualisiert${done?' (erledigt)':''}.`,Date.now()).run();
  if(price!==null)await db.prepare('INSERT INTO shopping_prices(id,item_name,shop,unit,price,image,url,recorded_at,recorded_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),name,shop,unit,price,image,link,Date.now(),user.id).run();
  return json({ok:true})}
return fail('Nicht gefunden',404)}
const domains=new Map([['mobuwi.party','hub'],['www.mobuwi.party','hub'],['shopping.mobuwi.party','shopping'],['food.mobuwi.party','food']]);
export default{async fetch(request,env){try{const url=new URL(request.url);if(url.pathname.startsWith('/api/'))return await api(request,env,url);const app=domains.get(url.hostname)||'hub';const prefix=`/${app}`;let path=url.pathname;if(path.startsWith(prefix+'/'))path=path.slice(prefix.length);if(path.includes('..')||path.includes('\\'))return new Response('Bad request',{status:400});const assetUrl=new URL(request.url);assetUrl.pathname=prefix+(path==='/'?'/':path);let response=await env.ASSETS.fetch(new Request(assetUrl,request));if(response.status===404&&request.method==='GET'&&(request.headers.get('accept')||'').includes('text/html')&&!path.includes('.')){assetUrl.pathname=prefix+'/';response=await env.ASSETS.fetch(new Request(assetUrl,request))}return response}catch(e){console.error(e);return fail('Serverfehler',500)}}};
