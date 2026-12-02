import { useEffect } from 'react'
import { create } from 'zustand'
import {blank,frame,type Frame,type Journal,type Op,type Mode,modes} from './sim/kernel'
export const key='kubeverse:v1:session'
type Memory={version:1;session:string;missions:Record<string,Journal>;exam?:{answer:number;submitted:boolean}}
let memory:Memory={version:1,session:crypto.randomUUID(),missions:{}}
let warning='',protectedRecord=false
try{
  const raw=sessionStorage.getItem(key)
  if(raw){
    if(raw.length>1900000)throw Error()
    const s=JSON.parse(raw)
    if(s.version!==1 || typeof s.session!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s.session)||!s.missions||typeof s.missions!=='object'||Array.isArray(s.missions))throw Error()
    memory={...memory,session:s.session,missions:Object.fromEntries(modes.options.filter(k=>Object.hasOwn(s.missions,k)).map(k=>[k,s.missions[k]])),exam:s.exam&&Number.isInteger(s.exam.answer)&&s.exam.answer>=0&&s.exam.answer<=2&&typeof s.exam.submitted==='boolean'?s.exam:undefined}
  }
}catch{warning='Session storage could not be restored. Reset the session to replace the saved record.';protectedRecord=true}
function persist(){
  if(protectedRecord)return
  try{
    const snapshot=JSON.stringify(memory)
    if(snapshot.length>1900000){
      warning='Session snapshot exceeds the restore limit. Refresh will resume the last saved operation.'
      return
    }
    sessionStorage.setItem(key,snapshot)
    warning=''
  }catch{warning='Session storage unavailable. Refresh could lose this work.'}
}
export function resetSession(){try{sessionStorage.removeItem(key)}catch{/* memory-only session */}memory={version:1,session:crypto.randomUUID(),missions:{}};location.reload()}
export const getWarning=()=>warning
export const getExam=()=>memory.exam
export function saveExam(answer:number,submitted:boolean){memory.exam={answer,submitted};persist()}
type Projection=Frame & {journal:Journal;ready:boolean;notice:string}
export const useWorld=create<Projection>(()=>({...frame(),journal:blank(),ready:false,notice:warning}))
let send:(message:{kind:'act';op:Op}|{kind:'seek';cursor:number}|{kind:'reset'})=>void=()=>{}
export const act=(op:Op)=>send({kind:'act',op})
export const seek=(cursor:number)=>send({kind:'seek',cursor})
export const reset=()=>send({kind:'reset'})
export function useConnection(mode:Mode){
  useEffect(()=>{
    const worker=new Worker(new URL('./sim/worker.ts',import.meta.url),{type:'module'}),epoch=crypto.randomUUID()
    let id=0,valid=true,preserve=false
    useWorld.setState({...frame(),journal:blank(),ready:false,notice:warning})
    const post=(message:object)=>worker.postMessage({...message,protocol:1,epoch,session:memory.session,id:++id})
    send=message=>{
      const {journal}=useWorld.getState()
      if(message.kind==='act'&&journal.cursor<journal.ops.length&&!confirm('Replace the later timeline with this branch?'))return
      if(message.kind==='reset')preserve=false
      post(message)
    }
    worker.onmessage=({data})=>{
      if(!valid||data.epoch!==epoch||data.session!==memory.session)return
      if(data.error){useWorld.setState({notice:data.error});return}
      if(data.warning)preserve=true
      if(!preserve){memory.missions[mode]=data.journal;persist()}
      useWorld.setState({world:data.world,lines:data.lines,journal:data.journal,ready:true,notice:data.warning||warning})
    }
    worker.onerror=()=>useWorld.setState({ready:false,notice:'Simulation worker stopped. Reload to recover the last saved operation.'})
    post({kind:'init',mode,snapshot:memory.missions[mode]??null})
    return ()=>{valid=false;worker.terminate();send=()=>{}}
  },[mode])
}
