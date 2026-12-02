import {useEffect,useRef,useState} from 'react'
import {Terminal as XTerm} from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import {act,useWorld} from '../session'
import {examples} from '../sim/cli'
export default function Terminal({suggestion}:{suggestion:string}){
 const lines=useWorld(s=>s.lines), element=useRef<HTMLDivElement>(null), instance=useRef<XTerm|null>(null), input=useRef<HTMLInputElement>(null)
 const [value,set]=useState(suggestion),[index,history]=useState(lines.length)
 useEffect(()=>{input.current?.focus()},[])
 useEffect(()=>{
   const host=element.current!
   const fontFamily='monospace',fontSize=13
   const t=new XTerm({disableStdin:true,convertEol:true,rows:7,fontFamily,fontSize,theme:{background:'#101917',foreground:'#dbe5df'},scrollback:128})
   t.open(host)
   instance.current=t
   const measure=document.createElement('canvas').getContext('2d')
   const observer=new ResizeObserver(([entry])=>{
     if(!measure)return
     measure.font=fontSize+'px '+fontFamily
     const cellWidth=measure.measureText('W').width
     const columns=Math.max(2,Math.floor((entry.contentRect.width-16)/cellWidth))
     if(columns!==t.cols)t.resize(columns,t.rows)
   })
   observer.observe(host)
   return ()=>{observer.disconnect();instance.current=null;t.dispose()}
 },[])
 useEffect(()=>{const t=instance.current;if(!t)return;t.reset();if(!lines.length)t.writeln('Virtual terminal ready. Enter help for supported commands.')
 for(const line of lines)t.writeln('$ '+line.input+'\n'+(line.success?'':'Error: ')+line.output)},[lines])
 return <><div ref={element} className="xterm-view" aria-hidden="true"/><div role="log" aria-label="Terminal transcript" className="sr-only">{lines.map((l,i)=><div key={i}>{l.input} {l.success?'':'Error: '}{l.output}</div>)}</div><form className="command" onSubmit={e=>{e.preventDefault();if(value.trim()){act({type:'command',input:value});set('');history(lines.length+1)}}}><span>$</span><input ref={input} aria-label="Command" value={value} maxLength={512} autoComplete="off" spellCheck={false} placeholder="Enter a virtual command" onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();const i=Math.max(0,Math.min(lines.length,index+(e.key==='ArrowUp'?-1:1)));history(i);set(lines[i]?.input??'')}if(e.key==='Tab'&&value){const matches=examples.filter(s=>s.startsWith(value)&&s!==value);if(matches.length===1){e.preventDefault();set(matches[0])}}if(e.ctrlKey&&e.key==='l'){e.preventDefault();instance.current?.clear()}}}/><button>Run</button></form></>
}
