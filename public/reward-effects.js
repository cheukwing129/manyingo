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
// Keep the trail in the answer panel so it follows scrolling and disappears
// with the question. Read layout once, after the answer has been mounted.
function flyXp(feedback,panel,data){
 if(!root.requestAnimationFrame||reduced()||!data.earned)return;
 root.requestAnimationFrame(()=>{
  if(!panel.isConnected||reduced()||panel.ownerDocument.hidden)return;
  const badge=feedback.querySelector('.feedback-xp'),track=panel.querySelector('.xp-track');
  if(!badge||!track||typeof track.animate!=='function')return;
  const from=badge.getBoundingClientRect(),to=track.getBoundingClientRect(),base=panel.getBoundingClientRect();
  if(!from.width||!to.width)return;
  const start=from.left+from.width/2-base.left,top=from.top+from.height/2-base.top;
  const end=to.left-base.left+Math.max(4,Math.min(to.width-4,to.width*data.steps[0].to/100));
  const bottom=to.top+to.height/2-base.top;
  const trail=panel.ownerDocument.createElement('span');
  trail.className='xp-comets';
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

function decorate(layer,level,promotion,wide){
 const doc=layer.ownerDocument;
 if(wide)fireworks(doc,layer);
 layer.append(brushAward(doc,level,promotion));
}
root.ManyingoRewards={decorate,flyXp};
})(window);
