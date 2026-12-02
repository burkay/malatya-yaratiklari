"use strict";
/* ============================================================
   world — OVERWORLD: hand-built tile maps of Malatya, climates,
   grid movement, encounters, tile/avatar/weather rendering.
   ============================================================ */
const TILE=40;
let MAPW=24, MAPH=16;                        // size of the loaded area (set by loadArea)
const T_GRASS=0,T_TALL=1,T_PATH=2,T_WATER=3,T_TREE=4,T_ROCK=5,T_BLD=6,T_SIGN=7,T_FLOW=8,T_BRIDGE=9,T_GATE=10,T_NPC=11,T_HEAL=12,T_SNOW=13,
      T_DOOR=14,                             // building door (outdoors): walkable, leads inside
      T_FLOOR=15,T_WALL=16,T_MAT=17,T_TABLE=18,T_SHELF=19,T_RUG=20,T_BED=21,T_COUNTER=22,  // interiors
      T_LAND=23,                             // ground under a landmark (scenery.js draws it)
      T_SERGI=24,T_CESME=25,T_CIT=26,        // village props: apricot trays, fountain, fence
      T_DOLMUS=27,                           // the dolmuş at a village stop (a prop; its driver is an NPC)
      T_SEAL=28,                             // the sealed door in the Höyük mound: a walkable exit
      T_ALTAR=29,                            // the altar in the palace (indoors)
      T_OCAK=30,                             // a bed in the player's garden (yan.js draws what grows in it)
      T_KAYIT=31;                            // a save stone (beside every healer's house)
const BLOCKED=new Set([T_WATER,T_TREE,T_ROCK,T_BLD,T_SIGN,T_NPC,T_HEAL,
                       T_WALL,T_TABLE,T_SHELF,T_BED,T_COUNTER,T_LAND,T_SERGI,T_CESME,T_CIT,T_DOLMUS,T_ALTAR,T_OCAK,T_KAYIT]);   // gates, doors and mats are walkable exits
