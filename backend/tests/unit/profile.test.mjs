import test from "node:test";
import assert from "node:assert/strict";
import { footerConfig } from "../../src/domain/footerConfig.ts";
import { parseProfile, publicProfile } from "../../src/domain/profile.ts";

const intro = {headline:"Introduction",intro:"My notes"};
const entry = { title:"Project",year:"2025",detail:"Notes",href:"/topics" };

test("legacy profiles and ordered custom sections retain text and hide draft entries",()=>{
  const text = {title:"Notes",text:"First paragraph"};
  const list = {title:"Projects",items:[entry]};
  const profile = parseProfile({...intro,sections:[list,{title:"Private",visible:false},text]});
  assert.deepEqual(publicProfile(profile).sections,[list,text]);
  assert.equal(profile.sections.length,3);
  assert.deepEqual(parseProfile({...intro,sections:[text]}).sections,[text]);
  assert.throws(()=>parseProfile({...intro,sections:[{title:"Empty"}]}));
});

test("default footer has at least three visible navigation groups",()=>{
  const { groups } = footerConfig({});
  assert.ok(groups.filter(group=>group.links.length>0).length>=3);
});

test("footer supports independent fields, ordered links, hidden and empty groups",()=>{
  assert.equal(footerConfig({enabled:false}),null);
  const group = {title:"Pages",links:[{label:"Learn",href:"/about"},{label:"More",href:"https://example.com"}]};
  assert.deepEqual(footerConfig({groups:[group]}).groups,[group]);
  assert.equal(footerConfig({groups:[]}).groups.length,0);
  assert.equal(footerConfig({description:""}).description,"");
  assert.equal(footerConfig({brand:"Demo"}).brand,"Demo");
  assert.throws(()=>footerConfig({groups:null}));
});

test("footer and profile accept only supported links",()=>{
  for (const href of ["javascript:alert(1)","//example.com","/\\example.com","data:text/html,",42]) {
    assert.throws(()=>footerConfig({links:[{label:"Link",href}]}));
    assert.throws(()=>parseProfile({...intro,sections:[{title:"Links",items:[{...entry,href}]}]}));
  }
  for (const href of ["/#feature","/search?q=a%20b","mailto:sample@example.org","https://example.org"]) {
    assert.equal(footerConfig({links:[{label:"Link",href}]}).links[0].href,href);
  }
});
