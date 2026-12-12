// Node 22.13+. Only writes a new file, never connects to production.
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export function restore(row){
  if(!row || createHash('sha256').update(row.data).digest('hex')!==row.sha256)throw Error('Invalid backup checksum');
  const data=JSON.parse(row.data);
  if(data.version!==1)throw Error('Unsupported backup format');
  const db=new DatabaseSync(':memory:');
  const sql=[];
  const quote=value=>value===null?'NULL':typeof value==='number'?String(value):"'"+value.replaceAll("'","''")+"'";
  for(const [i,name] of ['inbody_changes','workout_records'].entries()){
    const schema=data.schema[i];
    if(schema.name!==name || !schema.sql.startsWith('CREATE TABLE '+name))throw Error('Unexpected schema');
    const ddl=schema.sql+';';
    db.exec(ddl);
    sql.push(ddl);
    const cols=db.prepare('PRAGMA table_info('+name+')').all().map(x=>x.name);
    for(const record of data[name]){
      const stmt='INSERT INTO '+name+' VALUES('+cols.map(k=>quote(record[k])).join(',')+');';
      db.exec(stmt);
      sql.push(stmt);
    }
    const {n}=db.prepare('SELECT COUNT(payload) n FROM '+name).get();
    if(n!==[row.inbody,row.workouts][i])throw Error('Row count mismatch');
  }
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Integrity error');
  db.close();
  return sql.join('\n')+'\n';
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [source,target]=process.argv.slice(2);
  const row=JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,''))[0].results[0];
  writeFileSync(target,restore(row),{flag:'wx',mode:0o600});
  console.log('Verified',row.day,row.inbody,row.workouts);
}
