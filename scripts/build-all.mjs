import {spawnSync} from 'node:child_process';
import {rmSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const root=process.cwd();
rmSync(resolve(root,'dist'),{recursive:true,force:true});
mkdirSync(resolve(root,'dist'),{recursive:true});
const vite=resolve(root,'node_modules/vite/bin/vite.js');
function run(args){const p=spawnSync(process.execPath,[vite,...args],{cwd:root,stdio:'inherit'});if(p.status!==0)process.exit(p.status||1)}
run(['build','--base','/hub/','--outDir','dist/hub']);
run(['build','apps/shopping','--base','/shopping/','--outDir','../../dist/shopping']);
run(['build','apps/food','--base','/food/','--outDir','../../dist/food']);
