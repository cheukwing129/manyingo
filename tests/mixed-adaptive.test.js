const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(state=new Map()){
 const calls=[],ctx=vm.createContext({window:{ManjingoLocalLearning:{
  getKnowledge(id){calls.push(id);return {mastery:state.get(id)??(id==='strong'?92:20)}},
  getRemediationStatus(){return {}}
 }}});
 for(const f of ['question-rotation','question-difficulty','difficulty-observability'])
  vm.runInContext(fs.readFileSync('public/'+f+'.js','utf8'),ctx);
 return {calls,rot:ctx.window.ManjingoQuestionRotation,obs:ctx.window.ManjingoDifficultyObservability};
}
const pool=['weak','strong'].flatMap(kpId=>['foundation','application','transfer'].map(difficultyTier=>({kpId,difficultyTier,id:kpId+difficultyTier})));
test('mixed rotation targets each knowledge point independently of input order',()=>{
 for(const list of [pool,[...pool].reverse()]){
  const {calls,rot}=setup();
  const ranked=rot.rank(list);
  assert.deepEqual(new Set(ranked.slice(0,2).map(q=>q.id)),new Set(['weakfoundation','strongtransfer']));
  assert.equal(calls.length,2);
 }
});
test('the displayed difficulty decision refers to the chosen item',()=>{
 const {obs}=setup(),decision=obs.decisionFor(pool,[],pool.at(-1));
 assert.equal(decision.mastery,92);
 assert.equal(decision.targetTier,'transfer');
});
test('mixed core skill pools preserve attainable targets under opposite mastery profiles',()=>{
 const catalog=require('../scripts/reviewed_catalog').loadReviewedCatalog().questions;
 const pools=new Map(),state=new Map();
 for(const q of catalog.filter(q=>q.normalCore))for(const skill of q.skillIds){
  if(!pools.has(skill))pools.set(skill,[]);
  pools.get(skill).push(q);
 }
 const {rot}=setup(state);
 let checked=0;
 for(const list of pools.values()){
  const ids=[...new Set(list.map(q=>q.kpId))];
  if(ids.length<2)continue;
  for(const offset of [0,1]){
   ids.forEach((id,i)=>state.set(id,(i+offset)%2?92:20));
   const ranked=rot.rank(list);
   for(const id of ids){
    const target=state.get(id)>75?'transfer':'foundation';
    if(!list.some(q=>q.kpId===id&&q.difficultyTier===target))continue;
    assert.equal(ranked.find(q=>q.kpId===id).difficultyTier,target,id);
    checked++;
   }
  }
 }
 assert.ok(checked>0);
});
