// Puts the narration into the video on this device with FFmpeg (ffmpeg-core, GPL). The picture is copied, never re-made.
importScripts("eng/ffmpeg-core.js");
let F=null,log=[];
async function boot(){if(F)return;const r=await fetch("eng/ffmpeg-core.bin");if(!r.ok)throw new Error("Part of the app could not be loaded. Reload and try again.");
  const w=await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  F=await createFFmpegCore({mainScriptUrlOrBlob:new URL("eng/ffmpeg-core.js",self.location.href).href+"#"+btoa(JSON.stringify({wasmURL:URL.createObjectURL(new Blob([w],{type:"application/wasm"})),workerURL:""}))});
  F.setLogger(({message})=>{log.push(message)})}
const ff=(...a)=>{log=[];F.setTimeout?.(-1);F.exec("-hide_banner","-nostdin",...a);const r=F.ret;F.reset();return r};
// A file kept in 8 MB pieces, so a big video never needs one huge block of memory that has to be copied to grow.
const PIECE=8<<20;
function pieces(path){F.FS.writeFile(path,"");const node=F.FS.lookupPath(path).node,old=node.node_ops,p=[];node.usedBytes=0;
  node.node_ops={...old,setattr(n,a){if(a.size!==undefined){if(a.size===0)p.length=0;n.usedBytes=a.size}const b={...a};delete b.size;old.setattr(n,b)}};
  const span=(buf,off,len,pos,put)=>{let done=0;while(done<len){const i=Math.floor((pos+done)/PIECE),o=(pos+done)%PIECE,m=Math.min(len-done,PIECE-o);if(put){(p[i]||(p[i]=new Uint8Array(PIECE))).set(buf.subarray(off+done,off+done+m),o)}else if(p[i])buf.set(p[i].subarray(o,o+m),off+done);else buf.fill(0,off+done,off+done+m);done+=m}return done};
  node.stream_ops={...node.stream_ops,read:(st,b,o,l,pos)=>pos>=node.usedBytes?0:span(b,o,Math.min(l,node.usedBytes-pos),pos,false),write:(st,b,o,l,pos)=>{span(b,o,l,pos,true);node.usedBytes=Math.max(node.usedBytes,pos+l);return l},llseek:(st,o,w)=>w===1?o+st.position:w===2?o+node.usedBytes:o};
  return type=>{let b=new Blob([]),n=node.usedBytes;for(let i=0;i<p.length;i+=8){b=new Blob([b,...p.slice(i,i+8).map((x,k)=>x.subarray(0,Math.max(0,Math.min(PIECE,n-(i+k)*PIECE))))]);for(let k=i;k<i+8&&k<p.length;k++)p[k]=null}p.length=0;return new Blob([b],{type})}}
