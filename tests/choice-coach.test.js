const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {questions}=loadReviewedCatalog();
const byId=id=>questions.find(q=>q.id===id);
const window={};
vm.runInNewContext(fs.readFileSync('public/feedback-ui.js','utf8'),{window});
const {choiceCoach}=window.ManjingoFeedbackUI;
test('choice feedback follows the selected text after shuffling and never coaches a correct or stale answer',()=>{
 let total=0,focused=0;
 for(const q of questions){
  assert.equal(choiceCoach(q,q.a),null,q.id);
  assert.equal(choiceCoach(q,'舊版選項'),null,q.id);
  if(q.type!=='choice'){assert.equal(choiceCoach(q,'a|b'),null);continue}
  for(const option of q.o.filter(x=>x!==q.a)){
   total++;
   const guide=choiceCoach(q,option);
   assert.ok(guide.method.length>=10,q.id);
   assert.deepEqual(guide,choiceCoach({...q,o:[...q.o].reverse()},option),q.id);
   if(guide.reason)focused++;
   if(guide.clue)assert.ok(q.q.includes(guide.clue),q.id);
   if(/^ctxp/.test(q.id))assert.ok(guide.reason,q.id);
  }
 }
 assert.equal(total,3249);
 assert.equal(focused,660);
});
test('a half-correct pair isolates only the missed sentence',()=>{
 const q=byId('ctxp024');
 const a=choiceCoach(q,'通行 ／ 傳達'),b=choiceCoach(q,'通曉 ／ 精通');
 assert.match(a.reason,/甲句判斷正確。乙句你選了「傳達」/);
 assert.match(a.clue,/醫術/);
 assert.match(b.reason,/乙句判斷正確。甲句你選了「通曉」/);
 assert.match(b.clue,/雪塞山路/);
 assert.match(choiceCoach(q,'通曉 ／ 傳達').reason,/都要/);
});
test('different readings of the same metaphor get distinct reasons',()=>{
 const q=byId('tr9q016');
 const guides=q.o.filter(v=>v!==q.a).map(v=>choiceCoach(q,v));
 assert.equal(new Set(guides.map(x=>x.reason)).size,3);
 assert.match(guides.find(x=>x.reason.includes('短命')).reason,/罕有/);
 assert.ok(guides.every(x=>x.clue==='渺滄海之一粟'));
});
test('the 把 reading is not attributed to instrumental 用',()=>{
 const q=byId('p3q009');
 assert.match(choiceCoach(q,'把').reason,/處置/);
 assert.doesNotMatch(choiceCoach(q,'把').reason,/工具/);
 assert.match(choiceCoach(q,'用').reason,/工具/);
 assert.match(choiceCoach(q,'按照').reason,/準則/);
});
test('all 20 reading sets give exact, distinct, passage-grounded feedback across all option orders',()=>{
 function orders(values){
  return values.length?values.flatMap(v=>orders(values.filter(w=>w!==v)).map(rest=>[v,...rest])):[[]];
 }
 const reading=questions.filter(q=>/^rdset\d{2}q[1-5]$/.test(q.id));
 assert.equal(reading.length,100);
 for(const q of reading){
  const passage=q.q.split('\n\n問題：')[0];
  const reasons=new Set();
  for(const choice of q.o){
   const guide=choiceCoach(q,choice);
   if(choice===q.a){assert.equal(guide,null);continue}
   assert.ok(guide.clue&&passage.includes(guide.clue),q.id);
   assert.ok(guide.reason.length>=12&&guide.method.length>=10,q.id);
   reasons.add(guide.reason);
   const changed=choice+'（新版本）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===choice?changed:x)},changed).reason,undefined);
  }
  assert.equal(reasons.size,3,q.id);
  for(const o of orders(q.o))for(const answer of o){
   assert.deepEqual(choiceCoach({...q,o},answer),choiceCoach(q,answer),q.id);
  }
 }
});
test('reading feedback distinguishes evidence, sequence, attribution and inference',()=>{
 const cases=[
  ['rdset04q2','牛在溪西出現',/牧人自己的說法/],
  ['rdset06q3','刻意把兩封信交同一使者',/刻意安排/],
  ['rdset15q4','木工翌日的解說',/昨夜/],
  ['rdset18q4','客人選取的石頭',/被檢驗/],
  ['rdset20q5','背人求醫的學生',/前來道謝的老婦人/]
 ];
 for(const [id,choice,pattern] of cases)assert.match(choiceCoach(byId(id),choice).reason,pattern);
});
