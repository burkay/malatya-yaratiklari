"use strict";
/* ============================================================
   scenery — what the outdoors looks like (v2.3):
   · ground tiles with edges (paths that join up, water with banks)
   · trees per climate, boulders, signs, gates, village props
   · buildings drawn as whole regional houses (flat earth roofs)
   · one landmark per village
   · drawWorld: ground first, then everything tall sorted by its
     baseline, so the player walks behind tree tops and roofs
   · the layered battle backdrop (bg)
   All coordinates are stage px; nothing here changes game rules.
   ============================================================ */
const PATHLIKE=new Set([T_PATH,T_BRIDGE,T_GATE,T_DOOR]);
const tileAt=(x,y)=>(x>=0&&y>=0&&x<MAPW&&y<MAPH) ? MAP[y][x] : -1;
// stable pseudo-random 0..1 per tile (variation without storing anything)
function hash2(x,y){
  let h=Math.imul(x,374761393)^Math.imul(y,668265263);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
// rounded rect, one radius per corner [tl,tr,br,bl]
function rr4(x,y,w,h,r){
  ctx.beginPath(); ctx.moveTo(x+r[0],y);
  ctx.lineTo(x+w-r[1],y); ctx.arcTo(x+w,y,x+w,y+r[1],r[1]);
  ctx.lineTo(x+w,y+h-r[2]); ctx.arcTo(x+w,y+h,x+w-r[2],y+h,r[2]);
  ctx.lineTo(x+r[3],y+h); ctx.arcTo(x,y+h,x,y+h-r[3],r[3]);
  ctx.lineTo(x,y+r[0]); ctx.arcTo(x,y,x+r[0],y,r[0]); ctx.closePath();
}

/* ---------- ground ---------- */
// shadeHex with a memo: ground and trees ask for the same few tones every frame.
// (Named tint, not tone: audio.js has a tone() and a later script silently replaces an earlier one's function.)
const TONES={};
function tint(hex,f){ const k=hex+f; return TONES[k] || (TONES[k]=shadeHex(hex,f)); }
const climOf=()=>(AREAS[AREA]||{}).climate;
const PATH_COL={iliman:"#caa86a", kanyon:"#b9ad8e", volkanik:"#93806a", bozkir:"#d2b77c", karli:"#d8cdb4", yagmurli:"#94876a", sicak:"#e0c48a", ruzgarli:"#c2ad7c"};
function grassBase(sx,sy,gx,gy){
  const h=hash2(gx,gy), h2=(h*97)%1, fl=CLIM.flora;
  ctx.fillStyle=CLIM.grassA; ctx.fillRect(sx,sy,TILE,TILE);
  if(h<0.5){                                           // soft lighter patch instead of a checkerboard
    ctx.fillStyle=CLIM.grassB; ctx.beginPath();
    ctx.ellipse(sx+8+h*46, sy+9+h2*24, 12, 7, h*3, 0, 7); ctx.fill();
  }
  if(fl==="snow"){                                     // snow: blue hollows and a glint
    ctx.fillStyle="rgba(120,160,200,.16)"; ctx.beginPath(); ctx.ellipse(sx+10+h2*20,sy+26-h*14,7,2.6,0,0,7); ctx.fill();
    if(h>0.7){ ctx.fillStyle="rgba(255,255,255,.9)"; ctx.fillRect(sx+6+h2*26,sy+8+h*20,1.6,1.6); }
    return;
  }
  if(fl==="ember"){                                    // scorched earth: cracks and cinders
    const cx=sx+8+h*20, cy=sy+9+h2*16;
    ctx.strokeStyle="rgba(40,20,10,.22)"; ctx.lineWidth=1; ctx.beginPath();
    ctx.moveTo(cx,cy); ctx.lineTo(cx+6,cy+4); ctx.lineTo(cx+4,cy+10); ctx.moveTo(cx+6,cy+4); ctx.lineTo(cx+12,cy+3); ctx.stroke();
    if(h>0.6){ ctx.fillStyle="rgba(30,18,14,.35)"; ctx.beginPath(); ctx.arc(sx+30-h2*18,sy+30-h*14,1.6,0,7); ctx.fill(); }
    return;
  }
  const tuft=(x,y,c)=>{ ctx.fillStyle=c; ctx.beginPath();   // three blades
    ctx.moveTo(x,y); ctx.lineTo(x-1.2,y-5.5); ctx.lineTo(x+1,y); ctx.lineTo(x+2.6,y-6.5); ctx.lineTo(x+3.2,y);
    ctx.lineTo(x+5.8,y-4.5); ctx.lineTo(x+5.2,y); ctx.closePath(); ctx.fill(); };
  tuft(sx+4+((h*53)%1)*27, sy+12+((h*31)%1)*22, fl==="steppe" ? "rgba(90,70,20,.22)" : "rgba(0,40,0,.16)");
  tuft(sx+30-h2*24, sy+34-((h*19)%1)*20, "rgba(255,255,255,.13)");
  if(h>0.86 && fl!=="steppe"){                         // a daisy or a buttercup now and then
    ctx.fillStyle=h>0.93 ? "#fff6d8" : "#ffe27a"; ctx.beginPath(); ctx.arc(sx+12+h2*16,sy+10+h2*18,1.5,0,7); ctx.fill();
  } else if(h<0.07){                                   // or a pebble
    ctx.fillStyle="rgba(0,0,0,.14)"; ctx.beginPath(); ctx.ellipse(sx+10+h2*20,sy+28,2.6,1.6,0,0,7); ctx.fill();
  }
}
function drawWater(sx,sy,gx,gy){
  const h=hash2(gx*3+5,gy*5+1), cl=climOf();
  ctx.fillStyle=CLIM.water; ctx.fillRect(sx,sy,TILE,TILE);
  const ph=CLOCK*1.7+(gx*7+gy*13)*0.6;                  // per-tile phase → no lockstep shimmer
  ctx.strokeStyle="rgba(255,255,255,.22)"; ctx.lineWidth=1.6; ctx.lineCap="round";
  for(let i=0;i<3;i++){ const yy=sy+8+i*12+Math.sin(ph+i*2.1)*1.6, x0=sx+4+((i*13+gx*5)%9), len=14+((i*7+gy*3)%10);
    ctx.beginPath(); ctx.moveTo(x0,yy); ctx.quadraticCurveTo(x0+len/2,yy+2.5+Math.sin(ph*1.3+i)*1.6,x0+len,yy); ctx.stroke(); }
  const g=(CLOCK*0.7+h*5)%1;                            // a glint of sun
  if(h>0.5 && g<0.3){ ctx.fillStyle=`rgba(255,255,255,${(0.75*(1-g/0.3)).toFixed(2)})`; ctx.fillRect(sx+8+h*22,sy+6+((h*41)%1)*26,2,2); }
  const land=(dx,dy)=>{ const n=tileAt(gx+dx,gy+dy); return n!==T_WATER && n!==T_BRIDGE && n!==-1; };
  const N=land(0,-1), S=land(0,1), W=land(-1,0), E=land(1,0);
  if(!N && !S && !W && !E){                             // open water: an ice floe or a lily pad now and then
    if(cl==="karli"){ if(h>0.72){ ctx.fillStyle="rgba(240,248,255,.82)"; ctx.beginPath(); ctx.ellipse(sx+20+Math.sin(ph*0.3)*2,sy+20,9,5,h*3,0,7); ctx.fill(); } }
    else if(cl!=="volkanik" && h>0.84){ const lx=sx+14+h*10, ly=sy+16+((h*29)%1)*10+Math.sin(ph*0.5)*0.8;
      ctx.fillStyle="#3f8a4a"; ctx.beginPath(); ctx.moveTo(lx,ly); ctx.arc(lx,ly,6,0.35,6.0); ctx.closePath(); ctx.fill();
      ctx.fillStyle="#56a45c"; ctx.beginPath(); ctx.arc(lx-1.5,ly-1.5,2.6,0,7); ctx.fill();
      if(h>0.93){ ctx.fillStyle="#ffd6e4"; ctx.beginPath(); ctx.arc(lx+2,ly+1,2.1,0,7); ctx.fill();
        ctx.fillStyle="#f3d23a"; ctx.beginPath(); ctx.arc(lx+2,ly+1,0.8,0,7); ctx.fill(); } }
  }
  if(N){ ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(sx,sy,TILE,6); }               // the bank's shade
  ctx.fillStyle="rgba(255,255,255,.34)";                                              // foam that breathes along the shore
  const f=1.5+Math.sin(ph)*0.35;
  if(N) for(let i=0;i<4;i++){ ctx.beginPath(); ctx.ellipse(sx+5+i*10,sy+6.6+((i+gx)%2)*0.8,5.2,f,0,0,7); ctx.fill(); }
  if(S) for(let i=0;i<4;i++){ ctx.beginPath(); ctx.ellipse(sx+5+i*10,sy+TILE-2.4-((i+gx)%2)*0.8,5.2,f,0,0,7); ctx.fill(); }
  if(W) for(let i=0;i<4;i++){ ctx.beginPath(); ctx.ellipse(sx+2.2+((i+gy)%2)*0.8,sy+5+i*10,f,5.2,0,0,7); ctx.fill(); }
  if(E) for(let i=0;i<4;i++){ ctx.beginPath(); ctx.ellipse(sx+TILE-2.2-((i+gy)%2)*0.8,sy+5+i*10,f,5.2,0,0,7); ctx.fill(); }
}
function drawPathTile(sx,sy,gx,gy){
  const p=(dx,dy)=>{ const n=tileAt(gx+dx,gy+dy); return n===-1 || PATHLIKE.has(n); };
  const n=p(0,-1), s=p(0,1), w=p(-1,0), e=p(1,0), R=11, I=3;
  const x=sx+(w?0:I), y=sy+(n?0:I), wd=TILE-(w?0:I)-(e?0:I), ht=TILE-(n?0:I)-(s?0:I);
  const rad=[(!n&&!w)?R:0,(!n&&!e)?R:0,(!s&&!e)?R:0,(!s&&!w)?R:0];
  ctx.fillStyle="rgba(0,0,0,.16)"; rr4(x,y+2,wd,ht,rad); ctx.fill();                   // worn edge
  ctx.fillStyle=PATH_COL[climOf()]||"#caa86a"; rr4(x,y,wd,ht,rad); ctx.fill();
  const h=hash2(gx+11,gy+5), h2=(h*71)%1;
  ctx.fillStyle="rgba(0,0,0,.12)";                                                     // pebbles
  ctx.beginPath(); ctx.arc(sx+9+h*22,sy+10+h2*20,1.8,0,7);
  ctx.arc(sx+28-h*14,sy+29-((h*37)%1)*12,1.4,0,7); ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.16)"; ctx.beginPath(); ctx.arc(sx+18+h2*14,sy+20-h*10,1.2,0,7); ctx.fill();
  if(CLIM.flora!=="snow" && CLIM.flora!=="ember"){                                     // grass creeping in over the open edges
    ctx.fillStyle=CLIM.grassB;
    const blade=(bx,by,d)=>{ ctx.beginPath(); ctx.moveTo(bx-2.2,by); ctx.lineTo(bx,by+d*5.5); ctx.lineTo(bx+2.2,by); ctx.closePath(); ctx.fill(); };
    if(!n){ blade(sx+8+h*24,sy+I,1); if(h>0.4) blade(sx+30-h2*18,sy+I,1); }
    if(!s){ blade(sx+10+h2*22,sy+TILE-I,-1); if(h<0.6) blade(sx+28-h*16,sy+TILE-I,-1); }
  }
}
function drawBridgeTile(sx,sy){
  ctx.fillStyle="#8a5a2f"; ctx.fillRect(sx+2,sy,TILE-4,TILE);
  ctx.strokeStyle="rgba(0,0,0,.28)"; ctx.lineWidth=2;
  for(let i=0;i<4;i++){ ctx.beginPath(); ctx.moveTo(sx+2,sy+i*10+1); ctx.lineTo(sx+TILE-2,sy+i*10+1); ctx.stroke(); }
  ctx.fillStyle="#5e3f26"; ctx.fillRect(sx+1,sy,4,TILE); ctx.fillRect(sx+TILE-5,sy,4,TILE);   // rails
}
// base layer of one outdoor tile
function drawGround(t,sx,sy,gx,gy){
  if(t===T_WATER){ drawWater(sx,sy,gx,gy); return; }
  if(t===T_BRIDGE){ drawWater(sx,sy,gx,gy); drawBridgeTile(sx,sy); return; }
  if(t===T_PATH||t===T_GATE){ grassBase(sx,sy,gx,gy); drawPathTile(sx,sy,gx,gy); return; }
  if(t===T_GRASS||t===T_TALL||t===T_FLOW||t===T_SNOW){ drawTile(t,sx,sy,gx,gy); return; }   // world.js: flora details
  grassBase(sx,sy,gx,gy);                               // under trees, rocks, buildings, props
}

/* ---------- ground cache ----------
   Most of the ground never changes, yet painting it tile by tile was half the cost of every frame.
   It is painted once into canvases of 8×8 tiles (at the stage's backing scale) and blitted; only the
   tiles that move — water, tall grass, flowers — are still drawn live on top. The cache belongs to
   one area at one scale; the least recently used chunk goes when there are more than 18. */
const GCH=8, GROUND_CACHE={area:null, scale:0, chunks:new Map(), tick:0};
const groundMoves=t=>t===T_WATER||t===T_BRIDGE||t===T_TALL||t===T_FLOW;
function groundChunk(cx,cy){
  const key=cx+","+cy, GC=GROUND_CACHE; let c=GC.chunks.get(key);
  if(!c){
    const sz=GCH*TILE, cv=document.createElement("canvas"); cv.width=cv.height=Math.ceil(sz*GC.scale);
    const g=cv.getContext("2d"); g.setTransform(GC.scale,0,0,GC.scale,0,0);
    withCtx(g,()=>{ ctx.fillStyle=CLIM.grassA; ctx.fillRect(0,0,sz,sz);
      for(let y=cy*GCH;y<Math.min(MAPH,(cy+1)*GCH);y++) for(let x=cx*GCH;x<Math.min(MAPW,(cx+1)*GCH);x++){
        const t=MAP[y][x]; if(t===T_WATER||t===T_BRIDGE) continue;            // repainted whole every frame
        drawGround((t===T_TALL||t===T_FLOW) ? T_GRASS : t, (x-cx*GCH)*TILE, (y-cy*GCH)*TILE, x, y); } });
    c={cv, used:0}; GC.chunks.set(key,c);
  }
  return c;
}
function drawGroundCached(camX,camY,x0,y0,x1,y1){
  const GC=GROUND_CACHE, sc=TOUCH ? Math.min(DPR,2) : DPR, sz=GCH*TILE;
  if(GC.area!==AREA || GC.scale!==sc){ GC.chunks.clear(); GC.area=AREA; GC.scale=sc; }
  GC.tick++;
  ctx.fillStyle=CLIM.grassA; ctx.fillRect(0,0,W,H);      // no hairline seams between chunks at odd scales
  for(let cy=Math.floor(y0/GCH); cy<=Math.floor(y1/GCH); cy++) for(let cx=Math.floor(x0/GCH); cx<=Math.floor(x1/GCH); cx++){
    const c=groundChunk(cx,cy); c.used=GC.tick; ctx.drawImage(c.cv, cx*sz-camX, cy*sz-camY, sz, sz); }
  if(GC.chunks.size>18){ let old=null, ok=null; for(const [k,c] of GC.chunks) if(!old || c.used<old.used){ old=c; ok=k; } GC.chunks.delete(ok); }
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const t=MAP[y][x]; if(!groundMoves(t)) continue;    // what moves is drawn live
    const sx=x*TILE-camX, sy=y*TILE-camY;
    if(t===T_WATER) drawWater(sx,sy,x,y); else if(t===T_BRIDGE){ drawWater(sx,sy,x,y); drawBridgeTile(sx,sy); } else drawTile(t,sx,sy,x,y,true); }
}

