"use strict";
/* ============================================================
   world — OVERWORLD: hand-built tile maps of Malatya, climates,
   grid movement, encounters, tile/avatar/weather rendering.
   ============================================================ */
const TILE=40, MAPW=24, MAPH=16;
const T_GRASS=0,T_TALL=1,T_PATH=2,T_WATER=3,T_TREE=4,T_ROCK=5,T_BLD=6,T_SIGN=7,T_FLOW=8,T_BRIDGE=9,T_GATE=10,T_NPC=11,T_HEAL=12,T_SNOW=13;
const BLOCKED=new Set([T_WATER,T_TREE,T_ROCK,T_BLD,T_SIGN,T_NPC,T_HEAL]); // T_GATE is walkable
let MAP=null, AREA=null, EXITS={};
const SIGN_TEXT={};
const DIRV={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const AREA_CACHE={};

/* ---- climate palettes (visual + content only; no battle effect) ----
   Each köy maps to a climate. drawTile reads the active CLIM at draw time;
   loadArea sets it. flora = vegetation style for T_TALL / T_FLOW. */
const CLIMATES={
  // sky/mtn/gnd: battle-backdrop palette (bg() tints the arena per climate)
  iliman:  { name:"Ilıman bahçe",
    grassA:"#5fa653", grassB:"#67ad58", tall:"#3f7d3a",
    treeTrunk:"#6b4a2a", treeA:"#2f6b34", treeB:"#3a8040",
    rock:"#8a8170", water:"#2f6fb0", accent:"#f3a23a", flora:"apricot",
    sky:["#24406e","#3a5a86","#c9a36b"], mtn:"#2c3f5e", gnd:"#7d6a3f" },
  kanyon:  { name:"Serin nehir kanyonu",
    grassA:"#4f9a72", grassB:"#5aa67e", tall:"#357a5c",
    treeTrunk:"#5d5a4a", treeA:"#2f6b5a", treeB:"#3a8074",
    rock:"#7d8694", water:"#1f7fa8", accent:"#9fd6c8", flora:"reed",
    sky:["#1c3a4a","#2e5a6a","#8fb3a8"], mtn:"#33505c", gnd:"#5f7a5a" },
  volkanik:{ name:"Sıcak volkanik",
    grassA:"#8a7a3a", grassB:"#94833f", tall:"#6b5a2a",
    treeTrunk:"#4a2f22", treeA:"#5a4a2a", treeB:"#7a5a30",
    rock:"#9a5a3a", water:"#5a6f7a", accent:"#ff6b3a", flora:"ember",
    sky:["#2e1a20","#6e3a2e","#d6884a"], mtn:"#4a2a26", gnd:"#6e4a32" },
  bozkir:  { name:"Yarı-kurak bozkır",
    grassA:"#b8a86a", grassB:"#c2b274", tall:"#9a8a4a",
    treeTrunk:"#7a6a4a", treeA:"#8a8050", treeB:"#9a9060",
    rock:"#bdb29a", water:"#6f8fa0", accent:"#e8d27a", flora:"steppe",
    sky:["#3a3650","#7a6a5a","#e0c28c"], mtn:"#6e604a", gnd:"#a08a58" },
  karli:   { name:"Karlı dağ", weather:"snow",
    grassA:"#cfe0ec", grassB:"#dae8f2", tall:"#7f9a8e",
    treeTrunk:"#5a4a40", treeA:"#dfeaf0", treeB:"#bcd0da",
    rock:"#9aa6b0", water:"#7fb8d6", accent:"#eaf4ff", flora:"snow",
    sky:["#46586e","#8aa2c0","#e6eef8"], mtn:"#7d8ea2", gnd:"#c8d8e6" },
  yagmurli:{ name:"Yağmurlu", weather:"rain",
    grassA:"#3c6b48", grassB:"#43764f", tall:"#2c5740",
    treeTrunk:"#43382c", treeA:"#27543a", treeB:"#356b48",
    rock:"#5b6770", water:"#1f5a78", accent:"#8fb9c8", flora:"reed",
    sky:["#222b38","#3c4a5c","#5e6e7c"], mtn:"#2e3a48", gnd:"#4a5e48" },
  sicak:   { name:"Sıcak ve güneşli", weather:"sun",
    grassA:"#7fae3e", grassB:"#8cba47", tall:"#5f8a2e",
    treeTrunk:"#6a4a26", treeA:"#4f8a32", treeB:"#6fa83c",
    rock:"#c9a86a", water:"#3f9fc8", accent:"#ffd23a", flora:"steppe",
    sky:["#2e4a8e","#5a8ad6","#ffd9a0"], mtn:"#7a6a4a", gnd:"#9a8a4e" },
  ruzgarli:{ name:"Rüzgârlı", weather:"wind",
    grassA:"#6fa86a", grassB:"#7cb377", tall:"#4f8a52",
    treeTrunk:"#6b5340", treeA:"#4f8a52", treeB:"#6fae6a",
    rock:"#aab0a6", water:"#4f9ec0", accent:"#e6d27a", flora:"apricot",
    sky:["#27466a","#4a7a9e","#bcd6a8"], mtn:"#3e5a52", gnd:"#6e8a50" },
};
let CLIM=CLIMATES.iliman;

// grid builder with set/rect/border helpers — keeps each area builder short
function newGrid(){
  const g=Array.from({length:MAPH},()=>Array(MAPW).fill(T_GRASS));
  const inb=(x,y)=>x>=0&&x<MAPW&&y>=0&&y<MAPH;
  const set=(x,y,t)=>{ if(inb(x,y)) g[y][x]=t; };
  const rect=(x0,y0,x1,y1,t)=>{ for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)set(x,y,t); };
  const border=()=>{ for(let x=0;x<MAPW;x++){set(x,0,T_TREE);set(x,MAPH-1,T_TREE);}
                      for(let y=0;y<MAPH;y++){set(0,y,T_TREE);set(MAPW-1,y,T_TREE);} };
  return {g,set,rect,border};
}

