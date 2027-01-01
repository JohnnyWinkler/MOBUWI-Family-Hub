import React,{useEffect,useMemo,useState} from 'react';
import './ShoppingUpgrade.css';
const cash=n=>new Intl.NumberFormat('de-CH',{style:'currency',currency:'CHF'}).format(Number(n)||0);
export default function ShoppingUpgrade({items=[],shops=[],people=[],api,reload}){
 const [tab,setTab]=useState('trip'),[store,setStore]=useState('Alle'),[term,setTerm]=useState(''),[error,setError]=useState(''),[catalog,setCatalog]=useState([]),[assign,setAssign]=useState({}),[events,setEvents]=useState([]),[history,setHistory]=useState({shops:[],months:[]}),[busy,setBusy]=useState(false);
 useEffect(()=>{api('/shopping/assignments').then(d=>setAssign(Object.fromEntries((d.assignments||[]).map(a=>[a.itemId,a.userId||''])))).catch(()=>{})},[items.length]);
 const pending=items.filter(i=>!i.done&&(store==='Alle'||i.shop===store));
 const totalStore=items.filter(i=>store==='Alle'||i.shop===store);
 const done=totalStore.length-pending.length,pct=totalStore.length?Math.round(done/totalStore.length*100):100;
 const sums=useMemo(()=>Object.entries(items.reduce((a,i)=>{a[i.shop]=(a[i.shop]||0)+(Number(i.price)||0)*Number(i.quantity||0);return a},{})),[items]);
 async function run(fn){setError('');setBusy(true);try{await fn()}catch(e){setError(e.message)}finally{setBusy(false)}}
 async function update(i){await run(async()=>{await api('/items/'+i.id,'PUT',{...i,done:true});await reload?.()})}
 async function search(){await run(async()=>{const d=await api('/catalog/search?q='+encodeURIComponent(term));setCatalog(d.products||[])})}
 async function assignment(i,userId){await run(async()=>{await api('/shopping/assign','POST',{itemId:i.id,userId:userId||null});setAssign(x=>({...x,[i.id]:userId}));await reload?.()})}
 async function activity(){await run(async()=>{const d=await api('/shopping/events');setEvents(d.events||[])})}
 async function stats(){await run(async()=>{const d=await api('/shopping/stats');setHistory(d)})}
 return <section className="msu"><div className="msu-tabs">{[['trip','🛒 Einkaufsmodus'],['search','🔎 Produktsuche & Vergleich'],['assign','👥 Wer kauft was?'],['events','🔔 Aktivitäten'],['stats','📊 Statistiken']].map(([id,title])=><button key={id} className={tab===id?'active':''} onClick={()=>{setTab(id);if(id==='events')activity();if(id==='stats')stats()}}>{title}</button>)}</div>
 {error&&<p className="msu-alert" role="alert">{error}</p>}
 {tab==='trip'&&<><h3>Einkaufsmodus</h3><label>Geschäft: <select value={store} onChange={e=>setStore(e.target.value)}><option>Alle</option>{shops.map(s=><option key={s}>{s}</option>)}</select></label><p>{done} von {totalStore.length} erledigt · {pct}%</p><progress max="100" value={pct}/>{pending.length?pending.map(i=><button disabled={busy} className="msu-item" key={i.id} onClick={()=>update(i)}><span>◯</span><b>{i.name}</b><small>{i.quantity} {i.unit} · {i.shop}</small><strong>{i.price===''?'Preis offen':cash(i.price*i.quantity)}</strong></button>):<p>Alles erledigt! 🎉</p>}</>}
 {tab==='search'&&<><h3>Produktsuche & Preisvergleich</h3><div className="msu-search"><input value={term} onChange={e=>setTerm(e.target.value)} placeholder="z.B. Milch" onKeyDown={e=>e.key==='Enter'&&search()}/><button disabled={busy||term.trim().length<2} onClick={search}>Suchen</button></div><p className="msu-muted">Verglichen werden zuletzt gespeicherte Produktpreise aus MOBUWI, keine aktuellen Händlerpreise.</p>{catalog.map((p,i)=><div className="msu-item" key={i}>{p.image&&<img src={p.image} alt="" width="40" height="40"/>}<b>{p.name}</b><small>{p.shop} · {p.unit} · {new Date(p.fetchedAt).toLocaleDateString('de-CH')}</small><strong>{cash(p.price)}</strong></div>)}</>}
 {tab==='assign'&&<><h3>Wer übernimmt den Einkauf?</h3>{items.filter(i=>!i.done).map(i=><div className="msu-item" key={i.id}><b>{i.name}</b><small>{i.shop}</small><select disabled={busy} value={assign[i.id]||''} onChange={e=>assignment(i,e.target.value)}><option value="">Noch offen</option>{people.map(p=><option value={p.id} key={p.id}>{p.name||p.username}</option>)}</select></div>)}</>}
 {tab==='events'&&<><h3>Aktivitäten</h3><button onClick={activity}>Aktualisieren</button>{events.length?events.map(e=><p key={e.id}>{e.message} <small>{new Date(e.createdAt).toLocaleString('de-CH')}</small></p>):<p>Noch keine Ereignisse.</p>}<p className="msu-muted">In-App-Aktivitäten, keine Push-Nachrichten bei geschlossener App.</p></>}
 {tab==='stats'&&<><h3>Statistiken</h3><p>Aktueller Listenwert: <b>{cash(sums.reduce((s,x)=>s+x[1],0))}</b></p>{sums.map(([s,v])=><div className="msu-item" key={s}><b>{s}</b><strong>{cash(v)}</strong></div>)}<h4>Erfasste Einzelpreise (letzte 90 Tage)</h4>{(history.months||[]).map(x=><div className="msu-item" key={x.month}><b>{x.month}</b><small>{x.entries} Einträge</small><strong>{cash(x.total)}</strong></div>)}<p className="msu-muted">Diese Werte sind keine tatsächlichen Kassenausgaben. Für echte Monatsausgaben wäre eine Kassenbon-/Einkaufshistorie nötig.</p></>}
 </section>
}
