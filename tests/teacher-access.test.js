const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('public/_worker.js','utf8');
const identity={uid:'teacher1',provider:'google.com',email:'Teacher@example.org'};
function fixture(){
 const state={role:{enabled:true,email:'teacher@example.org'},reads:0,queries:0,docs:[]};
 const ctx=vm.createContext({
  getDocument:async(env,token,path)=>{assert.equal(path,'teacherAccess/teacher1');state.reads++;return{data:state.role}},
  getServiceAccessToken:async()=>'',databaseRoot:()=>'root',fromFields:x=>x,
  googleFetch:async(url,token,{body})=>{
   const {structuredQuery:q}=JSON.parse(body);
   assert.equal(q.limit,5001);assert.equal(q.from[0].collectionId,'answerLogs');
   state.queries++;return {ok:!state.failure,json:async()=>state.failure||state.docs};
  },json:(data,status=200)=>({data,status}),
  CURRICULUM:require('../public/curriculum-v1'),ManjingoTeacherReport:require('../public/teacher-report-core')
 });
 vm.runInContext(fs.readFileSync('public/server-question-index.js','utf8')+'\nconst SERVER_QUESTION_INDEX=globalThis.ManjingoServerQuestionIndex;',ctx);
 vm.runInContext(source.slice(source.indexOf('const teacherCache'),source.indexOf('const FIREBASE_AUTH_PROXY_ORIGIN')),ctx);
 state.read=(id=identity,query='')=>ctx.teacherReport({},id,new URL('https://manyingo.pages.dev/api/teacher-report'+query));
 state.item=ctx.teacherItem('fq012');return state;
}
test('teacher endpoint requires verified Google identity and explicit matching server grant',async()=>{
 assert.match(source,/payload.email_verified===true\?payload.email:null/);
 assert.ok(source.indexOf('const identity=await timed')<source.indexOf("url.pathname==='/api/teacher-report'"));
 const s=fixture();
 for(const override of [{provider:'anonymous'},{email:null},{uid:'x/y'}])
  assert.equal((await s.read({...identity,...override})).status,403);
 assert.equal(s.reads,0);
 for(const role of [null,{}, {enabled:'true',email:identity.email},{enabled:true,email:'wrong'}]){
  s.role=role;assert.equal((await s.read()).status,403);
 }
 assert.equal(s.queries,0);
});
test('cache is behind permission checks and contains only aggregates',async()=>{
 const s=fixture();
 assert.equal((await s.read(identity,'?check=1')).status,200);assert.equal(s.queries,0);
 assert.equal((await s.read(identity,'?days=100')).status,400);
 const at=new Date(Date.now()-60000).toISOString();
 for(let i=0;i<10;i++)s.docs.push({document:{name:'root/documents/users/private'+i+'/answerLogs/a',fields:{
  questionId:'fq012',questionVersion:s.item.version,answeredAt:at,isCorrect:false,selectedAnswer:'private-text'
 }}});
 assert.equal((await s.read()).data.rows.length,1);
 const report=(await s.read()).data;
 assert.equal(report.rows[0].n,10);assert.ok(report.rows[0].prompt);
 assert.doesNotMatch(JSON.stringify(report),/private|example.org/);
 assert.equal(s.queries,1);s.role.enabled=false;assert.equal((await s.read()).status,403);
 assert.equal(s.queries,1);
});
test('incomplete reads and missing index never return a partial report',async()=>{
 const s=fixture();
 s.failure={error:{status:'FAILED_PRECONDITION',message:'requires an index'}};
 assert.equal((await s.read()).data.error,'index-required');
 s.failure=null;s.docs=Array(5001).fill({document:{name:'root/documents/other/x/answerLogs/a'}});
 assert.equal((await s.read()).data.error,'reduce-window');
});
