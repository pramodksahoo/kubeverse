import { useId, useSyncExternalStore, type ReactNode } from "react"

import type {Packet} from '../sim/world'

interface NodeView {
  podNames?: string[]
  name: string
  online: boolean
  pods: number
}

interface CityProps {
  nodes: NodeView[]
  onSelect: (name: string) => void
  packet?: Packet|null
  service: boolean
}

type Point = [number, number]
type Face = [string, string, string]
const project = (x: number, z: number, h = 0): Point => [(x - z) * .87, (x + z) * .435 - h]
const outline = (points: Point[]) => points.map(p => p.join(",")).join(" ")
const turf: Point[] = [[-95,-58],[-77,-79],[-31,-83],[-4,-76],[37,-84],[79,-66],[91,-39],[86,-15],[98,11],[81,43],[56,49],[39,72],[6,78],[-20,66],[-55,69],[-79,50],[-90,20],[-84,-12]]
const sandstone = ["#4b5b55","#52645b","#697261","#52685c","#687664","#65715e","#53665b"]
const cliff = ["#263c40","#334748","#3f4e49","#384b48","#3e574f","#43554d","#354d47"]

function Slab({x=0,z=0,h=0,w,d,lift,colors}: {x?:number,z?:number,h?:number,w:number,d:number,lift:number,colors:Face}) {
  const ring = [[x,z],[x+w,z],[x+w,z+d],[x,z+d]]
  const base = ring.map(([u,v]) => project(u,v,h))
  const top = ring.map(([u,v]) => project(u,v,h+lift))
  return <g>
    <polygon points={outline([base[1],base[2],top[2],top[1]])} fill={colors[1]}/>
    <polygon points={outline([base[2],base[3],top[3],top[2]])} fill={colors[2]}/>
    <polygon points={outline(top)} fill={colors[0]}/>
  </g>
}

function Terrain({scale=1}: {scale?:number}) {
  const rows = [
    turf.map(([x,z],i) => project(x*scale*.82,z*scale*.82,-39-(i*11%10))),
    turf.map(([x,z],i) => project(x*scale*.98,z*scale*.98,-21-(i*7%10))),
    turf.map(([x,z],i) => project(x*scale,z*scale,-9-(i*3%5))),
    turf.map(([x,z]) => project(x*scale,z*scale))
  ]
  const top = rows[3]
  return <g>
    {rows.slice(1).map((row, layer) => row.map((p,i) => {
      const k=(i+1)%row.length
      return <polygon key={layer+"-"+i} points={outline([rows[layer][i],rows[layer][k],row[k],p])} fill={layer===2 ? ["#447357","#43694b","#527853"][i%3] : (layer===0?cliff:sandstone)[i%7]}/>
    }))}
    <polygon points={outline(top)} fill="#86aa6b"/>
    <polygon points={outline(top.map(([x,y])=>[x*.97,y*.97]))} fill="#90b97a"/>
    {turf.map(([x,z],i)=>{
      const next=turf[(i+1)%turf.length]
      const p=(u:number,v:number)=>project(u*scale,v*scale)
      return <polygon key={i} points={outline([p(x*.96,z*.96),p(next[0]*.96,next[1]*.96),p(x*.6,z*.59)])} fill={["#7ea96d","#8eb77b","#9cbd7c","#84ac70"][i%4]}/>
    })}
    {Array.from({length:20},(_,i)=>{
      const [x,y]=project(((i*167)%132-66)*scale,((i*53)%93-46)*scale)
      return <path key={i} d={`M${x} ${y}l4 -1m-2 2l3 -1`} fill="none" stroke="#60875d" strokeWidth=".85"/>
    })}
  </g>
}

