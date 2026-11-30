"use strict";
/* ============================================================
   MALATYA YARATIKLARI — data
   Pure content tables: types, moves, species, starting kit.
   Plain <script> files, no build, no deps (see CLAUDE.md).
   ============================================================ */
const VERSION="v2.1";                       // single source of truth — stamped into the title screen
const LEVEL=5;                              // starter level
const START_BAG={kup:0, bakir:0, altin:0, kuru:0, pestil:0, pekmez:0};  // the mentor hands out the first jars
const START_MONEY=100;

/* ---------- Types & effectiveness chart ---------- */
const TYPES = ["Meyve","Su","Ateş","Taş","Ruh"];
const TYPE_COLOR = {Meyve:"#f3a23a",Su:"#4ea8ff",Ateş:"#ff6b4a",Taş:"#b6a98c",Ruh:"#b07bff",
                    "Yalın":"#cfd6e4"};   // Yalın = typeless moves only (not in CHART → always ×1, never STAB)
// chart[attacker][defender] = multiplier
const CHART = {
  Meyve:{Meyve:.5, Su:2,   Ateş:.5, Taş:2,   Ruh:.5},
  Su:   {Meyve:.5, Su:.5,  Ateş:2,  Taş:2,   Ruh:1 },
  Ateş: {Meyve:2,  Su:.5,  Ateş:.5, Taş:.5,  Ruh:1 },
  Taş:  {Meyve:.5, Su:.5,  Ateş:2,  Taş:1,   Ruh:2 },
  Ruh:  {Meyve:1,  Su:1,   Ateş:1,  Taş:.5,  Ruh:2 },
};

/* ---------- Move kinds: damage | buff | debuff | heal ---------- */
function mkMove(name,type,power,acc,kind,opt){return Object.assign({name,type,power,acc,kind},opt||{});}

