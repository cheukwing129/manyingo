const test=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {verify}=require('../public/answer-verification-v1');
const {markup}=require('../public/question-presentation');
const catalog=loadReviewedCatalog();
const items=catalog.questions.filter(q=>/^ctx[pfi]/.test(q.id));
test('260 original exercises reach the normal core with distinct evidence and one accepted answer',()=>{
 assert.equal(catalog.questions.length,1187);
 assert.equal(items.length,260);
 assert.equal(new Set(items.map(q=>q.sourceSentenceId)).size,260);
 assert.equal(new Set(items.map(q=>q.q)).size,260);
 assert.equal(new Set(items.map(q=>q.explanation)).size,260);
 for(const q of items){
  assert.equal(q.sourceKind,'constructed',q.id);
  assert.ok(q.normalCore&&q.skillIds.length===1,q.id);
  assert.ok(catalog.knowledgePoints.some(k=>k.kpId===q.kpId&&k.teachable!==false),q.id);
  assert.equal(new Set(q.o).size,4,q.id);
  assert.deepEqual([...q.o].filter(v=>verify(q,v).isCorrect),[q.a],q.id);
  assert.ok(q.explanation.length>=13,q.id);
  const [passage,prompt]=q.q.split('\n\n問題：');
  const word=prompt.match(/「([^」]+)」/)[1];
  assert.ok(passage.includes(word)&&passage.includes('自擬'),q.id);
  const marked=markup(q).match(/class="reading-focus"/g)||[];
  assert.equal(marked.length,passage.split(word).length-1,q.id);
  if(q.id.startsWith('ctxp')){
   assert.equal(marked.length,2,q.id);
   assert.ok(passage.split('\n').slice(1).every(s=>s.includes(word)),q.id);
   const [first,second]=q.a.split(' ／ ');
   if(q.difficultyTier!=='transfer')assert.notEqual(first,second);
   for(let i=0;i<2;i++)assert.equal(q.o.filter(v=>v.split(' ／ ')[i]===[first,second][i]).length,2);
  }
 }
});
test('each series has balanced answer slots, covers three levels and is correctly labelled',()=>{
 for(const [prefix,n,skill] of [['ctxp',80,'lex.polysemy'],['ctxf',80,'fw.'],['ctxi',100,'lex.context-inference']]){
  const group=items.filter(q=>q.id.startsWith(prefix));
  assert.equal(group.length,n);
  assert.ok(group.every(q=>q.skillIds[0].startsWith(skill)));
  assert.equal(new Set(group.map(q=>q.difficultyTier)).size,3);
  for(let i=0;i<4;i++)assert.equal(group.filter(q=>q.o[i]===q.a).length,n/4);
  if(prefix==='ctxf')assert.equal(new Set(group.map(q=>q.skillIds[0])).size,14);
 }
});
