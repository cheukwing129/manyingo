const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const summary=require('../public/session-summary.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('daily session summary keeps initial mistakes in results instead of calling them confirmed weaknesses',()=>{
 const data=summary.model({page:'home',answered:10,correct:8,xp:64,masteryDelta:12,resolved:['kp_virtual_yi'],unlockedStages:[],persistentWeakness:false});
 assert.equal(data.wrong,2);
 assert.equal(data.action.href,'#masteryDashboard');
 assert.equal(data.action.label,'查看學習成果');
 const html=summary.markup({page:'home',answered:10,correct:8,xp:64,masteryDelta:12,resolved:['kp_virtual_yi'],unlockedStages:[],persistentWeakness:false});
 assert.match(html,/session-summary done/);
 assert.match(html,/8 \/ 10/);
 assert.match(html,/\+64/);
 assert.match(html,/有進步/);
 assert.match(html,/本輪進步/);
 assert.doesNotMatch(html,/掌握度淨變化/);
 assert.match(html,/已修正：kp_virtual_yi/);
});

test('session progress metric translates internal mastery delta into learner-facing states',()=>{
 assert.deepEqual(summary.progressSignal(12),{value:'有進步',label:'本輪進步'});
 assert.deepEqual(summary.progressSignal(0),{value:'已更新',label:'學習紀錄'});
 assert.deepEqual(summary.progressSignal(-4),{value:'已調整',label:'複習安排'});
 assert.doesNotMatch(summary.markup({page:'home',answered:10,correct:7,xp:48,masteryDelta:-4,unlockedStages:[],persistentWeakness:false}),/−4|掌握度淨變化/);
});

test('persistent wrong evidence takes priority and routes to learning focus',()=>{
 const data=summary.model({page:'home',answered:10,correct:8,xp:64,masteryDelta:4,resolved:[],unlockedStages:['句式'],persistentWeakness:true});
 assert.equal(data.action.href,'#weaknessPanel');
 assert.equal(data.action.label,'查看學習重點');
});

test('perfect daily session prioritizes newly unlocked learning path content',()=>{
 const data=summary.model({page:'home',answered:10,correct:10,xp:80,masteryDelta:20,resolved:[],unlockedStages:['句式']});
 assert.equal(data.wrong,0);
 assert.equal(data.action.href,'#learningPath');
 assert.equal(data.action.label,'看看新解鎖內容');
 assert.match(summary.markup({page:'home',answered:10,correct:10,xp:80,masteryDelta:20,resolved:[],unlockedStages:['句式']}),/新解鎖：句式/);
});

test('persistent signal detector only escalates repeated evidence from wrong items',()=>{
 const previous=global.ManjingoLocalLearning;
 global.ManjingoLocalLearning={
  getKnowledge(id){return id==='early'?{attempts:1,wrongCount:1,misconceptions:{m:{count:1}}}:{attempts:3,wrongCount:2,misconceptions:{m:{count:2}}}},
  getRemediationStatus(){return{needsRemediation:false}}
 };
 assert.equal(summary.persistentWrongSignal(['early']),false);
 assert.equal(summary.persistentWrongSignal(['persistent']),true);
 global.ManjingoLocalLearning=previous;
});

test('home completion actions stay hash-only while lesson completion keeps an index route',()=>{
 const home=summary.model({page:'home',answered:10,correct:10,unlockedStages:[],persistentWeakness:false});
 assert.equal(home.action.href,'#masteryDashboard');
 const lesson=summary.model({page:'lesson',targeted:true,answered:5,correct:5,unlockedStages:[]});
 assert.equal(lesson.action.href,'./index.html#masteryDashboard');
});

test('lesson completion routes intervention outcomes instead of always returning to results',()=>{
 const targeted=summary.model({page:'lesson',targeted:true,remedial:false,reteach:false,kpId:'kp_virtual_yi',kpLabel:'以',answered:5,correct:4,xp:32,masteryDelta:9,unlockedStages:[]});
 assert.equal(targeted.title,'弱點補強完成');
 assert.equal(targeted.action.href,'./index.html#masteryDashboard');
 assert.match(summary.markup({page:'lesson',targeted:true,kpId:'kp_virtual_yi',kpLabel:'以',answered:5,correct:4,xp:32,masteryDelta:9,unlockedStages:[]}),/「以」掌握度提升 9/);
 const remedial=summary.model({page:'lesson',targeted:true,remedial:true,answered:2,correct:2,xp:16,masteryDelta:4,unlockedStages:[],interventionOutcome:{key:'remedial-effective',stable:true,needsAttention:false}});
 assert.equal(remedial.title,'補救驗證完成');
 assert.equal(remedial.action.href,'./index.html#masteryDashboard');
 assert.equal(remedial.action.label,'查看學習成果');
 const reteach=summary.model({page:'lesson',targeted:true,reteach:true,answered:3,correct:2,xp:16,masteryDelta:3,unlockedStages:[],interventionOutcome:{key:'observe',stable:false,needsAttention:true}});
 assert.equal(reteach.title,'概念重教完成');
 assert.equal(reteach.action.href,'./index.html#weaknessPanel');
 assert.equal(reteach.action.label,'查看學習重點');
});

