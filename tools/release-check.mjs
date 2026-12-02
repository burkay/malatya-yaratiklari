// Release check — run before EVERY release:   node tools/release-check.mjs
//
// 1. Static: every script parses; no top-level function is declared in two files (a later
//    script silently replaces an earlier one's function — a second `tone()` did exactly that
//    in v3.5–v3.8 and froze the game at the first line of dialogue); index.html loads every
//    file in js/ once, with the current ?v=.
// 2. In a real browser, WITH SOUND ON in the page but MUTED AT THE SPEAKERS (--mute-audio: the audio
//    graph runs and is measured, nothing is heard — the user asked for quiet test runs): a new game from the title screen through the opening
//    lines, every sound effect, a fight through to the result screen, every menu, every
//    village and room (by day, and one by night), a battle backdrop per climate, every
//    creature in every mood, every person and portrait, and a few steps on foot.
//    It fails on any uncaught error, and whenever the game loop stops.
//
// After publishing, run the browser part against the live site too:   node tools/release-check.mjs <url>
// Needs Node 22+ and Edge or Chrome (set BROWSER=<path> if it is not found). Exit code 0 = pass.
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0;
const ok = (name, extra) => console.log("  ok    " + name + (extra ? "  — " + extra : ""));
const bad = (name, why) => { failed++; console.log("  FAIL  " + name + "\n        " + String(why).split("\n").slice(0, 4).join("\n        ")); };

/* ---------------- 1. static ---------------- */
console.log("Static checks");
const jsFiles = readdirSync(join(ROOT, "js")).filter(f => f.endsWith(".js")).sort();
{
  const broken = jsFiles.concat(["../sw.js"]).filter(f => spawnSync(process.execPath, ["--check", join(ROOT, "js", f)]).status !== 0);
  broken.length ? bad("every script parses", broken.join(", ")) : ok("every script parses", jsFiles.length + " files");

  const where = new Map();                           // top-level name → files that declare it
  for (const f of jsFiles) {
    const src = readFileSync(join(ROOT, "js", f), "utf8");
    for (const m of src.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) (where.get(m[1]) || where.set(m[1], []).get(m[1])).push(f);
  }
  const dup = [...where].filter(([, fs]) => fs.length > 1).map(([n, fs]) => `${n}() in ${fs.join(" and ")}`);
  dup.length ? bad("no function is declared in two files", dup.join("; ")) : ok("no function is declared in two files", where.size + " functions");

  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  const ver = (readFileSync(join(ROOT, "js", "data.js"), "utf8").match(/const VERSION="v([^"]+)"/) || [])[1];
  const tags = [...html.matchAll(/<script src="js\/([\w-]+\.js)\?v=([^"]+)"/g)].map(m => ({ f: m[1], v: m[2] }));
  const missing = jsFiles.filter(f => tags.filter(t => t.f === f).length !== 1);
  const stale = tags.filter(t => t.v !== ver).map(t => t.f + "?v=" + t.v);
  missing.length ? bad("index.html loads every js file once", missing.join(", ")) : ok("index.html loads every js file once");
  stale.length || !ver ? bad("every ?v= matches VERSION (v" + ver + ")", stale.join(", ") || "VERSION not found") : ok("every ?v= matches VERSION", "v" + ver);
}

