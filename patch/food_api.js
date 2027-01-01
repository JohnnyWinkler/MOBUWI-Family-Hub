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
