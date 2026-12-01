"use strict";
/* ============================================================
   grow — how creatures grow: learnsets and teaching moves,
   evolution (data change + the scene), and the creature journal
   state (which species were seen / owned).
   ============================================================ */

/* ---------- learnsets ---------- */
function learnsetOf(id){
  const l=SPECIES[id].learn;
  return typeof l==="string" ? SPECIES[l].learn : l;     // evolved forms share the line's learnset
}
// what a creature of this level knows if nobody chose for it: the last four it learned
function defaultMoves(id,lvl){
  const ids=[];
  for(const [L,m] of learnsetOf(id)) if(L<=lvl && !ids.includes(m)) ids.push(m);
  const out=ids.slice(-4);
  if(!out.some(m=>MOVES[m].kind==="damage")){              // never leave it unable to attack
    const d=ids.find(m=>MOVES[m].kind==="damage") || learnsetOf(id)[0][1];
    out[0]=d;
  }
  return out;
}
function movesLearnedAt(id,L){ return learnsetOf(id).filter(e=>e[0]===L).map(e=>e[1]); }
function buildMoves(ids){ return ids.map(m=>Object.assign({id:m}, MOVES[m])); }
const KIND_LABEL={buff:"Güçlendir",debuff:"Zayıflat",heal:"İyileş",status:"Durum"};
function moveLabel(m){
  return m.kind==="damage" ? `${m.name} (${m.type}, güç ${m.power})` : `${m.name} (${m.type}, ${KIND_LABEL[m.kind]})`;
}
/* Teach `moveId` to `h` — anything with a `moveIds` array (a combatant, or a
   stand-in for a roster entry). With four moves known the player chooses what
   to forget. `announce(text)` shows a line: the battle log in a fight, the
   dialogue box elsewhere. → true if the move was learned. */
async function teachMove(h, spName, moveId, announce){
  if(h.moveIds.includes(moveId)) return false;
  const m=MOVES[moveId];
  if(h.moveIds.length<4){
    h.moveIds.push(moveId);
  } else {
    const labels=h.moveIds.map(x=>"Unut: "+moveLabel(MOVES[x]));
    labels.push("Öğrenmesin");
    const i=await ask(`${spName} yeni bir hamle öğrenmek istiyor: ${moveLabel(m)}. Ama dört hamlesi dolu. Hangisinin yerine geçsin?`,
                      labels, {cancel:4});
    if(i===undefined || i>=4){ await announce(`${spName}, ${m.name} hamlesini öğrenmedi.`); return false; }
    const old=MOVES[h.moveIds[i]].name;
    h.moveIds[i]=moveId;
    await announce(`${spName}, ${old} hamlesini unuttu…`);
  }
  if(h.moves) h.moves=buildMoves(h.moveIds);              // usable right away in a fight
  await announce(`📖 ${spName}, <b>${m.name}</b> öğrendi!`);
  return true;
}

/* ---------- creature journal state: 1 = seen, 2 = owned ---------- */
function dexMark(id,lvl){ if(SPECIES[id] && (G.dex[id]||0)<lvl) G.dex[id]=lvl; }
function dexCounts(){
  let seen=0, own=0;
  for(const id of DEX_ORDER){ const v=G.dex[id]||0; if(v>=1) seen++; if(v>=2) own++; }
  return {seen, own, total:DEX_ORDER.length};
}

/* ============================================================
   EVOLUTION — checked after every battle for the whole party.
   The roster is keyed by species, so evolving renames the entry;
   it waits if the player already owns the evolved species.
   ============================================================ */
function pendingEvos(){
  return G.party.filter(id=>{
    const e=SPECIES[id].evo, r=G.roster[id];
    return e && r && r.level>=e.lvl && !G.roster[e.to] && !(r.hp!=null && r.hp<=0);
  });
}
function applyEvolution(from){
  const to=SPECIES[from].evo.to, r=G.roster[from];
  const oldMax=calcStats(SPECIES[from].base, r.dv||AVG_DV, r.level).maxHp;
  const newMax=calcStats(SPECIES[to].base,   r.dv||AVG_DV, r.level).maxHp;
  if(r.hp!=null) r.hp=Math.min(newMax, r.hp+(newMax-oldMax));   // the HP it gained comes with it
  if(!Array.isArray(r.moves) || !r.moves.length) r.moves=defaultMoves(from, r.level);  // keep what it knew
  delete G.roster[from]; G.roster[to]=r;
  const i=G.party.indexOf(from); if(i>=0) G.party[i]=to;
  syncLead(); dexMark(to,2);
  return to;
}
const rawSleep = ms=>new Promise(r=>setTimeout(r,ms));
async function evolveScene(from){
  const to=SPECIES[from].evo.to, a=SPECIES[from].name, b=SPECIES[to].name;
  G.evo={from, to, phase:0, t0:CLOCK};
  show("evo");
  await say(`Ne? ${a} evrim geçiriyor!`);
  G.evo.phase=1; G.evo.t0=CLOCK; sfx("level");
  await rawSleep(2400);
  applyEvolution(from);
  G.evo.phase=2; G.evo.t0=CLOCK; jingle("evo");
  burstAt(W/2, 200, SPECIES[to].color, 26); riseAt(W/2, 200, "#fff3c4", 18);
  await rawSleep(500);
  await say(`Tebrikler! ${a} evrilip ${b} oldu!`);
  // moves the new form picks up at this very level (e.g. its signature move)
  const r=G.roster[to], h={moveIds:r.moves};
  for(const mid of movesLearnedAt(to, r.level))
    await teachMove(h, b, mid, t=>say(t.replace(/<\/?b>/g,"")));
  G.evo=null;
}
// Run every evolution that is due, one after another (a creature far above
// its level can evolve twice in a row). Resolves when the world is back.
async function runEvolutions(){
  let list=pendingEvos();
  if(!list.length) return;
  const wasCut=G.cut; G.cut=true;
  for(let guard=0; list.length && guard<12; guard++){
    await evolveScene(list[0]);
    list=pendingEvos();
  }
  PARTS.length=0;
  G.cut=wasCut;
  updateWorldHud(); saveGame(); show("world");
}
// canvas side of the scene (ui.js render() calls this while G.screen==="evo")
function drawEvo(){
  bg(false);
  ctx.fillStyle="rgba(6,10,20,.6)"; ctx.fillRect(0,0,W,H);
  const e=G.evo; if(!e) return;
  const x=W/2, y=196, t=CLOCK-e.t0;
  const glow=a=>{ if(a<=0) return;
    const g=ctx.createRadialGradient(x,y,6,x,y,130);
    g.addColorStop(0,`rgba(255,255,255,${a})`); g.addColorStop(0.55,`rgba(255,244,200,${a*0.75})`); g.addColorStop(1,"rgba(255,244,200,0)");
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,130,0,7); ctx.fill(); };
  if(e.phase===0){ drawCreature(e.from, x, y, 1.5, 1); }
  else if(e.phase===1){                               // the light takes over, shapes flicker faster and faster
    const k=Math.min(1,t/2.4), flick=Math.sin(t*t*10)>0;
    drawCreature(flick?e.from:e.to, x, y, 1.5*(1+0.05*Math.sin(t*16)), 1);
    glow(0.3+0.7*k);
  } else {
    drawCreature(e.to, x, y, 1.5, 1, "happy");
    glow(Math.max(0,1-t/0.9));
    drawParts(false,0,0);
  }
}
