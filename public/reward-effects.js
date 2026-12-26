(function(root){
'use strict';
function reduced(){return root.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
// The calligraphic sweep is static artwork. Only the reveal and the gold
// stroke move, so a celebration never needs a canvas loop or a remote asset.
function brushAward(doc,level,promotion){
 const award=doc.createElement('div');
 award.className='ink-award';
 award.innerHTML=`<svg viewBox="0 0 360 122" focusable="false" aria-hidden="true">
  <g fill="#0c3941">
   <path d="M2 52Q54 30 108 23L75 24Q157 6 293 13L277 17L341 24L324 28L352 32L329 34L346 39L334 42L344 48L326 54L350 58L327 61L339 68L316 73L342 76L303 81L322 86L277 87L298 91Q195 95 97 110L112 105L28 114L59 105L14 106L45 98L19 95L36 90L4 88L25 82L12 78L31 72L5 70L36 59L16 61L38 50Z"/>
   <path d="M17 42Q114 9 256 8Q136 2 17 42M28 118Q175 94 320 92Q173 89 28 118"/>
   <circle cx="13" cy="97" r="3"/><circle cx="350" cy="76" r="3.5"/><circle cx="320" cy="15" r="2"/>
  </g>
  <path fill="#18605f" d="M12 78Q57 49 181 38Q76 55 37 80L55 78L13 90L53 71ZM238 22L330 30L298 30L344 38L266 34L299 32Z"/>
  <g fill="none" stroke="#ffda80" stroke-linecap="round">
   <path class="ink-gild" pathLength="1" stroke-width="3" d="M23 86Q111 109 271 83Q335 72 346 49"/>
   <path class="ink-gild" pathLength="1" d="M8 71Q75 5 305 21"/>
  </g>
  <path fill="#ffdc8c" d="M61 48l3 10 10 3-10 3-3 10-3-10-10-3 10-3zm231-15 3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>
 </svg>`;
 const caption=doc.createElement('span'),headline=doc.createElement('b');
 if(level==='perfect'){
  headline.textContent='全對';
  caption.textContent=promotion?'升至 Lv. '+promotion.after.level:'本輪完成';
 }else if(level==='level'){
  headline.textContent='Lv. '+promotion.after.level;
  caption.textContent='升級了';
 }else{
  headline.textContent=String(level);
  caption.textContent='連擊';
 }
 award.append(headline,caption);
 return award;
}
function fireworks(doc,layer){
 for(const side of ['left','right']){
  const fan=doc.createElement('div');
  fan.className='ink-fan ink-fan-'+side;
  for(let i=0;i<12;i++){
   const ray=doc.createElement('span');
   ray.style.rotate=(i*30+8)+'deg';
   ray.style.height=(i%2?64:100)+'%';
   fan.append(ray);
  }
  layer.append(fan);
 }
}
// SessionSummary owns the count. Observe its completion marker, never count
// clicks or increment on feedback re-renders (e.g. a remote XP correction).
function installCompanion(doc,meter){
 const buddy=doc.createElement('div');
 buddy.className='study-buddy';
 buddy.setAttribute('role','status');
 buddy.setAttribute('aria-atomic','true');
 buddy.innerHTML='<span class="buddy-art"><img alt="" width="46" height="46"></span><span class="buddy-caption"><strong></strong><small></small></span>';
 meter.append(buddy);
 const face=buddy.querySelector('img'),count=buddy.querySelector('strong'),caption=buddy.querySelector('small');
 let current,timer,observer;
 function render(mood){
  const run=root.ManjingoSessionSummary?.snapshot?.().run||0;
  const tier=run>=10?10:run>=5?5:run>=3?3:0;
  const name=({3:'漸入佳境',5:'勢如破竹',10:'下筆如神'})[tier]||'';
  const status=({sad:'再試一次',thinking:'細讀前後句',neutral:'一起練習',happy:'答對了'})[mood];
  const label=run?'連續答對 '+run+' 題':'小墨靈 · '+status;
  if(face.dataset.mood!==mood){
   face.dataset.mood=mood;
   face.src='./mascot/v2/'+mood+'.svg';
  }
  buddy.dataset.tier=tier;
  buddy.dataset.run=run;
  buddy.title=label;
  buddy.setAttribute('aria-label',label);
  count.textContent=run?'×'+run:'';
  caption.textContent=name||(run?'連擊':status);
 }
 function feedback(){
  if(!current?.isConnected||current.dataset.sessionSummaryCounted!=='1')return;
  clearTimeout(timer);
  observer?.disconnect();
  render(current.classList.contains('correct')?'happy':'sad');
 }
 return function bind(next){
  if(next===current)return;
  observer?.disconnect();
  clearTimeout(timer);
  current=next;
  if(!next)return;
  render('neutral');
  timer=setTimeout(()=>{if(next.isConnected)render('thinking')},15000);
  if(root.MutationObserver){
   observer=new root.MutationObserver(feedback);
   observer.observe(next,{attributes:true,attributeFilter:['data-session-summary-counted']});
  }
  feedback();
 };
}

// Keep a single destination outside the replaceable question and feedback.
let syncMeter;
function installStudyMeter(doc){
 const lesson=doc.getElementById('lessonApp'),quiz=doc.getElementById('quiz');
 if(!lesson&&!quiz)return;
 const meter=doc.createElement('div');
 meter.className='study-xp';
 meter.innerHTML='<div class="study-xp-line"><b></b><span></span></div><div class="xp-track" role="progressbar" aria-label="升級經驗值" aria-valuemin="0" aria-valuemax="100"><i></i></div>';
 const label=meter.querySelector('b'),value=meter.querySelector('span');
 const track=meter.querySelector('.xp-track'),fill=track.firstElementChild;
 const bindBuddy=installCompanion(doc,meter);
 let last,frame;
 function paint(info,full=false){
  const max=info.level===99;
  const percent=full?100:info.percent;
  label.textContent='Lv. '+info.level;
  value.textContent=max?'已滿級':(full?info.need:info.current)+' / '+info.need+' XP';
  track.setAttribute('aria-valuenow',Math.round(percent));
  track.setAttribute('aria-valuetext',label.textContent+'，'+value.textContent);
  fill.style.transform='scaleX('+percent/100+')';
 }
 function sync(){
  const host=lesson?lesson.querySelector('.lesson-question')&&lesson.parentElement:
   doc.body.classList.contains('study-focus')&&doc.getElementById('studyFocusBar');
  const xp=root.ManjingoXpGrowth,engine=root.ManjingoLocalLearning;
  if(!host||!xp||!engine?.getProgress){
   bindBuddy(null);
   if(meter.isConnected)meter.remove();
   if(frame)root.cancelAnimationFrame(frame);
   last=undefined;return;
  }
  if(!meter.isConnected){
   if(lesson)host.insertBefore(meter,lesson);
   else host.appendChild(meter);
  }
  bindBuddy(doc.getElementById(lesson?'lessonFeedback':'feedback'));
  const end=xp.levelInfo(engine.getProgress().totalXp);
  if(last===end.total)return;
  const start=last;
  last=end.total;
  if(frame)root.cancelAnimationFrame(frame);
  meter.title=xp.titleFor(end.level)+(end.level===99?' · 已滿級':' · 尚餘 '+end.remaining+' XP 升級');
  if(start==null||start>=last||reduced()||doc.hidden||!root.requestAnimationFrame){
   paint(end);return;
  }
  const from=xp.levelInfo(start),up=end.level>from.level;
  const begin=root.performance.now();
  function tick(now){
   const t=Math.max(0,Math.min(1,(now-begin-180)/(up?820:470)));
   if(t===1){
    paint(end);frame=0;
    if(!reduced())track.animate?.([{boxShadow:'0 0 9px #efad35'},{boxShadow:'none'}],360);
    return;
   }
   if(up&&t>=.48&&t<.62)paint(from,true);
   else{
    const current=up?(t<.48?start+from.remaining*t/.48:end.base+end.current*(t-.62)/.38):start+(last-start)*t;
    paint(xp.levelInfo(Math.floor(current)));
   }
   frame=root.requestAnimationFrame(tick);
  }
  frame=root.requestAnimationFrame(tick);
 }
 for(const event of ['manjingo:study-mode-enter','manjingo:study-mode-exit','manjingo:learning-state-changed','manjingo:account-sync-state','pageshow','storage'])
  root.addEventListener(event,sync);
 if(root.MutationObserver)new root.MutationObserver(()=>{
  // A new question must not inherit flying points from the last viewport.
  meter.querySelectorAll('.xp-comets').forEach(trail=>trail.remove());
  sync();
 }).observe(lesson||quiz,{childList:true});
 syncMeter=sync;
 sync();
}

function flyXp(feedback,panel,data){
 syncMeter?.();
 const destination=panel.ownerDocument?.querySelector?.('.study-xp');
 if(destination&&feedback.closest?.('#quiz,#lessonApp')){
  panel.remove();
  panel=destination;
 }
 if(!root.requestAnimationFrame||reduced()||!data.earned)return;
 root.requestAnimationFrame(()=>{
  if(!panel.isConnected||!feedback.isConnected||reduced()||panel.ownerDocument.hidden)return;
  const badge=feedback.querySelector('.feedback-xp'),track=panel.querySelector('.xp-track');
  if(!badge||!track||typeof track.animate!=='function')return;
  const from=badge.getBoundingClientRect(),to=track.getBoundingClientRect(),base=destination===panel?{left:0,top:0}:panel.getBoundingClientRect();
  if(!from.width||!to.width)return;
  const start=from.left+from.width/2-base.left,top=from.top+from.height/2-base.top;
  const end=to.left-base.left+Math.max(4,Math.min(to.width-4,to.width*data.steps[0].to/100));
  const bottom=to.top+to.height/2-base.top;
  const trail=panel.ownerDocument.createElement('span');
  trail.className='xp-comets';
  if(destination===panel){
   // Bound the flight to the viewport even on rotation. The fixed home
   // header has a transform, so offset its layer back to viewport origin.
   const bar=panel.closest('#studyFocusBar')?.getBoundingClientRect();
   Object.assign(trail.style,{position:'fixed',overflow:'hidden',inset:'auto',
    width:'100vw',height:'100dvh',left:-(bar?.left||0)+'px',top:-(bar?.top||0)+'px'});
  }
  trail.setAttribute('aria-hidden','true');
  for(let i=0;i<5;i++){
   const spark=panel.ownerDocument.createElement('i');
   spark.style.cssText='--sx:'+start+'px;--sy:'+top+'px;--mx:'+((start+end)/2+(i-2)*9)+'px;--my:'+(top-20+i*6)+'px;--tx:'+end+'px;--ty:'+bottom+'px;--delay:'+(50+i*42)+'ms';
   trail.append(spark);
  }
  panel.append(trail);
  setTimeout(()=>trail.remove(),900);
 });
}

// Only the edge artwork moves. Never transform a panel containing fixed controls.
let sweep,cleanup;
function stopSweep(){
 clearTimeout(cleanup);
 sweep?.remove();
 sweep=null;
}
function wash(direction){
 stopSweep();
 const doc=root.document;
 if(!doc?.body||doc.hidden||reduced()||doc.querySelector('.ink-sky'))return;
 const frame=doc.createElement('div');
 frame.className='ink-wash wash-'+direction;
 frame.setAttribute('aria-hidden','true');
 frame.innerHTML=`<svg viewBox="0 0 960 120" preserveAspectRatio="none" focusable="false">
  <path fill="#6db9af" opacity=".46" d="M0 0H960V9Q857 5 754 20T590 31Q452 29 330 60T120 85Q61 93 0 117Z"/>
  <path fill="#1b7779" opacity=".7" d="M0 0H960V4Q875 3 766 11L786 13Q605 13 454 37L509 27Q305 57 220 57L251 54Q79 71 0 104Z"/>
  <path fill="#0c3941" d="M0 0H930Q774 4 641 10L680 6Q520 10 397 27L425 20Q259 40 172 46L203 39Q89 47 0 87Z"/>
  <g fill="#186163"><circle cx="44" cy="110" r="4"/><circle cx="62" cy="104" r="2"/><circle cx="145" cy="91" r="3"/><circle cx="303" cy="68" r="2"/></g>
  <g fill="none" stroke="#ffcf6d" stroke-linecap="round">
   <path stroke-width="3" pathLength="1" d="M-6 74Q103 34 305 33T630 13Q742 2 975 5"/>
   <path pathLength="1" d="M-4 89Q110 45 295 39T731 10"/>
  </g>
 </svg>`;
 if(direction==='study')frame.append(frame.firstElementChild.cloneNode(true));
 sweep=frame;
 doc.body.append(frame);
 cleanup=setTimeout(stopSweep,760);
}
if(root.document){
 if(root.document.getElementById)installStudyMeter(root.document);
 root.addEventListener('pagehide',stopSweep);
 root.addEventListener('manjingo:study-mode-enter',()=>wash('study'));
 root.addEventListener('manjingo:study-mode-exit',stopSweep);
 root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden)stopSweep()});
 root.document.addEventListener('click',event=>{
  if(event.target.closest?.('#startPractice,#startRemedialPractice,#startConceptReteach'))wash('study');
  else if(sweep&&event.target.closest?.('.option,.reorder-piece,#next,#lessonNext'))stopSweep();
 },true);
 root.matchMedia?.('(prefers-reduced-motion: reduce)')?.addEventListener?.('change',stopSweep);
}
function decorate(layer,level,promotion,wide){
 stopSweep();
 const doc=layer.ownerDocument;
 if(wide)fireworks(doc,layer);
 layer.append(brushAward(doc,level,promotion));
}
root.ManyingoRewards={decorate,flyXp,wash};
})(window);