// Which hidden details a file carries, in plain words.
const KIND=[[/location|gps|xyz/i,"Location"],[/make$|model$|device|android|manufacturer/i,"Phone or camera"],[/creat|^date|^year/i,"Date and time"],[/software|encod|^tool|application/i,"Software"],[/artist|author|copyright|album|performer|owner|contact/i,"Names"],[/title|comment|description|synopsis|keyword|genre/i,"Title and comments"]];
const details=(info,own)=>{const s=new Set();for(const l of info.split("\n")){const m=/^\s{4,}([\w.\-]+(?: [\w.\-]+)?)\s*: (.+)$/.exec(l);if(!m||/^(major_brand|minor_version|compatible_brands|handler_name|vendor_id|language|duration|Metadata|Stream|Side data|cpb|displaymatrix)/i.test(m[1]))continue;if(own&&/^Lav[fc]/.test(m[2]))continue;const k=KIND.find(k=>k[0].test(m[1]));if(k)s.add(k[1])}
  if(/Stream #.*: Data:/.test(info))s.add("Extra data tracks");if(/Chapter #/.test(info))s.add("Chapters");return[...s]};
const probe=f=>{ff("-i",f);return log.join("\n")};
onmessage=async({data:{file,wav,duck,level,spans,dur,clean,pic,mp3,pcm}})=>{try{
  await boot();
  // The sound of a video or recording as plain samples, starting exactly where the picture starts.
  if(pcm){try{F.FS.mkdir("/in")}catch(e){}F.FS.mount(F.FS.filesystems.WORKERFS,{blobs:[{name:"v",data:file}]},"/in");const info=probe("/in/v"),t=/Duration: (\d+):(\d+):([\d.]+)/.exec(info),len=t?+t[1]*3600+ +t[2]*60+ +t[3]:0,video=/Stream #.*Video:/.test(info)&&!/attached pic/.test(info);
    if(!/Stream #.*Audio:/.test(info))throw new Error(video?"This video has no sound.":"This file could not be opened. Try a video, or an MP3, M4A, WAV or OGG.");if(len>pcm)return postMessage({type:"long",len});
    const take=pieces("/s.raw");F.setProgress(({time})=>postMessage({type:"progress",v:len?Math.min(1,time/1e6/len):0}));
    if(ff("-i","/in/v","-map","0:a:0","-vn","-af","aresample=48000:async=1:first_pts=0","-ac","2","-f","s16le","-y","/s.raw")!==0)throw new Error("The sound in this file could not be opened.");return postMessage({type:"done",blob:take("application/octet-stream"),len,video})}
  if(mp3){const big=mp3 instanceof Blob;if(big){F.FS.mkdir("/m");F.FS.mount(F.FS.filesystems.WORKERFS,{blobs:[{name:"n",data:mp3}]},"/m");F.setProgress(({time})=>postMessage({type:"progress",v:Math.min(1,time/1e6/dur)}))}else F.FS.writeFile("/n.wav",new Uint8Array(mp3));if(ff("-i",big?"/m/n":"/n.wav","-c:a","libmp3lame","-b:a","192k","-map_metadata","-1","-fflags","+bitexact","-y","/o.mp3")!==0)throw new Error("The MP3 could not be made.");const o=F.FS.readFile("/o.mp3");return postMessage({type:"done",blob:new Blob([o],{type:"audio/mpeg"})})}
  try{F.FS.mkdir("/in")}catch(e){}
  F.FS.mount(F.FS.filesystems.WORKERFS,{blobs:[{name:"v",data:file},...(pic?[{name:"p",data:pic}]:[]),...(wav instanceof Blob?[{name:"n",data:wav}]:[])]},"/in");
  try{
    const info=probe("/in/v"),v=/Video: (\w+)/.exec(info)?.[1],hasA=/Stream #.*Audio:/.test(info),web=/Input #0, matroska,webm/.test(info)&&/^(vp8|vp9|av1)$/.test(v);
    if(!v)throw new Error("This video's format isn't supported. Try an MP4, MOV or WebM file.");
    const out=web?"/o.webm":"/o.mp4",take=pieces(out);let a;
    F.setProgress(({time})=>postMessage({type:"progress",v:Math.min(1,time/1e6/dur)}));
    if(wav){if(!(wav instanceof Blob))F.FS.writeFile("/n.wav",new Uint8Array(wav));
      // while the narrator talks the original sound drops to `duck`, easing in and out
      const e=spans.map(([s,t])=>`clip(min((t-${(s-.3).toFixed(3)})/.3\\,(${(t+.4).toFixed(3)}-t)/.4)\\,0\\,1)`).join("+")||"0",
        g=hasA&&level>0?`[0:a:0]aresample=48000,aformat=channel_layouts=stereo,volume=eval=frame:volume='${level}*(1-${(1-duck).toFixed(3)}*min(1\\,${e}))'[o];[1:a]aformat=channel_layouts=stereo[n];[o][n]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.89:level=false[a]`:"[1:a]aformat=channel_layouts=stereo[a]";
      a=["-i",wav instanceof Blob?"/in/n":"/n.wav",...(pic?["-i","/in/p"]:[]),"-filter_complex",g,"-map",pic?"2:v:0":"0:v:0","-map","[a]","-c:v","copy","-c:a",...(web?["libopus","-b:a","160k"]:["aac","-b:a","192k"]),"-ar","48000","-t",String(dur)]
    }else a=[...(pic?["-i","/in/p"]:[]),"-map",pic?"1:v:0":"0:v:0","-map","0:a:0?","-c","copy"];
    const r=ff("-i","/in/v",...a,...(clean?["-map_metadata","-1","-map_chapters","-1","-fflags","+bitexact","-flags:v","+bitexact","-flags:a","+bitexact"]:["-map_metadata","0"]),...(web?[]:[...(v==="hevc"&&!pic?["-tag:v","hvc1"]:[]),"-movflags",clean?"+faststart":"+faststart+use_metadata_tags"]),"-y",out);
    if(r!==0)throw new Error("The video could not be saved: "+(log.filter(l=>/error|invalid|could not/i.test(l)).pop()||"unknown reason"));
    const had=details(info),left=clean?details(probe(out),true):[]/* not counting the saver's own name */,blob=take(web?"video/webm":"video/mp4");F.FS.unlink(out);try{F.FS.unlink("/n.wav")}catch(e){}
    postMessage({type:"done",blob,ext:web?"webm":"mp4",had,left});
  }finally{F.FS.unmount("/in")}
}catch(e){postMessage({type:"error",m:String(e?.message||e)})}};
