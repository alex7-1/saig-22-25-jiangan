import {strict as assert} from 'node:assert'
import {allowanceBook} from './desktop/quota.mjs'
let now=Date.now(),until=Math.floor(now/1000)+5*86400
let state={personal:'fixture'}
const owner={read:()=>structuredClone(state),save:x=>state=structuredClone(x)}
const meter=()=>allowanceBook(owner,()=>now)
const data=(used,reset=until)=>[{minutes:10080,reset,used}]
const reset=()=>{state={personal:'fixture'}}
const used=()=>meter().readout().spent
const check=(fn,name)=>assert.throws(fn,e=>e.reason===name)
const clock=()=>Math.floor(now/1000)
for(const x of [undefined,[],[{used:8,minutes:300,reset:until}],data(101),data(-1),data('20'),data(null),data(35,0),data(35,clock()+8*86400),[...data(20),...data(27)]]){
 check(()=>meter().begin('bad',x),'meter')
}
assert.equal(meter().reconcile(data(24)),'ready')
check(()=>meter().begin('bad',data(23)),'meter')
check(()=>meter().begin('bad',data(24,until+1000)),'meter')
assert.equal(meter().reconcile([...data(24),{minutes:300,used:100,reset:until}]),'rest')
assert.equal(used(),0)
meter().begin('one',data(24))
assert.equal(meter().readout().open,true)
check(()=>meter().begin('two',data(24)),'meter')
meter().finish('one',data(25))
assert.equal(used(),1)
check(()=>meter().begin('one',data(25)),'meter')
meter().begin('two',data(25))
meter().finish('two',data(27))
assert.equal(meter().reconcile(data(27)),'budget')
check(()=>meter().begin('three',data(27)),'budget')
assert.equal(meter().readout().count,2)
assert.equal(used(),3)
reset()
for(let i=0;i<4;i++){meter().begin('a'+i,data(20+i));meter().finish('a'+i,data(21+i))}
assert.equal(used(),4)
assert.equal(meter().reconcile(data(24)),'budget')
assert.equal(meter().readout().cushion,1)
check(()=>meter().begin('fifth',data(24)),'budget')
check(()=>meter().begin('jumped',data(3,until+86400)),'meter')
now=(until+1)*1000;until+=604800
assert.equal(meter().reconcile(data(5)),'ready')
assert.equal(used(),0)
assert.equal(meter().readout().count,0)
for(let i=0;i<8;i++){meter().begin('b'+i,data(5));meter().finish('b'+i,data(5))}
assert.equal(meter().readout().cushion,1)
assert.equal(used(),0)
now+=5*60000
assert.equal(meter().reconcile(data(30)),'ready')
assert.equal(used(),1)
meter().begin('interrupted',data(30))
check(()=>meter().finish('interrupted',[]),'meter')
assert.equal(meter().reconcile(data(30)),'meter')
now+=17*60000
assert.equal(meter().reconcile(data(30)),'ready')
assert.equal(used(),2)
meter().begin('unseen',data(30))
check(()=>meter().observe('unseen',data(33)),'budget')
check(()=>meter().finish('unseen',data(31)),'meter')
meter().finish('unseen',data(33))
assert.equal(meter().reconcile(data(33)),'budget')
assert.equal(used(),5)
reset()
assert.equal(meter().reconcile(data(99)),'rest')
reset()
assert.equal(meter().reconcile(data(25,clock()+900)),'rest')
state.publicEdition.attempts=-1
check(()=>meter().begin('unknown',data(25,clock()+900)),'meter')
console.log('PASS weekly 5% pool, whole point reserve, high single draw, residual risk, repeated id, interruption, week rollover, missing/invalid readings, other personal usage')
