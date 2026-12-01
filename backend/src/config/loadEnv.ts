import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
const here=path.dirname(fileURLToPath(import.meta.url));
const candidates=[path.resolve(here,'../../.env'),path.resolve(here,'../../../.env')];
// Shell environment wins, backend/.env overrides root defaults.
for(const file of [...new Set(candidates)])if(fs.existsSync(file))dotenv.config({path:file,override:false});
