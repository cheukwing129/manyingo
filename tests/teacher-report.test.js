const test=require('node:test'),assert=require('node:assert/strict');
const version=require('../public/question-version');
const {build}=require('../scripts/report_teacher.cjs');
const bank=require('../scripts/reviewed_catalog').loadReviewedCatalog().questions;
const q=bank.find(x=>x.id==='fq012'),now=Date.UTC(2026,11,26);
function records(n,rev=version(q)){
 return Array.from({length:n},(_,i)=>[false,true].map((right,j)=>({learnerId:'private-id-'+i,
  data:{questionId:q.id,questionVersion:rev,answeredAt:now-5000+j*1000,isCorrect:right,
   selectedAnswer:right?q.a:i<4?'逃走':'untrusted-input'}}))).flat();
}
test('versions cover content and ignore shuffled display order',()=>{
 for(const x of bank){
  assert.match(version(x),/^q1-[0-9a-f]{16}$/);
  assert.equal(version(x),version({...x,o:x.o?.slice().reverse(),fragments:x.fragments?.slice().reverse()}));
  assert.notEqual(version(x),version({...x,q:x.q+'改'}));
 }
 assert.notEqual(version(q),version({...q,a:'改'}));
 assert.notEqual(version(q),version({...q,explanation:'改'}));
});
test('teacher output keeps versions separate and drops small cohorts and raw data',()=>{
 const r=build([...records(10),...records(10,'q1-0000000000000000'),...records(10,null),...records(9,'q1-1111111111111111')].reverse(),bank,{now});
 assert.equal(r.rows.length,3);
 const current=r.rows.find(x=>x.current);
 assert.deepEqual(current.retry,{n:10,before:0,after:10});
 assert.deepEqual(current.wrong,{option:'逃走',count:4});
 assert.equal(r.rows.find(x=>x.version==='unknown').retry,null);
 for(const x of r.rows.filter(x=>!x.current)){assert.equal(x.prompt,'');assert.equal(x.wrong,null)}
 assert.doesNotMatch(JSON.stringify(r),/private-id|untrusted-input|learnerId|selectedAnswer/);
});
test('one retry from another revision cannot complete a small paired sample',()=>{
 const rows=records(10);rows.at(-1).data.questionVersion='q1-1111111111111111';
 assert.equal(build(rows,bank,{now}).rows[0].retry,null);
});
test('cloud answer validation accepts known version format and keeps old clients unversioned',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const code=fs.readFileSync('public/_worker.js','utf8');
 const source=code.match(/function validateAnswer\(raw\) \{[\s\S]*?\n\}/)[0];
 const validate=vm.runInNewContext(source+';validateAnswer',{optionalText:x=>x??null});
 const data={questionId:q.id,kpId:q.kpId,answerId:'sample0001',selectedAnswer:q.a};
 assert.equal(validate(data).questionVersion,null);
 assert.equal(validate({...data,questionVersion:'invalid'}).questionVersion,null);
 assert.equal(validate({...data,questionVersion:version(q)}).questionVersion,version(q));
 assert.match(code,/const log = \{\s*questionVersion:answer.questionVersion/);
});
