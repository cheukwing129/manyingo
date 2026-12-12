const test=require('node:test');
const assert=require('node:assert/strict');
const {audit}=require('../scripts/audit_question_quality.cjs');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const questions=loadReviewedCatalog().questions;
test('published items have unambiguous grading and distinct selectable fragments',()=>{
 const result=audit(questions);
 assert.deepEqual(result.invalid,[]);
 assert.deepEqual(result.duplicateFragments,[]);
 assert.deepEqual(result.duplicates,[]);
});
test('reviewed reading options avoid large length gaps in either direction',()=>{
 const reviewed=questions.filter(q=>q.type==='choice'&&/^(tr10q|psq|ad3q)/.test(q.id));
 assert.equal(reviewed.length,55);
 assert.deepEqual(audit(reviewed).wideGap,[]);
 for(const q of reviewed)assert.ok(Math.min(...q.o.filter(x=>x!==q.a).map(o=>o.length))<=1.5*q.a.length,q.id);
});