/* ---------- tall things on single tiles ---------- */
// Which tree grows here: every climate has its own one or two.
function treeKind(h){
  const c=climOf();
  if(c==="karli") return "pine";
  if(c==="volkanik") return "charred";
  if(c==="kanyon") return h<0.45 ? "willow" : "round";
  if(c==="yagmurli") return h<0.3 ? "willow" : "round";
  if(c==="bozkir") return h<0.55 ? "poplar" : "dry";
  if(c==="ruzgarli") return h<0.5 ? "poplar" : "round";
  if(c==="sicak") return h<0.6 ? "umbrella" : "round";
  return "round";
}
// a crown of leaves: every blob gets shade underneath, a lit side and a highlight
function leafy(cx,cy,blobs,A,B){
  ctx.fillStyle=tint(A,-28); for(const [dx,dy,r] of blobs){ ctx.beginPath(); ctx.arc(cx+dx+1.5,cy+dy+2.6,r,0,7); ctx.fill(); }
  ctx.fillStyle=A;           for(const [dx,dy,r] of blobs){ ctx.beginPath(); ctx.arc(cx+dx,cy+dy,r,0,7); ctx.fill(); }
  ctx.fillStyle=B;           for(const [dx,dy,r] of blobs){ ctx.beginPath(); ctx.arc(cx+dx-r*0.28,cy+dy-r*0.3,r*0.62,0,7); ctx.fill(); }
  ctx.fillStyle=tint(B,22);  for(const [dx,dy,r] of blobs){ ctx.beginPath(); ctx.arc(cx+dx-r*0.42,cy+dy-r*0.46,r*0.26,0,7); ctx.fill(); }
}
// a trunk that flares at the root; `lean` tips its top sideways
function trunk(cx,by,w,hgt,lean,col){
  const tx=cx+(lean||0);
  ctx.fillStyle=col||CLIM.treeTrunk; ctx.beginPath();
  ctx.moveTo(cx-w/2-2.2,by); ctx.quadraticCurveTo(cx-w/2,by-3,cx-w/2+(tx-cx)*0.4,by-hgt*0.45); ctx.lineTo(tx-w/2+0.6,by-hgt);
  ctx.lineTo(tx+w/2-0.6,by-hgt); ctx.lineTo(cx+w/2+(tx-cx)*0.4,by-hgt*0.45); ctx.quadraticCurveTo(cx+w/2,by-3,cx+w/2+2.2,by); ctx.closePath(); ctx.fill();
  ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(cx+w/2-2.2+(tx-cx)*0.3,by-hgt*0.9,1.6,hgt*0.8);          // its shaded side
  ctx.fillRect(cx-w/2+1.6,by-hgt*0.55,0.9,hgt*0.3);                                                    // a line of bark
}
function drawTree(sx,sy,gx,gy){
  const h=hash2(gx*3+1,gy*7+2), cx=sx+TILE/2, by=sy+TILE-4, kind=treeKind(h), windy=CLIM.weather==="wind";
  const sway=Math.sin(CLOCK*(windy?1.9:1.1)+gx*0.9+gy*1.7)*(windy?2.2:1.1), lean=windy?4:0;
  const A=CLIM.treeA, B=CLIM.treeB;
  ctx.fillStyle="rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(cx+3,by+1,15,6,0,0,7); ctx.fill();
  if(kind==="pine"){                                   // dark boughs under snow
    trunk(cx,by,6,13,0);
    for(let i=0;i<3;i++){ const w=18-i*4, y0=by-9-i*12, tipx=cx+sway*(i+1)*0.3;
      ctx.fillStyle=i%2 ? "#2f5d4a" : "#244a3c"; ctx.beginPath(); ctx.moveTo(cx-w,y0);
      ctx.quadraticCurveTo(cx-w*0.5,y0+3.5,cx,y0+1); ctx.quadraticCurveTo(cx+w*0.5,y0+3.5,cx+w,y0); ctx.lineTo(tipx,y0-19); ctx.closePath(); ctx.fill();
      ctx.fillStyle=A; ctx.beginPath(); ctx.moveTo(cx-w*0.62,y0-7);                         // snow lying on the bough
      ctx.quadraticCurveTo(cx-w*0.3,y0-3.5,cx,y0-6.5); ctx.quadraticCurveTo(cx+w*0.3,y0-3,cx+w*0.6,y0-7.5); ctx.lineTo(tipx,y0-19); ctx.closePath(); ctx.fill();
      ctx.fillStyle=B; ctx.beginPath(); ctx.moveTo(cx+w*0.1,y0-6.3); ctx.quadraticCurveTo(cx+w*0.34,y0-3,cx+w*0.6,y0-7.5); ctx.lineTo(tipx+1,y0-17); ctx.closePath(); ctx.fill(); }
  } else if(kind==="poplar"){                          // kavak: tall and narrow
    trunk(cx,by,5,17,lean*0.5);
    const q=lean*0.5+sway;
    leafy(cx,by,[[q*0.2,-23,8],[q*0.45,-33,9],[q*0.7,-43,8],[q,-52,5.6]],A,B);
  } else if(kind==="willow"){                          // söğüt: a dome with hanging strands
    trunk(cx,by,6.5,17,0);
    ctx.lineCap="round"; ctx.lineWidth=2.6;
    for(let i=0;i<7;i++){ const x0=cx-16+i*5.4, dr=sway*1.6+Math.sin(CLOCK*1.4+i)*0.8;
      ctx.strokeStyle=i%2 ? A : tint(A,-22); ctx.beginPath(); ctx.moveTo(x0,by-30);
      ctx.quadraticCurveTo(x0+(i-3)*0.8,by-20,x0+(i-3)*0.9+dr,by-9-((i*3)%4)); ctx.stroke(); }
    leafy(cx,by,[[-10,-29,10],[10,-29,10],[sway*0.5,-36,13]],A,B);
  } else if(kind==="umbrella"){                        // a wide flat crown on a tall bare trunk
    trunk(cx,by,5,25,sway*0.4);
    ctx.strokeStyle=CLIM.treeTrunk; ctx.lineWidth=2.2; ctx.lineCap="round"; ctx.beginPath();
    ctx.moveTo(cx,by-22); ctx.lineTo(cx-9+sway*0.5,by-31); ctx.moveTo(cx,by-22); ctx.lineTo(cx+9+sway*0.5,by-31); ctx.stroke();
    const q=sway*0.6;
    leafy(cx,by,[[-13+q,-33,7.5],[13+q,-33,7.5],[-5+q,-37,8.5],[6+q,-38,8.5],[q,-34,7]],A,B);
  } else if(kind==="dry"){                             // a steppe tree: more branch than leaf
    trunk(cx,by,6,13,0);
    ctx.strokeStyle=CLIM.treeTrunk; ctx.lineWidth=2.6; ctx.lineCap="round"; ctx.beginPath();
    ctx.moveTo(cx,by-11); ctx.lineTo(cx-9,by-24); ctx.moveTo(cx,by-11); ctx.lineTo(cx+8,by-26); ctx.moveTo(cx,by-13); ctx.lineTo(cx+sway,by-33); ctx.stroke();
    leafy(cx,by,[[-10,-27,7],[9,-29,7.5],[sway,-37,8]],A,B);
  } else if(kind==="charred"){                         // burnt bare, with embers still alive in it
    trunk(cx,by,7,20,0,"#2a1c18");
    ctx.strokeStyle="#2a1c18"; ctx.lineWidth=3; ctx.lineCap="round"; ctx.beginPath();
    ctx.moveTo(cx,by-17); ctx.lineTo(cx-11,by-30); ctx.lineTo(cx-13,by-38); ctx.moveTo(cx,by-18); ctx.lineTo(cx+10,by-31); ctx.lineTo(cx+15,by-34);
    ctx.moveTo(cx,by-19); ctx.lineTo(cx+1+sway*0.5,by-42); ctx.moveTo(cx-6,by-25); ctx.lineTo(cx-3,by-33); ctx.stroke();
    ctx.fillStyle="#3a2a24"; for(const [dx,dy,r] of [[-12,-37,5],[13,-34,4.5],[1,-42,5.5]]){ ctx.beginPath(); ctx.arc(cx+dx,by+dy,r,0,7); ctx.fill(); }
    for(const [dx,dy,k] of [[-11,-33,0],[9,-30,1.7],[2,-40,3.1],[-3,-26,4.4]]){ const g=0.55+0.45*Math.sin(CLOCK*3+k+gx);
      ctx.fillStyle=`rgba(255,150,60,${(0.22*g).toFixed(2)})`; ctx.beginPath(); ctx.arc(cx+dx,by+dy,5,0,7); ctx.fill();
      ctx.fillStyle=CLIM.accent; ctx.beginPath(); ctx.arc(cx+dx,by+dy,1.4+g*0.8,0,7); ctx.fill(); }
  } else {                                             // a round crown: the apricot of the orchards, or its cousins
    trunk(cx,by,7.5,16,lean);
    const q=lean+sway;
    leafy(cx,by,[[-9+lean*0.6,-25,11],[9+lean*0.8,-24,11],[lean*0.7,-23,9],[q,-35,13]],A,B);
    if(CLIM.flora==="apricot" && flag("ending")){       // the seal is back: the orchards blossom
      for(const [dx,dy,c] of [[-11,-25,0],[-4,-20,1],[6,-22,0],[12,-29,1],[2,-38,0],[-6,-33,1],[8,-36,0],[-1,-28,1]]){
        ctx.fillStyle=c ? "#ffc4d9" : "#fff3f8"; ctx.beginPath(); ctx.arc(cx+dx+q*0.5,by+dy,2.8,0,7); ctx.fill(); } }
    else if(CLIM.flora==="apricot" && h>0.35){           // fruit on the branch
      for(const [dx,dy] of [[-10,-24],[6,-21],[2,-37],[11,-30]]){
        ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.arc(cx+dx+q*0.5,by+dy,2.7,0,7); ctx.fill();
        ctx.fillStyle="rgba(255,255,255,.45)"; ctx.beginPath(); ctx.arc(cx+dx+q*0.5-0.8,by+dy-0.9,0.9,0,7); ctx.fill(); } }
  }
}
function drawRock(sx,sy,gx,gy){
  const h=hash2(gx*5+3,gy*3+7), h2=(h*13)%1, cx=sx+TILE/2, by=sy+TILE-5, R=CLIM.rock, fl=CLIM.flora, cl=climOf();
  ctx.fillStyle="rgba(0,0,0,.16)"; ctx.beginPath(); ctx.ellipse(cx+2,by+2,17,6,0,0,7); ctx.fill();
  const a=14+h*4, b=18+h2*5, k=0.8+((h*29)%1)*0.32, mossy=((h*7)%1)>0.5, cracked=((h*11)%1)>0.35;
  ctx.save(); ctx.translate(cx,by); ctx.scale(h2>0.5?-k:k,k); ctx.translate(-cx,-by);   // each rock its own size, some mirrored
  if(h>0.4){ ctx.fillStyle=tint(R,-34); ctx.beginPath(); ctx.ellipse(cx+14,by-2,5.5,4,0,0,7); ctx.fill();          // a smaller stone beside it
    ctx.fillStyle=tint(R,-6); ctx.beginPath(); ctx.ellipse(cx+13.4,by-3,4,2.6,0,0,7); ctx.fill(); }
  ctx.fillStyle=tint(R,-28); ctx.beginPath();                                                                      // the mass of it
  ctx.moveTo(cx-17,by); ctx.lineTo(cx-a,by-b*0.7); ctx.lineTo(cx-5,by-b-6); ctx.lineTo(cx+9,by-b-2);
  ctx.lineTo(cx+17,by-b*0.45); ctx.lineTo(cx+16,by); ctx.closePath(); ctx.fill();
  ctx.fillStyle=R; ctx.beginPath();                                                                                // the face it shows
  ctx.moveTo(cx-a+1,by-b*0.7); ctx.lineTo(cx-5,by-b-6); ctx.lineTo(cx+9,by-b-2); ctx.lineTo(cx+4,by-b*0.5); ctx.lineTo(cx-8,by-b*0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle=tint(R,20); ctx.beginPath();                                                                       // lit from the upper left
  ctx.moveTo(cx-a+1,by-b*0.7); ctx.lineTo(cx-5,by-b-6); ctx.lineTo(cx-1,by-b*0.62); ctx.lineTo(cx-8,by-b*0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.14)"; ctx.beginPath();
  ctx.moveTo(cx-5,by-b-6); ctx.lineTo(cx+9,by-b-2); ctx.lineTo(cx+2,by-b+3); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = fl==="ember" ? `rgba(255,130,50,${(0.5+0.3*Math.sin(CLOCK*2.2+gx*3)).toFixed(2)})` : "rgba(0,0,0,.22)";   // a crack (it glows on the volcano)
  if(cracked || fl==="ember"){ ctx.lineWidth=1.1; ctx.beginPath(); ctx.moveTo(cx+4,by-b*0.5); ctx.lineTo(cx+7,by-b*0.25); ctx.lineTo(cx+5,by-3); ctx.moveTo(cx+7,by-b*0.25); ctx.lineTo(cx+12,by-b*0.2); ctx.stroke(); }
  if(fl==="snow"){ ctx.fillStyle="rgba(255,255,255,.92)"; ctx.beginPath(); ctx.ellipse(cx+1,by-b-3,9.5,3.6,0.1,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx-9,by-b*0.66,4.5,2,-0.5,0,7); ctx.fill(); }
  else if(mossy && (cl==="iliman"||cl==="kanyon"||cl==="yagmurli"||cl==="ruzgarli")){                               // moss where it is damp
    ctx.fillStyle="rgba(70,130,60,.55)"; ctx.beginPath(); ctx.ellipse(cx-7,by-b*0.72,6,2.6,-0.5,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx-12,by-3,5,2.2,0,0,7); ctx.fill(); }
  else if(fl==="steppe"){ ctx.fillStyle="rgba(226,206,120,.6)";                                                     // lichen where it is dry
    for(const [dx,dy] of [[-6,-b*0.6],[2,-b*0.8],[-10,-b*0.35]]){ ctx.beginPath(); ctx.arc(cx+dx,by+dy,1.5,0,7); ctx.fill(); } }
  ctx.restore();
}
function drawSign(sx,sy){
  ctx.fillStyle="rgba(0,0,0,.16)"; ctx.beginPath(); ctx.ellipse(sx+TILE/2+2,sy+TILE-4,9,3.5,0,0,7); ctx.fill();
  ctx.fillStyle="#6b4a2a"; ctx.fillRect(sx+TILE/2-2,sy+18,4,18);
  ctx.fillStyle="#d8b877"; roundRect(sx+7,sy+6,TILE-14,16,3); ctx.fill();
  ctx.strokeStyle="#8a6a3a"; ctx.lineWidth=1.5; ctx.stroke();
  ctx.fillStyle="rgba(90,60,30,.6)"; ctx.fillRect(sx+12,sy+11,16,2); ctx.fillRect(sx+12,sy+15,11,2);
}
/* ---------- village gates ----------
   The way out of a village is a gatehouse you cannot miss: towers, a stretch of wall, the name of
   where the road goes on a board, marks on the ground that run the way you walk. A barred gate
   (a story lock) shows a bar, a padlock and red marks instead.
   A gate is two tiles wide (bigMap); the first tile of the pair draws all of it. */
function gateInfo(gx,gy){
  const o = gx<=3 ? "W" : gx>=MAPW-4 ? "E" : gy<=3 ? "N" : "S", side=o==="W"||o==="E";
  if(side ? tileAt(gx,gy-1)===T_GATE : tileAt(gx-1,gy)===T_GATE) return null;
  const ex=EXITS[gx+","+gy]||{};
  return {o, side, name:(AREAS[ex.to]||{}).name||"", locked:!!(ex.lock && !flag(ex.lock.flag))};
}
// a square tower seen from the front: x = its centre, baseY = its foot
function gateTower(x,baseY,w,h,st){
  ctx.fillStyle="rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x+2,baseY,w*0.64,4.5,0,0,7); ctx.fill();
  ctx.fillStyle=st; ctx.fillRect(x-w/2,baseY-h,w,h);
  ctx.fillStyle=tint(st,22); ctx.fillRect(x-w/2,baseY-h,4,h);
  ctx.fillStyle=tint(st,-26); ctx.fillRect(x+w/2-5,baseY-h,5,h);
  ctx.fillStyle="rgba(0,0,0,.13)";
  for(let r=0;r<Math.floor(h/9);r++){ ctx.fillRect(x-w/2,baseY-9-r*9,w,1); ctx.fillRect(x-w/2+((r%2)?6:14),baseY-9-r*9,1,9); }
  ctx.fillStyle=st; ctx.fillRect(x-w/2-3,baseY-h-5,w+6,7);                               // its head steps out
  for(let i=0;i<3;i++) ctx.fillRect(x-w/2-3+i*(w/2),baseY-h-12,6,8);                      // merlons
  ctx.fillStyle=tint(st,-26); ctx.fillRect(x-w/2-3,baseY-h+2,w+6,1.6);
  ctx.fillStyle="#3a3340"; rr4(x-2.5,baseY-h+11,5,12,[2.5,2.5,0,0]); ctx.fill();           // an arrow slit
}
function gateLantern(x,y){
  ctx.fillStyle="#2c2a2e"; ctx.fillRect(x-3,y-5,6,1.6); roundRect(x-2.8,y-3.4,5.6,8,1.6); ctx.fill();
  ctx.fillStyle=NIGHT>0.05 ? "#fff0b0" : "#e8dcb4"; ctx.fillRect(x-1.6,y-2.2,3.2,5.6);
  if(NIGHT>0.05){ ctx.save(); ctx.globalAlpha=NIGHT*0.36; ctx.fillStyle="#ffcb6b"; ctx.beginPath(); ctx.arc(x,y,17,0,7); ctx.fill(); ctx.restore(); }
}
function gatePennant(x,y,col){
  const sw=Math.sin(CLOCK*2.6+x*0.1)*1.8;
  ctx.fillStyle="#5e4530"; ctx.fillRect(x-0.9,y-20,1.8,20);
  ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(x+1,y-19.5); ctx.lineTo(x+16,y-16+sw); ctx.lineTo(x+1,y-11); ctx.closePath(); ctx.fill();
}
// the board that says where the road goes; dir: −1 / 1 an arrow at that end, 0 none
function gatePlate(cx,cy,text,locked,dir){
  ctx.save(); ctx.font="bold 12px 'Segoe UI',system-ui,sans-serif"; ctx.textBaseline="middle"; ctx.textAlign="center";
  const tw=Math.ceil(ctx.measureText(text).width), w=tw+26+(locked?14:0)+(dir?10:0), h=22, x=cx-w/2, y=cy-h/2;
  ctx.fillStyle="rgba(0,0,0,.28)"; roundRect(x+1.5,y+2.5,w,h,5); ctx.fill();
  ctx.fillStyle="#5e3f26"; roundRect(x,y,w,h,5); ctx.fill();
  ctx.fillStyle=locked ? "#7d766c" : "#9a6c3e"; roundRect(x+2,y+2,w-4,h-4,3.5); ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(x+4,y+3,w-8,2);
  const tx=cx+(locked?7:0)-(dir?dir*5:0);
  ctx.fillStyle="rgba(40,24,10,.55)"; ctx.fillText(text,tx+0.8,cy+1.6); ctx.fillStyle="#fff6dc"; ctx.fillText(text,tx,cy+0.6);
  if(dir){ const ax=dir>0 ? x+w-9 : x+9; ctx.fillStyle="#ffd76a"; ctx.beginPath(); ctx.moveTo(ax-dir*4,cy-5); ctx.lineTo(ax+dir*4,cy); ctx.lineTo(ax-dir*4,cy+5); ctx.closePath(); ctx.fill(); }
  if(locked){ const lx=x+12+(dir<0?10:0); ctx.strokeStyle="#2c2a2e"; ctx.lineWidth=1.8; ctx.beginPath(); ctx.arc(lx,cy-2.5,3.2,Math.PI,0); ctx.stroke();   // a padlock
    ctx.fillStyle="#d9b24a"; roundRect(lx-4.6,cy-2.5,9.2,7.6,1.8); ctx.fill(); ctx.fillStyle="#2c2a2e"; ctx.fillRect(lx-0.8,cy,1.6,2.8); }
  ctx.restore();
}
// marks on the ground that run the way you walk
function gateChevrons(cx,cy,dx,dy,locked){
  ctx.lineWidth=3.4; ctx.lineCap="round"; ctx.lineJoin="round";
  for(let i=0;i<3;i++){ const t=(CLOCK*(locked?0:1.3)+i/3)%1, px=cx+dx*(t*30-15), py=cy+dy*(t*30-15), al=Math.sin(t*Math.PI);
    ctx.strokeStyle=locked ? `rgba(216,60,50,${(al*0.8).toFixed(2)})` : `rgba(255,226,130,${(al*0.95).toFixed(2)})`;
    ctx.beginPath(); ctx.moveTo(px-dy*7-dx*4,py-dx*7-dy*4); ctx.lineTo(px+dx*4,py+dy*4); ctx.lineTo(px+dy*7-dx*4,py+dx*7-dy*4); ctx.stroke(); }
}
const gateStone=()=>(BUILD_STYLE[climOf()]||BUILD_STYLE.iliman).stone;
// West and east gates: the village wall runs north–south; two towers hold the opening and the road runs out between them.
// part "far": the paving, the marks, the north wall and tower, the board.  part "near": the south tower and wall (in front of you).
function drawGateSide(part,sx,sy,gi){
  const E=gi.o==="E", d=E?1:-1, x0=E?sx+TILE:sx, st=gateStone();
  const wall=(y0,y1)=>{ ctx.fillStyle=tint(st,-12); ctx.fillRect(x0-8,y0,16,y1-y0); ctx.fillStyle=tint(st,16); ctx.fillRect(x0-8,y0,4,y1-y0);
    ctx.fillStyle=tint(st,-34); ctx.fillRect(x0+5,y0,3,y1-y0);
    ctx.fillStyle=st; for(let yy=y0+1;yy<y1-5;yy+=11) ctx.fillRect(x0-11,yy,22,5.5); };          // battlements, seen from above
  if(part==="far"){
    ctx.fillStyle=tint(st,8); roundRect(sx+3,sy+3,TILE-6,TILE*2-6,5); ctx.fill();                 // a paved threshold
    ctx.fillStyle="rgba(0,0,0,.14)"; for(let i=1;i<4;i++) ctx.fillRect(sx+3,sy+i*20,TILE-6,1.2); ctx.fillRect(sx+TILE/2,sy+3,1.2,TILE*2-6);
    gateChevrons(sx+TILE/2-d*4,sy+TILE,d,0,gi.locked);
    wall(sy-64,sy-8);
    gateTower(x0,sy+8,26,62,st); gatePennant(x0,sy-66,gi.locked?"#8a8f9a":"#c0452f"); gateLantern(x0-d*17,sy-16);
    if(gi.name) gatePlate(x0-d*74,sy-34,gi.name,gi.locked,d);
    if(gi.locked){ const bx=x0-d*7; ctx.strokeStyle="#3a2618"; ctx.lineWidth=6.5; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(bx,sy+8); ctx.lineTo(bx,sy+TILE*2-2); ctx.stroke();   // a bar across the road
      ctx.strokeStyle="#c0452f"; ctx.lineWidth=4; ctx.setLineDash([7,7]); ctx.beginPath(); ctx.moveTo(bx,sy+8); ctx.lineTo(bx,sy+TILE*2-2); ctx.stroke(); ctx.setLineDash([]); }
  } else {
    wall(sy+TILE*2+12,sy+TILE*2+62);
    gateTower(x0,sy+TILE*2+16,26,54,st); gatePennant(x0,sy+TILE*2-50,gi.locked?"#8a8f9a":"#c0452f"); gateLantern(x0-d*17,sy+TILE*2-8);
  }
}
// North and south gates: a gatehouse across the road — two towers, a wall with an arch between them, the name over the arch.
// part "ground": the marks before it.  part "front": the gatehouse itself.
function drawGateFront(part,sx,sy,gi){
  const N=gi.o==="N", st=gateStone(), cx=sx+TILE, base=sy+TILE-(N?2:18), hgt=N?66:54,   // a south gate stands back a little: the trees in front of it must not hide its arch
        top=base-hgt, aw=54, ah=N?38:34;
  if(part==="ground"){ gateChevrons(cx, N ? base+20 : sy-34, 0, N?-1:1, gi.locked); return; }
  ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(sx-14,base-2,TILE*2+30,6);
  ctx.fillStyle=tint(st,-8); ctx.fillRect(sx-8,top+12,TILE*2+16,hgt-12);                          // the wall between the towers
  ctx.fillStyle="rgba(0,0,0,.12)"; for(let r=0;r<Math.floor((hgt-12)/9);r++){ ctx.fillRect(sx-8,base-9-r*9,TILE*2+16,1); for(let xx=sx-2+(r%2)*9;xx<sx+TILE*2+8;xx+=18) ctx.fillRect(xx,base-9-r*9,1,9); }
  ctx.fillStyle=st; for(let xx=sx-8;xx<sx+TILE*2+4;xx+=12) ctx.fillRect(xx,top+4,8,9);            // battlements
  ctx.fillStyle=tint(st,22); ctx.fillRect(sx-8,top+12,TILE*2+16,2);
  const g=ctx.createLinearGradient(0,base-ah,0,base);                                             // the passage
  if(N){ g.addColorStop(0,"#17121c"); g.addColorStop(1,"#3a2e34"); } else { g.addColorStop(0,"#2a2026"); g.addColorStop(1,PATH_COL[climOf()]||"#caa86a"); }
  ctx.fillStyle=tint(st,-34); rr4(cx-aw/2-4,base-ah-4,aw+8,ah+4,[aw/2,aw/2,0,0]); ctx.fill();      // the stones of the arch
  ctx.fillStyle=g; rr4(cx-aw/2,base-ah,aw,ah,[aw/2-2,aw/2-2,0,0]); ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.25)"; ctx.lineWidth=1; ctx.beginPath();
  for(let i=0;i<7;i++){ const an=Math.PI*(1.08+0.84*i/6), r1=aw/2, r2=aw/2+4, ay=base-ah+aw/2-2; ctx.moveTo(cx+Math.cos(an)*r1,ay+Math.sin(an)*r1); ctx.lineTo(cx+Math.cos(an)*r2,ay+Math.sin(an)*r2); }
  ctx.stroke();
  if(gi.locked){                                                                                  // shut: two leaves, iron bands, a padlock
    ctx.fillStyle="#5a3a22"; rr4(cx-aw/2+2,base-ah+2,aw-4,ah-2,[aw/2-4,aw/2-4,0,0]); ctx.fill();
    ctx.fillStyle="rgba(0,0,0,.28)"; ctx.fillRect(cx-0.8,base-ah+2,1.6,ah-2); for(const px of [-18,-9,9,18]) ctx.fillRect(cx+px,base-ah+8,1,ah-8);
    ctx.fillStyle="#2c2a2e"; ctx.fillRect(cx-aw/2+3,base-ah*0.62,aw-6,2); ctx.fillRect(cx-aw/2+3,base-9,aw-6,2);
    ctx.fillStyle="#d9b24a"; roundRect(cx-4.5,base-ah*0.45,9,8,2); ctx.fill();
  } else {                                                                                        // open: the leaves swung back inside
    ctx.fillStyle="#5a3a22"; ctx.fillRect(cx-aw/2,base-ah+10,6,ah-10); ctx.fillRect(cx+aw/2-6,base-ah+10,6,ah-10);
    ctx.fillStyle="#2c2a2e"; ctx.fillRect(cx-aw/2,base-ah*0.6,6,1.6); ctx.fillRect(cx+aw/2-6,base-ah*0.6,6,1.6);
  }
  gateTower(sx-8,base+4,26,hgt+10,st); gateTower(sx+TILE*2+8,base+4,26,hgt+10,st);
  gatePennant(sx-8,top-16,gi.locked?"#8a8f9a":"#c0452f"); gatePennant(sx+TILE*2+8,top-16,gi.locked?"#8a8f9a":"#c0452f");
  gateLantern(cx-aw/2-9,base-ah*0.55); gateLantern(cx+aw/2+9,base-ah*0.55);
  if(gi.name) gatePlate(cx,top+24,gi.name,gi.locked,0);
}
// every gate tile in view asks to be drawn; the first tile of a pair queues the pieces, each at its own depth
function queueGate(list,x,y,sx,sy){
  const gi=gateInfo(x,y); if(!gi) return;
  if(gi.side){ list.push({k:y*TILE+6, f:()=>drawGateSide("far",sx,sy,gi)}); list.push({k:(y+2)*TILE+18, f:()=>drawGateSide("near",sx,sy,gi)}); }
  else if(gi.o==="N"){ list.push({k:(y+1)*TILE-36, f:()=>drawGateFront("front",sx,sy,gi)}); list.push({k:(y+1)*TILE-35, f:()=>drawGateFront("ground",sx,sy,gi)}); }
  else { list.push({k:(y-1)*TILE+2, f:()=>drawGateFront("ground",sx,sy,gi)}); list.push({k:(y+1)*TILE+26, f:()=>drawGateFront("front",sx,sy,gi)}); }
}
// village props: apricot drying trays, a fountain, a fence, the dolmuş, a garden bed
function drawProp(t,sx,sy,gx,gy){
  if(t===T_SERGI){
    ctx.fillStyle="rgba(0,0,0,.15)"; ctx.fillRect(sx+5,sy+TILE-8,TILE-6,5);
    ctx.fillStyle="#8a6038"; roundRect(sx+3,sy+10,TILE-6,TILE-16,3); ctx.fill();
    ctx.fillStyle="#b8905a"; ctx.fillRect(sx+5,sy+12,TILE-10,TILE-20);
    for(let r=0;r<3;r++) for(let c=0;c<5;c++){                                              // halved apricots in the sun
      ctx.fillStyle=(r+c+gx)%3 ? "#f3a23a" : "#e2881a";
      ctx.beginPath(); ctx.arc(sx+9+c*5.6,sy+16+r*6.4,2.3,0,7); ctx.fill(); }
  } else if(t===T_CESME){
    ctx.fillStyle="rgba(0,0,0,.16)"; ctx.beginPath(); ctx.ellipse(sx+TILE/2+2,sy+TILE-4,15,5,0,0,7); ctx.fill();
    ctx.fillStyle="#b9ad96"; roundRect(sx+9,sy-2,TILE-18,TILE-8,5); ctx.fill();            // the stone back
    ctx.fillStyle="#9a8e78"; rr4(sx+13,sy+4,TILE-26,16,[7,7,0,0]); ctx.fill();             // niche
    ctx.fillStyle="#a89c86"; roundRect(sx+4,sy+TILE-16,TILE-8,12,4); ctx.fill();           // basin
    ctx.fillStyle="#4ea8ff"; roundRect(sx+7,sy+TILE-14,TILE-14,6,3); ctx.fill();
    ctx.strokeStyle="rgba(190,225,255,.9)"; ctx.lineWidth=2;                               // the spout
    ctx.beginPath(); ctx.moveTo(sx+TILE/2,sy+13); ctx.lineTo(sx+TILE/2,sy+TILE-13+Math.sin(CLOCK*9)*1); ctx.stroke();
  } else if(t===T_CIT){
    ctx.fillStyle="#7a5a3a";
    ctx.fillRect(sx,sy+16,TILE,3); ctx.fillRect(sx,sy+25,TILE,3);
    for(const px of [3,18,33]){ ctx.fillRect(sx+px,sy+10,4,24);
      ctx.beginPath(); ctx.moveTo(sx+px,sy+10); ctx.lineTo(sx+px+2,sy+6); ctx.lineTo(sx+px+4,sy+10); ctx.fill(); }
  } else if(t===T_OCAK){ drawPlot(sx,sy,gx,gy);           // yan.js: the bed and what grows in it
  } else if(t===T_KAYIT){                                 // a save stone: a carved stele, its seal glowing
    const cx=sx+TILE/2, by=sy+TILE-4, gl=0.55+Math.sin(CLOCK*2.4)*0.25;
    ctx.fillStyle="rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(cx+2,by,13,4.5,0,0,7); ctx.fill();
    ctx.fillStyle="#8f8672"; rr4(cx-11,by-6,22,7,[2,2,3,3]); ctx.fill();                      // plinth
    ctx.fillStyle="#b9ad96"; rr4(cx-8,by-34,16,30,[8,8,1,1]); ctx.fill();                     // stele
    ctx.fillStyle="rgba(255,255,255,.18)"; ctx.fillRect(cx-8,by-30,4,24);
    ctx.fillStyle="rgba(0,0,0,.14)"; ctx.fillRect(cx-5,by-13,10,1.5); ctx.fillRect(cx-5,by-10,7,1.5);
    const g=ctx.createRadialGradient(cx,by-23,1,cx,by-23,15);
    g.addColorStop(0,`rgba(120,200,255,${gl})`); g.addColorStop(1,"rgba(120,200,255,0)");
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,by-23,15,0,7); ctx.fill();
    ctx.fillStyle="#4ea8ff"; ctx.beginPath(); ctx.moveTo(cx,by-29); ctx.lineTo(cx+4.5,by-23); ctx.lineTo(cx,by-17); ctx.lineTo(cx-4.5,by-23); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#bfe8ff"; ctx.beginPath(); ctx.moveTo(cx,by-26.5); ctx.lineTo(cx+2.2,by-23); ctx.lineTo(cx,by-19.5); ctx.lineTo(cx-2.2,by-23); ctx.closePath(); ctx.fill();
  } else if(t===T_DOLMUS){                                // the village minibus, crates on the roof rack
    const cx=sx+TILE/2, by=sy+TILE-3;
    ctx.fillStyle="rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(cx,by+1,29,6,0,0,7); ctx.fill();
    ctx.fillStyle="#6b4a2a"; ctx.fillRect(cx-21,by-34,36,2.5);                              // roof rack
    ctx.fillStyle="#8a6038"; ctx.fillRect(cx-17,by-41,12,7); ctx.fillRect(cx-3,by-40,11,6);
    ctx.fillStyle="#f3a23a"; for(let i=0;i<3;i++){ ctx.beginPath(); ctx.arc(cx-14+i*3.6,by-42,1.8,0,7); ctx.fill(); }
    ctx.fillStyle="#efe8d4"; rr4(cx-27,by-32,54,26,[9,7,4,4]); ctx.fill();                  // body
    ctx.fillStyle="#2f6fb0"; ctx.fillRect(cx-27,by-17,54,7);                                // the blue band
    ctx.fillStyle="#f3a23a"; ctx.fillRect(cx-27,by-11,54,2);
    ctx.fillStyle=NIGHT>0.05 ? "#f4d98a" : "#3d4d60";                                       // windows (lit at night)
    for(let i=0;i<3;i++){ roundRect(cx-23+i*14,by-29,11,9,2); ctx.fill(); }
    roundRect(cx+19,by-29,6,10,2); ctx.fill();
    ctx.fillStyle="rgba(0,0,0,.18)"; ctx.fillRect(cx+4.5,by-30,1.5,23);                     // the sliding door
    ctx.fillStyle="#22242c"; ctx.beginPath(); ctx.arc(cx-15,by-4,6,0,7); ctx.arc(cx+15,by-4,6,0,7); ctx.fill();
    ctx.fillStyle="#9aa6b0"; ctx.beginPath(); ctx.arc(cx-15,by-4,2.4,0,7); ctx.arc(cx+15,by-4,2.4,0,7); ctx.fill();
    ctx.fillStyle=NIGHT>0.05 ? "#fff0b0" : "#f3d7a0"; ctx.beginPath(); ctx.arc(cx+26,by-13,2.2,0,7); ctx.fill();
    if(NIGHT>0.05){ ctx.save(); ctx.globalAlpha=NIGHT*0.3; ctx.fillStyle="#ffe9a0";
      ctx.beginPath(); ctx.arc(cx+30,by-12,13,0,7); ctx.fill(); ctx.restore(); }
  }
}

