const test=require('node:test');
const assert=require('node:assert/strict');
const {loadReviewedCatalog}=require('../scripts/reviewed_catalog');
const {parts}=require('../public/question-presentation');
const legacy=require('../scripts/legacy-choice-options.json');
const byId=new Map(loadReviewedCatalog().questions.map(q=>[q.id,q]));
const ids='003 009 010 012 013 014 017 018 019 020 022 023 025 027 028 032 033 035 036 037 038 041 042 043 044 045 046 047 048 049 050 051 052 053 055 056 058 059 061 062 063 066 068 069 077 078 079 080 081 082 083 084 086 090 091 094'.split(' ').map(n=>'p2q'+n).concat('ad2q016','lpq063','ad1q022','ad1q031','stl1q013','stl2q005');
test('set-text readings appear before the task and notes do not disclose the answer',()=>{
 for(const id of ids){
  const q=byId.get(id),{reading,prompt}=parts(q.q);
  assert.ok(reading.startsWith('【閱讀材料】')&&prompt.startsWith('\n\n問題：'),id);
  assert.equal(reading+prompt,q.q,id);
  assert.equal(prompt.split('問題：').length,2,id);
  assert.ok(!reading.includes('答案：'),id);
  if(q.a.length>1)assert.ok(!reading.includes(q.a),id);
  assert.ok(!q.o.some(v=>legacy[id]?.retired.includes(v)),id);
 }
});
test('extra passage material preserves the source used to count practice evidence',()=>{
 for(const [id,source] of Object.entries({p2q003:'屬予作文以記之',p2q043:'小惠未遍民弗從也',p2q090:'皆若空游無所依'}))
  assert.equal(byId.get(id).sourceSentenceId,'sentence:'+source);
 for(const id of ['p2q010','p2q044','p2q048','p2q050','p2q051','p2q052','p2q084']){
  assert.equal(byId.get(id).sourceScope,'passage',id);
  assert.equal(byId.get(id).sourceSentenceId,null,id);
 }
});
test('related questions require different evidence and reasoning',()=>{
 for(const [id,evidence] of Object.entries({p2q044:'小信未孚',p2q050:'妻私臣',p2q051:'朝廷之臣莫不畏王',p2q052:'乙正等他答應借糧',ad2q016:'親信'}))
  assert.ok(parts(byId.get(id).q).reading.includes(evidence),id);
 assert.ok(!byId.get('p2q051').q.includes('妾畏臣'));
 assert.ok(byId.get('p2q045').o.every(v=>v.length===4));
});
