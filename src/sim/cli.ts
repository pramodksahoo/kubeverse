import { parseDocument, visit, isAlias } from 'yaml'
import { z } from 'zod'
import { endpoints, event, recovered, type World, type Deployment } from './world'

const nameSchema=z.string().max(40).regex(/^[a-z](?:[a-z0-9-]*[a-z0-9])?$/)
const imageSchema=z.string().max(120).regex(/^[\w./:-]+$/)
const labels=z.strictObject({app:nameSchema})
const container=z.strictObject({name:nameSchema,image:imageSchema,ports:z.array(z.strictObject({containerPort:z.literal(80)})).max(1).optional(),resources:z.strictObject({requests:z.strictObject({cpu:z.string().regex(/^[1-9]\d{0,4}m$/),memory:z.string().regex(/^[1-9]\d{0,4}Mi$/)})}).optional()})
const manifest=z.strictObject({apiVersion:z.literal('apps/v1'),kind:z.literal('Deployment'),metadata:z.strictObject({name:nameSchema,namespace:z.literal('default').optional()}),spec:z.strictObject({replicas:z.number().int().min(0).max(20).default(1),selector:z.strictObject({matchLabels:labels}),template:z.strictObject({metadata:z.strictObject({labels}),spec:z.strictObject({containers:z.array(container).length(1)})})})})
export const examples=['kubectl get nodes','kubectl create deployment web --image=nginx:1.27 --replicas=3','kubectl get pods -o wide','kubectl expose deployment web --port=80 --target-port=80','curl http://web','kubectl scale deployment web --replicas=3','kubectl describe node worker-01','kubectl apply -f deployment.yaml','kubectl get endpointslices','kubectl get events','cat deployment.yaml','help']
function fail(message:string):never {throw new Error(message)}
function requireFile(path:string){if(!['deployment.yaml','/workspace/deployment.yaml'].includes(path))fail('Unknown virtual file: '+path)}
function readManifest(text:string):Deployment {
  const doc=parseDocument(text,{schema:'core',uniqueKeys:true})
  if(doc.errors.length||doc.warnings.length)fail(String(doc.errors[0]??doc.warnings[0]))
  visit(doc,(_,node)=>{if(isAlias(node))fail('Aliases are unavailable')})
  const parsed=manifest.safeParse(doc.toJS({maxAliasCount:0}))
  if(!parsed.success)fail('Invalid Deployment: '+parsed.error.issues.map(i=>i.path.join('.')+' '+i.message).join(', ').slice(0,450))
  const {metadata,spec}=parsed.data
  const c=spec.template.spec.containers[0]
  if(spec.selector.matchLabels.app!==metadata.name||spec.template.metadata.labels.app!==metadata.name)fail('This profile requires app labels matching the Deployment name')
  return {name:metadata.name,replicas:spec.replicas,image:c.image,container:c.name,cpu:parseInt(c.resources?.requests.cpu??'200'),memory:parseInt(c.resources?.requests.memory??'128')}
}
function setDeployment(w:World,d:Deployment,create:boolean){
  if(w.deploy && (create || w.deploy.name!==d.name))fail('A Deployment already exists. This mission supports one workload.')
  if(w.deploy && ['image','container','cpu','memory'].some(k=>w.deploy![k as keyof Deployment]!==d[k as keyof Deployment]))fail('Template changes require rollout support, unavailable in this profile')
  w.deploy=d;event(w,'API accepted desired state for '+d.name)
  return 'deployment.apps/'+d.name+(create?' created':' configured')
}
const resources:Record<string,string>={node:'nodes',nodes:'nodes',pod:'pods',pods:'pods',deployment:'deployments',deploy:'deployments',deployments:'deployments',rs:'replicasets',replicasets:'replicasets',svc:'services',service:'services',services:'services',endpointslices:'endpointslices',events:'events'}
export function rows(w:World,resource:string):string[][] {
  const d=w.deploy
  switch(resources[resource]){
    case 'nodes':return [['NAME','STATUS','CPU(m)','MEM(Mi)'],...w.nodes.map(n=>[n.name,n.detected?'NotReady':'Ready',String(n.cpu),String(n.memory)])]
    case 'pods':return [['NAME','READY','STATUS','NODE'],...w.pods.map(p=>[p.name,p.phase==='Ready'&&!w.nodes.find(n=>n.name===p.node)?.detected?'1/1':'0/1',p.phase==='Ready'?'Running':p.phase,p.node??'<none>'])]
    case 'deployments':return [['NAME','READY','IMAGE'],...(d?[[d.name,w.pods.filter(p=>p.phase==='Ready'&&!w.nodes.find(n=>n.name===p.node)?.detected).length+'/'+d.replicas,d.image]]:[])]
    case 'replicasets':return [['NAME','DESIRED','CURRENT'],...(d&&w.rs?[[d.name+'-rs',String(d.replicas),String(w.pods.length)]]:[])]
    case 'services':return [['NAME','PORT','TARGET','SELECTOR'],...(w.service?[[w.service.name,String(w.service.port),String(w.service.targetPort),'app='+d?.name]]:[])]
    case 'endpointslices':return [['NAME','READY BACKENDS'],...(w.service?[[w.service.name+'-slice', endpoints(w).map(p=>p.name).join(', ')||'<none>']]:[])]
    case 'events':return [['TICK','EVENT'],...w.events.map(e=>[String(e.tick),e.text])]
    default:return fail('Unsupported resource '+resource)
  }
}
function numericFlag(flags:Map<string,string>,key:string,limit:number,min:number,defaultValue?:number){
  const value=flags.get(key)
  if(value===undefined && defaultValue!==undefined)return defaultValue
  if(!value || !/^\d+$/.test(value)||+value<min||+value>limit)fail(key+' requires an integer from '+min+' to '+limit)
  return +value
}
export function command(w:World,input:string):string {
  if(input.length>512 || /[\x00-\x1f\x7f;$|&`<>]/u.test(input))fail('Unsupported command syntax')
  const segments=input.trim().match(/(?:[^\s"'\\]+|"[^"]*"|'[^']*')+|\s+/g)??[]
  if(segments.join('')!==input.trim())fail('Unclosed quote or unsupported escape')
  const args=segments.filter(s=>s.trim()).map(s=>s.replace(/["']/g,''))
  if(args[0]==='help'&&args.length===1)return examples.join('\n')
  if(args[0]==='pwd'&&args.length===1)return '/workspace'
  if(args[0]==='ls'&&args.length===1)return 'deployment.yaml'
  if(args[0]==='cat'&&args.length===2){requireFile(args[1]);return w.file}
  if(args[0]==='curl'&&args.length===2){
    const svc=w.service
    if(!svc || args[1]!=='http://'+svc.name+(svc.port===80?'':':'+svc.port))fail('Virtual host or port unavailable')
    const backends=endpoints(w)
    const p=backends[w.requests%Math.max(1,backends.length)]
    w.requests++
    const path = 'Client → '+svc.name+(p?' → '+p.name+' on '+p.node:'')
    const reason = !p ? 'no ready endpoints'
      : w.nodes.find(n=>n.name===p.node)?.disconnected !== null ? 'worker offline'
      : svc.targetPort !== 80 ? 'no listener on target port '+svc.targetPort : ''
    w.packet={id:w.requests,service:svc.name,pod:p?.name??null,node:p?.node??null,failure:reason}
    w.trace = 'Tick '+w.tick+' · '+path+' · '+(reason || 'HTTP 200 OK')
    if(reason){event(w,'Request failed: '+w.trace);return fail('Request failed: '+w.trace)}
    if(p.node&&!w.visitedWorkers.includes(p.node))w.visitedWorkers.push(p.node)
    if(p.node==='worker-02' && w.nodes[0].detected)w.servedAfterDetection=true
    w.servedReplicas=backends.length
    if(w.faultTick===null && w.deploy?.name==='web' && svc.name==='web' && backends.length===3)w.beforeFault=true
    if(recovered(w) && svc.name==='web')w.recoveredRequest=true
    event(w,'Packet delivered: '+w.trace)
    return w.trace
  }
  if(args.shift()!=='kubectl')fail('Unknown virtual command. Enter help.')
  const verb=args.shift()
  const flags=new Map<string,string>(), pos:string[]=[]
  const allowed:Record<string,string[]>={create:['--image','--replicas'],expose:['--port','--target-port','--name'],scale:['--replicas'],get:['-o'],apply:['-f'],logs:[],describe:[]}
  if(!verb||!Object.hasOwn(allowed,verb))fail('Unsupported kubectl operation')
  while(args.length){
    const token=args.shift()!
    if(!token.startsWith('-')){pos.push(token);continue}
    const [key,...rest]=token.split('=')
    if(!allowed[verb].includes(key)||flags.has(key))fail('Unsupported or repeated flag '+key)
    const value=rest.length?rest.join('='):args.shift()
    if(!value||value.startsWith('-'))fail('Missing value for '+key)
    flags.set(key,value)
  }
  const [kind,name]=pos
  if(verb==='apply'&&pos.length===0){requireFile(flags.get('-f')??'');return setDeployment(w,readManifest(w.file),false)}
  if(verb==='get'&&pos.length>=1&&pos.length<=2){
    if(flags.has('-o') && (flags.get('-o')!=='wide'||resources[kind]!=='pods'))fail('Only get pods -o wide is supported')
    const [header,...all]=rows(w,kind)
    const data=name?all.filter(r=>r[0]===name):all
    if(name && !data.length)fail('Resource not found: '+name)
    if(resources[kind]==='nodes')w.inspected=true
    return [header,...data].map(row=>row.join('    ')).join('\n')
  }
  if(verb==='describe'&&pos.length===2){
    const [header,...data]=rows(w,kind);const row=data.find(r=>r[0]===name)
    if(!row)fail('Resource not found: '+name)
    const owner=resources[kind]==='pods'?'\nOwner: ReplicaSet/'+w.deploy?.name+'-rs':''
    return header.map((h,i)=>h+': '+row[i]).join('\n')+owner
  }
  if(verb==='logs'&&pos.length===1){
    const p=w.pods.find(p=>p.name===kind)
    if(!p||!['Ready','Running'].includes(p.phase)||w.nodes.find(n=>n.name===p.node)?.disconnected!==null)fail('Container logs unavailable')
    return p.name+' · '+w.deploy?.container+' started, listening on port 80 (simulated)'
  }
  if(kind!=='deployment'||pos.length!==2||!nameSchema.safeParse(name).success)fail('Unsupported arguments. Enter help.')
  if(verb==='create'){
    const image=flags.get('--image')
    if(!imageSchema.safeParse(image).success)fail('A valid --image is required')
    return setDeployment(w,{name,image:image!,container:image!.split('/').pop()!.split(':')[0],replicas:numericFlag(flags,'--replicas',20,0,1),cpu:200,memory:128},true)
  }
  if(w.deploy?.name!==name)fail('Deployment not found: '+name)
  if(verb==='scale'){w.deploy.replicas=numericFlag(flags,'--replicas',20,0);event(w,'Desired replicas set to '+w.deploy.replicas);return 'deployment.apps/'+name+' scaled'}
  if(verb==='expose'){
    if(w.service)fail('A Service already exists')
    const port=numericFlag(flags,'--port',65535,1)
    const svcName=flags.get('--name')??name
    if(!nameSchema.safeParse(svcName).success)fail('Invalid Service name')
    w.service={name:svcName,port,targetPort:numericFlag(flags,'--target-port',65535,1,port)}
    event(w,'Service '+svcName+' selects app='+name);return 'service/'+svcName+' exposed'
  }
  return fail('Unsupported arguments')
}