/* ---------- buildings: whole houses, not tiles ---------- */
// Find the buildings (connected T_BLD/T_DOOR cells) and what covers what, once per area.
function structuresOf(id){
  const a=AREA_CACHE[id];
  if(a.struct) return a.struct;
  const g=a.grid, H=g.length, Wd=g[0].length, seen=new Set(), bld=[];
  const isB=(x,y)=>x>=0&&y>=0&&x<Wd&&y<H && (g[y][x]===T_BLD||g[y][x]===T_DOOR);
  for(let y=0;y<H;y++) for(let x=0;x<Wd;x++){
    if(!isB(x,y) || seen.has(x+","+y)) continue;
    const b={x0:x,y0:y,x1:x,y1:y,door:null,kind:"house"}, q=[[x,y]]; seen.add(x+","+y);
    while(q.length){ const [cx,cy]=q.pop();
      b.x0=Math.min(b.x0,cx); b.x1=Math.max(b.x1,cx); b.y0=Math.min(b.y0,cy); b.y1=Math.max(b.y1,cy);
      if(g[cy][cx]===T_DOOR) b.door={x:cx,y:cy};
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const k=(cx+dx)+","+(cy+dy);
        if(isB(cx+dx,cy+dy) && !seen.has(k)){ seen.add(k); q.push([cx+dx,cy+dy]); } } }
    const to=b.door && a.exits[b.door.x+","+b.door.y] ? a.exits[b.door.x+","+b.door.y].to : "";
    b.kind = to.startsWith("sifa") ? "healer" : to.startsWith("dukkan") ? "shop"
           : to.startsWith("bekci") ? "hall" : to.startsWith("usta") ? "usta" : "house";
    bld.push(b);
  }
  const land=(a.land||[]), cover=new Set();   // world tiles (bigMap)
  for(const l of land) for(let y=l.y;y<l.y+l.h;y++) for(let x=l.x;x<l.x+l.w;x++) cover.add(x+","+y);
  return a.struct={bld, land, cover};
}
/* How houses are built in each climate (AREAS[id].climate):
   wall: two plaster tones (a house picks one) · roofK: flat (earth roof with beam ends), tile (pitched, tiled)
   or snow (pitched, under snow) · roof colour · stone: plinth, corners and door surround · shut: shutter colours. */
