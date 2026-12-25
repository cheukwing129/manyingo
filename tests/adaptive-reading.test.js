const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {verify}=require('../public/answer-verification-v1');
const legacy=require('../scripts/legacy-choice-options.json');
const items=require('../scripts/reviewed_catalog').loadReviewedCatalog().questions
 .filter(q=>/^ad[23]q/.test(q.id)&&q.difficultyTier==='transfer');
const ctx=vm.createContext({window:{}});
for(const file of ['feedback-ui','server-question-index'])
 vm.runInContext(fs.readFileSync('public/'+file+'.js','utf8'),ctx);
const {choiceCoach}=ctx.window.ManjingoFeedbackUI;

test('adaptive transfer prompts carry the evidence for each choice before the task',()=>{
 assert.equal(items.length,34);
 for(const q of items){
  const parts=q.q.split('\n\n問題：');
  assert.equal(parts.length,2,q.id);
  assert.ok(parts[0].startsWith('【閱讀材料】')&&parts[1].endsWith('？'),q.id);
  assert.ok(!parts[0].includes(q.a),q.id);
  for(const v of q.o.filter(x=>x!==q.a)){
   const coach=choiceCoach(q,v);
   assert.ok(coach.clue&&parts[0].includes(coach.clue),q.id);
   assert.ok(coach.reason&&coach.method,q.id);
  }
 }
});
test('added quotations preserve the original practice evidence',()=>{
 const byId=new Map(items.map(q=>[q.id,q]));
 assert.equal(byId.get('ad2q005').sourceSentenceId,'sentence:忌不自信而復問其妾曰');
 assert.equal(byId.get('ad2q022').sourceSentenceId,'sentence:中通外直不蔓不枝');
 for(const id of ['ad2q017','ad2q018']){
  assert.equal(byId.get(id).sourceScope,'concept');
  assert.equal(byId.get(id).sourceSentenceId,null);
 }
 assert.match(byId.get('ad2q006').q,/舍魚取熊掌.*舍生取義/);
 assert.match(byId.get('ad2q026').q,/影布石上.*銜遠山.*換成/s);
});
test('adaptive answers retain previous scores without coaching retired wording',()=>{
 for(const q of items){
  const db={id:q.id,...ctx.ManjingoServerQuestionIndex.get(q.id).data};
  for(const v of q.o)assert.equal(verify(db,v).isCorrect,v===q.a,q.id);
  for(const v of legacy[q.id]?.retired||[]){
   assert.equal(verify(db,v).isCorrect,v===legacy[q.id].previousAnswer,q.id);
   assert.equal(choiceCoach(q,v),null,q.id);
  }
 }
});
