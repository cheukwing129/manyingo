const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {verify}=require('../public/answer-verification-v1');
const {questions}=loadReviewedCatalog();
const previous=require('../scripts/legacy-choice-options.json');
const window={};
vm.runInNewContext(fs.readFileSync('public/feedback-ui.js','utf8'),{window});
const {choiceCoach}=window.ManjingoFeedbackUI;
const pairs=questions.filter(q=>/^ctx[pfi]/.test(q.id)&&q.a.includes(' ／ '));
const revised=pairs.filter(q=>!q.id.startsWith('ctxp'));
test('both readings are needed and a single error isolates the right line',()=>{
 assert.equal(revised.length,55);
 assert.equal(pairs.length,135);
 for(const q of pairs){
  const lines=q.q.split('\n').slice(1,3),answer=q.a.split(' ／ ');
  const target=q.q.match(/甲、乙兩句的「([^」]+)」/)[1];
  assert.ok(lines.every(l=>l.includes(target)),q.id);
  for(let i=0;i<2;i++){
   const values=q.o.map(v=>v.split(' ／ ')[i]);
   assert.equal(new Set(values).size,2,q.id);
   assert.equal(values.filter(v=>v===answer[i]).length,2,q.id);
  }
  for(const v of q.o.filter(o=>o!==q.a)){
   const wrong=v.split(' ／ ').map((x,i)=>x!==answer[i]);
   const g=choiceCoach(q,v);
   if(wrong.every(Boolean)){
    assert.ok(lines.every(l=>g.clue.includes(l)),q.id);
    assert.match(g.reason,/甲句中，.+乙句中，/,q.id);
   }else{
    assert.equal(g.clue,lines[wrong.indexOf(true)].slice(1).trim(),q.id);
    assert.ok(g.reason.startsWith(wrong[0]?'乙句判斷正確':'甲句判斷正確'),q.id);
   }
  }
 }
});
test('old individual answers retain their grade and do not trigger pair coaching',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(fs.readFileSync('public/server-question-index.js','utf8'),ctx);
 for(const q of revised){
  const def={id:q.id,...ctx.ManjingoServerQuestionIndex.get(q.id).data};
  assert.equal(q.difficultyTier,'transfer');
  assert.equal(q.a.split(' ／ ')[0],previous[q.id].previousAnswer,q.id);
  assert.equal(previous[q.id].retired.length,4,q.id);
  for(const v of previous[q.id].retired){
   assert.equal(verify(def,v).isCorrect,v===previous[q.id].previousAnswer,q.id);
   assert.equal(choiceCoach(q,v),null,q.id);
  }
  for(const v of q.o)assert.equal(verify(def,v).isCorrect,v===q.a,q.id);
 }
});
test('paired function words keep prior practice groups and avoid irrelevant labels',()=>{
 for(const [id,key,label] of [
  ['ctxf005','zhi_attributive_vs_pronoun','前往'],['ctxf015','yi_disposal_pattern','處置與原因'],
  ['ctxf020','yu_context_role','施事者與比較對象'],['ctxf025','qi_pronoun_vs_modal','人物'],
  ['ctxf026','qi_pronoun_vs_modal','囑咐']
 ]){
  const q=revised.find(q=>q.id===id);
  assert.equal(q.misconceptionKey,key);
  assert.ok(q.misconceptionLabel.includes(label));
 }
});
test('transfer polysemy requires both readings without assuming the senses differ',()=>{
 const items=pairs.filter(q=>q.id.startsWith('ctxp')&&q.difficultyTier==='transfer');
 assert.equal(items.length,35);
 const slots=[[0,0,0,0],[0,0,0,0]];
 for(const q of items){
  const [a,b]=q.a.split(' ／ '),same=a===b;
  const senses=new Set(q.o.flatMap(v=>v.split(' ／ ')));
  assert.equal(senses.size,2,q.id);
  for(const left of senses)for(const right of senses)
   assert.ok(q.o.includes(left+' ／ '+right),q.id);
  slots[Number(same)][q.o.indexOf(q.a)]++;
  const word=q.q.match(/甲、乙兩句的「([^」]+)」/)[1];
  if(same)assert.ok(q.explanation.split('另例：')[1]?.includes(word),q.id);
  for(const v of q.o.filter(v=>v!==q.a)){
   const guide=choiceCoach(q,v);
   assert.ok(guide.method&&guide.reason&&!guide.reason.includes('另例：'),q.id);
   if(same)assert.ok(!guide.reason.includes(q.explanation.split('另例：')[1].slice(0,-1)),q.id);
  }
 }
 assert.equal(slots[1].reduce((n,v)=>n+v,0),17);
 assert.ok(slots.flat().every(n=>n===4||n===5));
});
test('polysemy coaching follows each selected meaning after shuffling and ignores retired pairs',()=>{
 const ctx=vm.createContext({});
 vm.runInContext(fs.readFileSync('public/server-question-index.js','utf8'),ctx);
 function* permutations(values){
  if(!values.length){yield [];return}
  for(const value of values)for(const tail of permutations(values.filter(x=>x!==value)))yield [value,...tail];
 }
 for(const q of pairs.filter(q=>q.id.startsWith('ctxp')&&q.difficultyTier==='transfer')){
  const db={id:q.id,...ctx.ManjingoServerQuestionIndex.get(q.id).data};
  for(const v of previous[q.id]?.retired||[]){
   assert.equal(verify(db,v).isCorrect,v===previous[q.id].previousAnswer,q.id);
   assert.equal(choiceCoach(q,v),null,q.id);
  }
  for(const v of q.o){
   assert.equal(verify(db,v).isCorrect,v===q.a,q.id);
   const expected=choiceCoach(q,v);
   for(const o of permutations(q.o))assert.deepEqual(choiceCoach({...q,o},v),expected,q.id);
  }
 }
});
