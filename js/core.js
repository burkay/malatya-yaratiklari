"use strict";
/* ============================================================
   core — settings, game state, the scaled 16:9 stage + canvas,
   shared drawing helpers, particles, day/night ambience.
   ============================================================ */
const $ = s=>document.querySelector(s);

/* ---------- settings (global — not tied to a save slot) ---------- */
const SET_KEY="malatya-yaratiklari-settings";
// music/sfx: 0..1 sliders · text: 0 slow / 1 normal / 2 fast / 3 instant
// battle: 0 normal / 1 fast / 2 very fast · slot: last used save slot
// anadolu: village themes play in their Anatolian-tint arrangements ("<id>_a" tracks)
const SET={ music:0.7, sfx:0.8, muted:false, text:1, battle:0, slot:1, anadolu:true };
function loadSettings(){
  try{
    const d=JSON.parse(localStorage.getItem(SET_KEY)||"null");
    if(!d) return;
    const unit=v=>typeof v==="number" && v>=0 && v<=1;
    if(unit(d.music)) SET.music=d.music;
    if(unit(d.sfx))   SET.sfx=d.sfx;
    SET.muted=!!d.muted;
    if([0,1,2,3].includes(d.text))   SET.text=d.text;
    if([0,1,2].includes(d.battle))   SET.battle=d.battle;
    if([1,2,3].includes(d.slot))     SET.slot=d.slot;
    if(typeof d.anadolu==="boolean") SET.anadolu=d.anadolu;
  }catch(e){}
}
function saveSettings(){ try{ localStorage.setItem(SET_KEY, JSON.stringify(SET)); }catch(e){} }
loadSettings();

/* ---------- game state ---------- */
// the apricot garden (yan.js): four beds and the drying trays; times are in G.play seconds
const newGarden=()=>({ plots:[null,null,null,null], rack:{n:0,t:0} });
const G = { screen:"title", player:null, enemy:null, busy:false, over:false,
            roster:{}, party:[], activeId:null,
            bag:Object.assign({},START_BAG), money:START_MONEY,
            name:"", look:"p1",  // the player's name + appearance (LOOKS in npcs.js)
            dex:{},              // creature journal: species id → 1 seen / 2 owned (grow.js)
            flags:{},            // story flags (see act1.js for the list)
            play:0,              // seconds played in this save
            slot:1,              // active save slot (save.js)
            cut:false,           // a cutscene script is running (npcs.js runScript)
            garden:newGarden(),
            world:null, back:null };
// wipe everything a save owns — used when a new game starts in a slot
function resetGame(slot){
  G.roster={}; G.party=[]; G.activeId=null;
  G.bag=Object.assign({},START_BAG); G.money=START_MONEY;
  G.name=""; G.look="p1"; G.dex={}; G.evo=null;
  G.flags={}; G.play=0; G.slot=slot; G.world=null; G.cut=false; G.garden=newGarden();
  G.player=null; G.enemy=null; G.partyMon=null; G.trainer=null; G.battleDone=null;
  G.busy=false; G.over=false;
  if(typeof gotClear==="function") gotClear();        // ui.js: no "you got something" card left over from the last game
}

/* ---------- Party helpers (party = ordered ids ≤6; box = roster − party) ----- */
const PARTY_MAX = 6;
function syncLead(){ G.activeId = G.party[0] || null; }   // activeId == party lead
function isFainted(id){ const r=G.roster[id]; return !!r && r.hp!=null && r.hp<=0; }
function partyAlive(){ return G.party.filter(id=>!isFainted(id)); }
function boxIds(){ return Object.keys(G.roster).filter(id=>!G.party.includes(id)); }
function addToParty(id){                                    // returns true if joined
  if(G.party.includes(id) || G.party.length>=PARTY_MAX) return false;
  G.party.push(id); syncLead(); return true;
}

/* ---------- timing ---------- */
let CLOCK=0;                                          // seconds; drives every animation + day/night
const BSPEEDS=[1,1.6,2.5];                            // SET.battle → battle pacing multiplier
const bspeed = ()=> G.screen==="battle" ? (BSPEEDS[SET.battle]||1) : 1;
const sleep = ms => new Promise(r=>setTimeout(r, ms/bspeed()));

/* ============================================================
   STAGE — fixed 800×450 design size, scaled to fit the window
   ============================================================ */
