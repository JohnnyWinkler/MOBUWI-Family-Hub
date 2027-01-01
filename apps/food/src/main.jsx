import BarcodeImport from './BarcodeImport.jsx';
import Food2 from './Food2.jsx';
import {createRoot as createFood2Root} from 'react-dom/client';
import React,{useEffect,useMemo,useState} from 'react';
import{createRoot}from'react-dom/client';
import './style.css';
const locations=['Kühlschrank','Tiefkühler','Vorratsschrank','Keller','Andere'];
const units=['Stk.','Packung','kg','g','l','ml','Flasche','Dose'];
const blank={name:'',quantity:1,unit:'Stk.',location:'Kühlschrank',expiry:'',min_quantity:0,note:'',image:''};
async function api(path,method='GET',body){const res=await fetch('/api'+path,{method,credentials:'same-origin',headers:method==='GET'?{}:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(body||{})});const d=await res.json().catch(()=>({error:'Ungültige Serverantwort'}));if(!res.ok)throw Error(d.error||'Serverfehler');return d}
function status(item){if(!item.expiry)return {text:'Ohne Ablaufdatum',level:'neutral'};const today=new Date();today.setHours(0,0,0,0);const date=new Date(item.expiry+'T00:00:00');const days=Math.round((date-today)/86400000);if(days<0)return{text:'Abgelaufen',level:'danger'};if(days<=3)return{text:`Noch ${days} Tag${days===1?'':'e'}`,level:'warning'};return{text:`Bis ${new Date(item.expiry+'T00:00:00').toLocaleDateString('de-CH')}`,level:'good'}}
function App(){const[user,setUser]=useState(null),[ready,setReady]=useState(false),[login,setLogin]=useState({username:'',password:''}),[items,setItems]=useState([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[modal,setModal]=useState(false),[form,setForm]=useState(blank),[edit,setEdit]=useState(null),[filter,setFilter]=useState('Alle'),[query,setQuery]=useState('');
 async function load(){try{const d=await api('/food/items');setItems(d.items||[])}catch(e){setError(e.message)}}
 useEffect(()=>{api('/me').then(d=>{setUser(d.user);if(!d.user.mustChange)load()}).catch(()=>{}).finally(()=>setReady(true))},[]);
 useEffect(()=>{if(!user||user.mustChange)return;const t=setInterval(()=>{if(!document.hidden)load()},10000);return()=>clearInterval(t)},[user]);
 async function signIn(e){e.preventDefault();setBusy(true);setError('');try{const d=await api('/login','POST',login);setUser(d.user);setLogin({username:'',password:''});if(!d.user.mustChange)await load()}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function action(fn){setBusy(true);setError('');setNotice('');try{await fn();await load()}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function save(e){e.preventDefault();await action(async()=>{await api(edit?'/food/items/'+edit:'/food/items',edit?'PUT':'POST',form);setModal(false);setEdit(null)})}
 const visible=useMemo(()=>items.filter(i=>(filter==='Alle'||i.location===filter)&&i.name.toLocaleLowerCase('de-CH').includes(query.toLocaleLowerCase('de-CH'))),[items,filter,query]);
 const expiring=items.filter(i=>['warning','danger'].includes(status(i).level));const low=items.filter(i=>Number(i.quantity)<=Number(i.min_quantity)&&Number(i.min_quantity)>0);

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

 if(!ready)return <div className="loading">MOBUWI Food lädt …</div>;
 if(!user)return <div className="auth"><form onSubmit={signIn} className="auth-card"><div className="brand-icon">🥑</div><span className="eyebrow">MOROF · BÜRKI · WINKLER</span><h1>Willkommen bei <em>mobuwi food.</em></h1><p>Gemeinsam weniger vergessen, weniger wegwerfen.</p><label>Benutzername<input required value={login.username} onChange={e=>setLogin({...login,username:e.target.value.toLowerCase()})}/></label><label>Passwort<input required type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})}/></label>{error&&<div className="error">{error}</div>}<button className="primary" disabled={busy}>Anmelden</button><a href="https://mobuwi.party">← Zurück zum Family Hub</a></form></div>;
 if(user.mustChange)return <div className="auth"><div className="auth-card"><h2>🔐 Passwortänderung erforderlich</h2><p>Bitte ändere dein Passwort zuerst in MOBUWI Shopping und melde dich danach hier erneut an.</p><a href="https://shopping.mobuwi.party">Zu MOBUWI Shopping →</a></div></div>;
 return <div className="shell"><header><a href="https://mobuwi.party" className="back">← Family Hub</a><div className="brand"><span>🥑</span><div>mobuwi<small>FOOD</small></div></div><div className="account"><span>{user.avatar||'🏡'} {user.name}</span><button onClick={()=>action(async()=>{await api('/logout','POST');setUser(null)})}>Abmelden</button></div></header>
 <main><section className="hero"><div><span className="eyebrow">🏡 EUER GEMEINSAMER VORRAT</span><h1>Alles frisch.<br/><em>Alles im Blick.</em></h1><p>Was ist noch da? Was läuft bald ab? MOBUWI weiss Bescheid.</p><button className="primary" onClick={()=>{setEdit(null);setForm(blank);setModal(true)}}>＋ Lebensmittel erfassen</button></div><div className="hero-emoji" aria-hidden="true">🥬🍎🥛</div></section>
 <section className="stats"><div><b>{items.length}</b><span>Lebensmittel</span></div><div><b>{expiring.length}</b><span>Bald abgelaufen / abgelaufen</span></div><div><b>{low.length}</b><span>Knapp auf Vorrat</span></div></section>
 {error&&<div className="error" role="alert">{error}<button onClick={()=>setError('')}>✕</button></div>}{notice&&<div className="notice">{notice}</div>}
 {expiring.length>0&&<section className="warning-box"><h2>⏰ Bitte bald verbrauchen</h2><p>{expiring.slice(0,5).map(i=>i.name).join(' · ')}{expiring.length>5?' …':''}</p></section>}
 <div className="section-head"><div><span className="eyebrow">INVENTAR</span><h2>Unsere Lebensmittel</h2></div><button onClick={load}>↻ Aktualisieren</button></div><div className="filters"><input placeholder="Lebensmittel suchen …" value={query} onChange={e=>setQuery(e.target.value)}/><select value={filter} onChange={e=>setFilter(e.target.value)}><option>Alle</option>{locations.map(x=><option key={x}>{x}</option>)}</select></div>
 {visible.length===0?<div className="empty">🧺<h3>Hier ist noch Platz!</h3><p>Erfasse euer erstes Lebensmittel.</p></div>:<div className="grid">{visible.map(i=>{const st=status(i);return <article className="card" key={i.id}>{/* MOBUWI_FOOD_IMAGE_V1 */}{i.image?<img className="food-product-image" src={i.image} alt={i.name} loading="lazy" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.style.display="none"}}/>:null}<div className="card-top"><span className="food-icon">{i.location==='Tiefkühler'?'❄️':i.location==='Kühlschrank'?'🥛':'🥫'}</span><span className={'badge '+st.level}>{st.text}</span></div><h3>{i.name}</h3><p>{i.location}</p><div className="stock-controls"><button type="button" aria-label={`Bestand von ${i.name} reduzieren`} disabled={changingStock[i.id]||Number(i.quantity)<=0} onClick={()=>adjustStock(i,-1)}>−</button><strong>{i.quantity} {i.unit}</strong><button type="button" aria-label={`Bestand von ${i.name} erhöhen`} disabled={changingStock[i.id]} onClick={()=>adjustStock(i,1)}>+</button></div>{i.note&&<small>{i.note}</small>}{Number(i.min_quantity)>0&&<small>Mindestbestand: {i.min_quantity} {i.unit}</small>}<div className="card-actions"><button onClick={()=>{setEdit(i.id);setForm({name:i.name,quantity:i.quantity,unit:i.unit,location:i.location,expiry:i.expiry||'',min_quantity:i.min_quantity,note:i.note||'',image:i.image||''});setModal(true)}}>✏️ Bearbeiten</button><button onClick={()=>action(async()=>{const d=await api('/food/to-shopping','POST',{id:i.id,shop:'Migros',quantity:Math.max(1,i.min_quantity||1)});setNotice(d.alreadyExists?'Bereits auf der Migros-Einkaufsliste':'Zur Migros-Einkaufsliste hinzugefügt')})}>🛒 Einkaufsliste</button><button className="delete" onClick={()=>{if(confirm(`${i.name} wirklich löschen?`))action(()=>api('/food/items/'+i.id,'DELETE'))}}>✕</button></div></article>})}</div>}
 <footer>MOBUWI Food · Gemeinsam weniger verschwenden 💚</footer></main>
 {modal&&<div className="overlay"><div className="dialog" role="dialog" aria-modal="true"><div className="dialog-head"><h2>{edit?'Lebensmittel bearbeiten':'Lebensmittel hinzufügen'}</h2><button onClick={()=>setModal(false)}>✕</button></div><form onSubmit={save}>{/* MOBUWI_BARCODE_FORM_V1 */}<BarcodeImport onProduct={(p,code)=>{setForm(f=>({...f,name:p.name||f.name,image:p.image||f.image,note:f.note||([p.brand,p.pack].filter(Boolean).join(' · ').slice(0,200))}));setNotice('Barcode '+code+' erkannt. Bitte Menge, Lagerort und Ablaufdatum prüfen.')}}/><label>Name<input required maxLength={150} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><div className="row"><label>Menge<input required type="number" min="0" step="0.01" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/></label><label>Einheit<select value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})}>{units.map(x=><option key={x}>{x}</option>)}</select></label></div><div className="row"><label>Lagerort<select value={form.location} onChange={e=>setForm({...form,location:e.target.value})}>{locations.map(x=><option key={x}>{x}</option>)}</select></label><label>Ablaufdatum<input type="date" value={form.expiry} onChange={e=>setForm({...form,expiry:e.target.value})}/></label></div><label>Mindestbestand (optional)<input type="number" min="0" step="0.01" value={form.min_quantity} onChange={e=>setForm({...form,min_quantity:e.target.value})}/></label><label>Produktbild-URL (https://)<input type="url" placeholder="https://beispiel.ch/bild.jpg" value={form.image||''} onChange={e=>setForm({...form,image:e.target.value})}/></label><label>Notiz<input maxLength={200} value={form.note} onChange={e=>setForm({...form,note:e.target.value})}/></label><div className="dialog-actions"><button type="button" onClick={()=>setModal(false)}>Abbrechen</button><button className="primary" disabled={busy}>Speichern</button></div></form></div></div>}
 </div>}
createRoot(document.getElementById('root')).render(<App/>);

// MOBUWI_FOOD2_UI: separate extension below the existing Food application
window.addEventListener('DOMContentLoaded',()=>{const el=document.createElement('div');el.id='mobuwi-food2';document.body.appendChild(el);createFood2Root(el).render(<Food2/>);});
