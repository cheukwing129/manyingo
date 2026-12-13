const test=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {markup}=require('../public/question-presentation');
const items=loadReviewedCatalog().questions.filter(q=>q.sourceKind==='constructed');
test('constructed readings preserve quotation boundaries and translation targets',()=>{
 assert.ok(items.length>=510);
 for(const q of items){
  const text=q.passageText||q.q.split('\n\n')[0];
  assert.equal(text.split('「').length,text.split('」').length,q.id);
  assert.doesNotMatch(text,/[。？！]」[。？！]|曰：「[^」]+[^。？！]」。/u,q.id);
  if(q.type==='reorder')assert.ok(text.includes(q.targetText),q.id);
 }
});
test('phrase questions mark and explain the whole expression',()=>{
 for(const [suffix,unit] of Object.entries({45:'持燈者',46:'所貴者',49:'大者',51:'所畫',52:'所言',55:'所種'})){
  const q=items.find(item=>item.id==='ctxf0'+suffix);
  assert.ok(markup(q).includes('<mark class="reading-focus">'+unit+'</mark>'),q.id);
  assert.ok(q.q.includes('「'+unit+'」整體指甚麼？'),q.id);
  assert.ok(q.explanation.startsWith('「'+unit+'」整體指「'+q.a+'」'),q.id);
 }
});
