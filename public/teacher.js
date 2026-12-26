'use strict';
const el=id=>document.getElementById(id);
const pct=(x,n)=>n?(x*100/n).toFixed(1)+'%':'—';
const tiers={foundation:'基礎',application:'應用',transfer:'遷移'};
const part=(x,n)=>Number.isInteger(x)&&x>=0&&x<=n;
const label=x=>typeof x==='string'&&x.length<=5000;
const kind=r=>r.current?'current':r.version==='unknown'?'unknown':'older';
function valid(r){
 return r&&label(r.id)&&label(r.prompt)&&label(r.skill)&&label(r.answer)&&label(r.version)&&
  /^(unknown|q1-[0-9a-f]{16})$/.test(r.version)&&typeof r.current==='boolean'&&
  Object.hasOwn(tiers,r.tier)&&part(r.n,1e8)&&r.n>=10&&part(r.right,r.n)&&
  (r.retry===null||r.retry&&r.version!=='unknown'&&part(r.retry.n,r.n)&&r.retry.n>=10&&
   part(r.retry.before,r.retry.n)&&part(r.retry.after,r.retry.n))&&
  (r.wrong===null||r.wrong&&r.current&&label(r.wrong.option)&&part(r.wrong.count,r.n-r.right)&&r.wrong.count>=3);
}
let rows=[],ticket=0;
function node(tag,text,cls){
 const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=text;return n;
}
function metric(id,value,count){
 el(id).textContent=pct(value,count);
 const bar=el(id+'Bar');
 bar.parentElement.hidden=!count;
 bar.style.setProperty('--ratio',count?String(value/count):'0');
}
function render(){
 const query=el('search').value.toLowerCase().trim();
 const list=rows.filter(r=>(el('rev').value==='all'||kind(r)===el('rev').value)&&
  (!el('tier').value||r.tier===el('tier').value)&&(!el('skill').value||r.skill===el('skill').value)&&
  (r.id+' '+r.prompt).toLowerCase().includes(query));
 const sort=el('sort').value;
 list.sort((a,b)=>sort==='id'?a.id.localeCompare(b.id):sort==='count'?b.n-a.n:a.right/a.n-b.right/b.n);
 let n=0,right=0,p=0,before=0,after=0;
 const out=document.createDocumentFragment();
 for(const r of list){
  n+=r.n;right+=r.right;
  const d=node('details',''),s=node('summary',''),title=node('div',''),score=node('div',pct(r.right,r.n)+' · '+r.n+'人');
  const bar=document.createElement('progress');bar.max=r.n;bar.value=r.right;bar.setAttribute('aria-label','首答正確率');score.append(bar);
  title.append(node('b',r.skill+' · '+tiers[r.tier]),node('small',r.id+'　'+({current:'現版',older:'其他版本',unknown:'版本不明'})[kind(r)]+' '+(r.version==='unknown'?'':r.version.slice(3,11))));
  s.append(title,score);
  const body=node('div','','body');
  const prompt=node('p',r.current?r.prompt:'沒有可核對的歷史題面，僅顯示統計。','report-prompt');
  if(r.current&&window.ManjingoQuestionPresentation&&/(輔助註釋|詞語註|人物註)：/.test(r.prompt)){
   // Only render the shared escaped markup, never the raw imported HTML.
   prompt.innerHTML=window.ManjingoQuestionPresentation.markup(r.prompt);
  }
  body.append(prompt);
  if(r.current)body.append(node('p','參考答案　'+r.answer));
  if(r.wrong)body.append(node('p','常見誤選　'+r.wrong.option+'（'+r.wrong.count+' 人）','wrong'));
  if(r.retry){
   const t=r.retry;p+=t.n;before+=t.before;after+=t.after;
   body.append(node('p',t.n+' 人配對　首答 '+pct(t.before,t.n)+' → 首次重做 '+pct(t.after,t.n)));
  }else body.append(node('small','未有足夠的同版本配對紀錄。'));
  d.append(s,body);out.append(d);
 }
 el('list').replaceChildren(out);el('empty').hidden=!!list.length;
 el('total').textContent=list.length;metric('first',right,n);
 el('size').textContent=n+' 組人題紀錄';el('sample').textContent=p+' 組配對';
 metric('paired',before,p);metric('again',after,p);
}
function clearReport(message){
 ticket++;rows=[];el('list').replaceChildren();el('skill').replaceChildren();
 el('data').hidden=el('reset').hidden=true;el('status').dataset.demo='false';el('status').textContent=message;
 for(const id of ['total','first','paired','again','size','sample','search'])el(id).textContent='';
 el('search').value='';el('tier').value='';el('sort').value='rate';
}
function show(report,sample=false){
 clearReport('載入中…');
 rows=report.rows;
 el('skill').add(new Option('所有技能',''));
 for(const v of new Set(rows.map(r=>r.skill)))el('skill').add(new Option(v,v));
 el('rev').value=rows.some(r=>r.current)?'current':'all';
 el('status').dataset.demo=String(sample);
 el('status').textContent=sample?'示例 · 全部數字均為模擬，切換「所有版本」可比較同題。':
  report.start.slice(0,10)+' 至 '+report.end.slice(0,10)+'（UTC） · '+rows.length+' 個達標版本';
 el('data').hidden=el('reset').hidden=false;render();
}
el('pick').onclick=()=>el('file').click();
el('reset').onclick=()=>clearReport('報告已清除。');
el('file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 clearReport('正在檢查報告…');const job=ticket;
 try{
  if(file.size>12e6)throw Error();
  const r=JSON.parse(await file.text());
  if(job!==ticket)return;
  if(r?.format!=='manyingo-teacher-1'||!Array.isArray(r.rows)||r.rows.length>10000||
   !r.rows.every(valid)||!label(r.start)||!label(r.end)||!(Date.parse(r.start)<Date.parse(r.end))||
   new Set(r.rows.map(x=>JSON.stringify([x.id,x.version]))).size!==r.rows.length)throw Error();
  show(r);
 }catch{if(job===ticket)clearReport('無法讀取。請選用 Manyingo 教師分析 JSON 報告（上限 12 MB）。')}
};
for(const id of ['rev','tier','skill','sort','search'])el(id).oninput=render;
el('demo').onclick=()=>show({rows:[
 {id:'例一',version:'q1-1122334455667788',current:true,skill:'通假字',tier:'transfer',prompt:'「毋內諸侯」要求守關者怎樣做？',answer:'不讓諸侯進關',n:30,right:12,retry:{n:18,before:5,after:14},wrong:{option:'准許諸侯進關',count:10}},
 {id:'例一',version:'q1-9988776655443322',current:false,skill:'通假字',tier:'transfer',n:24,right:17,retry:null},
 {id:'例二',version:'q1-abcd123456781234',current:true,skill:'古今異義',tier:'application',prompt:'「先帝不以臣卑鄙」中的「卑鄙」是甚麼意思？',answer:'身分低微，見識淺陋',n:25,right:18,retry:{n:12,before:6,after:9},wrong:{option:'品行惡劣',count:6}},
 {id:'例三',version:'q1-bbcc123456781234',current:true,skill:'實詞推義',tier:'foundation',prompt:'「人有亡斧者」的「亡」是甚麼意思？',answer:'丟失',n:28,right:24,retry:null}
]},true);
