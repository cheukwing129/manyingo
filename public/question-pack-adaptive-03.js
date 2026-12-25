(function(){
'use strict';
const tierRevisions={
 q001:'foundation',cap1q002:'application',
 q008:'foundation',cap1q005:'application',
 cap1q007:'foundation',cap1q009:'application',cap1q008:'transfer',
 cap1q016:'foundation',cap1q018:'application',cap1q017:'transfer',
 cap1q019:'foundation',cap1q021:'application',
 cap1q022:'foundation',cap1q023:'application',cap1q024:'transfer',
 cap1q013:'foundation',cap1q015:'application',
 p2q001:'foundation',p2q003:'application',
 p2q057:'foundation',p2q060:'application',
 p2q069:'foundation',p2q070:'application',
 p3q001:'foundation',p3q003:'application',p3q004:'transfer',
 p3q005:'foundation',p3q007:'application',p3q008:'transfer',
 p3q009:'foundation',p3q011:'application',p3q012:'transfer',
 p3q013:'foundation',p3q015:'application',p3q016:'transfer',
 p3q017:'foundation',p3q018:'application',p3q020:'transfer',
 p3q021:'foundation',p3q023:'application',p3q024:'transfer',
 p3q025:'foundation',p3q027:'application',p3q028:'transfer',
 p3q029:'foundation',p3q030:'application',p3q031:'transfer',
 p3q033:'foundation',p3q034:'application',p3q036:'transfer',
 p3q038:'foundation',p3q040:'application',p3q037:'transfer',
 tr3q001:'foundation',tr3q002:'foundation',tr3q003:'application',tr3q004:'application',tr3q005:'transfer',tr3q006:'transfer',
 tr3q007:'foundation',tr3q008:'foundation',tr3q009:'application',tr3q010:'application',tr3q011:'transfer',tr3q012:'transfer',
 tr3q013:'foundation',tr3q014:'foundation',tr3q015:'application',tr3q016:'application',tr3q017:'transfer',tr3q018:'transfer',
 tr3q019:'foundation',tr3q020:'foundation',tr3q021:'application',tr3q022:'application',tr3q023:'transfer',tr3q024:'transfer'
};
const questions=[
 {id:'ad3q001',kpId:'kp_yueyang_001',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】甲「滕子京謫守巴陵郡。」他原任較高官職，朝廷追究其過失後，調他到巴陵任職。\n乙「謫戍之眾」指因觸犯法令而被派往邊地防守的一群人。\n\n問題：甲的「守」與乙的「戍」所指職務不同。兩處的「謫」共同交代甚麼？",o:["因罪責而被貶降或發遣","因公務調動而到外地任職","受朝廷徵召而獲提拔","因年老辭去原有職務"],a:"因罪責而被貶降或發遣",explanation:"先分開去做甚麼和為何要去。甲出任地方官，乙到邊地防守，兩者的調派都帶有處分的意味。這層意思來自「謫」。"},
 {id:'ad3q002',kpId:'kp_yueyang_004',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】災後，官員說「水患未至時，我們就要替百姓籌劃防備。如今百姓還未安頓，我們怎能先設宴慶功？」\n\n問題：若用《岳陽樓記》一句話作這段發言的題辭，哪句同時照應防災與慶功的安排？",o:["先天下之憂而憂，後天下之樂而樂","居廟堂之高則憂其民，處江湖之遠則憂其君","不以物喜，不以己悲","此則岳陽樓之大觀也，前人之述備矣"],a:"先天下之憂而憂，後天下之樂而樂",explanation:"預早防災，對應在眾人憂慮以前便擔憂。待百姓安頓才慶功，對應在眾人享樂之後才享樂。兩個決定都要和百姓的處境比較先後。"},
 {id:'ad3q003',kpId:'cy_004',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】甲「先天下之憂而憂，後天下之樂而樂。」\n乙「先帝創業未半而中道崩殂，今天下三分。」崩殂，指帝王去世。\n\n問題：甲有「後」與「先」對應，乙有「崩殂」交代君主的遭遇。兩個「先」分別怎樣理解？",o:["前者表示「在……之前」的時間關係，後者是「先帝」稱謂的一部分","前者指古人的憂慮，後者指最早創業的君主，兩者都重在年代久遠","前者表示「首先」的次序，後者也表示「先創業，後去世」的次序","前者是對前人的尊稱，後者表示創業一事發生在眾人行動之前"],a:"前者表示「在……之前」的時間關係，後者是「先帝」稱謂的一部分",explanation:"甲的「先」「後」分別引出比較的基準。乙的「先帝」整個詞是「創業」的主語，「崩殂」也印證說話者在追述已故君主。"},
 {id:'ad3q004',kpId:'kp_translation_001',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】甲「微斯人，吾誰與歸？」上文說作者仰慕古仁人。歸，歸依。\n乙「微管仲，吾其被髮左衽矣。」說話者認為管仲保全了華夏禮俗，披髮左衽是設想中的另一種結果。\n丙「何陋之有？」上文說陋室主人品德高尚。\n\n問題：先用乙推斷甲的「微」，再把甲、丙的前置賓語放回原位。哪組處理恰當？",o:["如果沒有／吾與誰歸／有何陋","如果沒有／吾誰與歸／有何陋","地位低微／吾與誰歸／有何陋","如果沒有／吾與誰歸／何陋有之"],a:"如果沒有／吾與誰歸／有何陋",explanation:"若沒有管仲，才會出現設想中的結果。甲同樣假設沒有這樣的人。「誰」是「與」的對象，還原為「吾與誰歸」。「何陋」是「有」的賓語，還原為「有何陋」。"},
 {id:'ad3q005',kpId:'kp_yueyang_context',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】甲「政通人和，百廢具興。」廢，指荒廢的事業。\n乙 桃花源中人向漁人打聽外界的情況，「此人一一為具言所聞，皆歎惋」。此人指漁人。\n\n問題：留意甲的「百廢」和乙的「一一」。兩個「具」在句中分別怎樣理解？",o:["甲指全都，乙指詳盡地","甲指全都，乙指一同","甲指詳盡地，乙指一同","甲指詳盡地，乙指詳盡地"],a:"甲指全都，乙指詳盡地",explanation:"甲說眾多荒廢的事業都興辦起來，「具」通「俱」。乙的「一一」寫漁人逐項講述，「具」修飾「言」，指說得詳盡。"},
 {id:'ad3q006',kpId:'kp_taohua_discovery',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】甲 漁人沿溪而行，「復前行，欲窮其林。林盡水源，便得一山」。\n乙 孟子問人為何接受厚祿，是否為了「所識窮乏者得我與」。得我，感激我。\n\n問題：甲的「窮」後接「其林」，乙的「窮」與「乏」連用。兩處分別怎樣理解？",o:["前者指走到盡頭，後者指家境清貧","前者指物資匱乏，後者指家境清貧","前者指走到盡頭，後者指無路可走","前者指物資匱乏，後者指無路可走"],a:"前者指走到盡頭，後者指家境清貧",explanation:"「前行」點明漁人的動作，「林盡」印證他想走到樹林盡頭。乙的「窮乏者」是需要接濟的人，「窮」和「乏」合起來寫生活困乏。"},
 {id:'ad3q007',kpId:'kp_loushi_allusion',textId:'CROSS',type:'choice',difficultyTier:'transfer',q:"【閱讀材料】《陋室銘》先寫「斯是陋室，惟吾德馨」，再提「南陽諸葛廬，西蜀子雲亭」。諸葛亮和揚雄（字子雲）都以才德聞名。\n另一作者寫自己的小屋，篇末只補一句「陶潛也曾住在簡陋的屋中」，上文稱許陶潛安貧守志。\n\n問題：兩位作者在寫自己的居所時，為何都特意提起前人的居所？",o:["借前人形象自況，強化自身品格與主旨","借前人故居的地理位置，交代作者遊歷的路線","以高士昔日的困境，反襯自己如今生活富足","借前人受賞識的經歷，說明居所影響仕途"],a:"借前人形象自況，強化自身品格與主旨",explanation:"兩人都借相似的居住條件，把自己和敬重的前人連起來。讀者從前人的才德和志趣，可以反觀作者想做怎樣的人，明白居所雖陋仍值得自許。"}
];
window.ManjingoQuestionPackAdaptive03={kind:'adaptive-completion',catalogVersion:'reviewed-v4',tierRevisions,questions};
})();