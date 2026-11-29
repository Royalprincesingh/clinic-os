// Run only during an operator-configured maintenance window with all database
// writers stopped. Never stops or starts services, or deletes existing backups.
import {mkdir,open,unlink,stat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {spawn} from 'node:child_process';
const folder=process.env.CLINIC_BACKUP_DIRECTORY;
if(!folder||!folder.startsWith('/'))throw Error('Set CLINIC_BACKUP_DIRECTORY to a protected absolute path');
if(process.env.CLINIC_BACKUP_QUIESCED!=='yes')throw Error('Quiesce ALL app/database writers first; do not set the flag on a live writable system');
const root=resolve(folder);
await mkdir(root,{recursive:true,mode:0o700});
const lockPath=join(root,'.backup.lock');
const lock=await open(lockPath,'wx',0o600);
try{
 const name='clinic-'+new Date().toISOString().replace(/[:.]/g,'-')+'.enc';
 const target=join(root,name);
 const script=new URL('./backup.mjs',import.meta.url);
 const {fileURLToPath}=await import('node:url');
 async function run(mode){await new Promise((ok,bad)=>{const c=spawn(process.execPath,[fileURLToPath(script),mode,target],{stdio:'inherit'});c.once('error',bad);c.once('close',code=>code===0?ok():bad(Error('Backup '+mode+' failed')));});}
 await run('backup');
 await run('verify');
 console.log('Verified encrypted archive: '+name+' ('+(await stat(target)).size+' bytes). Isolated restore verification is still required.');
}finally{await lock.close();await unlink(lockPath);}
