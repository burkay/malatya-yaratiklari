"use strict";
/* ============================================================
   npcs — people in the world: looks, who stands where, talking,
   trainers' line of sight, cutscene lock, story hooks per area.
   The actual cast and scripts live in act1.js (and later acts).

   An NPC is  { id, x, y, dir, look, name, talk, sight?, trainer?, show? }
     talk(npc)  async script run when the player talks to them
     sight      tiles they watch in `dir`; with `trainer` they challenge on sight
     show()     optional: only present while it returns true
   ============================================================ */

/* ---------- looks (drawAvatar reads these) ---------- */
const LOOKS={
  // the four the player can pick
  p1:{skin:"#f0c39a", top:"#e0532f", style:"cap",   body:"#3563b0", arm:"#2c528f", feet:"#27406e"},
  p2:{skin:"#ecb98f", top:"#3a2a22", style:"long",  body:"#b0457a", arm:"#8f3762", feet:"#3a2f4e"},
  p3:{skin:"#c98f62", top:"#241f1c", style:"hair",  body:"#3f8f5a", arm:"#2f6f46", feet:"#2b3a2e"},
  p4:{skin:"#f3d0ae", top:"#7a4fb0", style:"scarf", body:"#e0a03a", arm:"#b97f26", feet:"#4a3a26", trim:"#e8c66a"},
  // the cast
  nine:    {skin:"#e8bd9c", top:"#b8324a", style:"scarf",  body:"#5a7a4a", arm:"#48653b", feet:"#3a2f26", trim:"#f3d7a0"},
  poyraz:  {skin:"#e0a878", top:"#1f1a18", style:"hair",   body:"#c0392b", arm:"#992d22", feet:"#2a2a30"},
  sifaci:  {skin:"#f0c9a8", top:"#eef2f7", style:"scarf",  body:"#dfe8f0", arm:"#c3d0dc", feet:"#6a7682", trim:"#f3a23a"},
  bakkal:  {skin:"#e6b48c", top:"#7a4a22", style:"kasket", body:"#6b8f3a", arm:"#55732e", feet:"#3a2f26", beard:"#5a4636"},
  dede:    {skin:"#e2b594", top:"#8a8a8a", style:"kasket", body:"#6e5a48", arm:"#57473a", feet:"#2f2620", beard:"#e8e8e8"},
  bahcivan:{skin:"#d39a6e", top:"#c9a24a", style:"kasket", body:"#4f7a3a", arm:"#3f612e", feet:"#3a2f26"},
  cocuk:   {skin:"#f0c39a", top:"#5a3a22", style:"hair",   body:"#f3a23a", arm:"#c9862e", feet:"#3563b0"},
  cirak:   {skin:"#e6b48c", top:"#2f6b34", style:"cap",    body:"#8fae4a", arm:"#748f3a", feet:"#3a2f26"},
  balikci: {skin:"#d9a67c", top:"#2f5f7a", style:"kasket", body:"#4a7f9a", arm:"#3a667c", feet:"#2a3a44", beard:"#6a5a4a"},
  sazci:   {skin:"#ecb98f", top:"#5a2a1a", style:"long",   body:"#3f8f6a", arm:"#2f7052", feet:"#2b3a2e"},
  koylu:   {skin:"#e6b48c", top:"#4a7f9a", style:"scarf",  body:"#9a6a8a", arm:"#7c546f", feet:"#3a2f26"},
  irmak:   {skin:"#ecc3a0", top:"#1f4f7a", style:"long",   body:"#2f7fb0", arm:"#25668f", feet:"#1f3a52"},
  defineci:{skin:"#d9a67c", top:"#2a2a30", style:"mask",   body:"#3e3a44", arm:"#2e2b33", feet:"#1c1a20"},
};
const PLAYER_LOOKS=["p1","p2","p3","p4"];
function playerLook(){ return LOOKS[G.look] || LOOKS.p1; }