// ---- Kayısı Bahçeleri (start: Battalgazi köyü + orchards + Tohma) ----
function buildBahce(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,4,2,T_ROCK); set(5,1,T_ROCK); set(1,3,T_ROCK);
  rect(2,7,22,7,T_PATH);                       // E-W path → east gate
  rect(12,1,12,14,T_PATH);                     // N-S path → south gate
  rect(3,4,4,5,T_BLD); rect(6,4,7,5,T_BLD);    // köy evleri
  rect(14,2,18,5,T_TALL); rect(3,10,7,12,T_TALL); rect(15,11,19,13,T_TALL);
  rect(9,9,15,10,T_WATER); set(12,9,T_BRIDGE); set(12,10,T_BRIDGE);
  rect(8,12,10,13,T_ROCK); rect(20,12,21,13,T_FLOW);
  set(5,6,T_SIGN); set(18,6,T_SIGN); set(3,9,T_SIGN);
  set(5,8,T_NPC);                              // gezgin tüccar (shop)
  set(18,8,T_HEAL);                            // şifacı (heal + cure)
  set(22,7,T_GATE); set(12,14,T_GATE);
  return { grid:g, safe:[2,7],
    exits:{ "22,7":{to:"kanyon",tx:2,ty:8,dir:"right"},
            "12,14":{to:"aslantepe",tx:12,ty:2,dir:"down"} },
    signs:{ "5,6":"Battalgazi Köyü — ılıman bahçe iklimi. Doğu → Tohma Köyü (Sv 5–10). Güney → Höyük Köyü (Sv 10 ve üstü, hazırlıklı git).",
            "18,6":"Şifacının kulübesi ↓ — canını ve durumunu ücretsiz yeniler.",
            "3,9":"Kayısı otlarında Dutkuş ve Kömeş saklanır. Dikkatli yürü!" } };
}
// ---- Tohma Kanyonu (water + rock, mid level) ----
function buildKanyon(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,22,3,T_ROCK); rect(1,12,22,14,T_ROCK);   // canyon walls
  rect(1,8,22,8,T_PATH);                            // through-path
  rect(3,5,8,7,T_WATER); rect(15,9,20,11,T_WATER);  // Tohma river pools
  rect(10,5,13,7,T_TALL); rect(9,9,13,11,T_TALL); rect(17,5,20,7,T_TALL);
  rect(2,9,3,11,T_FLOW);
  rect(6,4,7,4,T_BLD); rect(18,4,19,4,T_BLD);        // Tohma köyü evleri
  set(5,4,T_SIGN); set(16,4,T_SIGN);                 // off the through-path (row 8)
  set(1,8,T_GATE); set(22,8,T_GATE);
  return { grid:g, safe:[2,8],
    exits:{ "1,8":{to:"bahce",tx:21,ty:7,dir:"left"},
            "22,8":{to:"nemrut",tx:2,ty:8,dir:"right"} },
    signs:{ "5,4":"Tohma Köyü — serin kanyon iklimi. Sazlık ve nehir kıyısı.",
            "16,4":"Sazlıklarda Sazkeler ve Tohmakan yüzer. Doğu → Köz Köyü, Batı → Battalgazi." } };
}
// ---- Nemrut Tepeleri (rocky, fiery, high level) ----
function buildNemrut(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,22,2,T_ROCK); rect(1,13,22,14,T_ROCK);
  rect(5,4,9,6,T_ROCK); rect(14,4,18,6,T_ROCK);
  rect(5,9,9,11,T_ROCK); rect(14,9,19,11,T_ROCK);
  rect(1,8,22,8,T_PATH); rect(11,3,11,12,T_PATH);
  rect(3,4,4,6,T_TALL); rect(19,4,21,6,T_TALL);
  rect(3,10,4,12,T_TALL); rect(20,10,21,12,T_TALL);
  rect(12,4,13,5,T_FLOW);                            // köz (embers)
  rect(4,3,6,3,T_BLD); rect(15,3,17,3,T_BLD);        // Köz köyü evleri
  set(11,3,T_SIGN);
  set(1,8,T_GATE); set(22,8,T_GATE);
  return { grid:g, safe:[2,8],
    exits:{ "1,8":{to:"kanyon",tx:21,ty:8,dir:"left"},
            "22,8":{to:"kar",tx:2,ty:8,dir:"right"} },
    signs:{ "11,3":"Köz Köyü — sıcak volkanik iklim. Korbaykuş ve Nemralev köz tepelerinde; Battalruh nadiren. Doğu → Beydağı (karlı)." } };
}
// ---- Aslantepe Höyüğü (ancient stone ring, high level) ----
function buildAslantepe(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(4,3,19,3,T_ROCK); rect(4,12,19,12,T_ROCK);   // höyük ring
  rect(4,3,4,12,T_ROCK); rect(19,3,19,12,T_ROCK);
  set(12,3,T_PATH); set(12,12,T_PATH); set(4,8,T_PATH); set(19,8,T_PATH);
  rect(10,6,13,9,T_ROCK);                            // central mound
  rect(12,1,12,3,T_PATH); rect(12,12,12,14,T_PATH);
  rect(6,5,8,10,T_TALL); rect(15,5,17,10,T_TALL); rect(2,5,3,10,T_TALL);
  rect(20,5,21,10,T_FLOW);
  rect(6,2,9,2,T_BLD); rect(15,2,16,2,T_BLD);        // Höyük köyü evleri
  set(10,2,T_SIGN);
  set(12,1,T_GATE); set(12,14,T_GATE);
  return { grid:g, safe:[12,2],
    exits:{ "12,1":{to:"bahce",tx:12,ty:13,dir:"up"},
            "12,14":{to:"gunes",tx:12,ty:2,dir:"down"} },
    signs:{ "10,2":"Höyük Köyü — yarı-kurak bozkır iklimi. Bozkurt sürüleri ve Aslataş höyüğü çevreler. Güney → Günova (sıcak)." } };
}
// ---- Beydağı Köyü (snowy mountain: light snowfall + snow patches) ----
function buildKar(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,22,2,T_TREE); rect(1,14,22,14,T_TREE);    // snowy pine ridges
  rect(1,8,22,8,T_PATH);                             // through-path (always clear)
  rect(3,3,9,5,T_SNOW); rect(14,3,20,5,T_SNOW);      // yer yer kar (üst)
  rect(3,11,9,13,T_SNOW); rect(15,10,20,13,T_SNOW);  // yer yer kar (alt)
  rect(10,4,13,6,T_TALL); rect(9,10,13,12,T_TALL); rect(16,5,20,7,T_TALL);  // donmuş otlar
  rect(15,9,19,10,T_WATER);                          // buz tutmuş gölet (off-path)
  rect(5,4,6,4,T_ROCK);                              // kar altında kaya
  rect(4,3,5,3,T_BLD); rect(18,12,19,12,T_BLD);      // Beydağı köyü kulübeleri
  set(8,7,T_SIGN);                                   // köy tabelası (path'in üstü)
  set(1,8,T_GATE); set(22,8,T_GATE);
  return { grid:g, safe:[2,8],
    exits:{ "1,8":{to:"nemrut",tx:21,ty:8,dir:"left"},
            "22,8":{to:"yagmur",tx:2,ty:8,dir:"right"} },
    signs:{ "8,7":"Beydağı Köyü — karlı dağ iklimi. Hafif kar yağar; Kartilki donmuş otlarda gizlenir. Batı → Köz Köyü, Doğu → Sürgü (yağmurlu)." } };
}
// ---- Sürgü Köyü (rainy: constant rain overlay + ponds/reeds) ----
function buildYagmur(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,22,2,T_TREE); rect(1,14,22,14,T_TREE);    // wet woodland edges
  rect(1,8,22,8,T_PATH);                             // through-path (always clear)
  rect(4,3,9,5,T_WATER); rect(15,10,20,12,T_WATER);  // yağmur göletleri (off-path)
  rect(10,3,13,6,T_TALL); rect(9,10,13,12,T_TALL); rect(16,4,20,6,T_TALL);
  rect(3,10,6,12,T_FLOW); rect(16,3,18,3,T_FLOW);    // sazlık
  rect(4,6,5,6,T_TREE); rect(19,9,20,9,T_TREE);
  rect(3,3,4,3,T_BLD); rect(19,12,20,12,T_BLD);      // Sürgü köyü kulübeleri
  set(8,7,T_SIGN);
  set(1,8,T_GATE);
  return { grid:g, safe:[2,8],
    exits:{ "1,8":{to:"kar",tx:21,ty:8,dir:"left"} },
    signs:{ "8,7":"Sürgü Köyü — yağmurlu iklim. Sağanak hiç dinmez; Yağkurba sazlıklarda. Batı → Beydağı." } };
}
// ---- Günova Köyü (hot & sunny: warm glow overlay + dry steppe) ----
function buildGunes(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,22,2,T_ROCK); rect(1,14,22,14,T_ROCK);    // sun-baked rim
  rect(1,8,22,8,T_PATH);                             // E-W through-path
  rect(12,1,12,8,T_PATH);                            // N entry corridor
  rect(3,4,7,6,T_TALL); rect(15,4,19,6,T_TALL);      // kuru otlar
  rect(4,10,8,12,T_TALL); rect(15,10,19,12,T_TALL);
  rect(9,11,11,12,T_WATER);                          // küçük gölet (off-path)
  rect(3,3,4,3,T_FLOW); rect(19,11,21,12,T_FLOW);
  rect(5,9,6,9,T_TREE); rect(17,3,18,3,T_TREE);
  rect(4,4,5,4,T_BLD); rect(18,11,19,11,T_BLD);      // Günova köyü kulübeleri
  set(10,7,T_SIGN);
  set(12,1,T_GATE); set(22,8,T_GATE);
  return { grid:g, safe:[12,2],
    exits:{ "12,1":{to:"aslantepe",tx:12,ty:13,dir:"up"},
            "22,8":{to:"ruzgar",tx:2,ty:8,dir:"right"} },
    signs:{ "10,7":"Günova Köyü — sıcak ve güneşli iklim. Kavurucu güneş; Günbaş kuru otlarda. Kuzey → Höyük, Doğu → Rüzgârtepe." } };
}
// ---- Rüzgârtepe Köyü (windy: a few leaves drifting across) ----
function buildRuzgar(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,22,2,T_ROCK); rect(1,14,22,14,T_ROCK);    // windswept ridges
  rect(1,8,22,8,T_PATH);                             // through-path (always clear)
  rect(3,4,8,6,T_TALL); rect(14,4,20,6,T_TALL);      // dalgalanan otlar
  rect(4,10,9,12,T_TALL); rect(14,10,20,12,T_TALL);
  rect(10,4,11,5,T_TREE); rect(17,10,18,11,T_TREE);  // birkaç ağaç (yaprak kaynağı)
  rect(20,5,21,6,T_FLOW); rect(3,11,4,12,T_FLOW);
  rect(3,3,4,3,T_BLD); rect(19,12,20,12,T_BLD);      // Rüzgârtepe köyü kulübeleri
  set(8,7,T_SIGN);
  set(1,8,T_GATE);
  return { grid:g, safe:[2,8],
    exits:{ "1,8":{to:"gunes",tx:21,ty:8,dir:"left"} },
    signs:{ "8,7":"Rüzgârtepe Köyü — rüzgârlı iklim. Yapraklar ara ara savrulur; Yelyaprak otlarda. Batı → Günova." } };
}
// Level bands (v2.0, starter = Sv 5): Battalgazi 2-5, Tohma 5-10, then the two
// branches run in parallel: south Hoyuk/Gunova/Ruzgartepe and east
// Koz/Beydagi/Surgu at 10-14 / 13-18 / 17-22.
const AREAS={
  bahce:    { name:"Battalgazi Köyü", climate:"iliman", build:buildBahce,
    enc:[ {id:"komes",w:4,lo:2,hi:4}, {id:"dutkus",w:4,lo:2,hi:4}, {id:"kayisah",w:3,lo:3,hi:5}, {id:"tohmakan",w:2,lo:3,hi:5} ] },
  kanyon:   { name:"Tohma Köyü", climate:"kanyon", build:buildKanyon,
    enc:[ {id:"tohmakan",w:5,lo:6,hi:9}, {id:"sazkeler",w:4,lo:6,hi:9}, {id:"komes",w:2,lo:5,hi:8}, {id:"aslatas",w:2,lo:7,hi:10} ] },
  nemrut:   { name:"Köz Köyü", climate:"volkanik", build:buildNemrut,
    enc:[ {id:"nemralev",w:5,lo:10,hi:13}, {id:"korbaykus",w:4,lo:10,hi:13}, {id:"aslatas",w:2,lo:10,hi:13}, {id:"battalruh",w:1,lo:12,hi:14} ] },
  aslantepe:{ name:"Höyük Köyü", climate:"bozkir", build:buildAslantepe,
    enc:[ {id:"bozkurt",w:5,lo:10,hi:13}, {id:"aslatas",w:3,lo:10,hi:13}, {id:"battalruh",w:2,lo:12,hi:14}, {id:"nemralev",w:1,lo:10,hi:13} ] },
  kar:      { name:"Beydağı Köyü", climate:"karli", build:buildKar,
    enc:[ {id:"kartilki",w:5,lo:14,hi:17}, {id:"tohmakan",w:3,lo:14,hi:17}, {id:"battalruh",w:2,lo:16,hi:18}, {id:"aslatas",w:2,lo:13,hi:16} ] },
  yagmur:   { name:"Sürgü Köyü", climate:"yagmurli", build:buildYagmur,
    enc:[ {id:"yagkurba",w:5,lo:18,hi:21}, {id:"tohmakan",w:3,lo:18,hi:21}, {id:"sazkeler",w:3,lo:17,hi:20}, {id:"battalruh",w:1,lo:20,hi:22} ] },
  gunes:    { name:"Günova Köyü", climate:"sicak", build:buildGunes,
    enc:[ {id:"gunbas",w:5,lo:14,hi:17}, {id:"nemralev",w:3,lo:14,hi:17}, {id:"korbaykus",w:2,lo:14,hi:17}, {id:"aslatas",w:2,lo:13,hi:16} ] },
  ruzgar:   { name:"Rüzgârtepe Köyü", climate:"ruzgarli", build:buildRuzgar,
    enc:[ {id:"yelyaprak",w:5,lo:18,hi:21}, {id:"dutkus",w:3,lo:17,hi:20}, {id:"kayisah",w:2,lo:18,hi:21}, {id:"battalruh",w:1,lo:20,hi:22} ] },
};
function loadArea(id){
  if(!AREAS[id]) id="bahce";
  let a=AREA_CACHE[id];
  if(!a){ a=AREAS[id].build(); AREA_CACHE[id]=a; }
  AREA=id; MAP=a.grid; EXITS=a.exits||{};
  CLIM=CLIMATES[AREAS[id].climate]||CLIMATES.iliman;   // visual palette per köy
  for(const k in SIGN_TEXT) delete SIGN_TEXT[k];
  Object.assign(SIGN_TEXT, a.signs||{});
  return a;
}

