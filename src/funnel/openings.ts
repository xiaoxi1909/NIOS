// 六种开头 · 十八停笔点（DESIGN §2.3 机制2：示例即入口）。
// 每段读完停一次；下一段只是作者的一种接法，不是程序生成或标准答案。
// 每个停笔点标注：机制（叙事在干什么）+ 信息顺序（读者此刻知道什么）+ 读者问题（合上书还会想的那个）。
// 原文样例来自 NovelOS examples/六种开头-十八步.md；标注为 D2b 教学层。
import { route } from './genre.js'

export type Stop = {
  text: string
  mechanism: string
  order: string
  question: string
}
export type OpeningDemo = {
  name: string
  structure: string // 开局结构：危机 / 脑洞 / 反差 / 慢热 / 悬疑
  genre: string
  swap: string // 「换一个条件」变量游戏入口
  stops: [Stop, Stop, Stop]
}

export const OPENINGS: OpeningDemo[] = [
  {
    name: '修仙 · 半张符', structure: '脑洞', genre: '修仙',
    swap: '把「残符背面有个还字」换成「残符烧掉后自己长回来」——主角多了哪条新选择？代价和残余问题跟着换成什么？',
    stops: [
      {
        text: '山门下的灰堆里，阿禾捡到半张烧过的符。背面有个小小的「还」字。',
        mechanism: '反常识规则登场：一件物带一个未兑现的承诺（还字）。',
        order: '物（残符）→异常细节（还字）→不解释来历。',
        question: '谁烧的？要还什么？',
      },
      {
        text: '他拿着残符去找守门人。老人伸出手，却只肯接那一撮灰。',
        mechanism: '选择+反馈：主动行动换来反常回应——规则在回应里露头。',
        order: '人物行动→对方反常（要灰不要符）→暗示符是借出物。',
        question: '灰为什么比符重要？',
      },
      {
        text: '「符是你的。」老人把灰倒进一只药瓶，「这才是我借出去的东西。」',
        mechanism: '代价显形：借出物必还——第一期待立起。',
        order: '对白反转（符是你的≠送你）→物的转移→悬念追加。',
        question: '他要还什么？什么时候还？',
      },
    ],
  },
  {
    name: '都市 · 十七', structure: '悬疑', genre: '都市',
    swap: '把「数字递减」换成「数字递增」——危机方向反过来，主角的选择变吗？',
    stops: [
      {
        text: '母亲头顶浮着一个数字。十七。他隔着手机屏幕看，那里什么也没有。',
        mechanism: '可见异常+视角绑定：只有主角看得见。',
        order: '异常先于解释→日常照旧（缝袖口）→反差。',
        question: '数字是什么？为什么是十七？',
      },
      {
        text: '他放下手机。十六。母亲还坐在原处，一针一针缝他的袖口。',
        mechanism: '倒计时把危机具象化：异常被证实不是幻觉。',
        order: '变化被证实→紧迫感→主角不动声色。',
        question: '归零会怎样？',
      },
      {
        text: '他把没缝完的衬衣抽走了。「妈，今天别缝了。」母亲抬起脸：「你也看得见？」',
        mechanism: '信息差翻转：母亲知情——第一期待（她知道多少）立起。',
        order: '主角破绽（抽走衬衣）→母亲反问→共谋关系揭示。',
        question: '她知道多少？她在数什么？',
      },
    ],
  },
  {
    name: '古代悬疑 · 门里门外', structure: '危机', genre: '古代悬疑',
    swap: '把「钥匙从里面推出来」换成「钥匙孔里有血渗出来」——老许的下一个选择变吗？',
    stops: [
      {
        text: '粮仓里死了个人。来验尸的老许在门外站了半个时辰，没人肯交钥匙。',
        mechanism: '封闭谜面：事件+阻碍叠在一起，不给解释。',
        order: '事件（死人）→阻碍（不给钥匙）→谜面封口。',
        question: '钥匙在谁手里？他们在护什么？',
      },
      {
        text: '「王城派人来了。」县令亲自迎到街口。老许趁机趴下，从门缝底下往里看。',
        mechanism: '选择+压力升级：外部压力逼出人物手段。',
        order: '外部压力（王城来人）→人物行动（趴门缝）→观察位建立。',
        question: '他看到了什么？',
      },
      {
        text: '一把钥匙从里面推了出来。老许没敢接，先把自己的手缩进了袖子。',
        mechanism: '反转+拒绝选择：钥匙从里面出来=里面有活物；缩手=自保本能盖过职业冲动。',
        order: '物证反转→人物自保→新问题叠旧谜面。',
        question: '里面是谁？为什么给他钥匙？',
      },
    ],
  },
  {
    name: '末世 · 领水', structure: '危机', genre: '末世',
    swap: '把「签的是我的名字」换成「签的是死人的名字」——物证链怎么改？',
    stops: [
      {
        text: '最后一箱水已经领走。领水簿上，签的是我的名字。',
        mechanism: '资源危机+身份疑云：断供叠伪造签名。',
        order: '资源断供→记录异常（我的名字）→不解释。',
        question: '谁替我签的？',
      },
      {
        text: '我把领水簿转了半圈。那两个字是我自己写的，底下还压着半枚蓝手印。',
        mechanism: '物证追加：字迹是「我」的=伪造升级；手印=新线索。',
        order: '疑点加深→物证→主角开始自查。',
        question: '蓝手印是谁的？我什么时候写的？',
      },
      {
        text: '我翻回昨天那页。纸上有个长方形的窟窿，正好缺了我的签名。',
        mechanism: '时间线物证：签名被撕走=有人布局——从疑云升级为阴谋。',
        order: '回溯→缺损物证→危机升级。',
        question: '谁在陷害我？缺的签名被拿去干了什么？',
      },
    ],
  },
  {
    name: '职场 · 抄送', structure: '反差', genre: '职场',
    swap: '把「抄送离职店长」换成「密送我自己」——第一反应从好奇变成什么？',
    stops: [
      {
        text: '总部发来一封调查通知。收件人只有我，抄送栏里是昨天刚离职的店长。',
        mechanism: '反差信号：官方文书里藏着不该在的人。',
        order: '官方文书→异常细节（抄送她）→不解释。',
        question: '为什么抄送一个离职的人？',
      },
      {
        text: '我没点回复，拨了店长的私人号码。「那封邮件，你还收得到吗？」',
        mechanism: '主角试探：私下核实=第一个有后果的选择。',
        order: '主角行动→对方回应暗藏信息（收不到≠不知道）。',
        question: '她收不到，怎么知道邮件的事？',
      },
      {
        text: '「收不到。」她说，「你替我念念，这回他们把日期改到哪天了？」',
        mechanism: '期待兑现第一层+更大悬念：「这回」=系列事件，「日期」=他们在洗什么。',
        order: '对方暴露知情深度→「日期被改」→共谋关系确立。',
        question: '改日期为了什么？上一回是哪回？',
      },
    ],
  },
  {
    name: '现实 · 门外十分钟', structure: '慢热', genre: '现实',
    swap: '把「十分钟」换成「一整夜」——契约变重，谁先扛不住？',
    stops: [
      {
        text: '她请我临时扮演她儿子，站在门外说十分钟话。我们约好谁叫停都得停。',
        mechanism: '处境契约：交易+规则（叫停即停）先立起来。',
        order: '交易处境→规则→不解释动机。',
        question: '她为什么需要这个？门里是谁？',
      },
      {
        text: '我刚叫了声妈，门里就有人喊停。她按住我的手：「还有九分钟呢。」',
        mechanism: '规则被第三方打断+角色反应：按手=她宁可违约也要继续。',
        order: '第一次尝试→异常打断（门里有人喊停）→她的反常坚持。',
        question: '门里是谁？为什么喊停？',
      },
      {
        text: '我把钱还给她，隔着门问：「刚才喊停的那位，您听得见我吗？」',
        mechanism: '主角反转选择：退钱=拒绝交易，直接对暗线发问——停在回应前。',
        order: '主角改选择→向隐藏人物发问→停笔在答案前。',
        question: '那位是谁？',
      },
    ],
  },
]

/** 按题材路由排序推荐（结构倾向打头），并带教学示例索引。 */
export function listOpenings(genre?: string): { preference: string[]; examples: string; demos: { name: string; structure: string; genre: string; firstQuestion: string }[] } {
  const r = route(genre)
  const rank = (s: string) => {
    const i = r.opening.indexOf(s)
    return i < 0 ? r.opening.length : i
  }
  const demos = [...OPENINGS].sort((a, b) => rank(a.structure) - rank(b.structure))
    .map((d) => ({ name: d.name, structure: d.structure, genre: d.genre, firstQuestion: d.stops[0].question }))
  return { preference: r.opening, examples: r.examples, demos }
}

/** 走读一个开头的停笔点（教学标注随行）。 */
export function walkthrough(name: string): OpeningDemo | undefined {
  return OPENINGS.find((d) => d.name === name || d.name.endsWith(name))
}
