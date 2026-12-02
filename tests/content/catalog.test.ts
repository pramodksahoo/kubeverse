import {test,expect} from 'vitest'
import Ajv from 'ajv/dist/2020'
import addFormats from 'ajv-formats'
import proposed from '../../examples/scenario.schema.json'
import example from '../../examples/pod-lifecycle.json'
import {scenario,rule} from '../../src/content/scenario'
import {examples} from '../../src/sim/cli'
test('starter contract validates against the supplied JSON schema',()=>{
 const validator=new Ajv();addFormats(validator);expect(validator.validate(proposed,example)).toBe(true)
})
test('playable mission has complete, distinct evidence and supported command hints',()=>{
 expect(scenario.steps.map(s=>s.rule).sort()).toEqual([...rule.options].sort())
 expect(scenario.nodes.map(n=>n.name)).toEqual(['worker-01','worker-02'])
 for(const step of scenario.steps)if(step.command)expect(examples).toContain(step.command)
})

import {scaleLab,scaleRules} from '../../src/content/scenario'
import {apply,blank,replay,startFrame,type Op} from '../../src/sim/kernel'
import {scalingObjectives} from '../../src/sim/world'

test.each(['cli','yaml'])('scale-out lab is solvable via %s and retains its seeded state on replay',method=>{
 const start=startFrame('scale-out')
 expect(start.world.pods.map(p=>p.phase)).toEqual(['Ready'])
 expect(scaleLab.steps.map(s=>s.rule)).toEqual(scaleRules.options)
 expect(scalingObjectives(start.world)).toEqual([false,false,false])
 const ops:Op[]=method==='cli'?[{type:'command',input:scaleLab.steps[0].command}]:[
   {type:'save',text:start.world.file.replace('replicas: 3','replicas: 4')},
   {type:'command',input:'kubectl apply -f deployment.yaml'}
 ]
 const requested=ops.reduce(apply,start)
 expect(scalingObjectives(requested.world)).toEqual([true,false,false])
 for(let tick=0;tick<4;tick++)ops.push({type:'step'})
 expect(scalingObjectives(ops.reduce(apply,start).world)).toEqual([true,true,false])
 ops.push({type:'command',input:scaleLab.steps[2].command})
 const end=ops.reduce(apply,start)
 expect(scalingObjectives(end.world)).toEqual([true,true,true])
 expect(replay({...blank(),ops,cursor:ops.length},'scale-out')).toEqual(end)
})

import {packetLab} from '../../src/content/scenario'

test('packet patrol credits two distinct workers and a successful post-detection request',()=>{
 const start=startFrame('packet-patrol')
 const probe:Op={type:'command',input:'curl http://web'}
 const before=apply(apply(start,probe),probe)
 expect(packetLab.steps.map(s=>s.rule)).toEqual(['delivery','rotation','survivor'])
 expect(before.world.visitedWorkers).toEqual(['worker-01','worker-02'])
 const down=apply(apply(before,{type:'disconnect'}),probe)
 expect(down.world.packet?.failure).toBe('worker offline')
 expect(down.world.servedAfterDetection).toBe(false)
 const ops:Op[]=[probe,probe,{type:'disconnect'},probe,{type:'step'},{type:'step'},probe]
 const end=ops.reduce(apply,start)
 expect(end.world.packet).toMatchObject({node:'worker-02',failure:''})
 expect(end.world.servedAfterDetection).toBe(true)
 expect(replay({...blank(),ops,cursor:ops.length},'packet-patrol')).toEqual(end)
})