const pressed=new Set();
const KEYMAP={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",
  w:"up",a:"left",s:"down",d:"right",W:"up",A:"left",S:"down",D:"right"};

function curDir(){
  for(const d of ["up","down","left","right"]) if(pressed.has(d)) return d;
  return null;
}
function walkable(x,y){
  return x>=0&&x<MAPW&&y>=0&&y<MAPH && !BLOCKED.has(MAP[y][x]);
}
function tryStep(dir){
  const w=G.world; w.dir=dir;
  const [dx,dy]=DIRV[dir], nx=w.tx+dx, ny=w.ty+dy;
  if(!walkable(nx,ny)) return;                       // bump → just turn to face
  w.moving=true; w.t=0; w.fromX=w.tx; w.fromY=w.ty; w.toX=nx; w.toY=ny;
}
function goArea(ex){
  loadArea(ex.to);
  const w=G.world;
  w.tx=ex.tx; w.ty=ex.ty; w.px=ex.tx*TILE; w.py=ex.ty*TILE;
  w.dir=ex.dir||w.dir; w.moving=false; w.t=0;
  w.fromX=w.tx; w.fromY=w.ty; w.toX=w.tx; w.toY=w.ty;
  w.encCD=4; w.stepsSince=0; w.lock=false;
  snapCam(w);                                 // no cross-map camera swoosh
  updateWorldHud(); saveGame(); show("world");
  toast(`${AREAS[ex.to].name} bölgesine girdin.`);
}
function onStep(){
  const w=G.world, tile=MAP[w.ty][w.tx];
  footstep(tile);                             // terrain-specific step sound
  // footstep dust (snow → white) + a leaf burst when wading into tall grass
  const dustCol = tile===T_SNOW ? "#ffffff" : "#d6c4a0";
  for(let i=0;i<3;i++) spawnPart({world:true,
    x:w.px+TILE/2+(Math.random()*10-5), y:w.py+TILE-6,
    vx:Math.random()*20-10, vy:-(8+Math.random()*14),
    r:1.6+Math.random()*1.6, life:0.35+Math.random()*0.2, col:dustCol, a0:0.5});
  if(tile===T_TALL) for(let i=0;i<5;i++) spawnPart({world:true,
    x:w.px+TILE/2+(Math.random()*16-8), y:w.py+TILE-10-Math.random()*8,
    vx:Math.random()*40-20, vy:-(30+Math.random()*30), grav:90,
    r:2+Math.random()*1.5, life:0.45, col:CLIM.tall, a0:0.85});
  const ex=EXITS[w.tx+","+w.ty];
  if(ex){ w.lock=true; sfx("select"); flashTo(()=>goArea(ex)); return; }  // area transition
  saveGame();
  if(w.encCD>0){ w.encCD--; w.stepsSince=0; return; }
  if(MAP[w.ty][w.tx]!==T_TALL){ w.stepsSince=0; return; }
  // fair pacing: a few safe steps, then a ramping chance — caps at ~30%
  const MIN=4;
  w.stepsSince=(w.stepsSince||0)+1;
  if(w.stepsSince<MIN) return;
  const p=Math.min(0.30, 0.05 + 0.035*(w.stepsSince-MIN));
  if(Math.random()<p){
    w.stepsSince=0; w.lock=true;
    sfx("encounter");
    flashTo(startWildBattle);
  }
}
/* smooth camera: lerp toward the player + a small look-ahead in the facing
   direction; snapped on spawn/area change so transitions don't swoosh. */
