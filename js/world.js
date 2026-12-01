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
       a sign, a prop, a garden bed; a gate takes one tile of the
       outer row and the road narrows to it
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
  const keyOf={}, out={grid:G2, signs:{}, exits:{}, land:[]};
  // 1) terrain in blocks; single objects once
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const t=g[y][x], X=x*2, Y=y*2;
    if(BLOCK2.has(t)){ G2[Y][X]=G2[Y][X+1]=G2[Y+1][X]=G2[Y+1][X+1]=t; }
    else if(t===T_CIT){ G2[Y+1][X]=G2[Y+1][X+1]=T_CIT; }
    else if(t===T_SIGN){ G2[Y+1][X]=T_SIGN; out.signs[X+","+(Y+1)]=(a.signs||{})[x+","+y]; }
    else if(t===T_CESME||t===T_SERGI||t===T_OCAK){ G2[Y+1][X]=t; }
    else if(t===T_DOLMUS){ G2[Y+1][X]=t; out.busD=[x,y]; out.bus=[X,Y+1]; }
    else if(t===T_GATE){
      if(x<=1){ G2[Y][X]=T_GATE; G2[Y+1][X]=at(x-1,y); G2[Y][X+1]=G2[Y+1][X+1]=T_PATH; keyOf[x+","+y]=X+","+Y; }
      else if(x>=w-2){ G2[Y][X+1]=T_GATE; G2[Y+1][X+1]=at(x+1,y); G2[Y][X]=G2[Y+1][X]=T_PATH; keyOf[x+","+y]=(X+1)+","+Y; }
      else if(y<=1){ G2[Y][X]=T_GATE; G2[Y][X+1]=at(x,y-1); G2[Y+1][X]=G2[Y+1][X+1]=T_PATH; keyOf[x+","+y]=X+","+Y; }
      else { G2[Y+1][X]=T_GATE; G2[Y+1][X+1]=at(x,y+1); G2[Y][X]=G2[Y][X+1]=T_PATH; keyOf[x+","+y]=X+","+(Y+1); }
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
  if(ex){ w.lock=true; sfx("select"); flashTo(()=>goArea(ex)); return; }  // area transition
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
  if(w.moving){
    w.t += dt/(RUN ? 0.10 : TOUCH ? 0.135 : 0.16);   // ~160 ms per tile; 100 running (Shift); a little brisker on touch, which cannot run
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
function drawTile(t,sx,sy,gx,gy){
  if(t>=T_FLOOR){ drawIndoor(t,sx,sy,gx,gy); return; }
  grassBase(sx,sy,gx,gy);                         // scenery.js
  if(t===T_TALL){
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
  } else if(t===T_SNOW){                                       // yer yer kar (yürünür)
    ctx.fillStyle="#e8f1f9"; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle="rgba(255,255,255,.72)"; roundRect(sx+3,sy+3,TILE-6,TILE-6,7); ctx.fill();
    ctx.fillStyle="rgba(150,180,205,.45)";
    ctx.beginPath(); ctx.arc(sx+12,sy+27,2,0,7); ctx.arc(sx+29,sy+12,1.7,0,7); ctx.fill();
  }
}
// Interior tiles (floor, walls, furniture) — drawn from the room's indoor
// climate (CLIMATES.ic: wood; CLIMATES.saray: stone).
function drawIndoor(t,sx,sy,gx,gy){
  const C=CLIM.indoor ? CLIM : CLIMATES.ic;
  if(t===T_WALL){
    ctx.fillStyle=C.wallTop; ctx.fillRect(sx,sy,TILE,TILE);
    if(gy===0 || (gy<MAPH-1 && tileAt(gx,gy+1)!==T_WALL)){   // the wall you face, or a pillar: show its front
      ctx.fillStyle=C.wall; ctx.fillRect(sx,sy+10,TILE,TILE-10);
      ctx.fillStyle="rgba(0,0,0,.2)"; ctx.fillRect(sx,sy+TILE-5,TILE,5);
      if(C.torch && gy===0 && gx%3===0 && gx>0 && gx<MAPW-1){   // a torch on the far wall
        const fl=Math.sin(CLOCK*11+gx*2)*1.3, cx=sx+TILE/2;
        const g=ctx.createRadialGradient(cx,sy+18,2,cx,sy+18,34);
        g.addColorStop(0,"rgba(255,190,110,.5)"); g.addColorStop(1,"rgba(255,160,80,0)");
        ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,sy+18,34,0,7); ctx.fill();
        ctx.fillStyle="#3a2c20"; ctx.fillRect(cx-1.5,sy+20,3,11);
        ctx.fillStyle="#ff9a3a"; ctx.beginPath(); ctx.ellipse(cx,sy+16-fl*0.4,3.6,6+fl,0,0,7); ctx.fill();
        ctx.fillStyle="#ffe08a"; ctx.beginPath(); ctx.ellipse(cx,sy+18,1.8,3.2,0,0,7); ctx.fill();
      }
    }
    return;
  }
  ctx.fillStyle=(gy&1)?C.floorA:C.floorB; ctx.fillRect(sx,sy,TILE,TILE);          // floor boards
  ctx.fillStyle="rgba(0,0,0,.10)"; ctx.fillRect(sx,sy+TILE-1,TILE,1);
  ctx.fillRect(sx+((gy&1)?12:28),sy,1,TILE);
  if(t===T_MAT){                                   // way out
    ctx.fillStyle="#b8452f"; roundRect(sx+4,sy+8,TILE-8,TILE-12,5); ctx.fill();
    ctx.fillStyle="#f3d7a0"; ctx.beginPath();
    ctx.moveTo(sx+TILE/2,sy+29); ctx.lineTo(sx+13,sy+17); ctx.lineTo(sx+27,sy+17); ctx.closePath(); ctx.fill();
  } else if(t===T_RUG){                            // kilim
    ctx.fillStyle="#a12f3a"; ctx.fillRect(sx,sy,TILE,TILE);
    ctx.strokeStyle="#e8c66a"; ctx.lineWidth=2; ctx.strokeRect(sx+3,sy+3,TILE-6,TILE-6);
    ctx.fillStyle="#2f4a7a"; ctx.beginPath();
    ctx.moveTo(sx+TILE/2,sy+9); ctx.lineTo(sx+TILE-10,sy+TILE/2);
    ctx.lineTo(sx+TILE/2,sy+TILE-9); ctx.lineTo(sx+10,sy+TILE/2); ctx.closePath(); ctx.fill();
    ctx.fillStyle="#e8c66a"; ctx.fillRect(sx+TILE/2-2,sy+TILE/2-2,4,4);
  } else if(t===T_TABLE){
    ctx.fillStyle="rgba(0,0,0,.18)"; roundRect(sx+5,sy+10,TILE-10,TILE-12,5); ctx.fill();
    ctx.fillStyle="#7a5232"; roundRect(sx+4,sy+6,TILE-8,TILE-14,5); ctx.fill();
    ctx.fillStyle="#f3a23a"; ctx.beginPath(); ctx.arc(sx+15,sy+16,4,0,7); ctx.arc(sx+25,sy+19,4,0,7); ctx.fill();  // apricots
  } else if(t===T_SHELF){
    ctx.fillStyle="#5e3f26"; ctx.fillRect(sx+3,sy+2,TILE-6,TILE-6);
    ctx.fillStyle="#7a5232"; ctx.fillRect(sx+5,sy+4,TILE-10,13); ctx.fillRect(sx+5,sy+20,TILE-10,13);
    for(const [jx,jy,jc] of [[9,9,"#f3a23a"],[19,9,"#c98a4b"],[29,9,"#b8452f"],[12,25,"#4ea8ff"],[24,25,"#f3d23a"]]){
      ctx.fillStyle=jc; roundRect(sx+jx-4,sy+jy-4,8,10,3); ctx.fill(); }           // jars
  } else if(t===T_BED){
    ctx.fillStyle="#6b4a2a"; roundRect(sx+4,sy+3,TILE-8,TILE-6,5); ctx.fill();
    ctx.fillStyle="#e8eef5"; roundRect(sx+7,sy+6,TILE-14,10,4); ctx.fill();        // pillow
    ctx.fillStyle="#b8452f"; roundRect(sx+6,sy+17,TILE-12,TILE-22,4); ctx.fill();  // quilt
  } else if(t===T_COUNTER){
    ctx.fillStyle="#5e3f26"; ctx.fillRect(sx,sy+8,TILE,TILE-10);
    ctx.fillStyle="#8a6038"; ctx.fillRect(sx,sy+4,TILE,12);
    ctx.fillStyle="rgba(255,255,255,.12)"; ctx.fillRect(sx,sy+4,TILE,3);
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
/* A person: the player or an NPC. `L` = a look from LOOKS (npcs.js):
   skin / top (hair or headwear) / body / arm / feet colours and a head
   style: cap | hair | long | scarf | kasket | mask. Optional `beard` colour. */
function drawAvatar(px,py,dir,moving,t,L){
  L=L||LOOKS.p1;
  const cx=px+TILE/2, base=py+TILE-3;
  const ph  = moving ? Math.sin(t*Math.PI*2) : 0;    // walk cycle: -1..1 alternating
  const bob = Math.abs(ph)*3;
  const lean= moving ? (dir==="left"?-1.5 : dir==="right"?1.5 : 0) : 0;
  const hx=cx+lean, hy=base-32-bob;                  // head centre
  const up=dir==="up";
  ctx.fillStyle="rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(cx,base,12,5,0,0,7); ctx.fill();
  // feet — swing along x when side-on, alternate lift when walking up/down
  ctx.fillStyle=L.feet;
  const horiz = dir==="left"||dir==="right";
  if(horiz){
    roundRect(cx-7+ph*4,base-5,7,5,2); ctx.fill();
    roundRect(cx-ph*4,  base-5,7,5,2); ctx.fill();
  } else {
    roundRect(cx-8,base-5-Math.max(0, ph)*3,7,5,2); ctx.fill();
    roundRect(cx+1,base-5-Math.max(0,-ph)*3,7,5,2); ctx.fill();
  }
  if((L.style==="long"||L.style==="scarf") && !up){  // hair / cloth falling behind the shoulders
    ctx.fillStyle=L.top; roundRect(hx-10,hy-5,20,19,6); ctx.fill();
  }
  ctx.fillStyle=L.body; roundRect(cx-9+lean,base-26-bob,18,20,5); ctx.fill();     // body
  ctx.fillStyle=L.arm;                                                            // arms counter-swing
  roundRect(cx-12+lean,base-22-bob+(horiz?-ph*2: ph*2),4,10,2); ctx.fill();
  roundRect(cx+8+lean, base-22-bob+(horiz? ph*2:-ph*2),4,10,2); ctx.fill();
  ctx.fillStyle=L.skin; ctx.beginPath(); ctx.arc(hx,hy,9,0,7); ctx.fill();        // head
  const fx = dir==="left"?-3 : dir==="right"?3 : 0;
  if(!up){
    if(L.beard){ ctx.fillStyle=L.beard; ctx.beginPath(); ctx.ellipse(hx+fx,hy+5.5,6,4,0,0,7); ctx.fill(); }
    ctx.fillStyle="#11161f";
    ctx.beginPath(); ctx.arc(hx-4+fx,hy+1,1.6,0,7); ctx.arc(hx+4+fx,hy+1,1.6,0,7); ctx.fill();
    if(L.style==="mask"){ ctx.fillStyle="#22242c"; roundRect(hx-8,hy+3,16,6,3); ctx.fill(); }
  }
  // hair / headwear
  ctx.fillStyle=L.top;
  if(up && L.style!=="cap" && L.style!=="kasket" && L.style!=="mask"){             // back of the head
    if(L.style==="long"||L.style==="scarf"){ roundRect(hx-10,hy-10,20,24,8); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(hx,hy,9.5,0,7); ctx.fill(); }
  } else if(L.style==="kasket"){                                                  // flat cap
    ctx.beginPath(); ctx.ellipse(hx,hy-6,10,5,0,0,7); ctx.fill();
    if(!up){ ctx.beginPath(); ctx.ellipse(hx+fx*2.4,hy-3.5,7,2.2,0,0,7); ctx.fill(); }
  } else {
    ctx.beginPath(); ctx.arc(hx,hy-2,9.4,Math.PI,0); ctx.fill();                  // crown
    if(L.style==="cap"||L.style==="mask") ctx.fillRect(hx-9,hy-3,18,3);            // band / brim
    else if(L.style==="scarf"){
      ctx.fillRect(hx-10,hy-3,3.5,11); ctx.fillRect(hx+6.5,hy-3,3.5,11);          // framing the face
      if(L.trim){ ctx.fillStyle=L.trim; ctx.fillRect(hx-9,hy-4,18,2); }
    } else { ctx.fillRect(hx-9.5,hy-3,3,6); ctx.fillRect(hx+6.5,hy-3,3,6); }      // sideburns
    if(up && (L.style==="cap"||L.style==="mask")){ ctx.beginPath(); ctx.arc(hx,hy-1,9.2,0,7); ctx.fill(); }
  }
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
