from pathlib import Path
import shutil,sys
root=Path.cwd()
ui=root/'apps/food/src/main.jsx'; css=root/'apps/food/src/style.css'; worker=root/'worker/index.js'
if not all(p.is_file() for p in (ui,css,worker)):
    sys.exit('ABBRUCH: Bitte im Root von MOBUWI-Family-Hub starten. Food-Dateien fehlen.')
a=ui.read_text(encoding='utf-8'); b=worker.read_text(encoding='utf-8'); c=css.read_text(encoding='utf-8')
if 'MOBUWI_FOOD_IMAGE_V1' in a or 'MOBUWI_FOOD_IMAGE_V1' in b:
    sys.exit('ABBRUCH: Bild-Update ist bereits installiert.')
checks=[
 ('UI initial',a,"min_quantity:0,note:''",1),
 ('UI edit',a,"min_quantity:i.min_quantity,note:i.note||''",1),
 ('UI form',a,'<label>Notiz<input',1),
 ('UI card',a,'<div className="card-top">',1),
 ('Worker data',b,"note=String(b.note||'').slice(0,200),expiry=",1),
 ('Worker insert',b,"'INSERT INTO food_items(id,name,quantity,unit,location,expiry,min_quantity,note,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)'",1),
 ('Worker update',b,"'UPDATE food_items SET name=?,quantity=?,unit=?,location=?,expiry=?,min_quantity=?,note=?,updated_at=? WHERE id=?'",1),
]
for name,text,needle,count in checks:
    if text.count(needle)!=count:sys.exit('ABBRUCH: '+name+' passt nicht zum erwarteten Stand. Keine Dateien geändert.')
for p in (ui,css,worker):
    if p.with_suffix(p.suffix+'.before-food-images.bak').exists():sys.exit('ABBRUCH: Backup existiert bereits: '+str(p))
a=a.replace("min_quantity:0,note:''","min_quantity:0,note:'',image:''",1)
a=a.replace("min_quantity:i.min_quantity,note:i.note||''","min_quantity:i.min_quantity,note:i.note||'',image:i.image||''",1)
a=a.replace('<label>Notiz<input', '<label>Produktbild-URL (https://)<input type="url" placeholder="https://beispiel.ch/bild.jpg" value={form.image||\'\'} onChange={e=>setForm({...form,image:e.target.value})}/></label><label>Notiz<input',1)
a=a.replace('<div className="card-top">','{/* MOBUWI_FOOD_IMAGE_V1 */}{i.image?<img className="food-product-image" src={i.image} alt={i.name} loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display="none"}}/>:null}<div className="card-top">',1)
b=b.replace("note=String(b.note||'').slice(0,200),expiry=","note=String(b.note||'').slice(0,200),image=safeUrl(b.image),expiry=",1)
b=b.replace("'INSERT INTO food_items(id,name,quantity,unit,location,expiry,min_quantity,note,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)'","'INSERT INTO food_items(id,name,quantity,unit,location,expiry,min_quantity,note,image,created_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)'",1)
b=b.replace('bind(id,name,quantity,unit,location,expiry,min,note,user.id,Date.now(),Date.now())','bind(id,name,quantity,unit,location,expiry,min,note,image,user.id,Date.now(),Date.now())',1)
b=b.replace("'UPDATE food_items SET name=?,quantity=?,unit=?,location=?,expiry=?,min_quantity=?,note=?,updated_at=? WHERE id=?'","'UPDATE food_items SET name=?,quantity=?,unit=?,location=?,expiry=?,min_quantity=?,note=?,image=?,updated_at=? WHERE id=?'",1)
b=b.replace('bind(name,quantity,unit,location,expiry,min,note,Date.now(),id)','bind(name,quantity,unit,location,expiry,min,note,image,Date.now(),id)',1)
b=b.replace('// MOBUWI_FOOD_V1: authenticated food inventory API.','// MOBUWI_FOOD_V1: authenticated food inventory API.\n  // MOBUWI_FOOD_IMAGE_V1: HTTPS product image URLs.',1)
c+='\n/* MOBUWI Food product image */\n.food-product-image{display:block;width:100%;height:165px;object-fit:contain;background:#f5faf6;border-radius:14px;margin-bottom:8px}\n'
for p in (ui,css,worker):shutil.copy2(p,p.with_suffix(p.suffix+'.before-food-images.bak'))
ui.write_text(a,encoding='utf-8');worker.write_text(b,encoding='utf-8');css.write_text(c,encoding='utf-8')
print('ERFOLG: Bild-URL in MOBUWI Food integriert. Drei Sicherungskopien erstellt.')
print('WICHTIG: Vor Deployment die Datenbankmigration 0005_food_images.sql ausführen.')
