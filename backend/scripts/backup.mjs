import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {mkdtemp,writeFile,readFile,rm,rename,stat,open} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {tmpdir} from 'node:os';
import {join,resolve,dirname} from 'node:path';

const [mode,file]=process.argv.slice(2);
if(!['backup','verify','restore-test'].includes(mode)||!file)throw Error('Usage: node backend/scripts/backup.mjs backup|verify|restore-test <encrypted-file>');
const rawKey=process.env.CLINIC_BACKUP_KEY_HEX??'';
if(!/^[a-fA-F0-9]{64}$/.test(rawKey))throw Error('Set a private 32-byte CLINIC_BACKUP_KEY_HEX; retain it separately from backups.');
const key=Buffer.from(rawKey,'hex');
const magic=Buffer.from('CLINICBACKUP1');
const path=resolve(file);
const folder=await mkdtemp(join(tmpdir(),'clinic-backup-'));
const archive=join(folder,'archive.gz');
const configPath=join(folder,'mongo.yml');
async function config(uri){
 if(!uri||!/^mongodb(?:\+srv)?:\/\//.test(uri))throw Error('Provide an explicit MongoDB URI');
 // Keep credentials out of shell arguments and console logs.
 await writeFile(configPath,'uri: '+JSON.stringify(uri)+'\n',{mode:0o600});
}
async function run(command,args){
 await new Promise((ok,bad)=>{
  const child=spawn(command,args,{stdio:['ignore','ignore','ignore']});
  child.once('error',bad);
  child.once('close',code=>code===0?ok():bad(Error(command+' failed (exit '+code+'); verify database tools and configuration.')));
 });
}
async function decrypt(){
 const h=await open(path,'r');let header,tag,size;
 try{
  size=(await h.stat()).size;
  if(size<magic.length+12+16+1)throw Error('Invalid backup file');
  header=Buffer.alloc(magic.length+12);
  tag=Buffer.alloc(16);
  await h.read(header,0,header.length,0);
  await h.read(tag,0,16,size-16);
 }finally{await h.close();}
 if(!header.subarray(0,magic.length).equals(magic))throw Error('Invalid backup header');
 const d=createDecipheriv('aes-256-gcm',key,header.subarray(magic.length));d.setAAD(magic);d.setAuthTag(tag);
 await pipeline(createReadStream(path,{start:header.length,end:size-17}),d,createWriteStream(archive,{mode:0o600,flags:'wx'}));
}
try{
 if(mode==='backup'){
  if(process.env.CLINIC_BACKUP_QUIESCED!=='yes')throw Error('Stop application writes first, then set CLINIC_BACKUP_QUIESCED=yes. This is a scoped logical dump, not a replica-set point-in-time snapshot.');
  const uri=process.env.CLINIC_BACKUP_MONGODB_URI??'';
  const db=process.env.CLINIC_BACKUP_DB??'';
  if(!/^[a-zA-Z0-9_-]+$/.test(db)||['admin','local','config'].includes(db))throw Error('Set CLINIC_BACKUP_DB to the explicit application database.');
  await config(uri);
  await run('mongodump',['--config='+configPath,'--db='+db,'--gzip','--archive='+archive]);
  if((await stat(archive)).size===0)throw Error('Empty backup');
  const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,nonce);cipher.setAAD(magic);
  const part=join(dirname(path),'.'+randomBytes(12).toString('hex')+'.partial');
  try{
   await writeFile(part,Buffer.concat([magic,nonce]),{mode:0o600,flag:'wx'});
   await pipeline(createReadStream(archive),cipher,createWriteStream(part,{flags:'a'}));
   await writeFile(part,cipher.getAuthTag(),{flag:'a'});
   // Do not overwrite an existing backup.
   const {link}=await import('node:fs/promises');await link(part,path);
   console.log('Encrypted database archive created. Run verify and isolated restore before relying on it.');
  }finally{await rm(part,{force:true});}
 }else{
  await decrypt();console.log('Backup authentication and decryption verified.');
  if(mode==='restore-test'){
   const uri=process.env.CLINIC_RESTORE_TEST_URI??'';
   const match=/^mongodb:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\/(clinic_restore_test_[a-zA-Z0-9_-]+)(?:\?.*)?$/.exec(uri);
   const source=process.env.CLINIC_BACKUP_DB??'';
   if(!match||!source||!/^[a-zA-Z0-9_-]+$/.test(source)||source===match[1]||process.env.CLINIC_RESTORE_CONFIRM!==match[1])throw Error('Restore only to an explicitly confirmed local clinic_restore_test_* database; provide original CLINIC_BACKUP_DB.');
   await config(uri);
   await run('mongorestore',['--config='+configPath,'--gzip','--archive='+archive,'--nsInclude='+source+'.*','--nsFrom='+source+'.*','--nsTo='+match[1]+'.*','--stopOnError']);
   console.log('Isolated restore command succeeded; compare document counts and application workflows before production recovery.');
  }
 }
}finally{await rm(folder,{recursive:true,force:true});}
