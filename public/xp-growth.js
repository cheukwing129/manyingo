(function(root,factory){
'use strict';
const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;root.ManjingoXpGrowth=api;
if(root.document)api.installHome();
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const ranks=[[1,'文言新芽'],[5,'積墨學徒'],[10,'文言行者'],[15,'篇章探索者'],[20,'墨海領航者']];
function amount(value){const n=Number(value);return Number.isFinite(n)?Math.max(0,Math.floor(n)):0}
function levelInfo(totalXp){const total=amount(totalXp);let level=1,base=0,need=50;while(level<99&&total>=base+need){base+=need;level++;need=50+(level-1)*30}const current=total-base;return{level,total,base,current,need,remaining:level===99?0:Math.max(0,need-current),percent:level===99?100:Math.min(100,current/need*100)}}
function titleFor(level){const n=Math.max(1,amount(level));return ranks.filter(([at])=>at<=n).at(-1)[1]+(n>=25?' · '+Math.floor(n/5)*5+'級':'')}
function journey(beforeXp,earnedXp){const before=levelInfo(beforeXp),earned=amount(earnedXp),after=levelInfo(before.total+earned),steps=[];let cursor=before.total;while(cursor<after.total){const start=levelInfo(cursor),end=start.level===99?after.total:Math.min(after.total,start.base+start.need);steps.push({level:start.level,from:start.percent,to:start.level===99?100:(end-start.base)/start.need*100});cursor=end}return{before,after,earned,steps,levelsGained:after.level-before.level,newTitle:Math.floor(after.level/5)>Math.floor(before.level/5)?titleFor(after.level):null}}
function summaryMarkup(before,earned){const data=journey(before,earned),next=data.after.level===99?'已達最高等級':'再獲得 '+data.after.remaining+' XP 升級';return '<section class="xp-settlement" data-xp-before="'+data.before.total+'" data-xp-earned="'+data.earned+'" aria-label="本輪經驗結算"><div class="xp-settlement-top"><strong>本輪獲得 +'+data.earned+' XP</strong><span class="xp-level-label">Lv. '+data.after.level+'</span></div><div class="xp-track" role="progressbar" aria-label="等級經驗進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+data.after.percent+'"><i style="transform:scaleX('+data.after.percent/100+')"></i></div><p class="xp-next">'+next+'</p>'+(data.levelsGained?'<p class="xp-level-up" role="status">✦ 升級了！Lv. '+data.before.level+' → Lv. '+data.after.level+'</p>':'')+(data.newTitle?'<p class="xp-title-unlocked">稱號解鎖：'+data.newTitle+'</p>':'')+'<small>等級記錄學習投入；掌握程度請查看技能診斷。</small></section>'}
function reduced(){return !!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches)}
async function animateBar(host,data){const fill=host.querySelector('.xp-track i'),label=host.classList.contains('xp-settlement')?host.querySelector('.xp-level-label'):null;if(!fill||host.dataset.xpAnimated)return;host.dataset.xpAnimated='1';if(reduced()||typeof fill.animate!=='function'||!data.steps.length)return;
 for(const step of data.steps){if(!host.isConnected)return;if(label)label.textContent='Lv. '+step.level;fill.style.transform='scaleX('+step.to/100+')';const animation=fill.animate([{transform:'scaleX('+step.from/100+')'},{transform:'scaleX('+step.to/100+')'}],{duration:Math.min(650,2200/data.steps.length),easing:'ease-out'});const pref=root.matchMedia?.('(prefers-reduced-motion: reduce)');
 const finish=()=>{if(pref.matches)animation.finish()};
 pref?.addEventListener?.('change',finish);
 try{await animation.finished}catch(_){break}finally{pref?.removeEventListener?.('change',finish)}
 if(reduced())break;}
 if(!host.isConnected)return;fill.style.transform='scaleX('+data.after.percent/100+')';if(label){
  label.textContent='Lv. '+data.after.level;
  if(data.levelsGained&&!reduced())host.classList.add('xp-promoted');
 }
}
function animateSummary(host){const panel=host&&host.querySelector&&host.querySelector('.xp-settlement');if(panel)void animateBar(panel,journey(panel.dataset.xpBefore,panel.dataset.xpEarned))}
function decorateAnswer(feedback,earned){if(!feedback||!feedback.ownerDocument||!amount(earned)||feedback.querySelector('.xp-answer-growth'))return;const engine=root.ManjingoLocalLearning;if(!engine)return;const total=amount(engine.getProgress().totalXp),data=journey(Math.max(0,total-amount(earned)),earned),doc=feedback.ownerDocument,panel=doc.createElement('div');panel.className='xp-answer-growth';panel.innerHTML='<span class="xp-level-label">Lv. '+data.after.level+'</span><span>'+(data.after.level===99?'已達最高等級':'還差 '+data.after.remaining+' XP 升級')+'</span><div class="xp-track" role="progressbar" aria-label="等級經驗進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+data.after.percent+'"><i style="transform:scaleX('+data.after.percent/100+')"></i></div>';
 const result=feedback.querySelector('.feedback-result');if(result)result.insertAdjacentElement('afterend',panel);else feedback.appendChild(panel);void animateBar(panel,data);root.ManyingoRewards?.flyXp(feedback,panel,data);
}
let homeInstalled=false;
function installHome(){const doc=root.document,engine=root.ManjingoLocalLearning,host=doc&&typeof doc.querySelector==='function'?doc.querySelector('.player-status'):null;if(homeInstalled||!host||!engine)return false;homeInstalled=true;const panel=doc.createElement('div');panel.className='xp-home-growth';panel.innerHTML='<div class="xp-home-heading"><strong id="xpRank"></strong><span id="xpNextLevel"></span></div><div class="xp-track" role="progressbar" aria-label="等級經驗進度" aria-valuemin="0" aria-valuemax="100"><i></i></div><details class="xp-titles"><summary>稱號收藏 · 每五級解鎖</summary><div class="xp-title-list"></div><p>等級記錄學習投入，技能診斷反映掌握程度。</p></details>';host.appendChild(panel);let signature='';
 function render(){const data=levelInfo(engine.getProgress().totalXp);if(signature===String(data.total))return;signature=String(data.total);doc.getElementById('xpRank').textContent='Lv. '+data.level+' · '+titleFor(data.level);doc.getElementById('xpNextLevel').textContent=data.level===99?'已達最高等級':'再 '+data.remaining+' XP 升級';const bar=panel.querySelector('.xp-track');bar.setAttribute('aria-valuenow',String(data.percent));bar.querySelector('i').style.transform='scaleX('+data.percent/100+')';const list=panel.querySelector('.xp-title-list');list.replaceChildren();const milestones=[1,...Array.from({length:Math.max(4,Math.floor(data.level/5)+1)},(_,i)=>(i+1)*5).filter(x=>x<=99)];for(const level of milestones){const badge=doc.createElement('div');badge.className='xp-title'+(level<=data.level?' unlocked':'');badge.textContent='Lv. '+level+' · '+titleFor(level)+' · '+(level<=data.level?'已解鎖':'待解鎖');list.appendChild(badge)}}
 ['manjingo:learning-state-changed','manjingo:account-sync-state','storage','pageshow'].forEach(event=>root.addEventListener(event,render));render();return true;
}
return{levelInfo,titleFor,journey,summaryMarkup,animateSummary,decorateAnswer,installHome};
});
