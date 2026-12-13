(function(){
'use strict';
function clean(v){return String(v||'').replace(/\s+/g,' ').trim()}
function answerKey(v){return String(v||'').replace(/[，。、；：！？\s]/g,'')}
function unique(items){return Array.from(new Set((items||[]).map(clean).filter(Boolean)))}
function installMascotStyle(){
 if(typeof document==='undefined'||document.getElementById('mascotFeedbackStyle'))return false;
 const style=document.createElement('style');style.id='mascotFeedbackStyle';style.textContent='.feedback-ui.correct .feedback-mascot img{animation:moling-correct .3s ease-out,moling-sway var(--moling-sway-period) ease-in-out infinite}.feedback-ui.wrong .feedback-mascot img{animation:moling-encourage .3s ease-out,moling-sway var(--moling-sway-period) ease-in-out infinite}.mascot-state-celebrate img{animation:moling-celebrate .5s ease-out,moling-sway var(--moling-sway-period) ease-in-out infinite}@keyframes moling-correct{from{transform:translateY(3px)}to{transform:translateY(0)}}@keyframes moling-encourage{from{opacity:.6}to{opacity:1}}@keyframes moling-celebrate{0%{transform:translateY(4px)}50%{transform:translateY(-4px)}100%{transform:translateY(0)}}@media(prefers-reduced-motion:reduce){.feedback-mascot img,.session-summary-icon img{animation:none!important}}';document.head.appendChild(style);return true
}
function installFastNextStyle(){return false}
function questionForScope(scope){
 const content=window.ManjingoContent;if(!content||!Array.isArray(content.questions)||!scope||!scope.querySelector)return null;
 const node=scope.querySelector('.question,.lesson-question'),text=clean(node&&node.textContent);if(!text)return null;
 return content.questions.find(q=>clean(q&&q.q)===text)||null;
}
function questionFor(feedback){
 const scope=feedback.closest&&((feedback.closest('#quiz'))||(feedback.closest('.lesson-content'))||(feedback.parentElement));
 return questionForScope(scope);
}
function selectedAnswer(feedback){
 const scope=feedback.closest&&((feedback.closest('#quiz'))||(feedback.closest('.lesson-content'))||(feedback.parentElement));
 if(!scope||!scope.querySelector)return'';
 const wrong=scope.querySelector('.option.wrong');if(wrong)return clean(wrong.textContent);
 const input=scope.querySelector('.input,.fill-input');return input?clean(input.value):'';
}
function sliceLabel(text,label,nextLabels){
 const source=clean(text),start=source.indexOf(label);if(start<0)return'';
 const from=start+label.length;let end=source.length;
 (nextLabels||[]).forEach(next=>{const i=source.indexOf(next,from);if(i>=0&&i<end)end=i});
 return clean(source.slice(from,end));
}
function explanationFromText(text){return sliceLabel(text,'為甚麼？',['你可能混淆了：','判斷提示：','相似例子：','概念掌握度：','下一步：'])}
function parseCorrectAnswer(text){return sliceLabel(text,String(text).includes('參考譯文：')?'參考譯文：':'正確答案：',['為甚麼？','你可能混淆了：','判斷提示：','相似例子：','概念掌握度：','下一步：'])}
function metricLines(text){
 const raw=clean(text),lines=[];
 const concept=raw.match(/概念(?:掌握度)?[： ]+([0-9]{1,3}%)/);if(concept)lines.push('概念掌握度 '+concept[1]);
 const masterySource=raw.replace(/概念(?:掌握度)?[： ]+[0-9]{1,3}%/g,'');
 const mastery=masterySource.match(/(?:🧠\s*)?掌握度[： ]+([0-9]{1,3}%)/);if(mastery)lines.push('掌握度 '+mastery[1]);
 const xp=raw.match(/(?:本題獲得[： ]*)?\+?([0-9]+)\s*XP/);if(xp)lines.push('本題 +'+xp[1]+' XP');
 const review=raw.match(/建議下次複習[： ]+([^📅⭐]+?)(?=本題|$)/);if(review)lines.push('下次複習 '+clean(review[1]));
 return unique(lines);
}
function supportingLines(feedback,question,raw){
 const lines=[];
 feedback.querySelectorAll&&feedback.querySelectorAll('.mastery').forEach(node=>{const text=clean(node.textContent);if(/^✅|^🔁/.test(text))lines.push(text.replace(/^[✅🔁]\s*/,''))});
 const selected=selectedAnswer(feedback);
 if(question&&question.misconception){lines.push('常見混淆：'+clean(String(question.misconception).replace('{answer}',selected||'這個答案')))}
 else {const mixed=sliceLabel(raw,'你可能混淆了：',['判斷提示：','相似例子：','概念掌握度：','下一步：']);if(mixed)lines.push('常見混淆：'+mixed)}
 if(question&&question.example)lines.push('對照例子：'+clean(question.example).replace(/^例：/,''));
 else {const example=sliceLabel(raw,'相似例子：',['概念掌握度：','下一步：']);if(example)lines.push('對照例子：'+example)}
 return unique(lines);
}
function explanation(feedback,question,raw,isCorrect){
 if(question&&question.explanation)return clean(question.rationale&&question.explanation.startsWith(question.rationale)?question.rationale:question.explanation);
 const parsed=explanationFromText(raw);if(parsed)return parsed;
 if(!isCorrect&&question&&question.misconceptionLabel)return '這題考的是「'+clean(question.misconceptionLabel)+'」，先比較各選項在語境中的功能。';
 if(!isCorrect)return '先對照正確答案，再回到題目的語境與判斷規則。';
 return'';
}
function build(tag,className,text){const node=document.createElement(tag);if(className)node.className=className;if(text!=null)node.textContent=text;return node}
function mascotRuntime(){return window.ManjingoMascotRuntime||null}
function mascotFeedbackState(isCorrect){return isCorrect?'happy':'encouraging'}
function mascotFeedbackAsset(state){const runtime=mascotRuntime();if(runtime&&typeof runtime.asset==='function')return runtime.asset(state);return state==='happy'?'./mascot/v2/happy.svg':'./mascot/v2/sad.svg'}
function mascotFeedback(isCorrect){
 const state=mascotFeedbackState(isCorrect),wrap=build('div','feedback-mascot mascot-state-'+state),img=document.createElement('img');
 img.src=mascotFeedbackAsset(state);img.alt='';img.width=48;img.height=48;img.setAttribute('aria-hidden','true');wrap.setAttribute('aria-label',isCorrect?'小墨靈：開心':'小墨靈：難過');wrap.appendChild(img);return wrap
}
// Match the actual choice text. Option order changes from one attempt to the next.
// Each entry has a verbatim clue, a reusable reading strategy, and three contrasts.
const contrasts={
 p3q001:['之壟上','先看「之」後是不是目的地，再找句中表示移動的字。',{
  '代詞':'若代成「他」，「壟上」前仍欠一個交代去向的動詞。',
  '結構助詞':'「輟耕」是停止耕作，不能用「的」把這個動作接到田壟上。',
  '語氣詞':'「壟上」交代下一個動作的目的地，只把「之」讀成停頓便漏了前往的意思。'}],
 p3q009:['不以物喜','先問「為甚麼喜」，再看「物」是不是引起這種心情的原因。',{
  '用':'「用」要帶出工具。這裏的外物是引起喜悅的原因，並非用來做事的器具。',
  '把':'「把外物」後面應接處置外物的動作。「喜」說的是人的心情。',
  '按照':'「按照」引出做事的準則。外物會影響心情，卻不是規定人如何行事的準則。'}],
 p3q010:['以叢草為林','把「以甲為乙」試讀成「把甲當作乙」。',{
  '因為':'句中沒有說叢草造成了甚麼結果，說的是眼中把叢草看成甚麼。',
  '來':'表目的的「來」要引出下一個動作。這裏「以」後先接名詞「叢草」。',
  '憑藉':'若譯成「憑藉」，便像用草建造樹林，漏了想像中把草看成樹的意思。'}],
 p3q011:['作文以記之','把前後兩個動作連成「做甲，為了做乙」，試讀是否通順。',{
  '因為':'「記之」是寫文章想達到的目的，不是已發生的原因。',
  '把':'「把」後面應接要處理的對象，「記」卻是動作。',
  '按照':'「記之」說明要做的事，沒有提供寫作所依據的準則。'}],
 p3q021:['趙之良將也','試把前後兩部分用「是」連起來，看後半是否交代身分。',{
  '被動':'「良將」是一種身分，句中沒有廉頗承受的動作。',
  '省略':'文言可以直接用名詞判定身分。譯文加「是」，不代表原句有待補回的主語。',
  '疑問':'句子已明言廉頗的身分，沒有要求讀者回答他是誰。'}],
 p3q025:['見欺','看「見」後是哪個動作，再判斷主語做了這件事，還是承受了它。',{
  '看見':'譯成「看見」便把受騙者變成目擊者，改變了人物的角色。',
  '拜見':'「拜見」後通常接要見的人。「欺」是動作，不是人名。',
  '出現':'「欺」交代主語遭到甚麼對待，句中沒有甚麼事物現身。'}],
 p3q029:['吾誰與歸','先找主語「吾」，再把「誰」移回介詞「與」之後。',{
  '誰吾與歸':'「誰」是和我同行的對象，放在句首仍未回到「與」後。',
  '吾歸誰與':'「誰」應接在「與」後，兩字合起來才說明和誰一道。',
  '與歸吾誰':'「與」後要接同行的人。「歸」是動作，不能充當這個人。'}],
 p3q033:['以掌','把「以掌」看作一組，整組移到動作前。',{
  '覆以之掌':'「以」要接表示工具的「掌」，中間插入「之」便拆散了這一組。',
  '之以掌覆':'「之」指被蓋住的東西，還原語序時應留在「覆」後。',
  '掌覆之以':'把「掌」移到句首而把「以」留在句末，會拆散交代工具的詞組。'}],
 p3q037:['省略句','先問誰做了甚麼，再從相鄰句找出沒有重複寫明的人或事。',{
  '標點':'標點能幫助分句，數目卻不能告訴你省去了哪個人物。',
  '作者':'即使知道作者姓名，也要看當時是哪個人物在說話或行動。',
  '篇章':'長短只反映篇幅，不能交代上一句出現的是誰。'}],
 p3q041:['微斯人','先試譯後句的反問，再倒推前句要假設有這種人，還是沒有。',{
  '即使':'「即使有了」先假設人物存在，便難以解釋後面為何慨嘆找不到同道。',
  '幸而':'「幸而還有」是慶幸已有同道，跟「吾誰與歸」的反問不合。',
  '只要':'「只要有了」把有同道當成足夠條件，後句卻在問還能與誰一道。'}],
 p3q045:['成才事例','先看作者用的是人物經歷、他人言論，還是相似事物。',{
  '比喻':'舜、傅說的經歷直接支持論點，沒有借另一類事物作比喻。',
  '引用':'提到古人的名字不等於引述他的話。這裏用的是他們的經歷。',
  '反問':'題目說的是列出事例，沒有用問句來強調答案。'}],
 tr9q016:['渺滄海之一粟','分別問兩個比喻在比甚麼，再逐一核對譯文。',{
  '漂泊':'「漂泊」和「無所依靠」都在說處境，漏了蜉蝣的壽命和一粒米的大小。',
  '自在':'「渺小」譯得對。蜉蝣壽命極短，這裏借牠說人生短促，句中沒有寫自由自在。',
  '難得':'「短命」抓到了第一層。「渺」說一粒米跟大海相比有多小，並沒有說它罕有。'}],
 tr9q021:['奉之彌繁，侵之愈急','先用「愈……愈……」串起兩件事，再看「故」引出甚麼結論。',{
  '暫緩':'「愈急」表示進攻加緊，方向與「暫緩」相反。',
  '戰敗後':'「不戰」說明未交戰就已分出強弱，不能把戰敗當成割地的起點。',
  '先有':'「故」後才是結論。選項把強弱已定放在割地之前，倒轉了論證的因果。'}],
 tr9q022:['而卒莫消長也','把兩個「而」前後的意思分開，再比較兩句的共同點。',{
  '變化各異':'「未嘗往」否定了江水一去不返的說法。兩句都從變化說到不變。',
  '哀嘆':'句中談水與月，尚未推論人生只能消逝。這一步超出了引文。',
  '消減':'「莫」否定「消長」，把它讀成逐漸消減，意思便反過來了。'}],
 tr9q026:['火尚足以明也','先分清誰在說話，再比較人物的預測和事後所見。',{
  '回程':'「力尚足以入」說的是仍有力氣往洞內走，沒有說回程乏力。',
  '勉強深入':'「火且盡」是同伴的推測。作者說「遂與之俱出」，當時已跟着退出。',
  '勸同伴':'仍有餘力這點對了。但文中只說跟着出去，沒有提到曾勸同伴留下。'}],
 tr9q029:['位卑則足羞，官盛則近諛','把兩個看似相反的理由並排，看它們導向甚麼相同行為。',{
  '只憑年齡':'年齡只是一個藉口。「位卑」「官盛」還說明他們計較地位。',
  '攀附權貴':'「近諛」是怕被人看成奉承高官，並非真的去向高官求學。',
  '只肯':'「年相若」「道相似」也被用來拒絕從師，不能推斷他們肯向相近的人請教。'}],
 p2q016:['以塞忠諫之路也','先找出不當行為的後果，再把候選詞義代回去。',{
  '公正':'這裏批評的是言談失當，沒有提到偏袒誰或裁決不公。',
  '情誼':'前文談君主應如何聽取進言，沒有討論私人恩情。',
  '含義':'話即使有意思，也可能說得不合宜，令臣子不敢進諫。'}],
 p2q031:['舍生而取義','見到「是心」，往前找人在兩難中作了甚麼取捨。',{
  '貪生':'既肯「舍生」，就不能用貪生怕死來概括這份心。',
  '求名':'所取的是「義」。文中沒有以名聲或勝負作為選擇的標準。',
  '趨利':'連性命都可放下，可見避開自身的損害並非最高準則。'}],
 p2q060:['林盡水源','找動作之後出現的結果，反推人物本來想做甚麼。',{
  '來歷':'「復前行」寫漁人沿路探索，後文交代他走到哪裏，沒有追查桃林的起源。',
  '各處':'「盡」指出路線的終點。沿路走到林的盡頭，跟走遍林中每個地方不同。',
  '出路':'「甚異之」交代漁人好奇，當時沒有說他迷路或急於離開。'}],
 p2q085:['策之不以其道','同一個字出現兩次，先看它前後接的是動作還是對象。',{
  '拿起':'「拿起馬鞭」對應後面的「執策」。前面的「策」本身就是施加於馬的動作。',
  '指點':'「之」指馬。這裏談使馬發揮本領的方法，沒有指示方向的意思。',
  '馴服':'「執策」點出具體的馬鞭。「策」指用鞭趕馬，沒有把馬馴服這層意思。'}],
 p2q095:['不可久居','先看形容詞修飾甚麼，再用人物的反應核對感情色彩。',{
  '透明':'「其境」指四周環境，並非潭水。水是否透明也解釋不了為何不能久留。',
  '涼爽':'「淒神寒骨」連心神的感受也寫出來了，單說氣溫涼爽便漏了孤寂感。',
  '宜人':'「清靜」接近了，但「宜人」跟不願久留的反應相反。'}],
 lpq043:['具答之。便要還家','把問、答、邀請三個動作分別配回人物。',{
  '剛進':'漁人是回答的人，接着卻是受邀的客人。到了「要」字，主語已換了。',
  '雙方':'邀請和備飯都是主人招待客人的動作，並非雙方一起邀請。',
  '船家':'文中只交代漁人和村人相遇，沒有船家參與接待的線索。'}],
 tr5q020:['遂許先帝以驅馳','碰到古今同形詞，試用後一個動作檢查今天的常用義是否足夠。',{
  '感謝':'謝意只說出一部分。「遂許」還表示受感動後振作起來，決心效力。',
  '流淚':'文中寫答應為先帝奔走，沒有寫流淚。不要把可能的反應也譯進去。',
  '悲傷':'「遂許」把感受接到主動效力，句中找不到悲傷的原因。'}],
 tr7q029:['范增數目項王','先找誰對誰做事，再判斷兩者中間的字要充當甚麼成分。',{
  '眼睛':'若只解作器官，范增和項王之間便少了動作。「目」在這裏指使眼色。',
  '親眼':'「親眼」還要配合「看見」一類動詞，後面卻直接接人名。',
  '醒目':'「醒目」形容事物顯眼，無法交代范增多次對項王做了甚麼。'}],
 stl2q009:['遂許先帝以驅馳','找出承諾由誰作出、向誰作出，兩個角色分開看。',{
  '先帝':'先帝是接受承諾的人。「許」之前省去的是作出承諾的人。',
  '陛下':'陛下是讀這篇表的人。回憶受先帝拜訪的仍是自稱「臣」的人。',
  '郭攸之':'本段用「臣」自述受訪經過，沒有轉到郭攸之的經歷。'}],
 ad1q030:['省略了主語','先圈出每句的主語。主語可以做動作，也可以承受動作。',{
  '吾誰':'「吾」已是主語。「誰」提到「與」前面，變的是語序。',
  '公與':'「公」是主語。「於長勺」在動詞後面交代地點。',
  '臣誠':'「臣」是被欺騙的人，也是句子的主語。被動句仍可寫出主語。'}],
 ctxf006:['井雖淺，而水不竭','讀到「雖」，先想通常會有甚麼結果，再看下句是否打破預期。',{
  '於是':'「於是」會把水不竭說成井淺造成的結果，跟「雖」的讓步語氣不合。',
  '才':'「才」表示達到某個條件後才有結果。井淺並非水不竭的必要條件。',
  '從而':'「從而」引出結果，井淺卻不能解釋水為何不竭。'}],
 ctxf045:['持燈者前行','把整個詞組換成候選答案，試讀它能否做下一個動作。',{
  '原因':'原因不能走在前面，也不能讓其他人跟着走。',
  '地方':'地方可以是目的地，但不能自己「前行」。',
  '時候':'時間能交代何時出發，卻不能回答誰在前面帶路。'}],
 ctxi034:['悉還其所多取者','試看動詞後面能否接「多收的錢」作賓語。',{
  '環繞':'多收的二十錢是交還的東西，句中沒有圍着某物行走的動作。',
  '返回':'「返回」說人回到某地。這裏「所多取者」指錢，並非去處。',
  '再次':'若解作「再次」，後面還缺一個動詞。「所多取者」只交代多收的東西。'}],
 sxc041:['石之圓者','把「圓者」移到「石」之前，再看原句要求做哪個動作。',{
  '磨成':'「取」是挑選。石頭本來就是圓的，沒有加工打磨這一步。',
  '圍成':'「圓」形容石頭本身，並非多塊石頭排列出來的形狀。',
  '所有':'「圓者」限制可取的範圍，形狀不合的石頭不在其中。'}],
 rdset06q3:['皆如約所發','把寫信、寄信和收信分成三個時間點，查清日期能證明哪一步。',{
  '補寄':'兩封信各自的寄出日期都合約定，並非錯過日期後再補寄。',
  '決定寫信':'橋毀解釋送信受阻，沒有證據說父親因此才寫信。',
  '刻意':'同一使者送到兩封信是結果，不能推斷父親刻意安排同時送達。'}]
};
const subjectClues={
 sxc051:['搖尾迎之','主人','主人是被迎接的人，「之」正指主人。'],
 sxc052:['奔至母前','母','母親是孩子奔向的對象，不能同時奔到自己面前。'],
 sxc053:['解繩使牛耕','牛','牛負責耕田，發出指令讓牛耕田的另有其人。'],
 sxc054:['師復問','老師','老師再問一次，接着「始答」換成被問的人。'],
 sxc055:['主人乃返','主人','主人在送行，等對方登了車才回去。'],
 sxc056:['撫兒之首','孩子','「兒」是被撫摸的孩子。動作承接「母喜」，是母親對獻花的回應。'],
 sxc057:['吾履壞矣','哥哥','「吾履」指說話者自己的鞋，剛才指着破鞋的是弟弟。'],
 sxc058:['令留堂上','縣令','縣令發令後留在堂上，「奉命而往」的是接令的人。'],
 sxc059:['鄰謝其守信','鄰居','鄰居稱讚對方按時還驢，自己是收回驢的一方。'],
 sxc060:['援客登岸','旅客','「客」接在「援」後，是獲救的人。']
};
const methods={
 'fw.zhi':'看「之」前後接甚麼，試換成「的」、「他」或「往」，再讀整句。',
 'fw.yi':'試問「用甚麼」、「為甚麼」和「為了甚麼」，分清工具、原因和目的。',
 'fw.er':'分開讀前後兩部分，看後一句是順着說，還是打破預期。',
 'fw.yu':'把「於」和後面的詞一起讀，試看它引出地點、對象、比較還是被動。',
 'fw.qi':'若「其」後是名詞，先找所指。若後面已有完整動作，再試讀全句的語氣。',
 'fw.zhe':'把「者」連同前面的詞一起讀，看整組詞指人、事物還是原因。',
 'fw.suo':'先找「所」後的動詞，再看動作涉及誰或甚麼。',
 'fw.wei':'先分清誰做事、誰受影響，再試譯成「替」、「被」或「成為」。',
 'fw.yan':'先找上文有沒有可代入的地點，再看整句是否在發問或感嘆。',
 'fw.ze':'分開前後兩部分，看後半是在說結果，還是在判定前面的事物。',
 'fw.nai':'留意前文有沒有等待、條件或意外，再試譯「才」、「就」或「竟然」。',
 'syn.ellipsis-subject':'在每個動作前補上人物，檢查中途有沒有換人。',
 'syn.ellipsis-object':'問一句「對誰做」或「做了甚麼」，再從前文找回對象。',
 'syn.passive':'把原句改成「誰對誰做了甚麼」，核對兩者有沒有倒轉。',
 'syn.object-fronting':'找出動詞或介詞，把它的賓語移回後面，再讀一次。',
 'syn.attributive-postpose':'先找中心詞，再把說明它有甚麼特徵的部分移到前面。',
 'syn.adverbial-postpose':'把介詞和它後面的詞一同移到動詞前，試讀句意。',
 'syn.judgment':'分開主語和後面的說明，試用「是」或「不是」連起來。',
 'read.referent-tracking':'把代詞換成所選的人或事，再看前後兩句能否接得上。',
 'read.actor-tracking':'按次序列出每個動作，留意哪裏換了主語。',
 'read.argumentation':'先找作者要證明的觀點，再問這個例子或對比怎樣支持它。',
 'lex.polysemy':'把候選詞義代入原句，看看它和前後的字能否搭配。',
 'lex.ancient-modern':'把今天的常用義代入，看看能否解釋原文接着發生的事。',
 'lex.word-class-shift':'先找句中的動作和對象，再看這個字在句中擔當甚麼角色。',
 'lex.causative':'試譯成「使某人或某物……」，看誰引起改變、誰發生改變。',
 'lex.intentional':'試譯成「認為……」或「把……當作……」，看是誰在作判斷。',
 'lex.context-inference':'先找上下文的因果或相反線索，再把詞義代回原句試讀。',
 'trans.supplement':'逐個動作問「誰做、對誰做」，只補出上文有根據的成分。',
 'trans.fluency':'把譯文拆成分句，逐一對照原文，看有沒有多譯或漏譯。'
};
function nextMethod(q){
 const skill=q.skillIds?.[0]||window.ManjingoQuestionMetadataV1?.annotate?.(q)?.skillIds?.[0]||'';
 if(methods[skill])return methods[skill];
 if(skill.startsWith('fw.'))return '先看虛詞在句中還是句末，再從上下文試讀全句的語氣。';
 if(skill.startsWith('trans.'))return '逐詞對照譯文，特別留意人物、動作和否定詞。';
 if(q.kpId==='kp_read_references')return methods['read.referent-tracking'];
 if(/^rh/.test(q.id))return '試把原句改成平鋪直敘的說法，比較少了哪一層感受。';
 if(/詞義|意思|解作|翻成/.test(q.q))return methods['lex.polysemy'];
 return '把選項拆成幾個意思，逐一找出根據，特別留意多加的推論。';
}
function choiceCoach(q,selected){
 if(!q||q.type!=='choice'||!selected||!q.o?.includes(selected)||selected===q.a)return null;
 const entry=contrasts[q.id];
 if(entry&&q.q.includes(entry[0])){
  const matches=Object.keys(entry[2]).filter(key=>selected.includes(key));
  if(matches.length===1)return {clue:entry[0],reason:entry[2][matches[0]],method:entry[1]};
 }
 const subject=subjectClues[q.id];
 if(subject&&q.q.includes(subject[0])){
  const reason=subject[1]===selected?subject[2]:'上文沒有交代「'+selected+'」參與這件事。先從已出場的人物中找出能接續這個動作的人。';
  return {clue:subject[0],reason,method:methods['syn.ellipsis-subject']};
 }
 if(/^ctxp\d+$/.test(q.id)){
  const choice=selected.split(' ／ '),answer=q.a.split(' ／ '),lines=q.q.split('\n').slice(1,3);
  const evidence=q.explanation?.match(/^甲句中，(.+?)。乙句中，(.+?)。$/);
  if(choice.length===2&&answer.length===2&&evidence&&lines.length===2){
   const errors=[0,1].filter(i=>choice[i]!==answer[i]);
   if(errors.length===1){
    const i=errors[0],other=i?'甲':'乙',label=i?'乙':'甲';
    return {clue:lines[i].slice(1).trim(),reason:other+'句判斷正確。'+label+'句你選了「'+choice[i]+'」，但'+evidence[i+1]+'。',method:'先遮住已答對的一句，單看另句的動作和結果，再代入詞義。'};
   }
   if(errors.length===2)return {reason:'甲句的「'+choice[0]+'」和乙句的「'+choice[1]+'」都要再斟酌。',method:'先分別寫出兩句的意思，再按甲、乙的次序核對。'};
  }
 }
 return {method:nextMethod(q)};
}
function appendCoach(teaching,coach,selected,why){
 teaching.appendChild(build('strong','feedback-section-title',coach.clue?'看「'+coach.clue+'」':'你選了「'+selected+'」'));
 if(coach.reason)teaching.appendChild(build('p','feedback-explanation',coach.reason));
 if(why&&coach.clue){
  const more=build('details','feedback-more');
  more.appendChild(build('summary','','完整解說'));
  more.appendChild(build('p','feedback-explanation',why));
  teaching.appendChild(more);
 }else if(why)teaching.appendChild(build('p','feedback-explanation',why));
 const tip=build('p','feedback-method');
 tip.appendChild(build('strong','','下次試試'));
 tip.appendChild(build('span','',coach.method));
 teaching.appendChild(tip);
}
function enhance(feedback){
 if(!feedback||!feedback.classList||!feedback.classList.contains('feedback'))return false;
 const raw=clean(feedback.textContent);if(!raw)return false;
 if(feedback.dataset.feedbackUi==='1'&&feedback.dataset.feedbackRendered===raw)return false;
 const isCorrect=feedback.classList.contains('correct'),question=questionFor(feedback),translation=question?question.type==='reorder':raw.includes('參考譯文：'),answer=translation?clean(question?.modelAnswer||window.ManjingoReorderQuestionV1?.modelAnswer(question)||parseCorrectAnswer(raw)):question?clean(question.a):parseCorrectAnswer(raw),why=explanation(feedback,question,raw,isCorrect),notes=supportingLines(feedback,question,raw),metrics=metricLines(raw);
 feedback.dataset.feedbackUi='1';feedback.classList.add('feedback-ui');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');feedback.innerHTML='';
 installMascotStyle();
 const result=build('div','feedback-result'),icon=build('span','feedback-result-icon',isCorrect?'✓':'×'),copy=build('div','feedback-result-copy'),title=build('strong','feedback-result-title',isCorrect?'答對了':'這題答錯了');
 copy.appendChild(title);copy.appendChild(build('span','feedback-mascot-message',isCorrect?'抓到重點了！':'別灰心，一起看清這一步。'));const xp=metrics.find(line=>line.startsWith('本題 +'));if(xp)copy.appendChild(build('span','feedback-xp',xp.replace('本題 ','')));result.appendChild(mascotFeedback(isCorrect));result.appendChild(copy);result.appendChild(icon);feedback.appendChild(result);
 if(!isCorrect&&answer)feedback.appendChild(build('div','feedback-answer feedback-answer-row',(translation?'參考譯文：':'正確答案：')+answer));
 if(why||notes.length){const teaching=isCorrect?build('details','feedback-teaching feedback-teaching-collapsed'):build('div','feedback-teaching');if(isCorrect)teaching.appendChild(build('summary','', '查看解說'));
  const selected=isCorrect?'':selectedAnswer(feedback);
  const coach=choiceCoach(question,selected);
  if(coach)appendCoach(teaching,coach,selected,why);
  else if(why){teaching.appendChild(build('strong','feedback-section-title','為甚麼？'));teaching.appendChild(build('p','feedback-explanation',why))}notes.filter(line=>!coach?.reason||!line.startsWith("常見混淆")).forEach(line=>teaching.appendChild(build('p','feedback-note',line)));feedback.appendChild(teaching)}
 if(!isCorrect&&question&&window.ManyingoDrills)window.ManyingoDrills.mount(feedback,question);
 if(metrics.length){const details=build('details','feedback-progress'),summary=build('summary','', '查看學習進度');details.appendChild(summary);const rows=build('div','feedback-progress-rows');metrics.forEach(line=>rows.appendChild(build('span','',line)));details.appendChild(rows);feedback.appendChild(details)}
 const nextText=isCorrect?'下一步：繼續下一題':raw.includes('優先安排複習')?'下一步：這項技能會優先安排複習':'下一步：系統會提高這項技能的複習優先度';feedback.appendChild(build('div','feedback-next',nextText));
 if(isCorrect&&xp&&window.ManjingoXpGrowth)window.ManjingoXpGrowth.decorateAnswer(feedback,Number((xp.match(/\+(\d+)/)||[])[1])||0);
 feedback.dataset.feedbackRendered=clean(feedback.textContent);
 return true;
}
function unlockNextNow(scope){
 if(!scope||!scope.querySelector)return false;const next=scope.querySelector('#next');if(!next)return false;next.disabled=false;return true
}
function unlockNextSoon(scope){
 const run=()=>{if(!scope||!scope.dataset||!scope.dataset.answered)return;unlockNextNow(scope)};
 if(typeof queueMicrotask==='function')queueMicrotask(run);else Promise.resolve().then(run);
}
function instantAnswer(event){
 const target=event&&event.target&&event.target.closest?event.target.closest('.option,#check'):null;if(!target)return false;
 const scope=target.closest&&target.closest('#quiz');if(!scope||scope.dataset.answered)return false;
 const feedback=scope.querySelector('#feedback'),question=questionForScope(scope);if(!feedback||!question)return false;
 const input=scope.querySelector('.input'),value=target.classList&&target.classList.contains('option')?clean(target.textContent):clean(input&&input.value),correct=answerKey(value)===answerKey(question.a);
 if(target.classList&&target.classList.contains('option'))scope.querySelectorAll('.option').forEach(button=>{if(button===target)button.classList.add(correct?'correct':'wrong');if(!correct&&answerKey(button.textContent)===answerKey(question.a))button.classList.add('correct')});
 delete feedback.dataset.feedbackUi;delete feedback.dataset.feedbackRendered;feedback.className='feedback '+(correct?'correct':'wrong');feedback.textContent=correct?'答對了！':'正確答案：'+clean(question.a);
 unlockNextNow(scope);
 return true;
}
function scan(root){if(!root)return;if(root.matches&&root.matches('.feedback'))enhance(root);if(root.querySelectorAll)root.querySelectorAll('.feedback').forEach(enhance)}
function install(){
 installMascotStyle();installFastNextStyle();document.addEventListener('click',instantAnswer,true);
 scan(document);if(typeof MutationObserver!=='function'||!document.body)return;
 const observer=new MutationObserver(records=>records.forEach(record=>{if(record.target&&record.target.classList&&record.target.classList.contains('feedback'))enhance(record.target);record.addedNodes&&record.addedNodes.forEach(scan)}));observer.observe(document.body,{childList:true,subtree:true});window.ManjingoFeedbackUI.observer=observer
}
window.ManjingoFeedbackUI={choiceCoach,appendCoach,enhance,scan,install,instantAnswer,unlockNextNow,unlockNextSoon,questionFor,questionForScope,answerKey,explanationFromText,parseCorrectAnswer,metricLines,supportingLines,clean,installMascotStyle,installFastNextStyle,mascotFeedback,mascotFeedbackState,mascotFeedbackAsset,mascotRuntime,observer:null};
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install()}
})();
