// Cleans up sound on this device. Two jobs: take the noise out (DeepFilterNet3, MIT or Apache-2.0) and even out the volume.
// Sound travels as 48000 samples a second, two channels, 16 bit, in Blobs, so a long video never sits in memory as a whole.
"use strict";
const R=48000;let X=null,st=0,hop=0,late=0;
const unzip=async r=>new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
const get=async(u,say)=>{const r=await fetch(u);if(!r.ok)throw new Error("get");if(!say)return r;const n=+r.headers.get("content-length")||0;let got=0;return new Response(r.body.pipeThrough(new TransformStream({transform(c,k){got+=c.length;say(got,n);k.enqueue(c)}})),{headers:{}})};
const pcm=async(b,from,to)=>new Int16Array(await b.slice(from*4,to*4).arrayBuffer());

// ---- noise ----
async function boot(mod,model){const m=await WebAssembly.instantiate(mod,{});X=m.exports;const p=X.alloc(model.byteLength);new Uint8Array(X.memory.buffer,p,model.byteLength).set(new Uint8Array(model));st=X.create(p,model.byteLength,100);if(!st)throw new Error("engine");hop=X.hop(st);late=X.delay(st)}
// One stretch of the voice, made from both channels. It starts 3 seconds early, so the engine already knows the noise, and hands over a little extra for a soft join.
const LEAD=3*R,JOIN=2400;
async function noise({pcm:b,total,from,to,gain,mix}){const a=Math.max(0,from-LEAD),z=Math.min(total,to+JOIN),q=await pcm(b,a,z),n=z-a,[l,r]=mix,out=new Int16Array(z-from),skip=from-a+late;let k=0;
  for(let i=0;i<n+late;i+=hop){const v=new Float32Array(X.memory.buffer,X.input(st),hop);for(let j=0;j<hop;j++){const p=(i+j)*2;v[j]=i+j<n?(q[p]*l+q[p+1]*r)*gain/32768:0}
    if(X.step(st)===-99)throw new Error("step");const o=new Float32Array(X.memory.buffer,X.output(st),hop);for(let j=0;j<hop;j++){const t=i+j-skip;if(t>=0&&t<out.length)out[t]=Math.max(-32768,Math.min(32767,Math.round(o[j]*32767)))}
    if(++k%100===0)postMessage({type:"at",v:Math.max(0,i-(from-a)),from})}
  return out.buffer}

// ---- loudness, measured the way YouTube and TV do (ITU-R BS.1770) ----
const biquad=(b0,b1,b2,a1,a2)=>{let x1=0,x2=0,y1=0,y2=0;return x=>{const y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y}};
const kfilter=()=>{const s=biquad(1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585),h=biquad(1,-2,1,-1.99004745483398,.99007225036621);return x=>h(s(x))};
const HOP=4800,dB=p=>-.691+10*Math.log10(p+1e-12);
class Meter{constructor(){this.l=kfilter();this.r=kfilter();this.p=[];this.s=0;this.n=0}
  add(l,r){const a=this.l(l),b=this.r(r);this.s+=a*a+b*b;if(++this.n===HOP){this.p.push(this.s/HOP);this.s=this.n=0}}
  blocks(){const p=this.p,o=[];for(let i=0;i+3<p.length;i++)o.push((p[i]+p[i+1]+p[i+2]+p[i+3])/4);return o}
  loud(){let b=this.blocks().filter(p=>dB(p)>-70);if(!b.length)return-70;const m=b.reduce((x,y)=>x+y,0)/b.length;b=b.filter(p=>dB(p)>dB(m)-10);return dB(b.reduce((x,y)=>x+y,0)/b.length)}}
