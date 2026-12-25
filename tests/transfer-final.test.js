const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {audit}=require('../scripts/audit_question_quality.cjs');
const transfer=loadReviewedCatalog().questions.filter(q=>q.difficultyTier==='transfer');
const items=transfer.filter(q=>/^(fq|rq|toq|rh)/.test(q.id));
const window={};
vm.runInNewContext(fs.readFileSync('public/feedback-ui.js','utf8'),{window});
const {translationCoach,choiceCoach}=window.ManjingoFeedbackUI;
test('final transfer readings supply the evidence for the task',()=>{
 assert.equal(items.length,29);
 for(const q of items){
  if(q.passageText){
   assert.ok(q.q.includes(q.requiredCount+'個詞組'),q.id);
   continue;
  }
  const parts=q.q.split('\n\n問題：');
  assert.equal(parts.length,2,q.id);
  assert.ok(parts[0].startsWith('【閱讀材料】'),q.id);
  for(const v of (q.o||[]).filter(v=>v!==q.a)){
   const {clue,reason}=choiceCoach(q,v);
   assert.ok(clue&&parts[0].includes(clue)&&reason,q.id);
  }
 }
});
test('each translation distractor explains the specific misreading in any position',()=>{
 const reasons=new Set();
 for(const q of items.filter(q=>q.id.startsWith('toq'))){
  const byId=new Map(q.fragments.map(f=>[f.id,f.text]));
  for(const f of q.fragments.filter(f=>!q.answerOrder.includes(f.id))){
   let first;
   for(let i=0;i<q.answerOrder.length;i++){
    const nodes=q.answerOrder.map((id,j)=>({textContent:i===j?f.text:byId.get(id)}));
    const hint=translationCoach(q,{parentElement:{querySelectorAll:()=>nodes}});
    assert.equal(hint.clue,f.text);
    assert.doesNotMatch(hint.reason,/不在參考譯文/);
    first??=hint.reason;
    assert.equal(first,hint.reason);
   }
   reasons.add(first);
  }
 }
 assert.equal(reasons.size,24);
});
test('transfer prompts and order fragments remain distinct and gradable',()=>{
 const result=audit(transfer);
 assert.deepEqual(result.invalid,[]);
 assert.deepEqual(result.duplicates,[]);
 assert.deepEqual(result.duplicateFragments,[]);
});
