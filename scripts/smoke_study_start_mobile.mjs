import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,rm,mkdir,readFile,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {join,resolve,extname,sep} from 'node:path';

const localAcceptance=process.argv.includes('--local-acceptance');
let baseUrl=String(process.env.MANJINGO_BASE_URL||'https://manyingo.pages.dev').replace(/\/$/,'');
const budgetMs=Math.max(1000,Number(process.env.MANJINGO_STUDY_START_BUDGET_MS)||6000);
const warnMs=Math.min(budgetMs,Math.max(500,Number(process.env.MANJINGO_STUDY_START_WARN_MS)||2500));

function check(value,message){if(!value)throw new Error(message)}
function chromePath(){
  if(process.env.CHROME_BIN)return process.env.CHROME_BIN;
  for(const name of ['google-chrome','google-chrome-stable','chromium','chromium-browser']){
    try{return execFileSync('which',[name],{encoding:'utf8'}).trim()}catch(e){}
  }
  throw new Error('Chrome/Chromium executable not found on runner');
}
// Chrome reserves an available port for this profile. A shared runner may
// already have a different process listening on a fixed port.
async function waitJson(path,timeoutMs=24000){
  const started=Date.now();
  let reason='waiting for Chrome';

  while(Date.now()-started<timeoutMs){
    if(chrome.exitCode!==null||chrome.signalCode||launchError)break;
    try{
      const match=stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      const port=match?.[1]||(await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];
      if(!/^\d+$/.test(port))throw new Error('Chrome has not selected a port yet');
      const response=await fetch('http://127.0.0.1:'+port+path,{signal:AbortSignal.timeout(1800)});
      if(response.ok)return await response.json();
      reason='HTTP '+response.status;
    }catch(error){reason=error.message}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw new Error('Chrome startup failed: '+(launchError||chrome.signalCode||chrome.exitCode||reason)+' '+stderr.slice(-1200));
}
class Cdp{
  constructor(url){
    check(typeof WebSocket==='function','Node WebSocket API unavailable');
    this.ws=new WebSocket(url);this.id=0;this.pending=new Map();this.waiters=new Map();this.events=[];
    this.ready=new Promise((resolve,reject)=>{this.ws.addEventListener('open',resolve,{once:true});this.ws.addEventListener('error',()=>reject(new Error('CDP WebSocket failed to open')),{once:true})});
    this.ws.addEventListener('message',event=>{const msg=JSON.parse(String(event.data));if(msg.id){const item=this.pending.get(msg.id);if(!item)return;this.pending.delete(msg.id);if(msg.error)item.reject(new Error(msg.error.message||'CDP error'));else item.resolve(msg.result);return}this.events.push(msg);const list=this.waiters.get(msg.method);if(list&&list.length){this.waiters.delete(msg.method);for(const resolve of list)resolve(msg.params||{})}});
  }
  async call(method,params={}){await this.ready;const id=++this.id;let timer;const result=new Promise((resolve,reject)=>{timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('CDP call timed out: '+method))},12000);this.pending.set(id,{resolve,reject})});this.ws.send(JSON.stringify({id,method,params}));try{return await result}finally{clearTimeout(timer)}}
  async once(method,timeoutMs=10000){
    await this.ready;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Timed out waiting for '+method)),timeoutMs);
      const wrapped=value=>{clearTimeout(timer);resolve(value)};
      const list=this.waiters.get(method)||[];list.push(wrapped);this.waiters.set(method,list);
    });
  }
  close(){try{this.ws.close()}catch(e){}}
}
async function evaluate(cdp,expression){
  const result=await cdp.call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
  if(result.exceptionDetails)throw new Error('Browser evaluation failed: '+(result.exceptionDetails.exception?.description||result.exceptionDetails.text||'unknown error'));
  return result.result&&result.result.value;
}
async function waitFor(cdp,expression,label,timeoutMs=12000){
  const started=Date.now();
  while(Date.now()-started<timeoutMs){
    const value=await evaluate(cdp,expression);
    if(value)return value;
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw new Error('Timed out waiting for '+label);
}

// Local acceptance serves this checkout only. CSP blocks all remote connections,
// including Firebase, while the real DOM, script loaders and storage remain intact.
async function localServer(){
  const root=fileURLToPath(new URL('../public/',import.meta.url));
  const apiRequests=[];
  const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost');
      if(url.pathname.startsWith('/api/')){apiRequests.push(req.url);res.writeHead(503);res.end('Backend disabled in acceptance');return}
      const path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
      if(!path.startsWith(resolve(root)+sep)||req.method!=='GET'){res.writeHead(403);res.end();return}
      const body=await readFile(path);
      res.writeHead(200,{'content-type':mime[extname(path)]||'application/octet-stream','cache-control':'no-store',
        'content-security-policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; frame-src 'none'"});
      res.end(body);
    }catch(error){res.writeHead(error.code==='ENOENT'?404:500);res.end()}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  baseUrl='http://127.0.0.1:'+server.address().port;
  return{server,apiRequests};
}
const artifactDir=resolve(process.env.MANJINGO_BROWSER_ARTIFACTS||'artifacts/browser-acceptance');
const acceptanceReport={mode:'local checkout; remote services blocked',devices:[],googleLogin:'not exercised; offline error recovery only'};
let currentDevice='mobile';
async function screenshot(cdp,name){
  await mkdir(artifactDir,{recursive:true});
  const shot=await cdp.call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  await writeFile(join(artifactDir,currentDevice+'-'+name+'.png'),Buffer.from(shot.data,'base64'));
}
async function navigate(cdp,path){
  const loaded=cdp.once('Page.loadEventFired',15000);
  await cdp.call('Page.navigate',{url:baseUrl+path});
  await loaded;
}
async function press(cdp,selector){
  const point=await waitFor(cdp,`(async()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.disabled)return null;e.scrollIntoView({block:'center',behavior:'instant'});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,hit=document.elementFromPoint(x,y);return b.width&&b.height&&(hit===e||e.contains(hit))?{x,y}:null})()`,'unobscured '+selector);
  if(currentDevice==='mobile'){
    await cdp.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,radiusX:1,radiusY:1,force:1,id:1}]});
    await new Promise(resolve=>setTimeout(resolve,45));
    await cdp.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
    await cdp.call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});
    await cdp.call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1});
  }
  await evaluate(cdp,'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
}
async function noHorizontalOverflow(cdp,label){
  const size=await evaluate(cdp,'({width:innerWidth,scroll:document.documentElement.scrollWidth})');
  check(size.scroll<=size.width+1,`${label}: horizontal overflow ${JSON.stringify(size)}`);
}
async function answerVisible(cdp,mode,wrong){
  const lesson=mode==='lesson',stage3=mode==='stage3';
  const host=lesson?'#lessonOptions':stage3?'#stage3Options':'#answers',questionSelector=lesson?'.lesson-question':stage3?'#stage3Reading .stage3-prompt':'#quiz .question';
  const q=await evaluate(cdp,`(()=>{const node=document.querySelector(${JSON.stringify(questionSelector)}),text=node?.firstElementChild?.dataset.sourceQuestion||node?.textContent;return window.ManjingoContent.questions.find(q=>q.q===text||q.prompt===text)})()`);
  check(q,'visible question could not be matched to catalog');
  if(q.type==='reorder'){
    const fragments=q.fragments.map((part,i)=>typeof part==='object'?part:{id:'p'+(i+1),text:part});
    const order=q.answerOrder.slice();
    if(wrong)[order[0],order[1]]=[order[1],order[0]];
    for(const id of order){
      const text=fragments.find(p=>String(p.id)===String(id)).text;
      const index=await evaluate(cdp,`Array.from(document.querySelectorAll(${JSON.stringify(host+' .reorder-piece')})).findIndex(b=>b.textContent===${JSON.stringify(text)})`);
      check(index>=0,'reorder fragment missing');
      const piece=host+' .reorder-piece:nth-child('+(index+1)+')';
      await press(cdp,piece);
      await waitFor(cdp,`document.querySelector(${JSON.stringify(piece)})?.disabled===true`,'selected reorder fragment');
    }
    await press(cdp,host+' .reorder-controls .action');
  }else if(q.type==='fill'){
    await evaluate(cdp,`document.querySelector(${JSON.stringify(lesson?'#lessonInput':'#input')}).value=${JSON.stringify(wrong?'__wrong__':q.a)}`);
    await press(cdp,lesson?'#lessonCheck':'#check');
  }else{
    const option=stage3?' [data-stage3-option]':' .option';
    const index=await evaluate(cdp,`Array.from(document.querySelectorAll(${JSON.stringify(host+option)})).findIndex(b=>${wrong?'b.textContent!==':'b.textContent==='}${JSON.stringify(String(q.a))})`);
    check(index>=0,'answer option missing for '+mode);
    await press(cdp,host+option+':nth-child('+(index+1)+')');
  }
  const feedback=lesson?'#lessonFeedback':stage3?'#stage3Feedback .stage3-feedback':'#feedback',next=lesson?'#lessonNext':stage3?'#stage3Next':'#next';
  await waitFor(cdp,`document.querySelector(${JSON.stringify(feedback)})?.classList.contains(${JSON.stringify(wrong?'wrong':'correct')})&&document.querySelector(${JSON.stringify(next)})?.disabled===false`,'answer feedback and enabled Next');
  if(q.type==='choice'&&wrong){
    await waitFor(cdp,`document.querySelectorAll(${JSON.stringify(feedback+' .feedback-method')}).length===1`,'one reading strategy after wrong answer '+mode);
  }
  return q;
}
// Measure the control without scrolling it into view: feedback must not move it.
async function actionGeometry(cdp,selector){
  return evaluate(cdp,`(()=>{const button=document.querySelector(${JSON.stringify(selector)}),bar=button?.closest('.question-actions');if(!button||!bar)return null;const b=button.getBoundingClientRect(),a=bar.getBoundingClientRect(),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return {top:b.top,bottom:b.bottom,left:b.left,width:b.width,height:b.height,barTop:a.top,barBottom:a.bottom,fixed:getComputedStyle(bar).position==='fixed',visible:b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth&&hit===button,disabled:button.disabled}})()`);
}
async function stableAction(cdp,selector,before,label){
  const after=await actionGeometry(cdp,selector);
  check(before?.fixed&&before.visible&&after?.fixed&&after.visible,label+': action is not fixed and visible');
  for(const key of ['top','bottom','left','width','height'])check(Math.abs(before[key]-after[key])<=1,label+': action moved after feedback: '+JSON.stringify({before,after}));
  check(before.disabled&&!after.disabled,label+': action must enable only after answering');
}
async function expandedFeedback(cdp,host,next){
  const details=await evaluate(cdp,`Array.from(document.querySelectorAll(${JSON.stringify(host+' details')})).map((e,index)=>({index,open:e.open}))`);
  for(const item of details)if(!item.open){
    const selector=host+' [data-smoke-summary="'+item.index+'"]';
    await evaluate(cdp,`document.querySelectorAll(${JSON.stringify(host+' details')})[${item.index}].querySelector('summary').dataset.smokeSummary="${item.index}"`);
    await press(cdp,selector);
  }
  await evaluate(cdp,"window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))");
  const geometry=await actionGeometry(cdp,next);
  const bottom=await evaluate(cdp,`document.querySelector(${JSON.stringify(host)}).getBoundingClientRect().bottom`);
  check(bottom<=geometry.barTop+1,'feedback is obscured by the fixed action: '+JSON.stringify({bottom,geometry}));
  return geometry;
}
async function responsiveAction(cdp){
  for(const [width,height] of [[320,740],[768,1024],[1024,768],[1440,900]]){
    await cdp.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await evaluate(cdp,'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    const action=await expandedFeedback(cdp,'#feedback','#next');
    const available=await evaluate(cdp,"innerWidth>=900 ? document.querySelector('#answers').getBoundingClientRect().width : Math.min(600,document.documentElement.clientWidth-32)");
    check(action.visible&&action.width>=available-1&&action.height>=48,'action inaccessible at '+width+'px: '+JSON.stringify(action));
    await noHorizontalOverflow(cdp,'feedback at '+width+'px');
    await screenshot(cdp,'fixed-action-'+width);
  }
  await cdp.call('Emulation.setDeviceMetricsOverride',currentDevice==='mobile'?{width:390,height:844,deviceScaleFactor:3,mobile:true,screenWidth:390,screenHeight:844}:{width:1280,height:900,deviceScaleFactor:1,mobile:false});
}
async function responsiveResults(cdp){
  const widths=[320,375,390,430,600,768,820,1024,1180,1440,1920];
  for(const width of widths){
    const height=width===1180?820:900;
    await cdp.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    const layout=await evaluate(cdp,`(()=>{
      const nav=document.querySelector('.home-tabs');
      const panel=document.querySelector('#masteryDashboard');
      const groups=panel.querySelector('.dashboard-groups');
      const n=nav.getBoundingClientRect(),p=panel.getBoundingClientRect();
      return {columns:getComputedStyle(groups).gridTemplateColumns.split(' ').length,
        side:n.right<=p.left,bottom:n.top>innerHeight-110};
    })()`);
    check(layout.columns===(width<600?1:width<1024?2:3),'results columns at '+width);
    check(width>=1024?layout.side:layout.bottom,'navigation placement at '+width);
    await waitFor(cdp,`document.querySelector('.home-tabs').getAttribute('aria-orientation')==='${width>=1024?'vertical':'horizontal'}'`,'tab orientation');
    await noHorizontalOverflow(cdp,'results at '+width);
  }
  await cdp.call('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
}
async function acceptDevice(cdp,metrics){
  const report={device:currentDevice,metrics,homeAnswers:0,lessonAnswers:0};
  acceptanceReport.devices.push(report);
  await evaluate(cdp,`window.__acceptanceLearning={sources:[],methods:Object.fromEntries(['submit','syncRemoteResult','syncGamification','syncRemoteSkillState','syncRemoteConceptState','resolveQuestionMisconceptions'].map(name=>[name,window.ManjingoLocalLearning[name]]))};window.addEventListener('manjingo:learning-state-changed',event=>window.__acceptanceLearning.sources.push(event.detail.source));true`);
  check(await evaluate(cdp,"document.querySelector('#studyFocusBar .study-xp .xp-track')?.getBoundingClientRect().width>0"),'XP visible before first answer');
  await screenshot(cdp,'first-question');
  await noHorizontalOverflow(cdp,'home quiz');
  for(let i=0;i<24;i++){
    if(await evaluate(cdp,"!!document.querySelector('#quiz .done')"))break;
    if(i===4)check(await evaluate(cdp,"document.querySelector('.study-buddy')?.dataset.run==='3'"),'combo persists on next question');
    const actionBefore=await actionGeometry(cdp,'#next');
    await answerVisible(cdp,'home',i%4===0);
    check(await evaluate(cdp,"document.querySelector('.study-buddy')?.dataset.run===String(ManjingoSessionSummary.snapshot().run)"),'companion agrees with session run');
    if(i===0||i===4)check(await evaluate(cdp,"document.querySelector('.study-buddy')?.dataset.tier==='0' && document.querySelector('.buddy-art img')?.dataset.mood==='sad'"),'wrong answer resets glow');
    if(i===3){
      check(await evaluate(cdp,"document.querySelector('.study-buddy')?.dataset.tier==='3'"),'three-hit companion glow');
      check(await evaluate(cdp,"document.querySelector('.ink-award b')?.textContent==='3'"),'three-hit brush badge');
      check(await evaluate(cdp,"document.querySelector('#feedback')?.dataset.combo==='3' && getComputedStyle(document.querySelector('.ink-sky')).pointerEvents==='none'"),'three-answer celebration must leave controls usable');
    }
    await stableAction(cdp,'#next',actionBefore,'home question '+i);
    if(i===1)await waitFor(cdp,"document.querySelectorAll('#studyFocusBar .study-xp .xp-comets i').length===5",'XP flight into persistent study meter');
    check(await evaluate(cdp,"document.querySelectorAll('#studyFocusBar .study-xp').length===1&&!document.querySelector('#feedback .xp-answer-growth')"),'one XP meter after answer');
    report.homeAnswers++;
    if(i===0){await expandedFeedback(cdp,'#feedback','#next');await screenshot(cdp,'answer-feedback');await responsiveAction(cdp);}
    await press(cdp,'#next');
    if(i===3)check(await evaluate(cdp,"!document.querySelector('.ink-sky')"),'celebration leaked into the next question');
  }
  await waitFor(cdp,"!!document.querySelector('#quiz .done')&&!document.body.classList.contains('study-focus')",'home completion');
  check(report.homeAnswers>0,'home session contained no answers');
  check(await evaluate(cdp,"!document.querySelector('#quiz .question-footer')"),'completed home retained fixed action');
  report.fixedHomeAction=true;report.responsiveActionWidths=[320,768,1024,1440];
  const homeSources=await evaluate(cdp,'window.__acceptanceLearning.sources');
  check(homeSources.length===report.homeAnswers&&homeSources.every(source=>source==='submit'),'home must notify once per answer: '+JSON.stringify(homeSources));
  report.homeNotifications=homeSources.length;
  let xp=await evaluate(cdp,'window.ManjingoLocalLearning.getProgress().totalXp');
  check(xp>0,'home answers did not persist XP');
  await waitFor(cdp,"!!document.querySelector('#quiz .xp-settlement[data-xp-animated]')",'home XP settlement');
  check(await evaluate(cdp,"Number(document.querySelector('#quiz .xp-settlement').dataset.xpEarned)===window.ManjingoSessionSummary.snapshot().xp"),'session XP settlement does not match earned XP');
  const xpBeforeReplay=await evaluate(cdp,'window.ManjingoLocalLearning.getProgress().totalXp');
  await evaluate(cdp,"window.ManjingoXpGrowth.animateSummary(document.querySelector('#quiz'));true");
  check(await evaluate(cdp,'window.ManjingoLocalLearning.getProgress().totalXp')===xpBeforeReplay,'XP animation awarded XP twice');
  report.xpGrowth={answerProgress:true,settlement:true,noDuplicateAwards:true};
  await screenshot(cdp,'completed');
  for(const view of ['results','weakness','path','results','weakness']){
    await press(cdp,'[data-home-tab="'+view+'"]');
    const selector={results:'#masteryDashboard .dashboard-hero',weakness:'#weaknessPanel .weak-head',path:'#learningPath'}[view];
    await waitFor(cdp,`document.querySelector('[data-home-tab="${view}"]')?.getAttribute('aria-selected')==='true'&&!document.querySelector('[data-home-view="${view}"]').hidden&&!!document.querySelector(${JSON.stringify(selector)})&&!document.querySelector('[data-home-view="${view}"] .home-view-loading')`,view+' rendered');
    if(view==='results')check(await evaluate(cdp,'window.ManjingoMasteryDashboard.build().attempted>0'),'results lost answer evidence');
    if(view==='results'){
      if(currentDevice==='desktop'&&!report.responsiveResults){await responsiveResults(cdp);report.responsiveResults=true;}
      const clearance=await evaluate(cdp,`(()=>{
        const ring=document.querySelector('#masteryDashboard .dashboard-overall');
        const value=ring.querySelector('strong'),saved=value.textContent;
        let gap=Infinity;
        try{
          for(const sample of ['2 / 49','49 / 49']){
            value.textContent=sample;
            const rect=ring.getBoundingClientRect();
            const radius=rect.width/2-parseFloat(getComputedStyle(ring).borderLeftWidth);
            const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
            for(const child of ring.children){
              const box=child.getBoundingClientRect();
              const dx=Math.max(cx-box.left,box.right-cx);
              const dy=Math.max(cy-box.top,box.bottom-cy);
              gap=Math.min(gap,radius-Math.hypot(dx,dy));
            }
          }
        }finally{value.textContent=saved}
        return gap;
      })()`);
      check(clearance>=4,'mastery ring text touches border: '+clearance);
    }
    await noHorizontalOverflow(cdp,view);
    await screenshot(cdp,view);
  }
  check(await evaluate(cdp,'Object.entries(window.__acceptanceLearning.methods).every(([name,method])=>window.ManjingoLocalLearning[name]===method)'),'opening path UI replaced an engine mutation method');
  report.engineMethodsStable=true;
  await press(cdp,'[data-home-tab="path"]');
  await waitFor(cdp,"!!document.querySelector('#passageSetStart')",'reading challenge');
  await press(cdp,'#passageSetStart');
  report.stage3Answers=0;
  while(report.stage3Answers<3){
    // Touch only after the incoming passage has finished moving.
    await evaluate(cdp,"Promise.all(document.querySelector('.stage3-question-motion').getAnimations().map(a=>a.finished)).then(()=>true)");
    const actionBefore=await actionGeometry(cdp,'#stage3Next');
    await answerVisible(cdp,'stage3',report.stage3Answers===0);
    await stableAction(cdp,'#stage3Next',actionBefore,'reading challenge');
    await expandedFeedback(cdp,'#stage3Feedback','#stage3Next');
    const clearNav=await evaluate(cdp,"(()=>{const bar=document.querySelector('#stage3Next').closest('.question-actions').getBoundingClientRect(),nav=document.querySelector('.home-tabs').getBoundingClientRect();return bar.bottom<=nav.top||bar.left>=nav.right})()");
    check(clearNav,'reading action overlaps primary navigation');
    if(report.stage3Answers===0)await screenshot(cdp,'reading-feedback');
    await press(cdp,'#stage3Next');report.stage3Answers++;
  }
  await waitFor(cdp,"!!document.querySelector('.stage3-summary-score')",'reading completion');
  check(await evaluate(cdp,"!document.querySelector('#stage3Reading .question-footer')"),'completed reading retained fixed action');
  report.fixedReadingAction=true;
  // A real reload must retain progress; no engine or DOM is replaced by a stub.
  xp=await evaluate(cdp,'window.ManjingoLocalLearning.getProgress().totalXp');
  await navigate(cdp,'/');
  await waitFor(cdp,'!!window.ManjingoLocalLearning','reloaded engine');
  check(await evaluate(cdp,'window.ManjingoLocalLearning.getProgress().totalXp')===xp,'reload lost local progress');
  await waitFor(cdp,"!!document.querySelector('#accountBar button')",'account controls');
  await press(cdp,'.home-settings > summary');
  await waitFor(cdp,"!!document.querySelector('.home-settings[open] #accountBar button')",'expanded account controls');
  await press(cdp,'#accountBar button');
  await waitFor(cdp,"document.querySelector('#accountBar')?.textContent.includes('Google 登入失敗')&&!document.querySelector('#accountBar button').disabled",'offline Google error recovery');
  check(await evaluate(cdp,'window.ManjingoLocalLearning.getProgress().totalXp')===xp,'login failure changed progress');
  await screenshot(cdp,'offline-account');
  await navigate(cdp,'/lesson.html?kpId=kp_p3_yi');
  await waitFor(cdp,"!!document.querySelector('#startPractice')",'lesson intro');
  await screenshot(cdp,'lesson-intro');
  check(await evaluate(cdp,'!window.ManjingoLearningEvents&&!window.ManjingoDifficultyCalibration'),'ordinary lesson unexpectedly loaded home notification helpers');
  await evaluate(cdp,`window.__lessonLearningSources=[];window.addEventListener('manjingo:learning-state-changed',event=>window.__lessonLearningSources.push(event.detail.source));true`);
  const before=await evaluate(cdp,"window.ManjingoLocalLearning.getKnowledge('kp_p3_yi').attempts");
  await press(cdp,'#startPractice');
  for(let i=0;i<6;i++){
    if(await evaluate(cdp,"!!document.querySelector('#lessonApp .lesson-complete, #lessonApp .session-summary.done')"))break;
    const actionBefore=await actionGeometry(cdp,'#lessonNext');
    await answerVisible(cdp,'lesson',i===0);
    await stableAction(cdp,'#lessonNext',actionBefore,'lesson question '+i);
    report.lessonAnswers++;
    if(i===0){await expandedFeedback(cdp,'#lessonFeedback','#lessonNext');await screenshot(cdp,'lesson-feedback');}
    await press(cdp,'#lessonNext');
  }
  await waitFor(cdp,"!!document.querySelector('#lessonApp .lesson-complete, #lessonApp .session-summary.done')",'lesson completion');
  check(await evaluate(cdp,"window.ManjingoLocalLearning.getKnowledge('kp_p3_yi').attempts")===before+report.lessonAnswers,'lesson answer persistence mismatch');
  const lessonSources=await evaluate(cdp,'window.__lessonLearningSources');
  check(lessonSources.length===report.lessonAnswers&&lessonSources.every(source=>source==='submit'),'lesson must notify once per answer without path UI: '+JSON.stringify(lessonSources));
  report.lessonNotifications=lessonSources.length;
  check(await evaluate(cdp,"!document.querySelector('#lessonApp .question-footer')"),'completed lesson retained fixed action');
  report.fixedLessonAction=true;
  await noHorizontalOverflow(cdp,'lesson completion');
  check(await evaluate(cdp,"!!document.querySelector('#lessonApp .xp-settlement')"),'lesson XP settlement missing');
  await screenshot(cdp,'lesson-completed');
  // All three questions of this lesson are real catalog questions; the long
  // context repair is guaranteed to be included, independent of rotation.
  await navigate(cdp,'/lesson.html?kpId=gj_005');
  await waitFor(cdp,"!!document.querySelector('#startPractice')",'context lesson');
  await press(cdp,'#startPractice');
  let sawContext=false;
  for(let i=0;i<3;i++){
    check(await evaluate(cdp,"document.querySelectorAll('.study-buddy').length===1 && document.querySelector('.study-buddy').dataset.run===String(ManjingoSessionSummary.snapshot().run)"),'lesson companion before answer');
    check(await evaluate(cdp,"!!document.querySelector('.lesson-question .question-task')"),'lesson prompt lacks presentation layer');
    check(await evaluate(cdp,"document.querySelector('.study-xp + #lessonApp') && document.querySelector('.study-xp .xp-track').getBoundingClientRect().width>0"),'lesson XP visible before answer');
    const context=await evaluate(cdp,"document.querySelector('.lesson-question')?.textContent.startsWith('【閱讀材料】')");
    if(context){
      sawContext=true;
      check(await evaluate(cdp,"document.querySelector('.question-reading').textContent.includes('三顧臣於草廬')"),'missing antecedent in rendered reading');
      for(const width of [320,768,899,900,1024,1440,1920]){
        await cdp.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
        await noHorizontalOverflow(cdp,'long context '+width);
        const aligned=await evaluate(cdp,`(()=>{
          const source=document.querySelector('.lesson-question .question-reading');
          const text=source.getBoundingClientRect(),task=document.querySelector('.question-task').getBoundingClientRect();
          if(innerWidth<900)return text.bottom<=task.top+1;
          const answers=document.querySelector('#lessonOptions');
          const next=document.querySelector('#lessonNext');
          const measure=()=>[answers,next].flatMap(el=>{
            const {left,top,width}=el.getBoundingClientRect();
            return [left,top,width];
          });
          const withSource=measure(),parent=source.parentNode;
          try{
            source.remove();
            const withoutSource=measure();
            return task.bottom<=text.top && text.right<withSource[0] &&
              getComputedStyle(parent).position==='sticky' &&
              Math.abs(withSource[0]-withSource[3])<=1 && Math.abs(withSource[2]-withSource[5])<=1 &&
              withSource.every((v,i)=>Math.abs(v-withoutSource[i])<=1);
          }finally{parent.prepend(source)}
        })()`);
        check(aligned,'reading and task placement at '+width);
      }
      await cdp.call('Emulation.setDeviceMetricsOverride',currentDevice==='mobile'?{width:390,height:844,deviceScaleFactor:3,mobile:true}:{width:1280,height:900,deviceScaleFactor:1,mobile:false});
      await screenshot(cdp,'question-context');
    }
    const geometry=await actionGeometry(cdp,'#lessonNext');
    await answerVisible(cdp,'lesson',false);
    await stableAction(cdp,'#lessonNext',geometry,'layered lesson');
    check(await evaluate(cdp,"!!document.querySelector('#lessonFeedback .feedback-xp')&&!!document.querySelector('#lessonFeedback .feedback-mascot')"),'lesson lacks XP/mascot feedback');
    check(await evaluate(cdp,"getComputedStyle(document.querySelector('#lessonOptions .option.correct'),'::before').content.includes('✓')"),'touch answer mark is hidden by keyboard hints');
    await cdp.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await waitFor(cdp,"!document.querySelector('.ink-sky')",'reduced motion clears active celebration',600);
    check(await evaluate(cdp,"(ManjingoSessionSummary.reward(document.createElement('div'),5),!document.querySelector('.ink-sky'))"),'reduced motion created a particle layer');
    check(await evaluate(cdp,"Array.from(document.querySelectorAll('.lesson-question,#lessonOptions,.feedback-xp,.feedback-mascot img,.buddy-art,.buddy-art img')).every(e=>getComputedStyle(e).animationName==='none')"),'reduced motion still animates');
    await cdp.call('Emulation.setEmulatedMedia',{features:[]});
    // Activate the fixed control with a real keyboard event.
    const previousQuestion=await evaluate(cdp,"document.querySelector('.lesson-question').textContent");
    await evaluate(cdp,"document.querySelector('#lessonNext').focus();true");
    await cdp.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});
    await cdp.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    await waitFor(cdp,`document.querySelector('.lesson-question')?.textContent!==${JSON.stringify(previousQuestion)}`,'Enter advances to the next question');
  }
  check(sawContext,'context repair was not exercised');
  await waitFor(cdp,"!!document.querySelector('#lessonApp .session-summary.done')",'keyboard lesson completion');
  report.questionContext=true;report.reducedMotion=true;report.keyboardNext=true;report.lessonXpFeedback=true;
  report.progressPersisted=true;report.views=['results','weakness','path'];report.offlineAccountRecovery=true;
  // Exercise the real milestone card, persistence, collection and study-mode deferral.
  await navigate(cdp,'/');
  await waitFor(cdp,"!!document.querySelector('#streakMilestones')",'streak card');
  check(await evaluate(cdp,"getComputedStyle(document.querySelector('.moling-lids')).animationName==='moling-blink'"),'idle companion blink missing');
  await press(cdp,'.streak-friend');
  check(await evaluate(cdp,"!!document.querySelector('.moling-speech').textContent"),'companion did not respond');
  check(await evaluate(cdp,`(()=>{
    const show=ManjingoHomeShell.showView;
    show('path'); show('today');
    const wash=document.querySelector('.ink-wash.wash-back');
    show('today');
    return wash&&wash.isConnected&&document.querySelectorAll('.ink-wash').length===1&&getComputedStyle(wash).pointerEvents==='none';
  })()`),'rapid view changes must not stack or replay transitions');
  await evaluate(cdp,`(()=>{const today=window.ManjingoStreakMilestones.dateKey(),state=JSON.parse(localStorage.getItem('manjingo_progress_cache'));Object.assign(state,{todayDate:today,todayXp:20,streak:5,longestStreak:5,lastGoalDate:today,streakCelebratedThrough:0});localStorage.setItem('manjingo_progress_cache',JSON.stringify(state));dispatchEvent(new Event('storage'));return true})()`);
  await waitFor(cdp,"document.querySelector('#streakDays').textContent==='5'&&!document.querySelector('#streakCelebration').hidden",'five day reward');
  check(await evaluate(cdp,"document.querySelector('#streakCelebration>span').textContent==='5'&&getComputedStyle(document.querySelector('.moling-lids')).display==='none'"),'medal or celebration expression incorrect');
  await press(cdp,'.streak-collection summary');
  check(await evaluate(cdp,"document.querySelectorAll('.streak-badge.earned').length===1"),'five day badge missing');
  await noHorizontalOverflow(cdp,'streak collection');
  await screenshot(cdp,'streak-five-day-reward');
  await press(cdp,'#streakCelebration button');
  await navigate(cdp,'/');
  await waitFor(cdp,"!!document.querySelector('#streakMilestones')",'restored streak card');
  check(await evaluate(cdp,"document.querySelector('#streakCelebration').hidden&&document.querySelector('#streakDays').textContent==='5'"),'reward replayed after reload');
  await evaluate(cdp,`(()=>{window.ManjingoHomeShell.enterStudy();const state=JSON.parse(localStorage.getItem('manjingo_progress_cache'));Object.assign(state,{streak:10,longestStreak:10});localStorage.setItem('manjingo_progress_cache',JSON.stringify(state));dispatchEvent(new Event('storage'));return true})()`);
  check(await evaluate(cdp,"getComputedStyle(document.querySelector('#streakMilestones')).display==='none'&&window.ManjingoLocalLearning.getProgress().streakCelebratedThrough===5"),'study must defer rewards');
  await evaluate(cdp,'window.ManjingoHomeShell.exitStudy();true');
  await waitFor(cdp,"!document.querySelector('#streakCelebration').hidden&&document.querySelector('#streakDays').textContent==='10'",'deferred ten day reward');
  await press(cdp,'#streakCelebration button');
  await evaluate(cdp,`(()=>{const state=JSON.parse(localStorage.getItem('manjingo_progress_cache'));Object.assign(state,{lastGoalDate:window.ManjingoStreakMilestones.dateKey(Date.now(),-2),streak:10});localStorage.setItem('manjingo_progress_cache',JSON.stringify(state));dispatchEvent(new Event('storage'));return true})()`);
  await waitFor(cdp,"document.querySelector('#streakDays').textContent==='0'",'expired streak');
  await press(cdp,'.streak-collection summary');
  check(await evaluate(cdp,"document.querySelectorAll('.streak-badge.earned').length===2&&document.querySelector('#streakBest').textContent.includes('10')"),'expiry lost badges or best streak');
  for(const width of [320,390,768,1440]){
    await cdp.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
    await noHorizontalOverflow(cdp,'streak at '+width);
  }
  await cdp.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  check(await evaluate(cdp,"getComputedStyle(document.querySelector('#streakCelebration')).animationName==='none'"),'streak ignores reduced motion');
  check(await evaluate(cdp,"(ManjingoHomeShell.showView('path'),ManjingoHomeShell.showView('today'),!document.querySelector('.ink-wash')&&getComputedStyle(document.querySelector('.moling-lids')).visibility==='hidden')"),'reduced motion should omit wash and blinking');
  await cdp.call('Emulation.setEmulatedMedia',{features:[]});
  report.streakMilestones={rewardDays:[5,10],reloadDeduplication:true,studyDeferral:true,badgesSurviveExpiry:true,widths:[320,390,768,1440]};
  await cdp.call('Emulation.setDeviceMetricsOverride',currentDevice==='mobile'?{width:390,height:844,deviceScaleFactor:3,mobile:true}:{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await navigate(cdp,'/');
  await waitFor(cdp,"!!document.querySelector('#xpRank')",'homepage XP rank');
  await press(cdp,'.xp-titles summary');
  await noHorizontalOverflow(cdp,'XP title collection');
  await screenshot(cdp,'xp-title-collection');
  await evaluate(cdp,`(()=>{const host=document.createElement('div');host.id='xpAcceptance';document.querySelector('#homeToday').prepend(host);host.innerHTML=window.ManjingoXpGrowth.summaryMarkup(375,16);window.ManjingoXpGrowth.animateSummary(host);host.scrollIntoView({block:'center',behavior:'instant'});return true})()`);
  await waitFor(cdp,"document.querySelector('#xpAcceptance .xp-level-label').textContent==='Lv. 5'",'animated level five');
  check(await evaluate(cdp,"document.querySelector('#xpAcceptance .xp-title-unlocked').textContent.includes('積墨學徒')"),'level-five title reward missing');
  await noHorizontalOverflow(cdp,'XP level up');
  await screenshot(cdp,'xp-level-five-unlock');
  await evaluate(cdp,"window.ManjingoHomeRuntime.prewarmStudy().then(()=>true)");
  await evaluate(cdp,"ManjingoSessionSummary.scoreMotion(document.querySelector('#xpAcceptance'),8,10);true");
  check(await evaluate(cdp,"document.querySelector('.ink-sky-level .ink-award b')?.textContent==='Lv. 5'"),'level reward missing');
  await evaluate(cdp,"ManjingoSessionSummary.scoreMotion(document.querySelector('#xpAcceptance'),10,10);true");
  check(await evaluate(cdp,"document.querySelectorAll('.ink-sky').length===1&&document.querySelector('.ink-sky-perfect .ink-award span')?.textContent==='升至 Lv. 5'&&document.querySelectorAll('.ink-fan').length===2"),'combined promotion and perfect score');
  await cdp.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await waitFor(cdp,"!document.querySelector('.ink-sky')",'cancel full screen rewards');
  await cdp.call('Emulation.setEmulatedMedia',{features:[]});
  report.xpGrowth.titleCollection=true;report.xpGrowth.levelFiveUnlock=true;

  console.log('BROWSER_ACCEPTANCE='+JSON.stringify(report));
}

async function acceptMascot(cdp){
  await navigate(cdp,'/mascot-v2-qa.html');
  await waitFor(cdp,"!!document.querySelector('#qaWrongFeedback .feedback-mascot img')",'mascot feedback');
  const assets=await evaluate(cdp,`(async()=>{const images=Array.from(document.images);await Promise.all(images.map(img=>img.decode()));return images.filter(img=>img.src.includes('/mascot/v2/')).map(img=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,128,128);const rgba=ctx.getImageData(0,0,128,128).data;let visible=0;for(let i=3;i<rgba.length;i+=4)if(rgba[i]>32)visible++;return {src:new URL(img.src).pathname,visible}})})()`);
  check(assets.length>=11&&assets.every(asset=>asset.visible>500),'mascot artwork failed to render: '+JSON.stringify(assets));
  const mapping=await evaluate(cdp,`Object.fromEntries(['qaCorrectFeedback','qaWrongFeedback','qaComplete','qaPerfect'].map(id=>[id,new URL(document.querySelector('#'+id+' img').src).pathname]))`);
  for(const [id,file] of Object.entries({qaCorrectFeedback:'happy',qaWrongFeedback:'sad',qaComplete:'complete',qaPerfect:'celebrate'}))check(mapping[id]==='/mascot/v2/'+file+'.svg','incorrect mascot state: '+id);
  const floating=await evaluate(cdp,`Array.from(document.querySelectorAll('.feedback-mascot,.session-summary-icon.mascot-celebrate')).map(el=>{
    const img=el.querySelector('img'),lift=el.getAnimations().find(a=>a.animationName==='moling-float'),swing=img.getAnimations().find(a=>a.animationName==='moling-sway');
    if(!lift||!swing)return {floating:false};
    for(const a of img.getAnimations())if(a.effect.getTiming().iterations!==Infinity)a.finish();
    const copy=el.parentElement.querySelector('.feedback-result-copy,.session-summary-copy'),copyTop=copy.getBoundingClientRect().top;
    lift.pause();swing.pause();lift.currentTime=0;swing.currentTime=0;
    const start=el.getBoundingClientRect(),imageStart=img.getBoundingClientRect(),angleStart=parseFloat(getComputedStyle(img).rotate),liftPeriod=Number(lift.effect.getTiming().duration),swingPeriod=Number(swing.effect.getTiming().duration);
    swing.currentTime=swingPeriod/2;
    const angleEnd=parseFloat(getComputedStyle(img).rotate),swingTravel=Math.abs(img.getBoundingClientRect().left-imageStart.left),anchorTravel=Math.abs(el.getBoundingClientRect().top-start.top);
    lift.currentTime=liftPeriod/2;
    const end=el.getBoundingClientRect(),travel=Math.abs(end.top-start.top),sideTravel=Math.abs(end.left-start.left),copyTravel=Math.abs(copy.getBoundingClientRect().top-copyTop),angleAfterLift=parseFloat(getComputedStyle(img).rotate),origin=getComputedStyle(img).transformOrigin.split(' ').slice(0,2).map(parseFloat);
    lift.play();swing.play();return {floating:true,travel,sideTravel,swingTravel,anchorTravel,copyTravel,angleStart,angleEnd,angleAfterLift,liftPeriod,swingPeriod,originX:origin[0]/img.offsetWidth,originY:origin[1]/img.offsetHeight};
  })`);
  check(floating.length===4&&floating.every(item=>item.floating&&item.travel>=5&&item.sideTravel<0.1&&item.swingTravel>2&&item.anchorTravel<0.1&&item.copyTravel<1&&Math.abs(item.angleStart+3)<0.1&&Math.abs(item.angleEnd-3)<0.1&&item.angleAfterLift===item.angleEnd&&item.swingPeriod>item.liftPeriod&&Math.abs(item.originX-.72)<.01&&Math.abs(item.originY-.2)<.01),'independent tip-pivot swing or vertical floating failed: '+JSON.stringify(floating));
  await cdp.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  check(await evaluate(cdp,"Array.from(document.querySelectorAll('.feedback-mascot,.feedback-mascot img,.session-summary-icon,.session-summary-icon img')).every(el=>getComputedStyle(el).animationName==='none')"),'reduced motion did not stop mascot movement');
  await cdp.call('Emulation.setEmulatedMedia',{features:[]});
  for(const width of [320,768,899,900,1024,1440,1920]){
    await cdp.call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
    await evaluate(cdp,'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
    await noHorizontalOverflow(cdp,'mascot at '+width+'px');
    const feedbackGeometry=await evaluate(cdp,`Array.from(document.querySelectorAll('.feedback-result')).map(row=>{const mascot=row.querySelector('.feedback-mascot').getBoundingClientRect(),copy=row.querySelector('.feedback-result-copy').getBoundingClientRect(),icon=row.querySelector('.feedback-result-icon').getBoundingClientRect();return {size:mascot.width,separate:mascot.right<=copy.left+1&&copy.right<=icon.left+1,copyWidth:copy.width}})`);
    check(feedbackGeometry.length===2&&feedbackGeometry.every(item=>Math.abs(item.size-(width<=430?64:72))<=1&&item.separate&&item.copyWidth>=90),'enlarged feedback at '+width+'px: '+JSON.stringify(feedbackGeometry));
    const geometry=await evaluate(cdp,`Array.from(document.querySelectorAll('.session-summary-header')).map(header=>{const h=header.getBoundingClientRect(),copy=header.querySelector('.session-summary-copy').getBoundingClientRect(),image=header.querySelector('img'),img=image.getBoundingClientRect();return {separate:copy.right<=img.left+1,contained:img.right<=h.right+10&&copy.left>=h.left-1,size:image.offsetWidth}})`);
    check(geometry.length===2&&geometry.every(item=>item.separate&&item.contained&&Math.abs(item.size-(width<=430?96:128))<=1),'completion layout at '+width+'px: '+JSON.stringify(geometry));
    await evaluate(cdp,"window.scrollTo({top:0,behavior:'instant'});true");
    await screenshot(cdp,'mascot-feedback-'+width);
    await evaluate(cdp,"document.getElementById('qaComplete').scrollIntoView({block:'center',behavior:'instant'});true");
    await screenshot(cdp,'mascot-completion-'+width);
  }
  acceptanceReport.mascot={assets,mapping,floating,reducedMotion:true,widths:[320,768,1024,1440],passed:true};
}

const executable=chromePath();
const local=localAcceptance?await localServer():null;
const profile=await mkdtemp(join(tmpdir(),'manyingo-mobile-smoke-'));
const chrome=spawn(executable,[
  '--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--disable-component-update',
  '--disable-default-apps','--disable-sync','--metrics-recording-only','--no-first-run','--remote-debugging-port=0',
  '--user-data-dir='+profile,'--window-size=390,844','about:blank'
],{stdio:['ignore','ignore','pipe']});
let stderr='',launchError='';
chrome.once('error',error=>{launchError=error.message});
chrome.stderr.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-8000)});