function camTarget(w){
  const [dx,dy]=DIRV[w.dir]||[0,0];
  const tx=w.px+TILE/2-W/2+dx*28, ty=w.py+TILE/2-H/2+dy*22;
  return [Math.max(0,Math.min(MAPW*TILE-W,tx)), Math.max(0,Math.min(MAPH*TILE-H,ty))];
}
function snapCam(w){ const [x,y]=camTarget(w); w.camX=x; w.camY=y; }
function updateWorld(dt){
  const w=G.world; if(!w) return;
  if(w.camX==null) snapCam(w);
  else { const [cx,cy]=camTarget(w), k=1-Math.exp(-dt*5);
         w.camX+=(cx-w.camX)*k; w.camY+=(cy-w.camY)*k; }
  if(w.lock || DLG.active) return;
  if(w.moving){
    w.t += dt/0.16;                                  // ~160 ms per tile
    if(w.t>=1){
      w.moving=false; w.t=0;
      w.tx=w.toX; w.ty=w.toY; w.px=w.tx*TILE; w.py=w.ty*TILE;
      onStep();
    } else {
      w.px=(w.fromX+(w.toX-w.fromX)*w.t)*TILE;
      w.py=(w.fromY+(w.toY-w.fromY)*w.t)*TILE;
    }
  } else {
    const d=curDir(); if(d) tryStep(d);
  }
}
// Talk to / read whatever is on the tile the player faces. All text goes
// through the dialogue box (story.js), which pauses movement while open.
function interact(){
  const w=G.world; if(!w||w.moving||w.lock||DLG.active) return;
  const [dx,dy]=DIRV[w.dir], nx=w.tx+dx, ny=w.ty+dy;
  if(nx<0||nx>=MAPW||ny<0||ny>=MAPH) return;
  const tt=MAP[ny][nx];
  if(tt===T_SIGN){ sfx("select"); say({who:"Tabela", text:SIGN_TEXT[nx+","+ny] || "…"}); }
  else if(tt===T_NPC){ sfx("select");
    say({who:"Gezgin Tüccar", text:"Hoş geldin! En sağlam küpler bende. Bir bak istersen."}).then(openShop); }
  else if(tt===T_HEAL) useHealer();
}
// Village healer: full HP + cure status for the whole party, free.
async function useHealer(){
  if(G.screen!=="world") return;
  const hurt=G.party.some(id=>{ const r=G.roster[id]; return r && (r.hp!=null || r.st); });
  if(!hurt){
    await say({who:"Şifacı", text:"Takımın zaten turp gibi. Yine de iyi şanslar!"});
    return;
  }
  await say({who:"Şifacı", text:"Yaratıkların yorulmuş. Dur, şöyle bir el atayım…"});
  for(const id of G.party){
    const r=G.roster[id]; if(!r) continue;
    delete r.hp;                              // absent → restored at full HP
    r.st=null;                                // cure non-volatile status
  }
  sfx("heal"); saveGame(); updateWorldHud();
  await say({who:"Şifacı", text:"Oldu bu iş! Tüm takımının canı ve durumu yenilendi. ✨"});
}