let MAP=null, AREA=null, EXITS={};
const SIGN_TEXT={};
const DIRV={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
const AREA_CACHE={};
const TILE_TALK={};                          // tile → async script(x,y), run when the player faces that tile and presses A
const SPOT_TALK={};                          // "area:x,y" → async script for one particular tile (checked before TILE_TALK)

/* ---- climate palettes (visual + content; `weather` also leans on battle
   damage — see weatherMul in battle.js) ----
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
  // indoors: interior tiles read these; the battle backdrop borrows the parent village's palette
  ic:      { name:"İç mekân", indoor:true,
    floorA:"#b99262", floorB:"#b0895a", wall:"#8a6f58", wallTop:"#5c4a3c",
    grassA:"#b99262", grassB:"#b0895a", tall:"#8a6f58", accent:"#f3a23a" },
  // the palace under the mound: stone instead of wood, and (having `sky`) its own battle backdrop
  saray:   { name:"Saray", indoor:true,
    floorA:"#8f8672", floorB:"#867d69", wall:"#6a6252", wallTop:"#3f3a30", torch:true,
    grassA:"#8f8672", grassB:"#867d69", tall:"#6a6252", accent:"#b07bff",
    sky:["#0d0a16","#1b1430","#3a2c52"], mtn:"#1c1628", gnd:"#5a5266" },
  // the caravanserai courtyard (the arena, son.js): pale stone, and an arena of its own
  avlu:    { name:"Avlu", indoor:true,
    floorA:"#cdb88c", floorB:"#c2ac80", wall:"#b09a70", wallTop:"#7a6646",
    grassA:"#cdb88c", grassB:"#c2ac80", tall:"#b09a70", accent:"#f3a23a",
    sky:["#2a4a7e","#5a86b6","#e8c890"], mtn:"#a8946c", gnd:"#b8a070" },
};
let CLIM=CLIMATES.iliman;

// grid builder with set/rect/border helpers — keeps each area builder short
function newGrid(w,h){
  w=w||24; h=h||16;
  const g=Array.from({length:h},()=>Array(w).fill(T_GRASS));
  const inb=(x,y)=>x>=0&&x<w&&y>=0&&y<h;
  const set=(x,y,t)=>{ if(inb(x,y)) g[y][x]=t; };
  const rect=(x0,y0,x1,y1,t)=>{ for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)set(x,y,t); };
  const border=()=>{ for(let x=0;x<w;x++){set(x,0,T_TREE);set(x,h-1,T_TREE);}
                      for(let y=0;y<h;y++){set(0,y,T_TREE);set(w-1,y,T_TREE);} };
  return {g,set,rect,border};
}
// Interior room: walls all round, a door mat bottom-centre that leads back
// out (`out` = the exit, usually the tile below the building's door).
// You arrive on the tile above the mat: (floor(w/2), h-2).
function buildRoom(w,h,out,decor){
  return ()=>{
    const {g,set,rect}=newGrid(w,h);
    rect(0,0,w-1,h-1,T_WALL); rect(1,1,w-2,h-2,T_FLOOR);
    const cx=Math.floor(w/2);
    set(cx,h-1,T_MAT);
    if(decor) decor(set,rect,cx);
    return { grid:g, safe:[cx,h-2], exits:{ [cx+","+(h-1)]:out }, signs:{} };
  };
}

// ---- Kayısı Bahçeleri (start: Battalgazi köyü + orchards + Tohma) ----
function buildBahce(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,4,2,T_ROCK); set(5,1,T_ROCK); set(1,3,T_ROCK);
  rect(2,7,22,7,T_PATH);                       // E-W path → east gate
  rect(12,1,12,14,T_PATH);                     // N-S path → south gate
  rect(3,4,4,5,T_BLD);                         // the player's home (decor)
  rect(6,4,7,5,T_BLD);   set(6,5,T_DOOR);      // Zeliha Nine'nin evi
  rect(15,5,16,6,T_BLD); set(15,6,T_DOOR);     // şifahane
  rect(20,5,21,6,T_BLD); set(20,6,T_DOOR);     // bakkal
  rect(8,2,10,3,T_LAND);                       // kervansaray (landmark)
  rect(9,4,11,4,T_PATH);                       // its doorstep: (9,4) leads into the courtyard once the festival is on
  set(9,5,T_SERGI); set(10,5,T_SERGI);         // apricots drying in the sun
  set(13,8,T_CESME); rect(4,9,7,9,T_CIT);      // village fountain; orchard fence
  rect(17,10,20,10,T_OCAK); set(16,10,T_CIT); set(21,10,T_CIT);   // the player's garden: four beds between two fence posts
  rect(14,2,18,4,T_TALL); rect(3,10,7,12,T_TALL); rect(15,11,19,13,T_TALL);
  rect(9,9,15,10,T_WATER); set(12,9,T_BRIDGE); set(12,10,T_BRIDGE);
  rect(8,12,10,13,T_ROCK); rect(20,12,21,13,T_FLOW);
  set(5,6,T_SIGN); set(17,6,T_SIGN); set(19,6,T_SIGN); set(3,9,T_SIGN); set(21,9,T_SIGN);
  set(22,7,T_GATE); set(12,14,T_GATE);
  return { grid:g, safe:[15,7], start:[4,6],          // safe = in front of the healer
    exits:{ "22,7":{to:"kanyon",tx:2,ty:8,dir:"right",
              lock:{flag:"rival1", text:"Yoldaşsız yola çıkılmaz. Önce Zeliha Nine'ye uğra; evi seninkinin hemen sağında."}},
            "12,14":{to:"aslantepe",tx:12,ty:2,dir:"down",
              lock:{flag:"seal_su", who:"Köy Nöbetçisi", text:"Höyük yolu kapalı. Defineciler yüzünden, Su Mührü'nü görmeden kimseyi geçirmiyoruz."}},
            "9,4":{to:"arena",tx:6,ty:8,dir:"up",
              lock:{flag:"ending", text:"Kervansarayın kapısı kapalı. Şenlik günü açılırmış."}},
            "6,5":{to:"usta_ev",tx:4,ty:5,dir:"up"},
            "15,6":{to:"sifa_b",tx:4,ty:5,dir:"up"},
            "20,6":{to:"dukkan_b",tx:4,ty:5,dir:"up"} },
    signs:{ "5,6":"Battalgazi Köyü. Doğu → Tohma Köyü (Sv 5–10). Güney → Höyük Köyü (Sv 10 ve üstü).",
            "17,6":"← Şifahane. Yaratıklarının canını ve durumunu ücretsiz yeniler.",
            "19,6":"Bakkal →. Küp, gün kurusu, pekmez, fidan.",
            "21,9":"Bahçe. Fidanı boş ocağa dik, çeşmeden sula, meyveyi topla, sergide kurut.",
            "3,9":"Kayısı otlarında Dutkuş ve Kömeş saklanır. Dikkatli yürü!" } };
}
// ---- Tohma Kanyonu (water + rock, mid level) ----
function buildKanyon(){
  const {g,set,rect,border}=newGrid();
  border();
  rect(1,1,22,3,T_ROCK); rect(1,12,22,14,T_ROCK);   // canyon walls
  rect(1,8,22,8,T_PATH);                            // through-path
  rect(3,5,8,7,T_WATER); rect(15,9,20,11,T_WATER);  // Tohma river pools
  rect(10,5,12,7,T_TALL); rect(9,9,13,11,T_TALL); rect(18,5,19,7,T_TALL);
  rect(2,9,3,11,T_FLOW);
  rect(6,4,7,4,T_LAND);                              // the foot of the waterfall (landmark)
  set(17,7,T_CESME);
  rect(14,5,16,6,T_BLD); set(15,6,T_DOOR);           // Su Bekçisi'nin konağı
  rect(21,5,22,6,T_BLD); set(21,6,T_DOOR);           // bakkal
  rect(5,9,6,10,T_BLD);  set(5,10,T_DOOR);           // şifahane
  set(5,4,T_SIGN); set(13,7,T_SIGN); set(7,11,T_SIGN);
  set(1,8,T_GATE); set(22,8,T_GATE);
  return { grid:g, safe:[5,11],
    exits:{ "1,8":{to:"bahce",tx:21,ty:7,dir:"left"},
            "22,8":{to:"nemrut",tx:2,ty:8,dir:"right",
              lock:{flag:"seal_su", who:"Kanyon Nöbetçisi", text:"Köz yolu, Su Mührü'nü taşıyana açılır. Önce Bekçi Irmak'la görüş."}},
            "15,6":{to:"bekci_t",tx:5,ty:6,dir:"up"},
            "21,6":{to:"dukkan_t",tx:4,ty:5,dir:"up"},
            "5,10":{to:"sifa_t",tx:4,ty:5,dir:"up"} },
    signs:{ "5,4":"Tohma Köyü. Serin kanyon, sazlık ve nehir. Doğu → Köz Köyü, Batı → Battalgazi.",
            "13,7":"Su Bekçisi'nin Konağı →",
            "7,11":"← Şifahane" } };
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
// `night:true` entries only turn up after dark (rollEncounter). Battalruh is
// not in any table: it is met once, in the palace (act2.js).
// Level bands (v2.0, starter = Sv 5): Battalgazi 2-5, Tohma 5-10, then the two
// branches run in parallel: south Hoyuk/Gunova/Ruzgartepe and east
// Koz/Beydagi/Surgu at 10-14 / 13-18 / 17-22.
const AREAS={
  bahce:    { name:"Battalgazi Köyü", climate:"iliman", build:buildBahce,
    enc:[ {id:"komes",w:4,lo:2,hi:4}, {id:"dutkus",w:4,lo:2,hi:4}, {id:"kayisah",w:3,lo:3,hi:5}, {id:"tohmakan",w:2,lo:3,hi:5} ] },
  kanyon:   { name:"Tohma Köyü", climate:"kanyon", build:buildKanyon,
    enc:[ {id:"tohmakan",w:5,lo:6,hi:9}, {id:"sazkeler",w:4,lo:6,hi:9}, {id:"komes",w:2,lo:5,hi:8}, {id:"aslatas",w:2,lo:7,hi:10} ] },
  nemrut:   { name:"Köz Köyü", climate:"volkanik", build:buildNemrut,
    enc:[ {id:"nemralev",w:5,lo:10,hi:13}, {id:"korbaykus",w:6,lo:10,hi:13,night:true}, {id:"aslatas",w:2,lo:10,hi:13}, {id:"bozkurt",w:1,lo:10,hi:12} ] },
  aslantepe:{ name:"Höyük Köyü", climate:"bozkir", build:buildAslantepe,
    enc:[ {id:"bozkurt",w:5,lo:10,hi:13}, {id:"aslatas",w:3,lo:10,hi:13}, {id:"komes",w:2,lo:10,hi:12}, {id:"nemralev",w:1,lo:10,hi:13}, {id:"korbaykus",w:3,lo:11,hi:13,night:true} ] },
  kar:      { name:"Beydağı Köyü", climate:"karli", build:buildKar,
    enc:[ {id:"kartilki",w:5,lo:14,hi:17}, {id:"tohmakan",w:3,lo:14,hi:17}, {id:"aslatas",w:2,lo:13,hi:16}, {id:"bozkurt",w:3,lo:15,hi:18,night:true} ] },
  yagmur:   { name:"Sürgü Köyü", climate:"yagmurli", build:buildYagmur,
    enc:[ {id:"yagkurba",w:5,lo:18,hi:21}, {id:"caglakan",w:3,lo:18,hi:21}, {id:"sazejder",w:3,lo:18,hi:20}, {id:"korpuhu",w:2,lo:20,hi:22,night:true} ] },
  gunes:    { name:"Günova Köyü", climate:"sicak", build:buildGunes,
    enc:[ {id:"gunbas",w:5,lo:14,hi:17}, {id:"nemralev",w:3,lo:14,hi:17}, {id:"orcikan",w:2,lo:13,hi:16}, {id:"korbaykus",w:4,lo:14,hi:17,night:true} ] },
  ruzgar:   { name:"Rüzgârtepe Köyü", climate:"ruzgarli", build:buildRuzgar,
    enc:[ {id:"yelyaprak",w:5,lo:18,hi:21}, {id:"pekmezkanat",w:3,lo:17,hi:20}, {id:"altinsah",w:2,lo:18,hi:21}, {id:"korpuhu",w:2,lo:20,hi:22,night:true} ] },
  // ---- interiors (v2.1): only the buildings that matter can be entered ----
  usta_ev:  { name:"Zeliha Nine'nin Evi", interior:true, parent:"bahce", climate:"ic", enc:[],
    build:buildRoom(9,7,{to:"bahce",tx:6,ty:6,dir:"down"}, (set,rect)=>{
      rect(1,1,2,1,T_SHELF); set(7,1,T_BED); rect(3,3,5,4,T_RUG); set(1,4,T_TABLE); }) },
  sifa_b:   { name:"Battalgazi Şifahanesi", interior:true, parent:"bahce", climate:"ic", enc:[],
    build:buildRoom(9,7,{to:"bahce",tx:15,ty:7,dir:"down"}, (set,rect)=>{
      rect(3,2,5,2,T_COUNTER); set(1,1,T_SHELF); rect(6,1,7,1,T_BED); }) },
  dukkan_b: { name:"Battalgazi Bakkalı", interior:true, parent:"bahce", climate:"ic", enc:[],
    build:buildRoom(9,7,{to:"bahce",tx:20,ty:7,dir:"down"}, (set,rect)=>{
      rect(3,2,5,2,T_COUNTER); rect(1,1,2,1,T_SHELF); rect(6,1,7,1,T_SHELF); set(1,4,T_TABLE); }) },
  bekci_t:  { name:"Su Bekçisi'nin Konağı", interior:true, parent:"kanyon", climate:"ic", enc:[],
    build:buildRoom(11,8,{to:"kanyon",tx:15,ty:7,dir:"down"}, (set,rect)=>{
      rect(4,2,6,5,T_RUG); set(1,1,T_SHELF); set(9,1,T_SHELF); set(1,5,T_TABLE); set(9,5,T_TABLE); }) },
  sifa_t:   { name:"Tohma Şifahanesi", interior:true, parent:"kanyon", climate:"ic", enc:[],
    build:buildRoom(9,7,{to:"kanyon",tx:5,ty:11,dir:"down"}, (set,rect)=>{
      rect(3,2,5,2,T_COUNTER); set(7,1,T_SHELF); rect(1,1,2,1,T_BED); }) },
  dukkan_t: { name:"Tohma Bakkalı", interior:true, parent:"kanyon", climate:"ic", enc:[],
    build:buildRoom(9,7,{to:"kanyon",tx:21,ty:7,dir:"down"}, (set,rect)=>{
      rect(3,2,5,2,T_COUNTER); rect(1,1,2,1,T_SHELF); rect(6,1,7,1,T_SHELF); set(7,4,T_TABLE); }) },
};
/* ============================================================
   BIG MAPS (v3.1)
   The villages are DESIGNED on a 24×16 grid: the builders above,
   FACILITIES (act2.js), LANDMARKS (scenery.js) and the NPC lists
   all use design tiles. bigMap() doubles a design into the 48×32
   map the game runs on:
     · terrain becomes 2×2 blocks, so roads are two tiles wide and
       meadows and ponds four times the area
     · one object stays one object, at the bottom-left of its block:
       a sign, a prop, a garden bed; a gate is two tiles of the
       outer row, as wide as its road
     · a house keeps its place over the road, one column wider and
       at least two rows tall; a save stone stands beside a healer's
     · a landmark keeps its size, bottom-centred in its doubled area
   Everything outside this section works in WORLD tiles. D2W turns a
   design point into the top-left world tile of its block; an NPC
   written in world tiles carries w:true.
   ============================================================ */
const D2W=(x,y)=>[x*2,y*2];
const BLOCK2=new Set([T_GRASS,T_TALL,T_PATH,T_WATER,T_TREE,T_ROCK,T_FLOW,T_BRIDGE,T_SNOW,T_NPC,T_HEAL]);
const LAND_FILL={kervansaray:T_GRASS, aslan:T_ROCK, selale:T_ROCK, baslar:T_ROCK, hoyuk:T_ROCK, zirve:T_TREE};
function bigMap(id,a){
  const g=a.grid, h=g.length, w=g[0].length;
  const G2=Array.from({length:h*2},()=>Array(w*2).fill(T_GRASS));
  const at=(x,y)=>(x>=0&&y>=0&&x<w&&y<h) ? g[y][x] : T_TREE;
  const keyOf={}, key2={}, out={grid:G2, signs:{}, exits:{}, land:[]};
  // 1) terrain in blocks; single objects once
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const t=g[y][x], X=x*2, Y=y*2;
    if(BLOCK2.has(t)){ G2[Y][X]=G2[Y][X+1]=G2[Y+1][X]=G2[Y+1][X+1]=t; }
    else if(t===T_CIT){ G2[Y+1][X]=G2[Y+1][X+1]=T_CIT; }
    else if(t===T_SIGN){ G2[Y+1][X]=T_SIGN; out.signs[X+","+(Y+1)]=(a.signs||{})[x+","+y]; }
    else if(t===T_CESME||t===T_SERGI||t===T_OCAK){ G2[Y+1][X]=t; }
    else if(t===T_DOLMUS){ G2[Y+1][X]=t; out.busD=[x,y]; out.bus=[X,Y+1]; }
    else if(t===T_GATE){
      // a gate is as wide as its road: two tiles in the outer row (or column), both leading out
      if(x<=1){ G2[Y][X]=G2[Y+1][X]=T_GATE; G2[Y][X+1]=G2[Y+1][X+1]=T_PATH; keyOf[x+","+y]=X+","+Y; key2[x+","+y]=X+","+(Y+1); }
      else if(x>=w-2){ G2[Y][X+1]=G2[Y+1][X+1]=T_GATE; G2[Y][X]=G2[Y+1][X]=T_PATH; keyOf[x+","+y]=(X+1)+","+Y; key2[x+","+y]=(X+1)+","+(Y+1); }
      else if(y<=1){ G2[Y][X]=G2[Y][X+1]=T_GATE; G2[Y+1][X]=G2[Y+1][X+1]=T_PATH; keyOf[x+","+y]=X+","+Y; key2[x+","+y]=(X+1)+","+Y; }
      else { G2[Y+1][X]=G2[Y+1][X+1]=T_GATE; G2[Y][X]=G2[Y][X+1]=T_PATH; keyOf[x+","+y]=X+","+(Y+1); key2[x+","+y]=(X+1)+","+(Y+1); }
    }
  }
  // 2) houses
  const seen=new Set(), isB=(x,y)=>x>=0&&y>=0&&x<w&&y<h && (g[y][x]===T_BLD||g[y][x]===T_DOOR);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    if(!isB(x,y) || seen.has(x+","+y)) continue;
    let x0=x, x1=x, y0=y, y1=y, door=null; const q=[[x,y]]; seen.add(x+","+y);
    while(q.length){ const [cx,cy]=q.pop();
      x0=Math.min(x0,cx); x1=Math.max(x1,cx); y0=Math.min(y0,cy); y1=Math.max(y1,cy);
      if(g[cy][cx]===T_DOOR) door=[cx,cy];
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const k=(cx+dx)+","+(cy+dy);
        if(isB(cx+dx,cy+dy) && !seen.has(k)){ seen.add(k); q.push([cx+dx,cy+dy]); } } }
    const bw=x1-x0+2, bh=Math.max(2,y1-y0+1), X0=door ? 2*door[0]-(door[0]-x0) : 2*x0, Y1=2*y1+1;
    for(let yy=Y1-bh+1;yy<=Y1;yy++) for(let xx=X0;xx<X0+bw;xx++) G2[yy][xx]=T_BLD;
    if(door){
      G2[Y1][2*door[0]]=T_DOOR; keyOf[door[0]+","+door[1]]=(2*door[0])+","+Y1;
      const ex=(a.exits||{})[door[0]+","+door[1]];
      if(ex && String(ex.to).startsWith("sifa")) G2[Y1][door[0]===x0 ? X0+bw : X0-1]=T_KAYIT;
    }
  }
  // 3) landmarks, and the sealed door inside the mound
  for(const l of (LANDMARKS[id]||[])){
    const X=2*l.x+(l.w===1 ? (l.flip?0:1) : Math.floor(l.w/2)), Y=2*(l.y+l.h)-l.h, fill=LAND_FILL[l.kind]||T_GRASS;
    for(let yy=2*l.y;yy<2*(l.y+l.h);yy++) for(let xx=2*l.x;xx<2*(l.x+l.w);xx++) G2[yy][xx]=fill;
    for(let yy=Y;yy<Y+l.h;yy++) for(let xx=X;xx<X+l.w;xx++) G2[yy][xx]=T_LAND;
    for(let dy=l.y;dy<l.y+l.h;dy++) for(let dx=l.x;dx<l.x+l.w;dx++) if(g[dy][dx]===T_SEAL){
      const sx=X+(dx-l.x), sy=Y+(dy-l.y); G2[sy][sx]=T_SEAL; keyOf[dx+","+dy]=sx+","+sy; }
    out.land.push(Object.assign({},l,{x:X,y:Y}));
  }
  // 4) exits (and their locks) move with their tiles
  for(const k in (a.exits||{})){
    const [x,y]=k.split(",").map(Number);
    out.exits[keyOf[k] || (x*2)+","+(y*2)]=Object.assign({},a.exits[k]);
    if(key2[k]) out.exits[key2[k]]=out.exits[keyOf[k]];          // the gate's second tile
  }
  out.safe=D2W(a.safe[0],a.safe[1]);
  if(a.start) out.start=D2W(a.start[0],a.start[1]);
  return out;
}
// the people of a village, from design tiles to world tiles (once)
function placeNpcs(id,a){
  for(const n of (NPCS[id]||[])){
    if(n.w) continue;
    n.w=true;
    if(n.id && n.id.startsWith("dolmus_") && a.bus){     // the driver keeps his place beside the bus; you get off beside him
      const sd=STOPS[id]||[n.x,n.y+1], nx=a.bus[0]+(n.x-a.busD[0]), ny=a.bus[1]+(n.y-a.busD[1]);
      a.stop=[nx+(sd[0]-n.x), ny+(sd[1]-n.y)]; n.x=nx; n.y=ny; continue;
    }
    const d=n.dir||"down";                               // stand at the edge of the block they face, so they still watch the whole road
    n.x=n.x*2+(d==="right"?1:0); n.y=n.y*2+(d==="down"?1:0);
    if(n.sight) n.sight*=2;
  }
}
// build (once) and return an area without entering it
function areaData(id){
  let a=AREA_CACHE[id];
  if(a) return a;
  a=AREAS[id].build(); applyFacilities(id,a);          // act2.js: village buildings, dolmuş stops
  const out=!AREAS[id].interior;
  if(out) a=bigMap(id,a);
  for(const k in a.exits){ const ex=a.exits[k];        // where an exit lands: design tiles of the target village → world tiles
    if(AREAS[ex.to] && !AREAS[ex.to].interior && !ex.w){ [ex.tx,ex.ty]=D2W(ex.tx,ex.ty); ex.w=true; } }
  if(out){ placeNpcs(id,a); if(typeof decorate==="function") decorate(id,a); }   // olay.js: more trees, houses, fences
  return AREA_CACHE[id]=a;
}
function loadArea(id){
  if(!AREAS[id]) id="bahce";
  const a=areaData(id);
  AREA=id; MAP=a.grid; EXITS=a.exits||{};
  MAPH=MAP.length; MAPW=MAP[0].length;
  if(!AREAS[id].interior) G.flags["v_"+id]=1;        // visited → shows on the map
  CLIM=CLIMATES[AREAS[id].climate]||CLIMATES.iliman;   // visual palette per köy
  for(const k in SIGN_TEXT) delete SIGN_TEXT[k];
  Object.assign(SIGN_TEXT, a.signs||{});
  return a;
}

