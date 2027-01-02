import test from "node:test";
import assert from "node:assert/strict";
import { friends } from "../../src/api/friends.ts";

const emptyProfile = {avatar:undefined,cover:undefined,descr:"",tag:"",color:undefined};

test("friend cards read the v1 profile and prefer topimg over toping",async t=>{
  const profile = {link:"https://blog.example/",title:"星河",avatar:"https://blog.example/icon.svg",
    descr:"  技术与生活  ",tag:"技术|生活",topimg:"https://blog.example/sky.png",toping:"/old.png",color:"#38BDF8"};
  t.mock.method(globalThis,"fetch",async()=>Response.json({version:"v1",content:[profile]}));
  assert.deepEqual(await friends(),[{
    url:profile.link,host:"blog.example",name:profile.title,latency:undefined,
    avatar:profile.avatar,cover:profile.topimg,descr:"技术与生活",tag:"技术 · 生活",color:profile.color,
  }]);
  profile.topimg = "";
  assert.equal((await friends())[0].cover,profile.toping);
  Object.assign(profile,{toping:"javascript:bad",avatar:"data:text/html,bad",descr:{},tag:[],color:"red;display:none"});
  assert.deepEqual(await friends(),[{url:profile.link,host:"blog.example",name:profile.title,latency:undefined,...emptyProfile}]);
});

test("list and status requests bypass the Next.js data cache",async t=>{
  const request = t.mock.method(globalThis,"fetch",async()=>Response.json({version:"v1",content:[]}));
  await friends();
  assert.equal(request.mock.callCount(),2);
  for (const call of request.mock.calls) {
    const options = call.arguments[1];
    assert.equal(options.cache,"no-store");
    assert.equal(options.next?.revalidate,undefined);
  }
});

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
    {url:"https://one.example/",host:"one.example",name:"友邻",latency:0,...emptyProfile},
    {url:"http://two.example/",host:"two.example",name:"two.example",latency:-1,...emptyProfile},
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
  assert.deepEqual(await friends(),[{url:item.link,host:"new.example",name:item.title,latency:undefined,...emptyProfile}]);
  request.mock.mockImplementation(async url=>url.endsWith("result.json")
    ? Response.json({link_status:[item]}) : new Response(null,{status:503}));
  assert.equal(await friends(),null);
  request.mock.mockImplementation(async()=>Response.json({version:"v2",content:[]}));
  assert.equal(await friends(),null);
});
