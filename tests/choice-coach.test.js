const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {questions}=loadReviewedCatalog();
const byId=id=>questions.find(q=>q.id===id);
const window={};
vm.runInNewContext(fs.readFileSync('public/feedback-ui.js','utf8'),{window});
const {choiceCoach}=window.ManjingoFeedbackUI;
test('choice feedback follows the selected text after shuffling and never coaches a correct or stale answer',()=>{
 let total=0,focused=0;
 for(const q of questions){
  assert.equal(choiceCoach(q,q.a),null,q.id);
  assert.equal(choiceCoach(q,'舊版選項'),null,q.id);
  if(q.type!=='choice'){assert.equal(choiceCoach(q,'a|b'),null);continue}
  for(const option of q.o.filter(x=>x!==q.a)){
   total++;
   const guide=choiceCoach(q,option);
   assert.ok(guide.method.length>=10,q.id);
   assert.deepEqual(guide,choiceCoach({...q,o:[...q.o].reverse()},option),q.id);
   if(guide.reason)focused++;
   if(guide.clue)assert.ok(q.q.includes(guide.clue)||guide.clue===option,q.id);
   if(/^ctxp/.test(q.id))assert.ok(guide.reason,q.id);
  }
 }
 assert.equal(total,3249);
 assert.equal(focused,total);
});
test('a half-correct pair isolates only the missed sentence',()=>{
 const q=byId('ctxp024');
 const a=choiceCoach(q,'通行 ／ 傳達'),b=choiceCoach(q,'通曉 ／ 精通');
 assert.match(a.reason,/甲句判斷正確。乙句你選了「傳達」/);
 assert.match(a.clue,/醫術/);
 assert.match(b.reason,/乙句判斷正確。甲句你選了「通曉」/);
 assert.match(b.clue,/雪塞山路/);
 assert.match(choiceCoach(q,'通曉 ／ 傳達').reason,/都要/);
});
test('different readings of the same metaphor get distinct reasons',()=>{
 const q=byId('tr9q016');
 const guides=q.o.filter(v=>v!==q.a).map(v=>choiceCoach(q,v));
 assert.equal(new Set(guides.map(x=>x.reason)).size,3);
 assert.match(guides.find(x=>x.reason.includes('短命')).reason,/罕有/);
 assert.ok(guides.every(x=>x.clue==='渺滄海之一粟'));
});
test('the 把 reading is not attributed to instrumental 用',()=>{
 const q=byId('p3q009');
 assert.match(choiceCoach(q,'把').reason,/處置/);
 assert.doesNotMatch(choiceCoach(q,'把').reason,/工具/);
 assert.match(choiceCoach(q,'用').reason,/工具/);
 assert.match(choiceCoach(q,'按照').reason,/準則/);
});
function orders(values){
  return values.length?values.flatMap(v=>orders(values.filter(w=>w!==v)).map(rest=>[v,...rest])):[[]];
 }
