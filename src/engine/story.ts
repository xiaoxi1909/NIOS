// 故事合同：开书前必须先答完的最小集合，后面每一章都从它取约束。
// 它不是导出文件：合同存进书库，账本和本章任务包都读它。
export const format='novelos-contract-1'
export type Pay={name:string;n:number}
export type Rule={id:string;name:string;limit:string;cost:string;fail:string;pay?:Pay;irreversible?:boolean}
export type Person={id:string;name:string;goal:string;means:string;limit:string;misbelief:string;opposes:string[]}
export type Thread={id:string;kind:string;name:string;spine:string;hook:string}
export const THREAD_KINDS=['主线','支线','暗线','感情线'] as const
export type Contract={format:string;rev:number;logline:string;promise:string;immediate:string;desire:string;flaw:string;force:{name:string;goal:string;escalation:string[]};rules:Rule[];cast:Person[];threads:Thread[];volume:{change:string;checkpoints:string[];endgame:string};unknowns:string[];risks:string[];kill:string[]}
const text=(v:unknown)=>typeof v==='string'?v.trim():''
const lines=(v:unknown)=>Array.isArray(v)?v.map(text).filter(Boolean):[]
export function blank():Contract{return {format,rev:0,logline:'',promise:'',immediate:'',desire:'',flaw:'',force:{name:'',goal:'',escalation:[]},rules:[],cast:[],threads:[],volume:{change:'',checkpoints:[],endgame:''},unknowns:[],risks:[],kill:[]}}
export function thread(input:Partial<Thread>&{id:string}):Thread{
 const t={id:text(input.id),kind:text(input.kind)||'主线',name:text(input.name),spine:text(input.spine),hook:text(input.hook)} as Thread
 if(!t.id||!t.name)throw Error('线要有 id 和名字')
 if(!(THREAD_KINDS as readonly string[]).includes(t.kind))throw Error('线的类型只能是 主线/支线/暗线/感情线')
 return t
}
export function rule(input:Partial<Rule>&{id:string}):Rule{
 const r={id:text(input.id),name:text(input.name),limit:text(input.limit),cost:text(input.cost),fail:text(input.fail)} as Rule
 if(!r.id||!r.name)throw Error('规则要有 id 和名字')
 const p=input.pay
 if(p!==undefined){if(!text(p.name)||!Number.isFinite(p.n)||p.n<0)throw Error('规则的代价要写成「哪种资源、多少」');r.pay={name:text(p.name),n:Math.abs(p.n)}}
 if(input.irreversible)r.irreversible=true
 return r
}
export function person(input:Partial<Person>&{id:string}):Person{
 const p={id:text(input.id),name:text(input.name),goal:text(input.goal),means:text(input.means),limit:text(input.limit),misbelief:text(input.misbelief),opposes:lines(input.opposes)} as Person
 if(!p.id||!p.name)throw Error('人物要有 id 和称呼')
 return p
}
export function normalize(obj:any):Contract{
 if(obj?.format!==format)throw Error('合同格式不符')
 const c=blank();c.rev=Number.isSafeInteger(obj.rev)?obj.rev:0
 for(const k of ['logline','promise','immediate','desire','flaw'] as const)c[k]=text(obj[k])
 c.force={name:text(obj.force?.name),goal:text(obj.force?.goal),escalation:lines(obj.force?.escalation)}
 c.rules=(Array.isArray(obj.rules)?obj.rules:[]).map((r:any)=>rule(r))
 c.cast=(Array.isArray(obj.cast)?obj.cast:[]).map((p:any)=>person(p))
 c.threads=(Array.isArray(obj.threads)?obj.threads:[]).map((t:any)=>thread(t))
 if(new Set(c.threads.map(t=>t.id)).size!==c.threads.length)throw Error('线 id 重复')
 c.volume={change:text(obj.volume?.change),checkpoints:lines(obj.volume?.checkpoints),endgame:text(obj.volume?.endgame)}
 c.unknowns=lines(obj.unknowns);c.risks=lines(obj.risks);c.kill=lines(obj.kill)
 const ids=new Set(c.cast.map(p=>p.id));if(ids.size!==c.cast.length)throw Error('人物 id 重复')
 if(new Set(c.rules.map(r=>r.id)).size!==c.rules.length)throw Error('规则 id 重复')
 for(const p of c.cast)if(p.opposes.some(o=>!ids.has(o)))throw Error(p.name+' 写着要反对一个不存在的人')
 return c
}
// 判定的是「这份合同能不能持续产出冲突」，不是文笔。
export function check(c:Contract){
 const blockers:string[]=[],warnings:string[]=[]
 const usableRules=c.rules.filter(r=>r.name&&r.cost&&r.fail)
 const actors=c.cast.filter(p=>p.goal&&p.means&&p.limit)
 if(!c.logline)blockers.push('没有一句话卖点：读者三秒内记不住这是本什么书。')
 if(!c.desire)blockers.push('主角没有长期想要的东西：每章都得重新找动机。')
 if(!c.flaw)blockers.push('主角没有会坏事的缺陷：他只会越来越顺。')
 if(!c.force.name||!c.force.goal)blockers.push('没有一个会自己施压的对手：冲突只能靠临时空降。')
 if(usableRules.length<2)blockers.push('能反复使用的规则不到两条（名字、代价、失效条件都要写）：三章之后就得改规则。')
 if(actors.length<2)blockers.push('能自己行动的人不到两个（目标、手段、不肯付的代价）：人物只是等作者调用的卡片。')
 if(!c.promise)blockers.push('没有读者长期承诺：不知道读者在追什么。')
 if(!c.immediate)blockers.push('没有前三章的即时回报：读者撑不到第一卷。')
 if(!c.volume.change)blockers.push('没写第一卷结束时长什么样：不知道这一卷在推什么。')
 if(!c.kill.length)blockers.push('没有淘汰条件：写不下去时没有下车的依据，只能硬撑。')
 if(c.rules.length<3)warnings.push('规则只有两条：第三条（让主角胜利后马上遇到新麻烦的那条）通常最先缺。')
 if(c.force.escalation.length<2)warnings.push('对手只有一种手段：他没法升级压力，读者会先腻。')
 if(!c.cast.some(p=>p.opposes.length))warnings.push('没有任何人反对主角：人和人的冲突仍然要靠模型临时编。')
 if(c.volume.checkpoints.length<2)warnings.push('卷内没有阶段兑现点：爽点只能靠临时加。')
 if(!c.unknowns.length)warnings.push('没有留白记录：写到后面容易自己打自己。')
 return {ready:blockers.length===0,blockers,warnings}
}
export function describe(c:Contract){
 const v=check(c)
 return ['合同 rev '+c.rev+'：'+(c.logline||'（未写卖点）'),'对手：'+(c.force.name||'（未写）'),'规则：'+(c.rules.map(r=>r.name).join('、')||'（无）'),'能自己行动的人：'+(c.cast.filter(p=>p.goal).map(p=>p.name).join('、')||'（无）'),v.ready?'状态：可以开写':('状态：还开不了——'+v.blockers.length+' 条硬缺口'),...v.blockers,...v.warnings.map(w=>'提醒：'+w)].join('\n')
}
