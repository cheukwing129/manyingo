'use strict';
const version=require('../public/question-version');
const {skill}=require('../public/curriculum-v1');
const {timeMs}=require('./practice_effectiveness_report_lib.cjs');
const {loadReviewedCatalog}=require('./reviewed_catalog');
const aggregate=require('../public/teacher-report-core');
const DAY=86400000;
function build(records,questions,options){
 const bank=new Map(questions.map(q=>[q.id,{...q,version:version(q),skill:skill(q.skillIds?.[0])?.label||'其他'}]));
 return aggregate(records.map(r=>({...r,data:{...r.data,answeredAt:timeMs(r.data?.answeredAt)}})),id=>bank.get(id),options);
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
