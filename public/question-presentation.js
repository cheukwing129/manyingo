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
  const prompt=escape(part.prompt).replace(/^中(?=的?「)/,'<span class="sentence-lead">中</span>').replace(/(不正確|不符合|不恰當|不屬於|不適合|有誤)/g,'<strong class="question-negative">$1</strong>').replace(/「([^「」\n]{1,16})」/g,'<strong class="question-target">「$1」</strong>');
  return (part.reading?'<span class="question-reading">'+reading+'</span>':'')+'<span class="question-task">'+prompt+'</span>';
 }
 return {escape,parts,markup};
});
