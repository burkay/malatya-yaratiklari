"use strict";
/* ============================================================
   ui — screen switching, render dispatch + main loop, menus
   (title, starter, party, shop, save slots, settings),
   keyboard / touch input, fullscreen, boot.  Loaded last.
   ============================================================ */

/* ---------- screens ---------- */
const screens = {
  title:    $("#screen-title"),
  select:   $("#screen-select"),
  battle:   $("#hud"),
  result:   $("#screen-result"),
  world:    $("#screen-world"),
  party:    $("#screen-party"),
  shop:     $("#screen-shop"),
  slots:    $("#screen-slots"),
  settings: $("#screen-settings"),
  name:     $("#screen-name"),
  bag:      $("#screen-bag"),
  dex:      $("#screen-dex"),
  evo:      $("#screen-evo"),
  map:      $("#screen-map"),
  quests:   $("#screen-quests"),
};
const WORLDISH = new Set(["world","party","shop","bag","dex","map","quests"]);
const INGAME   = new Set(["world","party","shop","bag","dex","map","quests","evo","battle","result","select"]);
function show(name){
  for(const k in screens) screens[k].classList.toggle("hidden", k!==name);
  G.screen = name;
  // overworld screens use the current area's theme (Battalgazi → default "world")
  const home = (AREA && AREAS[AREA] && AREAS[AREA].parent) || AREA;   // a room plays its village's theme
  const own = AREA && AREAS[AREA] && AREAS[AREA].music;             // a place with a theme of its own (the palace)
  const areaTrack = (own && SONGS[own]) ? own : (home && SONGS[home]) ? home : "world";
  if(name==="battle") setMusic(G.legend ? "legend" : G.trainer ? (G.trainer.music||"trainer") : "battle");   // wild / trainer / rival / guardian / legend
  else if(name==="result") setMusic(G.resultMus||areaTrack);       // victory / defeat
  else if(WORLDISH.has(name)) setMusic(areaTrack);
  else if(name==="title"||name==="name") setMusic("title");
  else if(name==="evo") setMusic("victory");
  // settings / slots keep whatever is already playing
  syncTouch();
}

/* ---------- overworld HUD chip, toast, flash ---------- */
function updateWorldHud(){
  const el=$("#world-party"); if(!el) return;
  const id=G.activeId;
  const seals=sealCount();
  let h="";
  if(id){
    const r=G.roster[id]||{level:LEVEL,exp:xpForLevel(LEVEL)};
    const cur=xpForLevel(r.level), next=xpForLevel(r.level+1);
    const pct=Math.max(0,Math.min(1,(r.exp-cur)/(next-cur)))*100;
    h = `<span class="nm">${SPECIES[id].name}</span>`+
        `<span class="lv">Sv ${r.level}</span>`+
        `<span class="xpbar"><i style="width:${pct.toFixed(0)}%"></i></span>`+
        `<span class="lv">${icon("team")} ${partyAlive().length}/${G.party.length}</span>`;
  }
  h += `<span class="lv">${icon("coin")} ${G.money}</span>`;
  if(seals) h += `<span class="lv">${icon("seal")} ${seals}/5</span>`;
  el.innerHTML=h;
  const q=$("#world-quest"); q.innerHTML=icon("scroll"); q.append(" "+objective());   // act1.js
}
let toastTimer=null;
function toast(msg){                                  // short, non-blocking note (area names etc.)
  const el=$("#world-toast"); el.textContent=msg||""; el.style.opacity=msg?1:0;
  clearTimeout(toastTimer);
  if(msg) toastTimer=setTimeout(()=>{ el.style.opacity=0; }, 3200);
}
/* "You got something" — a card of its own at the top of the screen, never a line in the dialogue box
   (there it read as more talk: user, v3.9.7). give() and giveMoney() (act1.js) feed it, a seal adds a
   row too; things got together share one card. It stays while a conversation is going on and a few
   seconds more.  row: {ic: icon name, name, n? (×n), note? (e.g. "2/5"), bag?: it went into the bag,
   hd?, ft?: this row's own heading and foot for the card — a quest item found on the ground (olay.js)} */
let GOT=[], gotTimer=0;
function gotClear(){ clearTimeout(gotTimer); GOT=[]; $("#got").classList.add("hidden"); }   // a new or loaded game starts without a leftover card
function gotCard(row){
  const same=GOT.find(r=>r.name===row.name && !r.note && !row.note);
  if(same) same.n=(same.n||0)+(row.n||0); else GOT.push(Object.assign({},row));
  const el=$("#got"), bag=GOT.some(r=>r.bag), hd=GOT.filter(r=>r.hd).pop(), ft=GOT.filter(r=>r.ft).pop();
  el.innerHTML=`<div class="hd">${hd ? hd.hd : GOT.every(r=>r.bag) ? "Yeni eşya" : "Kazandın"}</div>`+
    GOT.map(r=>`<div class="row">${icon(r.ic)}<span>${r.name}</span><b>${r.note || (r.n ? "×"+r.n : "")}</b></div>`).join("")+
    (ft ? `<div class="ft">${ft.ft}</div>` : bag ? `<div class="ft">Çantana eklendi</div>` : "");
  el.classList.remove("hidden"); el.style.animation="none"; void el.offsetWidth; el.style.animation="";   // pop again
  clearTimeout(gotTimer);
  const wait=()=>{ gotTimer=setTimeout(()=>{ if(DLG.active) return wait(); el.classList.add("hidden"); GOT=[]; }, 3000+GOT.length*500); };
  wait();
}
// Scene change: an iris closes on the stage, fn() swaps the scene, it opens again.
async function flashTo(fn){
  const f=$("#flash");
  f.classList.add("closed");
  await rawSleep(290);
  try{ fn(); }
  finally{ setTimeout(()=>f.classList.remove("closed"), 90); }   // an error in fn must never leave the screen black
}

