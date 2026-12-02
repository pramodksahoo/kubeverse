import {useState} from 'react'
import {Link,useNavigate} from 'react-router-dom'
import {ArrowUpRight,Box,Compass,Flag,FlaskConical,Layers3,MapPin,Network,Orbit,Play,Search,Timer,Trophy,Waypoints} from 'lucide-react'
import City from '../render/City'
import {scaleLab,packetLab} from '../content/scenario'
export const packetMission='/world/kubernetes/mission/'+packetLab.id
export const scaleMission='/world/kubernetes/mission/'+scaleLab.id
export const mission='/world/kubernetes/mission/living-cluster'
export const sandbox='/world/kubernetes/sandbox'
const routes=[{name:'Living cluster',tag:'GUIDED MISSION',text:'Deploy a workload and restore traffic after a worker outage.',to:mission,icon:Flag,meta:'10 min',className:'green'},{name:scaleLab.title,tag:'SCALING LAB',text:scaleLab.summary,to:scaleMission,icon:Layers3,meta:scaleLab.durationMinutes+' min',className:'green'},{name:packetLab.title,tag:'NETWORKING LAB',text:packetLab.summary,to:packetMission,icon:Network,meta:packetLab.durationMinutes+' min',className:'blue'},{name:'Cluster sandbox',tag:'FREE EXPLORATION',text:'Experiment with replicas, capacity, and failure on your own terms.',to:sandbox,icon:FlaskConical,meta:'Open ended',className:'blue'},{name:'Readiness check',tag:'PRACTICE ASSESSMENT',text:'Test your understanding of how a Service chooses a backend.',to:'/practice',icon:Trophy,meta:'1 question',className:'orange'}]
export function Operations({filter=''}:{filter?:string}){
  const visible=routes.filter(c=>(c.name+' '+c.tag+' '+c.text).toLowerCase().includes(filter.toLowerCase()))
  return <div className="operations">{visible.map(c=><Link to={c.to} className={'op '+c.className} key={c.name}><div className="op-head"><span className="icon-tile"><c.icon size={24}/></span><ArrowUpRight size={18}/></div><small>{c.tag}</small><h3>{c.name}</h3><p>{c.text}</p><span className="op-meta"><Timer size={14}/>{c.meta}</span></Link>)}{!visible.length&&<p>No operations match your search.</p>}</div>
}
export default function Atlas(){
  const nav=useNavigate()
  return <main className="page"><div className="section-heading"><div><div className="crumb"><Compass size={15}/> EXPLORATION</div><h1>World atlas</h1><p>Explore infrastructure through hands-on simulations.</p></div><span className="atlas-count"><i/> 1 world online</span></div>
  <section className="hero"><div className="hero-copy"><span className="world-label"><MapPin size={14}/> WORLD 01</span><h2>Kubernetes<br/>City</h2><p>Bring a cluster to life. Schedule Pods across worker islands, route traffic, and recover from failure.</p><Link className="primary" to={mission}><Play size={16} fill="currentColor"/> Enter world</Link></div><div className="atlas-art"><City nodes={[{name:'worker-01',online:true,pods:0},{name:'worker-02',online:true,pods:0}]} service={false} onSelect={name=>nav(mission,{state:{selected:name}})}/></div><div className="hero-foot"><span><Layers3 size={14}/> Kubernetes</span><span><Network size={14}/> 2 worker nodes</span><span><Box size={14}/> Cluster simulation</span></div></section>
  <div className="subheading"><div><span className="crumb"><Waypoints size={14}/> FIELD OPERATIONS</span><h2>Choose your operation</h2></div><Link to="/missions">Mission index <ArrowUpRight size={15}/></Link></div><Operations/></main>
}
export function Missions(){const [filter,set]=useState('');return <main className="page"><div className="section-heading"><div><div className="crumb"><Orbit size={16}/> KUBERNETES CITY</div><h1>Mission index</h1><p>Choose a guided mission, a sandbox, or a practice assessment.</p></div></div><label className="search"><Search size={18}/><input aria-label="Search operations" placeholder="Search operations" value={filter} onChange={e=>set(e.target.value)}/></label><Operations filter={filter}/></main>}
