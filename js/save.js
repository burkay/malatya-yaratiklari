"use strict";
/* ============================================================
   save — 3 localStorage slots (format v4), autosave, migration
   of the old single v1/v2 save, JSON export / import.
   Settings live separately (core.js) and are shared by all slots.
   ============================================================ */
const SLOTS=3;
const SLOT_KEY=n=>"malatya-yaratiklari-slot-"+n;
const OLD_KEY="malatya-yaratiklari-save";            // pre-v2.0 single save

function snapshot(){
  const w=G.world;
  return { game:"malatya-yaratiklari", v:4, mv:2, ts:Date.now(), play:Math.floor(G.play||0),   // mv: map size (2 = the big villages of v3.1)
           name:G.name, look:G.look, dex:G.dex,
           party:G.party, roster:G.roster, bag:G.bag, money:G.money, flags:G.flags, garden:G.garden,
           area:AREA, clock:Math.floor(CLOCK%DAYLEN),
           world: w ? {tx:w.tx,ty:w.ty,dir:w.dir} : null };
}
function saveGame(){
  if(!G.party.length) return;                        // nothing to save before a starter is picked
  try{ localStorage.setItem(SLOT_KEY(G.slot), JSON.stringify(snapshot())); }catch(e){}
}

// Accept anything save-shaped (v1/v2/v3, or an imported file) and return a
// clean v3 object, or null if it can't be a playable save.
function normalizeSave(d){
  if(!d || typeof d!=="object") return null;
  const int=(v,lo,hi,def)=>{ v=Math.floor(+v); return Number.isFinite(v) ? Math.max(lo,Math.min(hi,v)) : def; };
  const roster={};
  const src=(d.roster && typeof d.roster==="object") ? d.roster : {};
  for(const id of Object.keys(src)){
    const r=src[id];
    if(!SPECIES[id] || !r || typeof r!=="object") continue;
    const level=int(r.level,1,100,LEVEL);
    const dvIn=(r.dv && typeof r.dv==="object") ? r.dv : AVG_DV;
    const e={ level, exp:Math.max(xpForLevel(level), int(r.exp,0,1e9,0)),
              dv:{ hp:int(dvIn.hp,0,15,8), atk:int(dvIn.atk,0,15,8), def:int(dvIn.def,0,15,8), spd:int(dvIn.spd,0,15,8) },
              st: ST[r.st] ? r.st : null };
    if(typeof r.hp==="number" && Number.isFinite(r.hp)) e.hp=Math.max(0,r.hp);
    const mv=Array.isArray(r.moves) ? [...new Set(r.moves)].filter(m=>MOVES[m]).slice(0,4) : [];
    if(mv.length) e.moves=mv;                      // absent → the level's default set
    if(MOVES[r.last]) e.last=r.last;               // the move it made last (the fight menu's repeat button)
    roster[id]=e;
  }
  let party = Array.isArray(d.party) ? d.party : (d.activeId ? [d.activeId] : []);   // v1 had activeId only
  party=[...new Set(party)].filter(id=>roster[id]).slice(0,PARTY_MAX);
  if(!party.length){ const k=Object.keys(roster); if(k.length) party=[k[0]]; }
  if(!party.length) return null;
  const bag={};
  for(const id of ITEM_ORDER) bag[id]=int(d.bag && d.bag[id],0,999,0);
  let w=d.world;
  if(w && int(d.mv,1,9,1)<2 && AREAS[d.area] && !AREAS[d.area].interior && Number.isInteger(w.tx) && Number.isInteger(w.ty))
    w={tx:w.tx*2, ty:w.ty*2, dir:w.dir};           // saved on the small maps: the same spot on the doubled one
  const flags=(d.flags && typeof d.flags==="object" && !Array.isArray(d.flags)) ? Object.assign({},d.flags) : {};
  // Saves from before the story (v ≤ 3) already have a team: skip the opening for them.
  if(int(d.v,0,99,0)<4){ flags.starter=true; flags.rival1=true; }
  const dex={};                                    // journal: keep what was recorded, and you own what you carry
  if(d.dex && typeof d.dex==="object") for(const id of DEX_ORDER){ const v=int(d.dex[id],0,2,0); if(v) dex[id]=v; }
  for(const id of Object.keys(roster)) dex[id]=2;
  const garden=newGarden(), gs=d.garden;           // v2.6; an older save simply has an empty garden
  if(gs && typeof gs==="object"){
    if(Array.isArray(gs.plots)) gs.plots.slice(0,garden.plots.length).forEach((p,i)=>{
      if(p && typeof p==="object") garden.plots[i]={ t:int(p.t,0,2e9,0), w:int(p.w,0,1,0), n:int(p.n,0,99999,0) }; });
    if(gs.rack && typeof gs.rack==="object") garden.rack={ n:int(gs.rack.n,0,12,0), t:int(gs.rack.t,0,2e9,0) };
  }
  const name=(typeof d.name==="string" ? d.name : "").replace(/[<>&{}]/g,"").trim().slice(0,12);
  return { game:"malatya-yaratiklari", v:4, mv:2, ts:int(d.ts,0,1e15,0), play:int(d.play,0,1e9,0),
           name, look:PLAYER_LOOKS.includes(d.look) ? d.look : "p1", dex,
           party, roster, bag, money:int(d.money,0,9999999,START_MONEY),
           flags, garden,
           area:AREAS[d.area] ? d.area : "bahce", clock:int(d.clock,0,DAYLEN,0),
           world:(w && Number.isInteger(w.tx) && Number.isInteger(w.ty))
                   ? {tx:w.tx, ty:w.ty, dir:DIRV[w.dir] ? w.dir : "down"} : null };
}
function readSlot(n){
  try{ return normalizeSave(JSON.parse(localStorage.getItem(SLOT_KEY(n))||"null")); }
  catch(e){ return null; }
}
function writeSlot(n,d){ try{ localStorage.setItem(SLOT_KEY(n), JSON.stringify(d)); return true; }catch(e){ return false; } }
function deleteSlot(n){ try{ localStorage.removeItem(SLOT_KEY(n)); }catch(e){} }
function firstEmptySlot(){ for(let n=1;n<=SLOTS;n++) if(!readSlot(n)) return n; return 0; }
// the slot "Devam Et" resumes: the last one played, else the first that has data
function resumeSlot(){
  if(readSlot(SET.slot)) return SET.slot;
  for(let n=1;n<=SLOTS;n++) if(readSlot(n)) return n;
  return 0;
}

