'use strict';
const version=require('../public/question-version');
const {skill}=require('../public/curriculum-v1');
const {timeMs}=require('./practice_effectiveness_report_lib.cjs');
const {loadReviewedCatalog}=require('./reviewed_catalog');
const DAY=86400000, MIN=10;
function build(records,questions,{now=Date.now(),days=60}={}){
 const bank=new Map(questions.map(q=>[q.id,q])),groups=new Map();
 const start=now-days*DAY;
 for(const {learnerId,data:d} of records){
  const q=bank.get(d?.questionId),at=timeMs(d?.answeredAt);
  if(!q||!learnerId||!at||at<start||at>now||typeof d.isCorrect!=='boolean')continue;
  const rev=typeof d.questionVersion==='string'&&/^q1-[0-9a-f]{16}$/.test(d.questionVersion)?d.questionVersion:'unknown';
  const key=q.id+'@'+rev;
  if(!groups.has(key))groups.set(key,{q,rev,people:new Map()});
  const {people}=groups.get(key);
  if(!people.has(learnerId))people.set(learnerId,[]);
  people.get(learnerId).push({at,right:d.isCorrect,choice:d.selectedAnswer});
 }
 const rows=[];
 for(const {q,rev,people} of groups.values()){
  const current=rev===version(q),errors=new Map();
  let n=0,right=0,pairs=0,before=0,after=0;
  for(const attempts of people.values()){
   const [a,b,c]=attempts.sort((x,y)=>x.at-y.at);
   if(a.at===b?.at)continue;
   n++;right+=Number(a.right);
   if(current&&!a.right&&q.o?.includes(a.choice)&&a.choice!==q.a)
    errors.set(a.choice,(errors.get(a.choice)||0)+1);
   if(b&&b.at!==c?.at){pairs++;before+=Number(a.right);after+=Number(b.right)}
  }
  if(n<MIN)continue;
  const top=[...errors].sort((a,b)=>b[1]-a[1])[0];
  rows.push({id:q.id,version:rev,current,n,right,
   skill:skill(q.skillIds?.[0])?.label||'其他',tier:q.difficultyTier,
   prompt:current?q.q:'',answer:current?(q.modelAnswer||q.a):'',
   retry:pairs>=MIN&&rev!=='unknown'?{n:pairs,before,after}:null,
   wrong:top&&top[1]>=3?{option:top[0],count:top[1]}:null});
 }
 return {format:'manyingo-teacher-1',start:new Date(start).toISOString(),end:new Date(now).toISOString(),rows};
}
async function main(){
 const fs=require('node:fs'),path=require('node:path');
 const output=process.argv[2];
 if(!output||!path.isAbsolute(output)||path.resolve(output).startsWith(path.resolve(__dirname,'..')+path.sep))
  throw Error('請指定專案以外的新檔案絕對路徑');
 const admin=require('node:module').createRequire(path.join(__dirname,'../functions/package.json'));
 const {initializeApp,applicationDefault}=admin('firebase-admin/app');
 const {getFirestore,Timestamp}=admin('firebase-admin/firestore');
 initializeApp({credential:applicationDefault(),projectId:process.env.FIREBASE_PROJECT_ID||'manjingo-95d9a'});
 const now=Date.now(),days=60;
 const snap=await getFirestore().collectionGroup('answerLogs').where('answeredAt','>=',Timestamp.fromMillis(now-days*DAY))
  .select('questionId','questionVersion','answeredAt','isCorrect','selectedAnswer').get();
 const report=build(snap.docs.map(doc=>({learnerId:doc.ref.parent.parent?.id,data:doc.data()})),loadReviewedCatalog().questions,{now,days});
 fs.writeFileSync(output,JSON.stringify(report),{flag:'wx',mode:0o600});
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=1});
module.exports={build};