/* ============================================================
   RENDER + MAIN LOOP
   ============================================================ */
// which scene the canvas shows behind the current screen
function sceneKind(){
  const s=G.screen;
  if(s==="battle") return "battle";
  if(WORLDISH.has(s)) return "world";
  if(s==="settings" && G.back==="world") return "world";
  return "title";                                    // title / select / result / slots
}
function render(){
  ctx.clearRect(0,0,W,H);
  if(G.screen==="evo"){ drawEvo(); return; }         // grow.js
  const k=sceneKind();
  if(k==="world"){ drawWorld(); return; }
  if(k==="battle"){ drawBattle(); return; }
  bg(false);                                         // scenery only
  if(G.screen==="title" || G.screen==="slots" || G.screen==="settings")
    PLAYER_PICKS.forEach((id,i)=>
      drawCreature(id, W*(0.30+0.20*i), 236+Math.sin(CLOCK*2+i*1.3)*8, 1.0, 1));
}

let lastT=performance.now();
function loop(now){
  let dt=(now-lastT)/1000; lastT=now;
  if(dt>0.1) dt=0.1;                                 // hitch / tab was hidden: never fast-forward
  if(HITSTOP>0){ HITSTOP=Math.max(0,HITSTOP-dt); render(); requestAnimationFrame(loop); return; }
  CLOCK+=dt; NIGHT=nightF(); stepParts(dt); stepDialog(dt); updateAmbience(dt);
  if(INGAME.has(G.screen)) G.play+=dt;
  const bs=bspeed();
  for(const c of [G.player,G.enemy]){
    if(!c) continue;
    if(c.shakeT>0) c.shakeT=Math.max(0,c.shakeT-dt);
    if(c.flashT>0) c.flashT=Math.max(0,c.flashT-dt*3);
    if(c.lungeT>0) c.lungeT=Math.max(0,c.lungeT-dt);
    if(c.castT>0) c.castT=Math.max(0,c.castT-dt);
    if(c.hurtT>0) c.hurtT=Math.max(0,c.hurtT-dt);
    if(c.enterT>0) c.enterT=Math.max(0,c.enterT-dt*2.4*bs);
    if(c.dispHp!==c.hp){
      const d=c.hp-c.dispHp, step=Math.sign(d)*Math.max(0.4, Math.abs(d))*dt*4*bs;
      c.dispHp = Math.abs(step)>=Math.abs(d) ? c.hp : c.dispHp+step;
    }
  }
  if(SHAKE.t>0) SHAKE.t=Math.max(0,SHAKE.t-dt);
  for(let i=FLOATERS.length-1;i>=0;i--){
    const f=FLOATERS[i]; f.t-=dt; f.y+=f.vy*dt; f.vy+=26*dt;
    if(f.t<=0) FLOATERS.splice(i,1);
  }
  if(G.screen==="world"){ updateWorld(Math.min(dt,0.05)); updateNpcs(Math.min(dt,0.05)); }
  render();
  syncBattleHud();
  requestAnimationFrame(loop);
}

/* ============================================================
   TITLE · NEW GAME · CONTINUE
   ============================================================ */
function refreshTitle(){ $("#btn-continue").classList.toggle("hidden", !resumeSlot()); }
function goTitle(){ G.back=null; refreshTitle(); show("title"); }
function newGame(slot){
  resetGame(slot); SET.slot=slot; saveSettings();
  loadArea("bahce");
  buildNameScreen(); show("name");
}
/* ---------- who are you? (name + look), then the story opens ---------- */
let lookPick="p1";
function buildNameScreen(){
  const inp=$("#name-input"); inp.value="";
  lookPick="p1";
  const wrap=$("#look-list"); wrap.innerHTML="";
  for(const id of PLAYER_LOOKS){
    const b=document.createElement("button"); b.className="look"+(id===lookPick?" on":""); b.dataset.look=id;
    const c=previewCanvas(56,60);
    withCtx(c.getContext("2d"), ()=>drawAvatar(8,16,"down",false,0,LOOKS[id],true));
    b.appendChild(c);
    b.addEventListener("click",()=>{
      sfx("select"); lookPick=id;
      for(const x of wrap.children) x.classList.toggle("on", x.dataset.look===id);
    });
    wrap.appendChild(b);
  }
  if(!TOUCH) setTimeout(()=>inp.focus(), 60);        // on phones, don't pop the keyboard unasked
}
function confirmName(){
  if(G.screen!=="name") return;
  const inp=$("#name-input");
  G.name = inp.value.replace(/[<>&{}]/g,"").trim().slice(0,12) || "Gezgin";
  G.look = lookPick;
  inp.blur(); sfx("select");
  startStory();                                      // act1.js
}
function startNewGame(){
  const n=firstEmptySlot();
  if(n){ newGame(n); return; }
  openSlots();
  say("Üç kayıt yuvası da dolu. Yeni oyun için önce birini sil. İstersen silmeden önce dışa aktarıp saklayabilirsin.");
}
function continueGame(n){
  n = n || resumeSlot();
  if(n && loadSlot(n)){
    updateWorldHud(); pressed.clear(); show("world"); toast(AREAS[AREA].name);
    areaEntered();                                 // resume a scene that was interrupted (e.g. the opening)
  }
  else refreshTitle();
}

