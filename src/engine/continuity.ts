export const sources={unknown:'来源待核',narration:'叙述所示',speech:'人物自述',rumor:'他人转述',thought:'角色判断',action:'可见动作'} as const
export const verdicts={unset:'尚未判断',supports:'支持',compatible:'不冲突但不支持',explain:'需要解释',doubt:'有疑点',conflict:'明确矛盾'} as const
export type Clip={draft:string;title:string;rev:number;start:number;quote:string;source:keyof typeof sources;verdict:keyof typeof verdicts;reason:string;current?:number|null}
export type Check={id:string;rev:number;idea:string;alternative:string;clips:Clip[]}
export function caution(x:Check){
 const out=[]
 if(!x.clips.length)out.push('没有收录依据，不能据此判断兼容。')
 if(x.clips.some(c=>c.current!==undefined&&c.current!==c.rev))out.push('有章节改过，旧判断需要复核。')
 if(x.clips.some(c=>c.verdict==='conflict'))out.push('存在作者标记的矛盾。先试保留原身份，不要直接替旧稿找借口。')
 if(x.clips.some(c=>['speech','rumor','thought'].includes(c.source)&&['conflict','supports'].includes(c.verdict)))out.push('说过、听说和相信，不一定是事实。核对你要证明的是说法还是真相。')
 if(x.clips.length&&!x.clips.some(c=>c.verdict==='supports'&&(c.current===undefined||c.current===c.rev)))out.push('尚无标记为支持且版本相符的摘录。可作为新发展，不要倒称早已埋伏笔。')
 return out
}