function Pine({x,y,s=1}: {x:number,y:number,s?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="4" cy="0" rx="9" ry="3" fill="#527b58" opacity=".55"/>
    <path d="M-1.7 0v-12h3.4V0z" fill="#675e4d"/>
    {[[-4,12],[-12,9],[-19,6.5]].map(([y0,r])=><g key={y0}>
      <path d={`M0 ${y0-18}L${-r} ${y0-2} 0 ${y0+2}z`} fill="#347661"/>
      <path d={`M0 ${y0-18}L${r} ${y0-2} 0 ${y0+2}z`} fill="#205846"/>
      <path d={`M0 ${y0-18}L${-r} ${y0-2} ${-r*.36} ${y0-5}z`} fill="#4b8f70"/>
    </g>)}
  </g>
}

function Rock({x,y,s=1}: {x:number,y:number,s?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="m-7 1 3-7 7-2 6 6-2 4-8 1z" fill="#8f9c8c"/>
    <path d="m-7 1 4-4 6-5-1 8-4 3z" fill="#abb1a1"/><path d="m2 0 7-2-2 4-9 1z" fill="#687c70"/>
  </g>
}

function Woods({front=false}: {front?:boolean}) {
  const trees = front ? [[-79,6,.68],[-68,12,.76],[-83,17,.57],[81,3,.61],[92,-4,.77],[65,17,.56]] :
    [[-63,-20,1.04],[-77,-12,.87],[-51,-20,.76],[39,-35,.77],[55,-26,1.03],[69,-19,.77],[30,-32,.52]]
  return <>{trees.map(([x,y,s],i)=><Pine key={i} x={x} y={y} s={s}/>)}<Rock x={front?56:-36} y={front?36:-30} s={.88}/><Rock x={front?64:-28} y={front?35:-29} s={.5}/></>
}

function Building({x,y,s=1,offline=false}: {x:number,y:number,s?:number,offline?:boolean}) {
  const cap: Face=offline ? ["#929288","#5f665e","#69746a"] : ["#6dcfb3","#24827b","#439f8c"]
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Slab x={-17} z={-12} w={34} d={24} lift={2} colors={["#819686","#627268","#51675d"]}/>
    <Slab x={-15} z={-10} h={2} w={30} d={20} lift={17} colors={["#c1d5be","#70978c","#9cbdab"]}/>
    {[-12,-5,2,9].map(u=><polygon key={u} points={outline([project(u,10,8),project(u+4,10,8),project(u+4,10,14),project(u,10,14)])} fill={offline?"#5f6664":"#345f61"}/>)}
    <Slab x={-17} z={-12} h={19} w={34} d={24} lift={3} colors={cap}/>
    {[-12,-6,0,6,12].map(u=><line key={u} x1={project(u,-12,22)[0]} y1={project(u,-12,22)[1]} x2={project(u,12,22)[0]} y2={project(u,12,22)[1]} stroke={offline?"#787e75":"#4cac97"} strokeWidth="1.1"/>)}
    <Slab x={-10} z={-5} h={22} w={7} d={6} lift={3} colors={["#96beb0","#5e8d7f","#71988b"]}/>
  </g>
}

function Tower() {
  return <g>
    <Slab x={-27} z={-25} w={54} d={50} lift={4} colors={["#9bad99","#6a8079","#789287"]}/>
    <Slab x={-19} z={-17} h={4} w={38} d={34} lift={26} colors={["#b8d2bf","#507970","#80a99a"]}/>
    <Slab x={-22} z={-20} h={30} w={44} d={40} lift={4} colors={["#a2e2c6","#418c83","#63b1a0"]}/>
    <Slab x={-14} z={-13} h={34} w={28} d={26} lift={22} colors={["#71b4aa","#366e72","#64a29c"]}/>
    {[-11,-3,5].map(x=><polygon key={x} points={outline([project(x,13,39),project(x+5,13,39),project(x+5,13,51),project(x,13,51)])} fill="#b1edda"/>)}
    <Slab x={-19} z={-17} h={56} w={38} d={34} lift={4} colors={["#a5ddc2","#398e80","#66b69c"]}/>
    <Slab x={-6} z={-5} h={60} w={12} d={10} lift={6} colors={["#7dbaa4","#507e74","#639c8a"]}/>
    <path d="M0-66v-14m0 2 10 2-10 4" stroke="#e4dac0" fill="#e4b477" strokeWidth="1.4"/>
  </g>
}

function Waterfall() {
  return <g pointerEvents="none">
    <path d="m-39 26 8 4 13 -2 11 8-2 14-2 27-7 9-4 -1 4-21-1-23-7 -6-8 2-12 -6z" fill="#64ab9e"/>
    <path d="m-19 39 7 3-3 35-5 8 2-22z" fill="#83ccbb"/>
    <path d="m-15 44-2 22-4 14" fill="none" stroke="#c1e7d8" strokeWidth="1.4"/>
    <path d="m-30 87 11-4 13 1 4 3-11 4-14-1z" fill="#70ab9b" opacity=".55"/>
    <path d="m-36 88 15 5 17-2m-37 2 14 4 10-1" fill="none" stroke="#589787" opacity=".6"/>
  </g>
}

const pads=[[-41,8],[-9,23],[28,12],[57,0]]

function Worker({node}: {node:NodeView}) {
  return <>
    <Terrain/>{node.name.endsWith("01") && <Waterfall/>}<Woods/>
    <path d="m-84 -3 16 -8 100 50-10 5z" fill="#aeb496"/>
    {pads.map(([x,y],i)=><g key={i} transform={`translate(${x} ${y})`}>
      <Slab x={-11} z={-8} w={22} d={16} lift={1.5} colors={["#739581","#5d7768","#667f70"]}/>
    </g>)}
    <Building x={-17} y={-9} s={1.3} offline={!node.online}/>
    <g transform="translate(10 -18)">
      <Slab x={-8} z={-6} w={16} d={12} lift={8} colors={["#9cb5a0","#617d71","#7e9685"]}/>
      <path d="M0-8v-17m-3 6h6" stroke="#72887e" strokeWidth="2"/><circle cy="-25" r="2" fill={node.online?"#b9f3bf":"#e1a17e"}/>
    </g>
    {pads.slice(0,Math.min(node.pods,4)).map(([x,y],i)=><Building key={i} x={x} y={y} s={.63} offline={!node.online}/>)}
    <Woods front/>
  </>
}

function Selectable({name,status,onSelect,children,x,y}: {name:string,status?:string,onSelect:CityProps["onSelect"],children:ReactNode,x:number,y:number}) {
  const label = [`Inspect ${name}`, status].filter(Boolean).join(" ")
  return <g role="button" tabIndex={0} aria-label={label} style={{cursor:"pointer"}} transform={`translate(${x} ${y})`} onClick={()=>onSelect(name)}
    onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();onSelect(name)}}}>
    {children}
  </g>
}