/* ---------- starter select ---------- */
function buildSelect(){
  const wrap=$("#choices"); wrap.innerHTML="";
  for(const id of PLAYER_PICKS){
    const sp=SPECIES[id];
    const s=calcStats(sp.base, AVG_DV, LEVEL);
    const card=document.createElement("div"); card.className="choice";
    const c=previewCanvas(120,104);
    card.appendChild(c);
    withCtx(c.getContext("2d"), ()=>drawCreature(id,60,56,1.0/(sp.size||1),1,"still"));   // mascot preview
    const nm=document.createElement("div"); nm.className="nm"; nm.textContent=sp.name;
    const ty=document.createElement("div"); ty.className="ty";
    ty.textContent=sp.types.join("/")+" türü";
    const st=document.createElement("div"); st.className="st";
    st.innerHTML=`${sp.blurb}<br>Sv ${LEVEL} · CP ${s.maxHp} · Sal ${s.atk} · Sav ${s.def} · Hız ${s.spd}`;
    card.append(nm,ty,st);
    card.addEventListener("click",()=>chooseStarter(id));
    wrap.appendChild(card);
  }
}

/* ============================================================
   PARTY / BOX
   ============================================================ */
function miniBtn(label, fn, opt){
  const b=document.createElement("button");
  b.className="mini"+(opt&&opt.danger?" danger":""); b.textContent=label;
  if(opt&&opt.disabled) b.disabled=true;
  else b.addEventListener("click",e=>{ e.stopPropagation(); fn(e); });
  return b;
}
function setLead(id){
  const i=G.party.indexOf(id);
  if(i>0){ G.party.splice(i,1); G.party.unshift(id); syncLead(); }
}
function sendToBox(id){
  if(G.party.length<=1) return false;               // never empty the party
  const i=G.party.indexOf(id);
  if(i>=0){ G.party.splice(i,1); syncLead(); return true; }
  return false;
}
function partyCard(id, inParty){
  const sp=SPECIES[id], r=G.roster[id];
  const mx=calcStats(sp.base, r.dv||AVG_DV, r.level).maxHp;
  const hp=r.hp!=null?r.hp:mx, fainted=hp<=0;
  const card=document.createElement("div"); card.className="choice";
  if(id===G.activeId) card.style.borderColor="var(--accent)";
  if(fainted) card.style.opacity="0.55";
  const c=previewCanvas(96,84);
  card.appendChild(c);
  withCtx(c.getContext("2d"), ()=>drawCreature(id,48,45,0.8/(sp.size||1),1, fainted?"faint":"still", wearLevel(hp/mx)));   // worn until it is healed
  const nm=document.createElement("div"); nm.className="nm"; nm.textContent=sp.name;
  const ty=document.createElement("div"); ty.className="ty"; ty.textContent=sp.types.join("/")+" türü";
  const st=document.createElement("div"); st.className="st";
  const stTag = r.st && ST[r.st] ? ` · <b style="color:${ST[r.st].col}">${ST[r.st].tag}</b>` : "";
  st.innerHTML=`Sv ${r.level} · CP ${Math.ceil(hp)}/${mx}`+
    (id===G.activeId?` · <b>lider</b>`:"")+(fainted?` · <b>bayılmış</b>`:stTag);
  const mv=document.createElement("div"); mv.className="st mv";
  mv.textContent=(r.moves && r.moves.length ? r.moves : defaultMoves(id,r.level)).map(m=>MOVES[m].name).join(" · ");
  const row=document.createElement("div"); row.className="mini-row";
  const act=fn=>()=>{ sfx("select"); fn(); updateWorldHud(); saveGame(); buildParty(); };
  if(inParty){
    if(id!==G.activeId) row.appendChild(miniBtn("⭐ Lider", act(()=>setLead(id))));
    row.appendChild(miniBtn("📦 Kutuya", act(()=>sendToBox(id)), {disabled:G.party.length<=1}));
  } else {
    row.appendChild(miniBtn("👥 Takıma al", act(()=>addToParty(id)), {disabled:G.party.length>=PARTY_MAX}));
  }
  card.append(nm,ty,st,mv,row);
  return card;
}
function buildParty(){
  const wrap=$("#party-list"); wrap.innerHTML="";
  const mkHead=t=>{ const h=document.createElement("div"); h.className="grp"; h.textContent=t; return h; };
  wrap.appendChild(mkHead(`👥 Takım (${G.party.length}/${PARTY_MAX})`));
  for(const id of G.party) wrap.appendChild(partyCard(id,true));
  const box=boxIds();
  if(box.length){
    wrap.appendChild(mkHead(`📦 Kutu (${box.length})`));
    for(const id of box) wrap.appendChild(partyCard(id,false));
  }
}
function openParty(){
  if(G.screen!=="world" || DLG.active || G.cut) return;
  sfx("select"); pressed.clear(); buildParty(); show("party");
}
function closeParty(){ sfx("cancel"); pressed.clear(); show("world"); }

/* ============================================================
   CREATURE JOURNAL (Yaratık Defteri): every species, grouped by
   evolution line. Unseen = "?", seen = picture + name, owned = details.
   ============================================================ */
