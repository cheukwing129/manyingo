const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const client=require('../public/reorder-question');
const {verify}=require('../public/answer-verification-v1');
const stage=require('../public/stage3-reading');
const sandbox={};
vm.runInNewContext(fs.readFileSync(require.resolve('../public/server-question-index.js'),'utf8'),sandbox);
const orders=loadReviewedCatalog().questions.filter(q=>q.type==='reorder');
function server(q){return {id:q.id,...sandbox.ManjingoServerQuestionIndex.get(q.id).data}}
function* permutations(items,prefix=[]){
 if(!items.length)yield prefix.join('|');
 for(const id of items)yield* permutations(items.filter(x=>x!==id),prefix.concat(id));
}
test('all reviewed orders agree across practice, advanced reading and the generated server index',()=>{
 assert.equal(orders.length,104);
 const revised=orders.filter(q=>q.acceptedAnswers?.length);
 assert.equal(revised.length,25);
 assert.equal(revised.flatMap(q=>q.acceptedAnswers).length,48);
 for(const q of orders){
  const data=server(q),expected=new Set([q.answerOrder.join('|'),...q.acceptedAnswers||[]]);
  assert.equal(expected.size,1+(q.acceptedAnswers||[]).length,q.id);
  assert.deepEqual(Array.from(data.acceptedAnswers),Array.from(q.acceptedAnswers||[]));
  let count=0;
  for(const key of permutations(q.answerOrder)){
   const ok=expected.has(key);
   if(ok)count++;
   assert.equal(client.isCorrect(q,key),ok,q.id+' '+key);
   assert.equal(verify(data,key).isCorrect,ok,q.id+' '+key);
   if(q.passageSetId)assert.equal(stage.answerCorrect(q,key),ok,q.id);
  }
  assert.equal(count,expected.size,q.id);
 }
});
test('alternatives preserve modifiers, subjects, chronology and word membership',()=>{
 for(const [id,good,bad] of [
  ['rq010','c|d|b|a','c|a|b|d'],
  ['toq008','b|a|c|d','c|d|a|b'],
  ['toq021','a|e|f|g|d|c|b','a|e|b|f|g|c|d'],
  ['trc051','b|c|a|d','b|a|c|d'],
  ['trc052','b|a|c|d','c|d|a|b']
 ]){
  const q=orders.find(x=>x.id===id);
  assert.ok(client.isCorrect(q,good));
  assert.equal(verify(server(q),bad).isCorrect,false);
 }
 for(const q of orders){
  for(const f of q.fragments.filter(x=>!q.answerOrder.includes(x.id))){
   const key=[f.id,...q.answerOrder.slice(1)].join('|');
   assert.equal(client.isCorrect({...q,acceptedAnswers:[key]},key),false);
   assert.equal(verify({...server(q),acceptedAnswers:[key]},key).isCorrect,false);
  }
 }
});
test('transfer translations agree on all 6480 selections, including distractors and alternate starts',()=>{
 const items=orders.filter(q=>q.id.startsWith('trc')&&q.difficultyTier==='transfer');
 const alternate={trc020:'bacd',trc038:'bcad',trc040:'bacd',trc049:'bacd',trc050:'bacd',trc058:'bacd',trc059:'bacd'};
 const window={};
 vm.runInNewContext(fs.readFileSync(require.resolve('../public/feedback-ui.js'),'utf8'),{window});
 const {translationCoach}=window.ManjingoFeedbackUI;
 let checked=0,credited=0;
 for(const q of items){
  const db=server(q),parts=Object.fromEntries(q.fragments.map(f=>[f.id,f.text]));
  const keys=new Set([...permutations(Object.keys(parts))].map(s=>s.split('|').slice(0,4).join('|')));
  assert.equal(keys.size,360);
  for(const key of keys){
   const ids=key.split('|'),seq=ids.join(''),ok=seq==='abcd'||seq===alternate[q.id];
   const message=q.id+' '+key;
   assert.equal(client.isCorrect(q,key),ok,message);
   assert.equal(verify(db,key).isCorrect,ok,message);
   const coach=translationCoach(q,{parentElement:{querySelectorAll:()=>ids.map(id=>({textContent:parts[id]}))}});
   if(ok){assert.equal(coach,null,message);credited++}
   else if(/[ef]/.test(seq)){
    for(const id of ids.filter(x=>/[ef]/.test(x)))assert.ok(coach.clue.includes(parts[id]),message);
    assert.doesNotMatch(coach.reason,/這些詞組不在參考譯文中/,message);
   }else{
    const i=ids.findIndex((v,j)=>!['abcd',alternate[q.id]].some(s=>s?.startsWith(seq.slice(0,j+1))));
    assert.equal(coach.clue,parts[ids[i]],message);
    assert.ok(coach.reason.includes('第 '+(i+1)+' 個'),message);
   }
   checked++;
  }
 }
 assert.equal(checked,6480);
 assert.equal(credited,25);
});
