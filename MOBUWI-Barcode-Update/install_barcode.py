from pathlib import Path
import shutil,sys
root=Path.cwd(); src=Path(__file__).resolve().parent
main=root/'apps/food/src/main.jsx'; worker=root/'worker/index.js'
if not main.is_file() or not worker.is_file():sys.exit('ABBRUCH: Bitte im Repository MOBUWI-Family-Hub starten.')
m=main.read_text(encoding='utf-8'); w=worker.read_text(encoding='utf-8')
if 'MOBUWI_BARCODE_FORM_V1' in m:sys.exit('Barcode-Formular ist bereits installiert. Keine Änderung.')
if "path==='/api/food2/barcode'" not in w:sys.exit('ABBRUCH: Barcode-API im Worker fehlt. Keine Änderung.')
needle="<form onSubmit={save}><label>Name"
if m.count(needle)!=1:sys.exit('ABBRUCH: Das aktuelle Food-Formular weicht ab. Keine Änderung.')
shutil.copy2(main,main.with_name('main.jsx.before-barcode.bak'))
shutil.copy2(src/'BarcodeImport.jsx',main.parent/'BarcodeImport.jsx')
m="import BarcodeImport from './BarcodeImport.jsx';\n"+m
replacement="<form onSubmit={save}>{/* MOBUWI_BARCODE_FORM_V1 */}<BarcodeImport onProduct={(p,code)=>{setForm(f=>({...f,name:p.name||f.name,image:p.image||f.image,note:f.note||([p.brand,p.pack].filter(Boolean).join(' · ').slice(0,200))}));setNotice('Barcode '+code+' erkannt. Bitte Menge, Lagerort und Ablaufdatum prüfen.')}}/><label>Name"
m=m.replace(needle,replacement,1)
main.write_text(m,encoding='utf-8')
print('ERFOLG: Barcode-Erfassung in Food-Formular integriert. Worker unverändert. Jetzt npm run build prüfen.')
