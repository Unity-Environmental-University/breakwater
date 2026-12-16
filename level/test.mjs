import { readFileSync as read } from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const { instance } = await WebAssembly.instantiate(
  read('target/wasm32-unknown-unknown/release/fugue.wasm'),
)
const code = read('target/level.js', 'utf8')
const context = vm.createContext({
  engine: instance.exports,
  assert,
  sound() {},
})
vm.runInContext(
  code.slice(0, code.indexOf('const stage = document.')) +
    `
core=engine
for(let count=1;count<=4;count++)for(let i=0;i<3;i++){
  const run=(attack)=>{
    sim=new PerformanceRun(i,count)
    for(let j=0;j<(attack?20000:7200);j++){
      if(sim.status===1)sim.resume()
      const u=sim.units.find(x=>x?.active)
      const keys=pilots().reduce((n,p)=>n|((32|(u?(u.x>p.x?2:1):0))<<(8*p.id)),0)
      sim.step(attack?keys|(j%210?0:64):0)
      if(sim.status===2)break
    }
    assert.equal(sim.phase,attack?3:1)
    assert.equal(sim.status,attack?2:0)
    return [sim.score,sim.f,sim.continues,core.digest()]
  }
  run(false)
  assert.deepEqual(run(true),run(true))
}`,
  context,
)
console.log('All level simulations passed')
