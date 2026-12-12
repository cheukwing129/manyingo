const test=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {verify}=require('../public/answer-verification-v1');
const {parts}=require('../public/question-presentation');
const data=loadReviewedCatalog();
const items=data.questions.filter(q=>/^rh[abc]\d{3}$/.test(q.id));
test('each rhetoric lesson includes ten original readings covering all three levels',()=>{
 assert.equal(items.length,30);
 assert.equal(new Set(items.map(q=>parts(q.q).reading)).size,30);
 for(const id of ['kp_rhetoric_voice','kp_rhetoric_contrast','kp_rhetoric_structure']){
  assert.ok(data.knowledgePoints.some(k=>k.kpId===id&&k.teachable));
  const rows=items.filter(q=>q.kpId===id);
  assert.equal(rows.length,10);
  assert.equal(new Set(rows.map(q=>q.difficultyTier)).size,3);
  assert.equal(new Set(rows.map(q=>q.o.indexOf(q.a))).size,4);
 }
});
test('rhetoric prompts separate evidence from question and accept exactly one answer',()=>{
 for(const q of items){
  assert.ok(q.normalCore&&q.sourceKind==='constructed',q.id);
  const {reading,prompt}=parts(q.q);
  assert.ok(reading.startsWith('【閱讀材料】（自擬）')&&prompt.endsWith('？'),q.id);
  assert.ok(q.explanation.length>=30,q.id);
  assert.equal(new Set(q.o).size,4);
  assert.equal(q.o.filter(x=>verify(q,x).isCorrect).length,1,q.id);
  assert.ok(verify(q,q.a).isCorrect,q.id);
 }
});
