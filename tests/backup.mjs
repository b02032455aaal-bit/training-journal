import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {backup} from '../app/backup.ts';
import {restore} from '../scripts/restore-backup.mjs';
const db=new DatabaseSync(':memory:'), arc=new DatabaseSync(':memory:');
function binding(sqlite){
  return {prepare(sql){
    const stmt=sqlite.prepare(sql);
    let args=[];
    return {bind(...values){args=values;return this},run:()=>stmt.run(...args),all:()=>({results:stmt.all(...args)}),
      first:key=>{const row=stmt.get(...args);return key?row?.[key]:row}};
  },batch:ops=>ops.map(op=>op.all())};
}
const env={DB:binding(db),ARCHIVE:binding(arc)};
db.exec(readFileSync('drizzle/0000_inbody.sql','utf8'));
db.exec(readFileSync('app/workouts.ts','utf8').split('const schema = `')[1].split('`')[0]);
const start=Date.parse('2026-12-12T17:59:59Z');
await assert.rejects(backup(env,start));
db.exec("INSERT INTO inbody_changes VALUES('owner-v1','1','[]'),('owner-v1','2',NULL)");
db.prepare('INSERT INTO workout_records VALUES(?,?,?,?)').run('owner-v1','local-a',JSON.stringify({name:"脚 ' & 走"}),3);
for(let i=0;i<32;i++)await backup(env,start+i*86400000);
await backup(env,start+31*86400000);
const rows=arc.prepare('SELECT * FROM snapshots ORDER BY day').all();
assert.equal(rows.length,30);
assert.equal(rows[0].day,'2026-12-14');
const restored=new DatabaseSync(':memory:');
restored.exec(restore(rows[0]));
for(const name of ['inbody_changes','workout_records']){
 const query='SELECT * FROM '+name;
 assert.deepEqual(restored.prepare(query).all(),db.prepare(query).all());
}
assert.throws(()=>restore({...rows[0],data:'bad'}));
console.log('PASS JST boundary, retention, repeat run, checksum, restore, tombstones');