const W=800, H=450;                       // logical size (stage px) — all drawing uses these
const stage=$("#stage"), cv=$("#scene");
const mainCtx=cv.getContext("2d");
let ctx=mainCtx;                          // mutable: temporarily swapped for card previews
let DPR=1;                                // backing-store pixels per stage px (devicePixelRatio × scale)
let TOUCH=!!(window.matchMedia && matchMedia("(pointer:coarse)").matches);
function fitStage(){
  const vw=window.innerWidth, vh=window.innerHeight;
  const s=Math.max(0.1, Math.min(vw/W, vh/H));
  const x=(vw-W*s)/2;
  // portrait phone: keep the stage near the top so the on-screen pad has room below
  const y = (TOUCH && vh>vw*1.1) ? (vh-H*s)*0.16 : (vh-H*s)/2;
  stage.style.transform=`translate(${x}px,${y}px) scale(${s})`;
  // crisp vector art at any window size: backing store follows DPR × scale (capped at 3; at 2 on
  // touch devices, where a third of the pixels to fill buys frames and costs nothing the eye can see)
  const bw=Math.round(W*Math.max(1, Math.min(TOUCH?2:3, (window.devicePixelRatio||1)*s)));
  if(cv.width!==bw){ cv.width=bw; cv.height=Math.round(bw*H/W); }
  DPR=cv.width/W;
  mainCtx.setTransform(DPR,0,0,DPR,0,0);
}
window.addEventListener("resize",fitStage);
window.addEventListener("orientationchange",fitStage);
document.addEventListener("fullscreenchange",fitStage);
fitStage();

// run fn with all drawing primitives pointed at another 2d context
function withCtx(targetCtx, fn){ const prev=ctx; ctx=targetCtx; try{ fn(); } finally{ ctx=prev; } }
// DPR-aware offscreen canvas for card previews (logical w×h coordinates)
function previewCanvas(w,h){
  const c=document.createElement("canvas"), r=Math.max(2,Math.ceil(DPR));
  c.width=w*r; c.height=h*r; c.style.width=w+"px"; c.style.height=h+"px";
  c.getContext("2d").setTransform(r,0,0,r,0,0); return c;
}
// shade a "#rrggbb" by ±f — shared by the climate backdrop tinting
function shadeHex(h,f){ const n=parseInt(h.slice(1),16), c=v=>Math.max(0,Math.min(255,v+f));
  return `rgb(${c(n>>16)},${c((n>>8)&255)},${c(n&255)})`; }
function roundRect(x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}

/* ============================================================
   AMBIENCE — day/night cycle + lightweight particles
   ============================================================ */
/* day/night cycle — a CLOCK-driven ambient overlay (world + battle).
   NIGHT (0..1) is updated once per frame and read by tiles/weather. */
const DAYLEN=300;                                  // seconds per full day
let NIGHT=0;
function ambient(){                                // [r,g,b,alpha] overlay tint
  const t=(CLOCK%DAYLEN)/DAYLEN;
  const K=[[0.00,0,0,0,0],[0.42,0,0,0,0],[0.50,255,140,60,0.13],   // dusk
           [0.58,10,20,52,0.36],[0.88,10,20,52,0.36],              // night
           [0.94,255,170,110,0.10],[1.00,0,0,0,0]];                // dawn
  for(let i=1;i<K.length;i++){ if(t<=K[i][0]){
    const a=K[i-1], b=K[i], f=(t-a[0])/((b[0]-a[0])||1);
    return [a[1]+(b[1]-a[1])*f, a[2]+(b[2]-a[2])*f,
            a[3]+(b[3]-a[3])*f, a[4]+(b[4]-a[4])*f]; }}
  return [0,0,0,0];
}
function nightF(){
  const t=(CLOCK%DAYLEN)/DAYLEN;
  if(t<0.5||t>=0.97) return 0;
  if(t<0.58) return (t-0.5)/0.08;
  if(t<0.9)  return 1;
  return Math.max(0,1-(t-0.9)/0.07);
}
function drawAmbient(){
  const am=ambient();
  if(am[3]<0.005) return;
  ctx.fillStyle=`rgba(${am[0]|0},${am[1]|0},${am[2]|0},${am[3]})`;
  ctx.fillRect(0,0,W,H);
}

