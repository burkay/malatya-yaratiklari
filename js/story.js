"use strict";
/* ============================================================
   story — dialogue box + story flags.
   This file is the engine; the cast and scripts are in npcs.js / act1.js.

   say("text")                          one line, no speaker
   say({who:"Şifacı", text:"…"})        a named speaker
   say([line, line, …])                 several lines in a row
   ask(line, ["Evet","Hayır"], {cancel:1})  → Promise<chosen index>
   Both return a Promise that resolves when the box closes, so scripts read
   top-to-bottom:   await say(...);  if(await ask(...)===0){ … }
   ============================================================ */
const DLG={ active:false, queue:[], cur:null, shown:0, acc:0, done:false,
            resolve:null, choices:null, cancel:null, pick:0 };
const dlgEl=$("#dialog"), dlgWho=$("#dialog .who"), dlgTxt=$("#dialog .txt"),
      dlgNext=$("#dialog .next"), dlgCh=$("#dialog-choices"), dlgFace=$("#dialog .face");
const TEXT_CPS=[26,48,110,Infinity];                // SET.text → characters per second

function say(lines){ return runDialog(lines, null, null); }
function ask(line, choices, opt){ return runDialog(line, choices, opt&&opt.cancel!=null ? opt.cancel : null); }

// {ad} in any line becomes the player's name
const fillText = s=>String(s).replace(/\{ad\}/g, G.name||"Gezgin");
function runDialog(lines, choices, cancel){
  const arr=(Array.isArray(lines)?lines:[lines])
    .map(l=> typeof l==="string" ? {who:"", text:fillText(l)} : {who:l.who||"", text:fillText(l.text), mood:l.mood});
  return new Promise(res=>{
    DLG.queue=arr; DLG.choices=choices; DLG.cancel=cancel; DLG.pick=0;
    DLG.resolve=res; DLG.active=true;
    pressed.clear();                                // stop walking while someone talks
    const ae=document.activeElement;                // a focused button would eat Space/Enter
    if(ae && ae!==document.body && ae.blur) ae.blur();
    dlgEl.classList.remove("hidden");
    nextLine();
  });
}
function nextLine(){
  DLG.cur=DLG.queue.shift(); DLG.shown=0; DLG.acc=0; DLG.done=false;
  dlgWho.textContent=DLG.cur.who||"";
  dlgWho.classList.toggle("hidden", !DLG.cur.who);
  // portrait: the speaker's head and shoulders, if we know what they look like.
  // A line can name its expression ({who,text,mood}); otherwise lineMood reads it off the text.
  const look=LOOKS[WHO_LOOK[DLG.cur.who]];
  DLG.look=look||null; DLG.mood=look ? (DLG.cur.mood||lineMood(DLG.cur.text,look)) : null;
  dlgFace.classList.toggle("hidden", !look);
  paintFace();
  dlgTxt.textContent="";
  dlgNext.classList.add("hidden");
  dlgCh.classList.add("hidden"); dlgCh.innerHTML="";
}
// The portrait is redrawn every frame: it blinks, and its mouth moves while the line is being typed.
function paintFace(){
  const look=DLG.look; if(!look || !DLG.cur) return;
  const c=dlgFace.getContext("2d"), s=dlgFace.width/64;
  c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,dlgFace.width,dlgFace.height);
  c.setTransform(s,0,0,s,0,0);
  const ch=DLG.cur.text[DLG.shown-1]||"";
  const talk = (DLG.done || !/[^\s.,;:!?…"']/.test(ch)) ? 0 : 0.35+0.65*Math.abs(Math.sin(CLOCK*12));
  withCtx(c, ()=>drawPortrait(look, DLG.mood, talk));
}
// typewriter — driven by the main loop so it pauses with the tab
function stepDialog(dt){
  if(DLG.active) paintFace();
  if(!DLG.active || DLG.done) return;
  const full=DLG.cur.text, cps=TEXT_CPS[SET.text]||48;
  DLG.acc+=dt*cps;
  const n = cps===Infinity ? full.length : Math.min(full.length, Math.floor(DLG.acc));
  if(n>DLG.shown){
    if(cps!==Infinity && (n%3)===0 && full[n-1]!==" ") sfx("blip");
    DLG.shown=n; dlgTxt.textContent=full.slice(0,n);
  }
  if(DLG.shown>=full.length) lineDone();
}
function lineDone(){
  DLG.done=true; dlgTxt.textContent=DLG.cur.text;
  if(!DLG.queue.length && DLG.choices) showChoices();
  else dlgNext.classList.remove("hidden");
}
function showChoices(){
  dlgCh.innerHTML="";
  DLG.choices.forEach((label,i)=>{
    const b=document.createElement("button");
    b.textContent=label; b.classList.toggle("on", i===DLG.pick);
    b.addEventListener("click",e=>{ e.stopPropagation(); pickChoice(i); });
    dlgCh.appendChild(b);
  });
  dlgCh.classList.remove("hidden");
}
function moveChoice(d){
  if(!DLG.active || !DLG.done || !DLG.choices || DLG.queue.length) return;
  const n=DLG.choices.length;
  DLG.pick=(DLG.pick+d+n)%n; sfx("select");
  [...dlgCh.children].forEach((b,i)=>b.classList.toggle("on", i===DLG.pick));
}
function pickChoice(i){ sfx(i===DLG.cancel?"cancel":"select"); closeDialog(i); }
// confirm key / tap: finish the line → next line → choose / close
function dialogAdvance(){
  if(!DLG.active) return;
  if(!DLG.done){ DLG.shown=DLG.cur.text.length; lineDone(); return; }
  if(!DLG.queue.length && DLG.choices){ pickChoice(DLG.pick); return; }
  sfx("select");
  if(DLG.queue.length) nextLine(); else closeDialog(undefined);
}
// cancel key: finish the line, or take the "cancel" choice if the prompt has one
function dialogCancel(){
  if(!DLG.active) return;
  if(!DLG.done){ DLG.shown=DLG.cur.text.length; lineDone(); return; }
  if(!DLG.queue.length && DLG.choices){ if(DLG.cancel!=null) pickChoice(DLG.cancel); return; }
  dialogAdvance();
}
function closeDialog(val){
  DLG.active=false; DLG.choices=null;
  dlgEl.classList.add("hidden"); dlgCh.classList.add("hidden");
  pressed.clear();
  const r=DLG.resolve; DLG.resolve=null;
  if(r) r(val);
}
dlgEl.addEventListener("click",()=>{ ensureAudio(); dialogAdvance(); });

/* ---------- story flags (persisted per save slot) ---------- */
const flag = k=>G.flags[k];
function setFlag(k,v){ G.flags[k]= v===undefined ? true : v; saveGame(); }