const BUILD_STYLE={
  iliman:  {wall:["#e2cfa6","#d8c090"], roofK:"flat", roof:"#8f7350", stone:"#a59c88", shut:["#3f7a6a","#5a6fa0","#8a5a3a"]},
  kanyon:  {wall:["#d9d6c8","#cdc9b6"], roofK:"flat", roof:"#7d7462", stone:"#7d8694", shut:["#2f6f8f","#3f8f8a","#5e6f86"]},
  volkanik:{wall:["#9a857a","#8d786e"], roofK:"flat", roof:"#5e4a44", stone:"#5a4640", shut:["#b8452f","#8a3a2a","#c9862e"]},
  bozkir:  {wall:["#dcc69c","#d0b888"], roofK:"flat", roof:"#a08a5e", stone:"#b0a284", shut:["#7a5a3a","#5e6a3a","#8a6a3a"]},
  karli:   {wall:["#cfc4b4","#c2b6a4"], roofK:"snow", roof:"#6e5a4a", stone:"#8c96a4", shut:["#7a4a2a","#5e3a2a","#3f5a7a"]},
  yagmurli:{wall:["#e6e0d0","#dad3c0"], roofK:"tile", roof:"#a8523a", stone:"#8a8f86", shut:["#2f6b4a","#3f5f8f","#7a4a3a"]},
  sicak:   {wall:["#f1ead9","#ece0c4"], roofK:"flat", roof:"#c9a878", stone:"#c9b894", shut:["#3a7fb0","#2f9a8a","#d98a2e"]},
  ruzgarli:{wall:["#d9cdb0","#cfc19e"], roofK:"tile", roof:"#8f6a4a", stone:"#9a927e", shut:["#5a7a3a","#7a8a3a","#8a5a3a"]},
};
const FLOWER_COLS=["#e0532f","#f3a23a","#e87fb0","#f4f1e8","#b07bff"];
// like shadeHex, but the result is "#rrggbb" again, so it can be shaded further
const hexShade=(h,f)=>"#"+[16,8,0].map(s=>Math.max(0,Math.min(255,((parseInt(h.slice(1),16)>>s)&255)+f)).toString(16).padStart(2,"0")).join("");
// A window: o = { shut: shutter colour · lit: 0..1, which windows stay dark at night · box: 1.. a flower box (its colours) }
function drawWindow(x,y,o){
  o=o||{};
  const night=NIGHT>0.05, lit=night && (o.lit==null || o.lit>0.24);
  if(o.shut) for(const sx of [x-7,x+13]){                                               // shutters folded back on the wall
    ctx.fillStyle=o.shut; roundRect(sx,y-1,6,17,1.5); ctx.fill();
    ctx.fillStyle="rgba(0,0,0,.22)"; for(let i=0;i<4;i++) ctx.fillRect(sx+1,y+1.5+i*3.8,4,1); }
  ctx.fillStyle="#5e4530"; roundRect(x-1,y-1,14,17,3); ctx.fill();                      // frame
  ctx.fillStyle = lit ? `rgba(255,${200+Math.sin(CLOCK*1.3+x)*12|0},110,${0.35+NIGHT*0.65})` : night ? "#2b3646" : "#587590";
  roundRect(x+1,y+1,10,13,2); ctx.fill();
  if(!night){ ctx.fillStyle="rgba(255,255,255,.26)"; ctx.beginPath();                    // the sky in the glass
    ctx.moveTo(x+1.5,y+8.5); ctx.lineTo(x+7.5,y+1.5); ctx.lineTo(x+10,y+1.5); ctx.lineTo(x+1.5,y+11.5); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = lit ? "rgba(255,244,214,.5)" : "rgba(255,255,255,.5)";                 // curtains drawn back
  ctx.beginPath(); ctx.moveTo(x+1,y+1); ctx.quadraticCurveTo(x+4.6,y+4,x+1,y+9.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x+11,y+1); ctx.quadraticCurveTo(x+7.4,y+4,x+11,y+9.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle="#5e4530"; ctx.fillRect(x+5.2,y+1,1.6,13); ctx.fillRect(x+1,y+7,10,1.6);   // glazing bars
  ctx.fillStyle="#cfc5ae"; ctx.fillRect(x-2.5,y+15.6,17,2.6);                               // sill
  ctx.fillStyle="rgba(0,0,0,.18)"; ctx.fillRect(x-2.5,y+18.2,17,1.2);
  if(o.box){                                                                              // a box of flowers on it
    ctx.fillStyle="#7a5232"; roundRect(x-2,y+15.6,16,5,1.5); ctx.fill();
    for(let i=0;i<5;i++){ const fx=x-0.6+i*3.3, fy=y+14.2-((i*7)%3)*0.7;
      ctx.fillStyle="#3f8a3a"; ctx.beginPath(); ctx.arc(fx,fy+1.3,2,0,7); ctx.fill();
      ctx.fillStyle=FLOWER_COLS[(i+o.box)%FLOWER_COLS.length]; ctx.beginPath(); ctx.arc(fx,fy,1.5,0,7); ctx.fill(); } }
  if(lit){ ctx.save(); ctx.globalAlpha=NIGHT*0.2; ctx.fillStyle="#ffcb6b";
    ctx.beginPath(); ctx.arc(x+6,y+7,16,0,7); ctx.fill(); ctx.restore(); }
}
// A doorway: x = left of the tile, by = its bottom. o = { stone: the surround · wood · lamp: false for none }
function drawDoorway(x,by,o){
  o=o||{};
  const st=o.stone||"#a59c88";
  ctx.fillStyle=shadeHex(st,-22); rr4(x+6.5,by-36,27,36,[12,12,0,0]); ctx.fill();        // stone surround
  ctx.fillStyle=shadeHex(st,12); rr4(x+7.5,by-35,25,35,[11,11,0,0]); ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.2)"; ctx.lineWidth=1; ctx.beginPath();                     // the joints of its arch and jambs
  for(const an of [-0.95,-0.48,0,0.48,0.95]){ ctx.moveTo(x+20+Math.sin(an)*9.6,by-23.5-Math.cos(an)*9.6); ctx.lineTo(x+20+Math.sin(an)*12.4,by-23.5-Math.cos(an)*12.4); }
  for(const yy of [by-8,by-16]){ ctx.moveTo(x+7.5,yy); ctx.lineTo(x+10.4,yy); ctx.moveTo(x+29.6,yy); ctx.lineTo(x+32.5,yy); }
  ctx.stroke();
  ctx.fillStyle="#3a2618"; rr4(x+10,by-32.5,20,32.5,[9.5,9.5,0,0]); ctx.fill();
  ctx.fillStyle=o.wood||"#6b4428"; rr4(x+11,by-31.5,18,31.5,[8.5,8.5,0,0]); ctx.fill();   // two wooden leaves
  ctx.fillStyle="rgba(0,0,0,.16)"; for(const px of [x+14,x+17,x+23,x+26]) ctx.fillRect(px,by-30,0.9,30);
  ctx.fillStyle="rgba(0,0,0,.3)"; ctx.fillRect(x+19.4,by-31.5,1.2,31.5);
  ctx.fillStyle="rgba(255,255,255,.1)"; ctx.fillRect(x+11.6,by-27,1.4,26);
  ctx.fillStyle="#2c2a2e"; ctx.fillRect(x+11,by-22,18,1.5); ctx.fillRect(x+11,by-9,18,1.5);   // iron bands
  ctx.strokeStyle="#d9b24a"; ctx.lineWidth=1.3; ctx.beginPath(); ctx.arc(x+23.6,by-14.6,2,0,7); ctx.stroke();   // ring handle
  ctx.fillStyle="#bdb3a0"; roundRect(x+6,by-2.5,28,4.5,1.5); ctx.fill();                  // doorstep
  ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(x+6,by+1.7,28,1.2);
  if(o.lamp!==false){                                                                    // a lantern beside it, lit after dark
    ctx.fillStyle="#2c2a2e"; ctx.fillRect(x+33,by-31.5,5.5,1.5); ctx.fillRect(x+35.2,by-30,1.3,2);
    roundRect(x+33.4,by-28.4,5,7,1.4); ctx.fill();
    ctx.fillStyle=NIGHT>0.05 ? "#fff0b0" : "#e8dcb4"; ctx.fillRect(x+34.4,by-27.4,3,5);
    if(NIGHT>0.05){ ctx.save(); ctx.globalAlpha=NIGHT*0.34; ctx.fillStyle="#ffcb6b";
      ctx.beginPath(); ctx.arc(x+36,by-25,15,0,7); ctx.fill(); ctx.restore(); }
  } else if(NIGHT>0.05){ ctx.save(); ctx.globalAlpha=NIGHT*0.28; ctx.fillStyle="#ffcb6b";
    ctx.beginPath(); ctx.arc(x+20,by-36,15,0,7); ctx.fill(); ctx.restore(); }
}
const HALL_TYPE={kanyon:"Su", aslantepe:"Taş", nemrut:"Ateş", ruzgar:"Meyve", yagmur:"Ruh"};   // whose seal a village's hall keeps
function drawBuilding(b,camX,camY){
  const x=b.x0*TILE-camX, y=b.y0*TILE-camY, w=(b.x1-b.x0+1)*TILE, h=(b.y1-b.y0+1)*TILE, by=y+h;
  const k=b.kind, hv=hash2(b.x0*9+1,b.y0*4+3), hv2=hash2(b.x0*5+2,b.y0*7+1);
  const S=BUILD_STYLE[(AREAS[AREA]||{}).climate]||BUILD_STYLE.iliman;
  const hall=k==="hall", pitched=!hall && S.roofK!=="flat", snow=S.roofK==="snow";
  const wall = k==="healer" ? "#f3eee2" : hall ? hexShade(S.stone,34) : S.wall[hv<0.5?0:1];
  const roof = hall ? hexShade(S.stone,-38) : S.roof;
  const shut = k==="healer" ? "#3f8a5a" : hall ? null : S.shut[Math.floor(hv2*S.shut.length)%S.shut.length];
  const wt=y+7;                                             // where the wall meets the eaves
  ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(x+5,by-3,w+2,7);               // shadow on the ground

  // ----- wall -----
  ctx.fillStyle=wall; ctx.fillRect(x+2,wt,w-4,by-wt);
  const wg=ctx.createLinearGradient(0,wt,0,by); wg.addColorStop(0,"rgba(255,255,255,.07)"); wg.addColorStop(1,"rgba(0,0,0,.09)");
  ctx.fillStyle=wg; ctx.fillRect(x+2,wt,w-4,by-wt);
  if(hall){                                                 // a keep: dressed stone in courses
    ctx.strokeStyle="rgba(0,0,0,.13)"; ctx.lineWidth=1; ctx.beginPath();
    for(let r=0, yy=wt+8; yy<by-2; yy+=9, r++){ ctx.moveTo(x+2,yy); ctx.lineTo(x+w-2,yy);
      for(let xx=x+10+(r%2)*9; xx<x+w-4; xx+=18){ ctx.moveTo(xx,yy-9); ctx.lineTo(xx,yy); } }
    ctx.stroke();
  } else {
    ctx.fillStyle="rgba(0,0,0,.06)";                        // plaster: a few courses showing through
    for(let i=0;i<w*h/520;i++){ const r=hash2(b.x0+i*7,b.y0+i*3), r2=(r*61)%1;
      ctx.fillRect(x+10+r*(w-34), wt+8+r2*(by-wt-26), 10+r2*8, 1.6); }
    ctx.fillStyle=S.stone;                                  // stone plinth
    ctx.fillRect(x+2,by-8,w-4,8);
    ctx.fillStyle="rgba(0,0,0,.16)"; ctx.fillRect(x+2,by-8,w-4,1.2);
    for(let xx=x+9; xx<x+w-4; xx+=13) ctx.fillRect(xx,by-7,1,7);
    for(let i=0, yy=wt+2; yy<by-14; yy+=7.5, i++){          // corner stones
      const cw=i%2?5:8;
      ctx.fillStyle=shadeHex(S.stone,10); ctx.fillRect(x+2,yy,cw,6.3); ctx.fillRect(x+w-2-cw,yy,cw,6.3);
      ctx.fillStyle="rgba(0,0,0,.12)"; ctx.fillRect(x+2,yy+6.3,cw,1); ctx.fillRect(x+w-2-cw,yy+6.3,cw,1); }
  }
  ctx.fillStyle="rgba(0,0,0,.10)"; ctx.fillRect(x+w-8,wt,6,by-wt);            // shaded side
  if(h>TILE){ ctx.fillStyle="#7a5a3a"; ctx.fillRect(x+2,by-TILE-3,w-4,4);     // hatıl: the wooden tie beam
    ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(x+2,by-TILE+1,w-4,1.2); }
  ctx.fillStyle="rgba(0,0,0,.15)"; ctx.fillRect(x+2,wt,w-4,5);                // the eaves' shadow

  // ----- roof -----
  const chim=(cx,cy)=>{                                     // a chimney, and smoke from most of them
    ctx.fillStyle="#6e5a48"; ctx.fillRect(cx,cy,9,13); ctx.fillStyle="#544438"; ctx.fillRect(cx-1,cy-2,11,3.4);
    if(snow){ ctx.fillStyle="#f4f9ff"; roundRect(cx-1.5,cy-4.2,12,3.4,1.7); ctx.fill(); }
    if(hv>0.3){ ctx.fillStyle="rgba(235,235,240,.35)";
      for(let i=0;i<3;i++){ const t=(CLOCK*0.5+i/3)%1; ctx.beginPath();
        ctx.arc(cx+4.5+Math.sin(t*5+i)*4, cy-4-t*26, 3+t*5, 0, 7); ctx.globalAlpha=1-t; ctx.fill(); }
      ctx.globalAlpha=1; } };
  if(pitched){
    const rt=y-21, rb=wt+2;                                 // a pitched roof seen from the front
    chim(x+w-24,rt-5);
    const shape=()=>{ ctx.beginPath(); ctx.moveTo(x-6,rb); ctx.lineTo(x+5,rt+2); ctx.quadraticCurveTo(x+6,rt,x+9,rt); ctx.lineTo(x+w-9,rt);
      ctx.quadraticCurveTo(x+w-6,rt,x+w-5,rt+2); ctx.lineTo(x+w+6,rb); ctx.closePath(); };
    ctx.fillStyle=roof; shape(); ctx.fill();
    ctx.save(); shape(); ctx.clip();
    ctx.strokeStyle=shadeHex(roof,-34); ctx.lineWidth=1.1;  // rows of tiles
    for(let r=0, yy=rt+6.5; yy<rb+4; yy+=6.2, r++){ ctx.beginPath();
      for(let xx=x-10+(r%2)*4; xx<x+w+10; xx+=8) ctx.arc(xx,yy-3.4,4,0.15*Math.PI,0.85*Math.PI);
      ctx.stroke(); }
    ctx.fillStyle="rgba(255,255,255,.10)"; ctx.fillRect(x-8,rt,w+16,4);
    if(snow){                                               // snow lying on it, thinner toward the eaves
      ctx.fillStyle="#f4f9ff"; ctx.beginPath(); ctx.moveTo(x-10,rt-2); ctx.lineTo(x+w+10,rt-2); ctx.lineTo(x+w+10,rb-8);
      for(let xx=x+w+10, i=0; xx>x-12; xx-=11, i++) ctx.quadraticCurveTo(xx-5.5, rb-4.5-(i%2)*3-hash2(i,b.x0)*2.5, xx-11, rb-8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle="rgba(150,180,215,.25)"; ctx.fillRect(x-8,rb-11,w+16,2);
    }
    ctx.restore();
    ctx.fillStyle=shadeHex(roof,-42); roundRect(x-7,rb-2,w+14,3.6,1.8); ctx.fill();          // eaves
    ctx.fillStyle=snow ? "#f4f9ff" : shadeHex(roof,-24); roundRect(x+5,rt-2.4,w-10,4.4,2.2); ctx.fill();   // ridge
    if(snow){ ctx.fillStyle="#eaf4ff";                      // icicles
      for(let xx=x+3, i=0; xx<x+w-2; xx+=9+((i*5)%4), i++){ const L=3+hash2(i,b.y0)*5; ctx.beginPath(); ctx.moveTo(xx-1.3,rb+1.4); ctx.lineTo(xx+1.3,rb+1.4); ctx.lineTo(xx,rb+1.4+L); ctx.closePath(); ctx.fill(); } }
    if(S.roofK==="tile" && (AREAS[AREA]||{}).climate==="ruzgarli"){                          // stones to hold the tiles down in the wind
      ctx.fillStyle="#9a927e"; for(let i=0;i<Math.floor(w/34);i++){ const r=hash2(i*3,b.x0+b.y0);
        ctx.beginPath(); ctx.ellipse(x+16+i*34+r*8, rt+9+r*9, 4.2, 2.8, 0, 0, 7); ctx.fill(); } }
  } else {
    const top=y-10, RH=17;                                  // a flat earth roof (a parapet walk on a keep)
    if(k==="house") chim(x+w-18,top-9);
    ctx.fillStyle=shadeHex(roof,-24); roundRect(x-5,top+3,w+10,RH,4); ctx.fill();            // the slab's edge
    ctx.fillStyle=roof; roundRect(x-5,top,w+10,RH-3,4); ctx.fill();                          // and its top
    ctx.fillStyle="rgba(255,255,255,.16)"; ctx.fillRect(x-3,top+1,w+6,2.6);
    ctx.fillStyle="rgba(0,0,0,.10)";
    for(let i=0;i<w/10;i++){ const r=hash2(b.x0+i*5,b.y0+i); ctx.fillRect(x+r*(w-8), top+4.5+((r*37)%1)*7, 3+r*4, 1.1); }
    ctx.fillStyle="#5e4530"; for(let bx=x+9; bx<x+w-6; bx+=13){ ctx.beginPath(); ctx.arc(bx,top+RH+2.2,2.5,0,7); ctx.fill(); }   // beam ends
    if(k==="usta" || (k==="house" && (AREAS[AREA]||{}).climate==="iliman" && hv2>0.62)){   // trays of apricots drying
      for(let tx=x+5; tx<x+w-(k==="usta"?22:44); tx+=24){ ctx.fillStyle="#8a6038"; ctx.fillRect(tx,top+2,20,9);
        ctx.fillStyle="#f3a23a"; for(let i=0;i<8;i++){ ctx.beginPath(); ctx.arc(tx+3.4+(i%4)*4.4,top+4.4+Math.floor(i/4)*4,1.7,0,7); ctx.fill(); } }
    } else if(hall){                                        // a keep's parapet
      ctx.fillStyle=shadeHex(roof,16); for(let bx=x-4; bx<x+w; bx+=16) ctx.fillRect(bx,top-7,10,8);
      ctx.fillStyle="rgba(0,0,0,.18)"; for(let bx=x-4; bx<x+w; bx+=16) ctx.fillRect(bx+7.5,top-7,2.5,8);
    } else if(k==="house"){
      ctx.fillStyle="#b9ad96"; roundRect(x+8,top+3,16,7,3.5); ctx.fill();                    // loğ: the roof roller
      ctx.fillStyle="rgba(0,0,0,.15)"; ctx.fillRect(x+10,top+8,12,1.4);
      if(hv2<0.4 && w>=TILE*3){                             // a kilim airing over the edge
        const kx=x+w*0.5-11, kc=["#b8324a","#2f6f8f","#c9862e"][Math.floor(hv*3)%3];
        ctx.fillStyle=kc; ctx.fillRect(kx,top+5,22,19);
        ctx.fillStyle="#f3e6c4"; ctx.fillRect(kx,top+9,22,1.6); ctx.fillRect(kx,top+18.5,22,1.6);
        ctx.fillStyle="#2a2a30"; ctx.fillRect(kx,top+13.4,22,1.2);
        ctx.fillStyle="#f3e6c4"; for(let i=0;i<4;i++){ ctx.beginPath(); ctx.moveTo(kx+2.5+i*5.6,top+11.6); ctx.lineTo(kx+5.3+i*5.6,top+14); ctx.lineTo(kx+2.5+i*5.6,top+16.4); ctx.lineTo(kx-0.3+i*5.6,top+14); ctx.closePath(); ctx.fill(); }
        for(let i=0;i<7;i++) ctx.fillRect(kx+1+i*3.3,top+24,1.2,2.6); }
    }
  }

  // ----- doors and windows, column by column -----
  const dcol = b.door ? b.door.x : (k==="house" ? b.x0 : -1);
  for(let c=b.x0;c<=b.x1;c++){
    const cx=c*TILE-camX, lit=hash2(c*3+1,b.y0*5+2), box=(k==="usta" || hash2(c*7,b.y1)>0.62) && !snow ? 1+Math.floor(lit*5) : 0;
    if(c===dcol) drawDoorway(cx,by,{stone:hall?hexShade(S.stone,-10):S.stone, wood:hall?"#4f3a2a":k==="healer"?"#7a5a3a":"#6b4428", lamp:!hall});
    else if(hall){ ctx.fillStyle="#3a3340"; rr4(cx+16,by-31,8,17,[4,4,0,0]); ctx.fill();    // a keep has slits, not windows
      if(NIGHT>0.05){ ctx.fillStyle=`rgba(255,200,110,${0.3+NIGHT*0.5})`; rr4(cx+17.5,by-29.5,5,14,[2.5,2.5,0,0]); ctx.fill(); } }
    else drawWindow(cx+13,by-31,{shut, lit, box});
    if(h>TILE){
      if(hall){ ctx.fillStyle="#3a3340"; rr4(cx+16,by-TILE-27,8,15,[4,4,0,0]); ctx.fill(); }
      else if(!(c===dcol && (k==="shop"||k==="healer"))) drawWindow(cx+13,by-TILE-27,{shut, lit:(lit*7.3)%1, box:0}); }
  }
  // ----- what kind of place it is -----
  const dx=(b.door ? b.door.x : b.x0)*TILE-camX;
  if(k==="healer"){                                       // an apricot-coloured cross over the door, herbs in pots beside it
    ctx.fillStyle="rgba(0,0,0,.2)"; roundRect(dx+11.6,by-55.2,18,18,4); ctx.fill();
    ctx.fillStyle="#fff"; roundRect(dx+11,by-56,18,18,4); ctx.fill();
    ctx.fillStyle="#f3a23a"; ctx.fillRect(dx+18,by-53,4,12); ctx.fillRect(dx+14,by-49,12,4);
    for(const px of [dx-1,dx+35]){ ctx.fillStyle="#b0623a"; rr4(px,by-7,7,7,[0,0,2,2]); ctx.fill();
      ctx.fillStyle="#3f8a3a"; ctx.beginPath(); ctx.arc(px+3.5,by-10,4.2,0,7); ctx.fill();
      ctx.fillStyle="#6fb35a"; ctx.beginPath(); ctx.arc(px+2.4,by-11.5,2,0,7); ctx.fill(); }
  } else if(k==="shop"){                                  // a striped awning with a scalloped edge, crates of fruit, a signboard
    for(let i=0;i<7;i++){ ctx.fillStyle=i%2?"#f4ead2":"#c0452f";
      ctx.beginPath(); ctx.moveTo(dx-1+i*6,by-42); ctx.lineTo(dx+5+i*6,by-42); ctx.lineTo(dx+3.4+i*6.6,by-31); ctx.lineTo(dx-3.6+i*6.6,by-31); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(dx-0.1+i*6.6,by-31,3.4,0,Math.PI); ctx.fill(); }
    ctx.fillStyle="rgba(0,0,0,.14)"; ctx.fillRect(dx+6,by-28,30,2.5);
    ctx.fillStyle="#6b4a2a"; roundRect(dx+3,by-55,34,10,2.5); ctx.fill();
    ctx.fillStyle="#f3e6c4"; ctx.font="bold 7px 'Segoe UI',system-ui,sans-serif"; ctx.textAlign="center"; ctx.fillText("BAKKAL",dx+20,by-47.4);
    const cxr=dx+(b.door && b.door.x<b.x1 ? TILE+6 : -TILE+10);
    for(const [ox,col] of [[0,"#f3a23a"],[-24,"#7fb04a"]]){ const qx=cxr+(b.door && b.door.x<b.x1 ? -ox : ox);
      if(qx<x+2 || qx+22>x+w-2) continue;
      ctx.fillStyle="#8a6038"; ctx.fillRect(qx,by-12,22,12); ctx.fillStyle="#6b4a2a"; ctx.fillRect(qx,by-7,22,1.5); ctx.fillRect(qx,by-12,1.5,12); ctx.fillRect(qx+20.5,by-12,1.5,12);
      ctx.fillStyle=col; for(let i=0;i<4;i++){ ctx.beginPath(); ctx.arc(qx+4+i*4.8,by-13,3,0,7); ctx.fill(); }
      ctx.fillStyle="rgba(255,255,255,.3)"; for(let i=0;i<4;i++){ ctx.beginPath(); ctx.arc(qx+3.2+i*4.8,by-14,1,0,7); ctx.fill(); } }
  } else if(hall){                                        // the guardian's banner (the seal's colour), torches by the door
    const bx=dx+(b.door && b.door.x>b.x0 ? -22 : TILE+8), sw=Math.sin(CLOCK*2+b.x0)*1.5, col=TYPE_COLOR[HALL_TYPE[AREA]]||TYPE_COLOR.Su;
    ctx.fillStyle="#5e4530"; ctx.fillRect(bx-1,by-58,2.5,30);
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(bx+1,by-57); ctx.lineTo(bx+17,by-55+sw);
    ctx.lineTo(bx+17,by-35+sw); ctx.lineTo(bx+9,by-40+sw*0.5); ctx.lineTo(bx+1,by-34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="rgba(40,28,18,.55)"; ctx.lineWidth=1.2; ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(bx+9,by-48+sw*0.6,3,0,7); ctx.fill();
    ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(dx+20,by-48); ctx.lineTo(dx+25,by-42.5); ctx.lineTo(dx+20,by-37); ctx.lineTo(dx+15,by-42.5); ctx.closePath(); ctx.fill();   // the seal over the door
    ctx.strokeStyle="rgba(255,255,255,.6)"; ctx.lineWidth=1; ctx.stroke();
    for(const tx of [dx+2,dx+38]){ const fl=Math.sin(CLOCK*11+tx)*1.2;                       // torches
      ctx.fillStyle="#3a2c20"; ctx.fillRect(tx-1,by-27,2,9); ctx.fillRect(tx-2.5,by-28.5,5,2);
      ctx.fillStyle="#ff9a3a"; ctx.beginPath(); ctx.moveTo(tx-2.6,by-28.5); ctx.quadraticCurveTo(tx+fl,by-38,tx+2.6,by-28.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle="#ffe08a"; ctx.beginPath(); ctx.moveTo(tx-1.2,by-28.5); ctx.quadraticCurveTo(tx+fl*0.5,by-33.5,tx+1.2,by-28.5); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalAlpha=0.1+NIGHT*0.28; ctx.fillStyle="#ffb45a"; ctx.beginPath(); ctx.arc(tx,by-31,13,0,7); ctx.fill(); ctx.restore(); }
  } else if(k==="house" && !snow && hv2>0.55){            // strings of peppers and apricots drying by the door
    const sx=dx+(dcol<b.x1 ? 38.5 : -1.5);
    for(const [ox,col] of [[0,"#c0392b"],[3.4,"#f3a23a"]]){
      ctx.strokeStyle="#5e4530"; ctx.lineWidth=0.8; ctx.beginPath(); ctx.moveTo(sx+ox,by-40); ctx.lineTo(sx+ox,by-18); ctx.stroke();
      ctx.fillStyle=col; for(let i=0;i<6;i++){ ctx.beginPath(); ctx.arc(sx+ox+(i%2?0.9:-0.9),by-37+i*3.4,1.7,0,7); ctx.fill(); } }
  }
  if(k!=="hall" && !snow && hv>0.72){                     // ivy climbing a corner
    for(let i=0;i<11;i++){ const r=hash2(i*5,b.x0*3+b.y0), vy=by-9-i*((by-wt-14)/11);
      ctx.fillStyle=i%3 ? "#3f8a3a" : "#56a04a"; ctx.beginPath(); ctx.arc(x+5+r*7-(i/11)*2, vy, 3.4-(i/11)*1.2, 0, 7); ctx.fill(); }
  }
}

/* ---------- landmarks: one per village (design tiles; bigMap in world.js places them) ---------- */
const LANDMARKS={
  bahce:    [{x:8,  y:2, w:3, h:2, kind:"kervansaray"}],
  kanyon:   [{x:6,  y:1, w:2, h:4, kind:"selale"}],
  nemrut:   [{x:6,  y:4, w:3, h:3, kind:"baslar"}],
  aslantepe:[{x:11, y:3, w:1, h:1, kind:"aslan"}, {x:13, y:3, w:1, h:1, kind:"aslan", flip:true},
             {x:10, y:6, w:4, h:4, kind:"hoyuk"}],
  kar:      [{x:10, y:1, w:4, h:2, kind:"zirve"}],
};
function drawLandmark(l,camX,camY){
  const x=l.x*TILE-camX, y=l.y*TILE-camY, w=l.w*TILE, h=l.h*TILE, by=y+h;
  if(l.kind==="kervansaray"){                             // Battalgazi: caravanserai gate in the old walls
    const st="#d2c09a", dk="#a8946c", top=y-16;
    ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(x+4,by-3,w+4,8);
    ctx.fillStyle=st; ctx.fillRect(x,top+14,w,by-top-14);
    for(let i=0;i<8;i++) ctx.fillRect(x+2+i*15,top+4,10,12);                                // battlements
    ctx.fillStyle=dk;
    for(let r=0;r<5;r++) for(let c=0;c<5;c++) ctx.fillRect(x+6+c*24+(r%2)*12,top+24+r*14,14,1.5);
    for(const tx of [x-6,x+w-18]){ ctx.fillStyle=st; ctx.fillRect(tx,top-6,24,by-top+6);    // towers
      for(let i=0;i<2;i++) ctx.fillRect(tx+1+i*14,top-14,8,9);
      ctx.fillStyle="#5e4c36"; ctx.fillRect(tx+9,top+14,6,14); }
    ctx.fillStyle="#3a2c20"; ctx.beginPath(); ctx.moveTo(x+42,by); ctx.lineTo(x+42,by-40);  // the pointed portal
    ctx.quadraticCurveTo(x+60,by-76,x+78,by-40); ctx.lineTo(x+78,by); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="#8a7350"; ctx.lineWidth=4; ctx.stroke();
    ctx.strokeStyle="rgba(0,0,0,.22)"; ctx.lineWidth=1; ctx.beginPath();                    // the stones of the arch
    for(let i=0;i<9;i++){ const u=(i+0.5)/9, ax=x+42+36*u, ay=by-40-36*4*u*(1-u)*0.5; ctx.moveTo(ax,ay-2.2); ctx.lineTo(ax,ay+2.2); }
    ctx.stroke();
    for(const tx of [x+6,x+w-6]){ const sw=Math.sin(CLOCK*2.4+tx)*1.6;                       // pennants on the towers
      ctx.fillStyle="#5e4530"; ctx.fillRect(tx-0.8,top-34,1.8,21);
      ctx.fillStyle="#c0452f"; ctx.beginPath(); ctx.moveTo(tx+1,top-33.5); ctx.lineTo(tx+15,top-30+sw); ctx.lineTo(tx+1,top-25.5); ctx.closePath(); ctx.fill(); }
    if(flag("ending")){                                                                     // the gate stands open for the festival
      ctx.save(); ctx.globalAlpha=0.4; ctx.fillStyle="#e8c66a"; ctx.fillRect(x+47,by-34,26,34); ctx.restore();
      ctx.fillStyle="#5a3a22"; ctx.fillRect(x+44,by-34,5,34); ctx.fillRect(x+71,by-34,5,34);
    } else { ctx.fillStyle="#5a3a22"; ctx.fillRect(x+46,by-34,13,34); ctx.fillRect(x+61,by-34,13,34);     // wooden leaves
      ctx.fillStyle="#2c2a2e"; ctx.fillRect(x+46,by-25,13,1.6); ctx.fillRect(x+61,by-25,13,1.6); ctx.fillRect(x+46,by-10,13,1.6); ctx.fillRect(x+61,by-10,13,1.6);
      ctx.fillStyle="#d9b24a"; for(const [sx,sy] of [[49,30],[56,30],[64,30],[71,30],[49,17],[56,17],[64,17],[71,17],[49,5],[56,5],[64,5],[71,5]]){ ctx.beginPath(); ctx.arc(x+sx,by-sy,0.9,0,7); ctx.fill(); } }
    if(flag("ending")){                                                                     // festival bunting
      ctx.strokeStyle="rgba(60,40,24,.7)"; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x+6,top+22); ctx.quadraticCurveTo(x+w/2,top+40,x+w-6,top+22); ctx.stroke();
      for(let i=0;i<9;i++){ const u=(i+0.5)/9, fx=x+6+u*(w-12), fy=top+22+36*u*(1-u)+Math.sin(CLOCK*3+i)*0.8;
        ctx.fillStyle=TYPE_COLOR[TYPES[i%5]]; ctx.beginPath(); ctx.moveTo(fx-4,fy); ctx.lineTo(fx+4,fy); ctx.lineTo(fx,fy+8); ctx.closePath(); ctx.fill(); } }
    if(NIGHT>0.05){ ctx.save(); ctx.globalAlpha=NIGHT*0.35; ctx.fillStyle="#ffcb6b";
      for(const lx of [x+34,x+86]){ ctx.beginPath(); ctx.arc(lx,by-44,16,0,7); ctx.fill(); } ctx.restore(); }
  } else if(l.kind==="selale"){                           // Tohma: the waterfall into the pool
    const R=CLIM.rock, fw=34, fx=x+w/2-fw/2, mid=y+h*0.44, bh=(h+4)/9;
    ctx.fillStyle=tint(R,-40); ctx.fillRect(x-4,y-8,w+8,h+8);
    for(let i=0;i<9;i++){ const yy=y-4+i*bh;                                               // the strata of the cliff
      ctx.fillStyle=i%2 ? tint(R,-28) : tint(R,-46); ctx.fillRect(x-4,yy,w+8,bh-2);
      ctx.fillStyle="rgba(255,255,255,.06)"; ctx.fillRect(x-4,yy,w+8,1.4); }
    for(let i=0;i<7;i++){ const r=hash2(i*3,l.x), bx=x+((i%2)?w-10:10)+r*8, byy=y+10+i*23;  // ledges either side
      ctx.fillStyle=tint(R,-14); ctx.beginPath(); ctx.ellipse(bx,byy,15,12,r,0,7); ctx.fill();
      ctx.fillStyle=tint(R,10); ctx.beginPath(); ctx.ellipse(bx-3,byy-4.5,9,4.6,r,0,7); ctx.fill();
      if(i%2===0){ ctx.fillStyle="rgba(64,138,74,.8)"; ctx.beginPath(); ctx.ellipse(bx-2,byy-9,9,3.2,0,0,7); ctx.fill();   // moss and ferns on them
        ctx.strokeStyle="#3f8a4a"; ctx.lineWidth=1.4; ctx.lineCap="round"; ctx.beginPath();
        for(const d of [-5,-1,3]){ ctx.moveTo(bx+d,byy-10); ctx.quadraticCurveTo(bx+d+2,byy-16,bx+d+5+Math.sin(CLOCK*1.5+i+d),byy-17); } ctx.stroke(); } }
    const g=ctx.createLinearGradient(fx,0,fx+fw,0); g.addColorStop(0,"#79bfe8"); g.addColorStop(0.5,"#cdeefc"); g.addColorStop(1,"#84c8ee");
    ctx.fillStyle=g; ctx.fillRect(fx,y-8,fw,h+8);                                           // the fall
    ctx.fillStyle="rgba(255,255,255,.78)";                                                  // streaks, each at its own speed
    for(let i=0;i<12;i++){ const t=(CLOCK*(0.7+((i*7)%5)*0.12)+i*0.137)%1;
      ctx.fillRect(fx+2+((i*11)%30), y-8+t*(h+2), 2.2, 11+((i*5)%9)); }
    ctx.fillStyle=tint(R,-18); ctx.beginPath(); ctx.ellipse(x+w/2,mid,fw/2+7,5.5,0,0,7); ctx.fill();   // a lip half-way down: the water breaks on it
    ctx.fillStyle=tint(R,6); ctx.beginPath(); ctx.ellipse(x+w/2-3,mid-1.5,fw/2,2.4,0,0,7); ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.85)";
    for(let i=0;i<5;i++){ ctx.beginPath(); ctx.arc(fx+3+i*7, mid+5+Math.sin(CLOCK*6+i)*1.5, 4.2, 0, 7); ctx.fill(); }
    ctx.fillStyle=CLIM.grassA;                                                              // turf hanging over the top
    for(const ox of [8,w-8]){ ctx.beginPath(); ctx.ellipse(x+ox,y-8,22,6,0,0,7); ctx.fill(); }
    ctx.fillStyle="rgba(255,255,255,.9)";                                                   // foam where it lands
    for(let i=0;i<5;i++){ ctx.beginPath(); ctx.arc(fx+3+i*7, by+1+Math.sin(CLOCK*5+i)*2, 6, 0, 7); ctx.fill(); }
    for(let i=0;i<8;i++){ const t=(CLOCK*1.2+i/8)%1;                                        // spray leaping up
      ctx.fillStyle=`rgba(255,255,255,${(0.8*(1-t)).toFixed(2)})`; ctx.beginPath();
      ctx.arc(x+w/2+(i-3.5)*6+Math.sin(i*2.3)*3, by-2-Math.sin(t*Math.PI)*16, 1.7, 0, 7); ctx.fill(); }
    ctx.fillStyle="rgba(255,255,255,.22)"; ctx.beginPath(); ctx.ellipse(x+w/2,by+2,36,11,0,0,7); ctx.fill();   // mist
    if(NIGHT<0.3){ ctx.save(); ctx.globalAlpha=0.26*(1-NIGHT/0.3); ctx.lineWidth=2;        // and by day a rainbow in it
      ["#ff6b6b","#f3d23a","#6be07a","#4ea8ff","#b07bff"].forEach((c2,i)=>{ ctx.strokeStyle=c2; ctx.beginPath(); ctx.arc(x+w/2+14,by+6,34-i*2.2,Math.PI*1.08,Math.PI*1.72); ctx.stroke(); });
      ctx.restore(); }
  } else if(l.kind==="baslar"){                           // Köz: the stone heads of Nemrut
    ctx.fillStyle=tint(CLIM.rock,-40); ctx.beginPath(); ctx.moveTo(x-6,by);                // the tumulus of broken stone behind them
    ctx.lineTo(x+14,by-34); ctx.lineTo(x+w/2,by-54); ctx.lineTo(x+w-14,by-34); ctx.lineTo(x+w+6,by); ctx.closePath(); ctx.fill();
    ctx.fillStyle=tint(CLIM.rock,-26);
    for(let i=0;i<26;i++){ const r=hash2(i,l.x+1), r2=hash2(i+31,l.y), px=x+4+r*(w-8), top=by-6-(1-Math.abs(px-(x+w/2))/(w/2))*40*r2;
      ctx.beginPath(); ctx.ellipse(px,top,3.4+r2*2.4,2.2+r*1.4,r*3,0,7); ctx.fill(); }
    const head=(hx,hy,s,type)=>{ const st="#b9ab90", dk="#8a7d66", lt="#d2c6ad", ln="#5e5442";
      ctx.fillStyle="rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(hx+3,hy+2,16*s,5*s,0,0,7); ctx.fill();
      if(type==="eagle"){                                                                   // the eagle: neck, crown and a hooked beak
        ctx.fillStyle=st; ctx.beginPath(); ctx.moveTo(hx-12*s,hy); ctx.quadraticCurveTo(hx-15*s,hy-30*s,hx-2*s,hy-40*s);
        ctx.quadraticCurveTo(hx+12*s,hy-42*s,hx+13*s,hy-28*s); ctx.lineTo(hx+11*s,hy); ctx.closePath(); ctx.fill();
        ctx.fillStyle=lt; ctx.beginPath(); ctx.ellipse(hx-6*s,hy-22*s,4*s,14*s,0.1,0,7); ctx.fill();
        ctx.fillStyle=dk; ctx.beginPath(); ctx.moveTo(hx+6*s,hy-34*s); ctx.quadraticCurveTo(hx+26*s,hy-33*s,hx+19*s,hy-16*s);
        ctx.quadraticCurveTo(hx+16*s,hy-24*s,hx+8*s,hy-23*s); ctx.closePath(); ctx.fill();
        ctx.fillStyle=ln; ctx.beginPath(); ctx.arc(hx+4*s,hy-31*s,2.2*s,0,7); ctx.fill();
        ctx.strokeStyle=ln; ctx.lineWidth=1.4*s; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(hx-2*s,hy-36*s); ctx.lineTo(hx+8*s,hy-33*s);
        for(const k of [0,1,2]){ ctx.moveTo(hx-8*s+k*6*s,hy-12*s+k*1.5*s); ctx.quadraticCurveTo(hx-5*s+k*6*s,hy-7*s,hx-2*s+k*6*s,hy-12*s+k*1.5*s); }
        ctx.stroke();
        return; }
      const cap = type==="king" ? 66 : 58;
      ctx.fillStyle=dk; ctx.beginPath(); ctx.moveTo(hx-12.5*s,hy-31*s); ctx.quadraticCurveTo(hx-9*s,hy-(cap-8)*s,hx+1*s,hy-cap*s);    // the tall tiara
      ctx.quadraticCurveTo(hx+10*s,hy-(cap-12)*s,hx+12.5*s,hy-31*s); ctx.closePath(); ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.14)"; ctx.beginPath(); ctx.moveTo(hx-10*s,hy-33*s); ctx.quadraticCurveTo(hx-7*s,hy-(cap-12)*s,hx-1*s,hy-(cap-3)*s); ctx.lineTo(hx-3*s,hy-33*s); ctx.closePath(); ctx.fill();
      ctx.fillStyle=st; roundRect(hx-13*s,hy-33*s,26*s,33*s,6*s); ctx.fill();                                                     // the face
      ctx.fillStyle=lt; ctx.fillRect(hx-13*s,hy-35.5*s,26*s,3.6*s);                                                               // the tiara's band
      ctx.fillStyle="rgba(255,255,255,.16)"; ctx.fillRect(hx-13*s,hy-30*s,6*s,27*s);
      ctx.fillStyle="rgba(0,0,0,.12)"; ctx.fillRect(hx+8*s,hy-31*s,5*s,29*s);
      ctx.strokeStyle=ln; ctx.lineWidth=1.6*s; ctx.lineCap="round"; ctx.beginPath();
      ctx.moveTo(hx-9.5*s,hy-23.5*s); ctx.quadraticCurveTo(hx-6*s,hy-26*s,hx-2.6*s,hy-23.5*s);                                      // brows
      ctx.moveTo(hx+2.6*s,hy-23.5*s); ctx.quadraticCurveTo(hx+6*s,hy-26*s,hx+9.5*s,hy-23.5*s);
      ctx.moveTo(hx-8.5*s,hy-20*s); ctx.quadraticCurveTo(hx-6*s,hy-18.4*s,hx-3.4*s,hy-20*s);                                        // lidded eyes
      ctx.moveTo(hx+3.4*s,hy-20*s); ctx.quadraticCurveTo(hx+6*s,hy-18.4*s,hx+8.5*s,hy-20*s);
      ctx.moveTo(hx-4.5*s,hy-8.6*s); ctx.quadraticCurveTo(hx,hy-7.4*s,hx+4.5*s,hy-8.6*s); ctx.stroke();                              // mouth
      ctx.fillStyle=dk; ctx.beginPath(); ctx.moveTo(hx-1.2*s,hy-22*s); ctx.lineTo(hx+1.4*s,hy-22*s); ctx.lineTo(hx+3*s,hy-12.5*s); ctx.lineTo(hx-2.6*s,hy-12.5*s); ctx.closePath(); ctx.fill();   // nose
      if(type==="king"){ ctx.strokeStyle=dk; ctx.lineWidth=1.2*s; ctx.beginPath();                                                // a beard cut in grooves
        for(let k=-3;k<=3;k++){ ctx.moveTo(hx+k*3.2*s,hy-5.6*s); ctx.lineTo(hx+k*3.4*s,hy-0.8*s); } ctx.stroke(); }
      ctx.strokeStyle="rgba(60,50,36,.4)"; ctx.lineWidth=1; ctx.beginPath();                                                       // weathering
      ctx.moveTo(hx+9*s,hy-30*s); ctx.lineTo(hx+6*s,hy-24*s); ctx.lineTo(hx+9*s,hy-18*s); ctx.stroke(); };
    head(x+22,by-6,0.85,"youth"); head(x+w-22,by-8,0.9,"eagle"); head(x+w/2,by-2,1.15,"king");
  } else if(l.kind==="aslan"){                            // Höyük: the gate lions of Aslantepe
    const st="#c9bc9e", dk="#9c8f74", lt="#ddd2b8", ln="#5e5442", f=l.flip?-1:1, cx=x+TILE/2;
    ctx.fillStyle="rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(cx+2,by-3,18,5,0,0,7); ctx.fill();
    ctx.fillStyle=dk; ctx.fillRect(x+3,by-12,TILE-6,10);                                     // plinth, with a carved band
    ctx.fillStyle=lt; ctx.fillRect(x+3,by-12,TILE-6,2);
    ctx.fillStyle="rgba(0,0,0,.18)"; for(let i=0;i<5;i++) ctx.fillRect(x+7+i*6.4,by-8,3,3);
    ctx.save(); ctx.translate(cx,by-12); ctx.scale(f,1);
    ctx.strokeStyle=st; ctx.lineWidth=3; ctx.lineCap="round"; ctx.beginPath();               // tail curled up behind
    ctx.moveTo(-13,-4); ctx.quadraticCurveTo(-20,-10,-15,-18); ctx.stroke();
    ctx.fillStyle=dk; ctx.beginPath(); ctx.arc(-15,-19,2.6,0,7); ctx.fill();
    ctx.fillStyle=st; ctx.beginPath(); ctx.ellipse(-4,-10,12,10.5,0,0,7); ctx.fill();        // haunches
    ctx.fillStyle=lt; ctx.beginPath(); ctx.ellipse(-7,-14,6,4.5,-0.4,0,7); ctx.fill();
    ctx.fillStyle=st; roundRect(2,-22,7,22,3); ctx.fill(); roundRect(8,-18,6,18,3); ctx.fill();   // forelegs
    ctx.fillStyle=dk; ctx.fillRect(1.5,-2.4,8,2.4); ctx.fillRect(8,-2.4,6.5,2.4);                // paws
    for(let i=0;i<7;i++){ const an=Math.PI*0.75+i*0.42; ctx.beginPath(); ctx.arc(6+Math.cos(an)*8.5,-28+Math.sin(an)*8.5,4.6,0,7); ctx.fill(); }   // mane in locks
    ctx.fillStyle=st; ctx.beginPath(); ctx.arc(8.5,-28,8,0,7); ctx.fill();                   // head
    ctx.beginPath(); ctx.ellipse(15,-25.5,5.2,4.2,0,0,7); ctx.fill();                        // muzzle
    ctx.fillStyle=lt; ctx.beginPath(); ctx.arc(6,-31,3.4,0,7); ctx.fill();
    ctx.fillStyle=dk; ctx.beginPath(); ctx.moveTo(2.5,-34); ctx.lineTo(4.5,-39); ctx.lineTo(7.5,-35); ctx.closePath(); ctx.fill();   // ear
    ctx.fillStyle=ln; ctx.beginPath(); ctx.arc(11,-30,1.3,0,7); ctx.fill();                  // eye, nose
    ctx.beginPath(); ctx.arc(19.4,-27,1.5,0,7); ctx.fill();
    ctx.fillStyle="#6e3a30"; ctx.beginPath(); ctx.moveTo(13,-24.2); ctx.lineTo(19.5,-24.6); ctx.lineTo(15.5,-21.4); ctx.closePath(); ctx.fill();   // it roars
    ctx.fillStyle="#f4efe2"; ctx.fillRect(17,-24.6,1.3,1.9);
    ctx.restore();
  } else if(l.kind==="zirve"){                            // Beydağı: the summit
    const px=x+w*0.62, py=y-56;                           // the peak
    ctx.fillStyle="#9aa9bb"; ctx.beginPath(); ctx.moveTo(x-26,by); ctx.lineTo(x+w*0.16,y+2); ctx.lineTo(x+w*0.3,y-20);   // a ridge behind
    ctx.lineTo(x+w*0.46,y+14); ctx.lineTo(x+w*0.9,y-8); ctx.lineTo(x+w+26,by); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#7d8ea2"; ctx.beginPath(); ctx.moveTo(x-10,by); ctx.lineTo(x+w*0.3,y-18);                             // the massif
    ctx.lineTo(x+w*0.44,y+10); ctx.lineTo(px,py); ctx.lineTo(x+w+16,by); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#62748a"; ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(x+w+16,by); ctx.lineTo(x+w*0.68,by); ctx.lineTo(x+w*0.7,y+10); ctx.closePath(); ctx.fill();   // its shaded faces
    ctx.beginPath(); ctx.moveTo(x+w*0.3,y-18); ctx.lineTo(x+w*0.44,y+10); ctx.lineTo(x+w*0.36,by); ctx.lineTo(x+w*0.3,by); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#f4f9ff"; ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(x+w*0.76,y-12);                              // snowfields
    ctx.lineTo(x+w*0.71,y-20); ctx.lineTo(x+w*0.67,y-6); ctx.lineTo(x+w*0.62,y-22); ctx.lineTo(x+w*0.57,y-8); ctx.lineTo(x+w*0.53,y-24); ctx.lineTo(x+w*0.49,y-12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x+w*0.3,y-18); ctx.lineTo(x+w*0.38,y+2); ctx.lineTo(x+w*0.33,y-4); ctx.lineTo(x+w*0.29,y+8); ctx.lineTo(x+w*0.25,y-2); ctx.lineTo(x+w*0.21,y+6); ctx.closePath(); ctx.fill();
    ctx.fillStyle="rgba(150,180,215,.45)"; ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(x+w*0.76,y-12); ctx.lineTo(x+w*0.71,y-20); ctx.lineTo(x+w*0.66,y-30); ctx.closePath(); ctx.fill();   // blue shade on the snow
    ctx.strokeStyle="rgba(40,54,72,.35)"; ctx.lineWidth=1.2; ctx.beginPath();                                           // ribs of rock
    ctx.moveTo(x+w*0.5,y+6); ctx.lineTo(x+w*0.46,by-14); ctx.moveTo(x+w*0.58,y+2); ctx.lineTo(x+w*0.6,by-10); ctx.moveTo(x+w*0.8,y+14); ctx.lineTo(x+w*0.86,by-8); ctx.moveTo(x+w*0.2,y+22); ctx.lineTo(x+w*0.16,by-10); ctx.stroke();
    ctx.fillStyle="#f4f9ff";                                                                                            // drifts at its foot
    for(let i=0;i<6;i++){ const r=hash2(i,l.x+7); ctx.beginPath(); ctx.ellipse(x+8+i*(w-16)/5,by-2-r*3,14+r*8,4+r*2,0,0,7); ctx.fill(); }
    ctx.fillStyle="#5e4530"; ctx.fillRect(px-0.8,py-13,1.6,13);                                                         // a cairn and a pennant on the top
    ctx.fillStyle="#8c96a4"; ctx.beginPath(); ctx.ellipse(px,py+1,4,2.4,0,0,7); ctx.fill();
    const sw=Math.sin(CLOCK*3+l.x)*1.4; ctx.fillStyle="#c0452f"; ctx.beginPath(); ctx.moveTo(px+0.8,py-13); ctx.lineTo(px+11,py-10+sw); ctx.lineTo(px+0.8,py-6.5); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.globalAlpha=0.5; ctx.fillStyle="#fff";                                                               // a cloud drifting across its shoulder
    const cx2=x+((CLOCK*6+l.x*40)%(w+120))-60;
    for(const [dx,dy,r] of [[0,0,9],[11,-3,11],[24,0,9],[12,3,10]]){ ctx.beginPath(); ctx.arc(cx2+dx,y-8+dy,r,0,7); ctx.fill(); }
    ctx.restore();
  } else if(l.kind==="hoyuk"){                            // Höyük: the mound, and the sealed door of the palace in its south face
    const cx=x+w/2, px=x+TILE, open=flag("seals5");       // the door is the T_SEAL tile (second column, bottom row)
    ctx.fillStyle="rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(cx+4,by-1,w/2+10,11,0,0,7); ctx.fill();
    ctx.fillStyle=shadeHex(CLIM.grassA,-34); ctx.beginPath(); ctx.moveTo(x-8,by);            // the mound
    ctx.bezierCurveTo(x-2,y+50,x+34,y+6,cx,y+4); ctx.bezierCurveTo(x+w-34,y+6,x+w+2,y+50,x+w+8,by); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();                                                                  // light from the upper left
    ctx.fillStyle="rgba(255,255,255,.11)"; ctx.beginPath(); ctx.ellipse(cx-26,y+52,50,44,-0.5,0,7); ctx.fill();
    ctx.fillStyle="rgba(0,0,0,.10)"; ctx.beginPath(); ctx.ellipse(cx+58,y+96,44,70,0.3,0,7); ctx.fill();
    ctx.restore();
    ctx.fillStyle="rgba(0,0,0,.08)";                                                         // dry grass on the slope
    for(let i=0;i<14;i++){ const r=hash2(i,l.x+3), r2=hash2(i+9,l.y);
      ctx.fillRect(x+14+r*(w-28), y+36+r2*(h-80), 9, 2); }
    ctx.strokeStyle="rgba(60,50,20,.17)"; ctx.lineWidth=1.4; ctx.beginPath();               // terraces the diggers cut
    for(const [ty,ins] of [[y+58,34],[y+86,18],[y+112,9]]){ ctx.moveTo(x+ins,ty); ctx.quadraticCurveTo(cx,ty-7,x+w-ins,ty); }
    ctx.stroke();
    for(let i=0;i<12;i++){ const r=hash2(i+3,l.x), r2=hash2(i+17,l.y+1), gx2=x+24+r*(w-48), gy2=y+48+r2*(h-96);   // tufts and loose stones
      if(i%3){ ctx.fillStyle=tint(CLIM.grassA,-58); ctx.beginPath(); ctx.moveTo(gx2,gy2); ctx.lineTo(gx2-1.5,gy2-6); ctx.lineTo(gx2+1,gy2);
        ctx.lineTo(gx2+3,gy2-7); ctx.lineTo(gx2+3.6,gy2); ctx.lineTo(gx2+6,gy2-5); ctx.lineTo(gx2+5.6,gy2); ctx.closePath(); ctx.fill(); }
      else { ctx.fillStyle="#b3a283"; ctx.beginPath(); ctx.ellipse(gx2,gy2,3.6,2.3,r*3,0,7); ctx.fill();
        ctx.fillStyle="rgba(255,255,255,.2)"; ctx.beginPath(); ctx.ellipse(gx2-0.8,gy2-0.8,1.8,1,r*3,0,7); ctx.fill(); } }
    ctx.fillStyle="#b3a283"; ctx.fillRect(x+2,by-26,w-4,26);                                 // mudbrick wall at its foot
    ctx.fillStyle="rgba(0,0,0,.13)";
    for(let r=0;r<3;r++) for(let c=0;c<8;c++) ctx.fillRect(x+6+c*20+(r%2)*10, by-20+r*8, 13, 1.5);
    ctx.fillStyle="#8c7c5e"; rr4(px-5,by-54,TILE+10,54,[9,9,0,0]); ctx.fill();               // the door frame
    ctx.fillStyle="#a39577"; ctx.fillRect(px-7,by-58,TILE+14,8);                             // lintel
    if(open){
      ctx.fillStyle="#110c1b"; rr4(px+3,by-46,TILE-6,46,[6,6,0,0]); ctx.fill();
      const g=ctx.createRadialGradient(px+TILE/2,by-18,2,px+TILE/2,by-18,26);
      g.addColorStop(0,`rgba(176,123,255,${0.45+Math.sin(CLOCK*2.2)*0.12})`); g.addColorStop(1,"rgba(176,123,255,0)");
      ctx.fillStyle=g; ctx.fillRect(px+3,by-46,TILE-6,46);
    } else {
      ctx.fillStyle="#9b8d70"; rr4(px+3,by-46,TILE-6,46,[6,6,0,0]); ctx.fill();              // the stone slab
      ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(px+TILE/2-0.8,by-46,1.6,46);
      ctx.fillStyle="rgba(255,255,255,.1)"; ctx.fillRect(px+5,by-44,3,42);
    }
    SEAL_FLAGS.forEach((f,i)=>{ ctx.fillStyle=flag(f) ? TYPE_COLOR[SEAL_TYPES[i]] : "#5e5442";   // five sockets on the lintel
      ctx.beginPath(); ctx.arc(px+4+i*8,by-54,2.7,0,7); ctx.fill(); });
  }
}

// After the ending: apricot petals drift over the orchard villages (camera-anchored, like the weather).
function drawPetals(camX,camY){
  const WX=W+80, WY=H+80, wrap=(v,m)=>((v%m)+m)%m;
  for(let i=0;i<16;i++){
    const r=hash2(i,41), r2=hash2(i,77);
    const x=wrap(r*WX+CLOCK*(14+r2*16)+Math.sin(CLOCK*1.3+i)*14-camX,WX)-40;
    const y=wrap(r2*WY+CLOCK*(20+r*14)-camY,WY)-40;
    ctx.save(); ctx.translate(x,y); ctx.rotate(CLOCK*1.6+i*1.9);
    ctx.fillStyle=i%3 ? "#ffd6e4" : "#fff5f9"; ctx.globalAlpha=0.85;
    ctx.beginPath(); ctx.ellipse(0,0,3.6,2,0,0,7); ctx.fill(); ctx.restore();
  }
}

/* ============================================================
   drawWorld — ground, then everything tall in baseline order
   ============================================================ */
function drawWorld(){
  const w=G.world; if(!w){ ctx.fillStyle="#0b1322"; ctx.fillRect(0,0,W,H); return; }
  if(w.camX==null) snapCam(w);
  const camX=Math.round(w.camX), camY=Math.round(w.camY);
  const indoor=!!(AREAS[AREA] && AREAS[AREA].interior);
  const x0=Math.max(0,Math.floor(camX/TILE)), y0=Math.max(0,Math.floor(camY/TILE));
  const x1=Math.min(MAPW-1,Math.floor((camX+W)/TILE)), y1=Math.min(MAPH-1,Math.floor((camY+H)/TILE));
  const list=[];                                         // {k: baseline in world px, f: draw}
  for(const a of actorsHere())                           // npcs.js: NPCs + the player
    list.push({k:a.y+TILE-3, f:()=>drawActor(a,camX,camY)});
  if(indoor){
    ctx.fillStyle="#090c13"; ctx.fillRect(0,0,W,H);      // rooms are smaller than the stage
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) drawIndoor(MAP[y][x], x*TILE-camX, y*TILE-camY, x, y);
  } else {
    drawGroundCached(camX,camY,x0,y0,x1,y1);             // the ground: cached chunks, then the tiles that move
    if(CLIM.weather==="sun") drawSun();
    const S=structuresOf(AREA);
    const ex0=Math.max(0,x0-4), ex1=Math.min(MAPW-1,x1+4), ey0=Math.max(0,y0-3), ey1=Math.min(MAPH-1,y1+3);   // tall and wide things (gatehouses) poke in from outside the view
    for(let y=ey0;y<=ey1;y++) for(let x=ex0;x<=ex1;x++){
      const t=MAP[y][x];
      if(t===T_GRASS||t===T_PATH||t===T_WATER||t===T_TALL||t===T_BLD||t===T_DOOR) continue;
      if(S.cover.has(x+","+y)) continue;                 // a landmark stands here
      const sx=x*TILE-camX, sy=y*TILE-camY, base=(y+1)*TILE;
      if(t===T_TREE)      list.push({k:base, f:()=>drawTree(sx,sy,x,y)});
      else if(t===T_ROCK) list.push({k:base, f:()=>drawRock(sx,sy,x,y)});
      else if(t===T_SIGN) list.push({k:base, f:()=>drawSign(sx,sy)});
      else if(t===T_GATE) queueGate(list,x,y,sx,sy);          // a gatehouse: several pieces, each at its own depth
      else if(t===T_SERGI||t===T_CESME||t===T_CIT||t===T_DOLMUS||t===T_OCAK||t===T_KAYIT) list.push({k:base, f:()=>drawProp(t,sx,sy,x,y)});
    }
    for(const b of S.bld)  if(b.x1>=ex0-1 && b.x0<=ex1+1) list.push({k:(b.y1+1)*TILE, f:()=>drawBuilding(b,camX,camY)});
    for(const l of S.land) list.push({k:(l.y+l.h)*TILE, f:()=>drawLandmark(l,camX,camY)});
    for(const p of pickupsHere()) list.push({k:(p.y+1)*TILE-4, f:()=>drawPickup(p,camX,camY)});   // olay.js
  }
  list.sort((a,b)=>a.k-b.k);
  for(const o of list) o.f();
  drawFish(camX,camY);                                   // yan.js: rod, line and float while fishing
  if(!indoor && CLIM.weather && CLIM.weather!=="sun") drawWeather(camX,camY);   // rain / snow / leaves fall in front
  if(!indoor && CLIM.flora==="apricot" && flag("ending")) drawPetals(camX,camY);
  drawParts(true,camX,camY);                             // footstep dust / grass bursts
  if(!indoor) drawAmbient();                             // day/night tint outdoors only
  if(!indoor) drawPois(camX,camY);                       // ipucu.js: balloons over the places worth knowing, readable by night too
}

