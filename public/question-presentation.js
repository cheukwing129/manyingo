(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.ManjingoQuestionPresentation=api;
})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 function escape(value){return String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 // Keep the exact question text: feedback, history and summaries can still
 // identify it. Only unambiguous reading/prompt boundaries are separated.
 function parts(value){
  const text=String(value||''),marker='\n\n問題：',boundary=text.indexOf(marker);
  if(text.startsWith('【閱讀材料】')&&boundary>=0)return {reading:text.slice(0,boundary),prompt:text.slice(boundary)};
  const start=text.indexOf('「'),end=text.indexOf('」',start+1);
  if(start<0||start>40||end<0)return {reading:'',prompt:text};
  const prefix=text.slice(0,start),quote=text.slice(start+1,end),tail=text.slice(end+1);
  // Multiple-quote comparisons and quotations embedded in instructions stay
  // intact. A short quoted word alone is not a reading passage.
  if(!/^(?:《[^》]+》)?$/.test(prefix)||quote.length<5||!/[，。；、：]/.test(quote)||!tail||/^(?:與|和|、|及|或)/.test(tail))return {reading:'',prompt:text};
  return {reading:text.slice(0,end+1),prompt:tail};
 }
 // Some older cards put only a glossary in the reading block. Move the
 // quoted source out of the task, keeping comparisons and translations intact.
 function extractSource(task){
  const match=task.match(/^(.*?)(「[^」]+」)([\s\S]+)$/);
  if(!match)return null;
  const [,lead,quote,tail]=match;
  if(lead==='比較'){
   const pair=tail.match(/^與(「[^」]+」)。(.*)$/);
   return pair?{source:quote+'\n'+pair[1],task:'比較以上兩句。'+pair[2]}:null;
  }
  if(lead==='若把')return {source:quote,task:'若把原句'+tail};
  if(lead==='翻譯《鴻門宴》')return {source:'《鴻門宴》'+quote,task:'翻譯原句'+tail};
  if(lead==='讀小段：')return {source:quote,task:tail};
  if(lead&&!/^《[^》]+》(寫宋榮子)?$/.test(lead))return null;
  const intro=tail.startsWith('的')?'句中':tail.startsWith('中')?'句':tail.startsWith('屬於')?'原句':tail.startsWith('，')?'句中':'';
  return {source:lead+quote,task:(intro+tail).replace('句中的「為」在句中','「為」在句中').replace('句中的核心主幹','原句的核心主幹')};
 }
 function noteAnchor(note){
  // A note may describe the context or a name abbreviated in the passage.
  const special=[
   ['這裡的莊子','莊子'],['陶淵明','陶淵明'],['第一個「青」','青'],
   ['這段是諸葛亮','臣'],['此段把','']
  ];
  const override=special.find(([prefix])=>note.startsWith(prefix));
  return override?override[1]:note.split(/[＝是指即，]/)[0].replace(/[「」]/g,'')||note.match(/^是[心鳥]/)?.[0]||'';
 }
 function annotated(part){
  if(!part.reading.startsWith('【閱讀材料】'))return null;
  const lines=part.reading.slice('【閱讀材料】'.length).split('\n');
  const index=lines.findIndex(line=>/^(輔助註釋|詞語註|人物註)：/.test(line));
  if(index<0)return null;
  const glossary=lines.splice(index,1)[0].split('：').slice(1).join('：');
  const extras=lines.filter(line=>/^(情境|試譯)：/.test(line));
  let source=lines.filter(line=>!extras.includes(line)).join('\n'),task=part.prompt.slice('\n\n問題：'.length);
  if(!source){
   const extracted=extractSource(task);
   if(!extracted)return null;
   ({source,task}=extracted);
  }
  const title=source.match(/^《[^》]+》/);
  const groups={
   '郯子、萇弘、師襄、老聃':['郯子','萇弘','師襄','老聃'],
   '項伯、項莊':['項伯'],'項羽、曹無傷':['項羽','曹無傷'],
   '霸上、關中':['霸上','關中'],'入、出':['入','出'],'諸葛亮、揚雄':['諸葛','子雲']
  };
  const notes=glossary.replace(/。$/,'').split('；').filter(Boolean).map(text=>{
   const key=Object.keys(groups).find(prefix=>text.startsWith(prefix));
   const words=key?groups[key]:[noteAnchor(text)];
   const matches=words.map(word=>{
    let start=word?source.indexOf(word,title?title[0].length:0):-1;
    if(word==='弈'&&source.includes('善弈'))start=source.indexOf('善弈')+1;
    return {word,start,end:start+word.length};
   }).filter(m=>m.start>=0);
   return {text,matches};
  }).sort((a,b)=>(a.matches[0]?.start??Infinity)-(b.matches[0]?.start??Infinity));
  let pos=0,body='',list='';
  const refs=[];
  notes.forEach(({text,matches},i)=>{
   const num=i+1;
   const entry='<b>'+num+'.</b><span>'+escape(text)+'。</span>';
   // A passage-wide comment has no single word to link to.
   list+='<span role="listitem">'+(matches.length?'<button type="button" class="note-line" data-note="'+num+'" aria-pressed="false">'+entry+'</button>':'<span class="note-line">'+entry+'</span>')+'</span>';
   matches.forEach(m=>refs.push({...m,num}));
  });
  refs.sort((a,b)=>a.start-b.start);
  for(const {word,start,end,num} of refs){
   if(start<pos)continue;
   body+=escape(source.slice(pos,start))+'<button type="button" class="note-word" data-note="'+num+'" aria-pressed="false" aria-label="'+escape(word)+'，註釋 '+num+'">'+escape(word)+'<sup class="note-ref">'+num+'</sup></button>';
   pos=end;
  }
  body+=escape(source.slice(pos));
  const reading='<span class="reading-title">【閱讀材料】</span>'+body+
   '<span class="reading-notes" role="list" aria-label="註釋">'+list+'</span>'+
   extras.map(line=>'<span class="reading-extra">'+escape(line)+'</span>').join('');
  return {reading,prompt:'問題：'+task};
 }
 function markup(question){
  const text=typeof question==='string'?question:question&&question.q,part=parts(text);
  // Emphasise only the quoted target in the question, never a guessed answer
  // or every occurrence of a polysemous word in the reading passage.
  const target=question?.kpId==="kp_read_references"?part.prompt.match(/問題：「([^」]+)」/):part.prompt.match(/^(?:中|中的|中，)?「([^「」]{1,5})」/);
  let reading=escape(part.reading);
  // For our own short exercises the prompt identifies the exact word(s).
  const drill=part.reading.startsWith('【閱讀材料】（自擬）')&&part.prompt.match(/問題：(?:句中|甲、乙兩句的|根據上下文，)「([一-鿿]{1,3})」/);
  if(drill){
   const mark='<mark class="reading-focus">'+escape(drill[1])+'</mark>';
   reading=reading.split(drill[1]).join(mark);
  }else if(target&&part.reading.split(target[1]).length===2){
   const [left,right]=part.reading.split(target[1]);
   reading=escape(left)+'<mark class="reading-focus">'+escape(target[1])+'</mark>'+escape(right);
  }
  const notes=annotated(part);
  // Keep the source for grading, rotation and feedback after reordering.
  const original=notes?' data-source-question="'+escape(text)+'"':'';
  const prompt=escape(notes?notes.prompt:part.prompt).replace(/^中(?=的?「)/,'<span class="sentence-lead">中</span>').replace(/(不正確|不符合|不恰當|不屬於|不適合|有誤)/g,'<strong class="question-negative">$1</strong>').replace(/「([^「」\n]{1,16})」/g,'<strong class="question-target">「$1」</strong>');
  return (part.reading?'<span class="question-reading"'+original+'>'+(notes?notes.reading:reading)+'</span>':'')+'<span class="question-task">'+prompt+'</span>';
 }
 function selectNote(event){
  const control=event.target?.closest?.('button[data-note]');
  const reading=control?.closest('.question-reading');
  if(!reading)return;
  const selected=control.getAttribute('aria-pressed')==='true'?'':control.dataset.note;
  let partner=null;
  for(const item of reading.querySelectorAll('button[data-note]')){
   const active=item.dataset.note===selected;
   item.setAttribute('aria-pressed',String(active));
   if(active&&!partner&&item.classList.contains('note-line')!==control.classList.contains('note-line'))partner=item;
  }
  if(!partner)return;
  const bounds=partner.getBoundingClientRect();
  const dock=reading.closest('#quiz,#lessonApp')?.querySelector('.question-actions');
  const bottom=dock?.getBoundingClientRect().top||window.innerHeight;
  if(bounds.top<0||bounds.bottom>Math.min(bottom,window.innerHeight)){
   partner.scrollIntoView({block:'center',behavior:'instant'});
   if(event.detail===0)partner.focus({preventScroll:true});
  }
 }
 if(typeof document!=='undefined')document.addEventListener?.('click',selectNote);
 return {escape,parts,markup};
});