const pressed=new Set();
let RUN=false;                               // Shift held: the villages are big now
document.addEventListener("keydown",e=>{ if(e.key==="Shift") RUN=true; });
document.addEventListener("keyup",e=>{ if(e.key==="Shift") RUN=false; });
window.addEventListener("blur",()=>{ RUN=false; });
const KEYMAP={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",
  w:"up",a:"left",s:"down",d:"right",W:"up",A:"left",S:"down",D:"right"};

function curDir(){
  for(const d of ["up","down","left","right"]) if(pressed.has(d)) return d;
  return null;
}
function walkable(x,y){
  return x>=0&&x<MAPW&&y>=0&&y<MAPH && !BLOCKED.has(MAP[y][x]) && !npcAt(x,y);
}
function tryStep(dir){
  const w=G.world; w.dir=dir;
  const [dx,dy]=DIRV[dir], nx=w.tx+dx, ny=w.ty+dy;
  if(!walkable(nx,ny)) return;                       // bump → just turn to face
  const ex=EXITS[nx+","+ny];
  if(ex && ex.lock && !flag(ex.lock.flag)){          // story-locked exit: explain instead of moving
    pressed.clear(); sfx("cancel");
    say({who:ex.lock.who||"", text:ex.lock.text}); return;
  }
  w.moving=true; w.t=0; w.fromX=w.tx; w.fromY=w.ty; w.toX=nx; w.toY=ny;
}
function goArea(ex){
  const from=AREA;
  loadArea(ex.to);
  const w=G.world;
  w.tx=ex.tx; w.ty=ex.ty; w.px=ex.tx*TILE; w.py=ex.ty*TILE;
  w.dir=ex.dir||w.dir; w.moving=false; w.t=0;
  w.fromX=w.tx; w.fromY=w.ty; w.toX=w.tx; w.toY=w.ty;
  w.encCD=4; w.stepsSince=0; w.lock=false;
  snapCam(w);                                 // no cross-map camera swoosh
  updateWorldHud(); saveGame(); show("world");
  if(!AREAS[ex.to].interior && !(AREAS[from]||{}).interior) toast(AREAS[ex.to].name);
  areaEntered();                              // npcs.js: story triggers for this area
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
  if(ex){ w.lock=true; doorSound(ex.to, AREA); flashTo(()=>goArea(ex)); return; }  // area transition (audio.js: a tone by where it leads)
  saveGame();
  if(pickupStep()) return;                    // olay.js: walked onto something lying on the ground
  if(!G.party.length) return;                 // no creature yet: nobody challenges, nothing jumps out
  if(spotCheck()) return;                     // walked into a trainer's line of sight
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
  const mx=MAPW*TILE-W, my=MAPH*TILE-H;       // ≤0 → the room is smaller than the stage: centre it
  return [mx<=0 ? mx/2 : Math.max(0,Math.min(mx,tx)), my<=0 ? my/2 : Math.max(0,Math.min(my,ty))];
}
function snapCam(w){ const [x,y]=camTarget(w); w.camX=x; w.camY=y; }
function updateWorld(dt){
  const w=G.world; if(!w) return;
  if(w.camX==null) snapCam(w);
  else { const [cx,cy]=camTarget(w), k=1-Math.exp(-dt*5);
         w.camX+=(cx-w.camX)*k; w.camY+=(cy-w.camY)*k; }
  updateFish(dt);                                    // yan.js: a line in the water keeps going through the cutscene lock
  if(w.lock || DLG.active || G.cut) return;
  const STEP = RUN ? 0.10 : TOUCH ? 0.135 : 0.16;    // seconds per tile: ~160 ms; 100 running (Shift, or the on-screen B held); a little brisker on touch
  const glide=()=>{ w.px=(w.fromX+(w.toX-w.fromX)*w.t)*TILE; w.py=(w.fromY+(w.toY-w.fromY)*w.t)*TILE; };
  if(w.moving){
    w.t += dt/STEP; w.walk=(w.walk||0)+dt/STEP;     // walk: tiles walked without stopping — the stride's phase (npcs.js drawActor)
    if(w.t>=1){
      const over=w.t-1;                              // what is left of this frame once the tile is reached
      w.moving=false; w.t=0;
      w.tx=w.toX; w.ty=w.toY; w.px=w.tx*TILE; w.py=w.ty*TILE;
      onStep();
      // Still walking? The next step starts in this same frame and takes the leftover time with it.
      // (It used to start a frame later, from zero: the player stood still for a frame at every tile.)
      if(!w.lock && !DLG.active && !G.cut && G.screen==="world"){
        const d=curDir(); if(d){ tryStep(d); if(w.moving){ w.t=Math.min(0.99,over); glide(); } } }
    } else glide();
  } else {
    const d=curDir();
    if(d){ tryStep(d); if(w.moving){ w.t=Math.min(0.99,dt/STEP); w.walk=w.t; glide(); } }   // and the first step starts moving at once
  }
}
// Talk to / read whatever is on the tile the player faces. All text goes
// through the dialogue box (story.js), which pauses movement while open.
function interact(){
  const w=G.world; if(!w) return;
  if(FISH.on){ fishPress(); return; }                // yan.js: the line is out — this press pulls it in
  if(w.moving||w.lock||DLG.active||G.cut) return;
  const [dx,dy]=DIRV[w.dir];
  const inb=(x,y)=>x>=0&&x<MAPW&&y>=0&&y<MAPH;
  let nx=w.tx+dx, ny=w.ty+dy;
  if(!inb(nx,ny)) return;
  if(MAP[ny][nx]===T_COUNTER && inb(nx+dx,ny+dy)){ nx+=dx; ny+=dy; }   // talk across a counter
  const n=npcAt(nx,ny);
  if(n){ talkTo(n); return; }
  const sp=SPOT_TALK[AREA+":"+nx+","+ny];
  if(sp){ sfx("select"); runScript(sp); return; }
  const tt=TILE_TALK[MAP[ny][nx]];
  if(tt){ sfx("select"); runScript(()=>tt(nx,ny)); return; }
  if(MAP[ny][nx]===T_SIGN){ sfx("select"); say({who:"Tabela", text:SIGN_TEXT[nx+","+ny] || "…"}); }
}
// Healer: full HP + status cure for the whole party, free. The village of the
// last healer you visited is where you wake up after a lost battle.
async function useHealer(who){
  who=who||"Şifacı";
  const home=AREAS[AREA].parent||AREA;
  if(G.flags.respawn!==home || G.flags.rsp){ G.flags.respawn=home; delete G.flags.rsp; saveGame(); }   // the healer is where you wake up now
  if(!G.party.length){
    await say({who, text:"Yoldaşın olunca gel; onu burada dinlendiririz."});
    return;
  }
  const hurt=G.party.some(id=>{ const r=G.roster[id]; return r && (r.hp!=null || r.st); });
  if(!hurt){
    await say({who, text:"Takımın zaten turp gibi. Yine de iyi şanslar!"});
    return;
  }
  await say({who, text:"Yaratıkların yorulmuş. Dur, şöyle bir el atayım…"});
  for(const id of G.party){
    const r=G.roster[id]; if(!r) continue;
    delete r.hp;                              // absent → restored at full HP
    r.st=null;                                // cure non-volatile status
  }
  jingle("heal"); saveGame(); updateWorldHud();
  await say({who, text:"Oldu bu iş! Tüm takımının canı ve durumu yenilendi. ✨"});
}

