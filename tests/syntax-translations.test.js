const test=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {verify}=require('../public/answer-verification-v1');
const reorder=require('../public/reorder-question');
const questions=loadReviewedCatalog().questions;
const translations=questions.filter(q=>/^trc\d{3}$/.test(q.id));
const syntax=questions.filter(q=>/^sxc\d{3}$/.test(q.id));
test('original translations keep the same passage, answer and selection contract',()=>{
 assert.equal(translations.length,60);
 assert.equal(new Set(translations.map(q=>q.targetText)).size,60);
 for(const q of translations){
  assert.ok(q.passageText.endsWith(q.targetText)&&q.passageText.includes('自擬'),q.id);
  assert.ok(reorder.valid(q),q.id);
  assert.equal(new Set(q.fragments.map(f=>f.text)).size,6);
  const parts=q.answerOrder.map(id=>q.fragments.find(f=>f.id===id).text);
  assert.equal(parts.join(''),q.modelAnswer.replace(/[，。？]/g,''),q.id);
  assert.equal(verify(q,q.answerOrder.join('|')).isCorrect,true,q.id);
  for(const fragment of q.fragments.filter(f=>!q.answerOrder.includes(f.id))){
   for(let i=0;i<4;i++){
    const order=q.answerOrder.slice();order[i]=fragment.id;
    assert.equal(verify(q,order.join('|')).isCorrect,false,q.id);
   }
  }
  assert.equal(verify(q,q.answerOrder.slice().reverse().join('|')).isCorrect,false,q.id);
 }
});
test('six syntax skills have ten original questions each and verified options',()=>{
 assert.equal(syntax.length,60);
 assert.equal(new Set(syntax.map(q=>q.q)).size,60);
 const counts=new Map();
 for(const q of syntax){
  assert.ok(q.q.includes('自擬')&&q.explanation.length>=16,q.id);
  assert.equal(new Set(q.o).size,4);
  assert.equal(q.o.filter(x=>verify(q,x).isCorrect).length,1,q.id);
  const skill=q.skillIds[0];counts.set(skill,(counts.get(skill)||0)+1);
 }
 assert.deepEqual([...counts.values()],[10,10,10,10,10,10]);
});
