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
