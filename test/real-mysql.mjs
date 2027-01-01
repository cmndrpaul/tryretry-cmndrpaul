// Usage: node test/real-mysql.mjs <course> [part] [parts], or `programs` to write test/mysql-programs.json again. It needs a MySQL 8 server without a password, on the socket in MYSQL_SOCKET.
// Runs every example and model answer of a MySQL course on a real MySQL 8 and compares it with the app's engine.
import { spawnSync } from 'node:child_process'
const SOCKET=process.env.MYSQL_SOCKET ?? '/var/tmp/tr-my/s', root=process.cwd(), {readCourse}=await import(root+'/src/content/all.ts'), {runMysql}=await import(root+'/src/engine/mysql.ts'), {parsers}=await import(root+'/src/engine/run.ts'), {dbOf}=await import(root+'/src/content/dbs.ts')
const { createRequire } = await import('node:module'); const { PGlite }=await import(createRequire(root+'/x.js').resolve('@electric-sql/pglite').replace(/\.cjs$/,'.js'))
const id=process.argv[2], part=+(process.argv[3]??0), of=+(process.argv[4]??1), db=await PGlite.create({parsers}), name=`c_${id.replace('-','_')}_${part}`
/** One script on the real server, in a new empty database. The mysql program itself reads it, so DELIMITER works as at home. Users from the course are removed, so give them names that nobody else has. */
const users=(t)=>[...new Set([...t.matchAll(/create\s+user\s+(?:if\s+not\s+exists\s+)?('[^']+'(?:@'[^']+')?)/gi)].map(m=>m[1]))].map(u=>`DROP USER IF EXISTS ${u};`).join('')
const mysql=(input)=>spawnSync('mysql',['--no-defaults','-uroot','-S',SOCKET,'--default-character-set=utf8mb4','-N','-B'],{input,encoding:'utf8'})
const fresh=(seed)=>`${users(seed)}DROP DATABASE IF EXISTS ${name};CREATE DATABASE ${name};USE ${name};\n${seed.replace(/(?<!DELIMITER );(\s*;)+/g,';')}\n;SELECT '@@start';\n`.replace(/(?<!DELIMITER );\s*;/g,';')
if(id==='programs'){
 const {writeFileSync}=await import('node:fs'),{programs,bank}=await import(root+'/test/mysql-programs.ts'),out=[]
 for(const one of programs){const code=one.replaceAll('DB.',name+'.'),p=mysql(users(code)+fresh(bank)+code+'\n'),err=p.stderr.trim()
  mysql(users(code)); const rows=p.stdout.split('@@start\n')[1]?.split('\n').slice(0,-1)??[]
  out.push(err?{error:err.replaceAll(name,'DB').match(/ERROR (\d+)/)?.[1]??err}:{rows:rows.map(r=>r.replaceAll(name,'DB').split('\t'))})}
 writeFileSync(root+'/test/mysql-programs.json','[\n'+out.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n'); mysql(`DROP DATABASE IF EXISTS ${name}`); console.log(`${out.length} answers written`); process.exit()
}
const c=await readCourse(id), jobs=[]
for(const u of c.units)for(const l of u.lessons)l.steps.forEach((s,i)=>{const at=`${l.id}:${i+1} ${s.t}`,seed=dbOf(c,s).seed
 if((s.t==='read'||s.t==='output')&&s.code)jobs.push([at,seed,s.code])
 if(s.t==='write'||s.t==='fix')jobs.push([at,seed,s.solution])
 if(s.t==='build'){jobs.push([at,s.setup,s.solution]);for(const k of s.checks)jobs.push([at+' check '+k.label,s.setup+(/^\s*DELIMITER/.test(s.solution)?'\n':'\n;')+s.solution.replace(/(?<!DELIMITER );\s*$/,'')+(/DELIMITER ;\s*$/.test(s.solution)?'\n':';'),k.probe])}
 if(s.t==='blank'){let k=0;jobs.push([at,seed,s.code.replace(/___/g,()=>s.blanks[k++].find(o=>o.ok).text)])}})
let n=0,bad=0
const num=v=>v!==null&&/^-?\d+(\.\d+)?$/.test(v)?String(Math.round(+v*1e4)/1e4):v
for(const [j,[at,seed,code]] of jobs.entries()){ if(j%of!==part)continue; n++
 const a=await runMysql(db,seed,code)
 const p=mysql(users(code)+fresh(seed)+code+'\n;'); mysql(users(code))
 const err=p.stderr.trim(), started=p.stdout.includes('@@start'), rows=p.stdout.split('@@start\n')[1]?.split('\n').slice(0,-1)??[]
 const say=(m)=>{bad++;console.log(`== ${at}: ${m}\n${code.slice(0,500)}\n`)}
 if(!started){if(bad>5)process.exit();say('SEED '+err);continue}
 if(!!err===a.ok&&!(err&&/No query|empty/i.test(err))){say(`real ${err||'accepts'} | app ${a.ok?'accepts':a.error.message}`);continue}
 if(a.ok&&a.table&&!/^\s*(show|describe)/im.test(code)){let mine=a.table.rows.map(r=>r.map(v=>num(v===null?null:String(v))??'NULL').join('\t')),real=rows.slice(rows.length-mine.length).map(r=>r.split('\t').map(num).join('\t')); if(!/order by/i.test(code)){mine=mine.sort();real=real.sort()} if(JSON.stringify(mine)!==JSON.stringify(real))say(`rows differ\n real ${JSON.stringify(real.slice(0,6))}\n app  ${JSON.stringify(mine.slice(0,6))}`)}
}
console.log(`${id} part ${part}: ${n} checked, ${bad} differ`); spawnSync('mysql',['--no-defaults','-uroot','-S',SOCKET,'-e',`DROP DATABASE IF EXISTS ${name}`]); process.exit()