test('all 20 reading sets give exact, distinct, passage-grounded feedback across all option orders',()=>{
 const reading=questions.filter(q=>/^rdset\d{2}q[1-5]$/.test(q.id));
 assert.equal(reading.length,100);
 for(const q of reading){
  const passage=q.q.split('\n\n問題：')[0];
  const reasons=new Set();
  for(const choice of q.o){
   const guide=choiceCoach(q,choice);
   if(choice===q.a){assert.equal(guide,null);continue}
   assert.ok(guide.clue&&passage.includes(guide.clue),q.id);
   assert.ok(guide.reason.length>=12&&guide.method.length>=10,q.id);
   reasons.add(guide.reason);
   const changed=choice+'（新版本）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===choice?changed:x)},changed).reason,undefined);
  }
  assert.equal(reasons.size,3,q.id);
  for(const o of orders(q.o))for(const answer of o){
   assert.deepEqual(choiceCoach({...q,o},answer),choiceCoach(q,answer),q.id);
  }
 }
});
test('reading feedback distinguishes evidence, sequence, attribution and inference',()=>{
 const cases=[
  ['rdset04q2','牛在溪西出現',/牧人自己的說法/],
  ['rdset06q3','刻意把兩封信交同一使者',/刻意安排/],
  ['rdset15q4','木工翌日的解說',/昨夜/],
  ['rdset18q4','客人選取的石頭',/被檢驗/],
  ['rdset20q5','背人求醫的學生',/前來道謝的老婦人/]
 ];
 for(const [id,choice,pattern] of cases)assert.match(choiceCoach(byId(id),choice).reason,pattern);
});
test('six function words and related syntax, translation and reference items have distinct reasons in all orders',()=>{
 const related=new Set(['p3q032','lpq040','lpq041','cap1q012','tr2q023','tr2q024','tr2q025','tr2q026','tr5q007','tr5q008','tr5q009','tr5q011','tr9q005','ad1q026','ad1q027']);
 const items=questions.filter(q=>q.type==='choice'&&(related.has(q.id)||q.skillIds.some(s=>/^fw\.(zhi|qi|er|yi|yu|wei)$/.test(s))));
 assert.equal(items.length,132);
 for(const q of items){
  const guides=q.o.filter(v=>v!==q.a).map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const o of orders(q.o))for(const selected of o){
   assert.deepEqual(choiceCoach({...q,o},selected),choiceCoach(q,selected),q.id);
  }
 }
});
test('sentence choices cite the selected sentence and changed wording falls back safely',()=>{
 for(const id of ['p3q004','p3q012','lpq041']){
  const q=byId(id);
  for(const v of q.o.filter(x=>x!==q.a)){
   assert.equal(choiceCoach(q,v).clue,v);
   const revised=v+'（改）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?revised:x)},revised).reason,undefined);
  }
 }
 assert.match(choiceCoach(byId('tr5q008'),'比；從').reason,/來源.*深淺/);
 assert.match(choiceCoach(byId('tr3q003'),'成為').reason,/意譯.*動詞/);
});
test('all fourteen tagged particles have distinct feedback and the remaining eight survive every shuffle',()=>{
 const tagged=questions.filter(q=>q.type==='choice'&&q.skillIds.some(s=>s.startsWith('fw.')));
 assert.equal(tagged.length,228);
 for(const q of tagged){
  const guides=q.o.filter(v=>v!==q.a).map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
 }
 const items=tagged.filter(q=>q.skillIds.some(s=>/^fw\.(nai|ze|zhe|suo|ye|hu|qie|yan)$/.test(s)));
 items.push(byId('ad1q021'));
 assert.equal(items.length,112);
 for(const q of items)for(const o of orders(q.o))for(const selected of o){
  assert.deepEqual(choiceCoach({...q,o},selected),choiceCoach(q,selected),q.id);
 }
 for(const [id,v,re] of [
  ['tr2q013','才',/五日是齋戒持續/],['tr2q017','只',/何時設禮/],
  ['ctxf078','從那裏',/從洞穴出發/],['tr7q014','怎麼樣',/土地的來源/]
 ])assert.match(choiceCoach(byId(id),v).reason,re);
});
test('all context inference sentences use exact distractors and preserve clues after shuffling',()=>{
 const items=questions.filter(q=>q.type==='choice'&&q.skillIds.includes('lex.context-inference'));
 assert.equal(items.length,125);
 for(const q of items){
  const wrong=q.o.filter(x=>x!==q.a);
  const guides=wrong.map(x=>choiceCoach(q,x));
  assert.ok(guides.every(g=>g.reason&&g.method&&g.clue&&q.q.includes(g.clue)),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const v of wrong){
   const revised=v+'（改）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?revised:x)},revised).reason,undefined,q.id);
  }
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
 }
 for(const [id,v,re] of [
  ['ctxi001','叩擊',/客人.*童子/],['ctxi044','借出',/償還的是農夫/],
  ['ctxi028','比較',/兩屋的位置/],['ctxi087','比較',/客人到時/],
  ['ctxi052','士卒',/學書/],['ctxi095','最終',/指人的名詞/]
 ])assert.match(choiceCoach(byId(id),v).reason,re);
});
test('lexical coaching covers primary and secondary skills across every option order',()=>{
 const items=questions.filter(q=>q.type==='choice'&&q.skillIds.some(s=>s.startsWith('lex.')));
 assert.equal(items.length,290);
 for(const q of items){
  const guides=q.o.filter(x=>x!==q.a).map(x=>choiceCoach(q,x));
  assert.ok(guides.every(g=>g.reason&&g.method),q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
 }
 const ids=["p2q003","p2q004","p2q009","p2q013","p2q034","p2q041","p2q058","p2q065","p2q089","cap1q007","cap1q008","cap1q009","cap1q016","cap1q017","cap1q019","cap1q020","cap1q021","cap1q022","cap1q023","cap1q024","cap1q027","cap1q028","tr2q018","tr2q019","tr2q020","tr2q021","tr2q022","tr7q016","tr7q017","tr7q018","tr7q019","tr7q020","tr7q021","tr7q022","tr7q023","tr7q024","tr7q025","tr7q026","tr7q027","tr7q028","tr7q030","tr7q031","tr7q032","tr7q033","tr8q001","stl1q004","stl1q007","stl1q011","stl1q016","stl1q023","stl1q032","stl1q034","stl1q035","stl2q001","stl2q002","stl2q003","stl2q004","fq001","fq002","fq003","fq004","fq013","fq014","fq017","fq018","fq019","fq020","fq021","fq022","ad3q003","tr5q019","tr5q021","tr5q022","tr5q023","tr5q024","tr6q003","tr6q005","tr6q006","stl2q018"];
 for(const id of ids){
  const q=byId(id),wrong=q.o.filter(x=>x!==q.a);
  assert.equal(new Set(wrong.map(v=>choiceCoach(q,v).reason)).size,3,id);
  for(const v of wrong){
   const g=choiceCoach(q,v),revised=v+'（改）';
   assert.ok(g.clue&&q.q.includes(g.clue),id);
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?revised:x)},revised).reason,undefined,id);
  }
 }
 for(const [id,v,re] of [
  ['tr2q021','安慰自己',/招來的人/],['tr7q022','使動：使他成為老師',/職位/],
  ['stl1q016','出身低微、品行卑劣',/低微.*譯對.*見識/],['tr5q024','常常、經常',/各處/]
 ])assert.match(choiceCoach(byId(id),v).reason,re);
});
test('passive and fronted objects keep roles and negation under all shuffles',()=>{
 const related=['q010','cap1q014','cap1q015','ad2q005','ad3q004'];
 const items=questions.filter(q=>q.type==='choice'&&(related.includes(q.id)||
  q.skillIds.some(s=>s==='syn.passive'||s==='syn.object-fronting')));
 assert.equal(items.length,57);
 for(const q of items){
  const wrong=q.o.filter(v=>v!==q.a);
  const guides=wrong.map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
 }
 for(const [id,v,re] of [
  ['sxc017','鄉人賞哥哥，官府譏笑弟弟',/兄弟的遭遇找對了/],
  ['sxc024','識何',/憑甚麼/],['sxc027','彼欺我',/少了「不」/],
  ['lpq045','有陋何',/「何」要放在「陋」前/],['ad2q005','鄒忌不相信別人',/回指鄒忌/]
 ]){
  const q=byId(id),edited=v+'（改）';
  assert.match(choiceCoach(q,v).reason,re);
  assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined);
  assert.equal(choiceCoach({...q,q:'更新後的題幹'},v).reason,undefined);
 }
});
test('postposed modifiers preserve their head and semantic role across all option orders',()=>{
 const related=['tr2q005','tr2q008','tr9q009'];
 const items=questions.filter(q=>q.type==='choice'&&(related.includes(q.id)||
  q.skillIds.some(s=>s==='syn.adverbial-postpose'||s==='syn.attributive-postpose')));
 assert.equal(items.length,42);
 for(const q of items){
  const wrong=q.o.filter(v=>v!==q.a);
  const guides=wrong.map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
  for(const v of wrong){
   const edited=v+'（改）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined,q.id);
   assert.equal(choiceCoach({...q,q:'新題幹'},v).reason,undefined,q.id);
  }
 }
 for(const [id,v,re] of [
  ['sxc032','出發的地方',/終點/],['sxc035','停船的終點',/離開渡口/],
  ['sxc039','求學的對象',/前一個.*後一個/],['sxc048','選出已坐滿百人的船',/載客能力/],
  ['sxc049','記下勤奮或好問的學生',/只符合一項/],['tr8q007','迷惘了很久',/面積/]
 ])assert.match(choiceCoach(byId(id),v).reason,re);
});
test('judgment and ellipsis feedback tracks roles and negative scope after shuffling',()=>{
 const items=questions.filter(q=>q.type==='choice'&&q.skillIds.some(s=>/^syn\.(judgment|ellipsis-)/.test(s)));
 assert.equal(items.length,49);
 for(const q of items){
  const guides=q.o.filter(v=>v!==q.a).map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.method),q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
 }
 for(const [id,v,re] of [
  ['tr5q017','都尉',/誰故意/],['ad1q028','氣',/擊鼓的次數/],
  ['sxc007','路途不遠所以我不害怕',/沒有說路程短/],
  ['tr8q003','十五城',/趙國打算交給秦國/],['cap1q011','陳勝者，陽城人也',/例外/]
 ]){
  const q=byId(id),edited=v+'（改）';
  assert.match(choiceCoach(q,v).reason,re);
  assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined);
  assert.equal(choiceCoach({...q,q:'新題幹'},v).reason,undefined);
 }
});
test('all syntax choices have feedback and patterns preserve question force and scope',()=>{
 const items=questions.filter(q=>q.type==='choice'&&(q.id==='tr4q014'||q.skillIds.some(s=>s.startsWith('syn.'))));
 assert.equal(items.length,164);
 for(const q of items){
  const guides=q.o.filter(v=>v!==q.a).map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.method),q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
 }
 for(const [id,v,re] of [
  ['tr8q011','用甚麼武器攻打？',/句末.*為/],['tr8q014','用甚麼／帶了甚麼物件',/證據/],
  ['tr4q014','讓步',/無以/],['tr5q006','寧願……嗎，詢問個人意願',/血統/]
 ]){
  const q=byId(id),edited=v+'（改）';
  assert.match(choiceCoach(q,v).reason,re);
  assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined);
  assert.equal(choiceCoach({...q,q:'新題幹'},v).reason,undefined);
 }
 assert.match(choiceCoach(byId('tr4q014'),'轉折').method,/不可不學/);
});
test('argument feedback distinguishes textual evidence from unsupported conclusions',()=>{
 const items=questions.filter(q=>q.type==='choice'&&q.skillIds.includes('read.argumentation'));
 assert.equal(items.length,35);
 for(const q of items){
  const wrong=q.o.filter(v=>v!==q.a),guides=wrong.map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method&&q.q.includes(g.clue)),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
  for(const v of wrong){
   const edited=v+'（改）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined,q.id);
   assert.equal(choiceCoach({...q,q:'更新後的題幹'},v).reason,undefined,q.id);
  }
 }
 for(const [id,part,re] of [
  ['tr10q004','只要船停下來',/不能把刻痕送回/],
  ['tr10q020','最初動機',/守株失敗之後/],
  ['tr10q024','迅速擊敗',/久相持/],['lpq057','描寫',/兩個角度/]
 ]){
  const q=byId(id);
  assert.match(choiceCoach(q,q.o.find(v=>v.includes(part))).reason,re);
 }
});
test('short reading feedback tracks speakers, chronology and limits of inference',()=>{
 const items=questions.filter(q=>q.type==='choice'&&/^(tr10q|psq)/.test(q.id));
 assert.equal(items.length,48);
 for(const q of items){
  const wrong=q.o.filter(v=>v!==q.a),guides=wrong.map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method&&q.q.includes(g.clue)),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
  for(const v of wrong){
   const edited=v+'（改）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined,q.id);
   assert.equal(choiceCoach({...q,q:'更新後的題幹'},v).reason,undefined,q.id);
  }
 }
 for(const [id,part,re] of [
  ['tr10q007','百獸相信',/只說老虎信了/],['tr10q027','路旁的李樹',/多子/],
  ['tr10q035','捂住別人',/自己/],['psq004','微弱',/習慣驢叫/],
  ['psq016','晚上照舊',/抵銷/]
 ]){
  const q=byId(id);
  assert.match(choiceCoach(q,q.o.find(v=>v.includes(part))).reason,re);
 }
});
test('rhetorical effects use passage evidence for all three distractors in every order',()=>{
 const items=questions.filter(q=>q.type==='choice'&&/^rh[abc]/.test(q.id));
 assert.equal(items.length,30);
 for(const q of items){
  const wrong=q.o.filter(v=>v!==q.a),guides=wrong.map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method&&q.q.split('問題：')[0].includes(g.clue)),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
  for(const v of wrong){
   const edited=v+'（改）';
   assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined,q.id);
   assert.equal(choiceCoach({...q,q:'更新後的題幹'},v).reason,undefined,q.id);
  }
 }
 for(const [id,part,re] of [
  ['rha002','催花',/擬人判斷對了/],['rhb002','風勢',/一葉/],['rhc004','漏水位置',/各取一瓢/],['rhc009','停止揮手',/視野/]
 ]){const q=byId(id);assert.match(choiceCoach(q,q.o.find(v=>v.includes(part))).reason,re)}
});
test('tr9 choices preserve distinct feedback across orders and track roles, wording and inference',()=>{
 const items=questions.filter(q=>q.type==='choice'&&q.id.startsWith('tr9q'));
 assert.equal(items.length,30);
 for(const q of items){
  const wrong=q.o.filter(v=>v!==q.a),guides=wrong.map(v=>choiceCoach(q,v));
  assert.ok(guides.every(g=>g.reason&&g.clue&&g.method&&q.q.includes(g.clue)),q.id);
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  for(const o of orders(q.o))for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
 }
 for(const [id,part,re] of [
  ['002','沛公',/聽消息/],['006','沛公先下令',/執行者/],['012','遙遠',/近/],
  ['018','難免',/可以無悔/],['023','一定',/常在/],['025','分賞',/欲王/]
 ]){
  const q=byId('tr9q'+id),v=q.o.find(x=>x.includes(part)),edited=v+'（改）';
  assert.match(choiceCoach(q,v).reason,re);
  assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined,q.id);
  assert.equal(choiceCoach({...q,q:'更新後的題幹'},v).reason,undefined,q.id);
 }
});
test('every choice has distinct reasons that follow its text in all 24 orders',()=>{
 for(const q of questions.filter(q=>q.type==='choice')){
  const expected=new Map(q.o.map(v=>[v,choiceCoach(q,v)]));
  const wrong=q.o.filter(v=>v!==q.a);
  assert.equal(wrong.length,3,q.id);
  assert.equal(new Set(wrong.map(v=>expected.get(v).reason)).size,3,q.id);
  assert.equal(expected.get(q.a),null,q.id);
  for(const o of orders(q.o)){
   for(const v of o)assert.deepEqual(choiceCoach({...q,o},v),expected.get(v),q.id);
  }
 }
});
test('reviewed explanations address the particular misconception and ignore stale evidence',()=>{
 for(const [id,part,re] of [
  ['p2q044','祭品不足',/前半讀對了.*小信未孚/],
  ['p2q050','畏我',/妾/],['cap1q006','樂則樂',/而/],
  ['tr2q006','所以',/並列/],['tr4q003','項羽未得',/未得/],
  ['tr5q014','第二場',/擊鼓/],['tr8q016','逐漸',/快慢/],
  ['stl1q030','過去',/招禍/],['stl2q015','秦王',/受請/],
  ['ad2q007','湖水清澈',/湖勢浩大/],['ad3q006','家境清貧',/後句.*對的/]
 ]){
  const q=byId(id),v=q.o.find(x=>x!==q.a&&x.includes(part));
  assert.ok(v,id);
  const g=choiceCoach(q,v),edited=v+'（修訂）';
  assert.match(g.reason,re,id);
  assert.ok(q.q.includes(g.clue),id);
  assert.equal(choiceCoach({...q,o:q.o.map(x=>x===v?edited:x)},edited).reason,undefined,id);
  assert.equal(choiceCoach({...q,q:'題幹已更新'},v).reason,undefined,id);
 }
});
test('passage transfer coaching distinguishes what was observed from what was inferred',()=>{
 for(const [id,part,reason] of [
  ['rdset15q2','近處的人曾用水',/木工的話/],
  ['rdset16q2','老師已讀出',/後得別本/],
  ['rdset17q1','妹妹準備糊窗',/將.*兒子/],
  ['rdset18q1','都偏輕',/客人拾石時/],
  ['rdset19q2','准許出售',/准售/],
  ['rdset20q1','確曾救人',/後來/],
  ['tr10q012','太傅說',/兄女曰/],
  ['tr10q016','不孝',/乙的父親/],
  ['psq002','古款不真',/退琴之後/],
  ['psq005','習慣後',/終不敢搏/],
  ['psq008','都想捕捉',/飲露/],
  ['psq011','又親自試',/問焉/],
  ['psq014','互不相通',/學非本不同/]
 ]){
  const q=byId(id),selected=q.o.find(v=>v.includes(part));
  assert.ok(selected&&selected!==q.a,id);
  assert.match(choiceCoach(q,selected).reason,reason,id);
 }
});
test('context grammar feedback addresses the exact clause that was misread',()=>{
 for(const [id,part,reason] of [
  ['p3q008','甲並列，乙順承',/猶/],
  ['p3q016','從溪中取水，井水',/較甜/],
  ['p3q020','鄰人的兒子，鄰人猜',/還未登場/],
  ['p3q024','學會駕船',/教哪一門/],
  ['p3q028','士卒捉了敵軍，將領去救士卒',/為.*所/],
  ['p3q031','吾信誰，問自己應向',/語序還原正確/],
  ['p3q037','童還他書',/歸還之後/],
  ['ad1q009','把樹林當叢草',/眼前實物/],
  ['tr3q011','愛好它的人，勝過以',/不如/],
  ['tr7q008','我快要死了',/死期/]
 ]){
  const q=byId(id),v=q.o.find(x=>x.includes(part));
  assert.ok(v&&v!==q.a,id);
  const coach=choiceCoach(q,v);
  assert.match(coach.reason,reason,id);
  assert.ok(q.q.includes(coach.clue),id);
  for(const o of orders(q.o))assert.deepEqual(choiceCoach({...q,o},v),coach,id);
 }
});
test('sentence reading preserves evidence and feedback when choices are reordered',()=>{
 const items=questions.filter(q=>q.difficultyTier==='transfer'&&/^tr[4569]q/.test(q.id));
 assert.equal(items.length,28);
 for(const q of items){
  const guides=q.o.filter(v=>v!==q.a).map(v=>choiceCoach(q,v));
  assert.equal(new Set(guides.map(g=>g.reason)).size,3,q.id);
  assert.ok(guides.every(g=>g.reason&&g.method&&g.clue&&q.q.includes(g.clue)),q.id);
  for(const o of orders(q.o))for(const v of o)
   assert.deepEqual(choiceCoach({...q,o},v),choiceCoach(q,v),q.id);
 }
 for(const [id,part,reason] of [
  ['tr4q005','同是亡國',/非.*第一項/],
  ['tr4q006','擔心秦軍',/欲勿予/],
  ['tr4q011','項伯無法靠近',/才換人/],
  ['tr4q012','逐漸緩和',/愈急/],
  ['tr4q018','引起意外變故',/與.*備/],
  ['tr4q023','不可能忘記',/預測/],
  ['tr5q018','我因此',/跟從/],
  ['tr5q023','同僚',/至親/],
  ['tr9q024','乙再設想幾種可能',/學/],
  ['tr9q030','德行如風雨',/成德/]
 ]){
  const q=byId(id),v=q.o.find(s=>s.includes(part));
  assert.ok(v&&v!==q.a,id);
  assert.match(choiceCoach(q,v).reason,reason,id);
 }
});
