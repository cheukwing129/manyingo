// Length flags are editorial review cues, not evidence of a bad answer.
const {loadReviewedCatalog}=require('./reviewed_catalog');
const {normalize,verify}=require('../public/answer-verification-v1');
const reorder=require('../public/reorder-question');
function audit(questions){
 const ids=new Set(),stems=new Map(),invalid=[],longest=[],shortest=[],wideGap=[],doubleLength=[],duplicateFragments=[];
 let choices=0,orders=0;
 for(const q of questions){
  const key=String(q.q||'').replace(/\s+/g,'');
  if(!key||!q.id||ids.has(q.id)||!q.explanation?.trim())invalid.push(q.id);
  ids.add(q.id);
  if(!stems.has(key))stems.set(key,[]);
  stems.get(key).push(q.id);
  if(q.type==='reorder'){
   orders++;
   if(!reorder.valid(q)||!verify(q,q.answerOrder.join('|')).isCorrect)invalid.push(q.id);
   if(new Set(q.fragments.map(f=>normalize(f.text))).size!==q.fragments.length)duplicateFragments.push(q.id);
   continue;
  }
  choices++;
  if(q.type!=='choice'||q.o?.length!==4||new Set(q.o.map(normalize)).size!==4||
     !q.o.includes(q.a)||q.o.filter(x=>verify(q,x).isCorrect).length!==1||!verify(q,q.a).isCorrect){invalid.push(q.id);continue;}
  const size=s=>Array.from(s.trim()).length;
  const n=size(q.a),others=q.o.filter(x=>x!==q.a).map(size),m=Math.max(...others);
  if(n>m)longest.push(q.id);
  if(n<Math.min(...others))shortest.push(q.id);
  if(n>=m*1.5)wideGap.push(q.id);
  if(n>=8&&n>=2*m)doubleLength.push(q.id);
 }
 return {total:questions.length,choices,orders,invalid,duplicates:[...stems.values()].filter(x=>x.length>1),duplicateFragments,longest,shortest,wideGap,doubleLength};
}
module.exports={audit};
if(require.main===module){
 const result=audit(loadReviewedCatalog().questions);
 console.log(JSON.stringify(process.argv.includes('--ids')?result:Object.fromEntries(Object.entries(result).map(([k,v])=>[k,Array.isArray(v)?v.length:v])),null,2));
 if(result.invalid.length||result.duplicates.length)process.exitCode=1;
}
