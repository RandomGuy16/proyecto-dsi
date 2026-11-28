import {readFile,writeFile,readdir} from 'node:fs/promises';
const root=new URL('../../supabase/',import.meta.url);
const files=(await readdir(new URL('migrations/',root))).filter(f=>f.endsWith('.sql')).sort();
const migrations=await Promise.all(files.map(f=>readFile(new URL(`migrations/${f}`,root),'utf8')));
const seed=await readFile(new URL('seed.sql',root),'utf8');
await writeFile(new URL('setup.sql',root),'-- Generado con colombina-api/scripts/build-sql.mjs. Ejecutar UNA VEZ en Supabase nuevo.\n'+migrations.join('\n')+'\n'+seed);
console.log('supabase/setup.sql actualizado');
