import { z } from 'zod'
import {apply,blank,frame,journal,operation,replay,modes,startFrame,type Mode} from './kernel'
const envelope=z.object({protocol:z.literal(1),session:z.string().uuid(),epoch:z.string().uuid(),id:z.number().int().nonnegative()})
const request=z.discriminatedUnion('kind',[
  envelope.extend({kind:z.literal('init'),mode:modes,snapshot:z.unknown()}),
  envelope.extend({kind:z.literal('act'),op:operation}),
  envelope.extend({kind:z.literal('seek'),cursor:z.number().int().min(0)}),
  envelope.extend({kind:z.literal('reset')})
])
let j=blank(),f=frame(),epoch='',session='',last=-1
let mode:Mode='mission'
self.onmessage=({data})=>{
  const parsed=request.safeParse(data)
  if(!parsed.success){self.postMessage({error:'Invalid worker request'});return}
  const r=parsed.data,meta={id:r.id,epoch:r.epoch,session:r.session}
  try{
    let warning=''
    if(r.kind==='init'){
      if(epoch)throw Error('Worker already initialized')
      epoch=r.epoch;session=r.session;mode=r.mode;f=startFrame(mode)
      if(r.snapshot!=null){
        const saved=journal.safeParse(r.snapshot)
        if(saved.success && JSON.stringify(saved.data).length<=500000){
          try{f=replay(saved.data,mode);j=saved.data}catch{warning='Saved timeline cannot be replayed. Use Reset to replace it.'}
        }
        else warning='Saved session is incompatible. Use Reset to start a new record.'
      }
    }else{
      if(r.epoch!==epoch || r.session!==session || r.id<=last)throw Error('Stale worker request')
      if(r.kind==='reset'){j=blank();f=startFrame(mode)}
      if(r.kind==='seek'){if(r.cursor>j.ops.length)throw Error('Outside retained timeline');j={...j,cursor:r.cursor};f=replay(j,mode)}
      if(r.kind==='act'){
        if(j.cursor>=2000)throw Error('Timeline full. Rewind or reset to continue.')
        const next={...j,ops:[...j.ops.slice(0,j.cursor),r.op],cursor:j.cursor+1}
        if(JSON.stringify(next).length>500000)throw Error('Mission storage budget reached. Rewind or reset to continue.')
        const nextFrame=apply(f,r.op);f=nextFrame;j=next
      }
    }
    last=r.id;self.postMessage({...meta,...f,journal:j,warning})
  }catch(e){self.postMessage({...meta,error:e instanceof Error?e.message:'Worker error'})}
}