function dexCard(id, n){
  const sp=SPECIES[id], state=G.dex[id]||0;
  const card=document.createElement("div"); card.className="choice dex"+(state?"":" unknown")+(state===2?" own":"");
  const no=document.createElement("div"); no.className="no"; no.textContent="No "+String(n).padStart(2,"0")+(state===2?" ✔":"");
  card.appendChild(no);
  if(!state){
    const q=document.createElement("div"); q.className="q"; q.textContent="?";
    const nm=document.createElement("div"); nm.className="nm"; nm.textContent="???";
    card.append(q,nm);
    return card;
  }
  const c=previewCanvas(96,84);
  card.appendChild(c);
  withCtx(c.getContext("2d"), ()=>drawCreature(id,48,45,0.8/(sp.size||1),1,"still"));
  const nm=document.createElement("div"); nm.className="nm"; nm.textContent=sp.name;
  const ty=document.createElement("div"); ty.className="ty"; ty.textContent=sp.types.join(" / ");
  card.append(nm,ty);
  if(state===2){                                     // details only for creatures you have owned
    const st=document.createElement("div"); st.className="st";
    st.textContent=sp.blurb;
    card.appendChild(st);
    if(sp.evo){
      const ev=document.createElement("div"); ev.className="st mv";
      ev.textContent=`Sv ${sp.evo.lvl}'de evrilir`+((G.dex[sp.evo.to]||0)?` → ${SPECIES[sp.evo.to].name}`:"");
      card.appendChild(ev);
    }
  }
  return card;
}
function buildDex(){
  const k=dexCounts();
  $("#dex-count").textContent=`Görülen ${k.seen} · Sahip olunan ${k.own} · Toplam ${k.total}`;
  const wrap=$("#dex-list"); wrap.innerHTML="";
  DEX_ORDER.forEach((id,i)=>wrap.appendChild(dexCard(id,i+1)));
}
function openDex(){
  if(G.screen!=="world" || DLG.active || G.cut) return;
  sfx("select"); pressed.clear(); buildDex(); show("dex");
}
function closeDex(){ sfx("cancel"); pressed.clear(); show("world"); }

/* ============================================================
   MAP (H): the eight villages and the roads between them.
   A village shows its name once you have been there.
   ============================================================ */
const MAP_POS={ bahce:[92,64], kanyon:[222,64], nemrut:[352,64], kar:[470,64], yagmur:[572,64],
                aslantepe:[92,152], gunes:[92,238], ruzgar:[222,238] };
const MAP_LINKS=[["bahce","kanyon"],["kanyon","nemrut"],["nemrut","kar"],["kar","yagmur"],
                 ["bahce","aslantepe"],["aslantepe","gunes"],["gunes","ruzgar"]];
function buildMap(){
  const c=$("#map-canvas"), x=c.getContext("2d"), s=c.width/640;
  x.setTransform(s,0,0,s,0,0); x.clearRect(0,0,640,290);
  const here=(AREAS[AREA] && AREAS[AREA].parent) || AREA, seen=id=>!!G.flags["v_"+id];
  x.lineCap="round";
  for(const [a,b] of MAP_LINKS){                       // roads
    const known=seen(a)&&seen(b);
    x.strokeStyle=known ? "#caa86a" : "rgba(159,179,214,.3)"; x.lineWidth=known?6:3;
    x.setLineDash(known?[]:[4,7]);
    x.beginPath(); x.moveTo(MAP_POS[a][0],MAP_POS[a][1]); x.lineTo(MAP_POS[b][0],MAP_POS[b][1]); x.stroke();
  }
  x.setLineDash([]);
  x.textAlign="center";
  for(const id of Object.keys(MAP_POS)){
    const [px,py]=MAP_POS[id], a=AREAS[id], cl=CLIMATES[a.climate], ok=seen(id);
    if(id===here){ x.fillStyle="rgba(243,162,58,.25)"; x.beginPath(); x.arc(px,py,27+Math.sin(CLOCK*3)*2,0,7); x.fill(); }
    x.fillStyle=ok ? cl.grassA : "#2a3a5c"; x.beginPath(); x.arc(px,py,18,0,7); x.fill();
    x.lineWidth=3; x.strokeStyle=id===here ? "#f3a23a" : ok ? shadeHex(cl.grassA,-50) : "#3d5080"; x.stroke();
    if(ok){ x.fillStyle=cl.accent; x.beginPath(); x.arc(px,py,6,0,7); x.fill(); }
    else { x.fillStyle="#6f86b8"; x.font="bold 18px 'Segoe UI',system-ui,sans-serif"; x.fillText("?",px,py+6); }
    x.fillStyle=ok ? "#eaf0ff" : "#6f86b8"; x.font="600 12.5px 'Segoe UI',system-ui,sans-serif";
    x.fillText(ok ? a.name : "???", px, py+36);
    if(ok){ const lo=Math.min(...a.enc.map(e=>e.lo)), hi=Math.max(...a.enc.map(e=>e.hi));
      x.fillStyle="#9fb3d6"; x.font="11px 'Segoe UI',system-ui,sans-serif";
      x.fillText(`Sv ${postLv(lo)}–${postLv(hi)}`, px, py+50); }
  }
}
function openMap(){
  if(G.screen!=="world" || DLG.active || G.cut) return;
  sfx("select"); pressed.clear(); buildMap(); show("map");
}
function closeMap(){ sfx("cancel"); pressed.clear(); show("world"); }

/* ============================================================
   QUESTS (G, or a tap on the objective line): what is done and
   what is left. The list itself comes from questList() in son.js.
   ============================================================ */