/* ---------- Species ---------- */
// base stats: hp, atk, def, spd
const SPECIES = {
  kayisah:{ name:"Kayışah", types:["Meyve"], base:{hp:48,atk:50,def:50,spd:46}, color:"#f3a23a", catch:55,
    blurb:"Kayısı ejderi. Dengeli ve dayanıklı.",
    moves:[
      mkMove("Çekirdek Atışı","Meyve",45,100,"damage"),
      mkMove("Kayısı Bombası","Meyve",70,85,"damage",{status:"confuse",chance:.10}),
      mkMove("Şifa Özü","Meyve",0,100,"heal",{ratio:.5}),
      mkMove("Uyku Poleni","Meyve",0,75,"status",{status:"slp"}),
    ]},
  tohmakan:{ name:"Tohmakan", types:["Su"], base:{hp:45,atk:48,def:44,spd:62}, color:"#4ea8ff", catch:75,
    blurb:"Tohma kanyonunun hızlı su yılanı.",
    moves:[
      mkMove("Su Darbesi","Su",45,100,"damage"),
      mkMove("Burgaç","Su",70,85,"damage",{status:"frz",chance:.10}),
      mkMove("Pul Zırhı","Su",0,100,"buff",{stat:"def",stages:2}),
      mkMove("Sis Perdesi","Su",0,100,"debuff",{stat:"atk",stages:-1}),
    ]},
  aslatas:{ name:"Aslataş", types:["Taş"], base:{hp:62,atk:52,def:64,spd:34}, color:"#b6a98c", catch:65,
    blurb:"Aslantepe'nin taş aslanı. Tanksı.",
    moves:[
      mkMove("Kaya Pençesi","Taş",45,100,"damage"),
      mkMove("Taş Yağmuru","Taş",75,80,"damage",{flinch:.30}),
      mkMove("Kaya Kalkanı","Taş",0,100,"buff",{stat:"def",stages:2}),
      mkMove("Kükreme","Taş",0,100,"debuff",{stat:"atk",stages:-1}),
    ]},
  nemralev:{ name:"Nemralev", types:["Ateş"], base:{hp:43,atk:62,def:38,spd:54}, color:"#ff6b4a", catch:85,
    blurb:"Nemrut'un köz ruhu. Cam top gibi vurucu.",
    moves:[
      mkMove("Köz Atışı","Ateş",45,100,"damage"),
      mkMove("Alev Topu","Ateş",75,85,"damage",{status:"brn",chance:.10}),
      mkMove("Isınma","Ateş",0,100,"buff",{stat:"atk",stages:2}),
      mkMove("Yakış","Ateş",0,100,"debuff",{stat:"def",stages:-1}),
    ]},
  battalruh:{ name:"Battalruh", types:["Ruh"], base:{hp:52,atk:56,def:50,spd:56}, color:"#b07bff", catch:30,
    blurb:"Battal Gazi'nin savaşçı ruhu. Efsanevi.",
    moves:[
      mkMove("Ruh Kılıcı","Ruh",50,100,"damage"),
      mkMove("Gazi Vuruşu","Ruh",80,80,"damage",{status:"par",chance:.30}),
      mkMove("Savaş Narası","Ruh",0,100,"buff",{stat:"atk",stages:2}),
      mkMove("Ata Şifası","Ruh",0,100,"heal",{ratio:.5}),
    ]},
  komes:{ name:"Kömeş", types:["Meyve"], base:{hp:41,atk:41,def:41,spd:41}, color:"#c98a4b", catch:200,
    blurb:"Kömeden doğan ufak yaratık. Yaygın ve zayıf.",
    moves:[
      mkMove("Çekirdek Atışı","Meyve",40,100,"damage"),
      mkMove("Kabuk Vuruşu","Taş",35,100,"damage"),
      mkMove("Tatlı Koku","Meyve",0,100,"debuff",{stat:"atk",stages:-1}),
      mkMove("Şifa Özü","Meyve",0,100,"heal",{ratio:.35}),
    ]},
  // ---- iklim imza yaratıkları (her köye özgü) ----
  dutkus:{ name:"Dutkuş", types:["Meyve"], base:{hp:44,atk:44,def:40,spd:58}, color:"#8a4f9e", catch:170,
    blurb:"Battalgazi bahçelerinin dut kuşu. Çevik ve uysal.",
    moves:[
      mkMove("Gaga Vuruşu","Meyve",42,100,"damage"),
      mkMove("Dut Bombası","Meyve",65,90,"damage",{status:"confuse",chance:.10}),
      mkMove("Tüy Savurma","Meyve",0,100,"debuff",{stat:"atk",stages:-1}),
      mkMove("Şifa Özü","Meyve",0,100,"heal",{ratio:.35}),
    ]},
  sazkeler:{ name:"Sazkeler", types:["Su"], base:{hp:50,atk:46,def:54,spd:42}, color:"#3f8f6a", catch:90,
    blurb:"Tohma sazlıklarının kertenkelesi. Sabırlı ve dayanıklı.",
    moves:[
      mkMove("Su Sıçraması","Su",45,100,"damage"),
      mkMove("Kamış Kamçısı","Su",65,90,"damage",{status:"par",chance:.10}),
      mkMove("Sazlık Zırhı","Su",0,100,"buff",{stat:"def",stages:2}),
      mkMove("Çamur Atışı","Su",0,100,"debuff",{stat:"atk",stages:-1}),
    ]},
  korbaykus:{ name:"Korbaykuş", types:["Ateş"], base:{hp:46,atk:60,def:42,spd:60}, color:"#e5733a", catch:70,
    blurb:"Köz tepelerinin baykuşu. Sıcak rüzgârda avlanır.",
    moves:[
      mkMove("Köz Gagası","Ateş",45,100,"damage"),
      mkMove("Alev Dalışı","Ateş",75,85,"damage",{status:"brn",chance:.10}),
      mkMove("Kül Bulutu","Ateş",0,100,"debuff",{stat:"def",stages:-1}),
      mkMove("Isınma","Ateş",0,100,"buff",{stat:"atk",stages:2}),
    ]},
  bozkurt:{ name:"Bozkurt", types:["Taş"], base:{hp:52,atk:62,def:44,spd:60}, color:"#9a9382", catch:45,
    blurb:"Höyük bozkırının boz kurdu. Sürü hâlinde, hızlı.",
    moves:[
      mkMove("Bozkır Pençesi","Taş",48,100,"damage"),
      mkMove("Sürü Saldırısı","Taş",75,85,"damage",{flinch:.20}),
      mkMove("Uluma","Taş",0,100,"buff",{stat:"atk",stages:2}),
      mkMove("Toz Bulutu","Taş",0,100,"debuff",{stat:"atk",stages:-1}),
    ]},
  kartilki:{ name:"Kartilki", types:["Su"], base:{hp:48,atk:54,def:46,spd:60}, color:"#dfe9f5", catch:80,
    blurb:"Beydağı'nın kar tilkisi. Tipide bile çevik.",
    moves:[
      mkMove("Kar Pençesi","Su",45,100,"damage"),
      mkMove("Buz Saçması","Su",70,90,"damage",{status:"frz",chance:.10}),
      mkMove("Kürk Zırhı","Su",0,100,"buff",{stat:"def",stages:2}),
      mkMove("Tipi","Su",0,80,"status",{status:"slp"}),
    ]},
  yagkurba:{ name:"Yağkurba", types:["Su"], base:{hp:55,atk:50,def:52,spd:48}, color:"#4f8a9a", catch:90,
    blurb:"Yağmur köyünün iri kurbağası. Sağanakta güçlenir.",
    moves:[
      mkMove("Su Tokatı","Su",45,100,"damage"),
      mkMove("Sağanak","Su",75,85,"damage",{status:"par",chance:.10}),
      mkMove("Balçık Kalkanı","Su",0,100,"buff",{stat:"def",stages:2}),
      mkMove("Vıraklama","Su",0,100,"debuff",{stat:"atk",stages:-1}),
    ]},
  gunbas:{ name:"Günbaş", types:["Ateş"], base:{hp:46,atk:60,def:44,spd:58}, color:"#ffb43a", catch:75,
    blurb:"Güneş ovasının kertenkelesi. Sıcakta hızlanır.",
    moves:[
      mkMove("Güneş Çarpması","Ateş",45,100,"damage"),
      mkMove("Kavurma","Ateş",75,85,"damage",{status:"brn",chance:.10}),
      mkMove("Güneşlenme","Ateş",0,100,"buff",{stat:"atk",stages:2}),
      mkMove("Pırıltı","Ateş",0,100,"debuff",{stat:"def",stages:-1}),
    ]},
  yelyaprak:{ name:"Yelyaprak", types:["Meyve"], base:{hp:44,atk:48,def:42,spd:64}, color:"#8fae4a", catch:110,
    blurb:"Rüzgâr köyünün yaprak ruhu. Eserken uçar.",
    moves:[
      mkMove("Yaprak Keseri","Meyve",45,100,"damage"),
      mkMove("Rüzgâr Burgusu","Meyve",65,90,"damage",{flinch:.20}),
      mkMove("Savruluş","Meyve",0,100,"debuff",{stat:"atk",stages:-1}),
      mkMove("Fotosentez","Meyve",0,100,"heal",{ratio:.5}),
    ]},
};
const PLAYER_PICKS = ["kayisah","tohmakan","aslatas"];
// every creature's first move: typeless, so the opening hours are fair for any starter
const TACKLE = mkMove("Toslama","Yalın",35,95,"damage");

/* ---------- Items ----------
   kind "jar":  catch items — Gen-1 ball constants: gate = ceiling of the R0
                break-free roll (lower = easier), bf = HP-factor divisor.
   kind "heal": restores `heal` CP · kind "cure": clears status + confusion. */
const ITEMS={
  kup:   {name:"Kayısı Küpü", kind:"jar", gate:255, bf:12, icon:"🫙", price:150,  desc:"Standart küp"},
  bakir: {name:"Bakır Küp",   kind:"jar", gate:200, bf:8,  icon:"🥣", price:450,  desc:"Gelişmiş küp"},
  altin: {name:"Altın Küp",   kind:"jar", gate:150, bf:12, icon:"🏺", price:1200, desc:"Usta işi küp"},
  kuru:  {name:"Gün Kurusu",  kind:"heal", heal:20, icon:"🍑", price:60,  desc:"20 CP yeniler"},
  pestil:{name:"Pestil",      kind:"heal", heal:50, icon:"🍬", price:160, desc:"50 CP yeniler"},
  pekmez:{name:"Dut Pekmezi", kind:"cure",          icon:"🍯", price:90,  desc:"Durumu iyileştirir"},
};
const ITEM_ORDER=["kup","bakir","altin","kuru","pestil","pekmez"];