/* --- world rendering --- */
function drawTile(t,sx,sy,gx,gy){
  if(t===T_WATER){
    ctx.fillStyle=CLIM.water; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.strokeStyle="rgba(255,255,255,.22)"; ctx.lineWidth=2;
    const ph=CLOCK*1.7+(gx*7+gy*13)*0.6;             // per-tile phase → no lockstep shimmer
    for(let i=0;i<3;i++){ const yy=sy+9+i*11+Math.sin(ph+i*2.1)*1.6; ctx.beginPath();
      ctx.moveTo(sx+4,yy); ctx.quadraticCurveTo(sx+TILE/2,yy+4+Math.sin(ph*1.3+i)*2,sx+TILE-4,yy); ctx.stroke(); }
    return;
  }
  ctx.fillStyle=((gx+gy)&1)?CLIM.grassA:CLIM.grassB; ctx.fillRect(sx,sy,TILE,TILE);
  ctx.fillStyle="rgba(0,0,0,.06)";
  ctx.fillRect(sx+6,sy+TILE-9,3,5); ctx.fillRect(sx+TILE-11,sy+9,3,5);
  if(t===T_PATH||t===T_BRIDGE){
    ctx.fillStyle = t===T_BRIDGE?"#8a5a2f":"#caa86a";
    roundRect(sx+1,sy+1,TILE-2,TILE-2,5); ctx.fill();
    if(t===T_BRIDGE){ ctx.strokeStyle="rgba(0,0,0,.28)"; ctx.lineWidth=2;
      for(let i=1;i<4;i++){ ctx.beginPath(); ctx.moveTo(sx+1,sy+i*10); ctx.lineTo(sx+TILE-1,sy+i*10); ctx.stroke(); } }
  } else if(t===T_TALL){
    ctx.fillStyle=CLIM.tall;
    const sw=Math.sin(CLOCK*2.3+gx*1.7+gy*0.9);      // per-tile rustle phase (tips only)
    for(let i=0;i<6;i++){ const bx=sx+6+(i%3)*11, by=sy+13+Math.floor(i/3)*13;
      const tip=sw*(1.6+(i%3)*0.5);
      ctx.beginPath(); ctx.moveTo(bx,by+8); ctx.lineTo(bx+4+tip,by-6); ctx.lineTo(bx+8,by+8); ctx.fill(); }
    ctx.fillStyle=CLIM.accent;
    if(CLIM.flora==="reed"){                                   // sazlık başakları
      ctx.fillRect(sx+13,sy+8,2,9); ctx.fillRect(sx+26,sy+20,2,9);
    } else if(CLIM.flora==="ember"){                           // köz parıltısı
      ctx.beginPath(); ctx.arc(sx+13,sy+30,2.5,0,7);
      ctx.arc(sx+25,sy+33,2,0,7); ctx.arc(sx+30,sy+22,2,0,7); ctx.fill();
    } else if(CLIM.flora==="steppe"){                          // kuru tohum tutamı
      for(const [px,py] of [[14,14],[27,27]]){ ctx.beginPath();
        ctx.moveTo(sx+px,sy+py+4); ctx.lineTo(sx+px-2,sy+py-3);
        ctx.lineTo(sx+px+2,sy+py-3); ctx.fill(); }
    } else if(CLIM.flora==="snow"){                            // kar tutmuş otlar
      for(const [px,py] of [[10,12],[21,16],[30,24]]){
        ctx.beginPath(); ctx.arc(sx+px,sy+py,3.2,0,7); ctx.fill(); }
    } else {                                                   // kayısı
      ctx.beginPath(); ctx.arc(sx+14,sy+15,3,0,7); ctx.fill();
      ctx.beginPath(); ctx.arc(sx+27,sy+27,3,0,7); ctx.fill();
    }
  } else if(t===T_TREE){
    ctx.fillStyle=CLIM.treeTrunk; ctx.fillRect(sx+TILE/2-4,sy+TILE-15,8,15);
    ctx.fillStyle=CLIM.treeA; ctx.beginPath(); ctx.arc(sx+TILE/2,sy+16,15,0,7); ctx.fill();
    ctx.fillStyle=CLIM.treeB; ctx.beginPath(); ctx.arc(sx+TILE/2-6,sy+18,9,0,7); ctx.fill();
  } else if(t===T_ROCK){
    ctx.fillStyle=CLIM.rock; roundRect(sx+4,sy+8,TILE-8,TILE-12,8); ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.12)"; roundRect(sx+8,sy+12,12,8,4); ctx.fill();
  } else if(t===T_BLD){
    ctx.fillStyle="#9a5b4a"; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.strokeStyle="rgba(0,0,0,.22)"; ctx.lineWidth=2; ctx.strokeRect(sx+2,sy+2,TILE-4,TILE-4);
    ctx.fillStyle="#3a2520"; ctx.fillRect(sx+9,sy+9,11,11);
    if(NIGHT>0){                                   // warm window light after dark
      ctx.save();
      ctx.globalAlpha=NIGHT*(0.85+Math.sin(CLOCK*1.3+gx*2.7+gy)*0.1);
      ctx.fillStyle="#ffd27a"; ctx.fillRect(sx+9,sy+9,11,11);
      ctx.globalAlpha=NIGHT*0.22; ctx.fillStyle="#ffcb6b";
      ctx.beginPath(); ctx.arc(sx+14,sy+14,17,0,7); ctx.fill();
      ctx.restore();
    }
  } else if(t===T_SIGN){
    ctx.fillStyle="#6b4a2a"; ctx.fillRect(sx+TILE/2-2,sy+20,4,16);
    ctx.fillStyle="#caa86a"; roundRect(sx+8,sy+8,TILE-16,15,3); ctx.fill();
  } else if(t===T_FLOW){
    if(CLIM.flora==="reed"){                                   // kamış öbeği
      for(const [fx,fy] of [[12,30],[20,32],[28,29]]){
        ctx.fillStyle=CLIM.treeA; ctx.fillRect(sx+fx-1,sy+fy-16,2,16);
        ctx.fillStyle=CLIM.accent; ctx.beginPath(); ctx.ellipse(sx+fx,sy+fy-16,3,5,0,0,7); ctx.fill(); }
    } else if(CLIM.flora==="ember"){                           // köz yığını
      ctx.fillStyle="#3a2520"; roundRect(sx+8,sy+20,TILE-16,12,4); ctx.fill();
      ctx.fillStyle=CLIM.accent;
      for(const [fx,fy] of [[15,26],[22,24],[27,28]]){ ctx.beginPath(); ctx.arc(sx+fx,sy+fy,3,0,7); ctx.fill(); }
    } else if(CLIM.flora==="steppe"){                          // kuru çalı
      ctx.fillStyle=CLIM.tall;
      for(const [fx,fy] of [[14,28],[24,30],[20,24]]){ ctx.beginPath();
        ctx.moveTo(sx+fx,sy+fy); ctx.lineTo(sx+fx-5,sy+fy-9);
        ctx.lineTo(sx+fx+5,sy+fy-9); ctx.fill(); }
      ctx.fillStyle=CLIM.accent;
      ctx.beginPath(); ctx.arc(sx+18,sy+20,2,0,7); ctx.arc(sx+26,sy+22,2,0,7); ctx.fill();
    } else if(CLIM.flora==="snow"){                            // kar yığını
      ctx.fillStyle=CLIM.tall;
      for(const [fx,fy] of [[14,30],[24,31]]){ ctx.beginPath();
        ctx.moveTo(sx+fx,sy+fy); ctx.lineTo(sx+fx-4,sy+fy-8);
        ctx.lineTo(sx+fx+4,sy+fy-8); ctx.fill(); }
      ctx.fillStyle="#eef5fb";
      ctx.beginPath(); ctx.ellipse(sx+TILE/2,sy+30,14,7,0,0,7); ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.85)";
      ctx.beginPath(); ctx.arc(sx+15,sy+24,3,0,7); ctx.arc(sx+25,sy+23,2.4,0,7); ctx.fill();
    } else {                                                   // bahar çiçekleri
      for(const [fx,fy,fc] of [[12,14,"#ff6b6b"],[27,18,"#f3d23a"],[18,28,"#b07bff"]]){
        ctx.fillStyle="#2f6b34"; ctx.fillRect(sx+fx-1,sy+fy,2,8);
        ctx.fillStyle=fc; ctx.beginPath(); ctx.arc(sx+fx,sy+fy,4,0,7); ctx.fill(); }
    }
  } else if(t===T_GATE){
    ctx.fillStyle="#caa86a"; roundRect(sx+1,sy+1,TILE-2,TILE-2,5); ctx.fill();  // path under
    ctx.fillStyle="#7d6a4a";                                                    // stone posts
    ctx.fillRect(sx+4,sy+6,7,TILE-10); ctx.fillRect(sx+TILE-11,sy+6,7,TILE-10);
    ctx.fillStyle="#9a865f";                                                    // arch
    ctx.beginPath(); ctx.arc(sx+TILE/2,sy+10,TILE/2-4,Math.PI,0); ctx.fill();
    ctx.fillStyle="#11161f";                                                    // opening
    ctx.beginPath(); ctx.arc(sx+TILE/2,sy+12,TILE/2-9,Math.PI,0); ctx.fill();
  } else if(t===T_NPC){
    const cx=sx+TILE/2, base=sy+TILE-6;
    ctx.fillStyle="rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(cx,base+3,11,4,0,0,7); ctx.fill();
    ctx.fillStyle="#6b8f3a"; roundRect(cx-9,base-22,18,20,5); ctx.fill();        // robe
    ctx.fillStyle="#caa86a"; ctx.fillRect(cx-9,base-12,18,5);                     // apron/sash
    ctx.fillStyle="#f0c39a"; ctx.beginPath(); ctx.arc(cx,base-28,8,0,7); ctx.fill(); // head
    ctx.fillStyle="#7a4a22"; ctx.beginPath();                                     // turban/cap
    ctx.arc(cx,base-30,8,Math.PI,0); ctx.fill(); ctx.fillRect(cx-8,base-31,16,3);
    ctx.fillStyle="#11161f";
    ctx.beginPath(); ctx.arc(cx-3,base-27,1.5,0,7); ctx.arc(cx+3,base-27,1.5,0,7); ctx.fill();
    ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.arc(cx+12,base-10,4,0,7); ctx.fill(); // a jar
  } else if(t===T_HEAL){
    // şifa kulübesi — cream hut, terracotta roof, apricot healing cross
    ctx.fillStyle="#eef2f7"; roundRect(sx+4,sy+13,TILE-8,TILE-15,4); ctx.fill();
    ctx.fillStyle="#c0563a"; ctx.beginPath();
    ctx.moveTo(sx+1,sy+15); ctx.lineTo(sx+TILE/2,sy+2); ctx.lineTo(sx+TILE-1,sy+15);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle="#f3a23a";
    ctx.fillRect(sx+TILE/2-2,sy+18,4,12); ctx.fillRect(sx+TILE/2-6,sy+22,12,4);
  } else if(t===T_SNOW){                                       // yer yer kar (yürünür)
    ctx.fillStyle="#e8f1f9"; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle="rgba(255,255,255,.72)"; roundRect(sx+3,sy+3,TILE-6,TILE-6,7); ctx.fill();
    ctx.fillStyle="rgba(150,180,205,.45)";
    ctx.beginPath(); ctx.arc(sx+12,sy+27,2,0,7); ctx.arc(sx+29,sy+12,1.7,0,7); ctx.fill();
  }
}
function drawAvatar(px,py,dir,moving,t){
  const cx=px+TILE/2, base=py+TILE-3;
  const ph  = moving ? Math.sin(t*Math.PI*2) : 0;    // walk cycle: -1..1 alternating
  const bob = Math.abs(ph)*3;
  const lean= moving ? (dir==="left"?-1.5 : dir==="right"?1.5 : 0) : 0;
  ctx.fillStyle="rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(cx,base,12,5,0,0,7); ctx.fill();
  // feet — swing along x when side-on, alternate lift when walking up/down
  ctx.fillStyle="#27406e";
  const horiz = dir==="left"||dir==="right";
  if(horiz){
    roundRect(cx-7+ph*4,base-5,7,5,2); ctx.fill();
    roundRect(cx-ph*4,  base-5,7,5,2); ctx.fill();
  } else {
    roundRect(cx-8,base-5-Math.max(0, ph)*3,7,5,2); ctx.fill();
    roundRect(cx+1,base-5-Math.max(0,-ph)*3,7,5,2); ctx.fill();
  }
  ctx.fillStyle="#3563b0"; roundRect(cx-9+lean,base-26-bob,18,20,5); ctx.fill();   // body
  ctx.fillStyle="#2c528f";                                                    // arms counter-swing
  roundRect(cx-12+lean,base-22-bob+(horiz?-ph*2: ph*2),4,10,2); ctx.fill();
  roundRect(cx+8+lean, base-22-bob+(horiz? ph*2:-ph*2),4,10,2); ctx.fill();
  ctx.fillStyle="#f0c39a"; ctx.beginPath(); ctx.arc(cx+lean,base-32-bob,9,0,7); ctx.fill(); // head
  ctx.fillStyle="#e0532f";                                                    // cap
  ctx.beginPath(); ctx.arc(cx+lean,base-34-bob,9,Math.PI,0); ctx.fill();
  ctx.fillRect(cx-9+lean,base-35-bob,18,3);
  if(dir!=="up"){
    const fx = dir==="left"?-3 : dir==="right"?3 : 0;
    ctx.fillStyle="#11161f";
    ctx.beginPath(); ctx.arc(cx-4+fx+lean,base-31-bob,1.6,0,7);
    ctx.arc(cx+4+fx+lean,base-31-bob,1.6,0,7); ctx.fill();
  }
}
function drawWorld(){
  const w=G.world; if(!w){ ctx.fillStyle="#0b1322"; ctx.fillRect(0,0,W,H); return; }
  if(w.camX==null) snapCam(w);
  const camX=Math.round(w.camX), camY=Math.round(w.camY);
  const x0=Math.max(0,Math.floor(camX/TILE)), y0=Math.max(0,Math.floor(camY/TILE));
  const x1=Math.min(MAPW-1,Math.floor((camX+W)/TILE)), y1=Math.min(MAPH-1,Math.floor((camY+H)/TILE));
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++)
    drawTile(MAP[y][x], x*TILE-camX, y*TILE-camY, x, y);
  if(CLIM.weather) drawWeather(camX,camY);        // behind the avatar (not on top)
  drawAvatar(w.px-camX, w.py-camY, w.dir, w.moving, w.t);
  drawParts(true,camX,camY);                      // footstep dust / grass bursts
  drawAmbient();                                  // day/night tint over the scene
}
/* Weather overlays — world-anchored (offset by camera so they don't drift
   with the player), animated off the global CLOCK. Drawn before the avatar.
   Sun is a static screen-space ambient glow (no particles → no drift). */
