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
};
// Each distractor is keyed by its full text. A changed option must be reviewed again.
const readingMethods={
 人:'把人名代回原句，分清誰做了這件事、誰受影響。',
 時:'找出表示先後的字，把事情依次排好，再看題目問哪一刻。',
 果:'把原因和結果分開，試用「因為……所以……」串起來。',
 據:'圈出選項多加的情節，找找原文哪一句能支持它。',
 證:'分開人物的說法和可以核實的事實，看看證據能證明到哪一步。',
 物:'把候選事物代回句中，試讀它能否跟前後的動詞搭配。',
 度:'留意「只」「都」「一定」等字，核對原文能支持多大的範圍。',
 動:'先譯出關鍵動詞，再核對選項寫的是不是同一個動作。',
 問:'看清題目問的是做法、用意還是結果，再找相應的句子。'
};
const readingContrasts={
 rdset01q1:['翁目不見，何用燈為',{
  '看見老翁迷路':['果','路窄不等於迷路，孩子疑惑的是看不見怎能用燈。'],
  '發現燈中沒有火':['據','孩子問燈有何用，沒有說燈熄了。'],
  '以為老翁害怕黑暗':['據','「目不見」說的是視力，沒有寫老翁害怕。']}],
 rdset01q2:['行者見吾燈，則避我',{
  '使他看清路面':['人','看見光亮的是行人，老翁仍然看不見。'],
  '吸引人來帶路':['果','行人見燈後避開，並沒有上前領路。'],
  '提醒孩子早些回家':['人','老翁說的是路人如何避讓，沒有催孩子回家。']}],
 rdset01q3:['自是遇翁必讓道',{
  '他每夜為老翁點燈':['人','每夜攜燈的是老翁，孩子做的是讓路。'],
  '他向老翁請教原因':['時','孩子發問時尚未明白，題目問的是聽完解釋後的表現。'],
  '他替老翁拓寬小路':['據','「讓道」是讓人先過，沒有改動道路的寬度。']}],
 rdset01q4:['盲翁，每夜行，必攜燈',{
  '迎面的行人':['時','行人到老翁回答時才被提及。「童見之」之後，孩子直接向老翁發問。'],
  '讓路的小孩':['人','孩子是「見」的主語，接着向他所見的人發問。'],
  '村裏的道路':['時','路狹是老翁後來說明的情況，孩子眼前看見的是能回答他的人。']}],
 rdset01q5:['何用燈為',{
  '孩子嘲笑老翁':['問','孩子原先不懂的是老翁為何攜燈，發笑只是表現。'],
  '路上行人稀少':['據','「路狹」只說路窄，沒有說行人少。'],
  '老翁雙目失明':['時','孩子發問時已知道老翁失明，聽完才明白的是攜燈的用意。']}],
 rdset02q1:['去其蠹處，所餘無幾',{
  '弟弟先吃了一半':['據','弟弟分的是大梨，沒有先吃哥哥的小梨。'],
  '母親只分了一小塊':['時','母親分的是梨，切去一部分是哥哥後來的動作。'],
  '哥哥削掉全部果肉':['度','「無幾」仍剩少許，並非一點不留。']}],
 rdset02q2:['先見小梨有蠹',{
  '弟弟拿不動大梨':['據','「先見」後面寫的是哥哥看見梨上有蟲蛀處，沒有描寫弟弟拿梨吃力。'],
  '母親已把梨分好':['果','母親分梨只交代事情的開端，未能解釋哥哥為何特選小梨。'],
  '大梨還未成熟':['物','原文點明小梨有蟲，沒說大梨未熟。']}],
 rdset02q3:['弟乃悟兄先見小梨有蠹',{
  '怕母親責怪自己多吃':['據','弟弟明白哥哥的用意後才分梨，母親沒有責備他。'],
  '想把蟲蛀的梨換回來':['動','「分大梨與兄」是分給哥哥吃，沒有要求交換。'],
  '不相信兄長能把梨削好':['時','哥哥已切去蟲蛀處，弟弟這時才明白他為何選小梨。']}],
 rdset02q4:['兄取小者，弟怪之',{
  '母親分梨不均一事':['人','緊接「怪」之前作出選擇的是哥哥，母親只負責分梨。'],
  '哥哥切掉蟲蛀處一事':['時','弟弟先覺得奇怪，到「及食」才看見哥哥切梨。'],
  '弟弟分出大梨一事':['時','分大梨是弟弟明白原因以後才做的。']}],
 rdset02q5:['兄以刀剖梨，去其蠹處',{
  '弟弟分的大梨':['物','哥哥剖開自己選的小梨，大梨還在弟弟手上。'],
  '母親用的刀':['物','刀是哥哥用來切梨的工具，有蟲蛀處的是被切的梨。'],
  '兩兄弟的家':['據','前後都是切梨的動作，沒有轉到修葺房屋。']}],
 rdset03q1:['及暮，水落，二人相扶而渡',{
  '山雨剛停之時':['時','雨剛停時水仍急，「欲涉」只表示打算過溪。'],
  '枯枝剛投入時':['時','見枯枝被沖走後，客人反而退了回來。'],
  '樵夫出言阻止前':['時','樵夫阻止時客人尚未下水，後來二人才相扶過溪。']}],
 rdset03q2:['頃刻已失所在',{
  '試探溪底有多深':['據','枝條很快消失能顯出水急，量不出溪底的深度。'],
  '替旅客搭一座橋':['物','一枝枯枝隨即被沖走，沒有留下來承托行人。'],
  '標出對岸的方向':['果','枯枝去向不明，不能用來標示對岸的位置。']}],
 rdset03q3:['客乃退，與樵者坐石上',{
  '由害怕水急到獨自冒險':['時','起初客人急於渡溪，最後與樵夫同行，兩端都不合。'],
  '由等待天晴到改走山路':['動','雨早已停了，後來兩人仍是渡溪，沒有改走山路。'],
  '由拒絕幫忙到獨自過河':['人','「二人相扶」表明過溪時有人相助。']}],
 rdset03q4:['溪水尚急。客欲涉之',{
  '雨後的山路':['動','「涉」在這裏指蹚水而過，要找的是水域。'],
  '水中的枯枝':['時','樵夫在客人想過溪之後才投入枯枝。'],
  '岸邊的岩石':['時','客人退回來等候時才坐上石頭。「涉」說的是他原想蹚過的溪水。']}],
 rdset03q5:['二人相扶而渡，客謝其助',{
  '急於渡溪的旅客':['人','旅客是致謝的人，「其」指向另一位幫助他的人。'],
  '駕船過溪的船夫':['據','文中寫二人相扶過溪，沒有乘船。'],
  '岸上等候的村民':['人','岸上和旅客一起等水退的是樵夫，沒有村民出場。']}],
 rdset04q1:['童方欲辯，牧者牽牛至',{
  '鄰家的孩子':['人','鄰童正準備辯解，牽牛的動作另有主語。'],
  '農夫本人':['人','農夫正到鄰家追問，帶牛來的是另一人。'],
  '孩子的父親':['據','原文只交代來者是牧人，沒有說他是孩子的父親。']}],
 rdset04q2:['農夫視籬，果有缺',{
  '孩子急着辯解':['據','想辯解只表明孩子不認同指控，未能證明牛怎樣走失。'],
  '牛在溪西出現':['證','在溪西找到牛是牧人自己的說法，題目要找農夫另行查到的證據。'],
  '農夫親自去鄰家':['時','農夫去鄰家在先，當時還未聽到牧人的解釋。']}],
 rdset04q3:['乃向童謝，歸而補籬',{
  '向牧人道謝並賠償鄰家':['人','「向童」點明道歉對象，文中也沒有賠償。'],
  '請孩子看牛並責罰牧人':['據','農夫自己回去補籬，沒有另派工作或處罰誰。'],
  '另築牛舍卻沒有認錯':['動','「謝」交代已道歉，「補」是修補原來的籬笆。']}],
 rdset04q4:['農夫失牛，疑鄰童竊之',{
  '鄰童的財物':['人','鄰童是被懷疑偷東西的人，失去東西的是農夫。'],
  '牧人的繩子':['據','牧人後來才出現，文中也沒說他失了繩子。'],
  '破損的籬笆':['物','籬笆只是破損，農夫懷疑被偷的是失蹤的牛。']}],
 rdset04q5:['疑鄰童竊之，怒詣其家',{
  '農夫':['人','農夫是登門追問的人，後文「歸」才是他回家。'],
  '牧人':['時','牧人是農夫到了鄰家後才牽牛來的。'],
  '牛主的親友':['據','上句只點出農夫懷疑鄰童，沒有牽涉親友。']}],
 rdset05q1:['蔽其管',{
  '筆尖':['物','「管」是手握的筆桿，筆尖還得用來寫字。'],
  '紙上的字':['時','遮蓋在「各書十字」之前，紙上還沒有試寫的字。'],
  '桌上的金子':['物','金飾附在筆上，並非另有金子放在桌上。']}],
 rdset05q2:['生喜一筆之運轉自如',{
  '使他無法分辨字的美醜':['物','布蓋的是筆桿，紙上的字仍然看得見。'],
  '讓他猜兩枝筆的售價':['據','書生比較的是用筆是否順手，沒有猜價的環節。'],
  '防止他看見店翁換筆':['據','兩枝筆都交給書生試寫，沒有暗中掉換的情節。']}],
 rdset05q3:['飾以金，欲取之',{
  '由追求流暢轉為追求名貴':['時','起初想買飾金的筆，試寫後才看重流暢，次序相反。'],
  '由注重價格轉為注重大小':['據','原文比較金飾和運筆手感，未交代售價或大小。'],
  '由聽從店主轉為相信傳聞':['動','書生親自試寫後決定，沒有聽信傳聞。']}],
 rdset05q4:['見一筆飾以金，欲取之',{
  '竹管的筆':['時','竹管筆是揭布後才選定的，「欲」說的是最初的意向。'],
  '遮筆的布':['時','店翁在書生動了購買念頭以後才遮筆。'],
  '試筆的紙':['物','書生上店是為買筆，眼前吸引他的是筆上的金飾。']}],
 rdset05q5:['店翁取二筆，蔽其管',{
  '書生帶來的一枝筆':['人','「店翁取二筆」既交代取筆的人，也說明有兩枝筆，並非書生自帶一枝。'],
  '店內所有的竹管筆':['度','「二筆」限定了數量，且其中一枝有金飾。'],
  '只指飾有金子的筆':['度','「各書十字」要試兩枝，單遮一枝仍可憑外觀分辨。']}],
 rdset06q1:['約月一書',{
  '一個月後便回家':['動','「書」是書信，約定的是寄信，沒有訂下歸期。'],
  '每月派兒子送信':['人','兒子留在家中等信，不是替父親送信的人。'],
  '每三天請人報平安':['時','「越三日」是後來等橋修好的日數，約定的周期看「月」。']}],
 rdset06q2:['橋圮已月餘',{
  '父親搬往更遠的郡縣':['據','「遠郡」是父親原來的住處，沒有再次遷居。'],
  '使者忘了出發的日期':['果','母親問使者從哪條路來，問題在路斷而非忘記日期。'],
  '雨水浸壞了父親的信':['物','積水呼應橋毀的解釋，沒有說信件受損。']}],
 rdset06q3:['皆如約所發',{
  '最初失約，後來補寄兩封':['時','兩封信各自的寄出日期都合約定，並非錯過日期後再補寄。'],
  '得知橋毀才決定寫信':['據','橋毀解釋送信受阻，沒有證據說父親因此才寫信。'],
  '刻意把兩封信交同一使者':['果','同一使者送到兩封信是結果，不能推斷父親刻意安排同時送達。']}],
 rdset06q4:['逾月書不至，兒憂之',{
  '使者一口氣交出兩封信':['時','兩封信在橋修好後才送到，當時的憂慮已可解除。'],
  '母親指出庭前積水':['時','母親見兒子擔憂才指着積水解釋。'],
  '父親即將離開家鄉':['時','父親已客居遠郡，並非即將動身。']}],
 rdset06q5:['出二書，視其日',{
  '倒塌的橋':['物','橋的修復日期不能判斷父親有沒有按時寄信。'],
  '庭院的積水':['物','積水顯示近日雨多，無法提供寄信日期。'],
  '送信的使者':['人','使者送來信件，父親守約與否要看信上所記的日子。']}],
 rdset07q1:['推大者與鄰',{
  '自己駕的小船':['人','「自駕」說明小舟由漁人自己使用。'],
  '妻子借來的船':['據','開頭已說兩舟屬漁人，妻子後來才幫忙解纜。'],
  '兩船中較舊的一艘':['據','「大者」比較的是大小，沒有交代新舊。']}],
 rdset07q2:['吾習水，彼母老',{
  '自己想捕魚，鄰人熟悉大船':['人','熟悉水性的是說話的漁人，並未說鄰人善駕大舟。'],
  '自己怕風浪，老人只會駕大船':['人','「吾習水」說自己熟習水性，老母是乘客，沒說她駕船。'],
  '自己要省力，鄰人要運送財物':['動','「迎母」是接人，文中沒有運貨或節省力氣的打算。']}],
 rdset07q3:['妻乃助解纜',{
  '擔心丈夫而阻止他出發':['動','解開纜繩是協助開船，跟阻止出發的動作相反。'],
  '仍然堅持留下較大的船':['時','妻子先感到奇怪，聽完解釋後已出手幫忙。'],
  '打算親自駕船去接母親':['度','幫忙鬆繩只能顯示支持，不能證明她要親自駕船。']}],
 rdset07q4:['鄰人乞借其一以迎母。漁人許之',{
  '妻子幫忙解纜的請求':['時','妻子後來主動幫忙，未曾提出請求。'],
  '母親乘小船的要求':['人','開口借船的是鄰人，母親沒有指定船隻。'],
  '漁人外出捕魚的打算':['動','「許」是答允別人的請求，前文沒有捕魚的計劃。']}],
 rdset07q5:['鄰人乞借其一以迎母',{
  '漁人':['人','漁人先以「吾」自稱，換成「彼」便轉說另一人。'],
  '漁人的妻子':['人','妻子是聽話的人，借船迎母的才是話中所指。'],
  '另一名船夫':['據','文中借船的人已有身分，沒有另一名船夫。']}],
 rdset08q1:['以驗根生否',{
  '想把幼苗拔高':['問','「驗」是查驗，孩子要看根有沒有長出，並非催長。'],
  '準備另選地方移植':['時','另植一株是苗萎後父親才提出的做法。'],
  '想清除旁邊雜草':['物','「其苗」是剛種的幼苗，並非雜草。']}],
 rdset08q2:['子以為水少，益灌之。父察其根，見細根皆斷',{
  '子疑斷根，父發現水量不足':['人','這項把父子的看法對調了，加水的是孩子，查看根的是父親。'],
  '子嫌日照少，父認為水太多':['據','孩子沒有提日照，父親看到的是斷根。'],
  '子嫌土太硬，父認為種得淺':['據','孩子看水量，父親查樹根。兩人都沒提泥土軟硬或種植深淺。']}],
 rdset08q3:['惟灌而勿動，旬日而新葉生',{
  '說明只有換土才能種活樹苗':['證','父親改變的是不再拔苗，文中沒有比較兩種泥土。'],
  '證明樹苗完全不需要澆水':['動','「惟灌」仍要澆水，只是不要拔動幼苗。'],
  '指出十天後便應拔苗驗根':['時','十天後長出了新葉，這是觀察所得，並非拔苗的指令。']}],
 rdset08q4:['數日苗萎，子以為水少，益灌之',{
  '後來另種的一株':['時','加水時父親尚未叫孩子另種一株。'],
  '新長出的葉子':['時','新葉到結尾才長出，當時眼前的是萎苗。'],
  '園丁採來的種子':['物','已長成幼苗才會枯萎，未提採集種子。']}],
 rdset08q5:['父察其根，見細根皆斷',{
  '父親另種的新株':['時','「乃教子別植」緊接在發現斷根之後，查根時還未另種新株。'],
  '園中所有的老樹':['度','父親針對眼前的萎苗查驗，沒有逐棵檢查老樹。'],
  '剛移來的花草':['據','前文種的是樹苗，沒有提到移來花草。']}],
 rdset09q1:['舊道紆而平，新道直而峻',{
  '舊路狹窄，新路平坦':['物','「紆」指迂迴，沒有說狹窄。「平」說的是舊道。'],
  '舊路陡峭，新路迂迴':['物','「峻」屬新道，「紆」屬舊道，兩條路的特點配反了。'],
  '舊路筆直，新路崎嶇':['物','「直」形容新道，舊道雖平坦卻彎曲。']}],
 rdset09q2:['及歸，筐滿，少者屢休',{
  '老者改用別人代負行李':['據','文中只說老者循舊道，沒有其他人代勞。'],
  '少者誤把舊路當作新路':['果','「筐滿」後才屢休，沒有認錯道路的情節。'],
  '市集提早收攤令老者先行':['據','「先至家」說到家較早，不能推出收攤或出發較早。']}],
 rdset09q3:['少者明日負重，亦從之',{
  '認為近路一概不可走':['度','「負重」限定了情況，空筐時少者確曾走新道先到。'],
  '決定不再挑貨上市':['動','次日仍「負重」，改變的是路線。'],
  '認為走得慢必定先到':['度','一次先到不等於每次必然先到，還要考慮負重和坡度。']}],
 rdset09q4:['笑老者，謂其迂',{
  '走新路的少者':['人','少者是發笑和評論的人，評論的是被他笑的人。'],
  '同行的挑夫':['據','前句已點出「老者」，沒有另寫一個挑夫。'],
  '市上的商人':['據','「笑老者」和「謂其迂」接連寫少者對老者的態度，沒有轉到商人身上。']}],
 rdset09q5:['老者循舊道，反先至家',{
  '少者屢次休息的做法':['人','屢休本是少者自己的遭遇，「從」要找他後來效法的對象。'],
  '村人結伴上市的習慣':['據','篇中比較兩條路，沒有說少者決定結伴。'],
  '空筐出門的安排':['時','次日寫明「負重」，不能套用前一天的空筐情況。']}],
 rdset10q1:['東鐘大而聲微，西鐘小而聲遠',{
  '兩鐘大小完全相同':['物','一大一小寫得很清楚，奇怪的是大小跟聲音遠近的關係。'],
  '寺鐘無人敲也自鳴':['據','文中只比較鐘聲，沒有說無人敲鐘。'],
  '鐘聲竟能傳到江邊':['時','隔江可聞是僧人後來補述的往事，當時客人還不知道。']}],
 rdset10q2:['昔此鐘鳴，隔江可聞',{
  '證明西鐘一直比東鐘響':['物','僧人帶客人看的是東鐘，「此鐘」仍指東鐘。'],
  '解釋寺院為何建在江邊':['問','「隔江」用來說明聲音傳得遠，沒有解釋寺院選址。'],
  '說明東鐘鑄造時已有裂縫':['時','現在有裂縫，並不表示鑄造時已有，往日聲音還傳得很遠。']}],
 rdset10q3:['不可徒以大小論聲也',{
  '只要鐘身沒有裂縫便必定響亮':['度','不能只看大小，也不能反過來只憑沒有裂縫就保證響亮。'],
  '小鐘的聲音一定比大鐘傳得遠':['度','兩口鐘的現況不足以推出所有小鐘都比大鐘傳得遠。'],
  '大鐘一旦移到江邊就會出現裂縫':['果','「隔江」交代聽見鐘聲的距離，沒有搬鐘致裂的經過。']}],
 rdset10q4:['西鐘小而聲遠。客異之',{
  '東鐘腹部有一道裂縫':['時','客人先覺得奇怪，僧人才帶他去看裂縫。'],
  '僧人親自領客人看鐘':['時','僧人引路是回應疑惑的行動，發生在「異」之後。'],
  '昔日鐘聲可以傳過江':['時','昔日情況要到僧人開口後客人才知道。']}],
 rdset10q5:['僧引客視東鐘，見其腹有隙',{
  '西鐘':['物','上句已轉到觀察東鐘，西鐘只在開頭作比較。'],
  '寺僧':['人','僧人負責引路，受檢視的是鐘身。'],
  '過客':['人','客人是看見裂縫的人，並非被看的物件。']}],
 rdset11q1:['米賤矣，可盡糴之',{
  '趁價格上升時賣掉存米':['動','「賤」指價低，「糴」指買入，賣出和他的打算相反。'],
  '把過去的米價從牆上抹去':['據','取出舊記錄是父親的提議，沒有人要抹去價錢。'],
  '把今日價格改成昨日價格':['時','後來兒子把兩天的價格並排寫，並沒有改掉今天的數字。']}],
 rdset11q2:['十日之中，賤於今日者九',{
  '商人每天傍晚才記價':['證','每天記價的時間固定，仍不足以說明今天比往日便宜或昂貴。'],
  '孩子在牆上另加一欄':['時','並列兩日價格是兒子改變看法後的做法，促成改變的證據在前面。'],
  '父親已連續十日買米':['動','「所記」指記下的價錢，記價不等於已經買米。']}],
 rdset11q3:['子獨視今日之價',{
  '米商無法記住每日進貨數量':['物','牆上記的是市價，不是進貨的數量。'],
  '昨天的價錢一定比今天準確':['度','兩個價錢各自反映當日市況，沒有說昨天的較準確。'],
  '把幾天價格寫下便可預知明天':['度','並列可比較已知的價格，不能保證明日怎樣變動。']}],
 rdset11q4:['米賤矣，可盡糴之',{
  '牆上記的價格':['物','價錢是買入的依據，並非買入的貨物。'],
  '父親所持的錢':['物','錢用來支付，題目要找用錢買到的東西。'],
  '昨日的記錄':['時','提議買米後，父親才要求取出過去的記錄。']}],
 rdset11q5:['取前十日所記，並觀其價',{
  '兒子另買的米':['據','兒子只提議買米，未寫他已買了另一批。'],
  '明日要售出的米':['時','「前十日」限定了過去的紀錄，沒有明日的售價。'],
  '父親家中的存米':['物','開首說每天記的是「市價」，沒有為家中存米估價。']}],
 rdset12q1:['吏將循圖運穀',{
  '村民留下的足印':['物','「循圖」交代官吏依照的資料，鞋上有泥是後來的線索。'],
  '探路者送來的報告':['時','派人查橋是在聽了村老的話之後，原來尚未查探。'],
  '老人的渡河經驗':['時','村老阻止時官吏已有計劃，涉水的經歷是後來才說的。']}],
 rdset12q2:['吾今晨涉水而來',{
  '官吏不宜穿鞋過橋':['問','老人說自己今晨如何過河，沒有勸官吏脫鞋。'],
  '運糧的人已抵達東村':['人','「吾」指展示鞋子的老人，鞋泥不能證明運糧人的行程。'],
  '自己曾參與修築橋樑':['據','鞋泥可印證近日涉水，無法證明曾動手造橋。']}],
 rdset12q3:['吏遣人往視，果然',{
  '詢問老人知情的原因':['證','詢問只得知老人憑甚麼判斷，尚未到現場查看。'],
  '在舊圖上更改標記':['時','「遂」表明改圖在確認橋塌之後。'],
  '察看鞋上未乾的泥':['證','鞋泥能支持老人涉水的說法，仍要到橋址查看橋是否真的倒塌。']}],
 rdset12q4:['吏將循圖運穀，村老止之',{
  '探查橋樑的人':['時','探查者到後文才受命出發，當時還未登場。'],
  '趕往縣城的村民':['據','前文只提官吏計劃運糧，沒有村民趕路。'],
  '畫舊圖的工匠':['據','「循圖」是拿着圖安排運糧，村老要攔的是用圖的人，畫圖的人並未出場。']}],
 rdset12q5:['老者出示其履',{
  '官吏':['人','官吏是提出疑問的人，答話者才有涉水的經歷。'],
  '運糧人':['人','「吾今晨」接着解釋鞋上的泥，說話者是老人。'],
  '探路者':['時','老人展示鞋子後，官吏才派人探查。']}],
 rdset13q1:['鄰嫗至，見簿而返',{
  '僕人送粥上門時':['時','送粥到家是傍晚的安排，老婦人早已離開。'],
  '孫兒同學向她問好時':['據','同學在場是老婦人後來提到的，沒有寫他們打招呼。'],
  '主人撤去簿冊時':['時','主人得知原因才撤簿，老婦人離開時簿冊還在。']}],
 rdset13q2:['吾孫同窗多在此',{
  '孫兒放學後找不到回家的路':['據','老婦人說的是同學就在施粥處，沒有提孫兒放學迷路。'],
  '同學先領走了所有的粥':['據','同學在場不能推出粥已派完，老婦人是見到簿冊就走。'],
  '登記時須寫下同學姓名':['人','「錄受者姓名」只記領粥的人，沒有要求代寫同學姓名。']}],
 rdset13q3:['主撤簿，復使人暮送粥至其家',{
  '讓主人更易計算派粥數量':['果','撤去記錄反而少了點算的依據，傍晚送粥也無助統計。'],
  '讓僕人縮短派粥所需時間':['據','另派人上門多了一道工序，沒有說派粥會更快。'],
  '讓學生代為登記受助者資料':['動','「撤簿」是取消登記，沒有換人繼續記名。']}],
 rdset13q4:['見簿而返。僕追問之，嫗曰',{
  '施粥的富戶':['人','主人到僕人報告時才知道這件事，當場回話的是老婦人。'],
  '鄰嫗的孫兒':['人','孫兒只在老婦人的回答中被提及，沒有親自回話。'],
  '孫兒的同學':['時','同窗在追問後才被提到，先轉身離開的是老婦人。']}],
 rdset13q5:['暮送粥至其家',{
  '富戶':['人','富戶原是派粥的人，安排上門是為了幫助未領粥便離去的人。'],
  '僕人':['人','僕人負責追問和報告，沒有向主人求粥。'],
  '同窗之一':['據','同窗在場能解釋老婦人的顧慮，沒有哪位同窗被點名受助。']}],
 rdset14q1:['兄冒雨登峰，稱石滑路險。弟雨霽始行',{
  '兄沿溪賞花，弟冒雨登峰':['人','「兄」接「登峰」，「弟」接「沿溪」，兩人的行程配反了。'],
  '兩人同時同行卻看法相反':['時','「霽」指雨停，弟弟在雨停後才出發，並非同時同行。'],
  '弟先登山，兄隨後沿溪而行':['時','哥哥冒雨登峰在先，沿溪而行的是後出發的弟弟。']}],
 rdset14q2:['兄冒雨登峰，稱石滑路險。弟雨霽始行，沿溪尋花，言其清幽',{
  '兩篇都把山寫成非常險峻':['人','「路險」是哥哥所見，弟弟寫的是溪邊清幽。'],
  '兩兄弟事前已商議好寫法':['據','二人各自記述經歷，沒有事先商議的線索。'],
  '父親曾在同一天走遍全山':['據','父親是讀了兩篇記述才評論，沒有提到親自遊遍全山。']}],
 rdset14q3:['二說皆實，合而觀之，猶未盡此山也',{
  '兩篇文章至少有一篇是虛構的':['度','「皆實」已肯定兩篇真實，真實仍可以不全面。'],
  '兩人應重新抄寫才算完成文章':['物','「未盡」說山的面貌沒有寫全，並非文章尚未抄完。'],
  '只有父親對山的看法值得相信':['度','父親肯定兩人的觀察，沒有宣稱只有自己的見解可信。']}],
 rdset14q4:['兄弟同遊一山，歸各記之',{
  '父親的評語':['時','父親要讀過文章才發表評語，兩人寫作時尚無這段評語。'],
  '兄長的文章':['人','「各」表示兩人分別記下所見，弟弟並非抄錄兄長文章。'],
  '弟弟採的花':['據','「尋花」未必採花，哥哥寫的也是登峰經歷。']}],
 rdset14q5:['父讀兩牘',{
  '山中的兩條溪流':['物','「兩牘」指兩篇文字，文中只提弟弟沿溪，沒說有兩條溪流。'],
  '父親的兩次旅程':['人','遊山的是兄弟，父親做的是閱讀和評論。'],
  '兄長看見的石頭':['度','石頭只是哥哥一篇中的細節，「合」要兼顧兄弟兩篇。']}],
 rdset15q1:['一夕鼓急，眾奔而不見火',{
  '守者見火一直沒有敲鼓':['動','「鼓急」已寫鼓聲急促，眾人正因聽見鼓才趕來。'],
  '守者不讓眾人接近水井':['據','文中寫眾人趕到卻不見火，沒有守者攔住水井的情節。'],
  '木工把柱子搬離現場':['時','木工到翌日才出面解釋，柱子仍在樓下。']}],
 rdset15q2:['木工指樓下焦柱',{
  '已經散去的煙':['證','煙到眾人抵達時已散，第二天無法指給人看。'],
  '盛着清水的木桶':['證','有人汲水滅火，但木工沒有展示盛水的器具。'],
  '守者敲破的鼓':['物','鼓聲用來報火，留下焦痕的是柱子，沒有寫鼓破了。']}],
 rdset15q3:['近者聞之，已汲水滅火',{
  '木工事先要求守者試鼓':['據','木工交代昨晚確有火起，沒有安排試鼓。'],
  '守者不熟悉報火的規矩':['動','守者在起火時鳴鼓，正合開頭交代的報火規矩。'],
  '鼓聲來自別的城鎮':['據','樓下焦柱和附近居民滅火都指向本地，沒有別城傳聲的線索。']}],
 rdset15q4:['守者鳴鼓，近者聞之',{
  '木工翌日的解說':['時','木工翌日才開口，近處的人昨夜就已聞聲滅火。'],
  '眾人埋怨的話':['時','眾人趕到後才埋怨，此前附近的人已經行動。'],
  '柱子倒下的聲音':['據','「焦柱」表明柱子曾被燒，沒有說柱子倒下。前面寫得清楚的聲音是鼓聲。']}],
 rdset15q5:['咸怨守者',{
  '鳴鼓的守者':['人','守者及時報火，是受誤會的一方。'],
  '出言解釋的木工':['人','木工提供證據釐清事情，先前埋怨守者的是眾人。'],
  '先行滅火的人':['人','附近的人已把火滅掉，誤會由後到而不見火的人產生。']}],
 rdset16q1:['意其為「清」，遂書之',{
  '在缺字旁列出各種可能':['時','旁記疑問是後來養成的習慣，起初只寫下一個猜想。'],
  '保留空白等候別本':['人','留空是老師後來的主張，學生起初已動筆寫字。'],
  '把缺字前後整句略去':['度','缺的只是一字，學生還嘗試把它補上。']}],
 rdset16q2:['字亦漫漶',{
  '舊拓清楚印着另一個字':['物','「漫漶」指模糊難辨，若已能看清便不用暫時留空。'],
  '學生已經看過所有版本':['時','後來還找到別本，當時並未看完所有版本。'],
  '碑上原本便有意留下空位':['據','字跡難辨只能說明缺少證據，無法推斷刻碑者有意留白。']}],
 rdset16q3:['凡所疑，必別記於旁',{
  '令自己的字比碑文更易辨認':['問','「所疑」指未能確定的內容，另記在旁不是為了改善字體。'],
  '省去尋找其他版本的工夫':['果','旁注保留待查的疑問，仍需別本才能核實。'],
  '讓後人只看旁注便可還原原碑':['度','旁注標明尚有疑問，不能單憑猜測復原缺字。']}],
 rdset16q4:['意其為「清」，遂書之',{
  '別本所見的「靖」字':['時','「靖」字是在後來找到的別本中看到的。'],
  '老師提出的留空建議':['時','學生已經寫下猜想，老師才建議暫時留空。'],
  '整份舊拓的文字':['時','舊拓要到老師拿出來才出現，學生當時只在猜一個字。']}],
 rdset16q5:['缺一字',{
  '學生用來記錄的紙張全頁':['度','只有一個字未能確定，留空的範圍不及整頁。'],
  '舊拓旁邊的空地':['物','「空」在此指暫不填字，上文談的是抄碑，並無空地。'],
  '老師藏書的地方':['據','師生一直討論缺字，沒有提及放書的地方。']}],
 rdset17q1:['子閉四窗。父苦室暗，欲讀書，子將盡啟之',{
  '先開北窗，再想關上南窗':['動','「閉四窗」包含北窗，兒子最初沒有開北窗。'],
  '先開南窗，再想糊好北窗':['人','糊北窗、開南窗都是妹妹的做法，題目問兒子。'],
  '先全部打開，再想全部關上':['時','先因畏風關窗，後因室暗想開窗，次序恰好相反。']}],
 rdset17q2:['日光入而風不至',{
  '想讓父親吹風卻不想太亮':['果','陽光進來而風吹不到，剛好跟選項所說的兩個效果相反。'],
  '父親已明言只准開一扇窗':['據','父親提到怕風和想讀書，沒有指定開幾扇窗。'],
  '北窗已經損壞而不能打開':['度','有窗縫只表示可能透風，不能斷定整扇窗無法打開。']}],
 rdset17q3:['日光入而風不至',{
  '她比哥哥更快把書拿到面前':['人','拿書的是兒子，父親在書放到面前以前已稱讚妹妹。'],
  '她照着父親的指示修好窗隙':['據','父親說她明白自己的心意，未曾指示她怎樣補窗。'],
  '她說服哥哥不再讓父親讀書':['動','兒子最後仍把書放在父親面前，可見讀書的打算沒有取消。']}],
 rdset17q4:['子閉四窗',{
  '北窗的一道縫':['時','北窗的縫在妹妹出手時才提到，「盡」承接上文的多扇窗。'],
  '父親所讀的書':['物','書是父親要讀的東西，要讓房間明亮才須打開窗戶。'],
  '糊窗的紙':['時','兒子想開窗在先，糊窗的紙要到妹妹動手時才出現。']}],
 rdset17q5:['父苦室暗，欲讀書',{
  '開窗的妹妹':['人','妹妹負責改善光線，提出想讀書的是父親。'],
  '拿書的兒子':['人','「子」是放書的人，「其前」指出把書放到誰面前。'],
  '來訪的讀書人':['據','想讀書的是家中原有的人物，文中沒有訪客。']}],
 rdset18q1:['拾石一枚，請以此石試之',{
  '分別稱量一袋米和一袋豆':['物','米、豆交代兩秤平日的用途，試秤時另取了同一枚石頭。'],
  '向老吏借官秤作首次量度':['時','官秤是客人試過兩秤後老吏才拿來的。'],
  '比較兩秤的長短和大小':['動','「稱」指稱重，客人比較讀數，並沒有量秤身的長短。']}],
 rdset18q2:['所得之數相若。客方欲謝',{
  '已發現自己拿錯試秤的石頭':['據','兩次都用同一枚石頭，沒有發現拿錯石頭的情節。'],
  '老吏責怪他妨礙商人做生意':['時','客人想道歉在先，老吏其後才開口質疑讀數。'],
  '官秤顯示兩秤都比實際重':['時','官秤當時尚未拿出來，後來兩秤的讀數也都偏輕。']}],
 rdset18q3:['乃取官秤較之',{
  '把兩次稱量改為同時進行':['據','「較」是比較，沒有說要改成同時稱量。'],
  '把不同貨物換成相同物件':['時','客人已經兩次使用同一枚石頭，老吏增加的是另一把秤。'],
  '改用較重的物件減少誤差':['物','老吏換了用來核對的秤，沒有換更重的石頭。']}],
 rdset18q4:['市人以大秤售米，小秤收豆',{
  '買來的米和豆':['物','米和豆是交易貨物，客人要檢查的是替它們稱重的器具。'],
  '用作標準的官秤':['時','客人提出試驗時只有商人的兩把秤，官秤要到老吏提出質疑後才拿來。'],
  '客人選取的石頭':['物','「以此石」已交代用甚麼來試，「之」另指被檢驗的東西。']}],
 rdset18q5:['二者同，未足知其正',{
  '官府的秤':['時','官秤在這句之後才拿來核對，並非原來那一對秤。'],
  '旁觀的老吏':['人','老吏是提出質疑的人，「正」問的是量度準不準。'],
  '客人的石頭':['度','「二者」說的是兩件器具，石頭只有一枚。']}],
 rdset19q1:['友寄硯於生，久不取',{
  '友人把硯台贈給書生':['動','「久不取」表示友人仍可取回，若已送人便不用等他來取。'],
  '書生向友人買入硯台':['據','友人後來還派兒子來取硯，原文沒有付錢購買的情節。'],
  '書生拿硯台向友人借錢':['人','交出硯台的是友人，沒有書生拿硯台抵押的經過。']}],
 rdset19q2:['彼信我，故不問',{
  '已忘記硯台的存在':['果','「故」前明說因為信任，並非忘了硯台。'],
  '默許自己變賣硯台':['度','不催問表示放心保管，不能當成准許出售。'],
  '擔心自己無力賠償':['據','家貧是書生的情況，沒有證據顯示友人擔心賠償。']}],
 rdset19q3:['生出硯，封識如故',{
  '以硯台價格解釋書生惜售':['物','封記完好能顯示保存狀況，未交代硯台值多少錢。'],
  '暗示友人早料書生會變賣':['據','封記未變只能證實書生如何保管，不能讀出友人事前的猜想。'],
  '指出書生一直等候友人酬謝':['據','書生說不能辜負信任，篇中沒有索取報酬的話。']}],
 rdset19q4:['友寄硯於生，久不取',{
  '書生的房屋':['據','「家貧」交代境況，文中沒有提及要出售房屋。'],
  '遠行的友人':['人','友人是寄放物件的主人，勸說者接着問的是硯台還在不在。'],
  '硯上的封記':['物','封記是硯台保存完好的證據，並非要單獨出售的物品。']}],
 rdset19q5:['彼信我，故不問',{
  '出言相勸的人':['人','勸賣者開口勸說，信任書生而不催問的另有其人。'],
  '受命來取硯的兒子':['時','兒子在這番話後才受命來取硯，也不是原本寄放硯台的人。'],
  '保管硯台的書生':['人','「我」是保管人，「負」的對象是把東西託付給他的人。']}],
 rdset20q1:['師問故，生不言',{
  '再次聲稱救人':['時','「託言救人」是第一次的回答，這次沒有開口。'],
  '立即認錯求饒':['動','「不言」已表明沒有說話，談不上開口求饒。'],
  '指着老婦人作證':['時','「俄有嫗至」表示老婦稍後才到，老師問話時她還不在場。']}],
 rdset20q2:['謝生負其孫就醫。師遂免罰',{
  '學生第一次遲到的解釋':['時','第一次的解釋已查明是謊話，不能證實第二次做過甚麼。'],
  '同學們對學生的嘲笑':['證','同學發笑只反映他們的態度，不能證明這次遲到的原因。'],
  '學生拒絕為自己申辯':['證','沉默沒有交代發生了甚麼，老婦人的致謝才補上經過。']}],
 rdset20q3:['前欺，不足以定今日之罪',{
  '凡是遲到一概依約處罰':['度','第二次確實免罰，足見老師還會查問原因。'],
  '只要自稱救人就可免罰':['證','第一次自稱救人仍被罰，第二次有別人出面證實。'],
  '根據學生一向的品行定奪':['果','老師特意指出舊事不足以判定今天的過錯，不能只憑往績。']}],
 rdset20q4:['師察其妄而罰之',{
  '被送去求醫的孩子':['時','求醫的孩子要到第二次遲到時才被提及。'],
  '前來致謝的老婦':['時','老婦人一個多月後才來道謝，與第一次受罰無關。'],
  '發笑的眾同學':['人','「其妄」指一個學生說謊，其他同學是後來發笑的人。']}],
 rdset20q5:['俄有嫗至，謝生負其孫就醫',{
  '背人求醫的學生':['人','學生是背人的一方，「其」指前來道謝的老婦人，孩子是她的孫兒。'],
  '查問原因的老師':['人','老師負責查問，前來致謝的才是孩子的家人。'],
  '先前發笑的同窗':['據','同窗只在旁發笑，沒有任何親屬關係的線索。']}],
};
function readingCoach(q,selected){
 const entry=readingContrasts[q.id];
 if(!entry||!q.q.includes(entry[0])||!Object.hasOwn(entry[1],selected))return null;
 const [kind,reason]=entry[1][selected];
 return {clue:entry[0],reason,method:readingMethods[kind]};
}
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
 const reading=readingCoach(q,selected);
 if(reading)return reading;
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
