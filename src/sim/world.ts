import {scenario as content,scaleLab} from '../content/scenario'

export type Pod = {name:string; node:string|null; phase:'Pending'|'Pulling'|'Running'|'Ready'|'ImagePullBackOff'}
export type Node = {name:string; cpu:number; memory:number; disconnected:number|null; detected:boolean}
export type Deployment = {name:string; image:string; replicas:number; cpu:number; memory:number; container:string}
export type Packet = {id:number; service:string; pod:string|null; node:string|null; failure:string}
export type World = {
  tick:number; nextId:number; nodes:Node[]; deploy:Deployment|null; rs:boolean; pods:Pod[];
  service:{name:string;port:number;targetPort:number}|null; requests:number; inspected:boolean;
  beforeFault:boolean; recoveredRequest:boolean; replaced:boolean; file:string; events:{tick:number;text:string}[];
  visitedWorkers:string[]; servedAfterDetection:boolean; packet:Packet|null; servedReplicas:number; trace:string; faultTick:number|null
}
export function initial():World {
  return {tick:0,nextId:1,nodes:content.nodes.map(n=>({name:n.name,cpu:n.cpuMilli,memory:n.memoryMi,disconnected:null,detected:false})),deploy:null,rs:false,pods:[],service:null,requests:0,inspected:false,beforeFault:false,recoveredRequest:false,replaced:false,file:content.files['/workspace/deployment.yaml'],events:[{tick:0,text:'Control plane available. Both workers report Ready.'}],visitedWorkers:[],servedAfterDetection:false,packet:null,servedReplicas:0,trace:'',faultTick:null}
}
export function event(w:World,text:string) { w.events.push({tick:w.tick,text}); if(w.events.length>80)w.events.shift() }
export function endpoints(w:World) {return w.service ? w.pods.filter(p=>p.phase==='Ready' && !w.nodes.find(n=>n.name===p.node)?.detected) : []}
export function recovered(w:World) {return w.replaced && w.deploy?.name==='web' && w.deploy.replicas===3 && w.pods.length===3 && w.pods.every(p=>p.phase==='Ready' && w.nodes.some(n=>n.name===p.node && n.disconnected===null))}
export function scalingObjectives(w:World) {
  const desired=w.deploy?.replicas===4
  const ready=desired && endpoints(w).filter(p=>w.nodes.some(n=>n.name===p.node && n.disconnected===null)).length===4
  const evidence={desired,ready,traffic:ready && w.servedReplicas===4}
  return scaleLab.steps.map(step=>evidence[step.rule])
}
export function objectives(w:World) {const evidence={inspected:w.inspected,deployment:w.deploy?.name==='web',baseline:w.beforeFault,fault:w.faultTick!==null,recovery:recovered(w),verified:w.recoveredRequest && recovered(w)};return content.steps.map(s=>evidence[s.rule])}
function schedulingCandidates(w:World,d:Deployment) {
  return w.nodes.map(n=>({n,count:w.pods.filter(p=>p.node===n.name).length})).filter(({n,count})=>!n.detected&&(count+1)*d.cpu<=n.cpu&&(count+1)*d.memory<=n.memory).sort((a,b)=>a.count-b.count||a.n.name.localeCompare(b.n.name))
}

// Keep the automatic clock idle when the next tick would change only time.
export function hasWork(w:World) {
  if(w.nodes.some(n=>n.disconnected!==null && w.tick-n.disconnected<4))return true
  const d=w.deploy
  if(!d)return false
  if(!w.rs || w.pods.length!==d.replicas)return true
  return w.pods.some(p=>p.phase==='Pending' ? schedulingCandidates(w,d).length>0 :
    (p.phase==='Pulling'||p.phase==='Running') && w.nodes.some(n=>n.name===p.node&&n.disconnected===null))
}
export function step(w:World) {
  w.tick++
  const d=w.deploy
  for(const n of w.nodes) {
    if(n.disconnected===null) continue
    const age=w.tick-n.disconnected
    if(age===2){n.detected=true;event(w,n.name+' detected NotReady. Endpoints withdrawn.')}
    if(age===4){
      const lost=w.pods.filter(p=>p.node===n.name)
      if(lost.length){w.replaced=true;w.pods=w.pods.filter(p=>p.node!==n.name);event(w,'Evicted '+lost.length+' Pods from '+n.name)}
    }
  }
  if(!d)return
  if(!w.rs){w.rs=true;event(w,'Deployment controller created ReplicaSet '+d.name+'-rs');return}
  const previous=[...w.pods]
  while(w.pods.length<d.replicas) {
    const name=d.name+'-rs-'+w.nextId++
    w.pods.push({name,node:null,phase:'Pending'});event(w,'ReplicaSet created '+name)
  }
  while(w.pods.length>d.replicas){const p=w.pods.pop()!;event(w,'ReplicaSet removed '+p.name)}
  for(const p of previous.filter(p=>w.pods.includes(p))) {
    if(p.phase==='Pending'){
      const candidates=schedulingCandidates(w,d)
      if(!candidates.length)continue
      p.node=candidates[0].n.name;p.phase='Pulling';event(w,'Scheduled '+p.name+' on '+p.node)
    }else if(w.nodes.find(n=>n.name===p.node)?.disconnected===null){
      if(p.phase==='Pulling'){
        p.phase=d.image==='nginx:1.27'?'Running':'ImagePullBackOff';event(w,p.name+' '+p.phase)
      }else if(p.phase==='Running'){p.phase='Ready';event(w,p.name+' passed readiness check')}
    }
  }
}
