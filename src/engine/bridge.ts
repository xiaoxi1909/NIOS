// 同源 web 通道（砍薄版）：只保留草稿路由（Draft 读写）。面板后端（cast/decision/space/returns）按 R0 审计不带入。
// 权限三层：NOVELOS_WEB_DRAFTS 开关 → owner 身份 → 会话-作品绑定；「预期不符」由 draft() 判 409。
import type {IncomingMessage,ServerResponse} from 'node:http'
import {draft} from './draft.js'

const fail=(res:ServerResponse,code:number)=>{res.statusCode=code;res.end('{}')}

export function makeHandler(root:string,book?:string,map?:Map<string,string>){
 return async (req:IncomingMessage,res:ServerResponse,extra?:{principal?:{kind?:string}})=>{
  if(process.env.NOVELOS_WEB_DRAFTS!=='1')return fail(res,403)
  if(req.headers['x-novel-request']!=='draft')return fail(res,403)
  if(extra?.principal?.kind!=='owner')return fail(res,403)
  const chunks:Buffer[]=[];let n=0
  for await(const chunk of req){const buf=Buffer.from(chunk);n+=buf.length;if(n>650000)return fail(res,413);chunks.push(buf)}
  let body:any
  try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{return fail(res,400)}
  const sessionId=body?.sessionId
  const target=typeof sessionId==='string'&&sessionId.trim()?(map?map.get(sessionId):book):undefined
  if(!target)return fail(res,403)
  const payload=body?.draft
  if(!payload||typeof payload!=='object')return fail(res,400)
  const [code,data]=draft(root,target,payload)
  res.statusCode=code
  res.end(JSON.stringify(data))
 }
}

export function install(ctx:any,root:string,book?:string,map?:Map<string,string>){
 const go=()=>ctx.webServer.register({handler:makeHandler(root,book,map)})
 if(typeof ctx.inject==='function')ctx.inject(['webServer'],go)
 else go()
}
