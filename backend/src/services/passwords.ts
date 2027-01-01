import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary } from "@zxcvbn-ts/language-common";
import { dictionary as english } from "@zxcvbn-ts/language-en";
import { scrypt } from "node:crypto";

const strength = new ZxcvbnFactory({graphs:adjacencyGraphs,dictionary:{...dictionary,...english}});

export function passwordError(password:string,username:string) {
  if (typeof password!=="string" || [...password].length<15 || [...password].length>256)
    return "密码需要 15 至 256 个字符。";
  const text = password.normalize("NFKC").trim();
  if ([...text].length<15 || text.toLowerCase().includes(username.toLowerCase()) ||
      strength.check(text,[username,"admin","arkheon","管理员","密码"]).score<3)
    return "密码太弱，请避开账号、常用密码、连续或重复字符，使用更长的随机密码或多个无关词语。";
}

export function derive(password:string,salt:string|Buffer,length:number) {
  return new Promise<Buffer>((resolve,reject)=>{
    scrypt(password,salt,length,{N:131072,r:8,p:1,maxmem:192*1024*1024},
      (err,key)=>err ? reject(err) : resolve(key));
  });
}
