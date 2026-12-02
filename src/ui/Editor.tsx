import {useEffect,useRef,useState} from 'react'
import {EditorView,basicSetup} from 'codemirror'
import {yaml} from '@codemirror/lang-yaml'
import {act,useWorld} from '../session'
export default function Editor(){const saved=useWorld(s=>s.world.file),host=useRef<HTMLDivElement>(null),[draft,set]=useState(saved)
 useEffect(()=>{const view=new EditorView({doc:saved,parent:host.current!,extensions:[basicSetup,yaml(),EditorView.contentAttributes.of({'aria-label':'Deployment YAML'}),EditorView.updateListener.of(u=>{if(u.docChanged)set(u.state.doc.toString())})]});set(saved);return()=>view.destroy()},[saved])
 return <><p>/workspace/deployment.yaml · {draft===saved?'Saved':'Unsaved changes'}</p><div className="editor" ref={host}/><button disabled={draft===saved||draft.length>16000} onClick={()=>act({type:'save',text:draft})}>Save file</button> <button disabled={draft!==saved} onClick={()=>act({type:'command',input:'kubectl apply -f deployment.yaml'})}>Apply saved file</button></>}