function buildQuests(){
  const wrap=$("#quest-list"); wrap.innerHTML="";
  for(const q of questList()){
    const row=bagRow((q.done ? "✓ " : "• ")+q.t, q.s, "");
    row.style.padding="5px 12px";                     // eleven rows have to fit the stage
    if(q.done) row.style.opacity=0.55;
    wrap.appendChild(row);
  }
}
function openQuests(){
  if(G.screen!=="world" || DLG.active || G.cut) return;
  sfx("select"); pressed.clear(); buildQuests(); show("quests");
}
function closeQuests(){ sfx("cancel"); pressed.clear(); show("world"); }

/* ============================================================
   SHOP (gezgin tüccar)
   ============================================================ */
let SHOP={ stock:ITEM_ORDER, who:"Bakkal" };           // what the open shop sells
function buildShop(){
  $("#shop-title").textContent=SHOP.who;
  $("#shop-money").textContent=G.money;
  const wrap=$("#shop-list"); wrap.innerHTML="";
  for(const id of SHOP.stock){
    const it=ITEMS[id], have=G.bag[id]||0, afford=G.money>=it.price;
    const row=document.createElement("div"); row.className="shop-row";
    const info=document.createElement("div"); info.className="si";
    info.innerHTML=`<b>${icon(id)} ${it.name}</b><span>${it.desc} · elinde ${have}</span>`;
    const buy=document.createElement("button");
    buy.innerHTML=`${it.price} ${icon("coin")}`;
    buy.disabled=!afford;
    buy.addEventListener("click",()=>{
      if(G.money<it.price) return;
      G.money-=it.price; G.bag[id]=(G.bag[id]||0)+1;
      sfx("buy"); saveGame(); buildShop(); updateWorldHud();
    });
    row.append(info,buy); wrap.appendChild(row);
  }
}
function openShop(stock, who){
  if(G.screen!=="world") return;
  SHOP={ stock:stock||ITEM_ORDER, who:who||"Bakkal" };
  pressed.clear(); buildShop(); show("shop");
}
function closeShop(){ sfx("cancel"); pressed.clear(); show("world"); }

/* ============================================================
   BAG (outside battle): look at items, use healing ones on the team
   ============================================================ */
let bagPick=null;                                    // item waiting for a target creature
function rosterHp(id){
  const r=G.roster[id], mx=calcStats(SPECIES[id].base, r.dv||AVG_DV, r.level).maxHp;
  return { r, mx, hp: r.hp!=null ? r.hp : mx };
}
function canUseOn(itemId, id){
  const it=ITEMS[itemId], {r,mx,hp}=rosterHp(id);
  if(hp<=0) return false;                            // fainted: only a healer helps
  return it.kind==="heal" ? hp<mx : it.kind==="cure" ? !!r.st : false;
}
function useBagItem(itemId, id){
  if(!canUseOn(itemId,id) || !(G.bag[itemId]>0)) return;
  const it=ITEMS[itemId], {r,mx,hp}=rosterHp(id);
  if(it.kind==="heal"){ r.hp=Math.min(mx, hp+it.heal); if(r.hp>=mx) delete r.hp; }
  else r.st=null;
  G.bag[itemId]--;
  sfx("heal"); saveGame(); updateWorldHud();
  if(!(G.bag[itemId]>0)) bagPick=null;
  buildBag();
}
function bagRow(title, sub, btnLabel, fn, disabled, ic){
  const row=document.createElement("div"); row.className="shop-row";
  const info=document.createElement("div"); info.className="si";
  const b=document.createElement("b"); b.textContent=title;
  if(ic) b.insertAdjacentHTML("afterbegin", icon(ic)+" ");
  const s=document.createElement("span"); s.textContent=sub;
  info.append(b,s); row.appendChild(info);
  if(btnLabel){
    const btn=document.createElement("button"); btn.textContent=btnLabel; btn.disabled=!!disabled;
    btn.addEventListener("click",fn); row.appendChild(btn);
  }
  return row;
}
function buildBag(){
  const wrap=$("#bag-list"); wrap.innerHTML="";
  if(bagPick){                                       // step 2: who gets it?
    const it=ITEMS[bagPick];
    $("#bag-title").textContent=`${it.name}: kime?`;
    for(const id of G.party){
      const {r,mx,hp}=rosterHp(id);
      const st = hp<=0 ? " · bayılmış" : (r.st && ST[r.st] ? " · "+ST[r.st].tag : "");
      wrap.appendChild(bagRow(`${SPECIES[id].name} · Sv ${r.level}`, `CP ${Math.ceil(hp)}/${mx}${st}`,
        "Kullan", ()=>useBagItem(bagPick,id), !canUseOn(bagPick,id)));
    }
    wrap.appendChild(bagRow("Vazgeç", `Elinde ${G.bag[bagPick]||0} tane var`, "↩︎", ()=>{ sfx("cancel"); bagPick=null; buildBag(); }));
    return;
  }
  $("#bag-title").textContent="Çanta";
  const ids=ITEM_ORDER.filter(id=>(G.bag[id]||0)>0);
  if(!ids.length){ const p=document.createElement("p"); p.textContent="Çantan boş."; wrap.appendChild(p); }
  for(const id of ids){
    const it=ITEMS[id], usable=it.kind==="heal"||it.kind==="cure";
    wrap.appendChild(bagRow(`${it.name} × ${G.bag[id]}`,
      it.kind==="jar" ? it.desc+" · savaşta, vahşi yaratığa atılır" : it.desc,
      usable ? "Kullan" : "", ()=>{ sfx("select"); bagPick=id; buildBag(); }, !G.party.length, id));
  }
}
function openBag(){
  if(G.screen!=="world" || DLG.active || G.cut) return;
  sfx("select"); pressed.clear(); bagPick=null; buildBag(); show("bag");
}
function closeBag(){
  sfx("cancel"); pressed.clear();
  if(bagPick){ bagPick=null; buildBag(); return; }   // step back first
  show("world");
}

