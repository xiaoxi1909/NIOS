// 工具面注册：register(ctx,false)=全局只读面，register(ctx,true)=串行写入面（Preset 子插件）。
// 可见性分层就是权限分层（ADR-004）：写入工具只在串行面出现；只读≠公开。
// 绑定在调用时解析（NOVELOS_HOME / NOVELOS_BOOK / NOVELOS_SESSIONS）——模型不能换书，换书是作者在宿主配置里的事。
import type {Context} from '@deepseek-ai/cordis'
import {defineTool} from '@deepseek-ai/dsh-tools'
import {inspect,verify,opening} from './core.js'

export const name='novel-os'
export const inject=['tools']
export function apply(ctx:Context){register(ctx,false)}

const str={type:'string',required:true} as const
const output={schema:{type:'string' as const},render:(_:unknown,text:string)=>[{type:'text' as const,text}]}
const rootOf=()=>{const r=process.env.NOVELOS_HOME;if(!r)throw Error('未设置书库根目录（NOVELOS_HOME）');return r}
export function target(session?:string){
 const raw=process.env.NOVELOS_SESSIONS
 let id:string|undefined
 if(raw!==undefined){
  const data=JSON.parse(raw)
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('需要会话到作品的 JSON 对象')
  id=session?(data as Record<string,string>)[session]:undefined
 }else id=process.env.NOVELOS_BOOK
 if(!id)throw Error('当前会话没有作品绑定')
 return id
}

export function register(ctx:Context,serial:boolean){
 if(!serial){
  ctx.tools.register(defineTool({name:'novel_research',description:'对输入正文定位关键词证据，最多300段。结果仅是文本线索。',parameters:{text:str},output,async execute({text}){return JSON.stringify(inspect(text))}}))
  ctx.tools.register(defineTool({name:'novel_validate',description:'检查空格分隔的依赖词与禁用词，未冲突不表示已满足。',parameters:{need:str,ban:str},output,async execute({need,ban}){return JSON.stringify(verify(need,ban))}}))
  ctx.tools.register(defineTool({name:'novel_opening',description:'依据人物、目标、行动、后果生成两种候选开局顺序，不修改作品。',parameters:{who:str,goal:str,action:str,cost:str},output,async execute({who,goal,action,cost}){return JSON.stringify(opening(who,goal,action,cost))}}))
  ctx.tools.register(defineTool({name:'novel_search_assets',description:'查找已审核的全局创作机制，非本书事实。',parameters:{query:str},output,async execute({query}){const {Library}=await import('./store.js');const lib=new Library(rootOf());try{return JSON.stringify(lib.search(query))}finally{lib.close()}}}))
 }
 if(!serial)return
 ctx.tools.register(defineTool({name:'novel_create',description:'建一本新书并绑定当前会话。开书只答必要问题，不问目标章数与字数。',parameters:{title:str},output,async execute({title}){const {Library}=await import('./store.js');const lib=new Library(rootOf());try{const book=lib.create(title);lib.mirrorBook(book);process.env.NOVELOS_BOOK=book;return JSON.stringify({book,title,path:lib.root,message:'已建书并绑定当前会话。下一步：novel_story contract.save 存故事合同。'})}finally{lib.close()}}}))
  ctx.tools.register(defineTool({name:'novel_story',description:'故事引擎六操作：contract.get/contract.save/state/brief/scene/event.append/report。只读写这本书的合同与账本，不生成正文。',parameters:{op:str,data:{type:'string'}},output,async execute({op,data},exec){const {storyTool}=await import('./story-tool.js');return storyTool(rootOf(),String(target(exec?.agent?.session?.id)),op,data??'')}}))
  ctx.tools.register(defineTool({name:'novel_draft',description:'草稿操作：save/open/list/history/version/alternate/recall/verify/trialSave/trialRead。正文一律候选与版本，不覆盖、不自动定稿。',parameters:{op:str,data:{type:'string'}},output,async execute({op,data},exec){const {draft}=await import('./draft.js');const root=rootOf();const book=target(exec?.agent?.session?.id);const [code,body]=draft(root,book,{...(data?JSON.parse(data):{}),op,expected:book});if(code!==200)throw Error('草稿请求未接受（'+code+'）');return JSON.stringify(body)}}))
  ctx.tools.register(defineTool({name:'novel_confirm',description:'确认升格的唯一入口：作者点头后才调用。事件确认（章号校验、结账单入账）或知识审定（edit/reject/plan/fact），拒绝≠删除。',parameters:{data:str},output,async execute({data},exec){const {confirmKnowledge,confirmEvents}=await import('./confirm.js');const book=target(exec?.agent?.session?.id);const root=rootOf();const raw=JSON.parse(data||'{}');if(raw.events!==undefined)return JSON.stringify(await confirmEvents(root,book,raw));return JSON.stringify(confirmKnowledge(root,book,raw))}}))
  ctx.tools.register(defineTool({name:'novel_propose',description:'仅按作者要求将已审核资产的应用写入绑定作品的候选队列，不能确认事实。',parameters:{asset:str,body:str},output,async execute({asset,body},exec){const book=target(exec?.agent?.session?.id);if(body.length>4000)throw Error('候选最长4000字符');const {Library}=await import('./store.js');const lib=new Library(rootOf());try{const id=lib.propose(book,asset,body);lib.mirrorBook(book);return JSON.stringify({id,status:'candidate'})}finally{lib.close()}}}))
  ctx.tools.register(defineTool({name:'novel_book_facts',description:'读取预先绑定书籍的已确认事实，最多30条。',parameters:{},output,async execute(_,exec){const {DatabaseSync}=await import('node:sqlite');const {resolve}=await import('node:path');const db=new DatabaseSync(resolve(rootOf(),'library.sqlite'),{readOnly:true});try{return JSON.stringify(db.prepare("SELECT id,body,rev FROM knowledge WHERE book=? AND kind='fact' ORDER BY rowid DESC LIMIT 30").all(target(exec?.agent?.session?.id)))}finally{db.close()}}}))
  ctx.tools.register(defineTool({name:'novel_context',description:'按单个字面主题查当前书事实和未来规划，各至多8条，不能当作完整记忆。',parameters:{topic:str},output,async execute({topic},exec){const id=target(exec?.agent?.session?.id);const {context}=await import('./context.js');return JSON.stringify(context(rootOf(),id,topic))}}))
}
