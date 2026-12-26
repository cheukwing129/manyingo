'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const ui=require('../public/question-presentation');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const decode=s=>s.replace(/<[^>]+>/g,'').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
test('presentation preserves every reviewed question verbatim for grading and summary lookup',()=>{
 for(const q of loadReviewedCatalog().questions){
  const html=ui.markup(q);
  const original=html.match(/data-source-question="([^"]+)"/);
  assert.equal(decode(original?original[1]:html),q.q,q.id);
  if(!/(輔助註釋|詞語註|人物註)：/.test(q.q))assert.equal(decode(html),q.q,q.id);
 }
});
test('reading layout never interprets source text as markup or splits comparative questions',()=>{
 const q='【閱讀材料】「木直中繩，輮以為輪。」\n\n問題：「之」指甚麼？';
 assert.equal(ui.parts(q).reading,'【閱讀材料】「木直中繩，輮以為輪。」');
 assert.match(ui.markup(q),/question-target/);
 assert.equal(ui.parts('「且舉世譽之而不加勸」與「何陋之有」的「之」用法相同嗎？').reading,'');
 const malicious='【閱讀材料】<img src=x onerror=alert(1)>\n\n問題：「<b>」';
 assert.doesNotMatch(ui.markup(malicious),/<img|<b>/);
 assert.equal(decode(ui.markup(malicious)),malicious);
});
test('numbered glosses follow the passage, before the task, with no missing gloss',()=>{
 const cards=loadReviewedCatalog().questions.filter(q=>/(輔助註釋|詞語註|人物註)：/.test(q.q));
 assert.ok(cards.length>=72);
 for(const q of cards){
  const html=ui.markup(q),notes=html.indexOf('class="reading-notes"');
  const body=html.slice(html.indexOf('【閱讀材料】</span>'),notes);
  const entries=q.q.match(/(?:輔助註釋|詞語註|人物註)：([^\n]+)/)[1].replace(/。$/,'').split('；');
  assert.ok(body.includes('「')&&notes<html.indexOf('class="question-task"'),q.id);
  const list=html.slice(notes,html.indexOf('class="question-task"'));
  assert.equal(list.match(/role="listitem"/g).length,entries.length,q.id);
  entries.forEach((entry,i)=>{
   assert.ok(list.includes('<b>'+(i+1)+'.</b>')&&list.includes(ui.escape(entry)+'。'),q.id);
  });
  assert.doesNotMatch(body,/《[^》]*<sup/);
 }
 const example=ui.markup(cards.find(q=>q.id==='p3q007'));
 assert.match(example.replace(/<\/?button[^>]*>/g,''),/峨冠<sup class="note-ref">1<\/sup>而多髯<sup class="note-ref">2<\/sup>者為東坡<sup class="note-ref">3<\/sup>/);
 assert.match(example,/1\.<\/b><span>峨冠＝戴着高帽。/);
 const pair=decode(ui.markup(cards.find(q=>q.id==='ad1q027')));
 assert.match(pair,/戰於長勺1」\n「困於所溺2」/);
});

test('every interactive glossary entry links back to its own passage, including grouped names',()=>{
 const cards=loadReviewedCatalog().questions.filter(q=>/(輔助註釋|詞語註|人物註)：/.test(q.q));
 for(const q of cards){
  const html=ui.markup(q);
  const ids=type=>Array.from(html.matchAll(new RegExp('class="note-'+type+'" data-note="(\\d+)"','g')),m=>m[1]);
  assert.deepEqual(new Set(ids('line')),new Set(ids('word')),q.id);
  assert.ok(ids('word').length,q.id);
  if(q.id==='cap1q022')assert.deepEqual(ids('word'),['1','1','1','1']);
  if(q.id==='tr4q011')assert.deepEqual(ids('word'),['1','2','3']);
 }
 const unsafe='【閱讀材料】詞語註：字＝<img src=x>。\n「字」\n\n問題：「字」是甚麼？';
 assert.doesNotMatch(ui.markup(unsafe),/<img/);
});
