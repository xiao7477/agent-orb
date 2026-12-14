import { mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
await mkdir('release',{recursive:true});
const r=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['pack','--pack-destination','release'],{stdio:'inherit'});
process.exit(r.status??1);
