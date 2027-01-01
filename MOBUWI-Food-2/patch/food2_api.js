  // MOBUWI_FOOD2_V1 - all endpoints below are after authenticated session check.
  if(path==='/api/food2/overview'&&method==='GET'){
    const [batches,activity,meals,setting]=await Promise.all([
      db.prepare('SELECT b.*,f.name,f.unit,f.location FROM food_batches b JOIN food_items f ON f.id=b.food_id ORDER BY CASE WHEN b.expiry IS NULL THEN 1 ELSE 0 END,b.expiry').all(),
      db.prepare('SELECT a.*,u.display_name AS actor FROM food_activity a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC LIMIT 100').all(),
      db.prepare('SELECT * FROM food_meals WHERE meal_date>=? ORDER BY meal_date LIMIT 60').bind(new Date(Date.now()-86400000).toISOString().slice(0,10)).all(),
      db.prepare("SELECT value FROM food_settings WHERE key='expiry_days'").first()
    ]);
    return json({batches:batches.results,activity:activity.results,meals:meals.results,expiryDays:Number(setting?.value||7)});
  }
  if(path==='/api/food2/settings'&&method==='PUT'){
    const b=await readBody(req),days=Number(b.expiryDays);
    if(!Number.isInteger(days)||days<1||days>90)return fail('Vorwarnzeit muss zwischen 1 und 90 Tagen liegen');
    await db.prepare("INSERT INTO food_settings(key,value) VALUES('expiry_days',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(String(days)).run();return json({ok:true});
  }
  if(path==='/api/food2/batches'&&method==='POST'){
    const b=await readBody(req),id=String(b.foodId||''),qty=Number(b.quantity),expiry=b.expiry?String(b.expiry):null;
    if(!/^[a-zA-Z0-9-]{1,80}$/.test(id)||!Number.isFinite(qty)||qty<=0||qty>100000)return fail('Ungültige Charge');
    if(expiry&&!/^\d{4}-\d{2}-\d{2}$/.test(expiry))return fail('Ungültiges Datum');
    const food=await db.prepare('SELECT * FROM food_items WHERE id=?').bind(id).first();if(!food)return fail('Lebensmittel fehlt',404);
    await db.batch([
      db.prepare('INSERT INTO food_batches(id,food_id,quantity,expiry,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),id,qty,expiry,Date.now()),
      db.prepare('UPDATE food_items SET quantity=quantity+?,updated_at=? WHERE id=?').bind(qty,Date.now(),id),
      db.prepare('INSERT INTO food_activity(id,actor_id,food_id,action,delta,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,id,'hinzugefügt',qty,Date.now())
    ]);return json({ok:true});
  }
  if(path==='/api/food2/consume'&&method==='POST'){
    const b=await readBody(req),id=String(b.foodId||''),qty=Number(b.quantity),kind=b.kind==='discard'?'weggeworfen':'verbraucht';
    if(!/^[a-zA-Z0-9-]{1,80}$/.test(id)||!Number.isFinite(qty)||qty<=0||qty>100000)return fail('Ungültige Menge');
    const food=await db.prepare('SELECT * FROM food_items WHERE id=?').bind(id).first();if(!food)return fail('Lebensmittel fehlt',404);
    const batches=(await db.prepare('SELECT id,quantity FROM food_batches WHERE food_id=? AND quantity>0 ORDER BY CASE WHEN expiry IS NULL THEN 1 ELSE 0 END,expiry,created_at').bind(id).all()).results;
    if(batches.reduce((s,x)=>s+x.quantity,0)+1e-6<qty)return fail('Nicht genügend Bestand',409);
    let left=qty;const statements=[];
    for(const row of batches){if(left<=0)break;const used=Math.min(left,row.quantity);statements.push(db.prepare('UPDATE food_batches SET quantity=quantity-? WHERE id=?').bind(used,row.id));left=Math.round((left-used)*10000)/10000;}
    statements.push(db.prepare('UPDATE food_items SET quantity=quantity-?,updated_at=? WHERE id=?').bind(qty,Date.now(),id));
    statements.push(db.prepare('INSERT INTO food_activity(id,actor_id,food_id,action,delta,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),user.id,id,kind,-qty,Date.now()));
    await db.batch(statements);return json({ok:true});
  }
  if(path==='/api/food2/auto-shopping'&&method==='POST'){
    const rows=(await db.prepare('SELECT * FROM food_items WHERE min_quantity>0 AND quantity<min_quantity LIMIT 300').all()).results;
    let added=0;for(const f of rows){const exists=await db.prepare('SELECT id FROM items WHERE name=? AND shop=? AND done=0 LIMIT 1').bind(f.name,'Migros').first();if(exists)continue;
      const need=Math.max(.01,Math.round((f.min_quantity-f.quantity)*100)/100);
      await db.prepare('INSERT INTO items(id,name,shop,quantity,unit,price,image,url,note,done,created,updated,created_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),f.name,'Migros',need,f.unit,null,f.image||'','','Automatisch aus MOBUWI Food',0,Date.now(),Date.now(),user.id).run();added++;
    }return json({added});
  }
  if(path==='/api/food2/meals'&&method==='POST'){
    const b=await readBody(req),date=String(b.date||''),recipe=String(b.recipe||'').slice(0,80),type=String(b.type||'Abendessen').slice(0,40),portions=Number(b.portions||2);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!recipe||!Number.isInteger(portions)||portions<1||portions>20)return fail('Ungültiger Menüeintrag');
    await db.prepare('INSERT INTO food_meals(id,meal_date,meal_type,recipe_id,portions,created_by) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),date,type,recipe,portions,user.id).run();return json({ok:true},201);
  }
  if(path.startsWith('/api/food2/meals/')&&method==='DELETE'){
    const id=path.slice('/api/food2/meals/'.length);if(!/^[a-zA-Z0-9-]{1,80}$/.test(id))return fail('Ungültige ID');
    await db.prepare('DELETE FROM food_meals WHERE id=?').bind(id).run();return json({ok:true});
  }
  if(path==='/api/food2/barcode'&&method==='GET'){
    const code=String(url.searchParams.get('code')||'');if(!/^\d{8,14}$/.test(code))return fail('Barcode mit 8 bis 14 Ziffern erforderlich');
    let res;try{res=await fetch('https://world.openfoodfacts.org/api/v2/product/'+code+'?fields=product_name,product_name_de,brands,quantity,image_front_url,image_url',{headers:{'User-Agent':'MOBUWI-Food/2.0 (https://mobuwi.party)'},signal:AbortSignal.timeout(12000)})}catch{return fail('Produktdatenbank nicht erreichbar',502)}
    if(!res.ok)return fail('Produktdatenbank momentan nicht erreichbar',502);
    const d=await res.json();if(d.status!==1||!d.product)return fail('Barcode nicht gefunden',404);
    const p=d.product;return json({name:String(p.product_name_de||p.product_name||'').slice(0,150),brand:String(p.brands||'').slice(0,80),pack:String(p.quantity||'').slice(0,80),image:safeUrl(p.image_front_url||p.image_url||''),source:'Open Food Facts'});
  }