/* ---------- registries (filled by act files) ---------- */
const NPCS={};          // areaId → [npc, …]
const AREA_ENTER={};    // areaId → function run each time the player enters that area
const TRAINERS={};      // id → { name, cls, party:[[speciesId,lvl],…]|fn, money, intro, win, after, soft?, loseText? }

function npcsHere(){ return (NPCS[AREA]||[]).filter(n=>!n.show || n.show()); }
function npcAt(x,y){
  const list=NPCS[AREA]; if(!list) return null;
  for(const n of list) if(n.x===x && n.y===y && (!n.show || n.show())) return n;
  return null;
}

/* ---------- cutscenes ----------
   A script is an async function built from say()/ask()/trainerBattle().
   While one runs, G.cut blocks walking, talking and the menus. */
async function runScript(fn){
  if(G.cut) return;
  G.cut=true; pressed.clear();
  try{ await fn(); }
  catch(e){ console.error("script failed:", e); }
  finally{ G.cut=false; pressed.clear(); updateWorldHud(); saveGame(); }
}
const OPPOSITE={up:"down",down:"up",left:"right",right:"left"};
function talkTo(n){
  n.dir=OPPOSITE[G.world.dir]||n.dir;               // turn to face the player
  sfx("select");
  runScript(()=>n.talk(n));
}
function areaEntered(){ const h=AREA_ENTER[AREA]; if(h) h(); }

/* ---------- trainers ---------- */
// Standard trainer conversation: challenge once, then small talk forever.
function trainerTalk(id){
  return async ()=>{
    const tr=TRAINERS[id];
    const lines=t=>[].concat(t).map(text=>({who:tr.name, text}));   // a string or several
    if(flag("t_"+id)){ await say(lines(tr.after)); return; }
    await say(lines(tr.intro));
    const r=await trainerBattle(tr);
    if(!r.won) return;                              // lost: you woke up at the healer
    setFlag("t_"+id);
    await say(lines(tr.win));
    if(tr.onWin) await tr.onWin();
  };
}
// Called after every step: did we just walk into an unbeaten trainer's view?
function spotCheck(){
  const w=G.world;
  for(const n of npcsHere()){
    if(!n.sight || !n.trainer || flag("t_"+n.trainer)) continue;
    const [dx,dy]=DIRV[n.dir||"down"];
    for(let i=1;i<=n.sight;i++){
      const x=n.x+dx*i, y=n.y+dy*i;
      if(x===w.tx && y===w.ty){
        runScript(async ()=>{
          n.alertUntil=CLOCK+0.9; sfx("encounter");   // "!" over their head
          await sleep(750);
          await n.talk(n);
        });
        return true;
      }
      if(x<0||y<0||x>=MAPW||y>=MAPH || BLOCKED.has(MAP[y][x]) || npcAt(x,y)) break;
    }
  }
  return false;
}

/* ---------- drawing: everyone standing in the area, back to front ---------- */
function drawActors(camX,camY){
  const w=G.world, list=npcsHere().map(n=>({y:n.y*TILE, n}));
  list.push({y:w.py+0.5, me:true});
  list.sort((a,b)=>a.y-b.y);
  for(const a of list){
    if(a.me){ drawAvatar(w.px-camX, w.py-camY, w.dir, w.moving, w.t, playerLook()); continue; }
    const n=a.n, sx=n.x*TILE-camX, sy=n.y*TILE-camY;
    drawAvatar(sx, sy, n.dir||"down", false, 0, LOOKS[n.look]||LOOKS.koylu);
    if(n.alertUntil && CLOCK<n.alertUntil){         // spotted you
      ctx.fillStyle="#fff"; roundRect(sx+13,sy-22,14,18,4); ctx.fill();
      ctx.fillStyle="#d8342a"; ctx.font="bold 15px 'Segoe UI',system-ui,sans-serif"; ctx.textAlign="center";
      ctx.fillText("!", sx+20, sy-8);
    }
  }
}