/* --- ground details ---
   drawTile paints grass and its flora (tall grass, flowers, snow) and hands
   interior tiles to drawIndoor. Paths, water, trees, rocks, buildings and
   landmarks — and drawWorld itself — live in scenery.js. */
function drawTile(t,sx,sy,gx,gy,noBase){
  if(t>=T_FLOOR){ drawIndoor(t,sx,sy,gx,gy); return; }
  if(!noBase) grassBase(sx,sy,gx,gy);             // scenery.js (noBase: the ground cache has painted it already)
  if(t===T_TALL){
    const sw=Math.sin(CLOCK*2.3+gx*1.7+gy*0.9);      // per-tile rustle phase (tips only)
    for(let i=0;i<7;i++){ const bx=sx+2+(i%4)*9.6+(i>3?4.5:0), by=sy+14+(i>3?15:0);   // curved blades in two tones
      const tip=sw*(1.6+(i%3)*0.5);
      ctx.fillStyle=i%2 ? CLIM.tall : tint(CLIM.tall,20);
      ctx.beginPath(); ctx.moveTo(bx,by+8); ctx.quadraticCurveTo(bx+1+tip*0.4,by,bx+4+tip,by-7);
      ctx.quadraticCurveTo(bx+5.5+tip*0.4,by+1,bx+7.5,by+8); ctx.closePath(); ctx.fill(); }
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
      for(const [fx,fy,fc] of [[12,14,"#ff6b6b"],[27,18,"#f3d23a"],[18,28,"#b07bff"]]){     // five petals on a stem that nods
        const nod=Math.sin(CLOCK*1.6+gx*2+fx)*0.9, px=sx+fx+nod, py=sy+fy;
        ctx.strokeStyle="#2f6b34"; ctx.lineWidth=1.7; ctx.lineCap="round";
        ctx.beginPath(); ctx.moveTo(sx+fx,py+9); ctx.quadraticCurveTo(sx+fx+nod*0.4,py+4,px,py); ctx.stroke();
        ctx.fillStyle="#3f8a3a"; ctx.beginPath(); ctx.ellipse(sx+fx+2.6,py+6,2.6,1.2,-0.5,0,7); ctx.fill();
        ctx.fillStyle=fc; for(let k=0;k<5;k++){ const an=k*1.2566+0.3; ctx.beginPath(); ctx.arc(px+Math.cos(an)*2.5,py+Math.sin(an)*2.5,2,0,7); ctx.fill(); }
        ctx.fillStyle="#fff3b0"; ctx.beginPath(); ctx.arc(px,py,1.5,0,7); ctx.fill(); }
    }
  } else if(t===T_SNOW){                                       // yer yer kar (yürünür)
    ctx.fillStyle="#e8f1f9"; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle="rgba(255,255,255,.72)"; roundRect(sx+3,sy+3,TILE-6,TILE-6,7); ctx.fill();
    ctx.fillStyle="rgba(150,180,205,.45)";
    ctx.beginPath(); ctx.arc(sx+12,sy+27,2,0,7); ctx.arc(sx+29,sy+12,1.7,0,7); ctx.fill();
  }
}
// Interior tiles (floor, walls, furniture) — drawn from the room's indoor
// climate (CLIMATES.ic: wood; CLIMATES.saray: stone).
// What kind of room this is, from the area's id: a home (usta), a healer's (sifa), a shop (dukkan),
// a guardian's hall (bekci), the palace (saray) or the caravanserai courtyard (arena).
const roomKind=()=> AREA==="saray" ? "saray" : AREA==="arena" ? "arena" : AREA.startsWith("sifa") ? "sifa"
                  : AREA.startsWith("dukkan") ? "dukkan" : AREA.startsWith("bekci") ? "bekci" : "usta";
