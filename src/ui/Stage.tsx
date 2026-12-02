import {lazy,Suspense,useEffect,useState,useRef} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {Box,Check,ChevronLeft,Clock3,Code2,FileCode,Flag,Layers3,List,Pause,Play,Radio,RotateCcw,SkipForward,SquareTerminal,TriangleAlert,Waypoints,X} from 'lucide-react'
import City from '../render/City'
import {act,reset,seek,useConnection,useWorld} from '../session'
import {objectives, scalingObjectives, hasWork, type World} from '../sim/world'
import type {Mode} from '../sim/kernel'
import {scenario,scaleLab,packetLab} from '../content/scenario'
import {rows} from '../sim/cli'
const Scene=lazy(()=>import('../render/Scene3D')),Terminal=lazy(()=>import('./Terminal')),Editor=lazy(()=>import('./Editor'))
const panels=[['Terminal',SquareTerminal],['Files',FileCode],['Events',Radio],['Objectives',Flag],['Resources',Layers3]] as const
function details(w:World,name:string){
 if(name==='control-plane')return 'API server accepts desired state. The Deployment and ReplicaSet controllers reconcile it, and the scheduler assigns Pending Pods to workers.'
 if(name==='service')return rows(w,'endpointslices').map(r=>r.join('  ')).join('\n')
 const n=w.nodes.find(n=>n.name===name)
 if(!n)return 'Select a cluster entity.'
 return [n.name,(n.disconnected===null?'Online':'Offline')+' · reported '+(n.detected?'NotReady':'Ready'),n.cpu+'m CPU · '+n.memory+' MiB allocatable',...w.pods.filter(p=>p.node===n.name).map(p=>p.name+' · '+p.phase)].join('\n')
}
export default function Stage({mode}:{mode:Mode}){
 useConnection(mode);const {world:w,journal,ready,notice}=useWorld(),location=useLocation()
 const [panel,setPanel]=useState(''),[selected,select]=useState<string>(location.state?.selected??''),[play,setPlay]=useState(true),[three,setThree]=useState(false),[suggestion,hint]=useState(''),[fallback,setFallback]=useState(''),[lens,setLens]=useState(false)
 const trigger=useRef<HTMLElement|null>(null)
 const scaling=mode==='scale-out'
 const lab=mode==='packet-patrol'?packetLab:scaling?scaleLab:scenario
 const steps=lab.steps
 const goals=steps.map(s=>s.title),hints=steps.map(s=>s.command),directions=steps.map(s=>s.instruction)
 const patrol={delivery:w.visitedWorkers.length>0,rotation:w.visitedWorkers.length===2,survivor:w.servedAfterDetection}
 const done=mode==='packet-patrol'?packetLab.steps.map(s=>patrol[s.rule]):scaling?scalingObjectives(w):objectives(w),next=done.findIndex(v=>!v),score=done.filter(Boolean).length
 const nodes=w.nodes.map(n=>({name:n.name,online:n.disconnected===null,pods:w.pods.filter(p=>p.node===n.name).length,podNames:w.pods.filter(p=>p.node===n.name).map(p=>p.name)}))
 const running=play && ready && hasWork(w) && journal.cursor===journal.ops.length && journal.cursor<2000 && !notice.includes('budget')
 useEffect(()=>{
   if(!running)return
   const timer=setInterval(()=>{if(!document.hidden)act({type:'step'})},850)
   return ()=>clearInterval(timer)
 },[running])
 const close=()=>{setPanel('');select('');trigger.current?.focus()}
 const open=(p:string)=>{trigger.current=document.activeElement as HTMLElement;select('');setPanel(panel===p?'':p)}
 useEffect(()=>{function key(e:KeyboardEvent){if(e.key==='Escape'){setPanel('');select('');trigger.current?.focus()}if(e.code==='Space'&&e.target===document.body){e.preventDefault();setPlay(p=>!p)}}window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[])
 const inspect=(name:string)=>{trigger.current=document.activeElement as HTMLElement;select(name);setPanel('Inspector')}
 const guided=mode!=='sandbox'
 return <main className="page stage"><Link className="back" to="/"><ChevronLeft size={16}/> World atlas</Link><div className="stage-title"><div><div className="crumb"><Waypoints size={14}/> KUBERNETES CITY</div><h1>{guided?lab.title:'Cluster sandbox'}</h1></div><span className="atlas-count"><i/>{guided?score+'/'+done.length+' objectives':'Free exploration'}</span></div>
 {notice&&<p role="alert" className="warning">{notice}</p>}
 <section className="sim"><div className="sim-head"><span className="world-label"><Box size={14}/> CLUSTER VIEW</span><div><button aria-pressed={lens} onClick={()=>setLens(!lens)}><Waypoints size={14}/> Trace</button><button aria-pressed={three} onClick={()=>{setThree(!three);setFallback('')}}><Layers3 size={15}/>{three?'2.5D view':'3D view'}</button></div></div>
 <div className="scene"><Suspense fallback={<p>Loading renderer…</p>}>{three?<Scene nodes={nodes} onSelect={inspect} onFallback={()=>{setThree(false);setFallback('WebGL unavailable. Isometric view active.')}}/>:<City nodes={nodes} onSelect={inspect} service={!!w.service} packet={w.packet}/>}</Suspense></div>
 {w.deploy&&<div className="cluster-hud"><strong>{w.deploy.name}</strong><span>{w.deploy.replicas} desired · {w.pods.length} created · {w.pods.filter(p=>p.phase==='Ready'&&!w.nodes.find(n=>n.name===p.node)?.detected).length} ready</span><span>{!play?'Clock paused':running?'Reconciling':'Clock idle'}</span></div>}
 {w.service&&<div className="packet-console"><button onClick={()=>act({type:'command',input:'curl http://'+w.service!.name+(w.service!.port===80?'':':'+w.service!.port)})} disabled={!ready}>Send packet</button>
 {w.packet?<div key={w.packet.id} className={'packet-hops'+(w.packet.failure?' failed':'')} aria-label="Last packet route"><span>Client</span><i/><span>{w.packet.service}</span><i/><span>{w.packet.pod??'No endpoint'}</span><b>{w.packet.failure||'Delivered'}</b></div>:<span>Probe Service {w.service.name}</span>}</div>}
 {fallback&&<p>{fallback}</p>}{lens&&<p className="trace">{w.trace||'Send a virtual request to record its path.'}</p>}
 <div className="sim-foot"><div><Clock3 size={16}/><span>Tick {w.tick}</span><button disabled={!ready} onClick={()=>{if(!play&&journal.cursor<journal.ops.length){if(!confirm('Play from here and replace the later timeline?'))return;act({type:'step'})}setPlay(!play)}}>{play?<Pause size={15}/>:<Play size={15}/>} {play?'Pause':'Play'}</button><button disabled={!ready} onClick={()=>{setPlay(false);act({type:'step'})}}><SkipForward size={15}/> Step</button></div><button disabled={!ready||w.faultTick!==null} onClick={()=>{if(confirm('Disconnect worker-01? The control plane will detect the outage after two ticks.'))act({type:'disconnect'})}}><TriangleAlert size={15}/> Disconnect worker-01</button></div></section>
 <div className="timeline"><label htmlFor="timeline">Timeline</label><input id="timeline" type="range" min="0" max={journal.ops.length} value={journal.cursor} onChange={e=>{setPlay(false);seek(+e.target.value)}}/><span>{journal.cursor} / {journal.ops.length}</span></div>
 <div className="drawers">{panels.filter(([name])=>guided||name!=='Objectives').map(([name,Icon])=><button key={name} className={panel===name?'active':''} onClick={()=>{hint('');open(name)}}><Icon size={16}/>{name}</button>)}<button onClick={()=>{if(confirm('Reset this world and its timeline?')){setPlay(false);reset()}}}><RotateCcw size={15}/> Reset</button></div>
 {(panel||selected)&&<section className="panel drawer"><div className="drawer-title"><h2>{selected?'Inspector':panel}</h2><button aria-label="Close drawer" onClick={close}><X size={18}/></button></div><Suspense fallback={<p>Opening workspace…</p>}>{panel==='Terminal'&&<Terminal suggestion={suggestion}/ >}{panel==='Files'&&<Editor/>}</Suspense>
 {selected&&<pre>{details(w,selected)}</pre>}{panel==='Events'&&<ol className="events">{w.events.slice().reverse().map((e,i)=><li key={i}><code>T{e.tick}</code>{e.text}</li>)}</ol>}{panel==='Objectives'&&<ol>{goals.map((g,i)=><li key={g}>{done[i]?'Complete':'Open'} · {g}</li>)}</ol>}
 {panel==='Resources'&&<>{['nodes','deployments','replicasets','pods','services','endpointslices'].map(k=><div key={k}><h3>{k}</h3><pre>{rows(w,k).map(r=>r.join('    ')).join('\n')}</pre></div>)}{mode==='sandbox'&&<button onClick={()=>act({type:'capacity'})}>Limit worker-02 to 400m CPU</button>}</>}</section>}
 {guided&&<div className="brief"><div className="icon-tile">{next<0?<Check/>:<Flag/>}</div><div><small>{next<0?'DEBRIEF':'CURRENT OBJECTIVE'}</small><h2>{next<0?'Mission complete':goals[next]}</h2><p>{next<0?'debrief' in lab?lab.debrief:'The surviving worker now serves three ready replicas. The event log records detection, eviction, scheduling, and restored traffic.':directions[next]}</p>{next>=0&&hints[next]&&<button onClick={()=>{hint(mode==='mission'&&next===2&&w.service?'curl http://web':hints[next]??'');setPanel('');select('');setTimeout(()=>setPanel('Terminal'),0)}}><Code2 size={15}/> Insert suggested command</button>}</div></div>}
 {!guided&&!panel&&<p className="back"><List size={16}/> Open Resources to adjust worker capacity before scheduling.</p>}</main>
}
