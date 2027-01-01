from pathlib import Path
import shutil,sys
root=Path.cwd(); source=Path(__file__).resolve().parent
worker=root/'worker/index.js'; main=root/'apps/food/src/main.jsx'; target=root/'apps/food/src'
if not worker.is_file() or not main.is_file():sys.exit('ABBRUCH: Bitte im MOBUWI-Family-Hub-Repository starten.')
w=worker.read_text(encoding='utf-8');m=main.read_text(encoding='utf-8')
if 'MOBUWI_FOOD2_V1' in w or 'MOBUWI_FOOD2_UI' in m:sys.exit('ABBRUCH: Food 2.0 bereits teilweise vorhanden. Bitte nicht doppelt installieren.')
marker="if(path==='/api/me'&&method==='GET')"
if w.count(marker)!=1:sys.exit('ABBRUCH: Erwartete Worker-Struktur nicht gefunden. Nichts verändert.')
if 'createRoot' not in m:sys.exit('ABBRUCH: React-Einstiegspunkt nicht erkannt. Nichts verändert.')
for f in [worker,main]:shutil.copy2(f,f.with_name(f.name+'.before-food2.bak'))
shutil.copy2(source/'apps/food/src/Food2.jsx',target/'Food2.jsx')
shutil.copy2(source/'apps/food/src/food2.css',target/'food2.css')
(root/'migrations').mkdir(exist_ok=True)
shutil.copy2(source/'migrations/0006_food2.sql',root/'migrations/0006_food2.sql')
w=w.replace(marker,(source/'patch/food2_api.js').read_text(encoding='utf-8')+'\n  '+marker,1)
worker.write_text(w,encoding='utf-8')
m="import Food2 from './Food2.jsx';\nimport {createRoot as createFood2Root} from 'react-dom/client';\n"+m+"\n// MOBUWI_FOOD2_UI: separate extension below the existing Food application\nwindow.addEventListener('DOMContentLoaded',()=>{const el=document.createElement('div');el.id='mobuwi-food2';document.body.appendChild(el);createFood2Root(el).render(<Food2/>);});\n"
main.write_text(m,encoding='utf-8')
print('Food 2.0 Dateien eingebaut. Noch NICHT deployen. README lesen und Build testen.')