test('lesson intervention outcome reuses the installed practice-effectiveness learning state',()=>{
 const previous=global.ManjingoLocalLearning;
 global.ManjingoLocalLearning={
  getSkillRemediationStatus(){return{learningState:{key:'reteach-effective',label:'概念重教有效',priority:0}}}
 };
 assert.deepEqual(summary.lessonInterventionOutcome('kp_virtual_yi','fw.yi'),{key:'reteach-effective',stable:true,needsAttention:false,label:'概念重教有效'});
 global.ManjingoLocalLearning={
  getSkillRemediationStatus(){return{learningState:{key:'reteach',label:'需要概念重教',priority:4},needsConceptReteach:true}}
 };
 assert.deepEqual(summary.lessonInterventionOutcome('kp_virtual_yi','fw.yi'),{key:'reteach',stable:false,needsAttention:true,label:'需要概念重教'});
 global.ManjingoLocalLearning=previous;
});

test('session summary counts provisional XP once and accepts delayed confirmed XP without duplicating the answer',()=>{
 global.ManjingoContent={questions:[{q:'測試題',kpId:'kp_test',baseXp:8}],knowledgePoints:[]};
 const scope={querySelector:()=>({textContent:'測試題'})};
 const feedback={
  classList:{contains:name=>name==='correct'},
  dataset:{},
  textContent:'答對了！',
  closest:()=>scope,
  parentElement:scope
 };
 summary.reset({page:'home'});
 assert.equal(summary.countFeedback(feedback),true);
 let state=summary.snapshot();
 assert.equal(state.answered,1);
 assert.equal(state.correct,1);
 assert.equal(state.xp,8);
 feedback.textContent='答對了！ 本題獲得：10 XP';
 assert.equal(summary.countFeedback(feedback),true);
 state=summary.snapshot();
 assert.equal(state.answered,1);
 assert.equal(state.correct,1);
 assert.equal(state.xp,10);
 delete global.ManjingoContent;
});

test('session summary is loaded after answer feedback and preserves homepage completion status',()=>{
 const catalog=read('public/home-shell.js'),runtime=read('public/session-summary.js'),css=read('public/app-ui.css');
 assert.match(catalog,/feedback-ui\.js.*session-summary\.js/);
 assert.match(runtime,/📱 今日學習完成/);
 assert.match(runtime,/class="session-summary done"/);
 assert.match(runtime,/自適應補救/);
 assert.match(runtime,/概念重教/);
 assert.match(runtime,/startConceptReteach/);
 assert.match(css,/Learning session completion/);
 assert.match(css,/\.session-summary-metrics/);
 assert.match(css,/\.session-summary-impact/);
});

test('completion shares a responsive side-by-side header without depending on feedback runtime styles',()=>{
 const css=read('public/app-ui.css'),html=summary.markup({answered:10,correct:7,unlockedStages:[]});
 assert.match(html,/session-summary-header/);assert.match(html,/session-summary-copy/);assert.ok(html.indexOf('<h3>')<html.indexOf('session-summary-icon'));
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) 128px/);assert.match(css,/grid-template-columns:minmax\(0,1fr\) 96px/);
 assert.match(css,/width:128px;height:128px/);assert.match(css,/width:96px;height:96px/);
 assert.doesNotMatch(html,/<img[^>]*>\s*<span>/);assert.match(html,/完成 10 題/);
});

test('summary can initialize after DOM ready before its global API is published',()=>{
 const vm=require('node:vm');
 let observed=0;
 class Observer{observe(){observed++}}
 const document={readyState:'complete',body:{},addEventListener(){},querySelector(){return null},querySelectorAll(){return[]}};
 const context={document,MutationObserver:Observer,URLSearchParams,console};
 vm.createContext(context);
 vm.runInContext(read('public/session-summary.js'),context);
 assert.ok(context.ManjingoSessionSummary.observer instanceof Observer);
 assert.equal(observed,1);
 assert.equal(typeof context.ManjingoSessionSummary.reset,'function');
});

test('a rounded 100 percent with an actual wrong answer never uses the perfect-session celebration',()=>{
 const data=summary.model({answered:200,correct:199,unlockedStages:[]});
 assert.equal(summary.mascotState(data,100),'happy');
 assert.notEqual(summary.celebrationCopy(data,100),'全對！太棒了！');
 const html=summary.markup({answered:200,correct:199,unlockedStages:[]});
 assert.match(html,/v2\/complete\.svg/);assert.doesNotMatch(html,/全對！太棒了！/);
});

test('answer milestones count one verdict per question and reset after a miss or restart',()=>{
 summary.reset({page:'lesson'});
 function answer(correct){
  const feedback={dataset:{},classList:{contains:name=>name===(correct?'correct':'wrong')},textContent:correct?'答對了！':'這題答錯了'};
  summary.countFeedback(feedback);
  feedback.textContent+=' 本題獲得：10 XP';
  summary.countFeedback(feedback);
  return feedback.dataset.combo;
 }
 for(let n=1;n<=11;n++)assert.equal(answer(true),[3,5,10].includes(n)?String(n):undefined);
 assert.equal(summary.snapshot().answered,11);
 assert.equal(summary.snapshot().xp,110);
 answer(false);
 assert.equal(summary.snapshot().run,0);
 assert.equal(answer(true),undefined);
 assert.equal(summary.reset({page:'home'}).run,0);
});

test('only a complete perfect result receives a seal, rings retain the actual ratio',()=>{
 const view=(correct,answered)=>summary.markup({correct,answered,unlockedStages:[]});
 assert.match(view(3,3),/class="ink-seal"/);
 assert.match(view(3,4),/stroke-dasharray="75 100"/);
 assert.doesNotMatch(view(199,200),/class="ink-seal"/);
 assert.doesNotMatch(view(0,0),/ink-seal|ink-ring/);
});
