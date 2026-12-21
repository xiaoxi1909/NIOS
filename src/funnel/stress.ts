// 金手指与世界：金手指卡（12 维 × 两栏：已确认 / 刻意留白）+ 压力测试六问（DESIGN §2.1 阶段③）。
// 就绪信号：压力测试无「当前剧情必需却未知」项。停止规则：局部规则够用即止（JIT）。
// 12 维与六问是设计者工作定义（讨论段可增补校正），每问自带「为什么问 + 好答案长什么样」。
import { GOLDEN_DIMS, type GenreRoute, route } from './genre.js'

export type GoldenDim = { dim: string; known: string; blank: string }
export type GoldenCard = { name: string; genre?: string; dims: GoldenDim[]; crisis: string }

export type StressItem = {
  q: string
  why: string
  good: string
  verdict: 'ok' | 'warn' | 'block'
  note: string
}
export type StressReport = { items: StressItem[]; blocks: number; warnings: number; route: GenreRoute }

const SIX: { q: string; why: string; good: string }[] = [
  {
    q: '能力能否解决眼前危机？',
    why: '为什么问：金手指是拿来用的。解决不了眼前的危机，它是装饰品；解决得了，就要接着问代价。',
    good: '好答案长什么样：「能，但要付 X」或「不能，靠 Y 渡过」——两句都行，唯独「还没想」不行。',
  },
  {
    q: '用它的代价，此刻的主角付得起吗？',
    why: '为什么问：代价付不起=能力不存在；代价太便宜=危机不存在。',
    good: '好答案长什么样：代价用主角当下真缺的资源计价（钱/人情/秘密/时间），第一章就付得起但会疼。',
  },
  {
    q: '读者此刻知道的，和人物一样多吗？',
    why: '为什么问：信息差是悬念的原料（知识四维：知道≠说过≠相信）。失控的信息差要么剧透要么失焦。',
    good: '好答案长什么样：明确写出「读者已知 / 人物已知 / 谁在瞒谁」三行；有意错位是设计，无意错位是事故。',
  },
  {
    q: '对手有没有对等的应手？',
    why: '为什么问：没有应手的金手指只爽一次；有应手的金手指才能连载。',
    good: '好答案长什么样：对手的应手不靠开挂，靠他的目标与手段自然长出来（合同里 opposites 就是干这个的）。',
  },
  {
    q: '失效条件会在前三章出现吗？',
    why: '为什么问：永远不失效的限制是假限制。失效条件必须在读者看得见的地方被触发过一次。',
    good: '好答案长什么样：失效条件绑定一个前三章必然发生的事件（当众念出/字被烧尽/纸行换东家）。',
  },
  {
    q: '移除它，人物的选择变不变？',
    why: '为什么问：脑洞移除测试。选择不变⇒脑洞还没进入剧情，前面全是装饰。',
    good: '好答案长什么样：移除后主角的两难消失或换形——选择真的变了，才算脑洞进了剧情。',
  },
]

/** 12 维 × 两栏的空卡（维度名固定，作者只填内容）。 */
export function blankCard(name: string, genre?: string, crisis = ''): GoldenCard {
  return { name, crisis, ...(genre === undefined ? {} : { genre }), dims: GOLDEN_DIMS.map((dim) => ({ dim, known: '', blank: '' })) }
}

/** 压力测试：六问逐条判，题材路由的必答/必白项参与阻塞判定。 */
export function stress(card: GoldenCard): StressReport {
  const r = route(card.genre)
  const known = (i: number) => (card.dims[i]?.known ?? '').trim()
  const blank = (i: number) => (card.dims[i]?.blank ?? '').trim()
  const items: StressItem[] = []

  // 必答项缺失 = 当前剧情必需却未知 ⇒ 阻塞；必白项过早写死 ⇒ 提醒。
  for (const i of r.mustKnow) {
    if (!known(i)) items.push({
      q: `必答项「${GOLDEN_DIMS[i]}」没有已确认内容`, why: `为什么问：${r.genre}题材里，${GOLDEN_DIMS[i]}是当前剧情必需的——必需却未知就是阻塞项。`,
      good: '好答案长什么样：一句话写死它；不想写死就换题材路由或承认这是阻塞。', verdict: 'block', note: '当前剧情必需却未知',
    })
  }
  for (const i of r.mustBlank) {
    if (known(i) && !blank(i)) items.push({
      q: `必白项「${GOLDEN_DIMS[i]}」被写死了`, why: `为什么问：${r.genre}题材的「够了」阈值里，${GOLDEN_DIMS[i]}应当留白（JIT：局部规则够用即止）。`,
      good: '好答案长什么样：把它挪进「刻意留白」栏，等需要时再定。', verdict: 'warn', note: '留白过早固定',
    })
  }

  // 六问：以「危机」为当前剧情锚点逐条判。
  const crisis = card.crisis.trim()
  for (const s of SIX) {
    let verdict: StressItem['verdict'] = 'ok'
    let note = '已答'
    if (s.q.startsWith('能力能否解决') && !crisis && !known(1)) { verdict = 'block'; note = '危机不明且能力未定——当前剧情必需却未知' }
    else if (s.q.startsWith('用它的代价') && !known(2)) { verdict = 'block'; note = '代价未知——当前剧情必需却未知' }
    else if (s.q.startsWith('读者此刻') && !known(8) && !known(9)) { verdict = 'warn'; note = '知情/呈现两维全空——信息差没人管，多半会失控' }
    else if (s.q.startsWith('对手') && !known(6)) { verdict = 'warn'; note = '克制维空白——对手应手未设计，爽点可能只爽一次' }
    else if (s.q.startsWith('失效条件') && !known(3)) { verdict = 'block'; note = '失效维空白——限制是假的，当前剧情必需却未知' }
    else if (s.q.startsWith('移除它') && (!known(1) || !known(11))) { verdict = 'warn'; note = '能力/危机维空白——脑洞移除测试没法做' }
    items.push({ q: s.q, why: s.why, good: s.good, verdict, note })
  }

  return { items, blocks: items.filter((i) => i.verdict === 'block').length, warnings: items.filter((i) => i.verdict === 'warn').length, route: r }
}
