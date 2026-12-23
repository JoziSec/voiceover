"use strict";
// Closed captions. The preview and the saved video are drawn by the same code, so they look the same.
const CC={
  // Long lines are shown a piece at a time, each for its share of the speaking time.
  split(t){const out=[];let c="";for(const w of t.split(/\s+/)){if(c&&(c+" "+w).length>76){out.push(c);c=w}else c=c?c+" "+w:w;if(c.length>34&&/[.!?;:,]$/.test(c)){out.push(c);c=""}}if(c)out.push(c);
    if(out.length>1&&out.at(-1).length<14&&(out.at(-2)+" "+out.at(-1)).length<=84)out.splice(-2,2,out.at(-2)+" "+out.at(-1));return out},
  timed(l,limit){const p=CC.split(l.text),n=p.reduce((a,b)=>a+b.length,0),e=Math.min(limit,l.end);let s=l.start;return p.map((t,i)=>{const x=i===p.length-1?e:Math.min(e,s+l.dur*t.length/n),r={s,e:x,t};s=x;return r}).filter(r=>r.e>r.s+.02)},
  // pos: x and y from 0 to 1 are where the middle of the text sits; size is a scale. Returns the box it drew.
  draw(c,W,H,text,pos){const f=Math.max(10,Math.round(Math.min(W,H*1.3)*.052*(pos.size||1))),lh=Math.round(f*1.42),px=Math.round(f*.5),max=W*.88-px*2;c.font=`600 ${f}px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;c.textBaseline="middle";c.textAlign="center";
    const L=[];let r="";for(const w of text.split(" ")){if(r&&c.measureText(r+" "+w).width>max){L.push(r);r=w}else r=r?r+" "+w:w}if(r)L.push(r);
    const ws=L.map(t=>Math.min(W,c.measureText(t).width+px*2)),bw=Math.max(...ws),bh=lh*L.length,m=H*.03,x=Math.min(W-bw/2-W*.02,Math.max(bw/2+W*.02,pos.x*W)),y=Math.min(H-bh/2-m,Math.max(bh/2+m,pos.y*H));
    L.forEach((t,i)=>{const cy=y-bh/2+lh*(i+.5);c.fillStyle="rgba(0,0,0,.76)";c.beginPath();c.roundRect(x-ws[i]/2,cy-lh/2,ws[i],lh+(i<L.length-1?1:0),f*.22);c.fill();c.fillStyle="#fff";c.fillText(t,x,cy+f*.04)});return{x:x-bw/2,y:y-bh/2,w:bw,h:bh}},
  // Draws the captions into every frame and returns the new picture. Needs the browser's own video encoder.
  async burn(file,segs,pos,on){const B=await import(new URL("eng/mediabunny.mjs",document.baseURI).href),input=new B.Input({source:new B.BlobSource(file),formats:B.ALL_FORMATS}),v=await input.getPrimaryVideoTrack();if(!v||!(await v.canDecode()))throw new Error("no decoder");
    const W=v.displayWidth&~1,H=v.displayHeight&~1,web=/^(vp8|vp9|av1)$/.test(v.codec)&&/webm|matroska/i.test((await input.getFormat()).name),st=await v.computePacketStats(200),fps=Math.min(120,st.averagePacketRate||30),rate=Math.round(Math.min(8e7,Math.max(st.averageBitrate*1.3,W*H*fps*.09)));
    const codec=(web?["vp9","vp8"]:["avc"]),use=await B.getFirstEncodableVideoCodec(codec,{width:W,height:H,bitrate:rate});if(!use)throw new Error("no encoder");
    const out=new B.Output({format:web?new B.WebMOutputFormat():new B.Mp4OutputFormat({fastStart:false}),target:new B.BufferTarget()}),cv=new OffscreenCanvas(W,H),c=cv.getContext("2d",{alpha:false});
    const k=await B.Conversion.init({input,output:out,audio:{discard:true},video:{codec:use,bitrate:rate,forceTranscode:true,allowRotationMetadata:false,processedWidth:W,processedHeight:H,process:s=>{s.draw(c,0,0,W,H);const g=segs.find(g=>s.timestamp>=g.s-.001&&s.timestamp<g.e);if(g)CC.draw(c,W,H,g.t,pos);return cv}}});
    if(!k.isValid)throw new Error("not possible here");CC.stop=()=>k.cancel();k.onProgress=p=>on(p);try{await k.execute()}finally{CC.stop=null}return new Blob([out.target.buffer],{type:web?"video/webm":"video/mp4"})}
};
