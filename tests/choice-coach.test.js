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
 assert.equal(focused,363);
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
