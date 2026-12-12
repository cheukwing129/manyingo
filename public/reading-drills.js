// Unscored contrast exercises. The same reading supports three distinct actions.
(function(root){
'use strict';
const sets=[
 ['具','百廢具興','都','此人一一為具言所聞','詳細','一一','逐件述說，重點在交代得仔細。','漁人把｜聽到的事｜都詳細地｜告訴他們','簡略地'],
 ['之','輟耕之壟上','往','學而時習之','代指所學','習','「習」需要複習的對象，「之」代指學過的內容。','學習了｜又按時｜溫習｜所學的內容','前往'],
 ['而','學而時習之','順承','人不知而不慍','轉折','不慍','別人不了解自己，按常情或會生氣，結果卻相反。','別人｜不了解我｜我卻｜不生氣','所以我'],
 ['以','以刀劈狼首','用','以其境過清，不可久居','因為','不可久居','不能久留是結果，前半句交代原因。','因為｜那裏過於冷清｜所以｜不能久留','用'],
 ['其','其名為鯤','牠的','其真無馬邪','難道','邪','句末「邪」配合「其」反問，作者懷疑的是「無馬」這一說法。','難道｜真的｜沒有｜千里馬嗎','他的'],
 ['於','戰於長勺','在','青於藍','比','藍','「藍」是用來比較的藍草，並非地點。','靛青｜比｜藍草｜更青','在'],
 ['為','其名為鯤','叫作','為人謀而不忠乎','替','人謀','「人」是接受謀劃幫助的人，「為」引出受益者。','替別人｜謀劃事情｜有沒有｜盡心盡力呢','叫別人'],
 ['乃','乃重修岳陽樓','於是','問今是何世，乃不知有漢','竟然','不知有漢','連漢朝也沒聽過，出乎漁人意料。','他們問｜如今是哪個朝代｜竟然｜不知道有過漢朝','才開始'],
 ['見','見漁人，乃大驚','看見','徒見欺','被','欺','欺騙是自己承受的動作，「見」用來標示被動。','只會｜白白地｜被人｜欺騙','看見別人'],
 ['去','去國懷鄉','離開','去死肌，殺三蟲','除去','死肌','「死肌」是要清除的壞死肌肉，並非離開的地點。','除去｜壞死的肌肉｜殺滅｜三蟲','前往'],
 ['清','水尤清冽','清澈','以其境過清，不可久居','冷清','不可久居','人因環境孤寂而離去，清澈的水本身並非離去的原因。','因為｜那裏太冷清｜不能｜長久停留','水太清澈'],
 ['國','去國懷鄉','國都','國恆亡','國家','亡','上文論內政外交，「亡」指國家覆滅。','這樣的｜國家｜往往｜滅亡','家鄉'],
 ['絕','率妻子邑人來此絕境','隔絕','空谷傳響，哀轉久絕','消失','久','聲音久久才停，留意時間詞「久」所修飾的動作。','空谷裏｜傳來回聲｜哀婉曲折｜很久才消失','與世隔絕'],
 ['故','溫故而知新','舊知識','故克之','所以','克之','這是曹劌解釋取勝原因後作出的結論，「故」承接上文。','所以｜我軍｜戰勝了｜他們','從前'],
 ['顧','三顧臣於草廬之中','拜訪','顧野有麥場','回頭看','有麥場','屠戶察看四周後發現麥場，後文寫他所見的景物。','他回頭看｜發現｜野外有｜一個麥場','他前去拜訪'],
 ['從','民弗從也','跟隨','從小丘西行百二十步','自、由','小丘','「小丘」標明向西走的起點。','從小丘｜向西｜走了｜一百二十步','跟隨小丘'],
 ['也','此誠危急存亡之秋也','句末判斷','師道之不傳也久矣','句中停頓','久矣','「久矣」才說明這種情況持續多久，「也」在主語後停頓。','從師學習的風尚｜不再流傳｜已經｜很久了','難道'],
 ['者','北山愚公者，年且九十','提示話題','知之者不如好之者','指某類人','不如','「不如」比較兩類人，兩個「者」都可以譯作「……的人」。','懂得它的人｜比不上｜喜愛它｜的人','的原因'],
 ['則','此則岳陽樓之大觀也','就是','學而不思則罔','就','罔','「罔」是只學而不思的結果。「則」把條件和結果連起來。','只學習｜卻不思考｜就會｜感到迷惘','就是指'],
 ['道','道之所存，師之所存也','道理','會天大雨，道不通','道路','不通','大雨妨礙通行，句中的「道」可以讓人通過。','恰巧｜天下大雨｜道路｜不能通行','道理']
];
function mixed(list){
 const a=list.slice();
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
function node(tag,text){
 const el=document.createElement(tag);el.textContent=text||'';return el;
}
function button(text,run){
 const el=node('button',text);el.type='button';el.onclick=run;return el;
}
function render(host,row){
 const [word,first,left,second,right,clue,why,translation,extra]=row;
 const steps=translation.split('｜');
 let phase=0;
 function paint(){
  const title=node('strong',['一詞多義','原文尋證','排列譯文'][phase]+' · '+(phase+1)+' / 3');
  const prompt=node('p'),choices=node('div'),result=node('p'),action=node('div');
  choices.className='drill-buttons';result.setAttribute('role','status');
  host.replaceChildren(title,prompt,choices,result,action);
  function done(){
   choices.querySelectorAll('button').forEach(b=>b.disabled=true);
   result.textContent=phase===2?'譯文正確。'+steps.join('')+'。':'答對了。'+why;
   if(phase<2)action.append(button(phase===0?'找出原文線索':'試譯這句',()=>{phase++;paint()}));
   else action.replaceChildren(node('strong','三步完成！你已辨別「'+word+'」的兩種用法。'));
  }
  if(phase===0){
   prompt.textContent='「'+first+'」的「'+word+'」解作「'+left+'」。「'+second+'」中的「'+word+'」呢？';
   for(const value of mixed([left,right]))choices.append(button(value,()=>{if(value===right)done();else result.textContent='再看「'+clue+'」。'+why}));
  }else if(phase===1){
   prompt.textContent='點選「'+word+'」以外最能支持「'+right+'」這一解釋的部分。';
   const at=second.indexOf(clue);
   for(const part of [second.slice(0,at),clue,second.slice(at+clue.length)].filter(Boolean)){
    choices.append(button(part,()=>{if(part===clue)done();else result.textContent='想一想，哪部分能說明這個用法？'+why}));
   }
  }else{
   prompt.textContent='「'+second+'」按次序選出四個詞組，有一項多餘。';
   const picked=[];
   for(const value of mixed([...steps,extra])){
    const el=button(value,()=>{
     if(steps[picked.length]!==value){result.textContent='再試一次。留意「'+word+'」在這裏的意思是「'+right+'」。';return}
     el.disabled=true;picked.push(value);result.textContent=picked.join('');
     if(picked.length===steps.length)done();
    });
    choices.append(el);
   }
   action.append(button('重新排列',paint));
  }
 }
 paint();
}
function mount(host,question){
 const text=question?.q||'';
 const prompt=text.split('問題：').pop();
 const match=sets.find(row=>prompt.includes('「'+row[0]+'」'))||sets.find(row=>prompt.includes(row[1])||prompt.includes(row[3]));
 if(question&&!match)return;
 const box=node('details'),stage=node('div');
 box.className='reading-drill';
 box.append(node('summary',match?'換句試試「'+match[0]+'」 · 不計分':'字詞自選練習 · 不計分'));
 if(!match){
  const list=node('div');list.className='drill-buttons';
  for(const row of sets)list.append(button(row[0],()=>{render(stage,row);stage.scrollIntoView({block:'nearest'})}));
  box.append(list);
 }
 box.append(stage);if(match)render(stage,match);
 host.append(box);
}
root.ManyingoDrills={sets,mount};
if(typeof document!=='undefined'){
 const today=document.getElementById('homeToday');
 if(today)mount(today);
}
})(typeof window==='undefined'?globalThis:window);
