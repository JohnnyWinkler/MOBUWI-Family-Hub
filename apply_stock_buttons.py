from pathlib import Path
import shutil,sys
p=Path.cwd()/'apps/food/src/main.jsx'
css=Path.cwd()/'apps/food/src/style.css'
if not p.is_file() or not css.is_file():sys.exit('ABBRUCH: Bitte im MOBUWI-Family-Hub Hauptordner starten.')
s=p.read_text(encoding='utf-8');style=css.read_text(encoding='utf-8')
if 'MOBUWI_STOCK_BUTTONS_V1' in s:sys.exit('ABBRUCH: Bereits installiert.')
needle='<strong>{i.quantity} {i.unit}</strong>'
if s.count(needle)!=1 or 'async function action(fn)' not in s:sys.exit('ABBRUCH: Food-Code weicht vom erwarteten Stand ab. Keine Änderung.')
function="""
 // MOBUWI_STOCK_BUTTONS_V1
 const [changingStock,setChangingStock]=useState({});
 async function adjustStock(item,delta){
   if(changingStock[item.id])return;
   const current=Number(item.quantity);
   const next=Math.round((current+delta)*100)/100;
   if(!Number.isFinite(next)||next<0||next>100000)return;
   setChangingStock(x=>({...x,[item.id]:true}));
   setError('');
   try{
     await api('/food/items/'+item.id,'PUT',{
       name:item.name,quantity:next,unit:item.unit,location:item.location,
       expiry:item.expiry||'',min_quantity:item.min_quantity,note:item.note||'',image:item.image||''
     });
     await load();
   }catch(e){setError(e.message)}
   finally{setChangingStock(x=>({...x,[item.id]:false}))}
 }
"""
# Hooks need to be within App component, before early conditional returns.
anchor=' if(!ready)return '
if s.count(anchor)!=1:sys.exit('ABBRUCH: Einbaustelle für Funktion fehlt.')
s=s.replace(anchor,function+'\n'+anchor,1)
replacement='''<div className="stock-controls"><button type="button" aria-label={`Bestand von ${i.name} reduzieren`} disabled={changingStock[i.id]||Number(i.quantity)<=0} onClick={()=>adjustStock(i,-1)}>−</button><strong>{i.quantity} {i.unit}</strong><button type="button" aria-label={`Bestand von ${i.name} erhöhen`} disabled={changingStock[i.id]} onClick={()=>adjustStock(i,1)}>+</button></div>'''
s=s.replace(needle,replacement,1)
style+='''\n/* MOBUWI Food Bestand */\n.stock-controls{display:flex;align-items:center;gap:12px;margin:5px 0}.stock-controls strong{font-size:22px;min-width:70px;text-align:center}.stock-controls button{width:38px;height:38px;border:1px solid #b9dbc7;border-radius:12px;background:#e4f5e9;color:#176943;font-size:24px;font-weight:700;display:grid;place-items:center}.stock-controls button:disabled{opacity:.4;cursor:not-allowed}.stock-controls button:focus-visible{outline:3px solid #69b58c;outline-offset:2px}\n'''
for f in (p,css):
 bak=f.with_suffix(f.suffix+'.before-stock-buttons.bak')
 if bak.exists():sys.exit('ABBRUCH: Backup existiert bereits: '+str(bak))
for f in (p,css):shutil.copy2(f,f.with_suffix(f.suffix+'.before-stock-buttons.bak'))
p.write_text(s,encoding='utf-8');css.write_text(style,encoding='utf-8')
print('ERFOLG: Plus-/Minus-Buttons in MOBUWI Food ergänzt.')
print('Als Nächstes npm run build ausführen. Keine Datenbankmigration nötig.')