let cdp=null;
const deadline=setTimeout(()=>{console.error('Browser smoke exceeded 120 seconds');chrome.kill('SIGKILL');process.exit(1)},120000);deadline.unref();
try{
  await waitJson('/json/version');
  const targets=await waitJson('/json/list');
  const page=targets.find(item=>item.type==='page');
  check(page&&page.webSocketDebuggerUrl,'Chrome page target unavailable');
  cdp=new Cdp(page.webSocketDebuggerUrl);
  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  await cdp.call('Network.enable');
  await cdp.call('Network.setCacheDisabled',{cacheDisabled:true});
  await cdp.call('Network.clearBrowserCache');
  await cdp.call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:3,mobile:true,screenWidth:390,screenHeight:844});
  await cdp.call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
  const loaded=cdp.once('Page.loadEventFired',15000);
  await cdp.call('Page.navigate',{url:baseUrl+(localAcceptance?'/?ci-mobile-smoke=1':'/?perf=1&ci-mobile-smoke=1')});
  await loaded;
  const button=await waitFor(cdp,`(()=>{const b=document.getElementById('start');if(!b||b.disabled)return null;b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,label:b.textContent}})()`,'enabled Start button');
  check(Number.isFinite(button.x)&&Number.isFinite(button.y),'Start button coordinates unavailable');
  await cdp.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:button.x,y:button.y,radiusX:1,radiusY:1,force:1,id:1}]});
  await new Promise(resolve=>setTimeout(resolve,45));
  await cdp.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  const metrics=await waitFor(cdp,'window.ManjingoStudyStartMetrics||null','study start metrics',15000);
  check(metrics.pointerDownState==='cold'||metrics.pointerDownState==='warming',`expected first-touch pointerdown state to be cold/warming, got ${metrics.pointerDownState}`);
  check(metrics.pointerDownState!=='ready','first touch unexpectedly found study-plan runtime already ready');
  check(Number.isFinite(metrics.pointerDownToFirstQuestionMs),'pointerdown-to-first-question metric missing');
  check(Number.isFinite(metrics.clickToFirstQuestionMs),'click-to-first-question metric missing');
  check(metrics.pointerDownToFirstQuestionMs<=budgetMs,`mobile cold study start ${metrics.pointerDownToFirstQuestionMs} ms exceeds ${budgetMs} ms budget`);
  const status=metrics.pointerDownToFirstQuestionMs>warnMs?'WARN':'OK';
  console.log('MOBILE_STUDY_START='+JSON.stringify({status,budgetMs,warnMs,...metrics}));
  console.log(`✓ mobile cold study start ${metrics.pointerDownToFirstQuestionMs} ms (click ${metrics.clickToFirstQuestionMs} ms, ${metrics.planSource} plan)`);
  if(localAcceptance){
    await acceptDevice(cdp,metrics);
    currentDevice='desktop';
    await cdp.call('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
    await cdp.call('Emulation.setTouchEmulationEnabled',{enabled:false});
    await cdp.call('Storage.clearDataForOrigin',{origin:baseUrl,storageTypes:'all'});
    await navigate(cdp,'/');
    await press(cdp,'#start');
    const desktopMetrics=await waitFor(cdp,'window.ManjingoStudyStartMetrics||null','desktop study start');
    await acceptDevice(cdp,desktopMetrics);
    await acceptMascot(cdp);
    const errors=cdp.events.filter(e=>e.method==='Runtime.exceptionThrown').map(e=>e.params.exceptionDetails.exception?.description||e.params.exceptionDetails.text);
    const failedAssets=cdp.events.filter(e=>e.method==='Network.responseReceived'&&e.params.response.url.startsWith(baseUrl)&&e.params.response.status>=400).map(e=>e.params.response.url);
    check(!errors.length,'uncaught browser exceptions: '+JSON.stringify(errors));
    check(!failedAssets.length,'local assets failed: '+JSON.stringify(failedAssets));
    check(!local.apiRequests.length,'acceptance unexpectedly called backend: '+JSON.stringify(local.apiRequests));
    acceptanceReport.uncaughtExceptions=errors;acceptanceReport.failedAssets=failedAssets;acceptanceReport.apiRequests=local.apiRequests;
    acceptanceReport.passed=true;
  }
}catch(error){
  if(localAcceptance&&cdp){try{await screenshot(cdp,'failure');acceptanceReport.failureDom=await evaluate(cdp,`({url:location.pathname,question:document.querySelector('#quiz .question, .lesson-question')?.textContent,html:document.querySelector('#answers, #lessonApp')?.innerHTML,errors:[]})`)}catch(_){}acceptanceReport.error=String(error.stack||error)}
  throw error;
}finally{
  clearTimeout(deadline);
  if(localAcceptance){await mkdir(artifactDir,{recursive:true});await writeFile(join(artifactDir,'report.json'),JSON.stringify(acceptanceReport,null,2))}
  if(cdp)cdp.close();
  try{chrome.kill('SIGTERM')}catch(e){}
  await new Promise(resolve=>setTimeout(resolve,100));
  await rm(profile,{recursive:true,force:true});
  if(local){local.server.closeAllConnections();await new Promise(resolve=>local.server.close(resolve))}
}
