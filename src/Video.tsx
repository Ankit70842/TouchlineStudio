import {AbsoluteFill,Sequence,interpolate,useCurrentFrame,useVideoConfig} from 'remotion';
import {Audio} from '@remotion/media';
import type {Project,Scene} from './model';

const ink='#142f52';
function SceneView({scene,project,index}:{scene:Scene;project:Project;index:number}) {
  const frame=useCurrentFrame();const {fps}=useVideoConfig();const accent=project.accent;
  const big=scene.kind==='headline';
  return <AbsoluteFill style={{background:'#f4f7fc',color:ink,padding:'130px 90px 230px',fontFamily:'Bahnschrift, Arial, sans-serif'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:32,letterSpacing:3,fontWeight:700}}><span>{project.brand}</span><span style={{color:accent}}>●</span></div>
    <div style={{height:4,background:ink,marginTop:30}}/>
    {project.demonstration&&<div style={{fontSize:26,marginTop:25,color:'#556a83'}}>DEMONSTRATION · FICTIONAL DATA</div>}
    <div style={{position:'absolute',top:285,right:85,fontSize:220,fontWeight:900,color:'#e5ebf4'}}>{String(index+1).padStart(2,'0')}</div>
    <div style={{marginTop:big?230:150,position:'relative',opacity:interpolate(frame,[0,fps*.3],[0,1],{extrapolateRight:'clamp'}),translate:interpolate(frame,[0,fps*.3],['0px 20px','0px 0px'],{extrapolateRight:'clamp'})}}>
      <h1 style={{fontSize:big?104:82,lineHeight:1.08,letterSpacing:-3,margin:'0 0 45px',overflowWrap:'anywhere'}}>{scene.title}</h1>
      {scene.kind==='stat'&&<div style={{fontSize:176,fontWeight:900,color:accent,lineHeight:1.1,overflowWrap:'anywhere'}}>{scene.rows[0]?.value}</div>}
      {scene.kind==='quiz'&&<div style={{fontSize:95,fontWeight:800,color:accent}}>?</div>}
      {['comparison','ranking','timeline'].includes(scene.kind)&&scene.rows.map((r,i)=><div key={i} style={{display:'flex',gap:28,padding:'25px 0',borderBottom:'2px solid #d3ddea',opacity:frame>i*fps*.35?1:.15}}>
        {scene.kind==='ranking'&&<span style={{fontSize:65,color:accent,fontWeight:800}}>{i+1}</span>}
        <div style={{flex:1}}><div style={{fontSize:48,fontWeight:700}}>{r.label}</div>{r.detail&&<div style={{fontSize:32,color:'#50637c',marginTop:12}}>{r.detail}</div>}</div><div style={{fontSize:48,color:accent,fontWeight:800,maxWidth:280,textAlign:'right'}}>{r.value}</div>
      </div>)}
      {scene.kind==='chart'&&scene.rows.map((r,i)=>{const values=scene.rows.map(x=>Number(x.value));const valid=values.every(x=>Number.isFinite(x)&&x>=0)&&Math.max(...values)>0;return <div key={i} style={{marginBottom:35}}><div style={{display:'flex',justifyContent:'space-between',fontSize:40,marginBottom:14}}><span>{r.label}</span><b>{r.value}</b></div>{valid?<div style={{height:35,background:'#dfe7f1'}}><div style={{height:'100%',background:accent,width:`${(Number(r.value)/Math.max(...values))*100*interpolate(frame,[0,fps],[0,1],{extrapolateRight:'clamp'})}%`}}/></div>:<div style={{fontSize:26,color:'#50637c'}}>{r.detail||'Value shown as supplied; no numeric scale.'}</div>}</div>;})}
      {scene.body&&<p style={{fontSize:46,lineHeight:1.5,marginTop:45}}>{scene.body}</p>}
    </div>
    <div style={{position:'absolute',bottom:170,left:90,right:90,fontSize:26,color:'#50637c',lineHeight:1.5}}>{project.demonstration?'Example only. Replace with verified football facts.':project.sources.filter(s=>s.verified).map(s=>s.label||new URL(s.url).hostname).join(' / ')||'Source review pending'}</div>
    <div style={{position:'absolute',bottom:115,left:90,right:90,height:5,background:'#d8e1ed'}}><div style={{height:'100%',background:accent,width:`${Math.min(100,frame/(scene.seconds*fps)*100)}%`}}/></div>
  </AbsoluteFill>;
}
export function FootballVideo({project}:{project:Project}) {
  const {fps}=useVideoConfig();let from=0;
  return <AbsoluteFill>{project.scenes.map((scene,index)=>{const start=from;from+=Math.round(scene.seconds*fps);return <Sequence key={scene.id} name={scene.title} from={start} durationInFrames={Math.round(scene.seconds*fps)}><SceneView scene={scene} project={project} index={index}/>{project.audioByScene?.[scene.id]&&<Audio src={project.audioByScene[scene.id]}/>}</Sequence>;})}{project.audioUrl&&<Audio src={project.audioUrl}/>}</AbsoluteFill>;
}
