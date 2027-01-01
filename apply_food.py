from pathlib import Path
import shutil,sys
root=Path.cwd();pkg=Path(__file__).resolve().parent
worker=root/'worker/index.js'; build=root/'scripts/build-all.mjs';food=root/'apps/food'
if not worker.exists() or not build.exists():sys.exit('FEHLER: Im Root des bestehenden MOBUWI-Family-Hub-Repositories starten.')
w=worker.read_text(encoding='utf-8');b=build.read_text(encoding='utf-8')
if 'MOBUWI_FOOD_V1' in w or "'apps/food'" in b or food.exists():sys.exit('ABBRUCH: Food scheint bereits installiert oder Ordner vorhanden.')
checks=[("if(path==='/api/me'&&method==='GET')",1), ("['shopping.mobuwi.party','shopping']",1), ("host!=='shopping.mobuwi.party'",1)]
for s,n in checks:
 if w.count(s)!=n:sys.exit('ABBRUCH: Worker unterscheidet sich vom bekannten Stand bei: '+s)
anchor="run(['build','apps/shopping','--base','/shopping/','--outDir','../../dist/shopping']);"
if b.count(anchor)!=1:sys.exit('ABBRUCH: Build-Skript weicht vom bekannten Stand ab.')
# Prepare all edits before touching disk.
extra=(pkg/'patch/food_api.js').read_text(encoding='utf-8')
w=w.replace("if(path==='/api/me'&&method==='GET')",extra+"\n  if(path==='/api/me'&&method==='GET')",1)
w=w.replace("host!=='shopping.mobuwi.party'","host!=='shopping.mobuwi.party'&&host!=='food.mobuwi.party'",1)
w=w.replace("['shopping.mobuwi.party','shopping']","['shopping.mobuwi.party','shopping'],['food.mobuwi.party','food']",1)
b=b.replace(anchor,anchor+"\nrun(['build','apps/food','--base','/food/','--outDir','../../dist/food']);",1)
for f in (worker,build):
 if f.with_suffix(f.suffix+'.before-food.bak').exists():sys.exit('ABBRUCH: Food-Backup existiert bereits.')
for f in (worker,build):shutil.copy2(f,f.with_suffix(f.suffix+'.before-food.bak'))
worker.write_text(w,encoding='utf-8');build.write_text(b,encoding='utf-8')
shutil.copytree(pkg/'apps/food',food)
dst=root/'migrations/0004_food.sql';dst.parent.mkdir(parents=True,exist_ok=True)
if dst.exists():sys.exit('FEHLER: Migration existiert bereits. Bitte pruefen.')
shutil.copy2(pkg/'migrations/0004_food.sql',dst)
print('ERFOLG: Food-App, Worker-Routing, API und Build-Skript vorbereitet.')
print('WICHTIG: D1-Backup und Migration vor Deployment. Danach npm run build pruefen.')
