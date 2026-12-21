export function inspect(text:string){
 const lines=text.split(/\n+/).map(x=>x.trim()).filter(Boolean)
 return {total:lines.length,truncated:lines.length>300,hints:lines.slice(0,300).flatMap((text,i)=>{
 const tags=['必须|否则|只剩','只能|每次|唯独','选择|决定|尝试','终于|恢复|却'].flatMap((r,j)=>new RegExp(r).test(text)?[['处境','机制','行动','变化'][j]]:[])
 return tags.length?[{p:i+1,tags,text:text.slice(0,120)}]:[]})}
}
export function verify(need:string,ban:string){
 const words=(s:string)=>[...new Set(s.split(/[\s,，、]+/).filter(Boolean))];const denied=words(ban),required=words(need)
 return {conflicts:required.filter(x=>denied.includes(x)),unconfirmed:required.filter(x=>!denied.includes(x))}
}
export function opening(who:string,goal:string,action:string,cost:string){
 return {pressure:`${who}要${goal}。\n选择：${action}。\n结果：${cost}。`,mystery:`${cost}。\n此前，${who}为${goal}，选择${action}。`,question:`能否${goal}？`,status:'候选，尚未发生'}
}
