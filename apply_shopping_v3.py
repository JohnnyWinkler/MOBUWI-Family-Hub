from pathlib import Path
import shutil,sys

root=Path.cwd()
package=Path(__file__).resolve().parent
worker=root/'worker/index.js'
main=root/'apps/shopping/src/main.jsx'
if not worker.is_file() or not main.is_file():
    sys.exit('FEHLER: Bitte Skript im Root des MOBUWI-Family-Hub-Repositories starten.')
w=worker.read_text(encoding='utf-8')
m=main.read_text(encoding='utf-8')
if 'MOBUWI_SHOPPING_V3' in w or 'ShoppingUpgrade' in m:
    sys.exit('ABBRUCH: Update scheint bereits eingebaut. Keine doppelten Aenderungen.')
anchor="if(path==='/api/me'&&method==='GET')"
if w.count(anchor)!=1:sys.exit('ABBRUCH: API-Anker nicht eindeutig. Keine Aenderungen.')
if 'const user=await session(req,db)' not in w:sys.exit('ABBRUCH: Authentifizierung nicht gefunden.')
if w.count('return json({id},201)')!=1 or w.count('return json({ok:true})}')<2:
    sys.exit('ABBRUCH: Artikel-API weicht ab. Keine Aenderungen.')
if m.count('<div className="hint">')!=1:sys.exit('ABBRUCH: React-Einbaustelle nicht eindeutig.')
# Insert authenticated API endpoints before existing /api/me
extra=(package/'patch/shopping_api.js').read_text(encoding='utf-8')
w=w.replace(anchor,extra+'\n  '+anchor,1)
# Item-create and item-update: record manually entered prices and activity events.
create='return json({id},201)'
record_create="""await db.prepare('INSERT INTO shopping_events(id,actor_id,item_id,message,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,id,`${user.display_name} hat ${name} hinzugefügt.`,Date.now()).run();
  if(price!==null)await db.prepare('INSERT INTO shopping_prices(id,item_name,shop,unit,price,image,url,recorded_at,recorded_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),name,shop,unit,price,image,link,Date.now(),user.id).run();
  return json({id},201)"""
w=w.replace(create,record_create,1)
update_anchor=".bind(name,shop,quantity,unit,price,image,link,note,done,Date.now(),id).run();return json({ok:true})"
if w.count(update_anchor)!=1:sys.exit('ABBRUCH: Update-Anker nicht gefunden; keine Dateien geschrieben.')
update_new=""".bind(name,shop,quantity,unit,price,image,link,note,done,Date.now(),id).run();
  await db.prepare('INSERT INTO shopping_events(id,actor_id,item_id,message,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,id,`${user.display_name} hat ${name} aktualisiert${done?' (erledigt)':''}.`,Date.now()).run();
  if(price!==null)await db.prepare('INSERT INTO shopping_prices(id,item_name,shop,unit,price,image,url,recorded_at,recorded_by) VALUES(?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),name,shop,unit,price,image,link,Date.now(),user.id).run();
  return json({ok:true})"""
w=w.replace(update_anchor,update_new,1)
# Delete: clean assignments explicitly, log event without depending on deleted item.
delete_anchor="if(method==='DELETE'){await db.prepare('DELETE FROM items WHERE id=?').bind(id).run();return json({ok:true})}"
if w.count(delete_anchor)!=1:sys.exit('ABBRUCH: Delete-Anker nicht gefunden; keine Dateien geschrieben.')
w=w.replace(delete_anchor,"""if(method==='DELETE'){
    const old=await db.prepare('SELECT name FROM items WHERE id=?').bind(id).first();
    await db.prepare('DELETE FROM shopping_assignments WHERE item_id=?').bind(id).run();
    await db.prepare('DELETE FROM items WHERE id=?').bind(id).run();
    if(old)await db.prepare('INSERT INTO shopping_events(id,actor_id,item_id,message,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),user.id,null,`${user.display_name} hat ${old.name} gelöscht.`,Date.now()).run();
    return json({ok:true})}""",1)
# Main UI component import and insertion.
m="import ShoppingUpgrade from './components/ShoppingUpgrade.jsx';\n"+m
m=m.replace('<div className="hint">','<ShoppingUpgrade items={items} shops={shops} people={people} user={user} api={api} reload={load}/><div className="hint">',1)
# All checks passed. Back up before writing.
for target in (worker,main):
    backup=target.with_suffix(target.suffix+'.before-shopping-v3.bak')
    if backup.exists():sys.exit(f'ABBRUCH: Backup existiert bereits: {backup}')
for target in (worker,main):shutil.copy2(target,target.with_suffix(target.suffix+'.before-shopping-v3.bak'))
worker.write_text(w,encoding='utf-8');main.write_text(m,encoding='utf-8')
for filename in ('ShoppingUpgrade.jsx','ShoppingUpgrade.css'):
    dst=root/'apps/shopping/src/components'/filename
    dst.parent.mkdir(parents=True,exist_ok=True)
    if dst.exists():sys.exit('ABBRUCH: UI-Komponente existiert bereits; Backup-Dateien pruefen.')
    shutil.copy2(package/'apps/shopping/src/components'/filename,dst)
dst=root/'migrations/0003_shopping_v3.sql';dst.parent.mkdir(parents=True,exist_ok=True)
if dst.exists():sys.exit('ABBRUCH: Migration existiert bereits; bitte pruefen.')
shutil.copy2(package/'migrations/0003_shopping_v3.sql',dst)
print('ERFOLG: Code und Migration eingebaut. Backup-Dateien vorhanden.')
print('WICHTIG: Zuerst Datenbank sichern, dann Migration ausfuehren, dann Build testen, erst danach deployen.')
