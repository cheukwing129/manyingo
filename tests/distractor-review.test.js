'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {audit}=require('../scripts/audit_question_quality.cjs');
const legacy=require('../scripts/legacy-choice-options.json');
const ids=`
q006 p2q016 p2q031 p2q052 p2q060 p2q075 p2q085 p2q095 p3q010
p3q011 p3q017 p3q039 p3q041 lpq012 lpq015 lpq017 lpq020 lpq043
lpq047 lpq052 lpq054 lpq056 lpq060 cap1q020 tr1q003 tr1q005 tr1q008
tr1q010 tr1q014 tr1q019 tr1q020 tr2q013 tr2q014 tr2q017 tr2q023 tr2q024
tr2q025 tr3q002 tr3q004 tr3q009 tr3q019 tr3q020 tr4q010 tr4q019 tr5q003
tr5q009 tr5q015 tr5q016 tr5q020 tr5q022 tr6q001 tr6q002 tr6q003 tr7q004
tr7q005 tr7q011 tr7q013 tr7q029 tr8q010 tr8q016 tr8q018 tr9q004 tr9q016
tr9q021 tr9q022 tr9q026 tr9q029 stl1q001 stl1q010 stl1q020 stl1q025 stl1q028
stl1q032 stl1q034 stl2q004 stl2q005 stl2q009 stl2q013 stl2q014 stl2q015 stl2q020
ctxf075 ctxf078 ad1q001 ad1q016 ad1q018 ad1q030
`.trim().split(/\s+/);
const reviewed=loadReviewedCatalog().questions.filter(q=>ids.includes(q.id));
test('December option review leaves only natural name-length differences',()=>{
 assert.equal(reviewed.length,87);
 const names=['tr2q024','tr2q025','tr9q004','stl2q015'];
 const result=audit(reviewed);
 assert.deepEqual(result.wideGap.sort(),names.slice().sort());
 assert.deepEqual(result.shortest,[]);
 for(const q of reviewed){
  if(names.includes(q.id)){
   assert.ok(['藺相如','宋榮子'].includes(q.a));
   continue;
  }
  assert.ok(legacy[q.id].retired.length>0,q.id);
  assert.ok(legacy[q.id].retired.every(v=>!q.o.includes(v)),q.id);
 }
});
test('subject omission distractors have explicit subjects',()=>{
 const item=reviewed.find(q=>q.id==='ad1q030');
 assert.equal(item.a,'便舍船，從口入');
 assert.deepEqual(item.o.filter(s=>s!==item.a).map(s=>s[0]).join(''),'吾公臣');
});