/* lightweight particles — world-space (camera-offset) and battle/screen-space */
const PARTS=[];
function spawnPart(o){ PARTS.push(Object.assign(
  {vx:0,vy:0,grav:0,r:2.5,t:0,life:0.5,col:"#fff",world:false,a0:0.9}, o)); }
function stepParts(dt){
  for(let i=PARTS.length-1;i>=0;i--){ const p=PARTS[i];
    p.t+=dt; if(p.t>=p.life){ PARTS.splice(i,1); continue; }
    p.vy+=p.grav*dt;
    if(p.drag){ p.vx*=Math.max(0,1-p.drag*dt); if(p.vy>p.vmax) p.vy=p.vmax; }     // light things: they slow down and drift
    p.x+=p.vx*dt+(p.flut ? Math.cos((p.t+p.ph)*p.flut)*p.amp*dt : 0); p.y+=p.vy*dt;
    if(p.vr) p.rot+=p.vr*dt; }
}
/* Shed pieces — what a creature loses when it is hit (battle.js shed()), flying or lying at its feet.
   Drawn round the origin; s is half its length. */
function shedShape(kind,s,col){
  const edge="rgba(18,24,34,.38)"; ctx.lineJoin="round"; ctx.lineCap="round";
  switch(kind){
    case "leaf": case "petal":
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-s,0); ctx.quadraticCurveTo(0,-s*0.85,s,0); ctx.quadraticCurveTo(0,s*0.85,-s,0); ctx.fill();
      ctx.strokeStyle=edge; ctx.lineWidth=0.8; ctx.stroke();
      if(kind==="leaf"){ ctx.strokeStyle="rgba(20,54,20,.5)"; ctx.lineWidth=0.9; ctx.beginPath(); ctx.moveTo(-s*0.8,0); ctx.lineTo(s*0.75,0); ctx.stroke(); }
      break;
    case "feather":
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-s,0); ctx.quadraticCurveTo(-s*0.2,-s*0.9,s,-s*0.12); ctx.quadraticCurveTo(-s*0.1,s*0.8,-s,0); ctx.fill();
      ctx.strokeStyle=edge; ctx.lineWidth=0.8; ctx.stroke();
      ctx.strokeStyle="rgba(255,255,255,.78)"; ctx.lineWidth=0.9; ctx.beginPath(); ctx.moveTo(-s*1.3,s*0.06); ctx.lineTo(s*0.8,-s*0.1); ctx.stroke();
      break;
    case "fur":
      for(const [w,cl] of [[Math.max(2.6,s*0.5),edge],[Math.max(1.6,s*0.32),col]]){
        ctx.strokeStyle=cl; ctx.lineWidth=w; ctx.beginPath();
        for(const k of [-0.55,0,0.55]){ ctx.moveTo(-s*0.75,0); ctx.quadraticCurveTo(0,k*s*1.1,s*0.8,k*s*1.5); }
        ctx.stroke(); }
      break;
    case "scale":
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-s*0.62,-s*0.3); ctx.quadraticCurveTo(0,-s*0.8,s*0.62,-s*0.3);
      ctx.quadraticCurveTo(s*0.5,s*0.6,0,s*0.78); ctx.quadraticCurveTo(-s*0.5,s*0.6,-s*0.62,-s*0.3); ctx.fill();
      ctx.strokeStyle=edge; ctx.lineWidth=0.8; ctx.stroke();
      ctx.strokeStyle="rgba(255,255,255,.6)"; ctx.lineWidth=0.9; ctx.beginPath(); ctx.arc(0,-s*0.05,s*0.34,Math.PI*1.1,Math.PI*1.75); ctx.stroke();
      break;
    case "drop":
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(0,-s); ctx.quadraticCurveTo(s*0.8,s*0.15,0,s*0.62); ctx.quadraticCurveTo(-s*0.8,s*0.15,0,-s); ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(-s*0.16,s*0.06,s*0.14,0,7); ctx.fill();
      break;
    case "puddle":
      ctx.fillStyle="rgba(143,211,255,.55)"; ctx.beginPath(); ctx.ellipse(0,0,s*1.25,s*0.55,0,0,7); ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.5)"; ctx.beginPath(); ctx.ellipse(-s*0.3,-s*0.12,s*0.4,s*0.14,0,0,7); ctx.fill();
      break;
    case "ember":
      ctx.fillStyle=col; ctx.save(); ctx.globalAlpha*=0.35; ctx.beginPath(); ctx.arc(0,0,s*0.95,0,7); ctx.fill(); ctx.restore();
      ctx.beginPath(); ctx.arc(0,0,s*0.45,0,7); ctx.fill();
      break;
    case "ash":
      ctx.fillStyle="rgba(52,44,42,.8)"; ctx.beginPath(); ctx.ellipse(0,0,s*0.8,s*0.5,0,0,7); ctx.fill();
      ctx.fillStyle="rgba(255,150,70,.7)"; ctx.beginPath(); ctx.arc(s*0.15,-s*0.05,s*0.2,0,7); ctx.fill();
      break;
    case "wisp":
      ctx.fillStyle=col; ctx.save(); ctx.globalAlpha*=0.3; ctx.beginPath(); ctx.arc(0,0,s*1.2,0,7); ctx.fill(); ctx.restore();
      ctx.save(); ctx.globalAlpha*=0.7; ctx.beginPath(); ctx.ellipse(0,0,s*0.6,s*0.8,0,0,7); ctx.fill(); ctx.restore();
      break;
    case "confetti":
      ctx.fillStyle=col; ctx.fillRect(-s,-s*0.45,s*2,s*0.9);
      ctx.fillStyle="rgba(255,255,255,.35)"; ctx.fillRect(-s,-s*0.45,s*2,s*0.3);
      break;
    case "star":
      ctx.fillStyle=col; ctx.strokeStyle=edge; ctx.lineWidth=0.8; ctx.beginPath();
      for(let k=0;k<10;k++){ const rr=k%2 ? s*0.5 : s*1.15, an=k*Math.PI/5-Math.PI/2;
        if(k) ctx.lineTo(Math.cos(an)*rr,Math.sin(an)*rr); else ctx.moveTo(Math.cos(an)*rr,Math.sin(an)*rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    default:                                           // chip, crumb: a little lump
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(-s*0.75,-s*0.15); ctx.lineTo(-s*0.1,-s*0.62); ctx.lineTo(s*0.72,-s*0.2);
      ctx.lineTo(s*0.45,s*0.5); ctx.lineTo(-s*0.5,s*0.48); ctx.closePath(); ctx.fill();
      ctx.strokeStyle=edge; ctx.lineWidth=0.8; ctx.stroke();
      ctx.strokeStyle="rgba(255,255,255,.4)"; ctx.lineWidth=0.9; ctx.beginPath(); ctx.moveTo(-s*0.55,-s*0.18); ctx.lineTo(-s*0.1,-s*0.48); ctx.stroke();
  }
}
function drawParts(world,camX,camY){
  for(const p of PARTS){ if(p.world!==world) continue;
    if(p.shape){                                      // a shed piece: whole for most of its fall, gone at the end
      ctx.save(); ctx.globalAlpha=Math.min(1,(1-p.t/p.life)/0.3)*p.a0;
      ctx.translate(p.x-(world?camX:0), p.y-(world?camY:0)); ctx.rotate(p.rot||0); shedShape(p.shape,p.s,p.col); ctx.restore(); continue; }
    const a=1-p.t/p.life;
    ctx.save(); ctx.globalAlpha=a*p.a0; ctx.fillStyle=p.col;
    ctx.beginPath(); ctx.arc(p.x-(world?camX:0), p.y-(world?camY:0), p.r*(0.6+0.4*a), 0, 7);
    ctx.fill(); ctx.restore(); }
}
function burstAt(x,y,col,n){                       // radial impact burst
  for(let i=0;i<n;i++){ const an=Math.random()*7, sp=60+Math.random()*120;
    spawnPart({x,y:y-6,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp-20,grav:140,
      r:2+Math.random()*2.4,life:0.45+Math.random()*0.25,col,a0:0.95}); }
}
function riseAt(x,y,col,n,down){                   // rising sparkles (down=falling)
  for(let i=0;i<n;i++) spawnPart({x:x+Math.random()*70-35,y:y+20-Math.random()*20,
    vx:Math.random()*10-5, vy:(down?1:-1)*(34+Math.random()*30),
    r:1.6+Math.random()*1.6, life:0.7+Math.random()*0.3, col});
}
