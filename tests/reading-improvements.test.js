'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const catalog=loadReviewedCatalog();
const source=file=>fs.readFileSync(require.resolve('../public/'+file+'.js'),'utf8');

test('a first 具 mistake must not make 其 or polysemy an observed weakness',()=>{
 const store=new Map(),localStorage={getItem:key=>store.get(key)||null,setItem:(k,v)=>store.set(k,v)};
 const window={localStorage,ManjingoContent:catalog},context=vm.createContext({window,localStorage,console,document:{readyState:'loading',addEventListener(){}}});
 for(const file of ['curriculum-v1','question-metadata-v1','skill-mastery-v1','skill-evidence-v1','local-learning','skill-results-v1','weakness-panel'])vm.runInContext(source(file),context);
 const engine=window.ManjingoLocalLearning,api=window.ManjingoSkillResultsV1;
 engine.submit('kp_yueyang_context',false,{questionId:'p2q001',correctAnswer:'都',selectedAnswer:'工具'});
 const item=api.itemForSkill('lex.context-inference');
 assert.equal(item.record.attempts,1);
 assert.equal(item.record.evidence.eligibleAttempts,1);
 assert.equal(item.misconceptionWeight,1);
 for(const id of ['fw.qi','lex.polysemy']){
  assert.equal(api.itemForSkill(id).attempted,false);
  assert.equal(api.itemForSkill(id).misconceptionWeight,0);
 }
 engine.submit('kp_yueyang_context',true,{questionId:'cap1q026',correctAnswer:'岳陽樓',selectedAnswer:'岳陽樓'});
 assert.equal(api.itemForSkill('fw.qi').record.correctCount,1);
 assert.equal(api.itemForSkill('lex.context-inference').record.attempts,1);
 assert.equal(engine.getKnowledge('kp_yueyang_context').attempts,2);
 assert.equal(engine.getProgress().totalXp,8);
});
test('choice quality guard covers unique longest and shortest answers',()=>{
 const choices=catalog.questions.filter(q=>q.type==='choice');
 for(const q of choices){
  assert.equal(q.o.filter(o=>o===q.a).length,1,q.id);
  assert.doesNotMatch(q.explanation,/本題正確答案是/);
 }
 for(const [rows,max] of [[choices,.42],[choices.filter(q=>q.difficultyTier==='transfer'),.30]]){
  const fraction=sign=>rows.filter(q=>q.o.every(o=>o===q.a||sign*(o.length-q.a.length)>0)).length/rows.length;
  assert.ok(fraction(-1)<=max);
  assert.ok(fraction(1)<.21);
 }
});
test('every contrast exercise has a real clue and four distinct translation steps',()=>{
 const window={};vm.runInNewContext(source('reading-drills'),{window});
 const rows=window.ManyingoDrills.sets;
 assert.equal(new Set(rows.map(r=>r[0])).size,20);
 for(const [word,a,x,b,y,clue,why,translation,extra] of rows){
  assert.ok(a.includes(word)&&b.includes(word)&&b.includes(clue)&&b!==clue&&why.length>10,word);
  assert.notEqual(x,y);
  assert.equal(translation.split('｜').length,4);
  assert.equal(new Set([...translation.split('｜'),extra]).size,5);
 }
});
test('queued answers from before the option revision retain their original grades',()=>{
 const {verify}=require('../public/answer-verification-v1');
 const ctx=vm.createContext({});
 vm.runInContext(source('server-question-index'),ctx);
 for(const [id,legacy] of Object.entries(require('../scripts/legacy-choice-options.json'))){
  const q={id,...ctx.ManjingoServerQuestionIndex.get(id).data};
  for(const old of legacy.retired)assert.equal(verify(q,old).isCorrect,old===legacy.previousAnswer,id);
  assert.equal(verify(q,q.answer).isCorrect,true);
  assert.throws(()=>verify(q,'未列出的選項'));
 }
});
test('skill awards require verified skills across distinct domains',()=>{
 const window={};vm.runInNewContext(source('mastery-dashboard'),{window});
 const html=window.ManjingoMasteryDashboard.achievements;
 const items=[{skillId:'lex.polysemy',mastered:false,domain:'lex'}];
 assert.match(html({items}),/已達成 0/);
 items[0].mastered=true;
 assert.match(html({items}),/已達成 1/);
});