/* ============================================================
   BATTLE BACKDROP — sky, two ridges, the village's landmark on
   the horizon, textured ground. Tinted by battleClim().
   ============================================================ */
function horizonMark(home,hz,col){
  ctx.fillStyle=col;
  if(home==="bahce"){                                    // the old walls
    ctx.fillRect(250,hz-22,230,22);
    for(let i=0;i<15;i++) ctx.fillRect(252+i*15.4,hz-29,9,8);
    for(const tx of [236,470]){ ctx.fillRect(tx,hz-40,24,40); ctx.fillRect(tx,hz-47,8,8); ctx.fillRect(tx+16,hz-47,8,8); }
    ctx.fillStyle="rgba(0,0,0,.35)"; ctx.beginPath(); ctx.moveTo(352,hz); ctx.lineTo(352,hz-12);
    ctx.quadraticCurveTo(365,hz-28,378,hz-12); ctx.lineTo(378,hz); ctx.fill();
  } else if(home==="kanyon"){                            // canyon walls and the fall
    ctx.beginPath(); ctx.moveTo(0,hz); ctx.lineTo(0,hz-150); ctx.lineTo(70,hz-140); ctx.lineTo(96,hz-90); ctx.lineTo(150,hz-70); ctx.lineTo(176,hz); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W,hz); ctx.lineTo(W,hz-130); ctx.lineTo(W-80,hz-118); ctx.lineTo(W-112,hz-60); ctx.lineTo(W-170,hz); ctx.fill();
    ctx.fillStyle="rgba(210,240,255,.7)"; ctx.fillRect(100,hz-88,7,88);
    ctx.fillStyle="rgba(255,255,255,.5)"; for(let i=0;i<4;i++){ const t=(CLOCK*0.8+i/4)%1; ctx.fillRect(101+i%2*3,hz-88+t*84,2,8); }
  } else if(home==="nemrut"){                            // the cone, glowing; heads at its foot
    ctx.beginPath(); ctx.moveTo(500,hz); ctx.lineTo(606,hz-128); ctx.lineTo(640,hz-128); ctx.lineTo(760,hz); ctx.fill();
    const g=ctx.createRadialGradient(623,hz-130,2,623,hz-130,46);
    g.addColorStop(0,"rgba(255,170,80,.75)"); g.addColorStop(1,"rgba(255,120,60,0)");
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(623,hz-130,46,0,7); ctx.fill();
    ctx.fillStyle=col; for(const hx of [288,316,344]){ ctx.fillRect(hx,hz-20,16,20); ctx.beginPath(); ctx.moveTo(hx,hz-20); ctx.lineTo(hx+8,hz-38); ctx.lineTo(hx+16,hz-20); ctx.fill(); }
  } else if(home==="aslantepe"){                         // the mound and its gate
    ctx.beginPath(); ctx.ellipse(400,hz,190,40,0,Math.PI,0); ctx.fill();
    for(const gx of [372,414]) ctx.fillRect(gx,hz-58,12,22);
    ctx.fillRect(366,hz-64,66,8);
  } else if(home==="kar"){                               // sharp snowy peaks
    for(const [px,ph,pw] of [[150,150,120],[330,120,110],[620,165,140]]){
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(px-pw,hz); ctx.lineTo(px,hz-ph); ctx.lineTo(px+pw,hz); ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.85)"; ctx.beginPath(); ctx.moveTo(px,hz-ph); ctx.lineTo(px+pw*0.28,hz-ph*0.72);
      ctx.lineTo(px+pw*0.1,hz-ph*0.78); ctx.lineTo(px,hz-ph*0.66); ctx.lineTo(px-pw*0.12,hz-ph*0.8); ctx.lineTo(px-pw*0.26,hz-ph*0.72); ctx.fill(); }
  } else if(home==="gunes"){                             // dunes
    ctx.beginPath(); ctx.ellipse(210,hz,240,34,0,Math.PI,0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(610,hz,220,24,0,Math.PI,0); ctx.fill();
  } else if(home==="ruzgar"){                            // a row of poplars
    for(let i=0;i<9;i++){ const px=120+i*70+((i*37)%23), ph=44+((i*53)%22), sw=Math.sin(CLOCK*1.4+i)*2;
      ctx.beginPath(); ctx.ellipse(px+sw,hz-ph*0.55,7,ph*0.55,0,0,7); ctx.fill(); ctx.fillRect(px-1,hz-8,2,8); }
  } else if(home==="yagmur"){                            // Sürgü: the lake under the rain, reeds along its shore
    ctx.fillStyle="rgba(120,160,190,.5)"; ctx.beginPath(); ctx.ellipse(W/2,hz-1,270,8,0,0,7); ctx.fill();
    ctx.fillStyle="rgba(220,236,248,.35)"; for(let i=0;i<7;i++) ctx.fillRect(170+i*70+Math.sin(CLOCK*0.8+i)*8,hz-3+(i%3),38,1.2);
    ctx.fillStyle=col; for(let i=0;i<22;i++){ const px=(i<11 ? 96+i*9 : W-96-(i-11)*9), ph=10+((i*37)%9), sw=Math.sin(CLOCK*1.6+i)*1.2;
      ctx.fillRect(px+sw*0.4,hz-ph,1.6,ph); ctx.beginPath(); ctx.ellipse(px+sw,hz-ph-2.5,1.8,3.6,0,0,7); ctx.fill(); }
  } else if(home==="saray"){                             // inside the mound: pillars, and the altar's glow
    for(const px of [70,210,590,730]){ ctx.fillRect(px-14,hz-170,28,170); ctx.fillRect(px-21,hz-178,42,11); ctx.fillRect(px-19,hz-9,38,9); }
    const g=ctx.createRadialGradient(W/2,hz-46,4,W/2,hz-46,150);
    g.addColorStop(0,`rgba(176,123,255,${0.5+Math.sin(CLOCK*1.7)*0.1})`); g.addColorStop(1,"rgba(176,123,255,0)");
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(W/2,hz-46,150,0,7); ctx.fill();
    ctx.fillStyle=col; ctx.fillRect(W/2-34,hz-22,68,22); ctx.fillRect(W/2-40,hz-28,80,8);
  }
}
function bg(platforms){
  const BC=battleClim(), hz=BT.hor, k=W/820, wk=BC.weather, inside=!!BC.indoor;      // inside: no sky above (the palace)
  const overcast=wk==="rain"||wk==="snow"||inside;
  const home=inside ? AREA : ((AREAS[AREA] && AREAS[AREA].parent) || AREA || "bahce");
  const cl=(AREAS[home]||{}).climate||"iliman", fl=BC.flora;
  const sky=BC.sky || ["#24406e","#3a5a86","#c9a36b"], mtn=BC.mtn||"#2c3f5e", gnd=BC.gnd||"#7d6a3f";
  let g=ctx.createLinearGradient(0,0,0,hz+40);
  g.addColorStop(0,sky[0]); g.addColorStop(.6,sky[1]); g.addColorStop(1,sky[2]);
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  const dusk=overcast ? 0 : Math.max(0,1-Math.abs(NIGHT-0.45)/0.35);                 // while the light is changing, the horizon warms
  if(dusk>0){ g=ctx.createLinearGradient(0,hz-120,0,hz); g.addColorStop(0,"rgba(255,140,80,0)"); g.addColorStop(1,`rgba(255,140,80,${(0.42*dusk).toFixed(3)})`);
    ctx.fillStyle=g; ctx.fillRect(0,hz-120,W,120); }
  if(NIGHT>0.2 && !overcast){                            // stars come out; a few are brighter
    ctx.fillStyle="#fff";
    for(let i=0;i<54;i++){ const r=hash2(i,7), r2=hash2(i,19), big=i%9===0;
      ctx.globalAlpha=(NIGHT-0.2)*(0.5+0.5*Math.sin(CLOCK*1.5+i*2.4));
      if(big){ ctx.beginPath(); ctx.arc(r*W,r2*(hz-36),1.5,0,7); ctx.fill(); } else ctx.fillRect(r*W, r2*(hz-36), 1.6, 1.6); }
    ctx.globalAlpha=1;
  }
  if(!overcast){                                         // sun by day, moon by night
    const sx=wk==="sun" ? W*0.82 : W*0.86, sy=wk==="sun" ? H*0.16 : 52, day=1-NIGHT;   // under sunny weather drawSun() paints a disc here too
    if(day>0.02){
      g=ctx.createRadialGradient(sx,sy,6,sx,sy,84); g.addColorStop(0,`rgba(255,236,190,${(0.5*day).toFixed(3)})`); g.addColorStop(1,"rgba(255,236,190,0)");
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(sx,sy,84,0,7); ctx.fill();
      ctx.save(); ctx.translate(sx,sy); ctx.rotate(CLOCK*0.05); ctx.fillStyle=`rgba(255,240,200,${(0.13*day).toFixed(3)})`;     // slow rays
      for(let i=0;i<10;i++){ ctx.rotate(Math.PI/5); ctx.beginPath(); ctx.moveTo(-5,0); ctx.lineTo(0,-58-(i%2)*14); ctx.lineTo(5,0); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle=`rgba(255,228,170,${(0.9*day).toFixed(3)})`; ctx.beginPath(); ctx.arc(sx,sy,27,0,7); ctx.fill();
      ctx.fillStyle=`rgba(255,250,225,${(0.7*day).toFixed(3)})`; ctx.beginPath(); ctx.arc(sx-5,sy-6,15,0,7); ctx.fill();
    }
    if(NIGHT>0.05){
      g=ctx.createRadialGradient(sx,sy,10,sx,sy,60); g.addColorStop(0,`rgba(200,216,250,${(0.3*NIGHT).toFixed(3)})`); g.addColorStop(1,"rgba(200,216,250,0)");
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(sx,sy,60,0,7); ctx.fill();
      ctx.fillStyle=`rgba(232,238,250,${(0.92*NIGHT).toFixed(3)})`; ctx.beginPath(); ctx.arc(sx,sy,22,0,7); ctx.fill();
      ctx.fillStyle=`rgba(180,192,214,${(0.6*NIGHT).toFixed(3)})`;                                                             // its seas
      for(const [mx,my,mr] of [[-9,-6,4.2],[-13,5,2.8],[-3,9,3.4],[-7,1,2]]){ ctx.beginPath(); ctx.arc(sx+mx,sy+my,mr,0,7); ctx.fill(); }
      ctx.fillStyle=sky[0]; ctx.globalAlpha=NIGHT; ctx.beginPath(); ctx.arc(sx+10,sy-6,19,0,7); ctx.fill(); ctx.globalAlpha=1;   // the crescent's dark side
    }
  }
  // clouds, in two layers: a shaded underside, the body, lit tops
  const snowy=wk==="snow";                              // snow clouds are pale, rain clouds dark
  const cBody=snowy ? "rgba(214,222,234,.5)" : overcast ? "rgba(74,84,100,.55)" : `rgba(255,255,255,${(0.34-NIGHT*0.2).toFixed(3)})`;
  const cUnder=snowy ? "rgba(120,134,156,.25)" : overcast ? "rgba(40,48,62,.4)" : "rgba(110,130,165,.16)";
  const cTop=snowy ? "rgba(255,255,255,.4)" : overcast ? "rgba(140,150,166,.3)" : `rgba(255,255,255,${(0.3-NIGHT*0.2).toFixed(3)})`;
  for(let i=0;i<(inside?0:overcast?8:5);i++){
    const far=i%2, sc=far?0.7:1, cx=((i*230+CLOCK*(far?3:6+i*1.7))%(W+280))-140, cy=(far?24:38)+((i*47)%52);
    const puffs=[[0,0,44,13],[-26,5,28,10],[28,6,30,10],[8,-7,24,10]];
    ctx.fillStyle=cUnder; for(const [dx,dy,rx,ry] of puffs){ ctx.beginPath(); ctx.ellipse(cx+dx*sc,cy+(dy+4.5)*sc,rx*sc,ry*sc,0,0,7); ctx.fill(); }
    ctx.fillStyle=cBody;  for(const [dx,dy,rx,ry] of puffs){ ctx.beginPath(); ctx.ellipse(cx+dx*sc,cy+dy*sc,rx*sc,ry*sc,0,0,7); ctx.fill(); }
    ctx.fillStyle=cTop;   for(const [dx,dy,rx,ry] of puffs){ ctx.beginPath(); ctx.ellipse(cx+(dx-rx*0.25)*sc,cy+(dy-ry*0.35)*sc,rx*0.55*sc,ry*0.5*sc,0,0,7); ctx.fill(); }
  }
  const dx=Math.sin(CLOCK*0.07)*5;                       // far ridge: paler, drifts a little
  ctx.fillStyle=tint(mtn,26); ctx.beginPath(); ctx.moveTo(-20,hz);
  for(const [px,ph] of [[60,60],[150,28],[250,84],[340,40],[450,96],[560,36],[660,70],[760,30]]) ctx.lineTo(px+dx,hz-ph);
  ctx.lineTo(W+20,hz); ctx.closePath(); ctx.fill();
  const peaks=[[0,120*k,230*k,100],[230*k,360*k,520*k,130],[520*k,650*k,W,80]];      // near ridge: three peaks, each with a lit face
  ctx.fillStyle=mtn; ctx.beginPath(); ctx.moveTo(0,hz);
  for(const [l,p,r,ph] of peaks){ ctx.lineTo(p,hz-ph); ctx.lineTo(r,hz); }
  ctx.closePath(); ctx.fill();
  if(!inside){
    ctx.fillStyle=tint(mtn,16);
    for(const [l,p,r,ph] of peaks){ ctx.beginPath(); ctx.moveTo(l,hz); ctx.lineTo(p,hz-ph); ctx.lineTo(p+(r-p)*0.16,hz-ph*0.42); ctx.lineTo(p-(p-l)*0.1,hz); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle="rgba(0,0,0,.12)"; ctx.lineWidth=1.2; ctx.beginPath();           // ribs running down from the peaks
    for(const [l,p,r,ph] of peaks){ ctx.moveTo(p+(r-p)*0.16,hz-ph*0.42); ctx.lineTo(p+(r-p)*0.34,hz); ctx.moveTo(p-(p-l)*0.3,hz-ph*0.5); ctx.lineTo(p-(p-l)*0.42,hz); }
    ctx.stroke();
    if(cl==="karli"){ ctx.fillStyle="rgba(255,255,255,.88)";                           // snow on the peaks
      for(const [l,p,r,ph] of peaks){ ctx.beginPath(); ctx.moveTo(p,hz-ph); ctx.lineTo(p+(r-p)*0.2,hz-ph*0.7); ctx.lineTo(p+(r-p)*0.1,hz-ph*0.76); ctx.lineTo(p+(r-p)*0.02,hz-ph*0.62);
        ctx.lineTo(p-(p-l)*0.08,hz-ph*0.78); ctx.lineTo(p-(p-l)*0.2,hz-ph*0.7); ctx.closePath(); ctx.fill(); } }
    if(cl!=="volkanik" && cl!=="bozkir" && cl!=="sicak"){                              // a line of trees along the foot of the hills
      ctx.fillStyle=tint(mtn,-26);
      for(let i=0;i<58;i++){ const r=hash2(i,61), px=i*14+r*8, th=7+r*8;
        if(cl==="karli"){ ctx.beginPath(); ctx.moveTo(px-4.5,hz); ctx.lineTo(px,hz-th-4); ctx.lineTo(px+4.5,hz); ctx.closePath(); ctx.fill(); }
        else { ctx.beginPath(); ctx.arc(px,hz-th*0.55,th*0.62,0,7); ctx.fill(); } }
    }
  }
  horizonMark(home, hz, shadeHex(mtn,-18));
  if(!inside){ g=ctx.createLinearGradient(0,hz-46,0,hz); g.addColorStop(0,"rgba(255,255,255,0)"); g.addColorStop(1,"rgba(255,255,255,.13)");   // haze where land meets sky
    ctx.fillStyle=g; ctx.fillRect(0,hz-46,W,46); }
  g=ctx.createLinearGradient(0,hz,0,H);                  // ground, darker toward the viewer
  g.addColorStop(0,gnd); g.addColorStop(1,shadeHex(gnd,-36));
  ctx.fillStyle=g; ctx.fillRect(0,hz,W,H-hz);
  ctx.save(); ctx.globalAlpha=.35; ctx.fillStyle=BC.grassA||"#6e9650"; ctx.fillRect(0,hz,W,34); ctx.restore();
  ctx.fillStyle="rgba(0,0,0,.07)";                       // furrows give it depth
  for(let i=0;i<6;i++){ const yy=hz+18+i*i*7.5; ctx.beginPath(); ctx.ellipse(W/2+((i*97)%120)-60,yy,W*0.62,3+i*1.4,0,0,7); ctx.fill(); }
  // what lies on the ground, by climate; things nearer the viewer are bigger
  for(let i=0;i<(inside?0:22);i++){ const r=hash2(i,11), r2=hash2(i,29), yy=hz+10+r2*r2*112, s=0.45+(yy-hz)/120, x=r*W;
    if(fl==="snow"){ ctx.fillStyle="rgba(255,255,255,.75)"; ctx.beginPath(); ctx.ellipse(x,yy,16*s,3.6*s,0,0,7); ctx.fill();          // drifts
      if(i%3===0){ ctx.fillStyle="#fff"; ctx.fillRect(x+6*s,yy-2*s,1.6,1.6); } }
    else if(fl==="ember"){ ctx.fillStyle="rgba(40,24,20,.5)"; ctx.beginPath(); ctx.ellipse(x,yy,6*s,2.6*s,0,0,7); ctx.fill();          // cinders, some still glowing
      if(i%3===0){ ctx.fillStyle=`rgba(255,130,50,${(0.5+0.35*Math.sin(CLOCK*2.4+i)).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(x,yy-0.6*s,2.6*s,1.1*s,0,0,7); ctx.fill(); } }
    else if(cl==="yagmurli"){ if(i%2===0){ ctx.fillStyle="rgba(150,185,210,.3)"; ctx.beginPath(); ctx.ellipse(x,yy,17*s,3.4*s,0,0,7); ctx.fill();   // puddles the rain rings
        const t=(CLOCK*0.9+r*3)%1; ctx.strokeStyle=`rgba(255,255,255,${(0.4*(1-t)).toFixed(2)})`; ctx.lineWidth=1; ctx.beginPath(); ctx.ellipse(x+3*s,yy,t*9*s,t*2*s,0,0,7); ctx.stroke(); } }
    else if(fl==="steppe"){ ctx.fillStyle=i%2 ? "rgba(0,0,0,.14)" : tint(gnd,24); ctx.beginPath(); ctx.ellipse(x,yy,5*s,2.4*s,0,0,7); ctx.fill(); }   // stones
    else { ctx.fillStyle=["#ffe27a","#fff6d8","#ff9a8a","#c9a4ff"][i%4]; ctx.beginPath(); ctx.arc(x,yy,1.3+s*1.1,0,7); ctx.fill();            // meadow flowers
      ctx.fillStyle="rgba(0,60,0,.2)"; ctx.fillRect(x-0.6,yy+1,1.2,3*s); }
  }
  if(inside){ ctx.strokeStyle="rgba(0,0,0,.12)"; ctx.lineWidth=1; ctx.beginPath();                       // the joints of a stone floor, running to the far wall
    for(let i=-6;i<=6;i++){ ctx.moveTo(W/2+i*34,hz); ctx.lineTo(W/2+i*150,H); }
    for(let j=1;j<6;j++){ const yy=hz+j*j*9; ctx.moveTo(0,yy); ctx.lineTo(W,yy); }
    ctx.stroke(); }
  for(let i=0;i<(inside?0:16);i++){ const r=hash2(i,3), tx=r*W, ty=hz+46+((r*91)%1)*70, s=0.8+((r*13)%1)*0.9;       // tufts near the viewer, in two tones
    ctx.fillStyle = fl==="snow" ? "rgba(255,255,255,.8)" : i%2 ? tint(BC.tall||"#3f7d3a",-6) : tint(BC.tall||"#3f7d3a",16);
    ctx.beginPath(); ctx.moveTo(tx-5*s,ty); ctx.lineTo(tx-2*s,ty-11*s); ctx.lineTo(tx,ty-2*s); ctx.lineTo(tx+3*s,ty-13*s); ctx.lineTo(tx+6*s,ty); ctx.closePath(); ctx.fill(); }
  if(platforms){
    platform(BT.eX, BT.eY+50, 118, 19, gnd, BC, inside);   // enemy
    platform(BT.pX, BT.pY+62, 176, 27, gnd, BC, inside);   // player
  }
  if(wk) battleWeather(wk);                              // light weather ambience behind the creatures
}
// Where a creature stands: a low mound of the local ground with a lit top and something growing (or lying) round its rim.
function platform(cx,cy,rw,rh,gnd,BC,inside){
  BC=BC||CLIM; const fl=BC.flora, top=BC.grassA||gnd;
  ctx.fillStyle="rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(cx,cy+6,rw*1.03,rh*1.05,0,0,7); ctx.fill();
  ctx.fillStyle=tint(gnd,-46); ctx.beginPath(); ctx.ellipse(cx,cy+3.5,rw,rh,0,0,7); ctx.fill();          // its side
  ctx.fillStyle=tint(top,-14); ctx.beginPath(); ctx.ellipse(cx,cy,rw,rh,0,0,7); ctx.fill();               // its top
  ctx.fillStyle=top; ctx.beginPath(); ctx.ellipse(cx-rw*0.06,cy-rh*0.12,rw*0.9,rh*0.78,0,0,7); ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.14)"; ctx.beginPath(); ctx.ellipse(cx-rw*0.2,cy-rh*0.3,rw*0.55,rh*0.36,0,0,7); ctx.fill();
  const n=Math.round(rw/9);                                // round the front of the rim
  for(let i=0;i<n;i++){ const an=Math.PI*(0.08+0.84*(i+0.5)/n), r=hash2(i,Math.round(cx)), px=cx+Math.cos(an)*rw*0.97, py=cy+Math.sin(an)*rh*0.97+1;
    if(inside){ ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(px-0.6,py-1,1.2,5); }                                                    // joints in a stone dais
    else if(fl==="snow"){ ctx.fillStyle="#f4f9ff"; ctx.beginPath(); ctx.ellipse(px,py,5+r*3,2.6+r,0,0,7); ctx.fill(); }
    else if(fl==="ember"){ ctx.fillStyle="#3a2a24"; ctx.beginPath(); ctx.ellipse(px,py+1,3.6+r*2,2.2,0,0,7); ctx.fill();
      if(i%3===0){ ctx.fillStyle=`rgba(255,130,50,${(0.55+0.35*Math.sin(CLOCK*2.6+i)).toFixed(2)})`; ctx.beginPath(); ctx.arc(px,py+0.4,1.3,0,7); ctx.fill(); } }
    else { const hgt=5+r*6; ctx.fillStyle = i%2 ? tint(BC.tall||"#3f7d3a",-8) : tint(BC.tall||"#3f7d3a",14);
      ctx.beginPath(); ctx.moveTo(px-2.6,py+1); ctx.lineTo(px-1,py-hgt); ctx.lineTo(px+0.4,py+1); ctx.lineTo(px+2.2,py-hgt*0.8); ctx.lineTo(px+3,py+1); ctx.closePath(); ctx.fill(); }
  }
}
