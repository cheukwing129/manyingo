// Content identifier for grouping observations. Never used for scoring or authorization.
(function(root){
 function version(q){
  if(!q?.id||!q.q)return null;
  const canonical=JSON.stringify([q.id,q.type||'choice',q.q,q.passageText||'',q.targetText||'',
   [...(q.o||[])].sort(),q.a??null,(q.fragments||[]).map(f=>[f.id,f.text]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0),
   q.answerOrder||[],[...(q.acceptedAnswers||[])].sort(),q.explanation||'']);
  let a=2166136261,b=5381;
  for(let i=0;i<canonical.length;i++){
   const c=canonical.charCodeAt(i);
   a=Math.imul(a^c,16777619);
   b=Math.imul(b,33)^c;
  }
  return 'q1-'+[a,b].map(n=>(n>>>0).toString(16).padStart(8,'0')).join('');
 }
 if(typeof module==='object'&&module.exports)module.exports=version;
 else root.ManjingoQuestionVersion=version;
})(globalThis);
