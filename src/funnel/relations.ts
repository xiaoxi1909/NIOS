// 关系九步与配角四档的写前自检（DESIGN §2.5 关系层/人物层原语的工具投影）。
// 关系步序从事件长出——跳步的升温是撒糖；配角升档要有事件背书——工具人解药是「离开主角后还要做的事」。
export const BOND_STEPS = ['往来', '提出请求', '作出承诺', '尝试履行', '动作已做', '确认收到', '拒绝', '解除约定', '重新理解'] as const
export const ROLE_LEVELS = ['路过', '参与选择', '再次出现', '关键证人'] as const

export type BondInput = { from: string; to: string; step: string; basis: string; push: string }
export type RoleInput = { name: string; level: string; job: string; knows: string; guess: string }

export type Check = {
  ready: boolean
  blockers: { item: string; why: string; fix: string }[]
  warns: { item: string; why: string; fix: string }[]
  teaching: string[]
}

const BOND_TEACHING = [
  '关系九步：往来→提出请求→作出承诺→尝试履行→动作已做→确认收到（主干）；拒绝/解除约定/重新理解（三个分叉——回撤也是关系事件，不是关系失败）。',
  '步序从事件长出：同场=往来、承诺进账=作出承诺、兑现=动作已做——跳步的「关系升温」是撒糖不是生长。',
  '感情线按九步走：没经过请求与承诺就亲密=没建立；没经过拒绝与重新理解就和好=没波折。',
  '两人戏的判据：这场戏让关系从哪步走到哪步？「保持」也合法（日常线），但要写明保持的理由。',
]

export function bondCheck(raw: Partial<BondInput>): Check {
  const blockers: Check['blockers'] = []
  const warns: Check['warns'] = []
  const from = String(raw.from ?? '').trim(), to = String(raw.to ?? '').trim()
  const step = String(raw.step ?? '').trim(), basis = String(raw.basis ?? '').trim(), push = String(raw.push ?? '').trim()
  if (!from || !to) blockers.push({ item: '谁和谁？', why: '关系必须锚定两个人', fix: '写两个名字' })
  else if (from === to) blockers.push({ item: '两个人不能是同一个', why: '自己和自己没有关系步序', fix: '换一个对象' })
  if (!(BOND_STEPS as readonly string[]).includes(step)) blockers.push({ item: '现在到哪一步？', why: '不知道现在在哪步=不知道这场戏推什么', fix: '从九步里选：' + BOND_STEPS.join('/') })
  if (!basis) blockers.push({ item: '依据是什么？', why: '步序从事件长出——没有依据的步序是撒糖', fix: '写清哪个事件/事实让他们到这一步' })
  if (!push) blockers.push({ item: '这场戏往哪推？', why: '两人戏要有关系位移（或写明「保持」的理由）', fix: '写「从X步推到Y步」或「保持X步，因为…」' })
  return { ready: blockers.length === 0, blockers, warns, teaching: BOND_TEACHING }
}

const ROLE_TEACHING = [
  '配角四档：路过/参与选择/再次出现/关键证人——档位是叙事功能不是等级；升档要有事件背书（再次出现要有理由）。',
  '工具人解药：给配角一件「离开主角后还要做的事」——他有自己的目标，才不是主角的道具。',
  '知情边界：他此刻确切知道什么、凭什么知道（亲见/听说/猜测）——只有猜测不能当亲历证词。',
  '配角的戏份判据：他存在的这一场，删掉后主线/主线人物的选择会不会变？不变=工具人戏，可删。',
]

export function roleCheck(raw: Partial<RoleInput>): Check {
  const blockers: Check['blockers'] = []
  const warns: Check['warns'] = []
  const name = String(raw.name ?? '').trim(), level = String(raw.level ?? '').trim()
  const job = String(raw.job ?? '').trim(), knows = String(raw.knows ?? '').trim(), guess = String(raw.guess ?? '').trim()
  if (!name) blockers.push({ item: '这个配角叫什么？', why: '先有名再有戏', fix: '给个称呼' })
  if (!(ROLE_LEVELS as readonly string[]).includes(level)) blockers.push({ item: '现在是哪一档？', why: '档位决定作者欠不欠他一条弧线', fix: '从四档里选：' + ROLE_LEVELS.join('/') })
  if (!job) blockers.push({ item: '他离开主角后还要做什么？', why: '没有自己之事的配角是工具人（反例四型之一）', fix: '写一件他自己的事——哪怕很小' })
  if (!knows) blockers.push({ item: '他此刻确切知道什么、凭什么？', why: '知情边界——不借作者全知，猜测不算', fix: '写「亲见/听说」的所知' })
  if (guess && !knows) warns.push({ item: '只有猜测', why: '只有猜测或转述，不能据此安排亲历证词', fix: '给他一条亲历，或让猜测保持猜测' })
  return { ready: blockers.length === 0, blockers, warns, teaching: ROLE_TEACHING }
}
