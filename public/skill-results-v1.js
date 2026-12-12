(function(root,factory){
'use strict';
const api=factory(root);
if(typeof module==='object'&&module.exports)module.exports=api;
root.ManjingoSkillResultsV1=api;
if(root.window&&root.window!==root)root.window.ManjingoSkillResultsV1=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const ICONS={lex:'📖',fw:'🔤',syn:'🧩',read:'📚',trans:'✍️',transfer:'🎯'};
function runtime(){return root&&root.window||root}
function curriculum(){const r=runtime();return r&&r.ManjingoCurriculumV1||null}
function masteryApi(){const r=runtime();return r&&r.ManjingoSkillMasteryV1||null}
function evidenceApi(){const r=runtime();return r&&r.ManjingoSkillEvidenceV1||null}
function metadata(){const r=runtime();return r&&r.ManjingoQuestionMetadataV1||null}
function learning(){const r=runtime();return r&&r.ManjingoLocalLearning||null}
function content(){const r=runtime();return r&&r.ManjingoContent||null}
function policy(){const r=runtime();return r&&r.ManjingoPracticeEffectiveness||null}
function unique(values){return Array.from(new Set((values||[]).map(String).filter(Boolean)))}
function coreSkills(){const c=curriculum();return c&&typeof c.coreSkills==='function'?c.coreSkills():c&&Array.isArray(c.skills)?c.skills.filter(s=>Number(s.stage)<=2):[]}
function domains(){const c=curriculum(),ids=new Set(coreSkills().map(s=>String(s.domain)));return(c&&Array.isArray(c.domains)?c.domains:[]).filter(d=>ids.has(String(d.id))).map(d=>({...d,icon:ICONS[d.id]||'📘'}))}
function skill(skillId){const id=String(skillId||''),c=curriculum();return c&&typeof c.skill==='function'?c.skill(id):coreSkills().find(s=>String(s.id)===id)||null}
// Reuse one annotation pass during a synchronous dashboard or planning render.
let annotations;
function annotatedQuestions(){
 const c=content(),list=c&&Array.isArray(c.questions)?c.questions:[],m=metadata();
 if(!m||typeof m.annotateAll!=='function')return list;
 if(annotations?.source===list&&annotations.size===list.length&&annotations.api===m)return annotations.rows;
 const entry={source:list,size:list.length,api:m,rows:m.annotateAll(list)};
 annotations=entry;
 Promise.resolve().then(()=>{if(annotations===entry)annotations=null});
 return entry.rows;
}
function kpIdsForSkill(skillId){
 const id=String(skillId||'');if(!id)return[];
 const ids=[],api=masteryApi(),c=curriculum();
 if(api&&typeof api.kpIdsForSkill==='function')ids.push(...api.kpIdsForSkill(id));
 const migration=c&&c.migration&&typeof c.migration==='object'?c.migration:{};
 for(const[kpId,rule]of Object.entries(migration))if(rule&&Array.isArray(rule.targetSkillIds)&&rule.targetSkillIds.map(String).includes(id))ids.push(kpId);
 for(const q of annotatedQuestions())if(q&&q.kpId&&Array.isArray(q.skillIds)&&q.skillIds.map(String).includes(id))ids.push(q.kpId);
 return unique(ids);
}
function wasAttempted(record){return !!(record&&(Number(record.attempts)>0||Number(record.correctCount)>0||Number(record.wrongCount)>0||record.lastAnsweredAt||Number(record.mastery)>0))}
function neutralState(){return{key:'none',label:'暫無補強紀錄',priority:0,actionable:false,tone:'neutral',targeted:{sessions:0,totalDelta:0,averageAccuracy:0},intervention:{hasIntervention:false}}}
function practiceHistory(){const e=learning();return e&&typeof e.getPracticeHistory==='function'?(e.getPracticeHistory({days:7,limit:200})||[]):[]}
function historyForKp(kpId,history){return(history||practiceHistory()).filter(x=>String(x&&x.kpId||'')===String(kpId))}
function historiesForSkill(skillId,history){const id=String(skillId||''),ids=new Set(kpIdsForSkill(id)),source=history||practiceHistory();return source.filter(x=>{const tagged=String(x&&x.skillId||'');if(tagged)return tagged===id;return ids.has(String(x&&x.kpId||''))})}
function practiceStateForKp(kpId,history){const e=learning(),p=policy(),list=historyForKp(kpId,history),record=e&&typeof e.getKnowledge==='function'?e.getKnowledge(kpId):{},currentMastery=Number(record&&record.mastery)||0;if(p&&typeof p.learningState==='function')return p.learningState(list,{currentMastery});if(e&&typeof e.getRemediationStatus==='function'){const status=e.getRemediationStatus(kpId)||{};if(status.learningState)return status.learningState;if(status.needsConceptReteach)return{key:'reteach',label:'需要概念重教',priority:4,actionable:true,tone:'danger'};if(status.needsRemediation)return{key:'remedial',label:'需要補救',priority:3,actionable:true,tone:'warning'}}return neutralState()}
function migrationRank(kpId,skillId){const c=curriculum(),rule=c&&(typeof c.migrationFor==='function'?c.migrationFor(kpId):c.migration&&c.migration[kpId]);if(!rule||!Array.isArray(rule.targetSkillIds)||!rule.targetSkillIds.map(String).includes(String(skillId)))return 9;return rule.action==='retain'?0:rule.action==='refactor'?1:rule.action==='merge'?2:3}
function actionKpForSkill(skillId,history){const e=learning(),ids=kpIdsForSkill(skillId);if(!ids.length)return'';const ranked=ids.map((kpId,index)=>{const record=e&&typeof e.getKnowledge==='function'?e.getKnowledge(kpId):{},state=practiceStateForKp(kpId,history);return{kpId,index,state,mastery:Number(record&&record.mastery)||0,attempts:Number(record&&record.attempts)||0,rank:migrationRank(kpId,skillId)}}).sort((a,b)=>(Number(b.state&&b.state.priority)||0)-(Number(a.state&&a.state.priority)||0)||a.mastery-b.mastery||a.rank-b.rank||b.attempts-a.attempts||a.index-b.index);return ranked[0].kpId}
function misconceptionWeight(kpIds,skillId){const e=learning();if(!e||typeof e.getKnowledge!=='function')return 0;return kpIds.reduce((sum,kpId)=>{const record=e.getKnowledge(kpId)||{};return sum+Object.values(record.misconceptions||{}).filter(x=>{const q=content()?.questions?.find(q=>q.id===x?.questionId);return q&&(metadata()?.annotate?.(q)||q).skillIds?.[0]===skillId}).reduce((n,x)=>n+Math.max(0,Number(x&&x.count)||0),0)},0)}
function recordForSkill(skillId){const api=masteryApi(),e=learning(),ids=kpIdsForSkill(skillId);if(api&&typeof api.getSkillMastery==='function')return api.getSkillMastery(skillId,{engine:e,kpIds:ids});return{skillId:String(skillId),mastery:0,attempts:0,lastCorrect:null,lastAnsweredAt:null,kpIds:ids,source:'unlearned'}}
function practiceStateForSkill(skillId,history){const ids=kpIdsForSkill(skillId),e=learning(),p=policy(),actionKpId=actionKpForSkill(skillId,history);if(p&&typeof p.stateForSkill==='function'){const state=p.stateForSkill(skillId,ids,e)||neutralState();return{...state,kpId:actionKpId||ids[0]||''}}if(e&&typeof e.getSkillRemediationStatus==='function'){const status=e.getSkillRemediationStatus(skillId,ids)||{};if(status.learningState)return{...status.learningState,kpId:actionKpId||ids[0]||''}}let best={...neutralState(),kpId:actionKpId};for(const kpId of ids){const state=practiceStateForKp(kpId,history);if((Number(state&&state.priority)||0)>(Number(best.priority)||0))best={...state,kpId};else if(best.key==='none'&&state&&state.key!=='none')best={...state,kpId}}return best}
function itemForSkill(skillId,history){const def=skill(skillId);if(!def)return null;const record=recordForSkill(skillId),mastery=Math.max(0,Math.min(100,Number(record&&record.mastery)||0)),attempted=wasAttempted(record),state=practiceStateForSkill(skillId,history),kpIds=kpIdsForSkill(skillId),weight=misconceptionWeight(kpIds,skillId),lastCorrect=record&&record.lastCorrect,weak=attempted&&(mastery<60||lastCorrect===false||Number(state.priority)>=3),actionKpId=state.kpId||actionKpForSkill(skillId,history),evidence=evidenceApi(),verification=evidence&&typeof evidence.assess==='function'?evidence.assess(record):{verified:false,state:mastery>=90?'provisional':attempted?'practicing':'unassessed',checks:{}};return{skillId:String(def.id),label:def.label||def.id,domain:String(def.domain||''),stage:Number(def.stage)||0,mastery,attempted,mastered:attempted&&verification.verified,provisional:attempted&&verification.state==='provisional',verification,weak,lastCorrect,misconceptionWeight:weight,practiceState:state,kpIds,actionKpId,source:record&&record.source||'unlearned',record}}
function allItems(){const history=practiceHistory();return coreSkills().map(s=>itemForSkill(s.id,history)).filter(Boolean)}
function build(){const items=allItems(),defs=domains(),groups=defs.map(d=>{const list=items.filter(x=>x.domain===String(d.id)),masterySum=list.reduce((n,x)=>n+x.mastery,0),kpIds=unique(list.flatMap(x=>x.kpIds));return{id:String(d.id),title:d.label||d.id,icon:d.icon,total:list.length,attempted:list.filter(x=>x.attempted).length,unattempted:list.filter(x=>!x.attempted).length,mastered:list.filter(x=>x.mastered).length,provisional:list.filter(x=>x.provisional).length,weak:list.filter(x=>x.weak).length,average:list.length?Math.round(masterySum/list.length):0,skillIds:list.map(x=>x.skillId),kpIds,items:list}}),total=items.length,masterySum=items.reduce((n,x)=>n+x.mastery,0);return{overall:total?Math.round(masterySum/total):0,total,attempted:items.filter(x=>x.attempted).length,unattempted:items.filter(x=>!x.attempted).length,mastered:items.filter(x=>x.mastered).length,provisional:items.filter(x=>x.provisional).length,weak:items.filter(x=>x.weak).length,groups,items}}
function weakest(group,limit){return(Array.isArray(group&&group.items)?group.items:[]).filter(x=>x.attempted&&(x.weak||Number(x.practiceState&&x.practiceState.priority)>=3)).sort((a,b)=>(Number(b.practiceState&&b.practiceState.priority)||0)-(Number(a.practiceState&&a.practiceState.priority)||0)||(a.lastCorrect===false?-1:0)-(b.lastCorrect===false?-1:0)||a.mastery-b.mastery||b.misconceptionWeight-a.misconceptionWeight).slice(0,limit||3)}
function skillIdsForQuestion(questionId,kpId){const q=annotatedQuestions().find(x=>String(x&&x.id||'')===String(questionId));if(q&&Array.isArray(q.skillIds)&&q.skillIds.length)return unique(q.skillIds).filter(id=>!!skill(id)&&Number(skill(id).stage)<=2);const candidates=coreSkills().filter(s=>kpIdsForSkill(s.id).includes(String(kpId)));return candidates.map(s=>String(s.id))}
function primarySkillForEvidence(questionId,kpId){
 const [primary]=skillIdsForQuestion(questionId,kpId);
 return primary?itemForSkill(primary,practiceHistory()):null;
}
function trendForSkill(skillId,history){const list=historiesForSkill(skillId,history);if(!list.length)return{sessions:0,totalDelta:0,accuracy:0};return{sessions:list.length,totalDelta:list.reduce((n,x)=>n+(Number(x.delta)||0),0),accuracy:Math.round(list.reduce((n,x)=>n+(Number(x.accuracy)||0),0)/list.length)}}
return{ICONS,coreSkills,domains,skill,annotatedQuestions,kpIdsForSkill,wasAttempted,practiceHistory,practiceStateForKp,practiceStateForSkill,actionKpForSkill,recordForSkill,itemForSkill,allItems,build,weakest,skillIdsForQuestion,primarySkillForEvidence,historiesForSkill,trendForSkill,neutralState};
});