/* ---------------- 2. in a browser ---------------- */
console.log("In the browser, with sound");
const BROWSER = [process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"].find(p => p && existsSync(p));
if (!BROWSER) { bad("a browser to run the game in", "Edge or Chrome not found; set BROWSER=<path>"); process.exit(1); }

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const server = createServer((req, res) => {
  const p = join(ROOT, decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html");
  if (!p.startsWith(ROOT) || !existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": MIME[extname(p)] || "application/octet-stream", "cache-control": "no-store" }); res.end(readFileSync(p));
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const URL0 = /^https?:/.test(process.argv[2]||"") ? process.argv[2] : `http://127.0.0.1:${server.address().port}/index.html`;
console.log("  (" + URL0 + ")");
const profile = mkdtempSync(join(tmpdir(), "malatya-check-")), DBG = 9300 + Math.floor(Math.random() * 500);
const browser = spawn(BROWSER, ["--headless=new", "--disable-gpu", "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--window-size=1100,700",
  `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });
const finish = code => { try { browser.kill(); } catch (e) {} server.close(); setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(code); }, 300); };

let target = null;
for (let i = 0; i < 60 && !target; i++) { await sleep(200); try { target = (await (await fetch(`http://127.0.0.1:${DBG}/json/list`)).json()).find(t => t.type === "page"); } catch (e) {} }
if (!target) { bad("the browser starts", "no page to attach to"); finish(1); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener("open", r));
let seq = 0; const pending = new Map(), errors = [];
ws.addEventListener("message", e => { const m = JSON.parse(e.data);
  if (m.method === "Runtime.exceptionThrown") { const d = m.params.exceptionDetails; errors.push(String((d.exception && d.exception.description) || d.text).slice(0, 300)); }
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
await cdp("Page.enable"); await cdp("Runtime.enable");
await cdp("Page.navigate", { url: URL0 }); await sleep(2500);

// helpers that live in the page
await cdp("Runtime.evaluate", { expression: `
  window.T = {
    wait: ms => new Promise(r => setTimeout(r, ms)),
    async alive(what){ const c = CLOCK; await T.wait(450); if(!(CLOCK > c)) throw new Error("the game loop has stopped" + (what ? " (" + what + ")" : ""));
      if(document.querySelector("#flash").classList.contains("closed")){ await T.wait(600); if(document.querySelector("#flash").classList.contains("closed")) throw new Error("the screen has stayed black" + (what ? " (" + what + ")" : "")); } },
    key(k){ document.dispatchEvent(new KeyboardEvent("keydown", {key:k, bubbles:true})); document.dispatchEvent(new KeyboardEvent("keyup", {key:k, bubbles:true})); },
    async until(fn, ms, what){ const t0 = performance.now(); while(!fn()){ if(performance.now() - t0 > ms) throw new Error("timed out waiting for " + what); await T.wait(60); } },
    fresh(){ resetGame(0); G.name = "Deneme"; G.look = "p1"; G.roster = {kayisah:{level:14, exp:xpForLevel(14)+10, dv:AVG_DV}}; G.party = ["kayisah"]; syncLead();
      for(const k of ["intro","starter","rival1","t_rival1","nine1"]) G.flags[k] = true; },
    go(id){ G.flags.respawn = id; delete G.flags.rsp; enterWorld(true); G.cut = false; }
  }; "ready"` });

const step = async (name, body) => {
  const before = errors.length;
  const m = await Promise.race([cdp("Runtime.evaluate", { expression: `(async()=>{ ${body} })()`, awaitPromise: true, returnByValue: true }),
                                sleep(90000).then(() => ({ result: { exceptionDetails: { text: "the step did not finish in 90 s" } } }))]);
  const ex = m.result && m.result.exceptionDetails;
  await sleep(120);
  if (ex) bad(name, (ex.exception && ex.exception.description) || ex.text);
  else if (errors.length > before) bad(name, errors.slice(before).join(" | "));
  else ok(name, m.result && m.result.result && m.result.result.value);
};

await step("the title screen runs", `await T.alive("title"); return VERSION + ", screen " + G.screen;`);

await step("sound is really on (muted at the speakers, measured in the page)", `ensureAudio(); await T.wait(200);
  if(!AC) throw new Error("no AudioContext"); if(AC.state !== "running") throw new Error("AudioContext is " + AC.state + " — sounds would not be exercised");
  const an = AC.createAnalyser(); an.fftSize = 2048; BUS.master.connect(an); const buf = new Float32Array(an.fftSize); let peak = 0;
  for(let i = 0; i < 24; i++){ if(i % 6 === 0) sfx("select"); await T.wait(40); an.getFloatTimeDomainData(buf); for(const v of buf) peak = Math.max(peak, Math.abs(v)); }
  BUS.master.disconnect(an);
  if(peak < 0.001) throw new Error("the audio graph is silent: no sound is really being made");
  return "AudioContext " + AC.state + ", signal peak " + peak.toFixed(3) + " in the page, nothing at the speakers";`);

await step("a new game: name, then the opening lines to the first fight or to free walking", `
  SET.text = 2;                                       // fast text, still typed (and ticking) letter by letter
  document.querySelector("#btn-start").click(); await T.wait(300);
  if(G.screen !== "name") throw new Error("expected the name screen, got " + G.screen);
  document.querySelector("#name-input").value = "Deneme"; document.querySelector("#btn-name-ok").click();
  let lines = 0, picked = 0, typed = 0;
  for(let i = 0; i < 140; i++){
    if(G.screen === "select"){ document.querySelector("#choices .choice").click(); picked++; await T.wait(300); continue; }
    if(G.screen === "battle") break;
    if(DLG.active){
      if(DLG.cur && DLG.cur.text.length > 4){ await T.until(()=>DLG.done || !DLG.active, 9000, "a line of dialogue to finish typing (stuck at \\"" + document.querySelector("#dialog .txt").textContent + "\\")"); typed++; }
      T.key("Enter"); lines++; await T.wait(140); continue; }
    if(G.screen === "world" && !G.cut && lines > 0) break;
    await T.wait(120);
  }
  await T.alive("after the opening");
  if(lines < 3 || typed < 2) throw new Error("only " + lines + " lines went by");
  return lines + " lines, starter picked: " + (picked ? "yes" : "no") + ", ended on screen " + G.screen;`);

const SFX = [...readFileSync(join(ROOT, "js", "audio.js"), "utf8").matchAll(/case "([a-z_]+)":/g)].map(m => m[1]);
await step("every sound effect, cry, jingle and move sound", `
  const names = ${JSON.stringify([...new Set(SFX)])};
  { const an = AC.createAnalyser(); an.fftSize = 2048; BUS.ui.connect(an); const buf = new Float32Array(an.fftSize), mute = [], loud = [];   // each one is really made, and none too loud
    try{ for(const n of names){ let p = 0; sfx(n); for(let i = 0; i < 6; i++){ await T.wait(25); an.getFloatTimeDomainData(buf); for(const v of buf) p = Math.max(p, Math.abs(v)); }
        if(p < 0.002) mute.push(n); if(p > 0.25) loud.push(n + " " + p.toFixed(2)); await T.wait(90); } } finally { BUS.ui.disconnect(an); }
    if(mute.length) throw new Error("these effects make no sound on their bus: " + mute.join(", "));
    if(loud.length) throw new Error("these effects are too loud: " + loud.join(", ")); }
  for(const id of DEX_ORDER.slice(0, 6)){ cry(id); cry(id, true); }
  jingle("heal"); jingle("evo");
  for(const to in AREAS) for(const from of ["bahce", "usta_ev"]) doorSound(to, from);                 // every door and gate has its tone
  const seen = new Set(); for(const k in MOVES){ const m = MOVES[k]; if(!seen.has(m.type + m.kind)){ seen.add(m.type + m.kind); moveSound(m); } }
  for(const s of ["battle","title","victory","world"]) setMusic(s);
  await T.alive("after the sounds"); return names.length + " effects, " + seen.size + " move sounds";`);

await step("a fight: a move, a knock-out, the result screen, back to the world", `
  T.fresh(); T.go("bahce"); beginBattle([makeCombatant("sazkeler", {level:5})], null); await T.wait(600);
  G.busy = true; lockMenu();
  const mv = G.player.moveIds.map(id => MOVES[id]).find(m => m.kind === "damage");
  await applyMove(G.player, G.enemy, mv, true);
  G.enemy.hp = 0; knockout(G.enemy);
  await T.until(()=>G.screen === "result", 30000, "the result screen");
  await T.wait(700); document.querySelector("#btn-again").click();
  await T.until(()=>G.screen === "world" || G.screen === "evo", 8000, "the world after the fight");
  await T.alive("after the fight"); return "result: " + document.querySelector("#result-title").textContent;`);

await step("talking to every trainer in the first village BEFORE you have a creature: no fight, no black screen", `
  resetGame(0); G.name = "Deneme"; G.flags.intro = true; G.roster = {}; G.party = []; syncLead(); T.go("bahce"); await T.wait(250); let n = 0;
  for(const npc of (NPCS.bahce || [])){ if(!npc.trainer && !/kerem|cirak/.test(npc.id)) continue; n++;
    talkTo(npc);
    for(let i = 0; i < 30; i++){ await T.wait(140); if(DLG.active) T.key("Enter"); else if(i > 3) break; }
    await T.wait(500);
    if(G.screen !== "world") throw new Error("talking to " + npc.id + " with no creature left the world: screen " + G.screen);
    await T.alive("after talking to " + npc.id + " with no creature"); }
  if(!n) throw new Error("no trainer found in the first village");
  return n + " trainer(s) turned you away";`);

await step("a trainer fight: talk, the fight starts, the knock-out, his words after", `
  T.fresh(); T.go("bahce"); await T.wait(250);
  const npc = (NPCS.bahce || []).find(m => m.id === "kerem"); if(!npc) throw new Error("Kerem is not in the first village");
  talkTo(npc);
  for(let i = 0; i < 40 && G.screen !== "battle"; i++){ await T.wait(140); if(DLG.active) T.key("Enter"); }
  await T.until(()=>G.screen === "battle" && !document.querySelector("#flash").classList.contains("closed"), 8000, "the trainer fight to start");
  if(!G.trainer) throw new Error("the fight that started is not a trainer fight");
  await T.wait(500); const team = G.foes.length;
  for(let i = 0; i < team; i++){ G.busy = true; lockMenu(); G.enemy.hp = 0; const k = knockout(G.enemy);      // each in turn: he sends the next
    if(i < team - 1){ await k; await T.wait(300); if(G.fIndex !== i + 1) throw new Error("the trainer did not send his next creature"); } }
  await T.until(()=>G.screen === "result", 30000, "the result screen");
  await T.wait(700); document.querySelector("#btn-again").click();
  for(let i = 0; i < 40; i++){ await T.wait(150); if(DLG.active) T.key("Enter"); else if(G.screen === "world" && i > 4) break; }
  await T.alive("after the trainer fight"); if(!G.flags.t_cirak) throw new Error("the win over " + npc.id + " was not recorded");
  return "beat " + npc.id + " and his " + team + " creature(s)";`);

await step("the repeat button names the last move and plays it again (also by key, also in the next fight); running away: no result screen", `
  T.fresh(); T.go("bahce"); beginBattle([makeCombatant("sazkeler", {level:5})], null); await T.wait(600);
  let rb = document.querySelector("#menu .cmd.again");
  if(!rb) throw new Error("no repeat button in the fight's first menu");
  if(!rb.disabled) throw new Error("the repeat button is live before any move was made: " + rb.textContent);
  for(const c of [G.enemy, G.player]) c.maxHp = c.hp = c.dispHp = 9999;                    // nobody faints in this step
  const used = [], orig = applyMove; applyMove = function(a, d, m, isP){ if(isP) used.push(m.name); return orig(a, d, m, isP); };
  const i = G.player.moves.findIndex(m => m.kind === "damage"), name = G.player.moves[i].name;
  try{
    doTurn(i); await T.wait(200); await T.until(()=>!G.busy, 20000, "the turn to end");
    rb = document.querySelector("#menu .cmd.again");
    if(!rb || rb.disabled) throw new Error("no live repeat button after a move");
    if(!rb.textContent.includes(name)) throw new Error("the repeat button does not name the move " + name + ": " + rb.textContent);
    rb.click(); await T.wait(200); await T.until(()=>!G.busy, 20000, "the repeated turn to end");
    if(used.length !== 2 || used[1] !== name) throw new Error("the repeat button played " + used[1] + ", not " + name);
    T.key("t"); await T.wait(200); await T.until(()=>!G.busy, 20000, "the turn repeated by key to end");
    if(used.length !== 3 || used[2] !== name) throw new Error("the T key did not repeat " + name);
  } finally { applyMove = orig; }
  const run = async what => {                                                               // run away, and make sure nothing is put in the way
    let result = false; const iv = setInterval(()=>{ if(G.screen === "result") result = true; }, 25), rnd = Math.random;
    Math.random = ()=>0;
    try{ tryRun(); await T.until(()=>G.screen === "world", 4000, "the world right after running away (" + what + ")"); } finally { Math.random = rnd; }
    await T.wait(1100); clearInterval(iv);
    if(result || G.screen !== "world") throw new Error("a result screen came up after running away (" + what + ")");
    if(/Güvenle/.test(document.querySelector("#log").textContent)) throw new Error("running away still writes a line in the log");
    await T.alive("after running away, " + what); };
  await run("first fight");
  if(G.roster[G.party[0]].last == null) throw new Error("the last move was not kept with the creature");
  beginBattle([makeCombatant("sazkeler", {level:5})], null); await T.wait(600);
  rb = document.querySelector("#menu .cmd.again");
  if(!rb || rb.disabled || !rb.textContent.includes(name)) throw new Error("the next fight has forgotten the last move: " + (rb && rb.textContent));
  await run("second fight");
  return "repeated " + name + " by button and by key; ran away twice with no screen in between";`);

await step("the on-screen B button opens nothing in the world; held, the player runs; the creatures icon is a creature", `
  T.fresh(); T.go("bahce"); await T.wait(200);
  const b = document.querySelector("#bbtn"), ev = n => b.dispatchEvent(new PointerEvent(n, {pointerId:7, bubbles:true, cancelable:true}));
  ev("pointerdown"); await T.wait(300);
  if(G.screen !== "world") throw new Error("B opened the screen '" + G.screen + "'");
  if(!RUN) throw new Error("holding B does not run");
  ev("pointerup"); await T.wait(60);
  if(RUN) throw new Error("letting go of B does not stop the run");
  if(/<circle cx="8.5" cy="9" r="3.4"/.test(ICONS.team)) throw new Error("the creatures icon is still the two people");
  if(!document.querySelector("#teamBtn svg")) throw new Error("the creatures button in the top bar has no icon");
  return "B leaves the world as it is and runs while held";`);

await step("a hit sheds what the creature is made of, some of it stays at its feet, and its face shows the wear", `
  if(wearLevel(1) !== 0 || wearLevel(0.6) !== 1 || wearLevel(0.3) !== 2 || wearLevel(0.1) !== 3) throw new Error("wearLevel does not follow the HP");
  const kinds = new Set();
  for(const id of DEX_ORDER){ T.fresh(); G.roster = {[id]:{level:20, exp:xpForLevel(20) + 10, dv:AVG_DV}}; G.party = [id]; syncLead(); T.go("bahce");
    beginBattle([makeCombatant(id, {level:20})], null); await T.wait(340); PARTS.length = 0;
    for(const c of [G.player, G.enemy]){ c.hp = Math.round(c.maxHp * 0.3); animHit(c); }
    const flying = PARTS.filter(p => p.shape).length, kind = coatOf(id); kinds.add(kind);
    if(!flying) throw new Error(id + " sheds nothing when it is hit");
    if(kind !== "wisp" && !(G.player.litter && G.player.litter.length && G.enemy.litter.length)) throw new Error(id + " leaves nothing at its feet");
    for(const c of [G.player, G.enemy]) for(const l of (c.litter || [])) l.born = 0;      // lying there already: draw it
    drawBattle(); await T.wait(60); G.over = true; }
  PARTS.length = 0; T.fresh(); T.go("bahce"); await T.alive("after the hits");
  return DEX_ORDER.length + " creatures hit; they shed " + [...kinds].sort().join(", ");`);

await step("the loser falls and lies there, the winner cheers (a win, then a loss)", `
  T.fresh(); T.go("bahce"); beginBattle([makeCombatant("sazkeler", {level:5})], null); await T.wait(600); G.busy = true; lockMenu();
  G.enemy.hp = 0; knockout(G.enemy); await T.wait(1500);
  if(G.enemy.faintT !== 1) throw new Error("the loser has not finished falling (faintT " + G.enemy.faintT + ")");
  if(G.enemy.goneT) throw new Error("the loser faded away instead of lying there");
  if(!G.player.cheerAt || moodOf(G.player, G.enemy) !== "happy") throw new Error("the winner does not cheer");
  if(!PARTS.some(p => p.shape === "confetti" || p.shape === "star")) throw new Error("no confetti over the winner");
  await T.until(()=>G.screen === "result", 30000, "the result screen after a win"); await T.wait(600); document.querySelector("#btn-again").click();
  await T.until(()=>G.screen === "world" || G.screen === "evo", 8000, "the world after the win");
  T.fresh(); T.go("bahce"); beginBattle([makeCombatant("sazkeler", {level:5})], null); await T.wait(600); G.busy = true; lockMenu();
  G.player.hp = 0; knockout(G.player); await T.wait(1400);
  if(G.player.faintT !== 1) throw new Error("the player's creature has not fallen");
  if(!G.enemy.cheerAt) throw new Error("the foe that won does not cheer");
  await T.until(()=>G.screen === "result", 30000, "the result screen after a loss"); await T.wait(600); document.querySelector("#btn-again").click();
  await T.until(()=>G.screen === "world", 8000, "the world after the loss"); await T.alive("after the falls");
  return "the foe fell and the player's creature cheered; then the other way round";`);

await step("a second creature of a kind you have: the higher level really stays (in the party and in the box), and the result screen says which one and what it knows", `
  const old = lvl => ({level:lvl, exp:xpForLevel(lvl) + 5, dv:AVG_DV, moves:["toslama","kayakalkani","kayapencesi","kukreme"]});
  const cases = [ ["party", 12, 13, 13, "Yenisi kaldı"], ["party", 13, 10, 13, "Eskisi kaldı"], ["party", 12, 12, 12, "Eskisi kaldı"],
                  ["box", 12, 13, 13, "Yenisi kaldı"], ["box", 13, 10, 13, "Eskisi kaldı"] ];
  const bs = SET.battle; SET.battle = 2;
  try{ for(const [where, had, wild, keep, tag] of cases){
    T.fresh(); G.roster.aslatas = old(had); if(where === "party"){ G.party = ["aslatas"]; delete G.roster.kayisah; } syncLead(); G.bag.kup = 3; T.go("bahce");
    beginBattle([makeCombatant("aslatas", {level:wild})], null); await T.wait(340);
    const rnd = Math.random; Math.random = () => 0;                    // the jar holds
    try{ G.enemy.hp = 1; throwJar("kup"); await T.until(()=>G.screen === "result", 30000, "the result screen after the catch"); } finally { Math.random = rnd; }
    const got = G.roster.aslatas, what = where + ": had Sv " + had + ", caught Sv " + wild;
    if(got.level !== keep) throw new Error(what + " → Sv " + got.level + " stayed, not Sv " + keep);
    const want = wild > had ? defaultMoves("aslatas", wild) : old(had).moves;
    if(got.moves.join() !== want.join()) throw new Error(what + " → it knows " + got.moves.join() + ", not " + want.join());
    const text = document.querySelector("#result-text").textContent.split(String.fromCharCode(160)).join(" "), card = document.querySelector("#result-mon").textContent;
    if(!card.includes("Sv " + keep) || !card.includes(tag)) throw new Error(what + " → the card does not show the one that stays: " + card);
    for(const m of got.moves) if(!card.includes(MOVES[m].name)) throw new Error(what + " → the card does not list " + MOVES[m].name + ": " + card);
    if(had !== wild && !(text.includes("Sv " + had) && text.includes("Sv " + wild))) throw new Error(what + " → the text does not give both levels: " + text);
    await T.wait(450); document.querySelector("#btn-again").click(); await T.until(()=>G.screen === "world" || G.screen === "evo", 8000, "the world after the catch");
    if(G.roster.aslatas.level !== keep) throw new Error(what + " → back in the world Sv " + G.roster.aslatas.level + " is there");
  } } finally { SET.battle = bs; }
  T.fresh(); T.go("bahce"); await T.alive("after the catches");
  return cases.length + " catches: the higher level stayed each time; the card showed it and its moves";`);

await step("a raised or lowered stat stays on the creature's panel, and goes when its stages are cleared", `
  T.fresh(); G.roster.aslatas = {level:13, exp:xpForLevel(13) + 5, dv:AVG_DV, moves:["toslama","kayakalkani","kayapencesi","kukreme"]};
  G.party = ["aslatas","kayisah"]; syncLead(); T.go("bahce");
  beginBattle([makeCombatant("sazkeler", {level:12})], null); await T.wait(340); G.busy = true; lockMenu();
  const chips = id => [...document.querySelectorAll("#bhud-" + id + " .chip.stg")].map(x => x.textContent).join(" | ");
  const use = async id => { const rnd = Math.random; Math.random = () => 0.5;            // no 1-in-256 miss
    try{ await applyMove(G.player, G.enemy, G.player.moves.find(m => m.id === id), true); } finally { Math.random = rnd; } await T.wait(80); };
  const bs = SET.battle; SET.battle = 2;
  try{
    if(chips("e") || chips("p")) throw new Error("a stat chip before anything happened: " + chips("e") + chips("p"));
    await use("kukreme");
    if(chips("e") !== "Saldırı ▼") throw new Error("after the roar the foe's panel shows '" + chips("e") + "', not 'Saldırı ▼'");
    await use("kukreme");
    if(chips("e") !== "Saldırı ▼▼") throw new Error("after two roars the foe's panel shows '" + chips("e") + "'");
    await use("kayakalkani");
    if(chips("p") !== "Savunma ▲▲") throw new Error("after the shield the player's panel shows '" + chips("p") + "', not 'Savunma ▲▲'");
    if(chips("e") !== "Saldırı ▼▼") throw new Error("the foe's chip did not last: '" + chips("e") + "'");
    resetVolatile(G.player); await T.wait(80);
    if(chips("p")) throw new Error("the chip stayed after the stages were cleared: " + chips("p"));
  } finally { SET.battle = bs; }
  G.over = true; T.fresh(); T.go("bahce"); await T.alive("after the stat chips");
  return "foe: Saldırı ▼, then ▼▼; player: Savunma ▲▲; gone with the stages";`);

await step("a gift comes up on a card of its own, not as a line of dialogue", `
  T.fresh(); T.go("bahce"); await T.wait(150); const had = G.bag.fidan || 0, gold = G.money;
  give("fidan", 2); give("pestil", 1); give("fidan", 1); giveMoney(50); gotCard({ic:"seal", name:"Su Mührü", note:"1/5"}); await T.wait(150);
  const el = document.querySelector("#got"), txt = el.textContent;
  if(el.classList.contains("hidden")) throw new Error("no card came up for a gift");
  for(const w of ["Kayısı Fidanı", "×3", "Pestil", "+50", "Su Mührü", "1/5"]) if(!txt.includes(w)) throw new Error("the card does not show " + w + ": " + txt);
  if(DLG.active) throw new Error("a gift opened the dialogue box");
  if(G.bag.fidan !== had + 3 || G.money !== gold + 50) throw new Error("the gift did not reach the bag or the purse");
  const d = NPCS.bahce.find(n => n.id === "dursun"), said = [], say0 = say;
  say = function(x){ for(const l of [].concat(x)) said.push(typeof l === "string" ? l : l.text); return Promise.resolve(); };   // what Dursun's sapling scene puts in the dialogue box
  try{ delete G.flags.g_fidan; await d.talk(d); } finally { say = say0; }
  if(said.some(l => /ald\u0131n/.test(l))) throw new Error("a line of dialogue still says what you got: " + said.find(l => /ald\u0131n/.test(l)));
  if(G.bag.fidan !== had + 5) throw new Error("Dursun's saplings did not arrive");
  // quest items lying on the ground: each comes up on the card too, and opens no dialogue
  const found = [];
  for(const area in PICKUPS){ T.fresh(); G.flags.q_sapka_a = G.flags.q_can_a = true; T.go(area); await T.wait(120);
    for(const p of PICKUPS[area]){ document.querySelector("#got").classList.add("hidden"); GOT = [];
      placePlayer(p.x, p.y, "down"); if(!pickupStep()) throw new Error("nothing was picked up at " + area + " " + p.x + "," + p.y);
      await T.wait(120); const c = document.querySelector("#got"), k = PICKUP_KIND[p.kind];
      if(c.classList.contains("hidden") || !c.textContent.includes(k.name) || !c.textContent.includes("Görev eşyası")) throw new Error("no quest card for " + p.flag + ": " + c.textContent);
      if(!c.querySelector("svg path")) throw new Error("the quest card for " + p.flag + " has no picture");
      if(DLG.active || G.cut) throw new Error("picking up " + p.flag + " opened the dialogue box");
      if(!G.flags[p.flag]) throw new Error(p.flag + " was not recorded");
      found.push(c.textContent.trim()); } }
  await T.alive("after the pickups");
  return "card: " + txt.trim() + " | quest items: " + found.join(" · ");`);

await step("opening and closing a menu plays its sound, and it is really heard on the effects' bus", `
  ensureAudio(); await T.wait(150);
  const an = AC.createAnalyser(); an.fftSize = 2048; BUS.ui.connect(an); const buf = new Float32Array(an.fftSize);
  const peakOf = async fn => { let p = 0; fn(); for(let i = 0; i < 9; i++){ await T.wait(30); an.getFloatTimeDomainData(buf); for(const v of buf) p = Math.max(p, Math.abs(v)); } await T.wait(120); return p; };
  T.fresh(); T.go("bahce"); await T.wait(200); const out = [];
  try{
    for(const [name, open, close] of [["map", openMap, closeMap], ["dex", openDex, closeDex], ["party", openParty, closeParty], ["bag", openBag, closeBag], ["quests", openQuests, closeQuests], ["settings", openSettings, closeSettings]]){
      const a = await peakOf(open); if(G.screen !== name) throw new Error(name + " did not open");
      const b = await peakOf(close); if(G.screen !== "world") throw new Error(name + " did not close: " + G.screen);
      if(a < 0.002) throw new Error("opening " + name + " plays no blip"); if(b < 0.002) throw new Error("closing " + name + " plays no blip");
      out.push(name + " " + a.toFixed(3) + "/" + b.toFixed(3)); }
  } finally { BUS.ui.disconnect(an); }
  return out.join(", ");`);

await step("every menu opens and closes", `
  T.fresh(); T.go("bahce"); await T.wait(200); const seen = [];
  for(const [o, c] of [[openParty, closeParty],[openBag, closeBag],[openDex, closeDex],[openMap, closeMap],[openQuests, closeQuests],[openSettings, closeSettings]]){
    o(); await T.wait(180); seen.push(G.screen); c(); await T.wait(120); }
  await T.alive("after the menus"); return seen.join(", ");`);

await step("every village and room draws, by day and (one) by night; a battle backdrop per climate", `
  T.fresh(); const ids = Object.keys(AREAS), seen = [];
  for(const id of ids){
    T.go(id); await T.wait(260); if(DLG.active){ for(let i = 0; i < 12 && DLG.active; i++){ T.key("Enter"); await T.wait(120); } }
    if(!AREAS[id].interior){ beginBattle([makeCombatant("sazkeler", {level:5})], null); await T.wait(320); G.over = true; G.battleDone = null; G.trainer = null; resumeWorld(); await T.wait(80); }
    seen.push(id); }
  const day = CLOCK; for(let t = 0; t < 300; t += 3){ CLOCK = t; if(nightF() > 0.95) break; }
  T.go("bahce"); await T.wait(300); beginBattle([makeCombatant("sazkeler", {level:5})], null); await T.wait(320); G.over = true; resumeWorld(); CLOCK = day;
  await T.alive("after the villages"); return seen.length + " areas";`);

await step("every gate draws, open and barred, and both its tiles lead out; every balloon and its hint", `
  T.fresh(); let n = 0, pois = 0; const cv = previewCanvas(400, 300);
  for(const id of Object.keys(AREAS)){ if(AREAS[id].interior) continue; T.go(id); await T.wait(120);
    withCtx(cv.getContext("2d"), ()=>{
      for(let y = 0; y < MAPH; y++) for(let x = 0; x < MAPW; x++) if(MAP[y][x] === T_GATE){
        if(!EXITS[x + "," + y]) throw new Error("a gate tile without an exit: " + id + " " + x + "," + y);
        const gi = gateInfo(x, y); if(!gi) continue; n++;
        if(!gi.name) throw new Error("a gate that does not say where it goes: " + id + " " + x + "," + y);
        for(const locked of [false, true]){ const g2 = Object.assign({}, gi, {locked});
          if(g2.side){ drawGateSide("far", 100, 120, g2); drawGateSide("near", 100, 120, g2); } else { drawGateFront("ground", 100, 120, g2); drawGateFront("front", 100, 120, g2); } } }
      for(const p of poisOf(id)){ pois++; poiIcon(p.k, 20, 20); if(!POI_INFO[p.k].h()) throw new Error("no hint for " + p.k); }
      poiIcon("quest", 20, 20); });
    drawPois(0, 0); }
  if(n < 8) throw new Error("only " + n + " gates found");
  await T.alive("after the gates"); return n + " gates, " + pois + " balloons";`);

await step("every creature in every mood, every person and portrait", `
  const cv = previewCanvas(120, 110), moods = ["idle","still","happy","attack","hurt","tired","sick","dizzy","sleep","faint"];
  withCtx(cv.getContext("2d"), ()=>{
    for(const id of DEX_ORDER) for(const m of moods) for(const f of [1,-1]) drawCreature(id, 60, 55, 0.8, f, m);
    for(const id of DEX_ORDER) for(const w of [1,2,3]) for(const m of ["idle","hurt","faint"]) drawCreature(id, 60, 55, 0.8, 1, m, w);       // worn faces
    for(const k of ["leaf","petal","feather","fur","scale","drop","puddle","ember","ash","wisp","chip","crumb","confetti","star"]) shedShape(k, 5, "#8fae4a");
    for(const id of DEX_ORDER) for(const f of [1,-1,0.2]){                                                                       // fallen, falling, hopping, mid-spin
      drawCreature(id, 60, 55, 0.8, f, "faint", {wear:3, fall:1}); drawCreature(id, 60, 55, 0.8, f, "faint", {wear:1, fall:0.5});
      drawCreature(id, 60, 55, 0.8, f, "happy", {wear:2, lift:24}); }
    for(const k in LOOKS){ for(const d of ["down","up","left","right"]) for(const mv of [false,true]) drawAvatar(40, 40, d, mv, 0.3, LOOKS[k]);
      for(const m of Object.keys(PORTRAIT_MOODS)) drawPortrait(LOOKS[k], m, 0.6); } });
  return DEX_ORDER.length + " creatures x " + moods.length + " moods, " + Object.keys(LOOKS).length + " looks";`);

await step("every name fits its look: women, men and children are drawn as such; the map figure and the portrait agree", `
  const FEM = "Zeliha Nine Irmak Derya Elif Gülsüm Hatice Zehra Yaprak Cemile Zeynep Fatma Gülizar Medine Hacer Emine Dudu Fadime Hatun Şerife Cemre".split(" ");
  const MASC = "Poyraz Kerem Sami Dursun Hasan Dede Nuri Amca Rıza Cemal Kaya Alaz Eren Hüseyin Davut Ali İhsan Sadık Halil Yusuf Sabri Kemal Nazım Bekir Osman Hilmi Hıdır Sedat".split(" ");
  const EITHER = ["Kürek","Kazma","Balyoz","Çapa","Bel","Külünk","Maşa","Dolmuşçu","Şifacı","Gezgin Şifacı"];   // nicknames and trades: any look will do
  const KIDS = ["Elif","Cemre"];
  const womanly = L => L.style === "scarf" || L.style === "long" || L.style === "tails";
  const names = new Set(Object.keys(WHO_LOOK)); for(const k in TRAINERS) names.add(TRAINERS[k].name);
  for(const who of names){
    const L = LOOKS[WHO_LOOK[who]]; if(!L) throw new Error(who + " has no look for the dialogue box (WHO_LOOK)");
    if(EITHER.includes(who)) continue;
    const w = who.split(" "), f = w.some(x => FEM.includes(x)), m = w.some(x => MASC.includes(x));
    if(f === m) throw new Error("is '" + who + "' a woman's or a man's name? Add it to the lists of this step in tools/release-check.mjs");
    if(f && !womanly(L)) throw new Error(who + " is a woman's name but the look '" + WHO_LOOK[who] + "' reads as a man");
    if(m && (womanly(L) || L.dress)) throw new Error(who + " is a man's name but the look '" + WHO_LOOK[who] + "' reads as a woman");
    if(KIDS.includes(who) !== !!L.kid) throw new Error(who + (L.kid ? " is drawn as a child but is not one" : " is a child but is drawn as a grown-up"));
  }
  let n = 0;
  for(const area in NPCS) for(const npc of NPCS[area]){
    const who = npc.trainer ? TRAINERS[npc.trainer].name : (npc.talk && npc.talk.who); if(!who) continue; n++;
    if(typeof npc.look === "string" && WHO_LOOK[who] !== npc.look)
      throw new Error(who + " (" + npc.id + ") is drawn as '" + npc.look + "' on the map but as '" + WHO_LOOK[who] + "' in the dialogue box");
  }
  return names.size + " names, " + n + " people on the map checked against their names";`);

await step("walking: a few steps on foot", `
  T.fresh(); T.go("bahce"); await T.wait(250); const w = G.world, from = w.tx + "," + w.ty;
  for(const k of ["ArrowRight","ArrowDown","ArrowLeft","ArrowUp"]){
    document.dispatchEvent(new KeyboardEvent("keydown", {key:k, bubbles:true})); await T.wait(650);
    document.dispatchEvent(new KeyboardEvent("keyup", {key:k, bubbles:true})); await T.wait(120);
    if(G.screen !== "world"){ G.over = true; resumeWorld(); await T.wait(100); }
    if(w.tx + "," + w.ty !== from) break; }
  if(w.tx + "," + w.ty === from) throw new Error("the player did not move from " + from);
  await T.alive("after walking"); return from + " to " + w.tx + "," + w.ty;`);

await step("walking is even: no frame stands still between tiles, a tile takes the time it should, a frame is cheap", `
  T.fresh(); T.go("bahce"); await T.wait(200);
  let row = -1, x0 = 0, best = 0;                       // the longest straight stretch of road
  for(let y = 0; y < MAPH; y++){ let run = 0; for(let x = 0; x < MAPW; x++){ if(MAP[y][x] === T_PATH && !npcAt(x, y)){ run++; if(run > best){ best = run; row = y; x0 = x - run + 1; } } else run = 0; } }
  placePlayer(x0, row, "right"); const w = G.world; w.encCD = 999; await T.wait(300);
  const adv = [], work = []; let lp = null, on = false; const orig = loop;
  loop = function(t){ const a = performance.now(); orig(t); if(on){ work.push(performance.now() - a); if(lp != null) adv.push(Math.abs(w.px - lp)); lp = w.px; } };
  document.dispatchEvent(new KeyboardEvent("keydown", {key:"ArrowRight", bubbles:true})); await T.wait(350);
  on = true; const px0 = w.px, t0 = performance.now(); await T.wait(Math.min(2200, (best - 8) * 160));
  on = false; const tiles = +((w.px - px0) / TILE).toFixed(1), ms = performance.now() - t0;
  document.dispatchEvent(new KeyboardEvent("keyup", {key:"ArrowRight", bubbles:true})); loop = orig; await T.wait(200);
  const still = adv.filter(d => d < 0.05).length, per = ms / Math.max(1, tiles), avg = work.reduce((a, b) => a + b, 0) / Math.max(1, work.length);
  if(tiles < 6) throw new Error("walked only " + tiles + " tiles along a road of " + best);
  if(still > Math.max(1, tiles * 0.1)) throw new Error(still + " frames stood still over " + tiles + " tiles (the player must glide from tile to tile)");
  if(per > 176) throw new Error("a tile takes " + per.toFixed(0) + " ms; it should take about 160");
  if(avg > 10) throw new Error("a frame costs " + avg.toFixed(1) + " ms of script on this machine");
  return tiles + " tiles, " + still + " still frames, " + per.toFixed(0) + " ms per tile, " + avg.toFixed(1) + " ms of script per frame";`);

if (errors.length) console.log("Uncaught errors seen:\n  " + [...new Set(errors)].join("\n  "));
console.log(failed ? `\nFAILED: ${failed} check(s). Do not release.` : "\nAll checks passed.");
ws.close(); finish(failed ? 1 : 0);
