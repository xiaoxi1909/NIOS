export function brief(idea:string,scene:string[]=[],previous=''){
 const seed=idea.trim();if(!seed||seed.length>2000)throw Error('请输入 1–2000 字符的创意')
 const hints=Object.fromEntries(['行动者','眼前目标','主动选择','可见变化'].flatMap((k,i)=>scene[i]?.trim()?[[k,scene[i].trim().slice(0,300)]]:[]))
 return {task:'直接写第一章正文，不列设定表或分析。',seed,hints,previous:previous.slice(-1200),
 method:['从眼前的行动开始。若有异常规则，让它改变一个选择；日常题材不要凭空加危机。','人物只依据此刻可知信息行动。用结果表现取舍，有特殊能力时再检验边界。','给读者一次可见反馈，留下由行动引出的下一问。不要把推测、未来规划当作既成事实。'],
 blanks:'不妨碍本场的姓名、等级、地图和远期设定可留白。新增细节仅是草稿，不自动入库。'}
}
