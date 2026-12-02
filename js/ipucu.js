"use strict";
/* ============================================================
   ipucu — orientation. A balloon floats over every place a new
   player should notice (save stone, healer, shop, guardian's hall,
   a spot to fish, the garden, the drying trays, the dolmuş, someone
   with a request); come close and a label says what it is for.
   Once the label of a kind has been read, its balloons go quiet
   (small, still) — the label still appears when you are near.
   Read state: G.flags["poi_<kind>"]. drawWorld calls drawPois last.
   ============================================================ */
const actKey=()=>TOUCH ? "A" : "Boşluk";
const POI_INFO={
  save:  {t:"Kayıt taşı",        h:()=>`${actKey()} ile kaydet; yenilirsen burada uyanırsın`},
  heal:  {t:"Şifahane",          h:()=>"Yorgun takımını iyileştirir"},
  shop:  {t:"Bakkal",            h:()=>"Küp ve ilaç al, kuruttuğun kayısıyı sat"},
  hall:  {t:"Bekçi konağı",      h:()=>"Mühür için bekçiyle sınan"},
  fish:  {t:"Burada balık tutulur", h:()=>G.bag.olta>0 ? `Suya dön, ${actKey()} ile oltayı at` : "Olta gerek: Tohma'daki balıkçıya sor"},
  garden:{t:"Kayısı bahçen",     h:()=>"Fidan dik, sula, kayısını topla"},
  rack:  {t:"Kayısı sergisi",    h:()=>"Kayısını kurut: iyileştirir, satılır"},
  bus:   {t:"Dolmuş durağı",     h:()=>"Uğradığın köylere hemen götürür"},
  quest: {t:"Senden bir isteği var", h:()=>`${actKey()} ile konuş`},
};
// The fixed places of an area, found once: [{k, x, y (world tiles), up (px above the tile's top)}]
function poisOf(id){
  const a=AREA_CACHE[id]; if(!a || (AREAS[id]||{}).interior) return [];
  if(a.poi) return a.poi;
  const out=[], g=a.grid, H=g.length, Wd=g[0].length, once={};
  const at=(x,y)=>(x>=0&&y>=0&&x<Wd&&y<H) ? g[y][x] : -1;
  for(let y=0;y<H;y++) for(let x=0;x<Wd;x++){ const t=g[y][x];
    if(t===T_KAYIT) out.push({k:"save",x,y,up:26});
    else if(t===T_DOLMUS) out.push({k:"bus",x,y,up:30});
    else if(t===T_OCAK && !once.g){ once.g=1; out.push({k:"garden",x:x+1.5,y,up:14}); }
    else if(t===T_SERGI && !once.r){ once.r=1; out.push({k:"rack",x,y,up:16}); } }
  for(const b of structuresOf(id).bld){ const k={healer:"heal",shop:"shop",hall:"hall"}[b.kind];
    if(k && b.door) out.push({k, x:b.door.x, y:b.y0, ny:b.y1+1, up:34}); }
  // up to two places to fish: water you can stand beside, nearest the village's safe spot, well apart
  const shore=[]; const land=t=>t===T_GRASS||t===T_PATH||t===T_FLOW||t===T_TALL||t===T_SNOW;
  for(let y=0;y<H;y++) for(let x=0;x<Wd;x++) if(g[y][x]===T_WATER && (land(at(x,y+1))||land(at(x,y-1))||land(at(x+1,y))||land(at(x-1,y))))
    shore.push({x,y,d:Math.abs(x-a.safe[0])+Math.abs(y-a.safe[1])});
  shore.sort((p,q)=>p.d-q.d);
  const picked=[]; for(const s of shore){ if(picked.length>=2) break;
    if(picked.every(p=>Math.abs(p.x-s.x)+Math.abs(p.y-s.y)>=10)) picked.push(s); }
  for(const s of picked) out.push({k:"fish",x:s.x,y:s.y,up:4});
  return a.poi=out;
}
// the picture inside a balloon
function poiIcon(k,x,y){
  ctx.lineCap="round"; ctx.lineJoin="round";
  if(k==="save"){ ctx.fillStyle="#4ea8ff"; ctx.beginPath(); ctx.moveTo(x,y-6); ctx.lineTo(x+5,y); ctx.lineTo(x,y+6); ctx.lineTo(x-5,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#bfe8ff"; ctx.beginPath(); ctx.moveTo(x,y-3); ctx.lineTo(x+2.5,y); ctx.lineTo(x,y+3); ctx.lineTo(x-2.5,y); ctx.closePath(); ctx.fill(); }
  else if(k==="heal"){ ctx.fillStyle="#f3a23a"; ctx.fillRect(x-1.8,y-6,3.6,12); ctx.fillRect(x-6,y-1.8,12,3.6); }
  else if(k==="shop"){ ctx.fillStyle="#f3c23a"; ctx.beginPath(); ctx.arc(x,y,5.6,0,7); ctx.fill(); ctx.strokeStyle="#a8861f"; ctx.lineWidth=1.3; ctx.beginPath(); ctx.arc(x,y,3.2,0,7); ctx.stroke(); }
  else if(k==="hall"){ ctx.fillStyle="#8a6fc0"; ctx.beginPath(); ctx.moveTo(x-5,y-5.5); ctx.lineTo(x+5,y-5.5); ctx.lineTo(x+5,y); ctx.quadraticCurveTo(x+4,y+5,x,y+6.5); ctx.quadraticCurveTo(x-4,y+5,x-5,y); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#e9e2ff"; ctx.beginPath(); ctx.arc(x,y-0.5,1.8,0,7); ctx.fill(); }
  else if(k==="fish"){ ctx.fillStyle="#3f9fc8"; ctx.beginPath(); ctx.ellipse(x+1,y,5.2,3.2,0,0,7); ctx.fill(); ctx.beginPath(); ctx.moveTo(x-3.5,y); ctx.lineTo(x-7,y-3.4); ctx.lineTo(x-7,y+3.4); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#11161f"; ctx.beginPath(); ctx.arc(x+3.4,y-0.8,0.9,0,7); ctx.fill(); }
  else if(k==="garden"){ ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(x,y+6); ctx.lineTo(x,y-1); ctx.stroke();
    ctx.fillStyle="#4f9a45"; ctx.beginPath(); ctx.ellipse(x-3,y-2.5,3.6,2,-0.6,0,7); ctx.ellipse(x+3,y-3.5,3.6,2,0.6,0,7); ctx.fill(); }
  else if(k==="rack"){ ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.arc(x,y+0.8,5,0,7); ctx.fill(); ctx.fillStyle="#3f8a3a"; ctx.beginPath(); ctx.ellipse(x+2,y-5,3,1.5,-0.5,0,7); ctx.fill(); }
  else if(k==="bus"){ ctx.fillStyle="#f4f1e8"; roundRect(x-7,y-4.5,14,8,2); ctx.fill(); ctx.fillStyle="#2f6fb0"; ctx.fillRect(x-7,y+0.2,14,1.6);
    ctx.fillStyle="#3d4d60"; ctx.fillRect(x-5.5,y-3.2,3.2,2.6); ctx.fillRect(x-1.4,y-3.2,3.2,2.6); ctx.fillRect(x+2.8,y-3.2,3,2.6);
    ctx.fillStyle="#22242c"; ctx.beginPath(); ctx.arc(x-3.8,y+4,1.9,0,7); ctx.arc(x+3.8,y+4,1.9,0,7); ctx.fill(); }
  else { ctx.fillStyle="#e0532f"; roundRect(x-1.6,y-6.5,3.2,8.4,1.6); ctx.fill(); ctx.beginPath(); ctx.arc(x,y+5,1.9,0,7); ctx.fill(); }
}
let POI_T={}, POI_LAST=0;                             // seconds each kind's label has been on screen
const POI_W={};                                       // label text → its width
function drawPois(camX,camY){
  if(G.cut || !G.world || (AREAS[AREA]||{}).interior) return;
  const w=G.world, dt=Math.min(0.1,Math.max(0,CLOCK-POI_LAST)); POI_LAST=CLOCK;
  let list=poisOf(AREA);
  if(typeof ERRANDS!=="undefined") for(const e of ERRANDS) if(e.area===AREA && !flag(e.flag)){        // someone here still wants something
    const n=(NPCS[AREA]||[]).find(m=>m.id===e.npc && (!m.show || m.show()));
    if(n){ if(list===poisOf(AREA)) list=list.slice(); list.push({k:"quest",x:n.x,y:n.y,up:14}); } }
  const pcx=w.px+TILE/2, pcy=w.py+TILE/2; let near=null, nd=1e9;
  for(const p of list){
    const wx=(p.x+0.5)*TILE, wy=p.y*TILE-p.up, sx=wx-camX, sy=wy-camY;
    if(sx<-30||sx>W+30||sy<-40||sy>H+30) continue;
    const quiet=!!flag("poi_"+p.k), s=quiet?0.72:1, bob=quiet?0:Math.sin(CLOCK*3.2+p.x*1.3)*2.6;
    const d=Math.hypot(wx-pcx,((p.ny!=null?p.ny:p.y)+0.5)*TILE-pcy); if(d<nd){ nd=d; near={p,sx,sy:sy+bob}; }
    ctx.save(); ctx.translate(sx,sy+bob); ctx.scale(s,s); ctx.globalAlpha=quiet?0.62:1;
    ctx.fillStyle="rgba(0,0,0,.22)"; roundRect(-11,-21,22,20,7); ctx.fill();                              // balloon: shadow, body, tail
    ctx.fillStyle="#fffdf6"; roundRect(-11,-23,22,20,7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-4,-4.5); ctx.lineTo(0,2); ctx.lineTo(4,-4.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="rgba(40,50,70,.35)"; ctx.lineWidth=1; roundRect(-11,-23,22,20,7); ctx.stroke();
    poiIcon(p.k,0,-13);
    ctx.restore();
  }
  if(!near || nd>TILE*2.7 || DLG.active) return;
  const info=POI_INFO[near.p.k], hint=info.h();                                                           // the nearest one explains itself
  POI_T[near.p.k]=(POI_T[near.p.k]||0)+dt;
  if(POI_T[near.p.k]>1.6 && !flag("poi_"+near.p.k)) G.flags["poi_"+near.p.k]=true;                        // read: saved with the next step
  ctx.save();
  let tw=POI_W[info.t], hw=POI_W[hint];                                                                // text widths, measured once
  if(tw==null){ ctx.font="bold 12px 'Segoe UI',system-ui,sans-serif"; tw=POI_W[info.t]=ctx.measureText(info.t).width; }
  if(hw==null){ ctx.font="11px 'Segoe UI',system-ui,sans-serif"; hw=POI_W[hint]=ctx.measureText(hint).width; }
  const bw=Math.max(tw,hw)+20, bh=36, bx=Math.max(6,Math.min(W-6-bw,near.sx-bw/2)), by=Math.max(84,near.sy-30-bh);   // never under the HUD along the top
  ctx.fillStyle="rgba(0,0,0,.3)"; roundRect(bx+1,by+2,bw,bh,9); ctx.fill();
  ctx.fillStyle="rgba(15,23,42,.92)"; roundRect(bx,by,bw,bh,9); ctx.fill();
  ctx.strokeStyle="rgba(243,162,58,.85)"; ctx.lineWidth=1.4; roundRect(bx,by,bw,bh,9); ctx.stroke();
  ctx.textAlign="left"; ctx.textBaseline="alphabetic";
  ctx.fillStyle="#fff"; ctx.font="bold 12px 'Segoe UI',system-ui,sans-serif"; ctx.fillText(info.t,bx+10,by+15);
  ctx.fillStyle="#cfd9ee"; ctx.font="11px 'Segoe UI',system-ui,sans-serif"; ctx.fillText(hint,bx+10,by+29);
  ctx.restore();
}
