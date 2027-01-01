(() => {
  if (document.getElementById("nova-float-host")) {
    window.dispatchEvent(new CustomEvent("nova-float-toggle"));
    return;
  }

  const host = document.createElement("div");
  host.id = "nova-float-host";
  host.style.cssText = "all:initial;position:fixed;z-index:2147483647;right:22px;bottom:22px;";
  (document.documentElement || document.body).appendChild(host);
  const shadow = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    :host{all:initial;color-scheme:dark;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    *{box-sizing:border-box}
    .launcher{position:fixed;right:22px;bottom:22px;width:48px;height:48px;border:1px solid #a78bfa88;border-radius:16px;background:linear-gradient(145deg,#8b5cf6,#5941b8);color:white;font-size:20px;font-weight:800;box-shadow:0 12px 35px #0008;cursor:pointer}
    .window{position:fixed;right:22px;bottom:82px;width:330px;max-width:calc(100vw - 24px);height:440px;max-height:calc(100vh - 110px);min-height:300px;display:flex;flex-direction:column;overflow:hidden;resize:both;border:1px solid #39344f;border-radius:18px;background:#0d0e17;color:#f4f2ff;box-shadow:0 24px 80px #0009,0 0 0 1px #ffffff08;backdrop-filter:blur(18px)}
    .window[hidden],.launcher[hidden]{display:none}
    .top{display:flex;align-items:center;gap:9px;min-height:52px;padding:0 12px;border-bottom:1px solid #28283a;background:linear-gradient(100deg,#171525,#10111b);cursor:move;touch-action:none;user-select:none}
    .mark{display:grid;place-items:center;width:27px;height:27px;border-radius:9px;background:#2a2141;color:#c4b5fd;font-weight:850}
    .brand{font-size:11px;font-weight:800;letter-spacing:1px}.brand em{color:#a78bfa;font-style:normal}
    .spacer{flex:1}.control{width:27px;height:27px;border:0;border-radius:8px;background:#ffffff0b;color:#aaa9bb;font-size:15px;cursor:pointer}.control:hover{background:#ffffff18;color:white}
    .tabs{display:flex;gap:5px;padding:9px 10px;border-bottom:1px solid #242536;overflow-x:auto;scrollbar-width:none}.tab{flex:none;padding:7px 9px;border:1px solid transparent;border-radius:8px;background:transparent;color:#999aad;font-size:10px;font-weight:650;cursor:pointer}.tab[aria-selected=true]{border-color:#514077;background:#29213d;color:#e5dcff}
    .body{flex:1;min-height:0;overflow:auto;padding:14px;scrollbar-width:thin;scrollbar-color:#49415f transparent}
    .app-title{margin:0 0 5px;font-size:17px;letter-spacing:-.4px}.hint{margin:0 0 14px;color:#9293a6;font-size:10px;line-height:1.5}
    .field{width:100%;min-width:0;padding:11px 12px;border:1px solid #303044;border-radius:10px;outline:none;background:#151622;color:#f5f3ff;font:inherit;font-size:13px}.field:focus{border-color:#8b72d7;box-shadow:0 0 0 3px #8b5cf622}
    .display{padding:16px 12px;margin-bottom:10px;border:1px solid #29283a;border-radius:12px;background:#141522;text-align:right;font-size:26px;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
    .keys{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.key{min-height:39px;border:1px solid #2b2b3c;border-radius:9px;background:#191a28;color:#f0edff;font-size:13px;cursor:pointer}.key:hover{background:#29243a}.key.op{color:#c4b5fd;background:#211d31}.key.equal{background:#7456cb;border-color:#7456cb;color:white}
    .row{display:flex;gap:8px;align-items:center}.row>*{flex:1}.action{padding:10px 12px;border:1px solid #54447e;border-radius:9px;background:#29213e;color:#e5dcff;font-size:11px;font-weight:700;cursor:pointer}.action.primary{background:#7456cb;color:white}.action.muted{border-color:#303044;background:#191a28;color:#c3c2d0}
    .timer{text-align:center;padding:24px 0 18px}.time{font-size:43px;font-weight:750;letter-spacing:-2px;font-variant-numeric:tabular-nums}.timer-label{margin-top:5px;color:#a78bfa;font-size:10px;letter-spacing:1px;text-transform:uppercase}
    textarea.field{min-height:170px;resize:vertical;line-height:1.5}.status{min-height:15px;margin-top:8px;color:#8f90a3;font-size:10px}
    .converter-result{margin-top:12px;padding:13px;border:1px solid #302b43;border-radius:10px;background:#171523;color:#d9ccff;font-size:18px;font-weight:700;overflow-wrap:anywhere}
    .footer{padding:8px 12px;border-top:1px solid #252536;color:#77798c;font-size:9px;text-align:center}
    @media(max-width:480px){.window{right:8px;bottom:68px;width:min(330px,calc(100vw - 16px));max-height:calc(100vh - 82px)}.launcher{right:12px;bottom:12px}}
    @media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important;transition:none!important}}
  `;
  shadow.append(style);

  const launcher = document.createElement("button");
  launcher.className = "launcher";
  launcher.type = "button";
  launcher.title = "Open NOVA Float";
  launcher.setAttribute("aria-label", "Open NOVA Float");
  launcher.textContent = "N";
  const panel = document.createElement("section");
  panel.className = "window";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "NOVA Float mini apps");
  panel.innerHTML = `
    <header class="top">
      <div class="mark">N</div><div class="brand">NOVA <em>FLOAT</em></div><div class="spacer"></div>
      <button class="control minimize" title="Minimize" aria-label="Minimize">−</button>
      <button class="control close" title="Close" aria-label="Close">×</button>
    </header>
    <nav class="tabs" aria-label="Mini apps">
      <button class="tab" data-app="calc" aria-selected="true">Calculator</button>
      <button class="tab" data-app="timer" aria-selected="false">Timer</button>
      <button class="tab" data-app="notes" aria-selected="false">Notes</button>
      <button class="tab" data-app="convert" aria-selected="false">Convert</button>
      <button class="tab" data-app="watch" aria-selected="false">Watch</button>
    </nav>
    <main class="body"></main>
    <footer class="footer">A small workspace, wherever you browse.</footer>`;
  shadow.append(launcher, panel);
  launcher.hidden = true;
  const body = panel.querySelector(".body");
  const tabs = [...panel.querySelectorAll(".tab")];
  let activeApp = "calc";
  let calcExpression = "";
  let timerSeconds = 25 * 60;
  let timerRemaining = timerSeconds;
  let timerHandle = null;
  let timerRunning = false;
  let watchStart = 0;
  let watchElapsed = 0;
  let watchHandle = null;

  const safeText = (value) => String(value).replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
  };
  function render() {
    tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.app === activeApp)));
    if (activeApp === "calc") renderCalc();
    if (activeApp === "timer") renderTimer();
    if (activeApp === "notes") renderNotes();
    if (activeApp === "convert") renderConvert();
    if (activeApp === "watch") renderWatch();
  }
  function renderCalc() {
    body.innerHTML = `<h2 class="app-title">Quick Calculator</h2><p class="hint">A simple calculator for everyday maths.</p>
      <div class="display" aria-live="polite">${safeText(calcExpression || "0")}</div>
      <div class="keys">${["AC","⌫","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","(",")","="].map((key) => `<button class="key ${["÷","×","−","+","%"].includes(key)?"op":""} ${key==="="?"equal":""}" data-key="${key}">${key}</button>`).join("")}</div>
      <p class="status">Tip: use your keyboard while this panel is open.</p>`;
    body.querySelectorAll("[data-key]").forEach((button) => button.addEventListener("click", () => calcKey(button.dataset.key)));
  }
  function calculate(expression) {
    const tokens = expression.replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-").match(/\d*\.?\d+|[()+\-*/%]/g);
    if (!tokens || tokens.join("") !== expression.replace(/\s/g,"").replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-")) throw new Error("Invalid expression");
    let index = 0;
    function primary() {
      const token = tokens[index++];
      if (token === "(") { const value = addSub(); if (tokens[index++] !== ")") throw new Error("Missing )"); return value; }
      if (token === "-") return -primary();
      if (token === "+") return primary();
      if (token === undefined || !/^\d*\.?\d+$/.test(token)) throw new Error("Expected a number");
      return Number(token);
    }
    function mulDiv() {
      let value = primary();
      while (["*","/","%"].includes(tokens[index])) {
        const op = tokens[index++], right = primary();
        if ((op === "/" || op === "%") && right === 0) throw new Error("Cannot divide by zero");
        value = op === "*" ? value * right : op === "/" ? value / right : value % right;
      }
      return value;
    }
    function addSub() {
      let value = mulDiv();
      while (tokens[index] === "+" || tokens[index] === "-") {
        const op = tokens[index++], right = mulDiv();
        value = op === "+" ? value + right : value - right;
      }
      return value;
    }
    const result = addSub();
    if (index !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid calculation");
    return Number(result.toPrecision(12)).toString();
  }
  function calcKey(key) {
    if (key === "AC") calcExpression = "";
    else if (key === "⌫") calcExpression = calcExpression.slice(0, -1);
    else if (key === "=") {
      try { calcExpression = calculate(calcExpression); }
      catch (error) { calcExpression = error.message === "Cannot divide by zero" ? "Cannot divide by zero" : "Invalid expression"; }
    } else if (calcExpression.length < 70) calcExpression += key;
    renderCalc();
  }
  function renderTimer() {
    body.innerHTML = `<h2 class="app-title">Focus Timer</h2><p class="hint">A quiet countdown for focused work or breaks.</p>
      <div class="timer"><div class="time">${formatTime(timerRemaining)}</div><div class="timer-label">${timerRunning?"FOCUS SESSION RUNNING":"READY WHEN YOU ARE"}</div></div>
      <div class="row"><button class="action primary" data-action="toggle">${timerRunning?"Pause":"Start"}</button><button class="action muted" data-action="reset">Reset</button></div>
      <div class="row" style="margin-top:12px"><button class="action muted" data-min="5">5 min</button><button class="action muted" data-min="15">15 min</button><button class="action muted" data-min="25">25 min</button></div>
      <p class="status">Timer runs while this page is open. Browser background throttling may affect precision.</p>`;
    body.querySelector('[data-action="toggle"]').addEventListener("click", toggleTimer);
    body.querySelector('[data-action="reset"]').addEventListener("click", () => { stopTimer(); timerRemaining=timerSeconds; renderTimer(); });
    body.querySelectorAll("[data-min]").forEach((button) => button.addEventListener("click", () => { stopTimer(); timerSeconds=Number(button.dataset.min)*60; timerRemaining=timerSeconds; renderTimer(); }));
  }
  function stopTimer() { if (timerHandle) clearInterval(timerHandle); timerHandle=null; timerRunning=false; }
  function toggleTimer() {
    if (timerRunning) { stopTimer(); renderTimer(); return; }
    if (timerRemaining <= 0) timerRemaining=timerSeconds;
    timerRunning=true;
    timerHandle=setInterval(() => {
      timerRemaining=Math.max(0,timerRemaining-1);
      if (timerRemaining===0) { stopTimer(); try { chrome.runtime.sendMessage({type:"NOVA_FLOAT_TIMER_DONE"}); } catch {} }
      if (activeApp==="timer") renderTimer();
    },1000);
    renderTimer();
  }
  async function renderNotes() {
    body.innerHTML = `<h2 class="app-title">Quick Notes</h2><p class="hint">Your note is saved locally in this browser.</p><textarea class="field" id="nova-note" placeholder="Write a thought, link or reminder…"></textarea><div class="status" id="note-status">Loading saved note…</div><div class="row"><button class="action muted" id="clear-note">Clear note</button><button class="action primary" id="save-note">Save now</button></div>`;
    const area=body.querySelector("#nova-note"), status=body.querySelector("#note-status");
    try { const saved=await chrome.storage.local.get("novaFloatNote"); area.value=saved.novaFloatNote||""; status.textContent="Saved locally on this browser."; }
    catch { status.textContent="Local storage is unavailable in this browser."; }
    let saveHandle=null;
    const save=async()=>{ try { await chrome.storage.local.set({novaFloatNote:area.value}); status.textContent="Saved locally."; } catch { status.textContent="Could not save this note."; } };
    area.addEventListener("input",()=>{status.textContent="Unsaved changes…";clearTimeout(saveHandle);saveHandle=setTimeout(save,450);});
    body.querySelector("#save-note").addEventListener("click",save);
    body.querySelector("#clear-note").addEventListener("click",()=>{area.value="";save();});
  }
  function renderConvert() {
    body.innerHTML = `<h2 class="app-title">Unit Converter</h2><p class="hint">Convert common units without leaving your page.</p>
      <label class="hint" for="convert-value">Value</label><input class="field" id="convert-value" type="number" value="1" step="any">
      <div style="height:10px"></div><label class="hint" for="convert-kind">Conversion</label><select class="field" id="convert-kind"><option value="km-mi">Kilometres → Miles</option><option value="mi-km">Miles → Kilometres</option><option value="kg-lb">Kilograms → Pounds</option><option value="lb-kg">Pounds → Kilograms</option><option value="c-f">Celsius → Fahrenheit</option><option value="f-c">Fahrenheit → Celsius</option><option value="cm-in">Centimetres → Inches</option><option value="in-cm">Inches → Centimetres</option></select>
      <div class="converter-result" id="convert-result" aria-live="polite">1 km = 0.621371 mi</div>`;
    const value=body.querySelector("#convert-value"), kind=body.querySelector("#convert-kind"), result=body.querySelector("#convert-result");
    const conversions={"km-mi":[.621371,"mi"],"mi-km":[1.60934,"km"],"kg-lb":[2.20462,"lb"],"lb-kg":[.453592,"kg"],"cm-in":[.393701,"in"],"in-cm":[2.54,"cm"],"c-f":[null,"°F"],"f-c":[null,"°C"]};
    const update=()=>{const n=Number(value.value);if(!Number.isFinite(n)){result.textContent="Enter a valid number";return;}const [factor,unit]=conversions[kind.value];const out=kind.value==="c-f"?n*9/5+32:kind.value==="f-c"?(n-32)*5/9:n*factor;result.textContent=out.toLocaleString(undefined,{maximumFractionDigits:6})+" "+unit;};
    value.addEventListener("input",update);kind.addEventListener("change",update);update();
  }
  function renderWatch() {
    const elapsed=watchElapsed+(watchStart?Date.now()-watchStart:0);
    const tenths=Math.floor(elapsed/100)%10, seconds=Math.floor(elapsed/1000);
    body.innerHTML = `<h2 class="app-title">Stopwatch</h2><p class="hint">Track elapsed time for a task or session.</p><div class="timer"><div class="time">${formatTime(Math.floor(seconds/60))}:${String(seconds%60).padStart(2,"0")}<span style="font-size:20px;color:#a78bfa">.${tenths}</span></div><div class="timer-label">${watchStart?"STOPWATCH RUNNING":"READY"}</div></div><div class="row"><button class="action primary" data-watch="toggle">${watchStart?"Pause":"Start"}</button><button class="action muted" data-watch="reset">Reset</button></div>`;
    body.querySelector('[data-watch="toggle"]').addEventListener("click",()=>{if(watchStart){watchElapsed+=Date.now()-watchStart;watchStart=0;if(watchHandle)clearInterval(watchHandle);watchHandle=null;}else{watchStart=Date.now();watchHandle=setInterval(()=>{if(activeApp==="watch")renderWatch();},100); }renderWatch();});
    body.querySelector('[data-watch="reset"]').addEventListener("click",()=>{watchStart=0;watchElapsed=0;if(watchHandle)clearInterval(watchHandle);watchHandle=null;renderWatch();});
  }

  function setApp(app) { activeApp=app; render(); }
  tabs.forEach((tab)=>tab.addEventListener("click",()=>setApp(tab.dataset.app)));
  launcher.addEventListener("click",()=>{panel.hidden=!panel.hidden;launcher.hidden=!panel.hidden;if(!panel.hidden)render();});
  panel.querySelector(".close").addEventListener("click",()=>{panel.hidden=true;launcher.hidden=false;});
  panel.querySelector(".minimize").addEventListener("click",()=>{panel.hidden=true;launcher.hidden=false;});
  let drag=null;
  const header=panel.querySelector(".top");
  header.addEventListener("pointerdown",(event)=>{if(event.target.closest("button"))return;const rect=panel.getBoundingClientRect();drag={x:event.clientX-rect.left,y:event.clientY-rect.top};header.setPointerCapture(event.pointerId);});
  header.addEventListener("pointermove",(event)=>{if(!drag)return;const x=Math.max(6,Math.min(window.innerWidth-panel.offsetWidth-6,event.clientX-drag.x));const y=Math.max(6,Math.min(window.innerHeight-70,event.clientY-drag.y));panel.style.left=x+"px";panel.style.top=y+"px";panel.style.right="auto";panel.style.bottom="auto";});
  header.addEventListener("pointerup",()=>{drag=null;});
  window.addEventListener("nova-float-toggle",()=>{panel.hidden=!panel.hidden;launcher.hidden=!panel.hidden;});
  document.addEventListener("keydown",(event)=>{if(event.key==="Escape"&&!panel.hidden){panel.hidden=true;launcher.hidden=false;}});
  render();
})();
