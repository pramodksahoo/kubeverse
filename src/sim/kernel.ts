import {z} from 'zod'
import {command} from './cli'
import {initial,step,event,type World} from './world'
export const operation=z.discriminatedUnion('type',[
  z.strictObject({type:z.literal('command'),input:z.string().min(1).max(512)}),
  z.strictObject({type:z.literal('step')}),
  z.strictObject({type:z.literal('disconnect')}),
  z.strictObject({type:z.literal('capacity')}),
  z.strictObject({type:z.literal('save'),text:z.string().max(16000)})
])
export type Op=z.infer<typeof operation>
export const journal=z.strictObject({version:z.literal('1.0.0'),ops:z.array(operation).max(2000),cursor:z.number().int().min(0).max(2000)}).refine(x=>x.cursor<=x.ops.length)
export type Journal=z.infer<typeof journal>
export type RecordLine={input:string;output:string;success:boolean}
export type Frame={world:World;lines:RecordLine[]}
export const blank=():Journal=>({version:'1.0.0',ops:[],cursor:0})
export const frame=():Frame=>({world:initial(),lines:[]})
export function apply(previous:Frame,op:Op):Frame {
  const f=structuredClone(previous), w=f.world
  if(op.type==='command'){
    let success=true,output=''
    try{output=command(w,op.input)}catch(e){success=false;output=e instanceof Error?e.message:'Invalid input'}
    f.lines=[...f.lines,{input:op.input,output:output.slice(0,8000),success}].slice(-24)
  }else if(op.type==='step')step(w)
  else if(op.type==='save'){w.file=op.text;event(w,'Saved /workspace/deployment.yaml')}
  else if(op.type==='disconnect'){
    if(w.faultTick!==null)throw Error('worker-01 already disconnected')
    w.nodes[0].disconnected=w.tick;w.faultTick=w.tick;event(w,'worker-01 disconnected. Detection pending.')
  }else{
    if(w.pods.some(p=>p.node===w.nodes[1].name))throw Error('Change capacity before scheduling Pods on worker-02')
    w.nodes[1].cpu=400;event(w,'worker-02 allocatable capacity set to 400m')
  }
  return f
}
export const modes=z.enum(['mission','sandbox','scale-out','packet-patrol'])
export type Mode=z.infer<typeof modes>
export function startFrame(mode:Mode):Frame {
  const start=frame()
  if(mode==='scale-out'||mode==='packet-patrol'){
    command(start.world,'kubectl create deployment web --image=nginx:1.27 --replicas='+(mode==='packet-patrol'?2:1))
    command(start.world,'kubectl expose deployment web --port=80')
    for(let tick=0;tick<5;tick++)step(start.world)
  }
  return start
}
export function replay(j:Journal,mode:Mode='mission'):Frame {
  return j.ops.slice(0,j.cursor).reduce(apply,startFrame(mode))
}
