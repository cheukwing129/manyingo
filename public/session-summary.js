(function(root,factory){
'use strict';
const api=factory(root);
if(typeof module==='object'&&module.exports)module.exports=api;
root.ManjingoSessionSummary=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const state={run:0,practiced:new Set(),revisit:new Set(),active:false,rendered:false,page:'home',targeted:false,remedial:false,reteach:false,kpId:null,skillId:null,answered:0,correct:0,xp:0,resolved:new Set(),wrongKps:new Set(),startMastery:new Map(),startStages:new Set(),startTotalXp:0};
function clean(v){return String(v==null?'':v).replace(/\s+/g,' ').trim()}
function esc(v){return clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function learning(){return root.ManjingoLocalLearning||null}
function content(){return root.ManjingoContent||null}
function mascotRuntime(){if(root.ManjingoMascotRuntime)return root.ManjingoMascotRuntime;if(typeof require==='function'){try{return require('./mascot-runtime.js')}catch(e){return null}}return null}
function isLesson(){return typeof location!=='undefined'&&/lesson\.html$/.test(location.pathname)}
function lessonParams(){try{return new URLSearchParams(location.search)}catch(e){return new URLSearchParams()}}
function snapshotMastery(){const engine=learning(),catalog=content(),map=new Map();if(!engine||!catalog)return map;(catalog.knowledgePoints||[]).filter(kp=>kp&&kp.teachable!==false).forEach(kp=>{const record=engine.getKnowledge(kp.kpId)||{};map.set(String(kp.kpId),Number(record.mastery)||0)});return map}
function unlockedStages(){const engine=learning(),catalog=content(),path=root.ManjingoLearningPath;if(!engine||!catalog||!path||typeof path.buildStages!=='function')return[];try{return path.buildStages(catalog.knowledgePoints,kpId=>engine.getKnowledge(kpId)||{mastery:0}).filter(stage=>stage&&stage.unlocked).map(stage=>clean(stage.title))}catch(e){return[]}}
function reset(options){const opts=options||{},params=lessonParams();state.active=true;state.rendered=false;state.page=opts.page|| (isLesson()?'lesson':'home');state.targeted=opts.targeted!=null?!!opts.targeted:state.page==='lesson'&&params.get('mode')==='practice';state.remedial=!!opts.remedial;state.reteach=!!opts.reteach;state.kpId=opts.kpId|| (state.page==='lesson'?params.get('kpId'):null);state.skillId=opts.skillId|| (state.page==='lesson'?params.get('skillId'):null);state.practiced=new Set();state.revisit=new Set();state.run=0;state.answered=0;state.correct=0;state.xp=0;state.startTotalXp=learning()&&typeof learning().getProgress==='function'?Number(learning().getProgress().totalXp)||0:0;state.resolved=new Set();state.wrongKps=new Set();state.startMastery=snapshotMastery();state.startStages=new Set(unlockedStages());return snapshot()}
function categoryText(){if(typeof document==='undefined'||!document.querySelector)return'';const category=document.querySelector('.lesson-category');return clean(category&&category.textContent)}
function remedialOnPage(){return /自適應補救/.test(categoryText())}
function reteachOnPage(){return /概念重教/.test(categoryText())}
function beginFromPage(){if(state.active)return snapshot();const lesson=isLesson(),params=lessonParams();return reset({page:lesson?'lesson':'home',targeted:lesson&&params.get('mode')==='practice',remedial:remedialOnPage(),reteach:reteachOnPage(),kpId:lesson?params.get('kpId'):null,skillId:lesson?params.get('skillId'):null})}
function xpInfo(text){const raw=clean(text),m=raw.match(/(?:本題獲得[： ]*|本題\s*\+|\+)(\d+)\s*XP/i);return{found:!!m,xp:m?Math.max(0,Number(m[1])||0):0}}
function parseXp(text){return xpInfo(text).xp}
function questionFor(feedback){const catalog=content();if(!catalog||!Array.isArray(catalog.questions)||!feedback)return null;const scope=feedback.closest&&((feedback.closest('#quiz'))||(feedback.closest('.lesson-content'))||(feedback.parentElement)),node=scope&&scope.querySelector&&scope.querySelector('.question,.lesson-question'),text=clean(node?.firstElementChild?.dataset?.sourceQuestion||node?.textContent);if(!text)return null;return catalog.questions.find(q=>clean(q&&q.q)===text)||null}
function kpLabel(kpId){const catalog=content(),kp=catalog&&Array.isArray(catalog.knowledgePoints)?catalog.knowledgePoints.find(item=>String(item.kpId)===String(kpId)):null;return kp?clean(kp.content||kp.type||kp.kpId):clean(kpId)}
function expectedFeedbackXp(feedback,raw,correct){const info=xpInfo(raw);if(info.found)return info.xp;if(!correct)return 0;const q=questionFor(feedback);if(!q)return 0;const baseXp=Number(q.baseXp!=null?q.baseXp:q.xp!=null?q.xp:8)||8,policy=root.ManjingoLearningPolicy;if(policy&&typeof policy.calculateXp==='function')return Math.max(0,Number(policy.calculateXp({baseXp,isCorrect:true,usedHint:false,attemptCount:1}))||0);return Math.max(1,Math.round(baseXp))}
// A single transient layer. Keep controls, focus and the reading column clear.
let burstLayer,burstTimer;
function clearBurst(){
 if(burstLayer)burstLayer.remove();
 burstLayer=null;
 clearTimeout(burstTimer);
}
function burst(level,promotion){
 const doc=root.document;
 if(!doc?.body?.append || doc.hidden || root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 clearBurst();
 const layer=doc.createElement('div');
 layer.className='ink-sky ink-sky-'+level;
 layer.setAttribute('aria-hidden','true');
 const count=({3:10,5:18,10:28,perfect:36,level:20})[level];
 const wide=level==='perfect'||level===10||level==='level';
 for(let i=0;i<count;i++){
  const flake=doc.createElement('i'),side=i%2?-1:1;
  const rand=()=>Math.random();
  const reach=(wide?12:5)+rand()*(wide?34:18);
  const rise=(wide?38:16)+rand()*(wide?57:40);
  flake.style.cssText='--x:'+side*reach+'vw;--y:-'+rise+'vh;--size:'+(5+rand()*10)+'px;--turn:'+side*(65+rand()*260)+'deg;--wait:'+rand()*160+'ms;--flight:'+((wide?920:580)+rand()*260)+'ms';
  layer.append(flake);
 }
 root.ManyingoRewards?.decorate(layer,level,promotion,wide);
 doc.body.append(layer);burstLayer=layer;
 burstTimer=setTimeout(clearBurst,wide?1770:1220);
}
function reward(feedback,run){
 if(!feedback?.dataset||![3,5,10].includes(run))return;
 feedback.dataset.combo=String(run);
 const message=feedback.querySelector?.('.feedback-mascot-message');
 if(message){
  message.textContent='連續答對 '+run+' 題！';
  feedback.dataset.feedbackRendered=clean(feedback.textContent);
 }
 burst(run);
}
function scoreMotion(host,correct,total){
 if(!total||!host?.querySelector)return;
 clearBurst();
 const panel=host.querySelector('.xp-settlement');
 const growth=panel&&xpGrowth()?.journey?.(panel.dataset.xpBefore,panel.dataset.xpEarned);
 const promotion=growth?.levelsGained?growth:null;
 if(correct===total)burst('perfect',promotion);
 else if(promotion)burst('level',promotion);
 const score=host.querySelector('.session-summary-metrics strong,.stage3-summary-score');
 if(!score||!correct||!root.requestAnimationFrame)return;
 const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)');
 if(reduced?.matches)return;
 // Keep the final text in the accessibility tree throughout the visual count.
 const start=root.performance.now();
 function step(now){
  const t=Math.min(1,Math.max(0,(now-start)/860));
  if(!score.isConnected||reduced?.matches||t===1){delete score.dataset.tally;return}
  score.dataset.tally=Math.floor(correct*(1-(1-t)**3))+' / '+total;
  root.requestAnimationFrame(step);
 }
 step(start);
}
function ring(data){
 if(!data.answered)return '';
 const progress=data.correct/data.answered*100;
 return '<svg class="ink-ring" aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="47"/><circle cx="50" cy="50" r="47" pathLength="100" stroke-dasharray="'+progress+' 100"/></svg>';
}
function countFeedback(feedback){if(!feedback||!feedback.classList)return false;const correct=feedback.classList.contains('correct'),wrong=feedback.classList.contains('wrong'),raw=clean(feedback.textContent);if((!correct&&!wrong)||!raw)return false;if(!state.active)beginFromPage();const dataset=feedback.dataset||null,currentXp=expectedFeedbackXp(feedback,raw,correct),already=!!(dataset&&dataset.sessionSummaryCounted==='1');let changed=false;if(already){const previousXp=Math.max(0,Number(dataset.sessionSummaryXp)||0);if(currentXp!==previousXp){state.xp+=currentXp-previousXp;dataset.sessionSummaryXp=String(currentXp);changed=true}if(/修正這個錯誤模式/.test(raw)){const question=questionFor(feedback),before=state.resolved.size;if(question&&question.kpId)state.resolved.add(String(question.kpId));if(state.resolved.size!==before)changed=true}return changed}if(dataset){dataset.sessionSummaryCounted='1';dataset.sessionSummaryXp=String(currentXp)}const answeredQuestion=questionFor(feedback);
 if(answeredQuestion){
  const meta=root.ManjingoQuestionMetadataV1,skill=(meta?.annotate?.(answeredQuestion)||answeredQuestion).skillIds?.[0];
  const label=root.ManjingoCurriculumV1?.skill?.(skill)?.label;
  if(label)(correct?state.practiced:state.revisit).add(label);
 }
 state.run=correct?state.run+1:0;reward(feedback,state.run);
 state.answered+=1;if(correct)state.correct+=1;else{const question=questionFor(feedback);if(question&&question.kpId)state.wrongKps.add(String(question.kpId))}state.xp+=currentXp;if(/修正這個錯誤模式/.test(raw)){const question=questionFor(feedback);if(question&&question.kpId)state.resolved.add(String(question.kpId))}return true}
function masteryDelta(){const after=snapshotMastery();let delta=0;state.startMastery.forEach((before,kpId)=>{delta+=(Number(after.get(kpId))||0)-(Number(before)||0)});return delta}
function newStages(){return unlockedStages().filter(title=>title&&!state.startStages.has(title))}
function snapshot(){return{run:state.run,active:state.active,rendered:state.rendered,page:state.page,targeted:state.targeted,remedial:state.remedial,reteach:state.reteach,kpId:state.kpId,skillId:state.skillId,answered:state.answered,correct:state.correct,xp:state.xp,resolved:Array.from(state.resolved),wrongKps:Array.from(state.wrongKps),startStages:Array.from(state.startStages)}}
function deltaText(value){const n=Number(value)||0;return n>0?'+'+n:n<0?'−'+Math.abs(n):'持平'}
function progressSignal(value){const n=Number(value)||0;if(n>0)return{value:'有進步',label:'本輪進步'};if(n<0)return{value:'已調整',label:'複習安排'};return{value:'已更新',label:'學習紀錄'}}
function misconceptionWeight(record){return Object.values(record&&record.misconceptions||{}).reduce((sum,item)=>sum+Math.max(0,Number(item&&item.count)||0),0)}
function persistentWrongSignal(kpIds){const engine=learning();if(!engine||typeof engine.getKnowledge!=='function')return false;return Array.from(new Set((kpIds||[]).map(String).filter(Boolean))).some(kpId=>{const record=engine.getKnowledge(kpId)||{},remediation=typeof engine.getRemediationStatus==='function'?(engine.getRemediationStatus(kpId)||{}):{},learningState=remediation.learningState||{};return Math.max(0,Number(record.attempts)||0)>=3||Math.max(0,Number(record.wrongCount)||0)>=2||misconceptionWeight(record)>=2||Number(learningState.priority||0)>=3||!!remediation.needsRemediation||!!remediation.needsConceptReteach})}
function lessonInterventionOutcome(kpId,skillId){const engine=learning();if(!engine)return{key:'none',stable:false,needsAttention:false};let status={};if(skillId&&typeof engine.getSkillRemediationStatus==='function')status=engine.getSkillRemediationStatus(skillId)||{};else if(kpId&&typeof engine.getRemediationStatus==='function')status=engine.getRemediationStatus(kpId)||{};const learningState=status.learningState||{},key=String(learningState.key||''),stable=['remedial-effective','reteach-effective','targeted-effective'].includes(key),needsAttention=!stable&&(['remedial','reteach','observe'].includes(key)||Number(learningState.priority||0)>0||!!status.needsRemediation||!!status.needsConceptReteach);return{key,stable,needsAttention,label:learningState.label||''}}
function lessonAction(data){if(!(data&&data.targeted))return{href:'./index.html#learningPath',label:'回到學習路徑'};if(data.remedial||data.reteach){const outcome=data.interventionOutcome||lessonInterventionOutcome(data.kpId,data.skillId);if(outcome&&outcome.needsAttention&&!outcome.stable)return{href:'./index.html#weaknessPanel',label:'查看學習重點'}}return{href:'./index.html#masteryDashboard',label:'查看學習成果'}}
function recommend(data){if(data.page==='lesson')return lessonAction(data);if(data.persistentWeakness)return{href:'#weaknessPanel',label:'查看學習重點'};if(data.unlockedStages.length)return{href:'#learningPath',label:'看看新解鎖內容'};return{href:'#masteryDashboard',label:'查看學習成果'}}
function model(extra){const base=extra||{},answered=Math.max(0,Number(base.answered!=null?base.answered:state.answered)||0),correct=Math.max(0,Math.min(answered,Number(base.correct!=null?base.correct:state.correct)||0)),delta=Number(base.masteryDelta!=null?base.masteryDelta:masteryDelta())||0,resolvedIds=Array.isArray(base.resolved)?base.resolved:Array.from(state.resolved),unlocked=Array.isArray(base.unlockedStages)?base.unlockedStages:newStages(),page=base.page||state.page,targeted=base.targeted!=null?!!base.targeted:state.targeted,remedial=base.remedial!=null?!!base.remedial:state.remedial,reteach=base.reteach!=null?!!base.reteach:state.reteach,kpId=base.kpId||state.kpId,skillId=base.skillId||state.skillId,wrongKpIds=Array.isArray(base.wrongKps)?base.wrongKps:Array.from(state.wrongKps),persistentWeakness=base.persistentWeakness!=null?!!base.persistentWeakness:persistentWrongSignal(wrongKpIds),interventionOutcome=base.interventionOutcome||((page==='lesson'&&(remedial||reteach))?lessonInterventionOutcome(kpId,skillId):null),title=base.title||(page==='lesson'?(reteach?'概念重教完成':remedial?'補救驗證完成':targeted?'弱點補強完成':'本課完成'):'今日學習完成'),data={page,targeted,remedial,reteach,kpId,skillId,interventionOutcome,kpLabel:base.kpLabel||kpLabel(kpId),title,answered,correct,wrong:Math.max(0,answered-correct),wrongKpIds:wrongKpIds.map(String),persistentWeakness,xp:Math.max(0,Number(base.xp!=null?base.xp:state.xp)||0),masteryDelta:delta,resolvedLabels:resolvedIds.map(kpLabel).filter(Boolean),unlockedStages:unlocked.map(clean).filter(Boolean)};data.action=base.action||recommend(data);return data}
function celebrationCopy(data,accuracy){if(!data.answered)return'進度已更新！';if(accuracy===100&&!data.wrong)return'全對！太棒了！';if(accuracy>=80)return'很穩，繼續保持！';if(data.wrong)return'完成了，錯題也會變成下一步。';return'今天完成啦！'}
const FALLBACK_MASCOT_ASSETS=Object.freeze({neutral:'./mascot/v2/neutral.svg',happy:'./mascot/v2/complete.svg',celebrate:'./mascot/v2/celebrate.svg'});
const MASCOT_ASSETS=Object.freeze(Object.fromEntries(Object.keys(FALLBACK_MASCOT_ASSETS).map(name=>{const runtime=mascotRuntime();return[name,name==='happy'&&runtime&&runtime.completionAsset?runtime.completionAsset:runtime&&typeof runtime.asset==='function'?runtime.asset(name):FALLBACK_MASCOT_ASSETS[name]]})));
function mascotState(data,accuracy){if(!data||!data.answered)return'neutral';if(accuracy===100&&!data.wrong||data.unlockedStages&&data.unlockedStages.length)return'celebrate';return'happy'}
function mascotAsset(name){const runtime=mascotRuntime();if(name==='happy'&&runtime&&runtime.completionAsset)return runtime.completionAsset;if(runtime&&typeof runtime.asset==='function')return runtime.asset(name);return FALLBACK_MASCOT_ASSETS[name]||FALLBACK_MASCOT_ASSETS.neutral}
function xpGrowth(){if(root.ManjingoXpGrowth)return root.ManjingoXpGrowth;if(typeof require==='function')return require('./xp-growth.js');return null}
function markup(input,data=model(input)){const accuracy=data.answered?Math.round(data.correct/data.answered*100):0,impact=[],mascot=mascotState(data,accuracy),progress=progressSignal(data.masteryDelta);const successful=[...state.practiced].filter(x=>!state.revisit.has(x));
 if(successful.length)impact.push('本輪答對的技能包括「'+successful.slice(0,3).join('」、「')+'」。');
 if(state.revisit.size)impact.push('下次可重溫「'+[...state.revisit].slice(0,2).join('」、「')+'」。');
 if(data.resolvedLabels.length)impact.push('已修正：'+data.resolvedLabels.slice(0,3).join('、'));if(data.unlockedStages.length)impact.push('新解鎖：'+data.unlockedStages.join('、'));if(data.page==='lesson'&&data.kpLabel&&data.masteryDelta>0)impact.push('「'+data.kpLabel+'」掌握度提升 '+data.masteryDelta);if(!impact.length)impact.push(data.wrong?'答錯內容已加入之後的優先複習。':'本輪學習已記錄，下次會按最新掌握度安排。');return '<div class="session-summary done" role="status"><div class="session-summary-header"><div class="session-summary-copy"><h3>'+esc(data.title)+'</h3><p class="session-summary-celebration">'+esc(celebrationCopy(data,accuracy))+'</p><p class="session-summary-lead">'+(data.answered?'完成 '+data.answered+' 題 · 正確率 '+accuracy+'%':'學習進度已更新')+'</p></div><div class="session-summary-icon mascot-celebrate mascot-state-'+mascot+'" aria-label="小墨靈：'+esc(celebrationCopy(data,accuracy))+'">'+ring(data)+'<img src="'+esc(mascotAsset(mascot))+'" width="128" height="128" alt="" aria-hidden="true">'+(data.answered&&!data.wrong?'<b class="ink-seal">全對</b>':'')+'</div></div><div class="session-summary-metrics"><div><strong>'+data.correct+' / '+data.answered+'</strong><span>答對</span></div><div><strong>+'+data.xp+'</strong><span>XP</span></div><div><strong>'+esc(progress.value)+'</strong><span>'+esc(progress.label)+'</span></div></div>'+(xpGrowth()?xpGrowth().summaryMarkup(input&&input.beforeXp!=null?input.beforeXp:state.startTotalXp,data.xp):'')+'<div class="session-summary-impact"><strong>這一輪的改變</strong>'+impact.map(line=>'<p>'+esc(line)+'</p>').join('')+'</div><a class="action action-link session-summary-action" href="'+esc(data.action.href)+'">'+esc(data.action.label)+'</a></div>'}
function render(host,input){if(!host)return false;const data=model(input);host.innerHTML=markup(input,data);scoreMotion(host,data.correct,data.answered);if(xpGrowth())xpGrowth().animateSummary(host);return true}
function renderHomeCompletion(){if(typeof document==='undefined'||state.rendered)return false;const done=document.querySelector('#quiz .done');if(!done)return false;if(!state.active)beginFromPage();const host=document.getElementById('quiz');if(!host)return false;render(host,{page:'home'});const status=document.getElementById('status');if(status)status.textContent='📱 今日學習完成';state.rendered=true;return true}
function renderLessonCompletion(){if(typeof document==='undefined'||state.rendered)return false;const complete=document.querySelector('#lessonApp .lesson-complete');if(!complete||complete.classList.contains('session-summary'))return false;if(!state.active)beginFromPage();const host=complete.closest('.lesson-content')||complete.parentElement;if(!host)return false;render(host,{page:'lesson'});state.rendered=true;return true}
function scan(rootNode){if(typeof document==='undefined')return;if(rootNode&&rootNode.matches&&rootNode.matches('.feedback'))countFeedback(rootNode);if(rootNode&&rootNode.querySelectorAll)rootNode.querySelectorAll('.feedback').forEach(countFeedback);renderHomeCompletion();renderLessonCompletion()}
function install(){if(typeof document==='undefined')return false;if(isLesson()&&document.querySelector('.lesson-question'))beginFromPage();root.addEventListener?.('pagehide',clearBurst);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearBurst()});
 root.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',event=>{if(event.matches)clearBurst()});
 document.addEventListener('click',event=>{
 if(burstLayer&&event.target?.closest?.('#next,#lessonNext,#stage3Next,#stage3Back,#stage3Retry,.home-tab,.session-summary-action,#start,#startPractice'))clearBurst();
 const target=event.target&&event.target.closest?event.target.closest('#start,#startPractice,#startRemedialPractice,#startConceptReteach'):null;if(!target)return;const lesson=isLesson(),params=lessonParams();reset({page:lesson?'lesson':'home',targeted:lesson&&params.get('mode')==='practice',remedial:target.id==='startRemedialPractice'||remedialOnPage(),reteach:target.id==='startConceptReteach'||reteachOnPage(),kpId:lesson?params.get('kpId'):null,skillId:lesson?params.get('skillId'):null})},true);scan(document);if(typeof MutationObserver!=='function'||!document.body)return true;const observer=new MutationObserver(records=>records.forEach(record=>{if(record.target&&record.target.classList&&record.target.classList.contains('feedback'))countFeedback(record.target);record.addedNodes&&record.addedNodes.forEach(scan);renderHomeCompletion();renderLessonCompletion()}));observer.observe(document.body,{childList:true,subtree:true,characterData:true});api.observer=observer;return true}
const api={reward,scoreMotion,clean,parseXp,deltaText,progressSignal,misconceptionWeight,persistentWrongSignal,lessonInterventionOutcome,lessonAction,recommend,model,markup,render,reset,snapshot,masteryDelta,newStages,countFeedback,questionFor,remedialOnPage,reteachOnPage,celebrationCopy,mascotRuntime,mascotState,mascotAsset,MASCOT_ASSETS,FALLBACK_MASCOT_ASSETS,install,observer:null};
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install()}
return api;
});