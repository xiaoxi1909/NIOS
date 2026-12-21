import {restoreRole,type Role} from './actor.js'
export type Alias={name:string;audience:string;from:number;until:number|null}
export type Profile={id:string;rev:number;label:string;memo:string;aliases:Alias[];role:Role|null}
function clean(x:unknown,n:number,required=true){if(typeof x!=='string'||x.length>n||x.includes('\0')||required&&!x.trim())throw Error('字段为空或过长');return x.trim()}
export function validId(x:unknown){return typeof x==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(x)}
export function validateProfile(x:any):Profile{
 if(!validId(x?.id)||!Number.isSafeInteger(x.rev)||x.rev<0||!Array.isArray(x.aliases)||x.aliases.length>24)throw Error('人物标识或称呼数量无效')
 const aliases:Alias[]=x.aliases.map((a:any)=>{const {from,until}=a;if(!Number.isSafeInteger(from)||from<1||until!==null&&(!Number.isSafeInteger(until)||until<=from))throw Error('场次须为正整数，结束须晚于开始');return {name:clean(a.name,80),audience:clean(a.audience,80),from,until}})
 if(new Set(aliases.map(a=>JSON.stringify(a))).size!==aliases.length)throw Error('重复的称呼记录')
 return {id:x.id,rev:x.rev,label:clean(x.label,100),memo:clean(x.memo,1600,false),aliases,role:x.role===null?null:restoreRole({...x.role,format:'novelos-role-1'})}
}
export function visibleNames(aliases:Alias[],at:number,audience:string){if(!Number.isSafeInteger(at)||at<1||!audience.trim())return [];return [...new Set(aliases.filter(a=>a.audience===audience.trim()&&a.from<=at&&(a.until===null||at<a.until)).map(a=>a.name))]}