/* ============================================================
   SAVE SLOTS
   ============================================================ */
function fmtPlay(s){ const m=Math.floor(s/60); return Math.floor(m/60)+":"+String(m%60).padStart(2,"0"); }
function buildSlots(){
  const wrap=$("#slot-list"); wrap.innerHTML="";
  for(let n=1;n<=SLOTS;n++){
    const d=readSlot(n);
    const row=document.createElement("div"); row.className="slot-row"+(d&&n===SET.slot?" cur":"");
    const info=document.createElement("div"); info.className="si";
    const acts=document.createElement("div"); acts.className="sa";
    if(d){
      const lead=d.party[0], r=d.roster[lead];
      const when=d.ts ? " · "+new Date(d.ts).toLocaleDateString("tr-TR") : "";
      info.innerHTML=`<b>Yuva ${n} · ${d.name?d.name+" · ":""}${SPECIES[lead].name} Sv ${r.level}</b>`+
        `<span>${AREAS[AREAS[d.area].parent||d.area].name} · 👥 ${d.party.length} · 🪙 ${d.money} · ⏱ ${fmtPlay(d.play)}${when}</span>`;
      acts.append(
        miniBtn("Yükle", ()=>{ sfx("select"); continueGame(n); }),
        miniBtn("Dışa aktar", ()=>{ sfx("select"); exportSlot(n); }),
        miniBtn("Sil", ()=>confirmDelete(n), {danger:true}));
    } else {
      info.innerHTML=`<b>Yuva ${n}</b><span>Boş</span>`;
      acts.append(
        miniBtn("Yeni oyun", ()=>{ sfx("select"); newGame(n); }),
        miniBtn("İçe aktar", ()=>pickImport(n)));
    }
    row.append(info,acts); wrap.appendChild(row);
  }
}
function openSlots(){ sfx("select"); buildSlots(); show("slots"); }
async function confirmDelete(n){
  const i=await ask(`Yuva ${n} silinsin mi? Bu geri alınamaz.`, ["Vazgeç","Sil"], {cancel:0});
  if(i===1){ deleteSlot(n); buildSlots(); refreshTitle(); }
}
let importTarget=0;
function pickImport(n){ importTarget=n; const f=$("#import-file"); f.value=""; f.click(); }
$("#import-file").addEventListener("change",async e=>{
  const file=e.target.files && e.target.files[0];
  if(!file || !importTarget) return;
  const ok=await importSlot(importTarget, file);
  buildSlots(); refreshTitle();
  say(ok ? `Kayıt Yuva ${importTarget}'e yüklendi.`
         : "Bu dosya geçerli bir Malatya Yaratıkları kaydı değil.");
});

/* ============================================================
   SETTINGS
   ============================================================ */
function segSync(id,val){ for(const b of $(id).children) b.classList.toggle("on", +b.dataset.v===val); }
function syncSettingsUi(){
  $("#set-music").value=Math.round(SET.music*100); $("#set-music-v").textContent=Math.round(SET.music*100);
  $("#set-sfx").value=Math.round(SET.sfx*100);     $("#set-sfx-v").textContent=Math.round(SET.sfx*100);
  segSync("#set-mute", SET.muted?1:0);
  segSync("#set-text", SET.text);
  segSync("#set-battle", SET.battle);
  segSync("#set-anadolu", SET.anadolu?1:0);
  $("#set-full").classList.toggle("on", !!(document.fullscreenElement||document.webkitFullscreenElement));
}
function segBind(id, fn){
  $(id).addEventListener("click",e=>{
    const b=e.target.closest("button"); if(!b) return;
    ensureAudio(); fn(+b.dataset.v); saveSettings(); syncSettingsUi(); sfx("select");
  });
}
$("#set-music").addEventListener("input",e=>{ ensureAudio(); SET.music=e.target.value/100; applyVolume(); saveSettings(); syncSettingsUi(); });
$("#set-sfx").addEventListener("input",e=>{ ensureAudio(); SET.sfx=e.target.value/100; applyVolume(); saveSettings(); syncSettingsUi(); });
$("#set-sfx").addEventListener("change",()=>sfx("select"));            // audible preview on release
segBind("#set-mute",   v=>setMuted(!!v));
segBind("#set-text",   v=>{ SET.text=v; });
segBind("#set-battle", v=>{ SET.battle=v; });
segBind("#set-anadolu",v=>{ SET.anadolu=!!v; });   // the scheduler picks the arrangement up on its next tick
function openSettings(){
  if(DLG.active || G.cut) return;
  G.back = G.screen==="world" ? "world" : "title";
  sfx("select"); pressed.clear(); syncSettingsUi();
  $("#set-title").classList.toggle("hidden", G.back!=="world");
  show("settings");
}
function closeSettings(){ sfx("cancel"); const b=G.back||"title"; G.back=null; if(b==="title") goTitle(); else show(b); }

