// 事件账本：正文是叙述，这里记「真的发生了什么」，下一章只从这里读。
import {createHash} from 'node:crypto'
export type Delta=
 |{kind:'res';name:string;n:number}
 |{kind:'know';who:string;fact:string}
 |{kind:'rel';a:string;b:string;n:number}
 |{kind:'promise';id:string;who:string;text:string;heat?:number}
 |{kind:'push';id:string;state:'强化'|'阻碍'|'部分兑现';heat?:number}
 |{kind:'close';id:string;how:string}
 |{kind:'mark';name:string}
export type Pre=
 |{kind:'res';name:string;n:number}
 |{kind:'mark';name:string}
 |{kind:'know';who:string;fact:string}
export type Event={id:string;chapter:number;scene:number;participants:string[];pre:Pre[];action:string;result:string;delta:Delta[];consequences:string[];irreversible:boolean}
export type Expect={id:string;who:string;text:string;closed:string;heat:number;state:string;born:number;last:number}
export type State={chapter:number;count:number;resources:Record<string,number>;knowledge:Record<string,string[]>;relations:Record<string,number>;promises:Expect[];marks:string[]}
/** 分量由作者手填：1 不重要 · 3 常规 · 5 全书级。模型估的「热度」不进来。 */
export const heat=(v?:number)=>Math.min(5,Math.max(1,Number.isFinite(v)?Math.round(v as number):3))
export function state(events:Event[]):State{
 const s:State={chapter:0,count:0,resources:{},knowledge:{},relations:{},promises:[],marks:[]}
 for(const e of events){
  s.count++;s.chapter=Math.max(s.chapter,e.chapter)
  for(const d of e.delta){
   if(d.kind==='res')s.resources[d.name]=(s.resources[d.name]??0)+d.n
   else if(d.kind==='know'){const k=s.knowledge[d.who]??=[];if(!k.includes(d.fact))k.push(d.fact)}
   else if(d.kind==='rel'){const k=d.a+'→'+d.b;s.relations[k]=(s.relations[k]??0)+d.n}
   else if(d.kind==='promise'){if(!s.promises.some(p=>p.id===d.id))s.promises.push({id:d.id,who:d.who,text:d.text,closed:'',heat:heat(d.heat),state:'建立',born:e.chapter,last:e.chapter})}
   else if(d.kind==='push'){const p=s.promises.find(p=>p.id===d.id);if(p){p.state=d.state;p.heat=heat(d.heat??p.heat);p.last=e.chapter}}
   else if(d.kind==='close'){const p=s.promises.find(p=>p.id===d.id);if(p){p.closed=d.how;p.state='已兑现';p.last=e.chapter}}
   else if(d.kind==='mark'){if(!s.marks.includes(d.name))s.marks.push(d.name)}
  }
 }
 return s
}
export function open(s:State){return s.promises.filter(p=>!p.closed)}
export function preCheck(s:State,pre:Pre[]){
 const reasons:string[]=[]
 for(const p of pre){
  if(p.kind==='res'){const have=s.resources[p.name]??0;if(have<p.n)reasons.push('资源不够：要有「'+p.name+'」×'+p.n+'，现在 '+have+'。')}
  else if(p.kind==='mark'){if(!s.marks.includes(p.name))reasons.push('前提没发生：账本里没有「'+p.name+'」。')}
  else if(p.kind==='know'){if(!(s.knowledge[p.who]??[]).some(f=>f.includes(p.fact)))reasons.push('信息不够：'+p.who+' 还不知道「'+p.fact+'」。')}
 }
 return {ok:reasons.length===0,reasons}
}
const hash=(e:Event)=>createHash('sha256').update(JSON.stringify([e.chapter,e.scene,e.participants,e.action,e.result])).digest('hex').slice(0,16)
export function event(input:Omit<Event,'id'>&{id?:string}):Event{
 const e={...input,id:input.id||hash(input as Event)} as Event
 if(!Number.isSafeInteger(e.chapter)||e.chapter<1)throw Error('事件要挂在第几章')
 if(!e.action.trim())throw Error('事件要写清做了什么')
 if(!Array.isArray(e.participants))e.participants=[]
 if(!Array.isArray(e.delta))e.delta=[]
 if(!Array.isArray(e.pre))e.pre=[]
 if(!Array.isArray(e.consequences))e.consequences=[]
 for(const p of e.pre)if(p.kind==='res'&&(!Number.isFinite(p.n)||p.n<0))throw Error('前提里的数量要写正数')
 for(const d of e.delta)if((d.kind==='res'||d.kind==='rel')&&!Number.isFinite(d.n))throw Error('变化里的数量要写数字')
 return e
}
// 追加前先按当前状态核对：账本不接受「本来不成立」的事，哪怕正文写了。
export function append(events:Event[],next:Event){
 if(events.some(e=>e.id===next.id))throw Error('这条事件已经在账本里了，不要重复记')
 const v=preCheck(state(events),next.pre)
 if(!v.ok)throw Error('这条事件在账本里不成立：'+v.reasons.join(' '))
 const s=state(events)
 for(const d of next.delta)if(d.kind==='close'&&!s.promises.some(p=>p.id===d.id&&!p.closed))throw Error('要关的承诺「'+d.id+'」没有开着')
 return [...events,next]
}
export function describe(s:State){
 const res=Object.entries(s.resources).map(([k,v])=>k+'×'+v).join('、')||'（无）'
 const openPromises=open(s).map(p=>(p.who?p.who+'：':'')+p.text+'（'+p.state+'·分量'+p.heat+'·第'+p.last+'章动过）').join('；')||'（没有挂着的事）'
 return ['账本：'+s.count+' 件事，到第 '+s.chapter+' 章','资源：'+res,'未了结的承诺：'+openPromises,'痕迹：'+(s.marks.slice(-6).join('、')||'（无）')].join('\n')
}
