import test from "node:test";
import assert from "node:assert/strict";
import { friends } from "../../src/api/friends.ts";

test("only the active list controls membership and names",async t=>{
  const list = {version:"v1",content:[
    {link:"https://one.example/",title:"  友邻  "},{link:"http://two.example/"},
    {link:"javascript:alert(1)"},{link:"/admin"},null,
  ]};
  const status = {link_status:[
    {link:"https://one.example/",name:"旧名",latency:0},
    {link:"https://removed.example/",latency:0.2},
    {link:"http://two.example/",latency:-1},
  ]};
  t.mock.method(globalThis,"fetch",async url=>Response.json(url.endsWith("result.json") ? status : list));
  assert.deepEqual(await friends(),[
    {url:"https://one.example/",host:"one.example",name:"友邻",latency:0},
    {url:"http://two.example/",host:"two.example",name:"two.example",latency:-1},
  ]);
  list.content = [];
  assert.deepEqual(await friends(),[]);
});

test("status is optional and an unavailable list cannot restore withdrawn links",async t=>{
  const item = {link:"https://new.example/",title:"新朋友"};
  const request = t.mock.method(globalThis,"fetch",async url=>{
    if (url.endsWith("result.json")) throw new Error("offline");
    return Response.json({version:"v1",content:[item]});
  });
  assert.deepEqual(await friends(),[{url:item.link,host:"new.example",name:item.title,latency:undefined}]);
  request.mock.mockImplementation(async url=>url.endsWith("result.json")
    ? Response.json({link_status:[item]}) : new Response(null,{status:503}));
  assert.equal(await friends(),null);
  request.mock.mockImplementation(async()=>Response.json({version:"v2",content:[]}));
  assert.equal(await friends(),null);
});