function Label({text,sub,x,y,online=true}: {text:string,sub?:string,x:number,y:number,online?:boolean}) {
  const w=Math.max(112,text.length*8.65+27)
  return <g transform={`translate(${x} ${y})`} fontFamily="ui-monospace, monospace" textAnchor="middle" pointerEvents="none">
    <rect x={-w/2} y={-12} width={w} height={sub?43:26} rx="5" fill="#102522" stroke="#587568"/>
    <text y="5" fill="#e4efe0" fontSize="14" fontWeight="600">{text}{sub && <tspan x="0" y="22" fontSize="12" fontWeight="400" fill={online?"#a9d8bf":"#ffc69f"}>{' '+sub}</tspan>}</text>
  </g>
}

const compactQuery = "(max-width: 600px)"
function listenForCompactView(update:()=>void) {
  const media=window.matchMedia(compactQuery)
  media.addEventListener("change",update)
  return ()=>media.removeEventListener("change",update)
}

export default function City({nodes,onSelect,service,packet}: CityProps) {
  const id=useId().replaceAll(":","")
  const compact=useSyncExternalStore(listenForCompactView,()=>window.matchMedia(compactQuery).matches,()=>false)
  const center=compact?250:500
  const workerY=compact?272:236
  const margin=compact?106:215
  const locations=nodes.map((_,i)=>({x:nodes.length===1?center:margin+i*2*(center-margin)/(nodes.length-1),y:workerY}))
  const workerIndex=nodes.findIndex(n=>n.name===packet?.node)
  const slot=nodes[workerIndex]?.podNames?.indexOf(packet?.pod??'')??-1
  const serviceY=compact?344:320
  const pad=pads[slot]??[0,0]
  const destination=slot>=0?locations[workerIndex]:null
  const path=destination
    ? `M ${center} ${serviceY-12} Q ${destination.x} ${serviceY+10} ${destination.x+pad[0]} ${destination.y+pad[1]-12}`
    : ''
  return <svg viewBox={compact?"-22 0 544 438":"0 0 1000 420"} width="100%" height="100%" role="group" aria-label="Interactive isometric Kubernetes City" style={{display:"block",overflow:"visible"}}>
    <defs>
      <pattern id={id+"grid"} width="42" height="21" patternUnits="userSpaceOnUse"><path d="m0 0 42 21m0-21L0 21" stroke="#538079" opacity=".14" fill="none" strokeWidth=".8"/></pattern>
      <radialGradient id={id+"sea"}><stop stopColor="#306860" stopOpacity=".36"/><stop offset="1" stopColor="#2c625a" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx={center} cy="220" rx="494" ry="197" fill={`url(#${id}sea)`}/>
    <rect width="1000" height="420" fill={`url(#${id}grid)`}/>
    {[...locations,{x:center,y:144}].map(({x,y})=><g key={x+"-"+y} transform={`translate(${x} ${y+32})`} fill="none">
      {[1.13,1.23].map(k=><polygon key={k} points={outline(turf.map(([u,v])=>project(u*k,v*k)))} stroke="#547e73" opacity={k===1.13?".34":".15"}/>)}
    </g>)}
    {locations.map(({x,y},i)=><g key={nodes[i].name} fill="none">
      <path d={`M${center} 134 L${x} ${y}`} stroke="#355d56" strokeWidth="4"/>
      <path d={`M${center} 134 L${x} ${y}`} stroke={nodes[i].online?"#91c8ac":"#c7896c"} strokeWidth="2" strokeDasharray="5 8"/>
    </g>)}
    <Selectable name="control-plane" x={center} y={144} onSelect={onSelect}>
      <Terrain scale={.94}/><Woods/><Building x={-47} y={4} s={.75}/><Building x={46} y={-5} s={.7}/><Tower/><Woods front/>
      <Label text="control-plane" x={0} y={-102}/>
    </Selectable>
    {locations.map(({x,y},i)=>{
      const node = nodes[i]
      const status = `${node.online ? "Online" : "Offline"} · ${node.pods} pod${node.pods === 1 ? "" : "s"}`
      return <Selectable name={node.name} status={status} key={node.name} onSelect={onSelect} x={x} y={y}>
        <Worker node={node}/>
        <Label x={0} y={112} text={node.name} sub={status} online={node.online}/>
      </Selectable>
    })}
    {service && <Selectable name="service" x={center} y={compact?344:320} onSelect={onSelect}>
      <Terrain scale={.27}/><Building x={0} y={0} s={.67}/><Label text="Service" x={0} y={57}/>
    </Selectable>}
    {packet && path && <g key={packet.id} role="img" aria-label={`Last packet to ${packet.pod} on ${packet.node}: ${packet.failure||'delivered'}`} pointerEvents="none">
      <path d={path} fill="none" stroke="#122421" strokeWidth="7"/>
      <path d={path} fill="none" stroke={packet.failure?'#ffac93':'#c4fa83'} strokeWidth="3" strokeDasharray="7 6" className="packet-route"/>
    </g>}
  </svg>
}