const BIT=10*R;
// First look at the sound: how loud it is, and whether one side is (nearly) silent or the two sides cancel each other out.
async function scan({pcm:b,total}){const m=new Meter();let L=0,Q=0,M=0,peak=0;for(let a=0;a<total;a+=BIT){const q=await pcm(b,a,Math.min(total,a+BIT));for(let i=0;i<q.length;i+=2){const l=q[i]/32768,r=q[i+1]/32768;m.add(l,r);L+=l*l;Q+=r*r;M+=(l+r)*(l+r)/4;const p=Math.max(Math.abs(l),Math.abs(r));if(p>peak)peak=p}}
  const most=Math.max(L,Q),mix=M<most*.4?(L>=Q?[1,0]:[0,1]):[.5,.5];return{loud:m.loud(),peak,mix}}
// The finished sound. `keep` is how much of the original stays under the clean voice (1: nothing is cleaned).
async function finish({pcm:b,clean,total,keep,gain,mix,target}){
  const two=async(a,z)=>{const q=await pcm(b,a,z),n=q.length/2,l=new Float32Array(n),r=new Float32Array(n);if(keep>=1)for(let i=0;i<n;i++){l[i]=q[2*i]/32768;r[i]=q[2*i+1]/32768}
    else{const c=new Int16Array(await clean.slice(a*2,z*2).arrayBuffer()),g=(1-keep)/gain/32768,k=keep/32768,only=mix[0]!==mix[1],s=mix[0]?0:1;for(let i=0;i<n;i++){const v=(c[i]||0)*g;l[i]=q[2*i+(only?s:0)]*k+v;r[i]=q[2*i+(only?s:1)]*k+v}}return[l,r]};
  const m=new Meter();let done=0;const tell=v=>postMessage({type:"part",v});
  for(let a=0;a<total;a+=BIT){const[l,r]=await two(a,Math.min(total,a+BIT));for(let i=0;i<l.length;i++)m.add(l[i],r[i]);tell(++done*BIT/total/2.4)}
  const all=m.loud();if(all<=-69)return{quiet:true};
  // How loud the talking is around every tenth of a second. Pauses don't count, so the app never turns up a silence.
  const P=m.blocks(),N=m.p.length+1,lev=new Float64Array(N).fill(NaN),W=20;for(let i=0;i<N;i++){let s=0,w=0;for(let j=Math.max(0,i-1-W);j<=Math.min(P.length-1,i-1+W);j++){if(dB(P[j])<Math.max(-60,all-22))continue;const k=1+Math.cos(Math.PI*(j-i+1)/(W+1));s+=P[j]*k;w+=k}if(w>1.5)lev[i]=dB(s/w)}
  let g=new Float64Array(N),last=-1;for(let i=0;i<N;i++){if(Number.isNaN(lev[i]))continue;g[i]=Math.max(-9,Math.min(12,(all-lev[i])*.85));if(last<0)g.fill(g[i],0,i);else for(let j=last+1;j<i;j++)g[j]=g[last]+(g[i]-g[last])*(j-last)/(i-last);last=i}if(last>=0)g.fill(g[last],last+1);
  // Between sentences the lower of the volumes around it counts, so the leftover noise in a pause is never lifted for a quiet speaker who comes next.
  {const h=g.slice();for(let i=0;i<N;i++){const p=dB(P[Math.max(0,Math.min(P.length-1,i-1))]);if(p<(Number.isNaN(lev[i])?all:lev[i])-9)for(let j=Math.max(0,i-9);j<=Math.min(N-1,i+9);j++)if(g[j]<h[i])h[i]=g[j]}g=h}
  for(let t=0;t<2;t++){const h=g.slice();for(let i=0;i<N;i++){let s=0,n=0;for(let j=Math.max(0,i-3);j<=Math.min(N-1,i+3);j++){s+=g[j];n++}h[i]=s/n}g=h}
  let e=0,c=0;for(let i=0;i<P.length;i++)if(dB(P[i])>all-10){e+=P[i]*10**(g[i+1]/10);c++}let up=Math.min(30,target-dB(e/Math.max(1,c))),out,now;
  // A soft ceiling that looks 5 ms ahead keeps loud moments from distorting. If it took too much away, the volume is set once more.
  for(let go=0;go<2;go++){const parts=[],mm=new Meter(),A=240,top=.8,wl=new Float32Array(A),wr=new Float32Array(A),dv=new Float32Array(A+2),dp=new Float64Array(A+2);let w=0,env=1,pos=0,h0=0,h1=0;const relax=1-Math.exp(-1/(R*.08));
    for(let a=0;a<total+A;a+=BIT){const z=Math.min(total,a+BIT),[l,r]=a<total?await two(a,z):[[],[]],n=Math.min(BIT,total+A-a),o=new Int16Array(2*n);let k=0;
      for(let i=0;i<n;i++,pos++){const x=pos/HOP,j=Math.min(N-1,x|0),f=x-(x|0),G=10**((g[j]+((g[j+1]??g[j])-g[j])*f+up)/20),L=(l[i]||0)*G,Q=(r[i]||0)*G,p=Math.max(Math.abs(L),Math.abs(Q)),ask=p>top?top/p:1;
        // The strictest demand of the last 5 ms, kept in a small sorted ring.
        while(h1>h0&&dv[(h1-1)%(A+2)]>=ask)h1--;dv[h1%(A+2)]=ask;dp[h1++%(A+2)]=pos;while(dp[h0%(A+2)]<pos-A)h0++;const lim=dv[h0%(A+2)];
        const ol=wl[w],or=wr[w];wl[w]=L;wr[w]=Q;w=(w+1)%A;
        env=lim<env?Math.max(lim,env-(env-lim)*.03):env+(lim-env)*relax;
        if(pos>=A){let yl=ol*env,yr=or*env;yl=yl>.9?.9:yl<-.9?-.9:yl;yr=yr>.9?.9:yr<-.9?-.9:yr;mm.add(yl,yr);o[k++]=Math.round(yl*32767);o[k++]=Math.round(yr*32767)}}
      parts.push(new Blob([o.subarray(0,k)]));tell(Math.min(1,++done*BIT/total/2.4))}
    out=new Blob(parts);now=mm.loud();if(Math.abs(now-target)<.7||up>=30)break;up=Math.min(30,up+target-now)}
  return{pcm:out,loud:now,before:all,range:[Math.min(...g),Math.max(...g)]}}