let SNOW=null, RAIN=null, LEAVES=null;
function drawWeather(camX,camY){
  const wk=CLIM.weather;
  if(wk==="sun"){ drawSun(); return; }
  const WX=W+80, WY=H+80, wrap=(v,m)=>((v%m)+m)%m;
  ctx.save();
  if(wk==="snow"){
    if(!SNOW){ SNOW=[]; for(let i=0;i<70;i++) SNOW.push({
      x:Math.random()*WX, y:Math.random()*WY, r:1+Math.random()*2.2,
      sp:14+Math.random()*26, ph:Math.random()*7, dr:6+Math.random()*10 }); }
    ctx.fillStyle="#fff";
    for(const f of SNOW){
      const x=wrap(f.x+Math.sin(CLOCK*0.8+f.ph)*f.dr-camX,WX)-40;
      const y=wrap(f.y+CLOCK*f.sp-camY,WY)-40;
      ctx.globalAlpha=0.4+(f.r/3.2)*0.4;
      ctx.beginPath(); ctx.arc(x,y,f.r,0,7); ctx.fill();
    }
  } else if(wk==="rain"){
    if(!RAIN){ RAIN=[]; for(let i=0;i<120;i++) RAIN.push({
      x:Math.random()*WX, y:Math.random()*WY,
      len:9+Math.random()*9, sp:260+Math.random()*180 }); }
    ctx.strokeStyle="rgba(170,200,235,.55)"; ctx.lineWidth=1.4;
    ctx.beginPath();
    for(const f of RAIN){
      const x=wrap(f.x-camX,WX)-40;
      const y=wrap(f.y+CLOCK*f.sp-camY,WY)-40;
      ctx.moveTo(x,y); ctx.lineTo(x-2.5,y+f.len);
    }
    ctx.stroke();
  } else if(wk==="wind"){
    if(!LEAVES){ LEAVES=[]; for(let i=0;i<8;i++) LEAVES.push({
      x:Math.random()*WX, y:Math.random()*WY, r:3+Math.random()*2,
      sp:34+Math.random()*26, ph:Math.random()*7, amp:18+Math.random()*22,
      warm:Math.random()<0.5 }); }
    for(const f of LEAVES){
      const x=wrap(f.x+CLOCK*f.sp-camX,WX)-40;
      const y=wrap(f.y+Math.sin(CLOCK*1.6+f.ph)*f.amp+CLOCK*8-camY,WY)-40;
      ctx.save(); ctx.translate(x,y); ctx.rotate(CLOCK*2+f.ph);
      ctx.fillStyle=f.warm?"#c9863a":"#7a9a3a";
      ctx.beginPath(); ctx.ellipse(0,0,f.r*1.6,f.r*0.8,0,0,7); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}
function drawSun(){                               // warm ambient glow + soft sun
  const damp=1-NIGHT*0.85;                        // the sun sets at night
  const pulse=(0.5+Math.sin(CLOCK*0.6)*0.06)*damp;
  const g=ctx.createRadialGradient(W*0.82,H*0.16,10, W*0.82,H*0.16,Math.max(W,H)*0.9);
  g.addColorStop(0,`rgba(255,236,170,${0.30*pulse+0.16*damp})`);
  g.addColorStop(0.5,`rgba(255,210,120,${0.06*damp})`);
  g.addColorStop(1,"rgba(255,180,90,0)");
  ctx.save();
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  ctx.fillStyle=`rgba(255,247,210,${0.5*pulse+0.3*damp})`;
  ctx.beginPath(); ctx.arc(W*0.82,H*0.16,26,0,7); ctx.fill();
  ctx.restore();
}

/* --- world flow --- */
function enterWorld(spawn){
  if(spawn || !G.world){
    loadArea("bahce");                            // new game / respawn → village
    G.world={ tx:2,ty:7, px:2*TILE,py:7*TILE, dir:"down",
              moving:false,t:0, fromX:2,fromY:7,toX:2,toY:7,
              encCD:3, stepsSince:0, lock:false };
  } else if(!MAP){ loadArea(AREA||"bahce"); }
  G.world.encCD=Math.max(G.world.encCD,3);
  G.world.lock=false; pressed.clear();
  updateWorldHud(); saveGame();
  show("world");
}
function resumeWorld(){
  if(G.world){ G.world.encCD=3; G.world.stepsSince=0; G.world.lock=false; }
  pressed.clear();
  updateWorldHud(); saveGame();
  show("world");
}
function chooseStarter(id){
  ensureAudio(); sfx("select");
  G.roster[id]={level:LEVEL,exp:xpForLevel(LEVEL),dv:randDV()};
  G.party=[id]; syncLead();
  enterWorld(true);
  say([
    `${SPECIES[id].name} artık yanında! Uzun otlarda vahşi yaratıklar saklanır.`,
    TOUCH ? "Yön tuşlarıyla yürü, A ile konuş ve tabelaları oku. B takımını açar."
          : "Ok tuşları ya da WASD ile yürü, Boşluk ile konuş ve tabelaları oku. C takımını, Esc ayarları açar.",
  ]);
}
// weighted pick from the current area's encounter table, with a level band
function rollEncounter(){
  const tbl=(AREAS[AREA]||AREAS.bahce).enc;
  const tot=tbl.reduce((s,e)=>s+e.w,0);
  let r=Math.random()*tot, pick=tbl[0];
  for(const e of tbl){ if((r-=e.w)<=0){ pick=e; break; } }
  if(pick.id===G.activeId){                       // avoid mirror match (one reroll)
    const alt=tbl.find(e=>e.id!==G.activeId); if(alt) pick=alt;
  }
  return { id:pick.id, lvl:Math.max(2, pick.lo + Math.floor(Math.random()*(pick.hi-pick.lo+1))) };
}
function startWildBattle(){
  // Build a combatant for every party member; the lead that can fight goes out.
  G.partyMon = G.party.map(id=>makeCombatant(id, G.roster[id]));
  if(G.partyMon.every(c=>c.hp<=0))                  // corrupt-save safety: revive
    G.partyMon.forEach(c=>{ c.hp=c.maxHp; c.dispHp=c.maxHp; c.status=null; });
  G.pIndex = Math.max(0, G.partyMon.findIndex(c=>c.hp>0));
  G.player = G.partyMon[G.pIndex];
  G.participated = new Set([G.pIndex]);              // for the Gen-1 EXP split
  const {id,lvl}=rollEncounter();
  G.enemy=makeCombatant(id,{level:lvl});
  G.busy=false; G.over=false; G.returnTo="world"; G.runs=0;
  FLOATERS.length=0; HITSTOP=0; SHAKE.t=0; PARTS.length=0;  // no leftover juice/VFX
  show("battle");
  log(`Uzun otlardan vahşi <b>${G.enemy.sp.name}</b> (Sv ${G.enemy.level}) çıktı! Hadi, ${G.player.sp.name}!`, false);
  setTimeout(rootMenu, 300);
}
