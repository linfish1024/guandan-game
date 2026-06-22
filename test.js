const fs = require('fs');
eval(fs.readFileSync('patterns.js','utf8'));

const mk = (ranks, suit=0) => ranks.map((r,i) => ({id:i, suit, rank:r}));

let pass = 0, fail = 0;
function test(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) { pass++; console.log(`  ✅ ${name}`); }
  else { fail++; console.log(`  ❌ ${name}: got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`); }
}

console.log('=== 牌组测试 ===');
test('牌组大小', createDeck().length, 108);

console.log('=== 牌型识别 ===');
test('单张', detectPattern(mk([3])), {type:'single',value:3,length:1});
test('对子', detectPattern(mk([5,5])), {type:'pair',value:5,length:1});
test('三张', detectPattern(mk([7,7,7])), {type:'triple',value:7,length:1});
test('三带二', detectPattern([{id:0,suit:0,rank:5},{id:1,suit:1,rank:5},{id:2,suit:2,rank:5},{id:3,suit:0,rank:7},{id:4,suit:1,rank:7}]), {type:'triple_pair',value:5,length:1});
test('顺子5', detectPattern(mk([3,4,5,6,7])), {type:'straight',value:7,length:5});
test('顺子6', detectPattern(mk([8,9,10,11,12,13])), {type:'straight',value:13,length:6});
test('连对3', detectPattern([{id:0,suit:0,rank:7},{id:1,suit:1,rank:7},{id:2,suit:0,rank:8},{id:3,suit:1,rank:8},{id:4,suit:0,rank:9},{id:5,suit:1,rank:9}]), {type:'pair_straight',value:9,length:3});
test('钢板2', detectPattern([{id:0,suit:0,rank:5},{id:1,suit:1,rank:5},{id:2,suit:2,rank:5},{id:3,suit:0,rank:6},{id:4,suit:1,rank:6},{id:5,suit:2,rank:6}]), {type:'triple_seq',value:6,length:2});
test('炸弹4', detectPattern(mk([9,9,9,9])), {type:'bomb',value:9,length:4});
test('王炸', detectPattern([{id:0,suit:-1,rank:16},{id:1,suit:-1,rank:17}]), {type:'rocket',value:999,length:2});
test('非法-两张不同', detectPattern(mk([3,4])), null);
test('非法-三带二不成', detectPattern(mk([3,3,3,4,5])), null);

console.log('=== 牌型比较 ===');
const p5 = detectPattern(mk([5,5]));
const p7 = detectPattern(mk([7,7]));
const bomb = detectPattern(mk([9,9,9,9]));
const rocket = detectPattern([{id:0,suit:-1,rank:16},{id:1,suit:-1,rank:17}]);
const st5 = detectPattern(mk([3,4,5,6,7]));
const st7 = detectPattern(mk([5,6,7,8,9]));

test('对子7>对子5', canBeat(p7,p5), true);
test('对子5<对子7', canBeat(p5,p7), false);
test('炸弹>对子', canBeat(bomb,p5), true);
test('对子<炸弹', canBeat(p5,bomb), false);
test('王炸>炸弹', canBeat(rocket,bomb), true);
test('炸弹<王炸', canBeat(bomb,rocket), false);
test('顺子9>顺子7', canBeat(st7,st5), true);
test('顺子7<顺子9', canBeat(st5,st7), false);
test('不同长度顺子不可比', canBeat(detectPattern(mk([3,4,5,6,7])), detectPattern(mk([3,4,5,6,7,8]))), false);

console.log(`\n=== 结果: ${pass} pass, ${fail} fail ===`);
process.exit(fail > 0 ? 1 : 0);
