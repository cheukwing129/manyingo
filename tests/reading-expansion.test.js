const test=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {verify}=require('../public/answer-verification-v1');
const stage=require('../public/stage3-reading');
const {markup}=require('../public/question-presentation');
const data=loadReviewedCatalog();
const sets=data.passageSets.filter(s=>s.id.startsWith('rdset'));
const questions=data.questions.filter(q=>q.id.startsWith('rdset'));
test('twenty original passages each rotate through three comprehension and two reference tasks',()=>{
 assert.equal(sets.length,20);
 assert.equal(questions.length,100);
 assert.equal(new Set(sets.map(s=>s.passageText)).size,20);
 assert.equal(new Set(questions.map(q=>q.q)).size,100);
 for(const [i,set] of sets.entries()){
  const built=stage.buildPassageSet(sets,questions,i);
  assert.equal(built.passageSet.id,set.id);
  assert.equal(built.nextCursor,(i+1)%20);
  assert.equal(built.questions.length,5);
  const attempts=built.questions.map(q=>({skillId:stage.skillId(q),correct:true}));
  const summary=stage.summarizeResults(attempts);
  assert.equal(summary.total,5);
  assert.equal(summary.rows.find(x=>x.skillId==='transfer.short-passage').correct,3);
  assert.equal(summary.rows.find(x=>x.skillId==='read.referent-tracking').correct,2);
  for(const q of built.questions){
   assert.ok(q.q.includes(set.passageText)&&q.q.endsWith(q.prompt),q.id);
   assert.equal(q.sourceKind,'constructed');
   assert.equal(new Set(q.o).size,4);
   assert.equal(q.o.filter(o=>verify(q,o).isCorrect).length,1,q.id);
   assert.ok(q.explanation.length>=14,q.id);
   assert.ok(q.o.every(o=>o.length>0),q.id);
   if(q.kpId==='kp_read_references'){
    assert.equal(set.passageText.split(q.targetText).length,2,q.id);
    assert.ok(q.targetText.includes(q.prompt.match(/中的「(.)」/)[1]),q.id);
    assert.ok(markup(q).includes('<mark class="reading-focus">'+q.targetText+'</mark>'),q.id);
    assert.ok(stage.highlightedPassage(set.passageText,q.targetText).includes('<mark'),q.id);
   }
  }
 }
});
