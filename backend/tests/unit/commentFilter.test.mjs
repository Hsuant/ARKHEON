import test from "node:test";
import assert from "node:assert/strict";
import { matchesFilter, parseWords, spam } from "../../src/domain/commentFilter.ts";

test("filter settings contain bounded literal phrases and can be cleared",()=>{
  assert.equal(parseWords(" 广告引流 \r\n\nSpam\nＳＰＡＭ\n广告引流"),"广告引流\nSpam");
  assert.equal(parseWords(" \n"),"");
  for (const input of [null,{},["word"],"单","*.*","隐藏\u202e字符","测\u0000试","a".repeat(25),
    Array.from({length:101},(_,i)=>"词条"+i).join("\n")]) assert.equal(parseWords(input),undefined);
});

test("phrases fold width and case, respect Latin boundaries and never evaluate patterns",()=>{
  const words = parseWords("广告引流\nass\nv.i.p\n免费 领取\n123\n(ab+)+$");
  for (const text of ["这里有广告引流呀","广 · 告 引流","讨论ＡＳＳ。","class ASS","V.I.P","免费领取","编号１２３","(ab+)+$"])
    assert.equal(matchesFilter(words,text),true,text);
  for (const text of ["class","assume","passage","12345","VxIxP","广告。引流","广告，引流","a".repeat(990)+"!"])
    assert.equal(matchesFilter(words,text),false,text);
  assert.equal(matchesFilter("","读者"),false);
});

test("spam requires strong signals, ordinary discussions and emoji stay readable",()=>{
  for (const text of ["刷单返利，微信：abc12345","日赚500，＋Ｖ：ＡＢＣ１２３４","加 Q Q 12345678 领取佣金",
    "代开发票 联系 13800138000","免费领红包".repeat(12)])
    assert.equal(spam(text),true,text);
  for (const text of ["微信小程序如何防止广告引流？","文章介绍了刷单返利的风险","微信：abc12345",
    "今天学了 QQ 机器人开发，示例编号 12345678","加群一起讨论吧","这篇文章让我受益很大！","哈哈哈哈哈哈","❤️👍🏽👩‍💻"])
    assert.equal(spam(text),false,text);
});
