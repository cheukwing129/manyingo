const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {verify}=require('../public/answer-verification-v1');
const legacy=require('../scripts/legacy-choice-options.json');
const items=require('../scripts/reviewed_catalog').loadReviewedCatalog().questions
 .filter(q=>/^(cap1q|stl|tr7q0(20|21|26|27|32|33)|tr8q02)/.test(q.id)&&q.difficultyTier==='transfer');
const ctx=vm.createContext({window:{}});
for(const file of ['feedback-ui','server-question-index'])
 vm.runInContext(fs.readFileSync('public/'+file+'.js','utf8'),ctx);
const {choiceCoach}=ctx.window.ManjingoFeedbackUI;
test('language transfer clues point into visible evidence, including after option changes',()=>{
 assert.equal(items.length,30);
 for(const q of items){
  const parts=q.q.split('\n\n問題：');
  assert.equal(parts.length,2,q.id);
  assert.ok(parts[0].startsWith('【閱讀材料】'),q.id);
  if(q.id!=='stl2q015')assert.ok(!parts[0].includes(q.a),q.id);
  else assert.match(parts[0],/秦王怒.*相如前進缶/);
  for(const v of q.o.filter(x=>x!==q.a)){
   const coach=choiceCoach(q,v);
   assert.ok(coach.clue&&parts[0].includes(coach.clue)&&coach.reason,q.id);
  }
 }
});
test('paired examples and prohibitions require both the reading and its application',()=>{
 const get=id=>items.find(q=>q.id===id);
 for(const id of ['cap1q008','cap1q017','cap1q024'])assert.equal(get(id).sourceSentenceId,null);
 assert.match(get('cap1q024').q,/必有師.*吾從而師之/s);
 assert.match(get('tr7q033').q,/東望武昌.*順流而東也/s);
 assert.ok(!get('tr7q033').q.includes('作謂語'));
 for(const [id,word] of [['tr7q020','納'],['tr7q021','邀']]){
  const q=get(id);
  assert.equal(q.o.filter(v=>v.includes(word)).length,2);
  assert.ok(q.a.includes(word));
 }
});
test('language transfer answers retain previous scores without coaching retired wording',()=>{
 for(const q of items){
  const db={id:q.id,...ctx.ManjingoServerQuestionIndex.get(q.id).data};
  for(const v of q.o)assert.equal(verify(db,v).isCorrect,v===q.a,q.id);
  for(const v of legacy[q.id]?.retired||[]){
   assert.equal(verify(db,v).isCorrect,v===legacy[q.id].previousAnswer,q.id);
   assert.equal(choiceCoach(q,v),null,q.id);
  }
 }
});