// ---- reading the sound: Mediabunny takes only the sound out of the file and the device's own decoder opens it, so a big video is not read as a whole ----
const track=async f=>{const B=await import(new URL("eng/mediabunny.mjs",self.location.href).href),i=new B.Input({source:new B.BlobSource(f),formats:B.ALL_FORMATS}),a=await i.getPrimaryAudioTrack(),v=await i.getPrimaryVideoTrack();return{B,i,a,v}};
async function info(f){const{i,a,v}=await track(f);return{audio:!!a,video:!!v,len:await i.computeDuration()}}
// 44100 and other rates to 48000, with a sharp filter so nothing is lost or added.
function resampler(from){let g=(a,b)=>b?g(b,a%b):a;const d=g(R,from),L=R/d,M=from/d;if(L>640)throw new Error("rate");const T=24,c=Math.min(1,R/from)*.97,tab=new Float32Array(L*T*2);
  for(let p=0;p<L;p++){let sum=0;for(let k=0;k<2*T;k++){const x=k-T+1-p/L,w=.5+.5*Math.cos(Math.PI*x/(T+1)),y=(x?Math.sin(Math.PI*c*x)/(Math.PI*x):c)*w;tab[p*2*T+k]=y;sum+=y}for(let k=0;k<2*T;k++)tab[p*2*T+k]/=sum}
  let buf=new Float32Array(T-1),n=0;return x=>{const b=new Float32Array(buf.length+x.length);b.set(buf);b.set(x,buf.length);const o=[];let at=Math.floor(n/L);while(at+2*T<=b.length){const p=n%L*2*T;let s=0;for(let k=0;k<2*T;k++)s+=b[at+k]*tab[p+k];o.push(s);n+=M;at=Math.floor(n/L)}buf=b.slice(at);n-=at*L;return Float32Array.from(o)}}
