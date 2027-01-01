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