/* ---------- fullscreen ---------- */
const FS_OK = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
function toggleFullscreen(){
  const d=document, el=d.documentElement;
  if(d.fullscreenElement||d.webkitFullscreenElement){ (d.exitFullscreen||d.webkitExitFullscreen).call(d); return; }
  const rq=el.requestFullscreen||el.webkitRequestFullscreen;
  if(!rq) return;
  const p=rq.call(el);
  if(p && p.then) p.then(()=>{                     // phones: prefer landscape once fullscreen
    if(screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(()=>{});
  }).catch(()=>{});
}
for(const ev of ["fullscreenchange","webkitfullscreenchange"])
  document.addEventListener(ev,()=>{ fitStage(); syncSettingsUi(); });
if(!FS_OK) $("#set-full-row").classList.add("hidden");

/* ============================================================
   INPUT — keyboard
   ============================================================ */
const isConfirm = k => k===" "||k==="Enter"||k==="z"||k==="Z";
const isCancel  = k => k==="Escape"||k==="x"||k==="X";
document.addEventListener("keydown",e=>{
  const k=e.key;
  if(e.target && e.target.id==="name-input"){       // typing a name: no hotkeys
    if(k==="Enter"){ confirmName(); e.preventDefault(); }
    else if(k==="Escape"){ sfx("cancel"); goTitle(); e.preventDefault(); }
    return;
  }
  if(k==="m"||k==="M"){ ensureAudio(); setMuted(!SET.muted); return; }
  if((k==="f"||k==="F") && !e.repeat){ toggleFullscreen(); return; }
  if(DLG.active){                                   // the dialogue box owns the keyboard
    if(isConfirm(k)){ if(!e.repeat) dialogAdvance(); }
    else if(isCancel(k)){ if(!e.repeat) dialogCancel(); }
    else if(KEYMAP[k]==="up") moveChoice(-1);
    else if(KEYMAP[k]==="down") moveChoice(1);
    else return;
    e.preventDefault(); return;
  }
  switch(G.screen){
    case "world":
      if(k==="c"||k==="C"){ openParty(); e.preventDefault(); }
      else if(k==="i"||k==="I"||k==="ı"||k==="İ"){ openBag(); e.preventDefault(); }   // TR keyboards send ı / İ
      else if(k==="k"||k==="K"){ openDex(); e.preventDefault(); }
      else if(k==="h"||k==="H"){ openMap(); e.preventDefault(); }
      else if(k==="g"||k==="G"||k==="ğ"||k==="Ğ"){ openQuests(); e.preventDefault(); }
      else if(k==="Escape"){ openSettings(); e.preventDefault(); }
      else if(KEYMAP[k]){ pressed.add(KEYMAP[k]); e.preventDefault(); }
      else if(isConfirm(k)){ if(!e.repeat){ ensureAudio(); interact(); } e.preventDefault(); }
      break;
    case "party":
      if(isCancel(k)||k==="c"||k==="C"){ closeParty(); e.preventDefault(); }
      break;
    case "shop":     if(isCancel(k)){ closeShop(); e.preventDefault(); } break;
    case "bag":      if(isCancel(k)||k==="i"||k==="I"||k==="ı"||k==="İ"){ closeBag(); e.preventDefault(); } break;
    case "dex":      if(isCancel(k)||k==="k"||k==="K"){ closeDex(); e.preventDefault(); } break;
    case "map":      if(isCancel(k)||k==="h"||k==="H"){ closeMap(); e.preventDefault(); } break;
    case "quests":   if(isCancel(k)||k==="g"||k==="G"||k==="ğ"||k==="Ğ"){ closeQuests(); e.preventDefault(); } break;
    case "name":     if(k==="Escape"){ sfx("cancel"); goTitle(); e.preventDefault(); } break;
    case "settings": if(isCancel(k)){ closeSettings(); e.preventDefault(); } break;
    case "slots":    if(isCancel(k)){ sfx("cancel"); goTitle(); e.preventDefault(); } break;
    case "result":   if(isConfirm(k) && !e.repeat){ $("#btn-again").click(); e.preventDefault(); } break;
    case "battle":
      if(!G.busy && !G.over && ["1","2","3","4"].includes(k)){
        if(menuEl.children.length && menuEl.children[0].querySelector(".mv")?.textContent.startsWith("1."))
          doTurn(parseInt(k,10)-1);
      } else if(!G.busy && !G.over && !e.repeat && (k==="t"||k==="T")){     // T: the repeat button of the fight's first menu
        const rb=menuEl.querySelector(".cmd.again"); if(rb && !rb.disabled) rb.click();
      }
      break;
  }
});
document.addEventListener("keyup",e=>{ if(KEYMAP[e.key]) pressed.delete(KEYMAP[e.key]); });
window.addEventListener("blur",()=>pressed.clear());
// a clicked button must not keep focus, or Space/Enter would "click" it again
document.addEventListener("click",e=>{ const b=e.target.closest && e.target.closest("button"); if(b) b.blur(); });

/* ============================================================
   INPUT — touch (on-screen pad, shown on touch devices in the overworld)
   ============================================================ */
const touchEl=$("#touch"), dpad=$("#dpad");
function syncTouch(){
  document.body.classList.toggle("touch", TOUCH);
  touchEl.classList.toggle("hidden", !(TOUCH && G.screen==="world"));
  if(G.screen!=="world" && TOUCH) RUN=false;          // the pad is gone: a held B can no longer say it was let go
}
function actionA(){
  ensureAudio();
  if(DLG.active) dialogAdvance();
  else if(G.screen==="world") interact();
}
// B: skips / backs out of a dialogue. In the world it opens nothing (it used to open
// "Yaratıklarım", which the top bar's button does — user, v3.9.5); held down, the player runs.
function actionB(){
  ensureAudio();
  if(DLG.active) dialogCancel();
}
// one thumb area: direction = which quadrant of the pad the finger is in
function dpadDir(e){
  const r=dpad.getBoundingClientRect();
  const x=e.clientX-(r.left+r.width/2), y=e.clientY-(r.top+r.height/2);
  if(Math.hypot(x,y) < r.width*0.11) return null;   // dead zone in the middle
  return Math.abs(x)>Math.abs(y) ? (x<0?"left":"right") : (y<0?"up":"down");
}
let dpadPid=null;
function dpadSet(d){
  for(const k of ["up","down","left","right"]) pressed.delete(k);
  if(d && !DLG.active) pressed.add(d);
  dpad.dataset.dir=d||"";
}
dpad.addEventListener("pointerdown",e=>{
  e.preventDefault(); ensureAudio();
  dpadPid=e.pointerId; try{ dpad.setPointerCapture(e.pointerId); }catch(_){}
  dpadSet(dpadDir(e));
});
dpad.addEventListener("pointermove",e=>{ if(e.pointerId===dpadPid) dpadSet(dpadDir(e)); });
const dpadUp=e=>{ if(e.pointerId===dpadPid){ dpadPid=null; dpadSet(null); } };
dpad.addEventListener("pointerup",dpadUp);
dpad.addEventListener("pointercancel",dpadUp);
$("#abtn").addEventListener("pointerdown",e=>{ e.preventDefault(); actionA(); });
$("#bbtn").addEventListener("pointerdown",e=>{ e.preventDefault(); actionB(); RUN=true;       // held: run (world.js; Shift on a keyboard)
  try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){} });
