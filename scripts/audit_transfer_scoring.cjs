// Run manually after editing transfer questions. Enumerates all complete orders.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {loadReviewedCatalog}=require('./reviewed_catalog');
const {verify}=require('../public/answer-verification-v1');
const reorder=require('../public/reorder-question');
const ctx=vm.createContext({window:{}});
for(const name of ['server-question-index','feedback-ui']){
 vm.runInContext(fs.readFileSync(require.resolve('../public/'+name+'.js'),'utf8'),ctx);
}
const {choiceCoach,translationCoach}=ctx.window.ManjingoFeedbackUI;
const questions=loadReviewedCatalog().questions.filter(q=>q.difficultyTier==='transfer');
const counts={questions:questions.length,choices:0,wrongChoices:0,reorders:0,orders:0,accepted:0};
function visit(prefix,remaining,n,check){
 if(prefix.length===n)return check(prefix);
 for(const id of remaining)visit([...prefix,id],remaining.filter(v=>v!==id),n,check);
}
for(const q of questions){
 const db={id:q.id,...ctx.ManjingoServerQuestionIndex.get(q.id).data};
 if(q.type==='choice'){
  counts.choices++;
  const reasons=new Set();
  for(const v of q.o){
   assert.equal(verify(db,v).isCorrect,v===q.a,q.id);
   const coach=choiceCoach(q,v);
   if(v===q.a){assert.equal(coach,null,q.id);continue}
   assert.ok(coach.reason&&coach.method,q.id);
   reasons.add(coach.reason);
   counts.wrongChoices++;
  }
  assert.equal(reasons.size,3,q.id);
  continue;
 }
 counts.reorders++;
 const keys=new Set([q.answerOrder.join('|'),...(q.acceptedAnswers||[])]);
 const byId=new Map(q.fragments.map(f=>[f.id,f.text]));
 visit([],Array.from(byId.keys()),q.answerOrder.length,ids=>{
  const value=ids.join('|'),expected=keys.has(value);
  counts.orders++;
  if(reorder.isCorrect(q,value)!==expected||verify(db,value).isCorrect!==expected)
   assert.fail(q.id+' '+value);
  if(expected){
   const nodes=ids.map(id=>({textContent:byId.get(id)}));
   assert.equal(translationCoach(q,{parentElement:{querySelectorAll:()=>nodes}}),null,q.id);
   keys.delete(value);
   counts.accepted++;
  }
 });
 assert.equal(keys.size,0,q.id);
}
console.log(counts);
