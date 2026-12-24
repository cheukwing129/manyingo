(function(){
'use strict';
const questions=[
 {id:'ad1q001',kpId:'kp_virtual_zhi',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「水陸草木之花」中的「之」是甚麼用法？',o:['結構助詞，譯作「的」','代詞，指水陸上的草木','動詞，譯作「前往」','助詞，標示賓語前置'],a:'結構助詞，譯作「的」',explanation:'「水陸草木」修飾「花」，「之」連接修飾語和中心語，相當於現代漢語的「的」。'},
 {id:'ad1q002',kpId:'kp_virtual_zhi',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「又間令吳廣之次所旁叢祠中」中的「之」最接近甚麼意思？',o:['往／到','的','他','這件事'],a:'往／到',explanation:'「之」後接地點「次所旁叢祠中」，表示前往該處，因此作動詞，意思是「往／到」。'},
 {id:'ad1q003',kpId:'kp_virtual_zhi',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'「何陋之有」「輟耕之壟上」「公與之乘」三句譯成白話，哪項依次交代了「之」要怎樣處理？',o:['還原為「有何陋」／譯作「往」／補出同乘的人','譯作「的」／譯作「往」／補出同乘的人','還原為「有何陋」／譯作「的」／補出同乘的人','還原為「有何陋」／譯作「往」／譯作「往」'],a:'還原為「有何陋」／譯作「往」／補出同乘的人',explanation:'第一句問有甚麼簡陋，還原次序後不另譯「之」。第二句停耕後走向田壟，第三句「與」後則要交代跟誰同乘。'},

 {id:'ad1q004',kpId:'kp_virtual_er',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「人不知而不慍」中的「而」表示甚麼關係？',o:['轉折','因果','假設','目的'],a:'轉折',explanation:'別人不了解自己，本可引起不滿，後句卻說「不慍」，前後語意相反，因此「而」表轉折。'},
 {id:'ad1q005',kpId:'kp_virtual_er',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「溪深而魚肥」中的「而」較接近甚麼關係？',o:['並列','轉折','假設','因果'],a:'並列',explanation:'「溪深」與「魚肥」並列描述景物狀態，兩者不是相反或條件關係，所以「而」表並列。'},
 {id:'ad1q006',kpId:'kp_virtual_er',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'有人把「泉香而酒洌」和「人不知而不慍」都讀成前後有反差。按兩句意思，兩個「而」應依次怎樣判斷？',o:['並列／轉折','並列／順承','轉折／轉折','轉折／順承'],a:'並列／轉折',explanation:'泉水清香，酒味清醇，兩項都是好處。別人不了解自己，本來容易惱怒，結果卻不生氣，才有反差。'},

 {id:'ad1q007',kpId:'kp_virtual_yi',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「以刀劈狼首」若譯成「把刀劈向狼頭」，容易混淆動作的對象和工具。「以」應怎樣譯？',o:['用／拿','因為','把／將','來／用來'],a:'用／拿',explanation:'「以」引出工具「刀」，表示「用刀劈狼頭」，屬介詞的工具義。'},
 {id:'ad1q008',kpId:'kp_virtual_yi',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「以其境過清，不可久居」可譯作「（　）這裏過於冷清，不能久留」。括號內應填甚麼？',o:['因為','雖然','以免','除非'],a:'因為',explanation:'後面的「其境過清」是不能久留的原因，因此「以」可譯作「因為」。'},
 {id:'ad1q009',kpId:'kp_virtual_yi',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'「不以物喜」「以叢草為林」「屬予作文以記之」中，哪組譯法沒有改變三句原意？',o:['不因外物而喜／把叢草當樹林／寫文章來記述','不用外物使人歡喜／把叢草當樹林／寫文章來記述','不因外物而喜／把樹林當叢草／寫文章來記述','不因外物而喜／把叢草當樹林／因已記下才寫文章'],a:'不因外物而喜／把叢草當樹林／寫文章來記述',explanation:'第一句問甚麼引起喜悅，第二句問眼前事物被看成甚麼，末句問為何寫文章。「以」分別引出原因、處置對象和目的。'},

 {id:'ad1q010',kpId:'kp_virtual_yu',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「皆以美於徐公」中的「於」表示？',o:['比','從','向','在'],a:'比',explanation:'「美於徐公」是在比較美貌程度，「於」連接比較對象，相當於「比」。'},
 {id:'ad1q011',kpId:'kp_virtual_yu',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「舜發於畎畝之中」中的「於」較接近？',o:['從','比','向','被'],a:'從',explanation:'句子說舜從田野之中被起用，「於畎畝之中」交代出身或來源，可理解為「從」。'},
 {id:'ad1q012',kpId:'kp_virtual_yu',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'把「告之於帝」和「苛政猛於虎也」改成白話，哪組能保留稟告的方向和比較的結果？',o:['向天帝稟告／苛政比老虎凶猛','向天帝稟告／老虎比苛政凶猛','從天帝處得知／苛政比老虎凶猛','從天帝處得知／老虎比苛政凶猛'],a:'向天帝稟告／苛政比老虎凶猛',explanation:'「告」要找聽取報告的一方，天帝接收消息。「猛」比較兩者的程度，老虎是比較的標準。'},

 {id:'ad1q013',kpId:'kp_virtual_qi',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「其鄉人曰」中的「其」表示？',o:['他的','難道','大概','這'],a:'他的',explanation:'「其」修飾名詞「鄉人」，在句中作代詞性定語，可譯作「他的」。'},
 {id:'ad1q014',kpId:'kp_virtual_qi',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「其真無馬邪？」中的「其」主要表達甚麼語氣？',o:['反問，可譯作「難道」','肯定，可譯作「一定」','祈使，可譯作「請」','所有，可譯作「他的」'],a:'反問，可譯作「難道」',explanation:'「其……邪」在此形成反問，意思是「難道真的沒有千里馬嗎？」。'},
 {id:'ad1q015',kpId:'kp_virtual_qi',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'朗讀「其真無馬邪？其真不知馬也」時，哪組白話譯文最能表達作者先質疑、再提出自己看法的轉變？',o:['難道真的沒有千里馬嗎／恐怕是真的不懂得識馬吧','難道真的沒有千里馬嗎／應當學會識馬吧','大概是真的沒有千里馬吧／恐怕是真的不懂得識馬吧','大概是真的沒有千里馬吧／應當學會識馬吧'],a:'難道真的沒有千里馬嗎／恐怕是真的不懂得識馬吧',explanation:'「邪」收住問句，作者在質疑無馬之說。後一句改談識馬的人，以推斷口吻點出問題可能在人的眼光。'},

 {id:'ad1q016',kpId:'kp_virtual_ze',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「學而不思則罔，思而不學則殆」兩句結構相同。兩個「則」都可以換成哪個詞？',o:['就','卻','因為','即使'],a:'就',explanation:'前句由「學而不思」引出「罔」，後句由「思而不學」引出「殆」。兩個「則」都承接前面的情況，引出結果。'},
 {id:'ad1q017',kpId:'kp_virtual_ze',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「居廟堂之高則憂其民」中的「則」主要作用是？',o:['由前項情況引出後項結果','由前項事實轉入相反情況','把前後兩種處境加以比較','引出使前項情況發生的原因'],a:'由前項情況引出後項結果',explanation:'處在朝廷高位這一情況下，便憂念百姓；「則」連接前項情況與後項反應。'},
 {id:'ad1q018',kpId:'kp_virtual_ze',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'若把「學而不思則罔」與「此則岳陽樓之大觀也」的「則」都譯成「於是」，哪項分析最能指出問題？',o:['前者引出結果，後者表示判斷','前者表示判斷，後者引出結果','前者引出條件，後者表示轉折','前者表示轉折，後者引出條件'],a:'前者引出結果，後者表示判斷',explanation:'學習卻不思考會令人迷惘，可讀成「就會」。後句用「此」指眼前景象，再說這就是岳陽樓的壯觀景色，沒有另一件事接着發生。'},

 {id:'ad1q019',kpId:'sx_001',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:"【閱讀材料】輔助註釋：南陽是地名；劉子驥是人名；士＝讀書人。\n\n問題：若把「南陽劉子驥，高尚士也」譯成「南陽的劉子驥是一位品格高尚的讀書人」，補出「是」字反映原句屬於哪種句式？",o:['判斷句','被動句','省略句','賓語前置'],a:'判斷句',sourceSentenceId:"sentence:南陽劉子驥高尚士也",explanation:'句子是在判定劉子驥的身分和性質，即「劉子驥是高尚之士」，所以是判斷句。'},
 {id:'ad1q020',kpId:'sx_001',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「此則岳陽樓之大觀也」的核心句式是？',o:['判斷句','被動句','疑問句','省略句'],a:'判斷句',explanation:'全句建立「此＝岳陽樓之大觀」的判定關係，句末「也」亦有助表明判斷語氣。'},
 {id:'ad1q021',kpId:'sx_001',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'（自擬）「此人，吾師也。」若有人認為少了「者」就無法判斷身分或性質，哪一句也能用來反駁他？',o:['此誠危急存亡之秋也','先帝不以臣卑鄙','苟全性命於亂世','予嘗求古仁人之心'],a:'此誠危急存亡之秋也',explanation:'把「此人」和「吾師」用「是」連起來，身分便清楚了。同樣，「此」指眼前時局，「危急存亡之秋」說明這是甚麼時刻，句中同樣不用「者」。'},

 {id:'ad1q022',kpId:'sx_003',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'【閱讀材料】趙國考慮把和氏璧交給秦國，卻擔心「欲予秦，秦城恐不可得，徒見欺」。\n試譯：趙國恐怕得不到城池，只會看見別人遭到欺騙。\n\n問題：這個譯法把趙國當成旁觀者。要準確交代受騙的一方，「徒見欺」的「見」應怎樣理解？',o:['被動','看見','拜見','出現'],a:'被動',explanation:'主語是承受「欺」這個動作的一方，「見＋動詞」在這裡表示被動，可理解為「被欺騙」。'},
 {id:'ad1q023',kpId:'sx_003',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「臣誠恐見欺於王而負趙」主要包含哪種句式？',o:['被動句','判斷句','賓語前置','省略句'],a:'被動句',explanation:'「見欺於王」即「被王欺騙」，「見」標示主語承受「欺」的動作，屬被動句。'},
 {id:'ad1q024',kpId:'sx_003',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'村人「見漁人，乃大驚」，另有人擔心「徒見欺」。哪組譯文能分清誰看見誰、誰受騙？',o:['村人看見漁人而驚訝／自己白白受騙','村人看見漁人而驚訝／自己看見有人受騙','漁人看見村人而驚訝／自己白白受騙','漁人看見村人而驚訝／自己看見有人受騙'],a:'村人看見漁人而驚訝／自己白白受騙',explanation:'「漁人」是看見的對象，驚訝的是村人。「欺」是另一個動作，前面的「見」表示主語承受欺騙。'},

 {id:'ad1q025',kpId:'sx_004',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「而智勇多困於所溺」主要屬於哪種句式？',o:['被動句','判斷句','賓語前置','省略句'],a:'被動句',explanation:'「智勇」之人是承受「困」的對象，「於所溺」引出造成困厄的來源，整體可譯作「多被所溺愛的事物困住」。'},
 {id:'ad1q026',kpId:'sx_004',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「受制於人」中的「於」在被動結構中主要作用是？',o:['引出施事者','引出比較對象','表示目的','表示所有'],a:'引出施事者',explanation:'「受制於人」即「被別人控制」，主語承受動作，而「於人」交代施加控制的一方。'},
 {id:'ad1q027',kpId:'sx_004',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】輔助註釋：長勺是地名；所溺指所沉迷的事物。\n\n問題：比較「戰於長勺」與「困於所溺」。若都譯成「在」，哪項分析能說明兩句中「於」的實際作用？",o:['前句指出交戰地點，後句引出使人受困的事物','前句指出交戰地點，後句也指出受困地點','前句引出交戰對手，後句引出使人受困的事物','前句引出交戰對手，後句指出受困地點'],a:'前句指出交戰地點，後句引出使人受困的事物',explanation:'長勺是地名，可以回答「在哪裏打仗」。所沉迷的事物卻使人受困，後一句可譯為「被自己沉迷的事物困住」。'},

 {id:'ad1q028',kpId:'sx_005',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'「一鼓作氣，再而衰，三而竭」中，「再」「三」之後省略了甚麼？',o:['鼓','氣','戰','人'],a:'鼓',explanation:'「再而衰，三而竭」承接前文「一鼓作氣」，完整理解是第二次擊鼓士氣衰、第三次擊鼓士氣竭。'},
 {id:'ad1q029',sourceSentenceId:"sentence:問今是何世乃不知有漢",kpId:'sx_005',textId:'CROSS',type:'choice',difficultyTier:'application',q:'【閱讀材料】人物註：「此人」指來到桃花源的漁人。\n「村中聞有此人，咸來問訊。自云：先世避秦時亂，率妻子邑人來此絕境，不復出焉，遂與外人間隔。問今是何世，乃不知有漢，無論魏、晉。」\n\n問題：「問今是何世，乃不知有漢」主要省略了哪個主語？',o:['桃花源中人／村中人','來到村裏的漁人','當年避秦的先祖','後來派人尋訪的太守'],a:'桃花源中人／村中人',explanation:'「村中……咸來問訊」先交代村人發問；「自云」述說村人的來歷，「與外人間隔」解釋他們不知道外界朝代。因此「問」「不知」都承接村中人，不是外來的漁人。'},
 {id:'ad1q030',kpId:'sx_005',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'若要把以下句子獨立譯出，哪句省略了主語，須從上文找出同時做了兩個動作的人？',o:['便舍船，從口入','吾誰與歸','公與之戰於長勺','臣誠恐見欺於王'],a:'便舍船，從口入',explanation:'放下船和從洞口進去的是同一個人，句中卻只寫了「船」和「口」，須回看上文才知道是漁人。其餘三句的「吾」「公」「臣」都已點明主語。'},

 {id:'ad1q031',kpId:'sx_006',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:'【閱讀材料】甲：「何罪之有？」乙：「何陋之有？」\n甲句可還原為「有何罪」，其中「何罪」是一組。\n\n問題：仿照甲句，乙句怎樣還原才能保留完整的賓語？',o:['有何陋','何有陋','陋有何','有陋之何'],a:'有何陋',explanation:'甲句移動「何罪」，乙句同樣要把「何陋」整組移到動詞「有」之後，去掉前置標誌「之」，還原為「有何陋」。'},
 {id:'ad1q032',kpId:'sx_006',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「忌不自信」中的「自」為甚麼放在「信」之前？',o:['否定句中代詞作賓語前置','因為「自」是主語','因為這是被動句','因為省略了謂語'],a:'否定句中代詞作賓語前置',explanation:'「自」是「信」的賓語，在否定句中代詞賓語常前置；句意是「鄒忌不相信自己」。'},
 {id:'ad1q033',kpId:'sx_006',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'假設有人以「以民之信戰」回答「何以戰？」若把答句中的「民之信」換回疑問詞，保持答句次序，會得到哪一句？',o:['以何戰','何戰以','戰以何','以戰何'],a:'以何戰',explanation:'把「以民之信戰」分作憑藉的條件和作戰的動作。「何」代替條件「民之信」，放回「以」後就是「以何戰」。原來的問句把「何」提前了。'},

 {id:'ad1q034',kpId:'sx_008',textId:'CROSS',type:'choice',difficultyTier:'foundation',q:"【閱讀材料】輔助註釋：長勺是地名。\n\n問題：「戰於長勺」若把介詞結構移回現代漢語常見位置，應理解為？",o:['於長勺戰','長勺於戰','戰長勺於','於戰長勺'],a:'於長勺戰',sourceSentenceId:"sentence:戰於長勺",explanation:'「於長勺」是交代地點的介詞結構，文言放在動詞「戰」後；理解時可移到動詞前。'},
 {id:'ad1q035',kpId:'sx_008',textId:'CROSS',type:'choice',difficultyTier:'application',q:'「刻唐賢今人詩賦於其上」還原語序最接近？',o:['於其上刻唐賢今人詩賦','唐賢於其上刻今人詩賦','刻於唐賢今人其上詩賦','其上於刻唐賢今人詩賦'],a:'於其上刻唐賢今人詩賦',explanation:'「於其上」是地點狀語，修飾「刻」；文言把介詞結構置於動詞後，翻譯時通常移到前面。'},
 {id:'ad1q036',sourceSentenceId:'sentence:咨臣以當世之事',kpId:'sx_008',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:'把「咨臣以當世之事」改寫成「拿當世的事情來問我」。按這個意思移動「以」字短語，哪一項仍把「臣」當作請教的對象？',o:['以當世之事咨臣','咨以臣當世之事','臣以當世之事咨','以臣咨當世之事'],a:'以當世之事咨臣',explanation:'先找「咨」後面的人，再看「以」後的事。「臣」是被問的人，「當世之事」是所問的內容。移動時要保留「咨臣」和「以當世之事」這兩組。'}
];
window.ManjingoQuestionPackAdaptive01={kind:'adaptive-tiered',questions};
})();
