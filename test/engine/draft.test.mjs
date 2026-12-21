import {Library} from './store.js'
import {install} from './bridge.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const root=mkdtempSync(join(tmpdir(),'draft-'))
try{
const lib=new Library(root),a=lib.create('甲'),b=lib.create('乙');lib.close();let route
const ctx={inject:(_,f)=>f(ctx),effect:f=>f(),webServer:{register:r=>route=r}}
install(ctx,root,a,new Map([['A',a],['B',b],['C',a]]))
const run=async(draft,sessionId='A',kind='owner')=>{let data;const res={statusCode:200,setHeader(){},end(t){data=JSON.parse(t)}};await route.handler({method:'POST',headers:{'x-novel-request':'draft'},async *[Symbol.asyncIterator](){yield JSON.stringify({sessionId,draft})}},res,{principal:{kind}});return [res.statusCode,data]}
const list={op:'list'},id=randomUUID(),save={id,op:'save',rev:0,title:'试航',text:'灯灭了。🌙',expected:a},open={id,op:'open',expected:a}
delete process.env.NOVELOS_WEB_DRAFTS;assert.equal((await run(list))[0],403);process.env.NOVELOS_WEB_DRAFTS='1'
for(const sid of ['unknown',null])assert.equal((await run(save,sid))[0],403)
assert.equal((await run(save,'A','guest'))[0],403);assert.equal((await run(list))[1].book,a)
assert.deepEqual(await run(save),[200,{id,rev:1}]);assert.equal((await run(save))[0],409);assert.equal((await run(open,'C'))[1].text,save.text)
assert.equal((await run(open,'B'))[0],409);assert.equal((await run({...open,expected:b},'B'))[0],404);assert.equal((await run({...save,expected:b,rev:1},'B'))[0],409)
for(const text of ['','a'.repeat(100001),'\0'])assert.equal((await run({...save,rev:1,text}))[0],400)
const recall={...open,id:randomUUID(),op:'recall',q:'灯灭'},clip=(await run(recall))[1].hits[0],verify={...recall,op:'verify',clips:[{...clip,quote:'灯灭'}]};assert.equal((await run({...recall,id}))[1].hits.length,0);assert.equal((await run(recall,'B'))[0],409);assert.equal((await run({...verify,expected:b},'B'))[0],409);assert.deepEqual((await run(verify))[1].rows,[{编号:1,版本:1,原话:'灯灭'}]);assert.equal((await run({...verify,clips:[{...clip,start:2}]}))[0],409)
const edit={...save,rev:1,text:'新稿',label:'小满没有回答',volume:'卷一',position:2};assert.equal((await run({...edit,position:-1}))[0],400);assert.equal((await run(edit,'C'))[1].rev,2);assert.equal((await run({...edit,text:'旧稿'}))[0],409);assert.equal((await run(open))[1].text,'新稿');assert.equal((await run(list,'B'))[1].items.length,0)
assert.equal((await run(verify))[0],409);console.log('Recall OK');assert.equal((await run(open))[1].volume,'卷一');assert.equal((await run(list))[1].items[0].position,2);const hist={...open,op:'history'},versions=(await run(hist))[1].items;assert.equal(versions[0].label,'小满没有回答');assert.equal(versions.length,2)
const old={...hist,op:'version',seq:versions[1].seq};assert.equal((await run(old))[1].text,save.text);assert.equal((await run({...old,expected:b},'B'))[0],404);assert.equal((await run({...old,seq:-1}))[0],404)
const alt={...edit,op:'alternate',rev:2,label:'反问收尾',text:'你亲眼见到火了？'};assert.equal((await run(alt))[0],200);assert.equal((await run({...alt,rev:1}))[0],409);assert.equal((await run(open))[1].text,'新稿');assert.equal((await run(open))[1].rev,2);const trial=(await run(hist))[1].items[0];assert.equal(trial.action,'draft:alternate');assert.equal((await run({...old,seq:trial.seq}))[1].text,alt.text)
assert.equal((await run({...edit,rev:2,text:save.text}))[1].rev,3);assert.equal((await run({...old,seq:versions[0].seq}))[1].text,'新稿');console.log('Alternate + restore OK');const check=new Library(root);assert.equal(check.db.prepare('SELECT * FROM history WHERE object=?').all(id).length,4);assert.equal(check.db.prepare('SELECT * FROM chapters').all().length,0);check.close();console.log('Draft storage OK')
{ const trial={base:{version:3,part:'灯灭',text:save.text},drafts:['甲','乙','丙'],mix:'拼接'},store={...open,op:'trialSave',current:3,serial:0,trial},read={...open,op:'trialRead'}
assert.equal((await run(store,'A','guest'))[0],403);assert.equal((await run({...store,trial:{...trial,mix:'文'.repeat(4001)}}))[0],400)
assert.equal((await run(store))[0],200);assert.equal((await run(store))[0],409);assert.equal((await run({...read,expected:b},'B'))[0],409)
const second=randomUUID();assert.equal((await run({...save,id:second}))[0],200);assert.equal((await run({...read,id:second}))[1].trial,null);assert.deepEqual((await run(read))[1].trial.drafts,trial.drafts)
assert.equal((await run({...open,op:'recall',id:second,q:'拼接'}))[1].hits.length,0);assert.equal((await run(open))[1].text,save.text);console.log('Trial isolation OK') }
}finally{rmSync(root,{recursive:true})}
