import {expect,test} from 'vitest'
import {apply,blank,frame,replay, type Op} from '../../src/sim/kernel'
import {endpoints,objectives} from '../../src/sim/world'
import {examples} from '../../src/sim/cli'
const cmd=(input:string):Op=>({type:'command',input})
const steps=(n:number):Op[]=>Array.from({length:n},()=>({type:'step'}))
const build=[cmd(examples[0]),cmd(examples[1]),cmd(examples[3]),...steps(5),cmd(examples[4])]
const solve=[...build,{type:'disconnect'} as Op,...steps(8),cmd(examples[4])]
const run=(ops:Op[])=>ops.reduce(apply,frame())
test.each([examples[1],examples[7]])('solves and replays via %s',create=>{
 const ops=solve.map((op,i)=>i===1?cmd(create):op), state=run(ops)
 expect(state.lines.every(l=>l.success)).toBe(true)
 expect(objectives(state.world)).toEqual(Array(6).fill(true))
 expect(state.world.pods.map(p=>p.node)).toEqual(Array(3).fill('worker-02'))
 expect(replay({...blank(),ops,cursor:ops.length})).toEqual(state)
 expect(replay({...blank(),ops,cursor:build.length})).toEqual(run(build.map((op,i)=>i===1?cmd(create):op)))
})
test('readiness and node detection have distinct delays',()=>{
 const f=run([cmd(examples[1]),cmd(examples[3]),...steps(4)])
 expect(f.world.pods.map(p=>p.phase)).toEqual(Array(3).fill('Running'))
 expect(endpoints(f.world)).toHaveLength(0)
 const lost=run([...build,{type:'disconnect'}])
 expect(endpoints(lost.world)).toHaveLength(3)
 // Both endpoints on worker-01 remain advertised until the node controller detects the outage.
 let failed=lost
 for(let i=0;i<3;i++)failed=apply(failed,cmd(examples[4]))
 expect(failed.lines.slice(-3).map(l=>l.success).filter(Boolean)).toHaveLength(1)
 const detected=steps(2).reduce(apply,lost)
 expect(endpoints(detected.world)).toHaveLength(1)
 expect(detected.world.pods).toHaveLength(3)
 expect(objectives(run(solve.slice(0,-1)).world).at(-1)).toBe(false)
})
test('capacity branch leaves one pending after eviction',()=>{
 const state=run([{type:'capacity'},...solve])
 expect(state.world.pods.filter(p=>p.phase==='Pending')).toHaveLength(1)
 expect(objectives(state.world).slice(-2)).toEqual([false,false])
})
test('scale changes desired replicas before reconciliation and retains the ReplicaSet',()=>{
 const f=run([...build,cmd('kubectl scale deployment web --replicas 4')])
 expect(f.world.deploy?.replicas).toBe(4);expect(f.world.pods).toHaveLength(3)
 expect(apply(f,{type:'step'}).world.pods).toHaveLength(4)
})
test.each(['kubectl get pods --watch','kubectl get pods | cat','kubectl apply -f ../deployment.yaml','curl https://example.org','kubectl get pods "','kubectl create deployment web --image=invalid --replicas=-1','kubectl get pods -o yaml','kubectl create deployment web --image=nginx --image=a'])('rejects %s atomically',input=>{
 const start=frame(),result=apply(start,cmd(input));expect(result.lines[0].success).toBe(false);expect(result.world).toEqual(start.world)
})
test.each(['&a [*a]','a: 1\na: 2','kind: Deployment\nunknown: yes','!!js/function evil'])('rejects invalid manifest %s',text=>{
 const start=run([{type:'save',text}]);const result=apply(start,cmd(examples[7]));expect(result.lines[0].success).toBe(false);expect(result.world).toEqual(start.world)
})
test('logs, describe, inventory and endpoint outputs refer to allocated resources',()=>{
 const f=run(build)
 for(const input of ['kubectl get rs','kubectl get svc','kubectl get deployments','kubectl get pods -o wide','kubectl get endpointslices','kubectl describe pod web-rs-1','kubectl logs web-rs-1','kubectl describe node worker-01','pwd','ls','cat deployment.yaml','help']){
 expect(apply(f,cmd(input)).lines.at(-1)?.success,input).toBe(true)
 }
})
test('unavailable fixture image stalls before readiness',()=>{
 const f=run([cmd(examples[1].replace('nginx:1.27','missing:1')),...steps(8)])
 expect(f.world.pods.every(p=>p.phase==='ImagePullBackOff')).toBe(true)
})

import {hasWork} from '../../src/sim/world'
test('automatic clock runs while controllers can progress and idles at capacity',()=>{
 expect(hasWork(frame().world)).toBe(false)
 expect(hasWork(run([cmd(examples[1])]).world)).toBe(true)
 expect(hasWork(run(build).world)).toBe(false)
 const limited=run([{type:'capacity'},...solve])
 expect(limited.world.pods.some(p=>p.phase==='Pending')).toBe(true)
 expect(hasWork(limited.world)).toBe(false)
})