const wallWindow=gx=> gx%4===2;                     // which columns of the far wall have a window
// What hangs on the far wall of a room, column by column: windows, lamps, and things that say whose room it is.
function wallDecor(k,sx,sy,gx){
  const cx=sx+TILE/2, night=NIGHT>0.05, slot=gx%4;
  if(wallWindow(gx)){                                // a window: the sky outside, curtains drawn back
    ctx.fillStyle="#5e4530"; roundRect(cx-10.5,sy+11.5,21,20,2.5); ctx.fill();
    ctx.fillStyle=night ? "#1c2a48" : "#8fc4ea"; ctx.fillRect(cx-8.5,sy+13.5,17,16);
    if(night){ ctx.fillStyle="#fff"; ctx.fillRect(cx-5,sy+17,1.3,1.3); ctx.fillRect(cx+4,sy+15.5,1.3,1.3); ctx.fillRect(cx+1.5,sy+23,1.1,1.1); }
    else { ctx.fillStyle="rgba(255,255,255,.85)"; ctx.beginPath(); ctx.ellipse(cx+2.5,sy+19,4.6,2.2,0,0,7); ctx.fill();
      ctx.fillStyle="#7fae5a"; ctx.fillRect(cx-8.5,sy+25.5,17,4); }
    ctx.fillStyle = k==="sifa" ? "#e6f1e6" : k==="bekci" ? "#b8324a" : "#f3e2c8";
    ctx.beginPath(); ctx.moveTo(cx-8.5,sy+13.5); ctx.quadraticCurveTo(cx-2.5,sy+17.5,cx-8.5,sy+28); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx+8.5,sy+13.5); ctx.quadraticCurveTo(cx+2.5,sy+17.5,cx+8.5,sy+28); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#5e4530"; ctx.fillRect(cx-0.8,sy+13.5,1.6,16); ctx.fillRect(cx-8.5,sy+20.6,17,1.5);
    ctx.fillStyle="#cfc5ae"; ctx.fillRect(cx-12,sy+30.5,24,2.4);
    return;
  }
  if(slot===0){                                      // an oil lamp on a bracket
    const fl=Math.sin(CLOCK*9+gx)*0.6;
    ctx.save(); ctx.globalAlpha=0.16+NIGHT*0.2; ctx.fillStyle="#ffcb6b"; ctx.beginPath(); ctx.arc(cx,sy+17,15,0,7); ctx.fill(); ctx.restore();
    ctx.fillStyle="#2c2a2e"; ctx.fillRect(cx-4.5,sy+25.5,9,1.6); ctx.fillRect(cx-0.8,sy+22.5,1.6,3.2);
    ctx.fillStyle="#d9b24a"; roundRect(cx-3.2,sy+17.5,6.4,6,2); ctx.fill();
    ctx.fillStyle="#ffcf6a"; ctx.beginPath(); ctx.ellipse(cx,sy+15.2-fl*0.3,1.7,3+fl,0,0,7); ctx.fill();
    return;
  }
  if(k==="sifa"){
    if(slot===1){ ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(sx+6,sy+13.5); ctx.lineTo(sx+34,sy+13.5); ctx.stroke();   // herbs hung up to dry
      for(const [hx,c] of [[10,"#4f8a45"],[20,"#7a9a4a"],[30,"#8a6fb0"]]){ ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(sx+hx,sy+14);
        ctx.lineTo(sx+hx-4,sy+27); ctx.quadraticCurveTo(sx+hx,sy+30,sx+hx+4,sy+27); ctx.closePath(); ctx.fill(); } }
    else { ctx.fillStyle="#fff"; roundRect(cx-8,sy+13.5,16,16,3.5); ctx.fill();                                                                // the healer's cross
      ctx.fillStyle="#f3a23a"; ctx.fillRect(cx-1.8,sy+16.5,3.6,10); ctx.fillRect(cx-5,sy+19.7,10,3.6); }
  } else if(k==="dukkan"){
    if(slot===1){ for(const [hx,c] of [[11,"#c0392b"],[20,"#e8dcc0"],[29,"#c0392b"]]){                                                           // strings of peppers and garlic
        ctx.strokeStyle="#5e4530"; ctx.lineWidth=0.9; ctx.beginPath(); ctx.moveTo(sx+hx,sy+12); ctx.lineTo(sx+hx,sy+29); ctx.stroke();
        ctx.fillStyle=c; for(let i=0;i<5;i++){ ctx.beginPath(); ctx.arc(sx+hx+(i%2?1.2:-1.2),sy+15+i*3.3,1.9,0,7); ctx.fill(); } } }
    else { ctx.fillStyle="#6b4a2a"; roundRect(cx-11,sy+13,22,17,2.5); ctx.fill(); ctx.fillStyle="#2f3a34"; ctx.fillRect(cx-9,sy+15,18,13);        // a slate with the day's prices
      ctx.fillStyle="rgba(255,255,255,.75)"; for(const [ly,lw] of [[17.5,12],[21,9],[24.5,13]]) ctx.fillRect(cx-7,sy+ly,lw,1.2); }
  } else if(k==="bekci"){
    const col=TYPE_COLOR[HALL_TYPE[AREAS[AREA].parent]]||TYPE_COLOR.Su;
    if(slot===1){ ctx.fillStyle="#5e4530"; ctx.fillRect(sx+8,sy+11.5,24,1.8);                                                                   // the seal's banner
      ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(sx+10,sy+13); ctx.lineTo(sx+30,sy+13); ctx.lineTo(sx+30,sy+27); ctx.lineTo(sx+20,sy+31); ctx.lineTo(sx+10,sy+27); ctx.closePath(); ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.85)"; ctx.beginPath(); ctx.moveTo(cx,sy+16.5); ctx.lineTo(cx+4,sy+21); ctx.lineTo(cx,sy+25.5); ctx.lineTo(cx-4,sy+21); ctx.closePath(); ctx.fill(); }
    else { ctx.strokeStyle="#6b4a2a"; ctx.lineWidth=1.8; ctx.lineCap="round"; ctx.beginPath();                                                   // crossed spears behind a shield
      ctx.moveTo(sx+8,sy+31); ctx.lineTo(sx+31,sy+12); ctx.moveTo(sx+32,sy+31); ctx.lineTo(sx+9,sy+12); ctx.stroke();
      ctx.fillStyle="#9aa6b8"; ctx.beginPath(); ctx.arc(cx,sy+21.5,7.5,0,7); ctx.fill();
      ctx.fillStyle=col; ctx.beginPath(); ctx.arc(cx,sy+21.5,4.6,0,7); ctx.fill(); ctx.fillStyle="#e9e2ff"; ctx.beginPath(); ctx.arc(cx,sy+21.5,1.6,0,7); ctx.fill(); }
  } else {
    if(slot===1){ ctx.fillStyle="#a12f3a"; ctx.fillRect(sx+9,sy+12.5,22,18);                                                                    // a small kilim on the wall
      ctx.fillStyle="#e8c66a"; ctx.fillRect(sx+9,sy+15,22,1.4); ctx.fillRect(sx+9,sy+26.6,22,1.4);
      ctx.fillStyle="#2f4a7a"; ctx.beginPath(); ctx.moveTo(cx,sy+17.5); ctx.lineTo(cx+5.5,sy+21.5); ctx.lineTo(cx,sy+25.5); ctx.lineTo(cx-5.5,sy+21.5); ctx.closePath(); ctx.fill(); }
    else { ctx.fillStyle="#b8742e"; ctx.beginPath(); ctx.arc(cx,sy+21,8.5,0,7); ctx.fill();                                                      // a beaten copper tray
      ctx.strokeStyle="#e8b25a"; ctx.lineWidth=1; ctx.beginPath(); ctx.arc(cx,sy+21,6,0,7); ctx.stroke(); ctx.beginPath(); ctx.arc(cx,sy+21,2.6,0,7); ctx.stroke();
      ctx.fillStyle="rgba(255,255,255,.3)"; ctx.beginPath(); ctx.ellipse(cx-3,sy+17.5,3,1.5,-0.6,0,7); ctx.fill(); }
  }
}
function drawIndoor(t,sx,sy,gx,gy){
  const C=CLIM.indoor ? CLIM : CLIMATES.ic, k=roomKind(), stone=k==="saray"||k==="arena"||k==="bekci";
  if(t===T_WALL){
    ctx.fillStyle=C.wallTop; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle="rgba(255,255,255,.06)"; ctx.fillRect(sx,sy,TILE,2);
    if(gy===0 || (gy<MAPH-1 && tileAt(gx,gy+1)!==T_WALL)){   // the wall you face, or a pillar: show its front
      ctx.fillStyle=C.wall; ctx.fillRect(sx,sy+10,TILE,TILE-10);
      if(stone){                                             // dressed stone in courses
        ctx.strokeStyle="rgba(0,0,0,.16)"; ctx.lineWidth=1; ctx.beginPath();
        for(let r=0;r<3;r++){ const yy=sy+19.5+r*10; ctx.moveTo(sx,yy); ctx.lineTo(sx+TILE,yy);
          const xx=sx+((r+gx)%2 ? 12 : 28); ctx.moveTo(xx,yy-9.5); ctx.lineTo(xx,yy); }
        ctx.stroke();
      } else {                                               // plaster above a wooden wainscot
        ctx.fillStyle="rgba(255,255,255,.07)"; ctx.fillRect(sx,sy+10,TILE,3);
        ctx.fillStyle="rgba(70,42,20,.38)"; ctx.fillRect(sx,sy+TILE-9,TILE,9);
        ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(sx,sy+TILE-10,TILE,1.4);
        ctx.fillStyle="rgba(0,0,0,.14)"; for(const px of [9,19.5,30]) ctx.fillRect(sx+px,sy+TILE-8.5,1,8.5);
      }
      ctx.fillStyle="rgba(0,0,0,.22)"; ctx.fillRect(sx,sy+TILE-4,TILE,4);
      if(C.torch && gy===0 && gx%3===0 && gx>0 && gx<MAPW-1){   // a torch on the far wall
        const fl=Math.sin(CLOCK*11+gx*2)*1.3, cx=sx+TILE/2;
        const g=ctx.createRadialGradient(cx,sy+18,2,cx,sy+18,34);
        g.addColorStop(0,"rgba(255,190,110,.5)"); g.addColorStop(1,"rgba(255,160,80,0)");
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,sy+18,34,0,7); ctx.fill();
        ctx.fillStyle="#3a2c20"; ctx.fillRect(cx-1.5,sy+20,3,11);
        ctx.fillStyle="#ff9a3a"; ctx.beginPath(); ctx.ellipse(cx,sy+16-fl*0.4,3.6,6+fl,0,0,7); ctx.fill();
        ctx.fillStyle="#ffe08a"; ctx.beginPath(); ctx.ellipse(cx,sy+18,1.8,3.2,0,0,7); ctx.fill();
      } else if(!C.torch && k!=="arena" && gy===0 && gx>0 && gx<MAPW-1) wallDecor(k,sx,sy,gx);
    }
    return;
  }
  // ----- floor -----
  const h=hash2(gx*3+2,gy*5+1);
  if(k==="sifa"){                                    // pale tiles in a healer's
    ctx.fillStyle=((gx+gy)&1) ? "#dcd7c8" : "#cfcab8"; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle="rgba(0,0,0,.08)"; ctx.fillRect(sx,sy+TILE-1,TILE,1); ctx.fillRect(sx+TILE-1,sy,1,TILE);
    ctx.fillStyle="rgba(255,255,255,.2)"; ctx.fillRect(sx+1,sy+1,TILE-3,1.4);
  } else if(stone){                                  // stone slabs
    ctx.fillStyle=((gx+gy)&1)?C.floorA:C.floorB; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle="rgba(0,0,0,.12)"; ctx.fillRect(sx,sy+TILE-1,TILE,1); ctx.fillRect(sx+TILE-1,sy,1,TILE);
    if(h>0.9){ const m=h>0.95?-1:1, x0=sx+20-m*8;      // a crack in a slab here and there
      ctx.strokeStyle="rgba(0,0,0,.14)"; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x0,sy+5); ctx.lineTo(x0+m*7,sy+15); ctx.lineTo(x0+m*3,sy+23); ctx.lineTo(x0+m*9,sy+33); ctx.stroke(); }
  } else {                                           // floor boards: staggered ends, grain, the odd knot
    ctx.fillStyle=(gy&1)?C.floorA:C.floorB; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle="rgba(0,0,0,.10)"; ctx.fillRect(sx,sy+TILE-1,TILE,1); ctx.fillRect(sx,sy+19.5,TILE,1);
    ctx.fillRect(sx+((gy&1)?12:28),sy,1,20); ctx.fillRect(sx+((gy&1)?30:8),sy+20,1,20);
    ctx.fillStyle="rgba(255,255,255,.06)"; ctx.fillRect(sx,sy+1,TILE,1.2); ctx.fillRect(sx,sy+21,TILE,1.2);
    ctx.fillStyle="rgba(60,34,14,.14)"; ctx.fillRect(sx+4+h*18,sy+8,13,0.9); ctx.fillRect(sx+22-h*14,sy+30,11,0.9);
    if(h>0.82){ ctx.beginPath(); ctx.ellipse(sx+10+h*18,sy+12,2.2,1.3,0,0,7); ctx.fill(); }
  }
  if(gy===1){ ctx.fillStyle="rgba(0,0,0,.13)"; ctx.fillRect(sx,sy,TILE,5); }           // the far wall's shadow
  if(!C.torch && k!=="arena" && (gy===1||gy===2) && wallWindow(gx) && NIGHT<0.5){       // daylight falling in through a window
    ctx.fillStyle=`rgba(255,240,190,${(0.17*(1-NIGHT*2)).toFixed(3)})`; ctx.beginPath();
    if(gy===1){ ctx.moveTo(sx+9,sy+3); ctx.lineTo(sx+31,sy+3); ctx.lineTo(sx+36,sy+TILE); ctx.lineTo(sx+4,sy+TILE); }
    else { ctx.moveTo(sx+4,sy); ctx.lineTo(sx+36,sy); ctx.lineTo(sx+39.5,sy+24); ctx.lineTo(sx+0.5,sy+24); }
    ctx.closePath(); ctx.fill();
  }
  // ----- what stands on it -----
  if(t===T_MAT){                                   // way out: daylight in the doorway, a mat, an arrow
    ctx.fillStyle="#3a2618"; ctx.fillRect(sx,sy,4,TILE); ctx.fillRect(sx+TILE-4,sy,4,TILE);
    ctx.fillStyle=`rgba(255,240,190,${(0.2*(1-NIGHT)).toFixed(3)})`; ctx.fillRect(sx+4,sy,TILE-8,TILE);
    ctx.fillStyle="#b8452f"; roundRect(sx+6,sy+8,TILE-12,TILE-13,4); ctx.fill();
    ctx.fillStyle="#8a2f22"; ctx.fillRect(sx+6,sy+12,TILE-12,1.6); ctx.fillRect(sx+6,sy+29,TILE-12,1.6);
    ctx.fillStyle="#f3d7a0"; ctx.beginPath();
    ctx.moveTo(sx+TILE/2,sy+27.5); ctx.lineTo(sx+14,sy+16.5); ctx.lineTo(sx+26,sy+16.5); ctx.closePath(); ctx.fill();
  } else if(t===T_RUG){                            // kilim: one pattern across the tiles, a border only round its edge
    const R=(dx,dy)=>tileAt(gx+dx,gy+dy)===T_RUG, n=R(0,-1), s=R(0,1), we=R(-1,0), ea=R(1,0), m=TILE/2;
    ctx.fillStyle="#a12f3a"; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.save(); ctx.beginPath(); ctx.rect(sx,sy,TILE,TILE); ctx.clip();                  // small diamonds where four tiles meet
    ctx.fillStyle="#7a1f2a"; for(const [qx,qy] of [[0,0],[TILE,0],[0,TILE],[TILE,TILE]]){ ctx.beginPath(); ctx.moveTo(sx+qx,sy+qy-7); ctx.lineTo(sx+qx+7,sy+qy); ctx.lineTo(sx+qx,sy+qy+7); ctx.lineTo(sx+qx-7,sy+qy); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.fillStyle="#2f4a7a"; ctx.beginPath(); ctx.moveTo(sx+m,sy+8); ctx.lineTo(sx+TILE-9,sy+m); ctx.lineTo(sx+m,sy+TILE-8); ctx.lineTo(sx+9,sy+m); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#e8c66a"; ctx.beginPath(); ctx.moveTo(sx+m,sy+14); ctx.lineTo(sx+m+6,sy+m); ctx.lineTo(sx+m,sy+TILE-14); ctx.lineTo(sx+m-6,sy+m); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#a12f3a"; ctx.fillRect(sx+m-1.5,sy+m-1.5,3,3);
    ctx.fillStyle="#5a1820"; if(!n) ctx.fillRect(sx,sy,TILE,3); if(!s) ctx.fillRect(sx,sy+TILE-3,TILE,3); if(!we) ctx.fillRect(sx,sy,3,TILE); if(!ea) ctx.fillRect(sx+TILE-3,sy,3,TILE);
    ctx.fillStyle="#e8c66a"; if(!n) ctx.fillRect(sx+(we?0:3),sy+3,TILE-(we?0:3)-(ea?0:3),1.6); if(!s) ctx.fillRect(sx+(we?0:3),sy+TILE-4.6,TILE-(we?0:3)-(ea?0:3),1.6);
    if(!we) ctx.fillRect(sx+3,sy+(n?0:3),1.6,TILE-(n?0:3)-(s?0:3)); if(!ea) ctx.fillRect(sx+TILE-4.6,sy+(n?0:3),1.6,TILE-(n?0:3)-(s?0:3));
    ctx.fillStyle="#f3e6c4";                                                             // fringe on its short ends
    if(!n) for(let i=0;i<8;i++) ctx.fillRect(sx+2+i*5,sy,1.3,2.4);
    if(!s) for(let i=0;i<8;i++) ctx.fillRect(sx+2+i*5,sy+TILE-2.4,1.3,2.4);
  } else if(t===T_TABLE){                          // a table laid for tea
    ctx.fillStyle="rgba(0,0,0,.18)"; roundRect(sx+5,sy+12,TILE-10,TILE-13,5); ctx.fill();
    ctx.fillStyle="#5e3f26"; ctx.fillRect(sx+6,sy+26,4,11); ctx.fillRect(sx+TILE-10,sy+26,4,11);       // legs
    ctx.fillStyle="#6b4428"; roundRect(sx+3,sy+9,TILE-6,TILE-18,5); ctx.fill();                        // the top's edge
    ctx.fillStyle="#8a5e38"; roundRect(sx+3,sy+6,TILE-6,TILE-19,5); ctx.fill();                        // and the top
    ctx.fillStyle="#f3e6c4"; ctx.fillRect(sx+13,sy+6,14,TILE-19);                                      // a runner
    ctx.fillStyle="#b8324a"; ctx.fillRect(sx+13,sy+9,14,1.4); ctx.fillRect(sx+13,sy+22.5,14,1.4);
    ctx.fillStyle="#b8742e"; ctx.beginPath(); ctx.ellipse(sx+20,sy+16,6.5,4.4,0,0,7); ctx.fill();      // a copper tray, two glasses of tea
    for(const tx of [17.3,22.7]){ ctx.fillStyle="rgba(255,255,255,.75)"; ctx.fillRect(sx+tx-1.4,sy+12.6,2.8,4.4);
      ctx.fillStyle="#a8321e"; ctx.fillRect(sx+tx-1.1,sy+13.6,2.2,3.1); }
    ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.arc(sx+8.5,sy+13,3,0,7); ctx.arc(sx+31,sy+19,3,0,7); ctx.fill();   // apricots
    ctx.fillStyle="rgba(255,255,255,.4)"; ctx.beginPath(); ctx.arc(sx+7.6,sy+12,1,0,7); ctx.arc(sx+30.1,sy+18,1,0,7); ctx.fill();
  } else if(t===T_SHELF){                          // shelves: what is on them says whose room it is
    ctx.fillStyle="#4a3220"; ctx.fillRect(sx+2,sy+1,TILE-4,TILE-4);
    ctx.fillStyle="#34231a"; ctx.fillRect(sx+4,sy+3,TILE-8,14); ctx.fillRect(sx+4,sy+20,TILE-8,14);
    ctx.fillStyle="#8a6038"; ctx.fillRect(sx+2,sy+16.5,TILE-4,3); ctx.fillRect(sx+2,sy+33.5,TILE-4,3); ctx.fillRect(sx+2,sy,TILE-4,2.4);
    ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(sx+2,sy,TILE-4,1); ctx.fillRect(sx+2,sy+16.5,TILE-4,1);
    const jar=(jx,jy,jc)=>{ ctx.fillStyle=jc; roundRect(sx+jx-3.6,sy+jy-4,7.2,9.4,2.6); ctx.fill();
      ctx.fillStyle="#e8dcc0"; ctx.fillRect(sx+jx-2.6,sy+jy-5.6,5.2,2.2); ctx.fillStyle="rgba(255,255,255,.3)"; ctx.fillRect(sx+jx-2.4,sy+jy-2.6,1.2,5); };
    const bottle=(jx,jy,jc)=>{ ctx.fillStyle=jc; roundRect(sx+jx-2.8,sy+jy-2.5,5.6,8,2); ctx.fill(); ctx.fillRect(sx+jx-1.1,sy+jy-6,2.2,4);
      ctx.fillStyle="#8a6038"; ctx.fillRect(sx+jx-1.3,sy+jy-7.4,2.6,1.8); ctx.fillStyle="rgba(255,255,255,.35)"; ctx.fillRect(sx+jx-1.8,sy+jy-1,1,4.6); };
    if(k==="sifa"){ bottle(10,11,"#4ea8ff"); bottle(18,11,"#6be07a"); bottle(26,11,"#c98a4b"); bottle(33,11,"#b07bff");
      ctx.fillStyle="#4f8a45"; ctx.beginPath(); ctx.ellipse(sx+12,sy+29,6,3.6,0,0,7); ctx.fill(); jar(25,28,"#e8dcc0"); jar(33,28,"#f3d23a"); }
    else if(k==="dukkan"){ jar(9,11,"#f3a23a"); jar(18,11,"#b8452f"); jar(27,11,"#f3d23a");
      ctx.fillStyle="#c9b48a"; roundRect(sx+5,sy+23,12,10.5,3); ctx.fill(); ctx.fillStyle="#a8946c"; ctx.fillRect(sx+9,sy+22,4,2.4);      // a sack
      ctx.fillStyle="#7fb04a"; ctx.beginPath(); ctx.arc(sx+23,sy+29.5,3.6,0,7); ctx.arc(sx+30,sy+29.5,3.6,0,7); ctx.fill(); }
    else { jar(9,11,"#f3a23a"); jar(18,11,"#c98a4b"); jar(27,11,"#b8452f");
      for(const [bx,bc,bh] of [[6,"#2f4a7a",11],[10.5,"#b8324a",9.5],[15,"#3f8a5a",11],[19.5,"#c9862e",8.5]]){ ctx.fillStyle=bc; ctx.fillRect(sx+bx,sy+33.5-bh,3.8,bh); }   // books
      jar(30,28,"#4ea8ff"); }
  } else if(t===T_BED){                            // a bed: headboard, pillow, a quilt in diamonds
    const q = k==="sifa" ? "#6fae8a" : "#b8452f", q2 = k==="sifa" ? "#e6f1e6" : "#f3d7a0";
    ctx.fillStyle="rgba(0,0,0,.18)"; roundRect(sx+4,sy+6,TILE-6,TILE-6,5); ctx.fill();
    ctx.fillStyle="#5e3f26"; roundRect(sx+3,sy+1,TILE-6,TILE-3,5); ctx.fill();
    ctx.fillStyle="#7a5232"; roundRect(sx+3,sy+1,TILE-6,8,4); ctx.fill();
    ctx.fillStyle="#f4f1e8"; roundRect(sx+5.5,sy+7,TILE-11,TILE-12,3.5); ctx.fill();
    ctx.fillStyle="#fff"; roundRect(sx+9,sy+8.5,TILE-18,8,3.5); ctx.fill();                            // pillow
    ctx.fillStyle="rgba(0,0,0,.08)"; ctx.fillRect(sx+11,sy+14.5,TILE-22,1.2);
    ctx.fillStyle=q; roundRect(sx+5.5,sy+18.5,TILE-11,TILE-23.5,3.5); ctx.fill();                      // quilt
    ctx.fillStyle=q2; ctx.fillRect(sx+5.5,sy+18.5,TILE-11,2.4);
    for(const dx of [11,20,29]){ ctx.beginPath(); ctx.moveTo(sx+dx,sy+24); ctx.lineTo(sx+dx+3.4,sy+28); ctx.lineTo(sx+dx,sy+32); ctx.lineTo(sx+dx-3.4,sy+28); ctx.closePath(); ctx.fill(); }
  } else if(t===T_COUNTER){                        // a counter: panelled front, and on it the tools of the trade
    ctx.fillStyle="#5e3f26"; ctx.fillRect(sx,sy+8,TILE,TILE-10);
    ctx.fillStyle="rgba(0,0,0,.2)"; for(const px of [0,13,26.5]) ctx.fillRect(sx+px,sy+17,1,TILE-19);
    ctx.fillStyle="rgba(255,255,255,.08)"; for(const px of [2.5,15.5,29]) ctx.fillRect(sx+px,sy+19,8.5,TILE-24);
    ctx.fillStyle="#8a6038"; ctx.fillRect(sx,sy+4,TILE,12);
    ctx.fillStyle="rgba(255,255,255,.14)"; ctx.fillRect(sx,sy+4,TILE,2.6);
    ctx.fillStyle="rgba(0,0,0,.25)"; ctx.fillRect(sx,sy+15.4,TILE,1.4);
    const cx=sx+TILE/2, it=gx%3;
    if(k==="sifa"){
      if(it===0){ ctx.fillStyle="#bdb3a0"; ctx.beginPath(); ctx.moveTo(cx-6,sy+5); ctx.lineTo(cx+6,sy+5); ctx.lineTo(cx+4,sy+12); ctx.lineTo(cx-4,sy+12); ctx.closePath(); ctx.fill();   // mortar and pestle
        ctx.strokeStyle="#8a7d66"; ctx.lineWidth=2; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(cx+1,sy+7); ctx.lineTo(cx+7,sy-1); ctx.stroke(); }
      else if(it===1){ for(const [bx,bc] of [[-7,"#4ea8ff"],[0,"#6be07a"],[7,"#f3a23a"]]){ ctx.fillStyle=bc; roundRect(cx+bx-2.6,sy+4,5.2,8,2); ctx.fill(); ctx.fillRect(cx+bx-1,sy+0.5,2,4); ctx.fillStyle="#8a6038"; ctx.fillRect(cx+bx-1.2,sy-0.8,2.4,1.7); } }
      else { ctx.fillStyle="#f4f1e8"; ctx.beginPath(); ctx.moveTo(cx-9,sy+5); ctx.lineTo(cx,sy+6.5); ctx.lineTo(cx+9,sy+5); ctx.lineTo(cx+9,sy+12); ctx.lineTo(cx,sy+13.5); ctx.lineTo(cx-9,sy+12); ctx.closePath(); ctx.fill();   // an open book of remedies
        ctx.fillStyle="rgba(0,0,0,.25)"; ctx.fillRect(cx-0.5,sy+6.5,1,7); for(const ly of [7.5,9.5,11.5]){ ctx.fillRect(cx-7.5,sy+ly-0.8,5.5,0.8); ctx.fillRect(cx+2,sy+ly-0.8,5.5,0.8); } }
    } else {
      if(it===0){ ctx.strokeStyle="#2c2a2e"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.moveTo(cx,sy+12); ctx.lineTo(cx,sy+1.5); ctx.moveTo(cx-9,sy+3); ctx.lineTo(cx+9,sy+3);   // a pair of scales
        ctx.moveTo(cx-9,sy+3); ctx.lineTo(cx-9,sy+7); ctx.moveTo(cx+9,sy+3); ctx.lineTo(cx+9,sy+7); ctx.stroke();
        ctx.fillStyle="#d9b24a"; ctx.beginPath(); ctx.ellipse(cx-9,sy+8,4.6,1.8,0,0,7); ctx.ellipse(cx+9,sy+8,4.6,1.8,0,0,7); ctx.fill();
        ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.arc(cx-9.6,sy+6.4,1.9,0,7); ctx.fill(); ctx.fillStyle="#2c2a2e"; ctx.fillRect(cx-4,sy+11.5,8,1.6); }
      else if(it===1){ ctx.fillStyle="rgba(210,235,245,.75)"; roundRect(cx-5.5,sy+1,11,11.5,3.5); ctx.fill(); ctx.fillStyle="#8a6038"; ctx.fillRect(cx-4,sy-0.6,8,2.4);   // a jar of sweets
        for(const [dx,dy,dc] of [[-2.5,5,"#e0532f"],[2,4.5,"#f3d23a"],[-0.5,8.5,"#6be07a"],[2.8,9,"#b07bff"],[-3,9.5,"#4ea8ff"]]){ ctx.fillStyle=dc; ctx.beginPath(); ctx.arc(cx+dx,sy+dy,1.6,0,7); ctx.fill(); } }
      else { ctx.fillStyle="#b08a54"; ctx.beginPath(); ctx.moveTo(cx-9,sy+5.5); ctx.lineTo(cx+9,sy+5.5); ctx.lineTo(cx+7,sy+12.5); ctx.lineTo(cx-7,sy+12.5); ctx.closePath(); ctx.fill();   // a basket of bread
        ctx.fillStyle="#d9a35a"; ctx.beginPath(); ctx.ellipse(cx-3,sy+4.6,5,2.8,-0.2,0,7); ctx.ellipse(cx+3.5,sy+4.2,5,2.8,0.2,0,7); ctx.fill(); }
    }
  } else if(t===T_ALTAR){                          // the altar: five sockets, lit once the seals are back
    const lit=flag("ending");
    if(lit){ const g=ctx.createRadialGradient(sx+TILE/2,sy+12,2,sx+TILE/2,sy+12,46);
      g.addColorStop(0,`rgba(214,190,255,${0.55+Math.sin(CLOCK*2)*0.12})`); g.addColorStop(1,"rgba(176,123,255,0)");
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(sx+TILE/2,sy+12,46,0,7); ctx.fill(); }
    ctx.fillStyle="rgba(0,0,0,.25)"; roundRect(sx+1,sy+12,TILE-2,TILE-12,4); ctx.fill();
    ctx.fillStyle="#a89c86"; roundRect(sx+1,sy+8,TILE-2,TILE-12,4); ctx.fill();    // the block
    ctx.fillStyle="#cfc5ae"; roundRect(sx+1,sy+4,TILE-2,13,4); ctx.fill();         // its top
    ctx.fillStyle="rgba(0,0,0,.14)"; ctx.fillRect(sx+6,sy+22,TILE-12,2); ctx.fillRect(sx+10,sy+28,TILE-20,2);
    SEAL_TYPES.forEach((ty,i)=>{ ctx.fillStyle=lit ? TYPE_COLOR[ty] : "#6e6452";
      ctx.beginPath(); ctx.arc(sx+8+i*6,sy+10.5,2.3,0,7); ctx.fill(); });
  }
}
// People (the player and NPCs) are drawn by drawAvatar in people.js.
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
function placePlayer(tx,ty,dir){
  G.world={ tx,ty, px:tx*TILE,py:ty*TILE, dir:dir||"down",
            moving:false,t:0, fromX:tx,fromY:ty,toX:tx,toY:ty,
            encCD:3, stepsSince:0, lock:false };
}
function enterWorld(spawn){
  if(spawn || !G.world){
    // respawn: at the save stone used last, or in front of the last healer visited (Battalgazi until then)
    const a=loadArea(AREAS[G.flags.respawn] ? G.flags.respawn : "bahce"), r=G.flags.rsp;
    const ok=Array.isArray(r) && walkable(r[0],r[1]);
    placePlayer(ok ? r[0] : a.safe[0], ok ? r[1] : a.safe[1], "down");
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
// Story step: open the starter cards; resolves with the chosen species id.
let starterDone=null;
function pickStarter(){
  return new Promise(res=>{ starterDone=res; buildSelect(); show("select"); });
}
function chooseStarter(id){
  ensureAudio(); sfx("select");
  G.roster[id]={level:LEVEL,exp:xpForLevel(LEVEL),dv:randDV(),moves:defaultMoves(id,LEVEL)};
  G.party=[id]; syncLead(); dexMark(id,2);
  updateWorldHud(); saveGame(); show("world");
  const r=starterDone; starterDone=null;
  if(r) r(id);
}
// weighted pick from the current area's encounter table, with a level band
function rollEncounter(){
  const night=NIGHT>0.5;                          // some creatures only come out after dark
  const tbl=(AREAS[AREA]||AREAS.bahce).enc.filter(e=>!e.night || night);
  const tot=tbl.reduce((s,e)=>s+e.w,0);
  let r=Math.random()*tot, pick=tbl[0];
  for(const e of tbl){ if((r-=e.w)<=0){ pick=e; break; } }
  if(pick.id===G.activeId){                       // avoid mirror match (one reroll)
    const alt=tbl.find(e=>e.id!==G.activeId); if(alt) pick=alt;
  }
  return { id:pick.id, lvl:postLv(Math.max(2, pick.lo + Math.floor(Math.random()*(pick.hi-pick.lo+1)))) };   // son.js: stronger after the ending
}
function startWildBattle(){
  const {id,lvl}=rollEncounter();
  beginBattle([makeCombatant(id,{level:lvl})], null);
}
// Palette for the battle backdrop: indoors, borrow the parent village's climate.
function battleClim(){
  const a=AREAS[AREA];
  if(CLIM.indoor && CLIM.sky) return CLIM;        // a room with an arena of its own (the palace)
  return (a && a.parent && CLIMATES[AREAS[a.parent].climate]) || CLIM;
}