async function read(f,most){const{B,i,a,v}=await track(f);if(!a)return{none:true,video:!!v};const len=await i.computeDuration();if(len>most)return{long:true,len};if(!(await a.canDecode()))throw new Error("decoder");
  const zero=Math.max(0,Math.min(await a.getFirstTimestamp(),v?await v.getFirstTimestamp():1e9)),parts=[],put=q=>{if(q.length)parts.push(new Blob([q]))};let at=0,rate=0,rs=null,bufs=[],have=0,inAt=0;
  const flush=()=>{const q=new Int16Array(have);let o=0;for(const b of bufs){q.set(b,o);o+=b.length}put(q);bufs=[];have=0};
  const out=(l,r)=>{const q=new Int16Array(l.length*2);for(let k=0;k<l.length;k++){q[2*k]=Math.max(-32768,Math.min(32767,Math.round(l[k]*32768)));q[2*k+1]=Math.max(-32768,Math.min(32767,Math.round(r[k]*32768)))}bufs.push(q);have+=q.length;at+=l.length;if(have>BIT)flush()};
  let told=0;for await(const s of new B.AudioSampleSink(a).samples()){try{const ch=s.numberOfChannels;if(ch>2)throw new Error("channels");if(!rate){rate=s.sampleRate;if(rate!==R)rs=[resampler(rate),resampler(rate)]}else if(rate!==s.sampleRate)throw new Error("rate");
      const n=s.numberOfFrames,L=new Float32Array(n),Q=ch>1?new Float32Array(n):L;s.copyTo(L,{format:"f32-planar",planeIndex:0});if(ch>1)s.copyTo(Q,{format:"f32-planar",planeIndex:1});
      let from=0,l=L,r=Q;const gap=Math.round((s.timestamp-zero)*rate)-inAt;   // sound before the start is dropped, a hole is filled with silence
      if(inAt===0&&gap<0)from=Math.min(n,-gap);else if(gap>rate*.02){const z=new Float32Array(gap);inAt+=gap;rs?out(rs[0](z),rs[1](z)):out(z,z)}if(from){l=L.subarray(from);r=Q.subarray(from)}if(!l.length)continue;inAt+=l.length;rs?out(rs[0](l),rs[1](l)):out(l,r);
      if(s.timestamp-told>2){told=s.timestamp;postMessage({type:"part",v:len?Math.min(1,told/len):0})}}finally{s.close()}}
  if(rs){const z=new Float32Array(64);out(rs[0](z),rs[1](z))}flush();if(!at)throw new Error("empty");return{blob:new Blob(parts),len:len-zero,video:!!v}}

onmessage=async({data:d})=>{try{
  if(d.type==="fetch"){let a=[0,1],b=[0,1];const say=()=>postMessage({type:"get",v:(a[0]+b[0])/Math.max(1,a[1]+b[1])}),[w,m]=await Promise.all([get("eng/clean/engine.bin",(x,n)=>{a=[x,n];say()}).then(unzip),get("eng/clean/model.bin",(x,n)=>{b=[x,n];say()}).then(r=>r.arrayBuffer())]);postMessage({type:"ready",mod:await WebAssembly.compile(w),model:m})}
  else if(d.type==="info")postMessage({type:"info",...await info(d.file)});
  else if(d.type==="read")postMessage({type:"read",...await read(d.file,d.most)});
  else if(d.type==="boot"){await boot(d.mod,d.model);postMessage({type:"up"})}
  else if(d.type==="noise"){const o=await noise(d);postMessage({type:"piece",from:d.from,to:d.to,o},[o])}
  else if(d.type==="scan")postMessage({type:"scan",...await scan(d)});
  else if(d.type==="finish")postMessage({type:"finish",id:d.id,...await finish(d)});
}catch(e){postMessage({type:"error",m:String(e?.message||e)})}};
