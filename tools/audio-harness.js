/* Dev tool — NOT loaded by the game. Nobody can listen to the music inside an
   automated session, so levels and tone are judged by measuring.
   Load it into the running page (console or a test tab):
     await new Promise(r=>{ const s=document.createElement("script"); s.src="tools/audio-harness.js"; s.onload=r; document.head.appendChild(s); });
   then:
     await renderSong("world_a", 30)             // the instrument engine (music.js)
     await renderSong("world_a", 30, true)       // the same tune on the 8-bit voices
     await renderSong("battle", 30, false, {tense:true})
     await renderSong("battle", 30, false, null, ["saz"])   // one instrument on its own (keys of LV:
                                                             // saz cura ney sb stab pad dum tek ka zil kick clap hat)
   Result (all ×1000): rms, peak, sec = quietest–loudest second,
   bands = RMS below 200 Hz, 200–800, 800–2.5k, 2.5–5k (where harshness lives), above 5k.
   What to aim for: rms 19–26, 2.5–5k under 3.6, above 5k under 1; a second may dip to
   about half the average where a pass stops on purpose, never near 0.
   Solo renders add up (root of the sum of squares) to the full one; if they do not,
   something else is playing into the render.
   runList([[name,secs,chip,env,solo],…]) fills window.RES one by one — use it when a
   tool call would time out waiting for several renders. TEST_SR renders at another rate. */
window.fft=(re,im)=>{ const n=re.length; for(let i=1,j=0;i<n;i++){ let bit=n>>1; for(;j&bit;bit>>=1) j^=bit; j^=bit; if(i<j){ let t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
  for(let len=2;len<=n;len<<=1){ const ang=-2*Math.PI/len, wr=Math.cos(ang), wi=Math.sin(ang); for(let i=0;i<n;i+=len){ let cr=1, ci=0; for(let k=0;k<len/2;k++){ const ur=re[i+k], ui=im[i+k], vr=re[i+k+len/2]*cr-im[i+k+len/2]*ci, vi=re[i+k+len/2]*ci+im[i+k+len/2]*cr; re[i+k]=ur+vr; im[i+k]=ui+vi; re[i+k+len/2]=ur-vr; im[i+k+len/2]=ui-vi; const nr=cr*wr-ci*wi; ci=cr*wi+ci*wr; cr=nr; } } } };
// RMS per band (absolute, x1000): <200, 200-800, 800-2.5k, 2.5-5k, >5k
window.bands=(x,sr)=>{ const N=4096, re=new Float64Array(N), im=new Float64Array(N), acc=new Float64Array(N/2), win=new Float64Array(N); let wsum=0, frames=0;
  for(let i=0;i<N;i++){ win[i]=0.5-0.5*Math.cos(2*Math.PI*i/(N-1)); wsum+=win[i]*win[i]; }
  for(let s=0;s+N<=x.length;s+=N/2){ for(let i=0;i<N;i++){ re[i]=x[s+i]*win[i]; im[i]=0; } fft(re,im); for(let k=0;k<N/2;k++) acc[k]+=re[k]*re[k]+im[k]*im[k]; frames++; }
  const edges=[0,200,800,2500,5000,22050], out=[0,0,0,0,0];
  for(let k=1;k<N/2;k++){ const f=k*sr/N; let b=0; while(f>=edges[b+1]) b++; out[b]+=acc[k]; }
  return out.map(v=>+(1000*Math.sqrt(2*v/(frames*wsum*N))).toFixed(2)); };
window.renderSong = async (name, secs, chip, envo, solo, from) => {
  const sr=window.TEST_SR||44100, oc=new OfflineAudioContext(2, Math.floor(sr*secs), sr);
  const keep={AC,BUS,MX,chip:SET.chip,NEYW,LV:Object.assign({},LV)};
  AC=oc; BUS=buildBuses(oc); MX=null; NEYW=null; SET.chip=!!chip;
  if(solo) for(const k in LV) if(!solo.includes(k)) LV[k]=0.0000001;
  const song=songFor(name), tk=song||TRACKS[name], sd=60/tk.bpm/2, env=Object.assign({night:false,tense:false},envo||{});
  let t=0.05, i=from||0, err=null; const t0=performance.now();
  try{ while(t<secs-1.2){ if(song) songStep(song,i,t,sd,env); else schedStep(tk,i,t,sd,env); t+=sd; i++; } }catch(e){ err=String(e&&e.stack||e).slice(0,400); }
  // Everything is scheduled by now. Hand the globals back BEFORE waiting for the render: the game's own
  // scheduler (a 25 ms timer, once audio is unlocked) would otherwise play its music into this context.
  const done=oc.startRendering();
  AC=keep.AC; BUS=keep.BUS; MX=keep.MX; NEYW=keep.NEYW; SET.chip=keep.chip; Object.assign(LV,keep.LV);
  const buf=await done; const rt=performance.now()-t0;
  const L=buf.getChannelData(0), R=buf.getChannelData(1), m=new Float32Array(L.length); let sum=0, peak=0, side=0, bad=0;
  for(let n=0;n<L.length;n++){ m[n]=(L[n]+R[n])/2; if(!isFinite(m[n])) bad++; sum+=m[n]*m[n]; const p=Math.max(Math.abs(L[n]),Math.abs(R[n])); if(p>peak) peak=p; const s_=(L[n]-R[n])/2; side+=s_*s_; }
  // loudest and quietest second (RMS x1000), to see that no pass drops out or jumps
  let lo=9, hi=0; for(let s=1;s+1<secs-1.5;s++){ let q=0; for(let n=s*sr;n<(s+1)*sr;n++) q+=m[n]*m[n]; q=Math.sqrt(q/sr); if(q<lo) lo=q; if(q>hi) hi=q; }
  const f=x=>+(1000*x).toFixed(1);
  return {name:name+(chip?' [8bit]':''), rms:f(Math.sqrt(sum/L.length)), peak:f(peak), sec:[f(lo),f(hi)], bands:bands(m,sr), side:+Math.sqrt(side/(sum||1)).toFixed(2), ms:Math.round(rt), bad, err};
};
window.RES={};
window.runList=async(list)=>{ RES.busy=true; for(const a of list){ const r=await renderSong(...a); RES[r.name+(a[4]?'/'+a[4].join('+'):'')+(a[3]&&a[3].night?' night':'')+(a[3]&&a[3].tense?' tense':'')]=[r.rms,r.peak,r.sec.join('–'),r.bands.join(' '),r.side,r.ms,r.bad||'',r.err||''].join(' | '); } RES.busy=false; };
