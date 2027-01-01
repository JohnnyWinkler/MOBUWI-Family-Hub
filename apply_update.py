#!/usr/bin/env python3
"""Run in the root of existing MOBUWI-Family-Hub repository. Makes backups and applies v2 patch."""
from pathlib import Path
import shutil,sys
root=Path.cwd()
source=Path(__file__).resolve().parent
worker=root/'worker/index.js'
frontend=root/'apps/shopping/src/main.jsx'
if not worker.exists() or not frontend.exists():
    sys.exit('FEHLER: Bitte im Root von MOBUWI-Family-Hub ausfuehren (worker/index.js und apps/shopping/src/main.jsx erforderlich).')
w=worker.read_text();f=frontend.read_text()
if 'MOBUWI_USER_MGMT_V2' in w: sys.exit('Update ist bereits installiert.')
checks=[('backend session', 'const user=await session(req,db);if(!user)return fail(\'Bitte anmelden\',401);' in w),('backend publicUser', 'const publicUser=u=>' in w),('backend login', "if(!user||hashed!==user.password_hash)" in w),('frontend users modal', '{usersModal&&' in f),('frontend profile modal', '{profileModal&&' in f),('frontend end', "createRoot(document.getElementById('root'))" in f),('dashboard anchor', 'return <div className="app"><div className="container"><header>' in f),('frontend avatar', '<span className="avatar">{user.avatar}</span>' in f),('backend JSON check', "if(!req.headers.get('content-type')?.startsWith('application/json'))return fail('JSON erforderlich',415)" in w)]
failed=[name for name,ok in checks if not ok]
if failed:sys.exit('FEHLER: Version weicht vom erwarteten Stand ab: '+', '.join(failed)+'; keine Dateien geaendert.')
# Backups
shutil.copy2(worker,worker.with_suffix('.js.before-user-management'))
shutil.copy2(frontend,frontend.with_suffix('.jsx.before-user-management'))
# Worker
w=w.replace('const publicUser=u=>({id:u.id,username:u.username,name:u.display_name,avatar:u.avatar,role:u.role});',"const publicUser=u=>({id:u.id,username:u.username,name:u.display_name,avatar:u.avatar,avatarKey:u.avatar_key||null,role:u.role,mustChange:!!u.must_change_password});")
w=w.replace("if(!user||hashed!==user.password_hash)","if(!user||user.disabled||hashed!==user.password_hash)")
w=w.replace("if(method!=='GET'){const origin", "if(method!=='GET'){const origin")
w=w.replace("if(!req.headers.get('content-type')?.startsWith('application/json'))return fail('JSON erforderlich',415)","if(path!=='/api/avatar'&&!req.headers.get('content-type')?.startsWith('application/json'))return fail('JSON erforderlich',415)")
w=w.replace("const user=await session(req,db);if(!user)return fail('Bitte anmelden',401);","const user=await session(req,db);if(!user||user.disabled)return fail('Bitte anmelden',401);")
w=w.replace("const user=await session(req,db);if(!user||user.disabled)return fail('Bitte anmelden',401);", "const user=await session(req,db);if(!user||user.disabled)return fail('Bitte anmelden',401);\n// MOBUWI_USER_MGMT_V2\n"+ (source/'patches/backend.js').read_text())
# New users start with forced password change
w=w.replace("'member',salt,await passwordHash(b.password,salt),Date.now()).run();return json({ok:true},201)","'member',salt,await passwordHash(b.password,salt),Date.now()).run();await db.prepare('UPDATE users SET must_change_password=1 WHERE id=?').bind(id).run();return json({ok:true},201)")
worker.write_text(w)
# Frontend: import and replace two existing modal blocks
f="import {UsersPanel,ProfilePanel,PasswordGate} from './Management.jsx';\n"+f
start=f.index('{usersModal&&')
profile=f.index('{profileModal&&',start)
end=f.index("createRoot(document.getElementById('root'))",profile)
# retain outer App closing tail from original: old block ends with </div>}\n before createRoot
f=f[:start]+'''{usersModal&&<UsersPanel api={api} user={user} close={()=>setUsersModal(false)}/>}
{profileModal&&<ProfilePanel api={api} user={user} close={()=>setProfileModal(false)} onUpdated={async()=>{const d=await api('/me');setUser(d.user);await load()}}/>}
</div>}
'''+f[end:]
# Gate is evaluated after login screen but before authenticated dashboard
needle='return <div className="app"><div className="container"><header>'
if needle not in f:sys.exit('FEHLER: Dashboard-Anker fehlt; Backups angelegt, bitte wiederherstellen.')
f=f.replace(needle,"if(user.mustChange)return <PasswordGate api={api} onDone={async()=>{const d=await api('/me');setUser(d.user)}}/>;\n"+needle,1)
# Show image instead of emoji in account header
f=f.replace('<span className="avatar">{user.avatar}</span>', '<span className="avatar">{user.avatarKey?<img src={"/api/avatar/"+user.id+"?v="+encodeURIComponent(user.avatarKey)} alt="Profilbild" style={{width:"100%",height:"100%",borderRadius:"50%",objectFit:"cover"}}/>:user.avatar}</span>',1)
frontend.write_text(f)
shutil.copy2(source/'patches/Management.jsx',root/'apps/shopping/src/Management.jsx')
shutil.copy2(source/'patches/management.css',root/'apps/shopping/src/management.css')
(root/'migrations').mkdir(exist_ok=True)
shutil.copy2(source/'migrations/0002_user_management.sql',root/'migrations/0002_user_management.sql')
print('FERTIG: Dateien angepasst; Backups *.before-user-management vorhanden. D1 Migration und R2 Binding vor Deploy einrichten.')
