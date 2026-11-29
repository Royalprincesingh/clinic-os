import {readdirSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
let failures=0,count=0;
function scan(dir){
 for(const ent of readdirSync(dir,{withFileTypes:true})){
  const path=resolve(dir,ent.name);
  if(ent.isDirectory()){if(!['node_modules','dist','coverage'].includes(ent.name))scan(path);continue;}
  if(!/\.tsx?$/.test(ent.name)||ent.name.endsWith('.d.ts'))continue;
  count++;
  const source=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,path.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  for(const diagnostic of source.parseDiagnostics??[]){
   const loc=source.getLineAndCharacterOfPosition(diagnostic.start??0);
   console.error(path+':'+(loc.line+1)+': '+ts.flattenDiagnosticMessageText(diagnostic.messageText,' '));failures++;
  }
 }
}
for(const dir of ['backend/src','frontend/src','shared/src','packages'])scan(dir);
console.log('Source syntax check: '+count+' files, '+failures+' errors. This is not a full ESLint ruleset.');
if(failures||!count)process.exitCode=1;