for(const ev of ["pointerup","pointercancel","lostpointercapture"]) $("#bbtn").addEventListener(ev,()=>{ RUN=false; });
touchEl.addEventListener("contextmenu",e=>e.preventDefault());
// a mouse-first device that turns out to have a touchscreen: switch on first touch
window.addEventListener("touchstart",()=>{ if(!TOUCH){ TOUCH=true; fitStage(); syncTouch(); } },{passive:true});

/* ============================================================
   BUTTONS + BOOT
   ============================================================ */
$("#btn-start").addEventListener("click",()=>{ ensureAudio(); sfx("select"); startNewGame(); });
$("#btn-continue").addEventListener("click",()=>{ ensureAudio(); sfx("select"); continueGame(); });
$("#btn-slots").addEventListener("click",()=>{ ensureAudio(); openSlots(); });
$("#btn-settings").addEventListener("click",()=>{ ensureAudio(); openSettings(); });
$("#btn-slots-close").addEventListener("click",()=>{ sfx("cancel"); goTitle(); });
$("#teamBtn").addEventListener("click",()=>{ ensureAudio(); openParty(); });
$("#bagBtn").addEventListener("click",()=>{ ensureAudio(); openBag(); });
$("#btn-bag-close").addEventListener("click",()=>closeBag());
$("#dexBtn").addEventListener("click",()=>{ ensureAudio(); openDex(); });
$("#btn-dex-close").addEventListener("click",()=>closeDex());
$("#mapBtn").addEventListener("click",()=>{ ensureAudio(); openMap(); });
$("#btn-map-close").addEventListener("click",()=>closeMap());
Object.assign($("#world-quest").style,{pointerEvents:"auto",cursor:"pointer"});          // the objective line opens the quest list
$("#world-quest").title="Görevler (G)";
$("#world-quest").addEventListener("click",()=>{ ensureAudio(); openQuests(); });
$("#btn-quests-close").addEventListener("click",()=>closeQuests());
// PWA: where the browser offers it, a button on the title screen installs the game as an app
let installEvt=null;
window.addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); installEvt=e; $("#btn-install").classList.remove("hidden"); });
window.addEventListener("appinstalled",()=>{ installEvt=null; $("#btn-install").classList.add("hidden"); });
$("#btn-install").addEventListener("click",async ()=>{
  if(!installEvt) return;
  sfx("select"); installEvt.prompt();
  try{ await installEvt.userChoice; }catch(_){}
  installEvt=null; $("#btn-install").classList.add("hidden");
});
for(const el of document.querySelectorAll("[data-ic]")) el.innerHTML=icon(el.dataset.ic);   // drawn icons (fx.js)
$("#btn-name-back").addEventListener("click",()=>{ sfx("cancel"); goTitle(); });
$("#btn-name-ok").addEventListener("click",()=>{ ensureAudio(); confirmName(); });
$("#setBtn").addEventListener("click",()=>{ ensureAudio(); openSettings(); });
$("#btn-party-close").addEventListener("click",()=>closeParty());
$("#btn-shop-close").addEventListener("click",()=>closeShop());
$("#set-close").addEventListener("click",()=>closeSettings());
$("#set-full").addEventListener("click",()=>toggleFullscreen());
$("#set-title").addEventListener("click",()=>{ sfx("select"); saveGame(); goTitle(); });

document.querySelector(".tag").textContent="Malatya · "+VERSION;
$("#title-hint").textContent = TOUCH ? "" : "F: tam ekran · M: ses";
migrateOldSave();
syncSettingsUi();
goTitle();
requestAnimationFrame(loop);