function loadSlot(n){
  const d=readSlot(n);
  if(!d) return false;
  G.slot=n; SET.slot=n; saveSettings();
  if(typeof gotClear==="function") gotClear();        // ui.js: no card left over from the game that was open
  G.roster=d.roster; G.party=d.party; syncLead();
  G.bag=d.bag; G.money=d.money; G.flags=d.flags; G.play=d.play; G.garden=d.garden;
  G.name=d.name; G.look=d.look; G.dex=d.dex; G.evo=null; G.cut=false;
  G.player=null; G.enemy=null; G.partyMon=null; G.trainer=null; G.battleDone=null;
  G.busy=false; G.over=false;
  CLOCK=d.clock;                                     // resume at the saved time of day
  const a=loadArea(d.area);
  const ok = d.world && walkable(d.world.tx,d.world.ty)
             && MAP[d.world.ty][d.world.tx]!==T_GATE;     // never resume on a gate
  const wp = ok ? d.world : {tx:a.safe[0],ty:a.safe[1],dir:"down"};
  G.world={ tx:wp.tx,ty:wp.ty, px:wp.tx*TILE,py:wp.ty*TILE, dir:wp.dir||"down",
            moving:false,t:0, fromX:wp.tx,fromY:wp.ty,toX:wp.tx,toY:wp.ty,
            encCD:3, stepsSince:0, lock:false };
  return true;
}

// One-time: move the pre-v2.0 save into slot 1 (kept as a backup copy too).
function migrateOldSave(){
  try{
    const raw=localStorage.getItem(OLD_KEY);
    if(!raw) return;
    const old=JSON.parse(raw), d=normalizeSave(old);
    if(d && !localStorage.getItem(SLOT_KEY(1))){
      d.ts=Date.now(); writeSlot(1,d);
      if(old && old.muted){ SET.muted=true; saveSettings(); }
    }
    localStorage.setItem(OLD_KEY+"-yedek", raw);
    localStorage.removeItem(OLD_KEY);
  }catch(e){}
}

/* ---------- export / import (move a save between devices or origins) ---------- */
function exportSlot(n){
  const d=readSlot(n); if(!d) return false;
  const blob=new Blob([JSON.stringify(d,null,1)],{type:"application/json"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`malatya-yaratiklari-kayit-${n}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
  return true;
}
// → Promise<boolean>: true when the file was a valid save and is now in slot n
async function importSlot(n,file){
  try{
    if(!file || file.size>2e6) return false;
    const d=normalizeSave(JSON.parse(await file.text()));
    if(!d) return false;
    if(!d.ts) d.ts=Date.now();
    return writeSlot(n,d);
  }catch(e){ return false; }
}
