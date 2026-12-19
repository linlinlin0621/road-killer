
let sfxEnabled = true;
let sharedAudioCtx = null;
let audioUnlocked = false;

function getAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

function unlockAudioContext() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    audioUnlocked = true;
    syncSoundButtonsUI();
    return true;
  } catch (_) {
    return false;
  }
}

function syncSoundButtonsUI() {
  const coverBtn = document.getElementById("coverSoundBtn");
  if (coverBtn) {
    if (!sfxEnabled) {
      coverBtn.textContent = "🔇 喇叭音效：靜音";
      coverBtn.classList.add("is-muted");
    } else if (!audioUnlocked) {
      coverBtn.textContent = "🔊 點一下開啟喇叭音效";
      coverBtn.classList.remove("is-muted");
    } else {
      coverBtn.textContent = "🔊 喇叭音效：開（叭叭叭）";
      coverBtn.classList.remove("is-muted");
    }
  }
  const navBtn = document.getElementById("soundToggleBtn");
  if (navBtn) {
    navBtn.textContent = sfxEnabled ? "🔊 音效開" : "🔇 音效靜音";
  }
}

// 卡通汽車三連按喇叭音效（叭！叭！叭！）
function playCarHornSfx() {
  if (!sfxEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx || ctx.state === "suspended") return;
    const now = ctx.currentTime;
    const bursts = [
      { start: 0.0, dur: 0.13 },
      { start: 0.18, dur: 0.13 },
      { start: 0.36, dur: 0.22 }
    ];
    bursts.forEach((b) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = "sawtooth";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(415, now + b.start);
      osc2.frequency.setValueAtTime(523, now + b.start);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1450, now + b.start);

      gain.gain.setValueAtTime(0.001, now + b.start);
      gain.gain.linearRampToValueAtTime(0.11, now + b.start + 0.02);
      gain.gain.setValueAtTime(0.10, now + b.start + b.dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + b.start + b.dur);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now + b.start);
      osc2.start(now + b.start);
      osc1.stop(now + b.start + b.dur + 0.01);
      osc2.stop(now + b.start + b.dur + 0.01);
    });
  } catch (_) {}
}
window.playCarHornSfx = playCarHornSfx;

function playGameSfx(type) {
  if (!sfxEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "enter") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === "correct") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "wrong") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(160, now + 0.2);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch (_) {}
}
window.playGameSfx = playGameSfx;

// 封面同步零碰撞車流控制器（直行車遇到逆向車按喇叭「叭叭叭！」並安全閃避，絕不撞到逆向車或機車）
function initCoverTrafficAnimation() {
  const cover = document.getElementById("gameCoverOverlay");
  const wrongCar = document.getElementById("coverWrongCar");
  const pinkCar = document.getElementById("coverPinkCar");
  const moto = document.getElementById("coverMoto");
  const hornBubble = document.getElementById("coverHornBubble");
  if (!cover || !wrongCar || !pinkCar || !moto) return;

  const CYCLE = 10.5; // 秒（全部車輛共用同一個同步週期，保證永遠零碰撞）
  let simTime = 1.8;  // 進站瞬間就有三台車活躍在畫面上，約 1.6 秒後就能看到閃避＋喇叭
  let lastTs = null;
  let honkedInCycle = false;

  const smoothstep = (v) => {
    const t = Math.max(0, Math.min(1, v));
    return t * t * (3 - 2 * t);
  };

  function tick(ts) {
    if (lastTs === null) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    const isVisible = !cover.classList.contains("is-hidden");
    if (isVisible) {
      simTime += dt;
      if (simTime >= CYCLE) {
        simTime -= CYCLE;
        honkedInCycle = false;
      }

      const t = simTime;

      // 1) 黃色檔車（外側順向車道提前安全通過，與粉紅車閃避時永遠相距 >450px）
      if (t >= 0.0 && t <= 5.2) {
        const xm = -160 + t * 276.9;
        moto.setAttribute("transform", `translate(${xm.toFixed(1)}, 642) scale(1.05)`);
        moto.style.opacity = "1";
      } else {
        moto.setAttribute("transform", "translate(-320, 642) scale(1.05)");
        moto.style.opacity = "0";
      }

      // 2) 逆向橘紅轎車（誤闖順向內側車道，向左逆向行駛並略帶搖晃）
      if (t >= 1.2 && t <= 8.6) {
        const xw = 1280 - (t - 1.2) * 200.0;
        const wobbleY = Math.sin(t * 7.5) * 2.2;
        const wobbleDeg = Math.sin(t * 6.0) * 2.0;
        wrongCar.setAttribute("transform", `translate(${xw.toFixed(1)}, ${(603 + wobbleY).toFixed(1)}) scale(1.05) rotate(${wobbleDeg.toFixed(1)}, 60, 30)`);
        wrongCar.style.opacity = "1";
      } else {
        wrongCar.setAttribute("transform", "translate(1420, 603) scale(1.05)");
        wrongCar.style.opacity = "0";
      }

      // 3) 粉紅直行轎車（順向內側車道向右行駛 → 看到逆向車按喇叭叭叭叭！→ 切入空曠外側車道閃避 → 切回內側）
      if (t >= 0.8 && t <= 9.4) {
        const xp = -200 + (t - 0.8) * 172.1;
        let laneShift = 0;
        let tilt = 0;
        if (t >= 3.4 && t < 4.1) {
          const p = (t - 3.4) / 0.7;
          laneShift = smoothstep(p);
          tilt = Math.sin(p * Math.PI) * 7.0;
        } else if (t >= 4.1 && t < 5.8) {
          laneShift = 1.0;
          tilt = 0;
        } else if (t >= 5.8 && t < 6.5) {
          const p = (t - 5.8) / 0.7;
          laneShift = 1.0 - smoothstep(p);
          tilt = -Math.sin(p * Math.PI) * 6.0;
        }
        const yp = 601 + laneShift * 46.0;
        pinkCar.setAttribute("transform", `translate(${xp.toFixed(1)}, ${yp.toFixed(1)}) scale(1.08) rotate(${tilt.toFixed(1)}, 60, 30)`);
        pinkCar.style.opacity = "1";
      } else {
        pinkCar.setAttribute("transform", "translate(-320, 601) scale(1.08)");
        pinkCar.style.opacity = "0";
      }

      // 4) 喇叭氣泡與「叭叭叭！」音效觸發（t = 3.4s ~ 4.9s）
      if (t >= 3.4 && t <= 4.9) {
        if (hornBubble) hornBubble.classList.add("is-honking");
        if (!honkedInCycle) {
          honkedInCycle = true;
          playCarHornSfx();
        }
      } else {
        if (hornBubble) hornBubble.classList.remove("is-honking");
      }
    } else if (hornBubble) {
      hornBubble.classList.remove("is-honking");
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

/**
 * ============================================================================
 * 《駕照別忘光！》核心資料結構與互動程式 (script.js)
 * 完整整合交通部公路局 115 年官方機車筆試、汽車筆試與危險感知題庫（逾 1,660 題）
 * ============================================================================
 */

/* ============================================================================
   〇、可愛卡通車輛 SVG 產生器（與首頁封面風格一致）
   ============================================================================ */

function cuteTopCarSVG({
  x = 220,
  y = 140,
  angle = 0,
  bodyColor = "#FF7EB6",
  roofColor = "#FF9ECE",
  leftBlinker = false,
  rightBlinker = false,
  badgeText = ""
}) {
  const leftBlinkAttr = leftBlinker ? `class="blinker-flash" fill="#FED90F"` : `fill="#FDE68A" opacity="0.45"`;
  const rightBlinkAttr = rightBlinker ? `class="blinker-flash" fill="#FED90F"` : `fill="#FDE68A" opacity="0.45"`;
  return `
    <g transform="translate(${x}, ${y}) rotate(${angle})" stroke="#111827" stroke-width="2.4" stroke-linejoin="round">
      <rect x="-17" y="-17" width="5" height="10" rx="2.5" fill="#1E293B"/>
      <rect x="12" y="-17" width="5" height="10" rx="2.5" fill="#1E293B"/>
      <rect x="-17" y="7" width="5" height="10" rx="2.5" fill="#1E293B"/>
      <rect x="12" y="7" width="5" height="10" rx="2.5" fill="#1E293B"/>
      <rect x="-19" y="-9" width="6" height="4.5" rx="2" fill="${roofColor}"/>
      <rect x="13" y="-9" width="6" height="4.5" rx="2" fill="${roofColor}"/>
      <rect x="-14" y="-23" width="28" height="46" rx="11" fill="${bodyColor}"/>
      <path d="M-10 -12 Q0 -16 10 -12 L8 -4 Q0 -6 -8 -4 Z" fill="#BAE6FD"/>
      <line x1="-6" y1="-10" x2="-2" y2="-7" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M-9 11 Q0 13 9 11 L8 16 Q0 18 -8 16 Z" fill="#BAE6FD"/>
      <rect x="-9" y="-4" width="18" height="15" rx="5" fill="${roofColor}"/>
      <circle cx="-8" cy="-21" r="2.8" ${leftBlinkAttr} stroke-width="1.6"/>
      <circle cx="8" cy="-21" r="2.8" ${rightBlinkAttr} stroke-width="1.6"/>
      <rect x="-10" y="20" width="5" height="2.8" rx="1.4" fill="#EF4444" stroke-width="1.4"/>
      <rect x="5" y="20" width="5" height="2.8" rx="1.4" fill="#EF4444" stroke-width="1.4"/>
      ${badgeText ? `<text x="0" y="6" text-anchor="middle" fill="#111827" stroke="none" font-size="8.5" font-weight="900">${badgeText}</text>` : ""}
    </g>
  `;
}

function cuteSideCarSVG(x = 18, y = 34, scale = 0.78) {
  return `
    <g transform="translate(${x}, ${y}) scale(${scale})" stroke="#111827" stroke-width="3.4" stroke-linejoin="round">
      <path d="M24 23 C28 6, 40 4, 62 4 C84 4, 94 6, 100 23 Z" fill="#FF9ECE" />
      <rect x="42" y="9" width="20" height="12" rx="3" fill="#BAE6FD" stroke-width="2.4" />
      <rect x="66" y="9" width="20" height="12" rx="3" fill="#BAE6FD" stroke-width="2.4" />
      <circle cx="75" cy="16" r="5.5" fill="#FED90F" stroke-width="2" />
      <rect x="8" y="20" width="110" height="29" rx="13" fill="#FF7EB6" />
      <rect x="109" y="26" width="8" height="8" rx="3" fill="#FED90F" stroke-width="2" />
      <circle cx="32" cy="49" r="11" fill="#1E293B" />
      <circle cx="32" cy="49" r="4.5" fill="#FFFFFF" stroke-width="2" />
      <circle cx="94" cy="49" r="11" fill="#1E293B" />
      <circle cx="94" cy="49" r="4.5" fill="#FFFFFF" stroke-width="2" />
    </g>
  `;
}

/* ============================================================================
   一、三大交通圖鑑資料庫（標誌、標線、號誌）
   ============================================================================ */

const SIGNS_CATALOG = [
  {
    id: "sign_fork_road", vehicles: ["scooter", "car"], category: "warning", categoryName: "警告標誌",
    name: "岔路標誌（十字交叉）",
    meaning: "警告車輛駕駛人前方為十字交岔路口，應減速慢行並注意橫向來車。",
    usage: "設於視線不良或無號誌之交岔路口前，提醒駕駛人提前降速並確認路權順序。",
    lawRef: "設置規則第 24 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="50,10 92,85 8,85" fill="#FFFFFF" stroke="#DC2626" stroke-width="8" stroke-linejoin="round"/><path d="M50 34 V74 M32 54 H68" stroke="#111827" stroke-width="8" stroke-linecap="square"/></svg>`
  },
  {
    id: "sign_winding", vehicles: ["scooter", "car"], category: "warning", categoryName: "警告標誌",
    name: "連續彎路標誌",
    meaning: "警告車輛駕駛人前方有連續彎道，應減速慢行並靠右行駛。",
    usage: "常見於山區或丘陵道路連續彎道前，進入彎道前應完成減速，嚴禁跨越雙黃線超車。",
    lawRef: "設置規則第 20 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="50,10 92,85 8,85" fill="#FFFFFF" stroke="#DC2626" stroke-width="8" stroke-linejoin="round"/><path d="M54 76 L54 64 L41 55 L58 45 L46 34" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><polygon points="46,24 38,37 54,37" fill="#111827"/></svg>`
  },
  {
    id: "sign_narrow_road", vehicles: ["scooter", "car"], category: "warning", categoryName: "警告標誌",
    name: "路幅漸縮標誌（雙側縮減）",
    meaning: "警告車輛駕駛人前方道路寬度縮減，應減速慢行並注意會車安全。",
    usage: "設於雙向車道寬度變窄或車道數減少路段前，避免併行搶道。",
    lawRef: "設置規則第 33 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="50,10 92,85 8,85" fill="#FFFFFF" stroke="#DC2626" stroke-width="8" stroke-linejoin="round"/><path d="M36 76 V58 L43 46 V32 M64 76 V58 L57 46 V32" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    id: "sign_pedestrian", vehicles: ["scooter", "car"], category: "warning", categoryName: "警告標誌",
    name: "當心行人標誌",
    meaning: "警告車輛駕駛人前方有行人穿越道或行人頻繁活動，應減速慢行並隨時準備停讓。",
    usage: "設於行人穿越道前或行人較多路段，遇有行人穿越時必須暫停禮讓。",
    lawRef: "設置規則第 44 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="50,10 92,85 8,85" fill="#FFFFFF" stroke="#DC2626" stroke-width="8" stroke-linejoin="round"/><circle cx="50" cy="40" r="5.5" fill="#111827"/><path d="M50 46 L50 63 M39 53 L61 53 M50 63 L41 76 M50 63 L59 76" stroke="#111827" stroke-width="4.5" stroke-linecap="round"/></svg>`
  },
  {
    id: "sign_children", vehicles: ["scooter", "car"], category: "warning", categoryName: "警告標誌",
    name: "當心兒童標誌",
    meaning: "用以促使車輛駕駛人減速慢行，特別注意學童及兒童通行安全。",
    usage: "設於小學、幼兒園、兒童遊樂場等學童經常出入處所附近道路。",
    lawRef: "設置規則第 45 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="50,10 92,85 8,85" fill="#FFFFFF" stroke="#DC2626" stroke-width="8" stroke-linejoin="round"/><circle cx="42" cy="43" r="5" fill="#111827"/><circle cx="58" cy="48" r="4.5" fill="#111827"/><path d="M42 49 L42 65 M34 55 L58 57 M42 65 L36 76 M42 65 L48 76 M58 53 L58 66 M58 66 L53 76 M58 66 L63 76" stroke="#111827" stroke-width="3.8" stroke-linecap="round"/></svg>`
  },
  {
    id: "sign_road_work", vehicles: ["scooter", "car"], category: "warning", categoryName: "警告標誌",
    name: "道路施工標誌（橙底警告）",
    meaning: "警告車輛駕駛人前方道路正在施工，應減速慢行並依現場指引改道或小心通過。",
    usage: "施工期間臨時設置於工區前方，提醒駕駛人注意路面開挖、機具與施工人員。",
    lawRef: "設置規則第 54 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="50,10 92,85 8,85" fill="#F97316" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><circle cx="46" cy="41" r="5" fill="#111827"/><path d="M46 47 L42 62 L35 75 M42 62 L51 75 M45 52 L58 58 L66 74" fill="none" stroke="#111827" stroke-width="4" stroke-linecap="round"/><polygon points="58,76 68,64 76,76" fill="#111827"/></svg>`
  },
  {
    id: "sign_stop", vehicles: ["scooter", "car"], category: "prohibit", categoryName: "禁制標誌（遵行）",
    name: "停車再開標誌",
    meaning: "告示車輛駕駛人行至交岔路口前必須「完全停止」（車輪靜止），確認幹線道無來車且安全後，方得再開。",
    usage: "全台唯一八角形標誌！設於支線道與幹線道交會口，僅減速滑行而未完全停下即屬違規。",
    lawRef: "設置規則第 58 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="30,6 70,6 94,30 94,70 70,94 30,94 6,70 6,30" fill="#DC2626" stroke="#111827" stroke-width="4"/><text x="50" y="61" text-anchor="middle" fill="#FFFFFF" font-size="32" font-weight="900">停</text></svg>`
  },
  {
    id: "sign_yield", vehicles: ["scooter", "car"], category: "prohibit", categoryName: "禁制標誌（遵行）",
    name: "讓路標誌",
    meaning: "告示支線道車輛應減速慢行，禮讓幹線道車輛優先通行。",
    usage: "全台唯一倒三角形標誌！看到此標誌表示你位於支線道，應減速觀察左右幹線道來車並禮讓先行。",
    lawRef: "設置規則第 59 條",
    svg: `<svg viewBox="0 0 100 100"><polygon points="8,14 92,14 50,88" fill="#FFFFFF" stroke="#DC2626" stroke-width="9" stroke-linejoin="round"/><text x="50" y="46" text-anchor="middle" fill="#111827" font-size="22" font-weight="900">讓</text></svg>`
  },
  {
    id: "sign_no_entry", vehicles: ["scooter", "car"], category: "prohibit", categoryName: "禁制標誌（禁止）",
    name: "禁止進入標誌",
    meaning: "告示任何車輛（含汽車、機車、自行車）均禁止進入該路段。",
    usage: "常見於單行道出口端或特定管制道路入口，誤闖將構成逆向行駛。",
    lawRef: "設置規則第 60 條",
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#DC2626" stroke="#111827" stroke-width="4"/><rect x="18" y="42" width="64" height="16" rx="3" fill="#FFFFFF"/></svg>`
  },
  {
    id: "sign_no_left_turn", vehicles: ["scooter", "car"], category: "prohibit", categoryName: "禁制標誌（禁止）",
    name: "禁止左轉標誌",
    meaning: "告示車輛行至該交岔路口時禁止向左轉彎。",
    usage: "設於車流量大或易因左轉造成壅塞事故之路口前，欲左轉車輛應依指示改道繞行。",
    lawRef: "設置規則第 62 條",
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#FFFFFF" stroke="#DC2626" stroke-width="9"/><path d="M60 72 L60 44 Q60 34 50 34 L36 34" fill="none" stroke="#111827" stroke-width="7" stroke-linecap="round"/><polygon points="38,25 25,34 38,43" fill="#111827"/><line x1="22" y1="22" x2="78" y2="78" stroke="#DC2626" stroke-width="8"/></svg>`
  },
  {
    id: "sign_two_stage_left", vehicles: ["scooter"], category: "prohibit", categoryName: "禁制標誌（遵行）",
    name: "機慢車兩段左轉標誌",
    meaning: "告示普通重型機車、輕型機車及慢車行經該路口左轉時，應遵照兩段式左轉規定行駛。",
    usage: "看到此藍底圓形標誌時，機車左轉應先靠右行駛至右側待轉區停等，待橫向綠燈亮起後再直行通過。",
    lawRef: "設置規則第 65 條",
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#0284C7" stroke="#111827" stroke-width="4"/><path d="M62 72 L62 35 L32 35" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><polygon points="32,25 18,35 32,45" fill="#FFFFFF"/><circle cx="62" cy="56" r="6" fill="#FED90F"/></svg>`
  },
  {
    id: "sign_no_parking", vehicles: ["scooter", "car"], category: "prohibit", categoryName: "禁制標誌（禁止）",
    name: "禁止停車標誌",
    meaning: "告示車輛禁止在該路段停放車輛，但可以「臨時停車」（停車時間未滿 3 分鐘，保持立即行駛狀態）。",
    usage: "藍底紅邊單斜線為「禁止停車」（對應黃線）；若為雙交叉斜線（✕）則為「禁止臨時停車」（對應紅線）。",
    lawRef: "設置規則第 79 條",
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#0284C7" stroke="#DC2626" stroke-width="10"/><line x1="23" y1="23" x2="77" y2="77" stroke="#DC2626" stroke-width="10"/></svg>`
  },
  {
    id: "sign_no_stopping", vehicles: ["scooter", "car"], category: "prohibit", categoryName: "禁制標誌（禁止）",
    name: "禁止臨時停車標誌",
    meaning: "告示車輛嚴禁在該路段臨時停車及停車（連上下客或臨停 10 秒都不行）。",
    usage: "藍底紅邊雙交叉斜線（✕），通常與路邊「紅線」配合設置於消防栓、路口 10 公尺內或公車站區。",
    lawRef: "設置規則第 80 條",
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#0284C7" stroke="#DC2626" stroke-width="10"/><line x1="23" y1="23" x2="77" y2="77" stroke="#DC2626" stroke-width="9"/><line x1="77" y1="23" x2="23" y2="77" stroke="#DC2626" stroke-width="9"/></svg>`
  },
  {
    id: "sign_max_speed", vehicles: ["scooter", "car"], category: "prohibit", categoryName: "禁制標誌（限制）",
    name: "最高速限標誌（50）",
    meaning: "告示車輛行車時速不得超過標誌所示數字（本圖為每小時 50 公里）。",
    usage: "白底紅邊圓形內標註黑色數字，超過該速率即構成超速違規。",
    lawRef: "設置規則第 76 條",
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="#FFFFFF" stroke="#DC2626" stroke-width="9"/><text x="50" y="61" text-anchor="middle" fill="#111827" font-size="32" font-weight="900">50</text></svg>`
  },
  {
    id: "sign_one_way", vehicles: ["scooter", "car"], category: "guide", categoryName: "指示標誌",
    name: "單行道指示標誌",
    meaning: "指示該道路僅准車輛依箭頭所指方向單向行駛。",
    usage: "藍底白箭頭方形標誌，設於單行道入口及沿途路口，提醒駕駛人依單一方向前進。",
    lawRef: "設置規則第 96 條",
    svg: `<svg viewBox="0 0 100 100"><rect x="14" y="14" width="72" height="72" rx="10" fill="#0284C7" stroke="#111827" stroke-width="4"/><path d="M50 74 L50 32" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round"/><polygon points="50,20 34,38 66,38" fill="#FFFFFF"/></svg>`
  },
  {
    id: "sign_crosswalk_guide", vehicles: ["scooter", "car"], category: "guide", categoryName: "指示標誌",
    name: "行人穿越道指示標誌",
    meaning: "指示前方設有行人穿越道（斑馬線），提醒用路人注意行人穿越位置。",
    usage: "藍底方形內嵌白色三角形與行人圖案，設於行人穿越道兩側。",
    lawRef: "設置規則第 98 條",
    svg: `<svg viewBox="0 0 100 100"><rect x="12" y="12" width="76" height="76" rx="10" fill="#0284C7" stroke="#111827" stroke-width="4"/><polygon points="50,20 82,76 18,76" fill="#FFFFFF"/><circle cx="50" cy="40" r="4.5" fill="#111827"/><path d="M50 45 L50 58 M42 50 L58 50 M50 58 L44 68 M50 58 L56 68" stroke="#111827" stroke-width="3.5" stroke-linecap="round"/></svg>`
  },
  {
    id: "sign_parking_area", vehicles: ["scooter", "car"], category: "guide", categoryName: "指示標誌",
    name: "停車場指示標誌",
    meaning: "指示附近設有公眾停車場，供駕駛人依箭頭方向前往停放車輛。",
    usage: "藍底白色「P」字方形標誌，常見於商圈、車站及觀光區周邊道路。",
    lawRef: "設置規則第 102 條",
    svg: `<svg viewBox="0 0 100 100"><rect x="14" y="14" width="72" height="72" rx="10" fill="#0284C7" stroke="#111827" stroke-width="4"/><text x="50" y="68" text-anchor="middle" fill="#FFFFFF" font-size="52" font-weight="900">P</text></svg>`
  },
  {
    id: "sign_provincial_hwy", vehicles: ["scooter", "car"], category: "guide", categoryName: "指示標誌（路線編號）",
    name: "省道編號標誌（盾牌形）",
    meaning: "指示該道路為省道公路及其路線編號（如台 1 線）。",
    usage: "藍底白邊白字盾牌形為一般省道；紅底白邊白字盾牌形則為「省道快速公路」（如台 61 線、台 74 線）。",
    lawRef: "設置規則第 89 條",
    svg: `<svg viewBox="0 0 100 100"><path d="M22 16 H78 V52 Q78 78 50 88 Q22 78 22 52 Z" fill="#0284C7" stroke="#111827" stroke-width="4"/><text x="50" y="58" text-anchor="middle" fill="#FFFFFF" font-size="34" font-weight="900">1</text></svg>`
  },
  {
    id: "sign_aux_time", vehicles: ["scooter", "car"], category: "auxiliary", categoryName: "輔助標誌",
    name: "管制時間輔助標誌",
    meaning: "附設於禁制標誌（如禁止左轉、禁止停車）下方，說明該管制僅在標示之特定時段生效。",
    usage: "白底黑邊黑字長方形附牌，非管制時段內車輛即可依一般規定通行或停放。",
    lawRef: "設置規則第 128 條",
    svg: `<svg viewBox="0 0 120 100"><rect x="4" y="24" width="112" height="52" rx="8" fill="#FFFFFF" stroke="#111827" stroke-width="4"/><text x="60" y="47" text-anchor="middle" fill="#111827" font-size="14" font-weight="900">07:00-09:00</text><text x="60" y="66" text-anchor="middle" fill="#DC2626" font-size="13" font-weight="900">例假日除外</text></svg>`
  },
  {
    id: "sign_aux_distance", vehicles: ["scooter", "car"], category: "auxiliary", categoryName: "輔助標誌",
    name: "前方距離輔助標誌",
    meaning: "附設於警告或指示標誌下方，告示駕駛人距離前方危險路段或設施還有多少公尺。",
    usage: "幫助駕駛人預估減速距離（例如配合「道路施工」或「當心行人」標誌使用）。",
    lawRef: "設置規則第 127 條",
    svg: `<svg viewBox="0 0 132 100"><rect x="4" y="25" width="124" height="50" rx="8" fill="#FFFFFF" stroke="#111827" stroke-width="4"/><text x="66" y="57" text-anchor="middle" fill="#111827" font-size="20" font-weight="900">前方 200M</text></svg>`
  },
  {
    id: "sign_aux_tow", vehicles: ["scooter", "car"], category: "auxiliary", categoryName: "輔助標誌",
    name: "違規停車拖吊輔助標誌",
    meaning: "附設於禁止停車或禁止臨時停車標誌下方，警告違規停放車輛將依法拖吊移置。",
    usage: "提醒駕駛人切勿心存僥倖違規停車，以免遭開單並拖吊。",
    lawRef: "設置規則第 129 條",
    svg: `<svg viewBox="0 0 120 100"><rect x="4" y="24" width="112" height="52" rx="8" fill="#FFFFFF" stroke="#111827" stroke-width="4"/><text x="60" y="47" text-anchor="middle" fill="#DC2626" font-size="15" font-weight="900">違規停車</text><text x="60" y="67" text-anchor="middle" fill="#111827" font-size="15" font-weight="900">依法拖吊</text></svg>`
  }
];

const MARKINGS_CATALOG = [
  {
    id: "mark_double_yellow", category: "longitudinal",
    name: "雙黃實線（分向限制線）",
    meaning: "用以劃分路面成雙向車道，禁止車輛跨越行駛，並不得迴轉。",
    rule: "黃色標線代表「分隔對向車流」。看到兩條平行黃實線，任何方向車輛均不得跨越駛入來車道超車或迴轉。",
    lawRef: "設置規則第 165 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><line x1="0" y1="56" x2="280" y2="56" stroke="#FED90F" stroke-width="4.5"/><line x1="0" y1="64" x2="280" y2="64" stroke="#FED90F" stroke-width="4.5"/><text x="140" y="32" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="bold">← 對向來車道</text><text x="140" y="96" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="bold">本向行車道 →</text></svg>`
  },
  {
    id: "mark_single_yellow_dash", category: "longitudinal",
    name: "黃色虛線（行車分向線）",
    meaning: "用以劃分對向車道，在確認對向無來車且視距良好安全時，准許暫時跨越超車或迴轉。",
    rule: "同樣是黃線（分隔對向車流），但虛線代表「在安全條件下允許跨越超車」，超車後應立即駛回原車道。",
    lawRef: "設置規則第 164 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><line x1="10" y1="60" x2="270" y2="60" stroke="#FED90F" stroke-width="5.5" stroke-dasharray="24 18"/><text x="140" y="34" text-anchor="middle" fill="#FEF08A" font-size="13" font-weight="bold">安全時可暫時跨越超車</text></svg>`
  },
  {
    id: "mark_double_white", category: "longitudinal",
    name: "雙白實線（禁止變換車道線）",
    meaning: "用以分隔「同向」車道，兩側車輛均「禁止變換車道」。",
    rule: "白色標線代表「分隔同向車流」！雙白實線常見於路口停止線前、隧道內或高架匝道口，壓線變換車道即屬違規。",
    lawRef: "設置規則第 167 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><line x1="0" y1="56" x2="280" y2="56" stroke="#FFFFFF" stroke-width="4.5"/><line x1="0" y1="64" x2="280" y2="64" stroke="#FFFFFF" stroke-width="4.5"/><text x="140" y="32" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="bold">同向內側車道 →</text><text x="140" y="96" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="bold">同向外側車道 →</text></svg>`
  },
  {
    id: "mark_single_white_solid_dash", category: "longitudinal",
    name: "單白實線 vs 白色虛線（同向車道線）",
    meaning: "白色虛線分隔同向車道，安全時可變換車道；單白實線分隔快慢車道或車道邊線，無必要不得任意跨越。",
    rule: "口訣：看顏色分「對向(黃) / 同向(白)」，看線型分「能跨(虛) / 不能跨(實)」。",
    lawRef: "設置規則第 166、167 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><line x1="10" y1="42" x2="270" y2="42" stroke="#FFFFFF" stroke-width="4.5" stroke-dasharray="20 16"/><line x1="0" y1="82" x2="280" y2="82" stroke="#FFFFFF" stroke-width="4.5"/><text x="140" y="26" text-anchor="middle" fill="#BAE6FD" font-size="12" font-weight="bold">白色虛線：同向可變換車道</text><text x="140" y="106" text-anchor="middle" fill="#FEF08A" font-size="12" font-weight="bold">單白實線：不得任意跨越</text></svg>`
  },
  {
    id: "mark_stop_line", category: "transverse",
    name: "停止線（白色橫向粗實線）",
    meaning: "指示車輛在紅燈、閃光紅燈或「停車再開」時，前懸不得超越之停止位置。",
    rule: "停等紅燈時前輪壓過或超越停止線即屬「不遵守標線指示」；車身超越停止線妨害人車通行則視同闖紅燈。",
    lawRef: "設置規則第 170 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><rect x="132" y="10" width="12" height="100" fill="#FFFFFF"/>${cuteSideCarSVG(16, 36, 0.88)}<text x="210" y="64" text-anchor="middle" fill="#FED90F" font-size="13" font-weight="900">← 停在停止線前</text></svg>`
  },
  {
    id: "mark_crosswalk", category: "transverse",
    name: "枕木紋行人穿越道線（斑馬線）",
    meaning: "設於交岔路口供行人穿越道路之標線，行人擁有優先通行權。",
    rule: "汽車與機車行近行人穿越道遇有行人穿越時，無論有無號誌均應暫停讓行人先行（保持至少 3 公尺距離）。",
    lawRef: "設置規則第 185 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><g fill="#FFFFFF" stroke="#111827" stroke-width="2"><rect x="85" y="14" width="16" height="92" rx="2"/><rect x="115" y="14" width="16" height="92" rx="2"/><rect x="145" y="14" width="16" height="92" rx="2"/><rect x="175" y="14" width="16" height="92" rx="2"/></g></svg>`
  },
  {
    id: "mark_guide_line", category: "special",
    name: "路口行車導引線（白色虛線轉彎延伸線）",
    meaning: "設於大型或斜交路口內，以白色虛線引導轉彎車輛沿正確弧線軌跡駛入銜接車道，防止切西瓜跨越對向。",
    rule: "導引線是「轉彎軌跡輔助線」，並非停止線！在左轉綠燈未亮時，車頭仍須停在原本的白色粗實線「停止線」後方。",
    lawRef: "設置規則第 175 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><rect x="165" y="78" width="75" height="6" fill="#FFFFFF"/><path d="M202 78 Q196 34 95 34" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-dasharray="10 8" class="dash-flow"/><polygon points="84,34 98,27 98,41" fill="#FED90F"/>${cuteTopCarSVG({ x: 185, y: 54, angle: -42, leftBlinker: true })}<text x="195" y="20" text-anchor="middle" fill="#FEF08A" font-size="11" font-weight="bold">白色虛線導引軌跡</text></svg>`
  },
  {
    id: "mark_red_yellow_curb", category: "special",
    name: "路邊紅線 vs 黃線（禁止停車標線）",
    meaning: "紅實線為「禁止臨時停車線」（全天 24 小時連臨停都不行）；黃實線為「禁止停車線」（每日 07:00–20:00 禁止停車，但可未滿 3 分鐘臨停）。",
    rule: "紅線全天禁止臨時停車及停車；黃線白天可臨停（未滿 3 分鐘且保持立即行駛狀態），夜間 8 點至隔早 7 點可停車。",
    lawRef: "設置規則第 168、169 條",
    svg: `<svg viewBox="0 0 280 120"><rect width="280" height="120" fill="#334155"/><rect x="0" y="0" width="280" height="22" fill="#E2E8F0"/><rect x="0" y="22" width="135" height="8" fill="#EF4444"/><rect x="145" y="22" width="135" height="8" fill="#FED90F"/><text x="68" y="65" text-anchor="middle" fill="#FCA5A5" font-size="13" font-weight="900">紅線：禁臨停</text><text x="212" y="65" text-anchor="middle" fill="#FEF08A" font-size="13" font-weight="900">黃線：禁停車</text></svg>`
  }
];

const SIGNALS_CATALOG = [
  {
    id: "sig_green", simKey: "green", name: "圓形綠燈",
    meaning: "表示准許車輛直行或左、右轉彎。但轉彎車輛應讓直行車及行人優先通行。",
    rule: "注意！「圓形綠燈」並未給予轉彎車絕對路權，左轉或右轉時仍須禮讓對向直行車與斑馬線行人。",
    lawRef: "設置規則第 206 條第 1 款",
    svg: `<svg viewBox="0 0 70 110"><rect x="12" y="6" width="46" height="98" rx="12" fill="#0F172A" stroke="#FED90F" stroke-width="3"/><circle cx="35" cy="26" r="11" fill="#334155"/><circle cx="35" cy="55" r="11" fill="#334155"/><circle cx="35" cy="84" r="12" fill="#22C55E"/></svg>`
  },
  {
    id: "sig_yellow", simKey: "yellow", name: "圓形黃燈",
    meaning: "用以警告車輛駕駛人紅色燈號即將顯示，屆時將失去通行路權。",
    rule: "黃燈亮起時，尚未越過停止線之車輛「應減速煞車停於停止線前」；已越過停止線進入路口者，應迅速通過路口。",
    lawRef: "設置規則第 206 條第 2 款",
    svg: `<svg viewBox="0 0 70 110"><rect x="12" y="6" width="46" height="98" rx="12" fill="#0F172A" stroke="#FED90F" stroke-width="3"/><circle cx="35" cy="26" r="11" fill="#334155"/><circle cx="35" cy="55" r="12" fill="#FED90F"/><circle cx="35" cy="84" r="11" fill="#334155"/></svg>`
  },
  {
    id: "sig_red", simKey: "red", name: "圓形紅燈",
    meaning: "表示車輛禁止通行，不得超越停止線或進入路口。",
    rule: "在台灣，圓形紅燈亮起時「紅燈右轉同樣屬於闖紅燈違規」（除非另有右轉箭頭綠燈亮起）！",
    lawRef: "設置規則第 206 條第 3 款",
    svg: `<svg viewBox="0 0 70 110"><rect x="12" y="6" width="46" height="98" rx="12" fill="#0F172A" stroke="#FED90F" stroke-width="3"/><circle cx="35" cy="26" r="12" fill="#EF4444"/><circle cx="35" cy="55" r="11" fill="#334155"/><circle cx="35" cy="84" r="11" fill="#334155"/></svg>`
  },
  {
    id: "sig_arrow_green", simKey: "arrow_left", name: "箭頭綠燈（多時相方向指示號誌）",
    meaning: "表示僅准許車輛依箭頭所指之方向行駛（例如僅亮直行箭頭綠燈時，不可左轉或右轉）。",
    rule: "常見考題陷阱！當路口僅亮「直行箭頭綠燈」而「左轉箭頭尚未亮起」時，左轉車輛必須停在停止線後方等待，不可搶先左轉。",
    lawRef: "設置規則第 206 條第 4 款",
    svg: `<svg viewBox="0 0 110 70"><rect x="4" y="14" width="102" height="42" rx="10" fill="#0F172A" stroke="#FED90F" stroke-width="3"/><circle cx="22" cy="35" r="8" fill="#334155"/><circle cx="43" cy="35" r="8" fill="#334155"/><circle cx="64" cy="35" r="9" fill="#14532D"/><path d="M69 35 H59 M63 31 L58 35 L63 39" fill="none" stroke="#22C55E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="86" cy="35" r="9" fill="#14532D"/><path d="M86 40 V30 M82 34 L86 29 L90 34" fill="none" stroke="#22C55E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  {
    id: "sig_flash_red", simKey: "flash_red", name: "閃光紅燈",
    meaning: "表示「停車再開」，車輛應減速接近，先停止於交岔路口前，讓幹線道車優先通行後認為安全時，方得續行。",
    rule: "閃光紅燈設於「支線道」，效力等同於八角形「停」標誌，車輪必須完全靜止後再起步。",
    lawRef: "設置規則第 211 條第 1 款",
    svg: `<svg viewBox="0 0 70 110"><rect x="14" y="22" width="42" height="66" rx="12" fill="#0F172A" stroke="#FED90F" stroke-width="3"/><circle cx="35" cy="55" r="15" fill="#EF4444" class="blink-red"/></svg>`
  },
  {
    id: "sig_flash_yellow", simKey: "flash_yellow", name: "閃光黃燈",
    meaning: "表示「警告」，車輛應減速接近，注意安全，小心通過。",
    rule: "閃光黃燈設於「幹線道」，雖擁有優先於閃光紅燈支線道的路權，仍須減速防禦駕駛。",
    lawRef: "設置規則第 211 條第 2 款",
    svg: `<svg viewBox="0 0 70 110"><rect x="14" y="22" width="42" height="66" rx="12" fill="#0F172A" stroke="#FED90F" stroke-width="3"/><circle cx="35" cy="55" r="15" fill="#FED90F" class="blink-yellow"/></svg>`
  },
  {
    id: "sig_pedestrian", simKey: "green", name: "行人專用號誌（小綠人／小紅人）",
    meaning: "「行走行人（綠燈）」准許行人快速穿越；「綠燈閃爍」警告尚未進入道路者禁止跨入；「站立行人（紅燈）」禁止行人穿越。",
    rule: "綠燈倒數閃爍時，已在斑馬線上的行人應加快腳步通過；尚未踏出人行道者應停下等待下一輪綠燈。",
    lawRef: "設置規則第 207 條",
    svg: `<svg viewBox="0 0 70 110"><rect x="12" y="6" width="46" height="98" rx="10" fill="#0F172A" stroke="#FED90F" stroke-width="3"/><circle cx="35" cy="24" r="4" fill="#EF4444"/><rect x="31" y="29" width="8" height="14" rx="2" fill="#EF4444"/><circle cx="35" cy="64" r="4.5" fill="#22C55E"/><path d="M35 69 L35 83 M28 74 L42 74 M35 83 L28 94 M35 83 L42 94" stroke="#22C55E" stroke-width="3.5" stroke-linecap="round"/></svg>`
  }
];

/* ============================================================================
   二、獨立教學專區資料（左轉燈號誌 ＋ 左彎待轉區）
   ============================================================================ */

const LEFT_TURN_SIGNAL_SCENARIOS = {
  arrow_left_go: {
    title: "狀態 1：「左轉箭頭綠燈 ⬅️」亮起（受保護左轉時相）",
    detail: "✅ 可以安心左轉！當多時相號誌亮起「左轉箭頭綠燈」時，對向直行車道通常已轉為紅燈。左轉車可依箭頭方向順暢左轉（轉彎時仍須注意行人穿越道上有無行人）。",
    lawTag: "依據：《道路交通標誌標線號誌設置規則》第 206 條（箭頭綠燈准許依箭頭方向行駛）",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <path d="M230 185 Q225 128 104 122" fill="none" stroke="#4ADE80" stroke-width="5" stroke-dasharray="9 6" class="dash-flow"/>
      <polygon points="92,122 108,114 108,130" fill="#4ADE80"/>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="6.5" fill="#334155"/>
      <circle cx="333" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="8.5" fill="#14532D"/>
      <text x="354" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">⬅</text>
      <circle cx="378" cy="155" r="7.5" fill="#1E293B"/>
      <text x="378" y="159" text-anchor="middle" fill="#475569" font-size="11" font-weight="bold">⬆</text>
      ${cuteTopCarSVG({ x: 172, y: 46, angle: 180, bodyColor: "#38BDF8", roofColor: "#BAE6FD" })}
      <text x="115" y="48" fill="#FCA5A5" font-size="10" font-weight="bold">對向紅燈停等</text>
      ${cuteTopCarSVG({ x: 214, y: 140, angle: -42, leftBlinker: true })}
    </svg>`
  },
  straight_only_stop: {
    title: "狀態 2：僅亮「直行／右轉箭頭 ⬆️➡️」（左轉燈未亮）",
    detail: "🛑 禁止左轉！在多時相號誌路口，若僅亮直行（或直行＋右轉）箭頭綠燈，代表對向直行車正處於綠燈通行中。左轉車必須停在停止線後方等待，不可搶先左轉。",
    lawTag: "依據：交通部汽車題庫 #506（方向箭頭未亮即左轉，依不依號誌指示處罰鍰）",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="6.5" fill="#334155"/>
      <circle cx="333" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="8" fill="#14532D"/>
      <text x="354" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">⬆</text>
      <circle cx="378" cy="155" r="8" fill="#14532D"/>
      <text x="378" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">➡</text>
      <path d="M172 68 L172 162" stroke="#38BDF8" stroke-width="4" stroke-dasharray="7 5" class="dash-flow"/>
      <polygon points="172,172 166,158 178,158" fill="#38BDF8"/>
      ${cuteTopCarSVG({ x: 172, y: 46, angle: 180, bodyColor: "#38BDF8", roofColor: "#BAE6FD" })}
      ${cuteTopCarSVG({ x: 230, y: 222, angle: 0, leftBlinker: true, badgeText: "停" })}
      <text x="342" y="225" fill="#FEF08A" font-size="11" font-weight="bold">← 左轉燈未亮先停等</text>
    </svg>`
  },
  circle_green_yield: {
    title: "狀態 3：亮「圓形綠燈 🟢」（全向綠燈，禮讓直行車可左轉）",
    detail: "✅ 不用死等箭頭！當號誌亮起「圓形綠燈」時，代表全向皆可通行（包含左轉）。左轉車可向前移動至路口適當位置，確認禮讓對向直行車與行人穿越道行人優先通過後，即可伺機左轉！",
    lawTag: "依據：交通部汽車題庫 #514（圓形綠燈具備全向通行功能，禮讓對向直行車後可左轉）",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="6.5" fill="#334155"/>
      <circle cx="333" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="7" fill="#334155"/>
      <circle cx="380" cy="155" r="9" fill="#22C55E"/>
      <path d="M214 128 Q195 112 106 112" fill="none" stroke="#4ADE80" stroke-width="4" stroke-dasharray="7 5" class="dash-flow"/>
      <polygon points="94,112 109,105 109,119" fill="#4ADE80"/>
      ${cuteTopCarSVG({ x: 170, y: 44, angle: 180, bodyColor: "#38BDF8", roofColor: "#BAE6FD" })}
      <text x="102" y="46" fill="#BAE6FD" font-size="10" font-weight="bold">先禮讓對向車 →</text>
      ${cuteTopCarSVG({ x: 224, y: 148, angle: -24, leftBlinker: true })}
    </svg>`
  },
  red_stop_all: {
    title: "狀態 4：亮「紅燈 🔴」（禁止通行，嚴禁超越停止線）",
    detail: "🛑 全面禁止通行！紅燈亮起時，所有車輛（含左轉、直行、右轉車）均必須停在白色粗實線「停止線」後方，不得超越停止線進入路口或斑馬線。",
    lawTag: "依據：《道路交通標誌標線號誌設置規則》第 206 條（紅燈禁止超越停止線）",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="8.5" fill="#EF4444"/>
      <circle cx="334" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="6.5" fill="#334155"/>
      <circle cx="378" cy="155" r="6.5" fill="#334155"/>
      ${cuteTopCarSVG({ x: 230, y: 222, angle: 0, badgeText: "停" })}
      <text x="348" y="196" fill="#FEF08A" font-size="11" font-weight="bold">← 停在停止線後方</text>
    </svg>`
  }
};

const LEFT_TURN_WAITING_SCENARIOS = {
  has_box_advance: {
    title: "情境 1：直行箭頭亮起＋地面【有】左彎待轉區（延伸線）",
    detail: "✅ 可以往前開進左彎待轉區！當地面畫有兩側白色虛線延伸＋前方白實線停止線的「左彎待轉區」時，只要直行箭頭綠燈亮起，左轉車就可以越過第一道停止線，往前駛入待轉區停等（打左轉燈），等到下一階段「左轉箭頭綠燈 ⬅️」亮起時再左轉！",
    lawTag: "依據：交通部設置規則＆臺南市交通局圖解（有左彎待轉區，直行綠燈可往前待轉）",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <text x="348" y="196" fill="#E2E8F0" font-size="10" font-weight="bold">← 第一道停止線</text>
      <path d="M214 188 L210 116" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="7 5"/>
      <path d="M244 188 L240 116" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="7 5"/>
      <line x1="208" y1="115" x2="242" y2="115" stroke="#FFFFFF" stroke-width="5.5"/>
      <text x="150" y="112" fill="#FEF08A" font-size="10.5" font-weight="bold">待轉區停止線 →</text>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="6.5" fill="#334155"/>
      <circle cx="333" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="8" fill="#14532D"/>
      <text x="354" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">⬆</text>
      <circle cx="378" cy="155" r="8" fill="#14532D"/>
      <text x="378" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">➡</text>
      <path d="M228 220 L226 175" stroke="#4ADE80" stroke-width="4" stroke-dasharray="6 4" class="dash-flow"/>
      <polygon points="226,168 220,178 232,178" fill="#4ADE80"/>
      ${cuteTopCarSVG({ x: 226, y: 145, angle: -6, leftBlinker: true, badgeText: "待轉" })}
    </svg>`
  },
  no_box_hold: {
    title: "情境 2：直行箭頭亮起＋地面【無】左彎待轉區（延伸線）",
    detail: "🛑 不可越過停止線！若路口地面沒有畫設「左彎待轉區」，當號誌僅亮直行箭頭綠燈、左轉箭頭還沒亮時，左轉車必須停在「原本的第一道停止線後方」等待，不可提前開進路口中央。",
    lawTag: "依據：交通部汽車題庫 #506、機車題庫 #454（無待轉區時應停第一道停止線後）",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <text x="348" y="196" fill="#FEF08A" font-size="11" font-weight="bold">← 停在此停止線後</text>
      <text x="210" y="142" text-anchor="middle" fill="#FCA5A5" font-size="11" font-weight="bold">（無左彎待轉區，不可越線）</text>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="6.5" fill="#334155"/>
      <circle cx="333" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="8" fill="#14532D"/>
      <text x="354" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">⬆</text>
      <circle cx="378" cy="155" r="8" fill="#14532D"/>
      <text x="378" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">➡</text>
      ${cuteTopCarSVG({ x: 230, y: 222, angle: 0, leftBlinker: true, badgeText: "停" })}
    </svg>`
  },
  box_arrow_go: {
    title: "情境 3：左轉箭頭綠燈亮起：清空待轉區完成左轉",
    detail: "✅ 依序左轉清空路口！當「左轉箭頭綠燈 ⬅️」亮起時，原本停在「左彎待轉區」與「第一道停止線後方」的左轉車輛，即可依序向左轉彎駛入橫向車道。",
    lawTag: "依據：交通部多時相左轉保護時相運作規範",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <path d="M214 188 L210 116" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="7 5"/>
      <path d="M244 188 L240 116" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="7 5"/>
      <line x1="208" y1="115" x2="242" y2="115" stroke="#FFFFFF" stroke-width="5.5"/>
      <path d="M224 132 Q200 112 100 112" fill="none" stroke="#4ADE80" stroke-width="4.5" stroke-dasharray="8 5" class="dash-flow"/>
      <polygon points="88,112 104,105 104,119" fill="#4ADE80"/>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="6.5" fill="#334155"/>
      <circle cx="333" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="8.5" fill="#14532D"/>
      <text x="354" y="159" text-anchor="middle" fill="#4ADE80" font-size="12" font-weight="bold">⬅</text>
      <circle cx="378" cy="155" r="7.5" fill="#1E293B"/>
      <text x="378" y="159" text-anchor="middle" fill="#475569" font-size="11" font-weight="bold">⬆</text>
      ${cuteTopCarSVG({ x: 162, y: 112, angle: -78, bodyColor: "#FED90F", roofColor: "#FEF08A", leftBlinker: true })}
      ${cuteTopCarSVG({ x: 226, y: 156, angle: -18, leftBlinker: true })}
    </svg>`
  },
  box_red_empty: {
    title: "情境 4：紅燈亮起：左彎待轉區必須淨空、停第一道停止線",
    detail: "🛑 紅燈時待轉區必須淨空！當路口號誌為紅燈時，所有車輛均不得超越第一道停止線，更不可在紅燈時預先開進路口內的左彎待轉區停等（紅燈越線進入待轉區視同闖紅燈）。",
    lawTag: "依據：交通部汽車題庫 #488、#502（紅燈時嚴禁越過停止線停入待轉區）",
    svg: `<svg viewBox="0 0 420 265">
      <rect width="420" height="265" fill="#86EFAC"/>
      <rect x="130" y="0" width="160" height="265" fill="#334155"/>
      <rect x="0" y="75" width="420" height="115" fill="#334155"/>
      <line x1="208" y1="0" x2="208" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="0" x2="212" y2="75" stroke="#FED90F" stroke-width="3"/>
      <line x1="208" y1="190" x2="208" y2="265" stroke="#FED90F" stroke-width="3"/>
      <line x1="212" y1="190" x2="212" y2="265" stroke="#FED90F" stroke-width="3"/>
      <rect x="212" y="190" width="78" height="6" fill="#FFFFFF"/>
      <path d="M214 188 L210 116" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="7 5"/>
      <path d="M244 188 L240 116" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="7 5"/>
      <line x1="208" y1="115" x2="242" y2="115" stroke="#FFFFFF" stroke-width="5.5"/>
      <text x="150" y="152" fill="#FCA5A5" font-size="10.5" font-weight="bold">紅燈時待轉區淨空 →</text>
      <rect x="296" y="138" width="114" height="34" rx="8" fill="#0F172A" stroke="#FED90F" stroke-width="2.5"/>
      <circle cx="314" cy="155" r="8.5" fill="#EF4444"/>
      <circle cx="334" cy="155" r="6.5" fill="#334155"/>
      <circle cx="354" cy="155" r="6.5" fill="#334155"/>
      <circle cx="378" cy="155" r="6.5" fill="#334155"/>
      ${cuteTopCarSVG({ x: 230, y: 222, angle: 0, badgeText: "停" })}
      <text x="348" y="196" fill="#FEF08A" font-size="11" font-weight="bold">← 停第一道停止線後</text>
    </svg>`
  }
};

/* ============================================================================
   三、交通部公路局 115 年完整題庫資料（1,664 題真實考題）
   ============================================================================ */

const RAW_OFFICIAL_DATA = [{"id":"m_vis_stop","v":"scooter","c":"signs","src":"機車筆試 #719","q":"行經設有如圖所示「八角形『停』」標誌之路口時，代表什麼意義？","o":["禁止停車","停車再開","禁止臨時停車"],"a":1,"e":"八角形紅底白字「停」為「停車再開標誌」，車輛行至路口前必須完全停止確認安全後方得再開。","svgKey":"sign_stop"},{"id":"m_vis_yield","v":"scooter","c":"signs","src":"機車筆試 #727","q":"行經交岔路口見白底紅邊倒三角形標誌時，代表什麼意義？","o":["讓路線（支線道應減速禮讓幹線道車輛優先通行）","停止線","近障礙物線"],"a":0,"e":"白底紅邊倒三角形為「讓路標誌」，告示支線道車輛應減速慢行，禮讓幹線道車輛優先通行。","svgKey":"sign_yield"},{"id":"m_vis_2left","v":"scooter","c":"signs","src":"機車筆試 #587","q":"騎乘普通重型機車行經設有如圖所示藍底圓形標誌之路口時，代表什麼意義？","o":["機慢車兩段右轉","機車專行","機慢車兩段左轉"],"a":2,"e":"藍底圓形機慢車兩段左轉標誌，告示普通重型與輕型機車左轉應先靠右駛入待轉區兩段式左轉。","svgKey":"sign_two_stage_left"},{"id":"m_1","v":"scooter","c":"rules","src":"機車筆試 #1","q":"機車附載物品，高度不可超過駕駛人","o":["頭部","肩部","腰部"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：肩部。"},{"id":"m_2","v":"scooter","c":"rules","src":"機車筆試 #2","q":"機車附載物品，寬度不可超過車輛把手外緣","o":["10 公分","2 公尺","1 公尺半"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：10 公分。"},{"id":"m_3","v":"scooter","c":"rules","src":"機車筆試 #3","q":"重型機車，附載物品重量，不得超過","o":["50 公斤","80 公斤","90 公斤"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：80 公斤。"},{"id":"m_4","v":"scooter","c":"rules","src":"機車筆試 #4","q":"機車附載物品，長度規定伸出車尾部分，自後輪軸起，不得超過","o":["半公尺","1 公尺","3 公尺"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：半公尺。"},{"id":"m_5","v":"scooter","c":"rules","src":"機車筆試 #5","q":"普通輕型機車附載物件，重量規定","o":["以 40 公斤為限","以 50 公斤為限","以 20 公斤為限"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：以 50 公斤為限。"},{"id":"m_6","v":"scooter","c":"rules","src":"機車筆試 #6","q":"關於機車載物的規定，下列何者不正確？","o":["得載運高於騎士肩膀以上之貨物","寬度不得超過把手外緣 10 公分","伸出車尾部分，自後輪軸起不得超過 50 公分"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：得載運高於騎士肩膀以上之貨物。"},{"id":"m_7","v":"scooter","c":"rules","src":"機車筆試 #7","q":"機車附載人員或物品，下列何者不正確？","o":["小型輕型機車不得附載人員，重型及普通輕型機車在駕駛人後設有固定座位者，得附載 1 人","附載坐人後，不得另載物品","附載坐人可以側坐"],"a":2,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：附載坐人可以側坐。"},{"id":"m_8","v":"scooter","c":"rules","src":"機車筆試 #8","q":"機車附載乘客之原則，何者不正確?","o":["附載乘客不可側坐","普通輕型機車不可附載乘客","重型機車限載 1 人"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：普通輕型機車不可附載乘客。"},{"id":"m_10","v":"scooter","c":"rules","src":"機車筆試 #10","q":"機車所附載之貨物，長度規定下列何者正確？","o":["自座位後部起不得向前超伸","自座位後部起向前不得伸出超過一公尺","自座位後部起向前不得伸出超過二十公分"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：自座位後部起不得向前超伸。"},{"id":"m_11","v":"scooter","c":"rules","src":"機車筆試 #11","q":"機車附載物品超過車尾，最長不得超過多少？","o":["自後輪軸起不得超過半公尺","自後輪軸起不得超過一公尺","自車尾(車身)起不得伸出超過半公尺"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：自後輪軸起不得超過半公尺。"},{"id":"m_12","v":"scooter","c":"rules","src":"機車筆試 #12","q":"機車載物之長度，自座位後部起有何規定？","o":["不得向前超伸","得向前伸出但不得超過把手","無相關限制"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：不得向前超伸。"},{"id":"m_13","v":"scooter","c":"rules","src":"機車筆試 #13","q":"機車載物時，所載貨物的最大寬度限制為何？","o":["不得超過把手外緣 10 公分","不得超過把手外緣 15 公分","不得超過機車把手寬度"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：不得超過把手外緣 10 公分。"},{"id":"m_14","v":"scooter","c":"rules","src":"機車筆試 #14","q":"機車載運貨物時，關於裝載規定，下列敘述何者正確？","o":["貨物以繩索確實固定且未遮蔽車尾燈號者，得不受尺寸限制","貨物寬度未超出車把手且重量在駕駛人可控制範圍內，即符合規定","載運貨物應遵守法定之寬度、長度、高度及重量限制，不得超載"],"a":2,"e":"交通部官方標準答案為「載運貨物應遵守法定之寬度、長度、高度及重量限制，不得超載」，建議搭配道路情境加深印象！"},{"id":"m_15","v":"scooter","c":"rules","src":"機車筆試 #15","q":"機車附載人員或物品，以下規定何者正確？","o":["小型輕型機車、重型及普通輕型機車在駕駛人後設有固定座位者，得附載一人","載物者，小型輕型不得超過三十公斤；普通輕型不得超過六十公斤；重型不得超過九十公斤","附載坐人後，不得另載物品。但零星物品不影響駕駛人及附載人員之安全者，不在此限"],"a":2,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：附載坐人後，不得另載物品。但零星物品不影響駕駛人及附載人員之安全者，不在此限。"},{"id":"m_16","v":"scooter","c":"rules","src":"機車筆試 #16","q":"若機車附載人員或物品違反規定，將處罰誰？","o":["乘客","機車駕駛人","機車駕駛人及乘客"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：機車駕駛人。"},{"id":"m_17","v":"scooter","c":"rules","src":"機車筆試 #17","q":"機車附載人員或物品未依規定者，將處駕駛人多少罰鍰？","o":["新臺幣 300 元~600 元罰鍰","新臺幣 600 元~1,200 元罰鍰","新臺幣 1,200 元~2,400 元罰鍰"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：新臺幣 300 元~600 元罰鍰。"},{"id":"m_18","v":"scooter","c":"rules","src":"機車筆試 #18","q":"車禍中不醒人事的骨折傷患，","o":["除非情況緊急，否則不得任意移動","搬動傷患前，應先處理呼吸困難、出血、骨折等情形","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_19","v":"scooter","c":"rules","src":"機車筆試 #19","q":"車禍肇事時，傷者有休克現象時臉色呈","o":["蒼白","鉛灰色","潮紅症狀"],"a":0,"e":"交通部官方標準答案為「蒼白」，建議搭配道路情境加深印象！"},{"id":"m_20","v":"scooter","c":"hazard","src":"機車筆試 #20","q":"前方路上發生事故，警察已到現場處理，應如何做比較好？","o":["停在路旁觀看","繞道離開，不可好奇在現場停留觀看","留下幫忙順便打卡"],"a":1,"e":"交通部官方標準答案為「繞道離開，不可好奇在現場停留觀看」，建議搭配道路情境加深印象！"},{"id":"m_21","v":"scooter","c":"rules","src":"機車筆試 #21","q":"速度愈高停車距離：","o":["不變","愈小","愈長"],"a":2,"e":"交通部官方標準答案為「愈長」，建議搭配道路情境加深印象！"},{"id":"m_22","v":"scooter","c":"rules","src":"機車筆試 #22","q":"如遇油料著火，應即：","o":["用水撲滅","用滅火器及泥沙或用水浸濕棉被衣服覆蓋撲滅","就近取樹枝撲滅"],"a":1,"e":"交通部官方標準答案為「用滅火器及泥沙或用水浸濕棉被衣服覆蓋撲滅」，建議搭配道路情境加深印象！"},{"id":"m_23","v":"scooter","c":"hazard","src":"機車筆試 #23","q":"發生交通事故時，當事人應儘量在現場尋找：","o":["親朋好友","目擊證人","法律人士以利協助案情釐清"],"a":1,"e":"交通部官方標準答案為「目擊證人」，建議搭配道路情境加深印象！"},{"id":"m_25","v":"scooter","c":"rules","src":"機車筆試 #25","q":"下列哪些地方是高危險區，應避免停駐？","o":["路面正落下小石塊","有防落石柵處或路邊護欄受撞擊扭曲變形","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_26","v":"scooter","c":"rules","src":"機車筆試 #26","q":"駕駛人駕駛汽車肇事致人受傷或死亡者，應即採取救護措施及依規定處置，並通知警察機關處理，不得任意移動肇事汽車及現場痕跡證據，違反者","o":["應處以罰鍰","車輛沒入","記違規紀錄 1 次"],"a":0,"e":"交通部官方標準答案為「應處以罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_27","v":"scooter","c":"hazard","src":"機車筆試 #27","q":"道路交通事故係指以下何者在道路上行駛，致有人受傷或死亡？","o":["車輛","動力機械","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_28","v":"scooter","c":"hazard","src":"機車筆試 #28","q":"下列何者非屬重大道路交通事故？","o":["死亡人數在 3 人以上","死亡及受傷人數在 10 人以上","受傷人數在 14 人以下"],"a":2,"e":"交通部官方標準答案為「受傷人數在 14 人以下」，建議搭配道路情境加深印象！"},{"id":"m_29","v":"scooter","c":"hazard","src":"機車筆試 #29","q":"下列何者係屬重大交通事故？","o":["死亡人數在 3 人以上或死亡及受傷人數在 10 人以上或受傷人數在 15 人以上","運送之危險物品發生爆炸燃燒或有毒液氣體放射性物質洩漏等事故","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_30","v":"scooter","c":"rules","src":"機車筆試 #30","q":"駕駛人駕車肇事，無人受傷或死亡且機車尚能行駛，應優先","o":["等待警察前來處理","將車輛位置標繪後並迅速移置路邊","通知保險公司"],"a":1,"e":"交通部官方標準答案為「將車輛位置標繪後並迅速移置路邊」，建議搭配道路情境加深印象！"},{"id":"m_31","v":"scooter","c":"rules","src":"機車筆試 #31","q":"肇事後在地面標繪相關證物位置後，下列何種狀況應將車輛立即移至路邊，切勿妨礙交通？","o":["輕微事故無人傷亡","有人重傷","有人死亡"],"a":0,"e":"交通部官方標準答案為「輕微事故無人傷亡」，建議搭配道路情境加深印象！"},{"id":"m_32","v":"scooter","c":"rules","src":"機車筆試 #32","q":"駕駛人駕駛機車肇事無人受傷或死亡，且機車尚能行駛而不儘速將位置標繪移置路邊，致妨礙交通者處罰","o":["留置該機車","罰鍰","扣留牌照"],"a":1,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_33","v":"scooter","c":"rules","src":"機車筆試 #33","q":"肇事時，若以路權責任歸屬，下列何者為正確：","o":["直行車應讓轉彎車","先到路口者先行","轉彎車應讓直行車"],"a":2,"e":"交通部官方標準答案為「轉彎車應讓直行車」，建議搭配道路情境加深印象！"},{"id":"m_34","v":"scooter","c":"rules","src":"機車筆試 #34","q":"有關呼吸、心跳停止的急救常識：暢通呼吸道，檢查呼吸不超過","o":["5 秒鐘","10 秒鐘","30 秒鐘"],"a":1,"e":"交通部官方標準答案為「10 秒鐘」，建議搭配道路情境加深印象！"},{"id":"m_35","v":"scooter","c":"rules","src":"機車筆試 #35","q":"進行 CPR(心肺復甦術)，胸外按壓與人工呼吸之比率，成人為","o":["30：2","15：2","5：1"],"a":0,"e":"交通部官方標準答案為「30：2」，建議搭配道路情境加深印象！"},{"id":"m_36","v":"scooter","c":"rules","src":"機車筆試 #36","q":"確定傷患無意識時，需進行心肺復甦術，胸部按壓之頻率約為","o":["18 次/每分鐘","72 次/每分鐘","100 次/每分鐘"],"a":2,"e":"交通部官方標準答案為「100 次/每分鐘」，建議搭配道路情境加深印象！"},{"id":"m_37","v":"scooter","c":"rules","src":"機車筆試 #37","q":"發現傷者哪個部位受傷時，應告知並維持他不受移動？","o":["頸部","脊椎","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_38","v":"scooter","c":"rules","src":"機車筆試 #38","q":"維持呼吸道暢通是急救的首要任務，但如果傷者頸椎受傷，適合哪個方法維持呼吸道暢通？","o":["推下顎法","抬下巴壓額法","壓下巴抬額法"],"a":0,"e":"交通部官方標準答案為「推下顎法」，建議搭配道路情境加深印象！"},{"id":"m_39","v":"scooter","c":"rules","src":"機車筆試 #39","q":"下列何者為正確的心外按摩位置？","o":["胸骨外緣","胸骨上緣","兩乳頭連線中央胸骨上"],"a":2,"e":"交通部官方標準答案為「兩乳頭連線中央胸骨上」，建議搭配道路情境加深印象！"},{"id":"m_40","v":"scooter","c":"rules","src":"機車筆試 #40","q":"下列哪個表徵顯示個案有呼吸道阻塞？","o":["手抱肚子，彎腰一直喊痛","手抓住頸部無法說話","手按住胸口無法說話"],"a":1,"e":"交通部官方標準答案為「手抓住頸部無法說話」，建議搭配道路情境加深印象！"},{"id":"m_41","v":"scooter","c":"rules","src":"機車筆試 #41","q":"下列何者需執行哈姆立克氏施救法？","o":["個案昏迷時","懷疑呼吸道阻塞時","懷疑心肌梗塞時"],"a":1,"e":"交通部官方標準答案為「懷疑呼吸道阻塞時」，建議搭配道路情境加深印象！"},{"id":"m_42","v":"scooter","c":"rules","src":"機車筆試 #42","q":"當發生車禍時，有名傷者大量出血，下列急救處理方式中何者錯誤?","o":["確定出血位置，剪開衣物，加壓止血","使用止血帶止血法，並且每隔 15~20 分鐘就鬆開一次","將出血患肢放置低於心臟的位置，這樣血才不會流太多"],"a":2,"e":"交通部官方標準答案為「將出血患肢放置低於心臟的位置，這樣血才不會流太多」，建議搭配道路情境加深印象！"},{"id":"m_43","v":"scooter","c":"rules","src":"機車筆試 #43","q":"CPR(心肺復甦術)在心跳停止多久後必須馬上執行，以免造成腦部不可逆的傷害?","o":["在 10~15 分鐘內","在 8~10 分鐘內","在 4~6 分鐘內"],"a":2,"e":"交通部官方標準答案為「在 4~6 分鐘內」，建議搭配道路情境加深印象！"},{"id":"m_44","v":"scooter","c":"rules","src":"機車筆試 #44","q":"施行哈姆立克急救法時，雙手應握拳施力於病人的何處?","o":["肚臍左方","肚臍下方","肚臍與胸骨的中間位置"],"a":2,"e":"交通部官方標準答案為「肚臍與胸骨的中間位置」，建議搭配道路情境加深印象！"},{"id":"m_45","v":"scooter","c":"rules","src":"機車筆試 #45","q":"急救的優先做法為何?","o":["把頭擺正","輕拍病患，並評估意識","聽診呼吸音"],"a":1,"e":"交通部官方標準答案為「輕拍病患，並評估意識」，建議搭配道路情境加深印象！"},{"id":"m_46","v":"scooter","c":"rules","src":"機車筆試 #46","q":"在化學傷害的緊急處理的措施為何?","o":["沖洗患部","找中和劑","脫除衣物"],"a":0,"e":"交通部官方標準答案為「沖洗患部」，建議搭配道路情境加深印象！"},{"id":"m_47","v":"scooter","c":"rules","src":"機車筆試 #47","q":"因外傷導致腿部出血，下列措施何者適當?","o":["不可使用止血帶，以防患肢壞死","宜在傷口上加壓止血","避免抬高患肢"],"a":1,"e":"交通部官方標準答案為「宜在傷口上加壓止血」，建議搭配道路情境加深印象！"},{"id":"m_48","v":"scooter","c":"rules","src":"機車筆試 #48","q":"請依急救原則，決定急救順序：A 止血 B 維持呼吸道通暢 C 固定骨折。","o":["A→B→C","B→C→A","B→A→C"],"a":2,"e":"交通部官方標準答案為「B→A→C」，建議搭配道路情境加深印象！"},{"id":"m_49","v":"scooter","c":"rules","src":"機車筆試 #49","q":"下列有關一氧化碳中毒的敘述，下列何者錯誤?","o":["瓦斯外漏、汽車引擎排出的廢氣都是造成一氧化碳中毒的原因","患者的皮膚呈黑色","一氧化碳中毒時，須馬上將患者移出危險環境，並給予 100%氧氣吸入"],"a":1,"e":"交通部官方標準答案為「患者的皮膚呈黑色」，建議搭配道路情境加深印象！"},{"id":"m_50","v":"scooter","c":"rules","src":"機車筆試 #50","q":"CPR(心肺復甦術)時觀察患者有無呼吸的方法，不包括下列何者?","o":["看胸部有無起伏","感覺有無氣體呼出","摸有無頸動脈跳動"],"a":2,"e":"交通部官方標準答案為「摸有無頸動脈跳動」，建議搭配道路情境加深印象！"},{"id":"m_51","v":"scooter","c":"rules","src":"機車筆試 #51","q":"如患者有骨折，下列何者為不適當的急救處置?","o":["移動患者骨折處，擺出能使患者舒服的臥位","優先處理出血或休克，再以夾板固定患部","不要隨意移動患者的骨折部位"],"a":0,"e":"交通部官方標準答案為「移動患者骨折處，擺出能使患者舒服的臥位」，建議搭配道路情境加深印象！"},{"id":"m_52","v":"scooter","c":"rules","src":"機車筆試 #52","q":"關於一般傷口的急救法，下列何者錯誤?","o":["先不要做任何處置，應靜待急救人員","使用流動的水或生理食鹽水來清理傷口","大量流血時，應用止血法"],"a":0,"e":"交通部官方標準答案為「先不要做任何處置，應靜待急救人員」，建議搭配道路情境加深印象！"},{"id":"m_53","v":"scooter","c":"rules","src":"機車筆試 #53","q":"當發現有人昏迷時，下列何者為首要措施?","o":["直接進行 CPR(心肺復甦術)","確認患者的意識狀態與脈搏","立刻使用自動體外去顫器(AED)"],"a":1,"e":"交通部官方標準答案為「確認患者的意識狀態與脈搏」，建議搭配道路情境加深印象！"},{"id":"m_54","v":"scooter","c":"rules","src":"機車筆試 #54","q":"對於意識不清的患者，最好的姿位為下列何者?","o":["半坐臥","復甦姿勢","平躺"],"a":1,"e":"交通部官方標準答案為「復甦姿勢」，建議搭配道路情境加深印象！"},{"id":"m_55","v":"scooter","c":"rules","src":"機車筆試 #55","q":"執行 CPR(心肺復甦術)後，患者已逐漸恢復呼吸及心跳，請問依照現在此患者的狀況，最適合的姿勢為何者?","o":["復甦姿勢","平躺","半坐臥"],"a":0,"e":"交通部官方標準答案為「復甦姿勢」，建議搭配道路情境加深印象！"},{"id":"m_56","v":"scooter","c":"rules","src":"機車筆試 #56","q":"有名患者為大面積的嚴重燒傷，下列處置何者錯誤?","o":["馬上大量沖水","不管是否傷口沾黏立即脫去衣物","靜脈注射補充電解質"],"a":1,"e":"交通部官方標準答案為「不管是否傷口沾黏立即脫去衣物」，建議搭配道路情境加深印象！"},{"id":"m_57","v":"scooter","c":"rules","src":"機車筆試 #57","q":"對於昏迷或是意識不清的患者，要如何幫助其維持體溫?","o":["給予患者熱飲","使用熱水","給予覆蓋毛毯"],"a":2,"e":"交通部官方標準答案為「給予覆蓋毛毯」，建議搭配道路情境加深印象！"},{"id":"m_58","v":"scooter","c":"rules","src":"機車筆試 #58","q":"進行 CPR(心肺復甦術)每 2 分鐘，評估效果，應先檢查哪一項？","o":["呼吸","脈搏","意識"],"a":1,"e":"交通部官方標準答案為「脈搏」，建議搭配道路情境加深印象！"},{"id":"m_59","v":"scooter","c":"rules","src":"機車筆試 #59","q":"成人有效的人工呼吸法為何?","o":["口對鼻","隔空傳氣","口對口"],"a":2,"e":"交通部官方標準答案為「口對口」，建議搭配道路情境加深印象！"},{"id":"m_60","v":"scooter","c":"rules","src":"機車筆試 #60","q":"開始施行心肺復甦術後，不可中斷超過幾秒鐘以上？","o":["10 秒","13 秒","15 秒"],"a":0,"e":"交通部官方標準答案為「10 秒」，建議搭配道路情境加深印象！"},{"id":"m_61","v":"scooter","c":"rules","src":"機車筆試 #61","q":"施行 CPR(心肺復甦術)時，在給予人工呼吸時，若無法吹入氣體則應如何處理？","o":["重新打開呼吸道，再吹 1 口氣","放棄急救","馬上施行胸部按壓"],"a":0,"e":"交通部官方標準答案為「重新打開呼吸道，再吹 1 口氣」，建議搭配道路情境加深印象！"},{"id":"m_62","v":"scooter","c":"rules","src":"機車筆試 #62","q":"CPR(心肺復甦術)實施程序：「叫→叫→C→A→B→D」中的「D」是指","o":["壓額提下巴","取得 AED(自動體外心臟去顫器)去顫","死亡"],"a":1,"e":"交通部官方標準答案為「取得 AED(自動體外心臟去顫器)去顫」，建議搭配道路情境加深印象！"},{"id":"m_63","v":"scooter","c":"rules","src":"機車筆試 #63","q":"停止施行 CPR(心肺復甦術)的理由為何？","o":["救護人員到達接替救護工作","傷患已恢復心跳","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_64","v":"scooter","c":"rules","src":"機車筆試 #64","q":"血色鮮紅血液連續作噴狀流出係：","o":["靜脈出血","微血管出血","動脈出血"],"a":2,"e":"交通部官方標準答案為「動脈出血」，建議搭配道路情境加深印象！"},{"id":"m_65","v":"scooter","c":"rules","src":"機車筆試 #65","q":"斷骨穿出皮外大量流血時，應先","o":["企圖把斷骨推回原位","止血","送醫"],"a":1,"e":"交通部官方標準答案為「止血」，建議搭配道路情境加深印象！"},{"id":"m_66","v":"scooter","c":"rules","src":"機車筆試 #66","q":"騎車途中，目睹車禍發生應","o":["儘速駛離現場","暫留現場協助救護，並向警方處理人員作證","如有查詢謊稱未看到，以免波及官司"],"a":1,"e":"交通部官方標準答案為「暫留現場協助救護，並向警方處理人員作證」，建議搭配道路情境加深印象！"},{"id":"m_73","v":"scooter","c":"hazard","src":"機車筆試 #73","q":"機車發生交通事故後，關於事故現場清除作業，下列敘述何者正確？","o":["事故雙方已完成拍照存證且對責任歸屬無爭議時，得逕行清除現場恢復交通","應等待肇事處理機關指示後，方可進行現場清除作業","僅造成車輛輕微損傷且未妨礙交通之事故，得自行清除現場後再行報案"],"a":1,"e":"交通部官方標準答案為「應等待肇事處理機關指示後，方可進行現場清除作業」，建議搭配道路情境加深印象！"},{"id":"m_74","v":"scooter","c":"hazard","src":"機車筆試 #74","q":"機車發生道路交通事故後，關於車輛移置及報警義務，下列敘述何者正確？","o":["無人傷亡且車輛尚能行駛時，應先標繪車輛位置或以攝影記錄後，將車輛移置不妨礙交通處，並仍應通知警察機關","無人傷亡且雙方當場和解者，應先標繪車輛位置後移置車輛，但得免通知警察機關","有人受傷時，無論當事人是否同意，均不得移動車輛，應維持現場完整等待警察到場"],"a":0,"e":"交通部官方標準答案為「無人傷亡且車輛尚能行駛時，應先標繪車輛位置或以攝影記錄後，將車輛移置不妨礙交通處，並仍應通知警察機關」，建議搭配道路情境加深印象！"},{"id":"m_75","v":"scooter","c":"rules","src":"機車筆試 #75","q":"機車駕駛人肇事致他人受傷時，關於現場處置之優先順序，下列敘述何者正確？","o":["應先報警並保持現場完整，待警方指示後再對傷者進行救護，以免影響肇責釐清","應立即對傷者採取救護措施並通知消防機關，同時依規定進行現場標示及報警","應先以攝影完整記錄現場及傷者位置後，再行救護並報警處理"],"a":1,"e":"交通部官方標準答案為「應立即對傷者採取救護措施並通知消防機關，同時依規定進行現場標示及報警」，建議搭配道路情境加深印象！"},{"id":"m_76","v":"scooter","c":"hazard","src":"機車筆試 #76","q":"機車發生交通事故後，關於通報處理之方式，下列敘述何者正確？","o":["應立即撥打110報案，簡要說明事故地點、傷亡情形，並依指示進行後續處置","應先完成現場拍照蒐證及車輛位置標繪後，再行報案以提供較完整之事故資訊","應先與對方確認雙方損害程度及責任歸屬後，再視情況決定是否報案"],"a":0,"e":"交通部官方標準答案為「應立即撥打110報案，簡要說明事故地點、傷亡情形，並依指示進行後續處置」，建議搭配道路情境加深印象！"},{"id":"m_77","v":"scooter","c":"rules","src":"機車筆試 #77","q":"駕駛人因違反道路交通管理處罰條例規定，其駕駛執照被吊銷後，除特定重大違規情形外，多久時間內不得重新考領？","o":["應經 1年","應經 3年","應經 5年"],"a":0,"e":"交通部官方標準答案為「應經 1年」，建議搭配道路情境加深印象！"},{"id":"m_78","v":"scooter","c":"rules","src":"機車筆試 #78","q":"實行心肺復甦術(CPR)時，關於傷患的姿勢，下列何者正確？","o":["傷患的頭部要高於心臟","確保傷患仰臥於堅硬的平面上","可隨意搬動傷患以利急救"],"a":1,"e":"交通部官方標準答案為「確保傷患仰臥於堅硬的平面上」，建議搭配道路情境加深印象！"},{"id":"m_79","v":"scooter","c":"rules","src":"機車筆試 #79","q":"當病患疑似頸椎受傷時，急救時應如何處理呼吸道？","o":["使用壓額抬下巴法暢通呼吸道","小心固定傷患頭頸部後，使用下顎推拉法暢通呼吸道","先確認是否清醒，再進行心肺復甦術禁止不當行為(酒駕、不使用手機、危險駕駛)"],"a":1,"e":"交通部官方標準答案為「小心固定傷患頭頸部後，使用下顎推拉法暢通呼吸道」，建議搭配道路情境加深印象！"},{"id":"m_80","v":"scooter","c":"rules","src":"機車筆試 #80","q":"在行車中途，精神疲勞，稍有睡意，你應該怎麼辦：","o":["繼續駕駛","擦抹萬金油及藥物，助長精神照常行駛","到最近安全處所停車，下車稍作休息，消除疲勞再駕駛"],"a":2,"e":"交通部官方標準答案為「到最近安全處所停車，下車稍作休息，消除疲勞再駕駛」，建議搭配道路情境加深印象！"},{"id":"m_81","v":"scooter","c":"rules","src":"機車筆試 #81","q":"酒後駕車，對駕駛人會產生「視覺之隧道效應」，駕駛者猶如在隧道中行車，前有亮光但四周漆黑，故酒後駕車：","o":["視野不變","視野變廣","視野變窄"],"a":2,"e":"交通部官方標準答案為「視野變窄」，建議搭配道路情境加深印象！"},{"id":"m_82","v":"scooter","c":"rules","src":"機車筆試 #82","q":"行駛於公路時，亂拋擲物品、煙蒂或火種：","o":["是極不道德的危險行為","只要我高興有什麼不可以","避免車子髒亂，應該丟棄"],"a":0,"e":"交通部官方標準答案為「是極不道德的危險行為」，建議搭配道路情境加深印象！"},{"id":"m_83","v":"scooter","c":"rules","src":"機車筆試 #83","q":"機車駕駛人以後輪著地、蛇行駕駛因而肇事者，應","o":["僅勸導之","罰鍰並沒入車輛","罰鍰並吊銷其駕駛執照"],"a":2,"e":"交通部官方標準答案為「罰鍰並吊銷其駕駛執照」，建議搭配道路情境加深印象！"},{"id":"m_84","v":"scooter","c":"rules","src":"機車筆試 #84","q":"酒精濃度超過規定標準，駕車肇事致人重傷或死亡者，經吊銷駕駛執照後，依規定：","o":["終身不得考領駕駛執照，且無重新考領之機會","終身不得考領駕駛執照，但符合特定條件得重新考領","3 年後得重新考領駕駛執照"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：終身不得考領駕駛執照，且無重新考領之機會。"},{"id":"m_85","v":"scooter","c":"rules","src":"機車筆試 #85","q":"駕駛人在道路上以蛇行或僅以後輪著地等危險方式駕車因而肇事者，應處","o":["罰鍰並吊銷駕照","吊扣駕照","罰鍰"],"a":0,"e":"交通部官方標準答案為「罰鍰並吊銷駕照」，建議搭配道路情境加深印象！"},{"id":"m_86","v":"scooter","c":"rules","src":"機車筆試 #86","q":"機車駕駛人行駛於道路時，以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為者，將受何種處分？","o":["處罰鍰","僅施以道安講習","勸導"],"a":0,"e":"交通部官方標準答案為「處罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_87","v":"scooter","c":"rules","src":"機車筆試 #87","q":"機車駕駛人患病影響安全駕駛、或飲用酒類後其吐氣所含酒精濃度達每公升 0.15 毫克者，","o":["不得開車","照常可以駕駛","開車時不可太快"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：不得開車。"},{"id":"m_88","v":"scooter","c":"rules","src":"機車筆試 #88","q":"機車所有人，明知駕駛人有酒後駕車之情形而不予禁止，除處以罰鍰外，並應吊扣其機車牌照","o":["3 個月","1 年","2 年"],"a":2,"e":"交通部官方標準答案為「2 年」，建議搭配道路情境加深印象！"},{"id":"m_89","v":"scooter","c":"rules","src":"機車筆試 #89","q":"駕駛人駕駛汽車經測試檢定，其吐氣所含酒精濃度不得達每公升","o":["0.15 毫克","0.25 毫克","0.55 毫克"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：0.15 毫克。"},{"id":"m_90","v":"scooter","c":"rules","src":"機車筆試 #90","q":"酒精、麻醉劑及興奮劑中毒者，可否參加駕駛執照考驗？","o":["可以","不可以","須先通過直線平衡測試才可以"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：不可以。"},{"id":"m_91","v":"scooter","c":"hazard","src":"機車筆試 #91","q":"任意以迫近、驟然變換車道或其他不當方式，迫使他車讓道等危險方式駕車因而肇事者，應處","o":["罰鍰","吊扣駕照","罰鍰並吊銷駕照"],"a":2,"e":"交通部官方標準答案為「罰鍰並吊銷駕照」，建議搭配道路情境加深印象！"},{"id":"m_92","v":"scooter","c":"hazard","src":"機車筆試 #92","q":"非遇突發狀況，在行駛途中任意驟然減速、煞車或於車道中暫停等危險方式駕車因而肇事者，應處","o":["罰鍰","吊扣駕照","罰鍰並吊銷駕照"],"a":2,"e":"交通部官方標準答案為「罰鍰並吊銷駕照」，建議搭配道路情境加深印象！"},{"id":"m_93","v":"scooter","c":"rules","src":"機車筆試 #93","q":"駕駛人駕駛汽車行經警察機關設有告示執行酒測或毒品檢定之處所，不依指示停車接受稽查，或拒絕接受該項測試之檢定者","o":["處罰鍰，並當場移置保管該汽車","吊銷該駕駛執照及施以道路交通安全講習","以上皆是"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：以上皆是。"},{"id":"m_94","v":"scooter","c":"rules","src":"機車筆試 #94","q":"騎乘機車遭舉發違規酒駕，於何種違規樣態將處駕駛人新臺幣 12 萬元罰鍰、吊銷駕照 3 年及施以道路交通安全講習","o":["於 10 年內第 2 次再次遭舉發違規酒駕","不依指示停車接受酒測稽查或拒絕酒測","以上皆是"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：於 10 年內第 2 次再次遭舉發違規酒駕。"},{"id":"m_95","v":"scooter","c":"rules","src":"機車筆試 #95","q":"騎乘機車遭舉發違規酒駕，於幾年內再次遭舉發違規酒駕，將處罰鍰 12 萬元、吊銷駕照 3 年，及施以道安講習之處分?","o":["5 年","10 年","12 年"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：10 年。"},{"id":"m_96","v":"scooter","c":"rules","src":"機車筆試 #96","q":"機車駕駛人於下列何種情況下，可以使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊？","o":["行進中","等待紅燈的時候","將機車停靠於路邊"],"a":2,"e":"交通部官方標準答案為「將機車停靠於路邊」，建議搭配道路情境加深印象！"},{"id":"m_97","v":"scooter","c":"rules","src":"機車筆試 #97","q":"機車駕駛人於 10 年內，經測試檢定酒後駕車第 2 次，當場移置保管該機車及吊銷其駕駛執照 3 年，並處罰鍰新臺幣","o":["6 萬元","9 萬元","12 萬元"],"a":2,"e":"交通部官方標準答案為「12 萬元」，建議搭配道路情境加深印象！"},{"id":"m_98","v":"scooter","c":"hazard","src":"機車筆試 #98","q":"駕駛人任意以迫近、驟然變換車道或其他不當方式，迫使他車讓道者，除罰鍰外，並當場禁止其駕駛及吊扣該汽車牌照","o":["3 個月","6 個月","12 個月"],"a":1,"e":"交通部官方標準答案為「6 個月」，建議搭配道路情境加深印象！"},{"id":"m_99","v":"scooter","c":"rules","src":"機車筆試 #99","q":"有關機車號牌規定下列何者不正確？","o":["應正面懸掛於車輛後端之明顯適當位置","不得變造損毀、塗抹或粘貼其他材料、加裝邊框或霓虹燈、裝置旋轉架","可裁剪或扭曲懸掛"],"a":2,"e":"交通部官方標準答案為「可裁剪或扭曲懸掛」，建議搭配道路情境加深印象！"},{"id":"m_100","v":"scooter","c":"rules","src":"機車筆試 #100","q":"於身心障礙專用停車位違規停車者","o":["罰鍰","吊扣牌照","勸導"],"a":0,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_101","v":"scooter","c":"signs","src":"機車筆試 #101","q":"駕駛人不在未劃分標線道路之中央右側駕車者，應處：","o":["吊扣駕駛執照","罰鍰","吊扣行車執照"],"a":1,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_102","v":"scooter","c":"rules","src":"機車筆試 #102","q":"汽車駕駛人於道路上併排停車，依規定應處罰鍰新臺幣：","o":["1,200 元以上 2,400 元以下","2,400 元以上 3,600 元以下","1,800 元以上 3,000 元以下"],"a":2,"e":"交通部官方標準答案為「1,800 元以上 3,000 元以下」，建議搭配道路情境加深印象！"},{"id":"m_103","v":"scooter","c":"rules","src":"機車筆試 #103","q":"汽機車駕駛人經酒精濃度測試檢定超過標準值，第 1 次違規除罰鍰、當場移置保管該汽機車外，並吊扣駕駛執照：","o":["3 個月","6 個月","1~2 年"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：1~2 年。"},{"id":"m_104","v":"scooter","c":"rules","src":"機車筆試 #104","q":"機車所有人已領有號牌而不懸掛或不依指定位置懸掛者，應處罰：","o":["罰鍰並吊扣牌照","罰鍰並吊銷牌照","罰鍰，當場移置保管該機車並吊銷牌照"],"a":2,"e":"交通部官方標準答案為「罰鍰，當場移置保管該機車並吊銷牌照」，建議搭配道路情境加深印象！"},{"id":"m_105","v":"scooter","c":"rules","src":"機車筆試 #105","q":"牌照借供他車使用或使用他車牌照行駛者，除罰鍰外，並應：","o":["吊扣牌照","吊銷牌照","沒入車輛"],"a":1,"e":"交通部官方標準答案為「吊銷牌照」，建議搭配道路情境加深印象！"},{"id":"m_106","v":"scooter","c":"rules","src":"機車筆試 #106","q":"機車所有人明知駕駛人酒精濃度超過規定標準，仍不予禁止其駕駛該機車，應處罰鍰新臺幣：","o":["18,000 元以上 120,000 元以下","30,000 元以上 120,000 元以下","6,000 元以上 12,000 元以下"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：18,000 元以上 120,000 元以下。"},{"id":"m_107","v":"scooter","c":"rules","src":"機車筆試 #107","q":"四輪以上車輛駕駛人於 10 年內，經測試檢定酒後駕車第 2 次，當場移置保管該汽車及吊銷其駕駛執照 3 年，並處罰鍰新臺幣","o":["6 萬元","9 萬元","15 萬元"],"a":2,"e":"交通部官方標準答案為「15 萬元」，建議搭配道路情境加深印象！"},{"id":"m_108","v":"scooter","c":"rules","src":"機車筆試 #108","q":"駕駛人若拒絕接受酒精濃度測試檢定者，除處罰鍰新臺幣 180,000 元，並：","o":["吊銷其駕駛執照","吊扣其駕駛執照","吊扣其行車執照"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊銷其駕駛執照。"},{"id":"m_109","v":"scooter","c":"rules","src":"機車筆試 #109","q":"酒精濃度超過規定標準駕車之違規人，於 10 年內違反酒後駕車之規定 2 次以上者，除處罰鍰，及當場移置保管該機車，並應：","o":["吊扣其行車執照","吊銷其駕駛執照","吊扣其駕駛執照"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊銷其駕駛執照。"},{"id":"m_110","v":"scooter","c":"rules","src":"機車筆試 #110","q":"駕駛人在快車道上依規定行駛，因行人或慢車不依規定，擅自進入快車道，而致人受傷或死亡，依法應負刑事責任者：","o":["一樣不變","減輕其刑","加重其刑"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減輕其刑。"},{"id":"m_111","v":"scooter","c":"rules","src":"機車筆試 #111","q":"駕駛人無照駕駛或酒醉駕車因而致人受傷或死亡，依法應負刑事責任者，加重其刑至","o":["三分之一","二分之一","一倍"],"a":1,"e":"交通部官方標準答案為「二分之一」，建議搭配道路情境加深印象！"},{"id":"m_112","v":"scooter","c":"rules","src":"機車筆試 #112","q":"拼裝車輛未經核准領用牌證行駛或報廢車仍行駛道路者，除禁止其行駛外，其車輛","o":["沒入之並罰鍰","公告拍賣之","繳清罰鍰後始得領回"],"a":0,"e":"交通部官方標準答案為「沒入之並罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_113","v":"scooter","c":"rules","src":"機車筆試 #113","q":"下列何種違規行為得對車輛所有人逕行舉發處罰：","o":["無照駕駛","酒醉駕車","違規停車而駕駛人不在場"],"a":2,"e":"交通部官方標準答案為「違規停車而駕駛人不在場」，建議搭配道路情境加深印象！"},{"id":"m_114","v":"scooter","c":"rules","src":"機車筆試 #114","q":"哪些駕駛行為，得以科學儀器取得證據資料，逕行舉發處罰：","o":["超速","未保持安全距離","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_115","v":"scooter","c":"rules","src":"機車筆試 #115","q":"騎乘機車在設有快慢車道分隔線之慢車道，時速不得超過","o":["30 公里","40 公里","50 公里"],"a":1,"e":"交通部官方標準答案為「40 公里」，建議搭配道路情境加深印象！"},{"id":"m_116","v":"scooter","c":"rules","src":"機車筆試 #116","q":"行駛於有劃分島劃分快慢車道之道路，","o":["在慢車道行駛車輛不得左轉","在快車道行駛車輛不得右轉","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_117","v":"scooter","c":"signs","src":"機車筆試 #117","q":"機車駕駛人，行經有燈光號誌管制之大眾捷運系統車輛共用通行交岔路口闖紅燈，經當場舉發者：","o":["罰鍰新臺幣 1,800～5,400 元並予違規記點","吊扣駕照 1 個月","罰鍰新臺幣 3,600～10,800 元並予違規記點"],"a":2,"e":"交通部官方標準答案為「罰鍰新臺幣 3,600～10,800 元並予違規記點」，建議搭配道路情境加深印象！"},{"id":"m_118","v":"scooter","c":"signs","src":"機車筆試 #118","q":"公園出入口設有禁止機車進入標誌，但未設置車(路)阻，請問機車駕駛人可以騎車進公園嗎？","o":["可以","不可以","不一定，視情況而定"],"a":1,"e":"交通部官方標準答案為「不可以」，建議搭配道路情境加深印象！"},{"id":"m_121","v":"scooter","c":"rules","src":"機車筆試 #121","q":"小型輕型、普通輕型及普通重型機車後座附載人員的規定，何者正確？","o":["在駕駛人後設有固定座位者，得附載 1 人","小型輕型機車禁止附載人員","僅有重型機車可以附載人員"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：小型輕型機車禁止附載人員。"},{"id":"m_122","v":"scooter","c":"signs","src":"機車筆試 #122","q":"關於「騎車或停等紅燈時使用手機」的敘述，下列何者正確？","o":["只要車輛沒有移動，就能安全使用手機","視情況而定，只要不被警察看到即可","這樣做會分心，屬於錯誤且危險的行為"],"a":2,"e":"交通部官方標準答案為「這樣做會分心，屬於錯誤且危險的行為」，建議搭配道路情境加深印象！"},{"id":"m_123","v":"scooter","c":"rules","src":"機車筆試 #123","q":"機車短小輕便且機動性高，下列駕駛行為敘述何者正確？","o":["可以併行競駛","可以快速穿越車縫及行人穿越道","應減速慢行並遠離大型車，避免進入內輪差及視野死角"],"a":2,"e":"交通部官方標準答案為「應減速慢行並遠離大型車，避免進入內輪差及視野死角」，建議搭配道路情境加深印象！"},{"id":"m_124","v":"scooter","c":"rules","src":"機車筆試 #124","q":"行車中，突然有疲倦感想睡覺，下列行為何者正確？","o":["應尋覓適當地點休息，待精神恢復再上路","增加行車速率，以提振精神","只要降低行車速度，就不會影響行車安全"],"a":0,"e":"交通部官方標準答案為「應尋覓適當地點休息，待精神恢復再上路」，建議搭配道路情境加深印象！"},{"id":"m_125","v":"scooter","c":"rules","src":"機車筆試 #125","q":"駕駛人服用感冒藥或鎮定劑後，關於駕駛車輛之安全考量，下列敘述何者正確？","o":["服用後若未感到明顯嗜睡或不適，經短暫休息後即可駕駛","此類藥物可能影響反應力與判斷力，服用後應避免駕駛","一般非處方感冒藥劑量較低，對駕駛能力無顯著影響，可正常駕駛"],"a":1,"e":"交通部官方標準答案為「此類藥物可能影響反應力與判斷力，服用後應避免駕駛」，建議搭配道路情境加深印象！"},{"id":"m_126","v":"scooter","c":"rules","src":"機車筆試 #126","q":"駕駛人因身體或精神狀況影響安全駕駛能力時，關於是否得駕駛車輛，下列敘述何者正確？","o":["輕微疲勞或身體不適時，只要提高警覺並縮短行駛距離，仍可駕駛","精神不濟或患有影響安全駕駛之疾病者，不得駕駛車輛","服用感冒藥或止痛藥後若未感到明顯嗜睡，仍可正常駕駛"],"a":1,"e":"交通部官方標準答案為「精神不濟或患有影響安全駕駛之疾病者，不得駕駛車輛」，建議搭配道路情境加深印象！"},{"id":"m_127","v":"scooter","c":"rules","src":"機車筆試 #127","q":"機車駕駛人行車時，以手持方式使用行動電話或其他電訊設備，將受何種處罰？","o":["免處罰鍰","處罰鍰","吊扣駕照"],"a":1,"e":"交通部官方標準答案為「處罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_128","v":"scooter","c":"rules","src":"機車筆試 #128","q":"機車在單一車道內，與他車並行，被現場舉發將處以何種處罰？","o":["只記點不罰鍰","處罰鍰並記違規點數","罰鍰不記點"],"a":1,"e":"交通部官方標準答案為「處罰鍰並記違規點數」，建議搭配道路情境加深印象！"},{"id":"m_129","v":"scooter","c":"hazard","src":"機車筆試 #129","q":"機車變換車道或轉彎時，未依規定顯示方向燈，經當場舉發，會造成何種處罰？","o":["不會處罰","處罰鍰並吊銷駕照","處罰鍰並記違規點數"],"a":2,"e":"交通部官方標準答案為「處罰鍰並記違規點數」，建議搭配道路情境加深印象！"},{"id":"m_130","v":"scooter","c":"rules","src":"機車筆試 #130","q":"依道路交通管理處罰條例規定，機車對於人行道之使用，下列何者正確？","o":["機車得以低速在有人行道之路段通行","機車不得在人行道行駛","機車於特殊狀況(如壅塞)得暫時行駛人行道"],"a":1,"e":"交通部官方標準答案為「機車不得在人行道行駛」，建議搭配道路情境加深印象！"},{"id":"m_131","v":"scooter","c":"rules","src":"機車筆試 #131","q":"關於機車附載後座乘客之乘坐方式，下列敘述何者正確？","o":["後座乘客穿著裙裝或行動不便時，得採側坐方式以維護乘坐便利","後座乘客應正面跨坐，不得側坐","後座乘客於低速行駛或短程接送時，得採側坐方式乘坐"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：後座乘客應正面跨坐，不得側坐。"},{"id":"m_132","v":"scooter","c":"rules","src":"機車筆試 #132","q":"機車駕駛人若感到疲倦或連續駕車時間過長時，應如何處置？","o":["只要精神狀況尚可，仍可繼續駕駛","應以降低車速的方式，繼續保持行駛，避免疲勞","應立即尋找安全地點停車休息，待體力恢復後方得繼續駕駛"],"a":2,"e":"交通部官方標準答案為「應立即尋找安全地點停車休息，待體力恢復後方得繼續駕駛」，建議搭配道路情境加深印象！"},{"id":"m_133","v":"scooter","c":"signs","src":"機車筆試 #133","q":"機車駕駛人行經設有學校、醫院標誌之路段，不減速慢行，經交通勤務警察攔截，若未嚴重危害交通安全、秩序，且情節輕微，依法如何處罰？","o":["交通勤務警察得對其施以勸導，免予舉發","應處罰鍰，並上道安講習 3 小時","僅處罰鍰"],"a":0,"e":"交通部官方標準答案為「交通勤務警察得對其施以勸導，免予舉發」，建議搭配道路情境加深印象！"},{"id":"m_134","v":"scooter","c":"rules","src":"機車筆試 #134","q":"關於機車安全駕駛行為，下列敘述何者正確？","o":["行經路口時若號誌為綠燈，應加速通過以減少滯留路口之時間","行經路口時應依規定減速慢行，並注意左右來車及行人動態","行經路口前應變換至車陣前方位置，以確保擁有較佳視野及優先起步"],"a":1,"e":"交通部官方標準答案為「行經路口時應依規定減速慢行，並注意左右來車及行人動態」，建議搭配道路情境加深印象！"},{"id":"m_135","v":"scooter","c":"signs","src":"機車筆試 #135","q":"闖紅燈經逕行舉發之處罰，下列何者正確？","o":["不罰鍰，只記違規點數","處罰鍰，並記違規點數","處罰鍰，但不記違規點數"],"a":2,"e":"交通部官方標準答案為「處罰鍰，但不記違規點數」，建議搭配道路情境加深印象！"},{"id":"m_136","v":"scooter","c":"signs","src":"機車筆試 #136","q":"闖紅燈未肇事經當場舉發，對駕駛人應給予什麼處罰？","o":["吊銷其駕照","處以罰鍰並記違規點數","吊扣其駕照"],"a":1,"e":"交通部官方標準答案為「處以罰鍰並記違規點數」，建議搭配道路情境加深印象！"},{"id":"m_137","v":"scooter","c":"rules","src":"機車筆試 #137","q":"機車駕駛人酒後駕車，下列何者正確？","o":["不會受罰","只會處罰鍰","會處罰鍰、吊扣駕照及參加道安講習"],"a":2,"e":"交通部官方標準答案為「會處罰鍰、吊扣駕照及參加道安講習」，建議搭配道路情境加深印象！"},{"id":"m_138","v":"scooter","c":"rules","src":"機車筆試 #138","q":"機車駕駛人因酒精濃度超過規定標準而駕車，致人受傷或死亡者，應處以何種處罰？","o":["處罰鍰並吊扣駕照","處罰鍰並吊銷駕照","依刑法規定處理(如公共危險罪)，並吊銷駕照"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：依刑法規定處理(如公共危險罪)，並吊銷駕照。"},{"id":"m_139","v":"scooter","c":"rules","src":"機車筆試 #139","q":"機車駕駛人酒駕違規 10 年內第 2 次違規者，其罰鍰處分為？","o":["處新臺幣 3 萬元罰鍰","處新臺幣 6 萬元罰鍰","處新臺幣 12 萬元罰鍰"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：處新臺幣 12 萬元罰鍰。"},{"id":"m_140","v":"scooter","c":"rules","src":"機車筆試 #140","q":"駕駛人因酒醉駕車而肇事致人重傷死亡，對其駕駛執照之處分，下列何者正確？","o":["吊銷駕駛人駕駛執照 3 年","吊銷駕駛人駕駛執照，並終身不得再考領","吊扣駕駛人駕駛執照 2 至 4 年，期滿得再次考領"],"a":1,"e":"交通部官方標準答案為「吊銷駕駛人駕駛執照，並終身不得再考領」，建議搭配道路情境加深印象！"},{"id":"m_141","v":"scooter","c":"rules","src":"機車筆試 #141","q":"駕駛人騎乘機車經酒測值超過規定標準時，關於其行政處罰，下列敘述何者正確？","o":["初次違規且酒測值輕微超標者，得以勸導講習代替吊扣駕照處分","違規當下未發生交通事故者，僅處罰鍰，免予吊扣駕照","初犯應處罰鍰及吊扣駕照"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：初犯應處罰鍰及吊扣駕照。"},{"id":"m_142","v":"scooter","c":"rules","src":"機車筆試 #142","q":"機車駕駛人經測試檢定酒精濃度超過規定標準，且未肇事致人受傷或死亡者，除處以罰鍰外，其駕駛執照應處以何種處分？","o":["吊扣其駕駛執照 1 年至 2 年，並當場移置保管該機車","吊扣其駕駛執照 6 個月，並處以道安講習","吊銷其駕駛執照，且 3 年內不得重新考領"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊扣其駕駛執照 1 年至 2 年，並當場移置保管該機車。"},{"id":"m_143","v":"scooter","c":"rules","src":"機車筆試 #143","q":"機車駕駛人若初次拒絕接受酒精濃度測試之檢定(拒絕酒測)，將面臨何種處罰？","o":["處新臺幣 12 萬元罰鍰，並吊扣其駕駛執照 1 年","處新臺幣 18 萬元罰鍰，並當場吊銷其駕駛執照","處新臺幣 9 萬元罰鍰，並施以道路交通安全講習"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：處新臺幣 18 萬元罰鍰，並當場吊銷其駕駛執照。"},{"id":"m_144","v":"scooter","c":"rules","src":"機車筆試 #144","q":"機車駕駛人酒精濃度超過規定標準而駕車者，第一次違規最高可處多少罰鍰？","o":["新臺幣 6 萬元","新臺幣 9 萬元","新臺幣 12 萬元"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：新臺幣 12 萬元。"},{"id":"m_145","v":"scooter","c":"rules","src":"機車筆試 #145","q":"機車駕駛人酒駕且附載未滿 12 歲兒童者，會面臨何種處罰？","o":["僅處以罰鍰","吊扣其駕駛執照 3 個月","除罰鍰外，並吊扣其駕駛執照"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：除罰鍰外，並吊扣其駕駛執照。"},{"id":"m_146","v":"scooter","c":"rules","src":"機車筆試 #146","q":"駕駛動力交通工具而吐氣所含酒精濃度達每公升 0.25 毫克或血液中酒精濃度達百分之 0.05 以上者，處何種刑罰？","o":["處 1 年以下有期徒刑","處 3 年以下有期徒刑","處 5 年以下有期徒刑行車檢查(設備、燈光)"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：處 3 年以下有期徒刑。"},{"id":"m_147","v":"scooter","c":"hazard","src":"機車筆試 #147","q":"檢查機車的煞車時，輕抓煞車拉桿，應有保留多少間隙？","o":["不應有間隙","應要有 1 至 2 公分間隙","應要有 3 至 4 公分以上間隙"],"a":1,"e":"交通部官方標準答案為「應要有 1 至 2 公分間隙」，建議搭配道路情境加深印象！"},{"id":"m_148","v":"scooter","c":"rules","src":"機車筆試 #148","q":"機車消音器損壞後，不加修復仍然行駛者，依道路交通管理處罰條例應處","o":["罰鍰並責令改正","交通警察告誡","吊扣牌照"],"a":0,"e":"交通部官方標準答案為「罰鍰並責令改正」，建議搭配道路情境加深印象！"},{"id":"m_150","v":"scooter","c":"hazard","src":"機車筆試 #150","q":"駕駛人在起駛前應","o":["鳴按喇叭","顯示方向燈，儘快駛入車道","顯示方向燈，注意前後左右有無障礙或車輛行人"],"a":2,"e":"交通部官方標準答案為「顯示方向燈，注意前後左右有無障礙或車輛行人」，建議搭配道路情境加深印象！"},{"id":"m_151","v":"scooter","c":"rules","src":"機車筆試 #151","q":"遇有緊急或危險情況按鳴喇叭時，應以單響為原則，並","o":["不得連續按鳴 3 次","每次時間不得超過半秒鐘","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_152","v":"scooter","c":"rules","src":"機車筆試 #152","q":"於下列何種情形行駛時應開亮頭燈？","o":["遇濃霧、雨、天色昏暗或視線不清時","行經隧道時","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_153","v":"scooter","c":"hazard","src":"機車筆試 #153","q":"有關機車煞車燈燈色，下列何者正確？","o":["紅色","橙色","黃色"],"a":0,"e":"交通部官方標準答案為「紅色」，建議搭配道路情境加深印象！"},{"id":"m_154","v":"scooter","c":"hazard","src":"機車筆試 #154","q":"機車裝設霧燈之規定，以下何者正確？","o":["前後霧燈應為 1 盞或 2 盞","前霧燈限用黃色或淡黃色或白色，後霧燈限用紅色","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_155","v":"scooter","c":"rules","src":"機車筆試 #155","q":"機車頭燈之燈色應為","o":["白色或淡黃色","藍色","沒有規定"],"a":0,"e":"交通部官方標準答案為「白色或淡黃色」，建議搭配道路情境加深印象！"},{"id":"m_156","v":"scooter","c":"hazard","src":"機車筆試 #156","q":"煞車燈之規定，何者不正確？","o":["燈色應為淡黃色","煞車作用時，應為續亮，不得閃爍","應為紅色"],"a":0,"e":"交通部官方標準答案為「燈色應為淡黃色」，建議搭配道路情境加深印象！"},{"id":"m_158","v":"scooter","c":"rules","src":"機車筆試 #158","q":"小型輕型機車之輪胎直徑之規定為何？應在","o":["300 公釐以上，420 公釐以下","200 公釐以上，400 公釐以下","250 公釐以上，350 公釐以下"],"a":0,"e":"交通部官方標準答案為「300 公釐以上，420 公釐以下」，建議搭配道路情境加深印象！"},{"id":"m_159","v":"scooter","c":"rules","src":"機車筆試 #159","q":"小型輕型機車車輛空重(含電池)應在","o":["75 公斤以下","70 公斤以下","65 公斤以下"],"a":1,"e":"交通部官方標準答案為「70 公斤以下」，建議搭配道路情境加深印象！"},{"id":"m_160","v":"scooter","c":"rules","src":"機車筆試 #160","q":"機車排氣管隔熱防護裝置","o":["不影響騎車操作所以可不裝","隨興可裝可不裝","為避免燙傷他人，規定均需安裝"],"a":2,"e":"交通部官方標準答案為「為避免燙傷他人，規定均需安裝」，建議搭配道路情境加深印象！"},{"id":"m_161","v":"scooter","c":"rules","src":"機車筆試 #161","q":"機車設備下列何者不正確？","o":["不得裝設可發出不同音調之喇叭","左右兩側之照後鏡不得拆除","擋泥板可以不裝"],"a":2,"e":"交通部官方標準答案為「擋泥板可以不裝」，建議搭配道路情境加深印象！"},{"id":"m_162","v":"scooter","c":"rules","src":"機車筆試 #162","q":"現行機車出廠滿幾年辦理轉讓過戶時需要參加臨時檢驗？","o":["5 年","7 年","10 年"],"a":0,"e":"交通部官方標準答案為「5 年」，建議搭配道路情境加深印象！"},{"id":"m_163","v":"scooter","c":"rules","src":"機車筆試 #163","q":"機車因故辦理停駛，期限最多不得超過","o":["1 年","1 年半","2 年"],"a":0,"e":"交通部官方標準答案為「1 年」，建議搭配道路情境加深印象！"},{"id":"m_165","v":"scooter","c":"hazard","src":"機車筆試 #165","q":"機車發生交通事故遭受重大損壞，經修復後應實施","o":["定期檢驗","臨時檢驗","申請牌照檢驗"],"a":1,"e":"交通部官方標準答案為「臨時檢驗」，建議搭配道路情境加深印象！"},{"id":"m_166","v":"scooter","c":"rules","src":"機車筆試 #166","q":"機車全高不得超過：","o":["2 公尺","2.5 公尺","3 公尺"],"a":0,"e":"交通部官方標準答案為「2 公尺」，建議搭配道路情境加深印象！"},{"id":"m_167","v":"scooter","c":"rules","src":"機車筆試 #167","q":"機車裝置照後鏡，其功能為","o":["增加車輛平衡","方便駕駛人整理儀容","幫助駕駛人增加兩側視野"],"a":2,"e":"交通部官方標準答案為「幫助駕駛人增加兩側視野」，建議搭配道路情境加深印象！"},{"id":"m_168","v":"scooter","c":"hazard","src":"機車筆試 #168","q":"速克達型(無段變速型)機車之煞車拉桿","o":["右手控制前輪、左手控制後輪","左手控制前輪、右手控制後輪","左手、右手同時控制前、後輪"],"a":0,"e":"交通部官方標準答案為「右手控制前輪、左手控制後輪」，建議搭配道路情境加深印象！"},{"id":"m_169","v":"scooter","c":"rules","src":"機車筆試 #169","q":"車輛長時間停放未使用，最好多久發動 1 次，每次 3-5 分鐘，以維持車輛引擎最佳啟動狀況？","o":["每季","每週","每月"],"a":1,"e":"交通部官方標準答案為「每週」，建議搭配道路情境加深印象！"},{"id":"m_170","v":"scooter","c":"rules","src":"機車筆試 #170","q":"汽油引擎正常之排氣顏色為","o":["黑色","藍白色","無色"],"a":2,"e":"交通部官方標準答案為「無色」，建議搭配道路情境加深印象！"},{"id":"m_171","v":"scooter","c":"rules","src":"機車筆試 #171","q":"機車引擎之排氣顏色為黑色，可能為","o":["汽油完全燃燒","汽油燃燒不完全","燃燒引擎機油"],"a":1,"e":"交通部官方標準答案為「汽油燃燒不完全」，建議搭配道路情境加深印象！"},{"id":"m_172","v":"scooter","c":"rules","src":"機車筆試 #172","q":"機車排放廢氣中會造成地球溫室效應的主要氣體是哪一種?","o":["一氧化碳","二氧化碳","水蒸氣"],"a":1,"e":"交通部官方標準答案為「二氧化碳」，建議搭配道路情境加深印象！"},{"id":"m_173","v":"scooter","c":"rules","src":"機車筆試 #173","q":"檢查機車引擎機油時","o":["引擎熄火","停在平坦地面","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_174","v":"scooter","c":"rules","src":"機車筆試 #174","q":"機車引擎機油除定期檢查外","o":["應定期更換","不須更換","視機油廠牌而定"],"a":0,"e":"交通部官方標準答案為「應定期更換」，建議搭配道路情境加深印象！"},{"id":"m_175","v":"scooter","c":"rules","src":"機車筆試 #175","q":"添加機油時，應由何處加入?","o":["機油尺孔","引擎上機油蓋口","汽油箱蓋口"],"a":1,"e":"交通部官方標準答案為「引擎上機油蓋口」，建議搭配道路情境加深印象！"},{"id":"m_176","v":"scooter","c":"rules","src":"機車筆試 #176","q":"機車是否更換機油濾清器?","o":["視機油廠牌而定","不須更換","按照機車使用手冊規範而定"],"a":2,"e":"交通部官方標準答案為「按照機車使用手冊規範而定」，建議搭配道路情境加深印象！"},{"id":"m_177","v":"scooter","c":"hazard","src":"機車筆試 #177","q":"夜間或黑暗處，檢查電瓶液時，不可使用之照明工具為","o":["手電筒","打火機","電源工作燈"],"a":1,"e":"交通部官方標準答案為「打火機」，建議搭配道路情境加深印象！"},{"id":"m_178","v":"scooter","c":"rules","src":"機車筆試 #178","q":"電瓶樁頭塗上何物，可以防止腐蝕並使導電良好?","o":["油漆","黃油","柏油"],"a":1,"e":"交通部官方標準答案為「黃油」，建議搭配道路情境加深印象！"},{"id":"m_179","v":"scooter","c":"rules","src":"機車筆試 #179","q":"機車起動馬達使用之電源來自","o":["發電機供給","電瓶供給","引擎供給"],"a":1,"e":"交通部官方標準答案為「電瓶供給」，建議搭配道路情境加深印象！"},{"id":"m_180","v":"scooter","c":"rules","src":"機車筆試 #180","q":"機車安裝空氣濾清器的主要目的是","o":["避免吸入空氣中沙塵損傷汽缸","減少機車運轉噪音","過濾排放廢氣，減少污染"],"a":0,"e":"交通部官方標準答案為「避免吸入空氣中沙塵損傷汽缸」，建議搭配道路情境加深印象！"},{"id":"m_181","v":"scooter","c":"rules","src":"機車筆試 #181","q":"輪胎氣壓不足時，易造成","o":["輪胎兩側磨損","輪胎中央磨損","轉向變輕"],"a":0,"e":"交通部官方標準答案為「輪胎兩側磨損」，建議搭配道路情境加深印象！"},{"id":"m_183","v":"scooter","c":"rules","src":"機車筆試 #183","q":"輪胎氣壓太高時，易造成","o":["輪胎兩側磨損","輪胎中央磨損","行駛耗油增加"],"a":1,"e":"交通部官方標準答案為「輪胎中央磨損」，建議搭配道路情境加深印象！"},{"id":"m_184","v":"scooter","c":"rules","src":"機車筆試 #184","q":"輪胎氣壓過高時，易造成","o":["車輛避震器加速損壞","輪胎中央磨損","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_185","v":"scooter","c":"rules","src":"機車筆試 #185","q":"輪胎胎面中央的花紋有較嚴重磨耗，其原因為","o":["輪胎氣壓太低","輪胎氣壓太高","車輛載重過大"],"a":1,"e":"交通部官方標準答案為「輪胎氣壓太高」，建議搭配道路情境加深印象！"},{"id":"m_187","v":"scooter","c":"rules","src":"機車筆試 #187","q":"機車輪胎之胎紋深度小於多少應即更換？","o":["2 公釐","1.5 公釐","達到輪胎的磨耗指示點"],"a":2,"e":"交通部官方標準答案為「達到輪胎的磨耗指示點」，建議搭配道路情境加深印象！"},{"id":"m_188","v":"scooter","c":"rules","src":"機車筆試 #188","q":"機車輪胎規格 3.50-10-8PR 表示","o":["輪胎寬度 3.5 英吋","輪胎內徑 10 英吋","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_189","v":"scooter","c":"rules","src":"機車筆試 #189","q":"駕駛人檢查輪胎之內容主要為","o":["檢查胎壓是否正常","檢查輪胎外表是否龜裂、損傷或異常磨損","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_190","v":"scooter","c":"rules","src":"機車筆試 #190","q":"輪胎構造中，哪一部分強度最弱?","o":["胎面","胎邊(胎腹)","胎唇"],"a":1,"e":"交通部官方標準答案為「胎邊(胎腹)」，建議搭配道路情境加深印象！"},{"id":"m_191","v":"scooter","c":"rules","src":"機車筆試 #191","q":"檢查輪胎氣壓必須於","o":["行駛後輪胎胎溫高於常溫時","行駛前輪胎胎溫處於常溫時","隨時均可"],"a":1,"e":"交通部官方標準答案為「行駛前輪胎胎溫處於常溫時」，建議搭配道路情境加深印象！"},{"id":"m_192","v":"scooter","c":"rules","src":"機車筆試 #192","q":"輪胎氣壓太低會造成","o":["胎邊容易受損而造成爆胎","增加摩擦阻力而增加油耗","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_194","v":"scooter","c":"rules","src":"機車筆試 #194","q":"建議使用之輪胎，以輪胎製造後不超過","o":["3 年","6 年","9 年為原則"],"a":1,"e":"交通部官方標準答案為「6 年」，建議搭配道路情境加深印象！"},{"id":"m_195","v":"scooter","c":"rules","src":"機車筆試 #195","q":"機車輪胎上的胎紋最主要功能為何?","o":["排水及增加摩擦力","增加行駛速度","防止輪胎表面龜裂"],"a":0,"e":"交通部官方標準答案為「排水及增加摩擦力」，建議搭配道路情境加深印象！"},{"id":"m_196","v":"scooter","c":"rules","src":"機車筆試 #196","q":"輪胎製造日期編號：MMD1213 表示","o":["2013 年 12 月","2012 年第 13 週","2013 年第 12 週"],"a":2,"e":"交通部官方標準答案為「2013 年第 12 週」，建議搭配道路情境加深印象！"},{"id":"m_197","v":"scooter","c":"rules","src":"機車筆試 #197","q":"輪胎胎紋太淺之危險性：","o":["影響輪胎摩擦力及抓地力，易延長煞車距離而發生事故","雨天行駛時輪胎排水性變差，易發生打滑失控","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_198","v":"scooter","c":"rules","src":"機車筆試 #198","q":"機車照後鏡之使用，何者不適當?","o":["行進中與前車距離很近時，需觀看照後鏡以利超車","行駛前應將照後鏡調整至容易觀察後方車輛或道路狀況之角度與位置","可利用等待紅燈時間調整照後鏡"],"a":0,"e":"交通部官方標準答案為「行進中與前車距離很近時，需觀看照後鏡以利超車」，建議搭配道路情境加深印象！"},{"id":"m_200","v":"scooter","c":"rules","src":"機車筆試 #200","q":"安全帽經強力碰撞後","o":["不宜再使用","外觀無損壞可繼續使用","製造日期於 3 年內外觀無損壞可繼續使用"],"a":0,"e":"交通部官方標準答案為「不宜再使用」，建議搭配道路情境加深印象！"},{"id":"m_201","v":"scooter","c":"rules","src":"機車筆試 #201","q":"機車附載成員未戴安全帽","o":["處罰駕駛人","處罰附載成員","不處罰"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：處罰駕駛人。"},{"id":"m_202","v":"scooter","c":"rules","src":"機車筆試 #202","q":"下列敘述何者正確？","o":["胎面與輪胎磨耗指示平齊時，表示需更換輪胎","胎面與輪胎磨耗指示垂直時，表示需更換輪胎","機車輪胎任一點胎紋深度達 1.6 公釐時，表示需更換輪胎"],"a":0,"e":"交通部官方標準答案為「胎面與輪胎磨耗指示平齊時，表示需更換輪胎」，建議搭配道路情境加深印象！"},{"id":"m_203","v":"scooter","c":"rules","src":"機車筆試 #203","q":"下列何者非騎車出發前之必要動作","o":["檢查燈光","確認胎壓","暖車"],"a":2,"e":"交通部官方標準答案為「暖車」，建議搭配道路情境加深印象！"},{"id":"m_204","v":"scooter","c":"rules","src":"機車筆試 #204","q":"機車照後鏡之敘述，何者錯誤?","o":["大多為凸面鏡","幫助騎士掌握車輛後方狀況","行進中若發現照後鏡無法順利觀察後方狀況，行駛中應即刻進行調整"],"a":2,"e":"交通部官方標準答案為「行進中若發現照後鏡無法順利觀察後方狀況，行駛中應即刻進行調整」，建議搭配道路情境加深印象！"},{"id":"m_205","v":"scooter","c":"rules","src":"機車筆試 #205","q":"機車駐車架之敘述，何者錯誤?","o":["可分為主腳架與側腳架","屬於需作經常性更換之零件","側腳架較不穩固，僅建議於短暫停車時使用"],"a":1,"e":"交通部官方標準答案為「屬於需作經常性更換之零件」，建議搭配道路情境加深印象！"},{"id":"m_206","v":"scooter","c":"rules","src":"機車筆試 #206","q":"機車方向燈之敘述，下列何者錯誤?","o":["用以提醒前後方來車，本車欲轉彎之方向","燈色應為橙色","可依路況決定轉彎前是否顯示"],"a":2,"e":"交通部官方標準答案為「可依路況決定轉彎前是否顯示」，建議搭配道路情境加深印象！"},{"id":"m_207","v":"scooter","c":"rules","src":"機車筆試 #207","q":"機車基本配件及功能下列何者正確?","o":["照後鏡會阻礙機車於車陣中穿梭之流暢，必要時可拆除","頭燈包含遠光燈與近光燈","照後鏡屬於凹面鏡"],"a":1,"e":"交通部官方標準答案為「頭燈包含遠光燈與近光燈」，建議搭配道路情境加深印象！"},{"id":"m_208","v":"scooter","c":"hazard","src":"機車筆試 #208","q":"騎乘機車如果爆胎，第一時間應","o":["立即煞車","放鬆油門","轉動方向把手"],"a":1,"e":"交通部官方標準答案為「放鬆油門」，建議搭配道路情境加深印象！"},{"id":"m_209","v":"scooter","c":"rules","src":"機車筆試 #209","q":"機車改裝，下列何者有違規定？","o":["擅自裝設高亮度 HID 頭燈","將排氣管往上翹","以上皆有違規定"],"a":2,"e":"交通部官方標準答案為「以上皆有違規定」，建議搭配道路情境加深印象！"},{"id":"m_210","v":"scooter","c":"rules","src":"機車筆試 #210","q":"選用安全帽之原則","o":["愈緊愈好，避免被風吹走","選深色的，比較不易髒","以上皆非"],"a":2,"e":"交通部官方標準答案為「以上皆非」，建議搭配道路情境加深印象！"},{"id":"m_211","v":"scooter","c":"rules","src":"機車筆試 #211","q":"下列何項不會顯示於機車儀表板？","o":["遠光燈指示","輪胎磨耗指示","行車速度指示"],"a":1,"e":"交通部官方標準答案為「輪胎磨耗指示」，建議搭配道路情境加深印象！"},{"id":"m_212","v":"scooter","c":"rules","src":"機車筆試 #212","q":"以下何者非機車懸吊裝置之主要功能?","o":["減少輪胎磨損","能增加引擎動力","使車輛能更安全與舒適的操控"],"a":1,"e":"交通部官方標準答案為「能增加引擎動力」，建議搭配道路情境加深印象！"},{"id":"m_213","v":"scooter","c":"hazard","src":"機車筆試 #213","q":"機車煞車方式要隨外在環境調整，在乾燥或下坡路段","o":["前輪煞車為主、後輪煞車為輔","後輪煞車為主、前輪煞車為輔","前、後輪煞車平均分配"],"a":0,"e":"交通部官方標準答案為「前輪煞車為主、後輪煞車為輔」，建議搭配道路情境加深印象！"},{"id":"m_214","v":"scooter","c":"hazard","src":"機車筆試 #214","q":"機車煞車方式要隨外在環境調整，在濕滑或上坡路段","o":["前輪煞車為主、後輪煞車為輔","後輪煞車為主、前輪煞車為輔","前、後輪煞車平均分配"],"a":1,"e":"交通部官方標準答案為「後輪煞車為主、前輪煞車為輔」，建議搭配道路情境加深印象！"},{"id":"m_215","v":"scooter","c":"rules","src":"機車筆試 #215","q":"更換機車電瓶時，先將主開關鑰匙轉至〝OFF〞位置，再拆卸電瓶，步驟為：","o":["先拆負極線，再拆正極線","先拆正極線，再拆負極線","先拆後拆都可以"],"a":0,"e":"交通部官方標準答案為「先拆負極線，再拆正極線」，建議搭配道路情境加深印象！"},{"id":"m_216","v":"scooter","c":"rules","src":"機車筆試 #216","q":"空氣濾清器如堆積塵埃，造成：","o":["馬力降低","耗油","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_221","v":"scooter","c":"rules","src":"機車筆試 #221","q":"使用機車時，除了注意是否有汽油外，下列敘述何者正確？","o":["不需要額外做基本保養","需額外做基本保養，以確保車況","只需要檢查輪胎胎紋深度"],"a":1,"e":"交通部官方標準答案為「需額外做基本保養，以確保車況」，建議搭配道路情境加深印象！"},{"id":"m_222","v":"scooter","c":"hazard","src":"機車筆試 #222","q":"機車煞車時出現異常聲響，關於處置方式，下列敘述何者正確？","o":["若異音僅於潮濕天氣出現且煞車功能正常，屬正常現象無須特別處理","應儘速至合格機車行由專業技師檢查煞車系統，確認異常原因並進行必要檢修","可自行檢視來令片厚度，若尚未磨損至警示線則無安全疑慮"],"a":1,"e":"交通部官方標準答案為「應儘速至合格機車行由專業技師檢查煞車系統，確認異常原因並進行必要檢修」，建議搭配道路情境加深印象！"},{"id":"m_223","v":"scooter","c":"rules","src":"機車筆試 #223","q":"機車行車前應實施安全檢查，關於檢查項目，下列敘述何者正確？","o":["主要檢查煞車及輪胎狀況，確認制動系統正常即可安全上路","機車出廠前已通過安全檢驗，日常騎乘僅需於定期保養時進行全面檢查","應檢查燈光、方向燈、煞車、輪胎、喇叭及照後鏡等項目，確保各系統正常運作"],"a":2,"e":"交通部官方標準答案為「應檢查燈光、方向燈、煞車、輪胎、喇叭及照後鏡等項目，確保各系統正常運作」，建議搭配道路情境加深印象！"},{"id":"m_224","v":"scooter","c":"rules","src":"機車筆試 #224","q":"有關安全帽的注意事項，下列敘述何者錯誤？","o":["受過撞擊之安全帽，如外觀無損壞，則可正常使用不必更換","頭帶長度不宜過長或過短，約留1 指空間大小","扣子應該在下巴後方，保留1指縫的空間，並且旋鈕緊固"],"a":0,"e":"交通部官方標準答案為「受過撞擊之安全帽，如外觀無損壞，則可正常使用不必更換」，建議搭配道路情境加深印象！"},{"id":"m_225","v":"scooter","c":"rules","src":"機車筆試 #225","q":"機車駕駛人及附載乘客配戴安全帽時，關於帽帶之扣繫方式，下列敘述何者正確？","o":["帽帶扣繫後應保留約一至二指寬之鬆緊度，以兼顧舒適性與透氣需求","安全帽應正面配戴並將帽帶確實扣緊，使安全帽穩固貼合頭部","短程騎乘或低速行駛時，帽帶僅需輕扣固定，無須緊繫"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：安全帽應正面配戴並將帽帶確實扣緊，使安全帽穩固貼合頭部。"},{"id":"m_226","v":"scooter","c":"rules","src":"機車筆試 #226","q":"關於機車安全帽之選購，下列敘述何者正確？","o":["選購時應以配戴舒適度及通風散熱性能為首要考量","應選購貼有經濟部標準檢驗局商品檢驗標識之合格安全帽","進口品牌安全帽通過國際安全認證者，其防護性能較國內檢驗標準更為嚴格，可安心選購"],"a":1,"e":"交通部官方標準答案為「應選購貼有經濟部標準檢驗局商品檢驗標識之合格安全帽」，建議搭配道路情境加深印象！"},{"id":"m_227","v":"scooter","c":"rules","src":"機車筆試 #227","q":"關於機車車燈之改裝或加工，下列敘述何者正確？","o":["車燈黏貼透明保護膜以防止刮傷，且不影響燈光亮度者，符合規定","加裝經檢審驗合格之高亮度燈泡以提升夜間照明效果，符合規定","車燈不得噴色、黏貼膠紙或加裝燈罩，以免影響辨識效果"],"a":2,"e":"交通部官方標準答案為「車燈不得噴色、黏貼膠紙或加裝燈罩，以免影響辨識效果」，建議搭配道路情境加深印象！"},{"id":"m_228","v":"scooter","c":"rules","src":"機車筆試 #228","q":"關於機車排氣管之改裝規定，下列敘述何者正確？","o":["更換為通過環保署認證且排放值合格之排氣管，符合改裝規定","使用原廠同型號零件更換排氣管位置，因未變更規格故符合規定","排氣管不得變更數量及位置，亦不得拆除消音器或觸媒裝置"],"a":2,"e":"交通部官方標準答案為「排氣管不得變更數量及位置，亦不得拆除消音器或觸媒裝置」，建議搭配道路情境加深印象！"},{"id":"m_229","v":"scooter","c":"rules","src":"機車筆試 #229","q":"機車在引擎發動前，應檢查的項目為何？","o":["僅須檢查汽油量","僅須檢查機油量","須檢查機油及汽油量"],"a":2,"e":"交通部官方標準答案為「須檢查機油及汽油量」，建議搭配道路情境加深印象！"},{"id":"m_230","v":"scooter","c":"rules","src":"機車筆試 #230","q":"下列何者是量測機車機油量最準確的時機？","o":["剛停車熄火時","機車發生傾斜時","機車靜置於平坦處，引擎熄火一段時間後"],"a":2,"e":"交通部官方標準答案為「機車靜置於平坦處，引擎熄火一段時間後」，建議搭配道路情境加深印象！"},{"id":"m_231","v":"scooter","c":"rules","src":"機車筆試 #231","q":"關於機車輪胎氣壓的敘述，下列何者正確？","o":["充氣氣壓愈高愈佳","胎壓應當低於原廠規定，以增加抓地力","胎壓應符合原廠規定，且胎紋深度足夠"],"a":2,"e":"交通部官方標準答案為「胎壓應符合原廠規定，且胎紋深度足夠」，建議搭配道路情境加深印象！"},{"id":"m_232","v":"scooter","c":"rules","src":"機車筆試 #232","q":"若車輛輪胎胎壓「過高」，則輪胎何處磨損會最嚴重？","o":["胎紋的兩側","胎紋的內側部分","胎紋的中央部分"],"a":2,"e":"交通部官方標準答案為「胎紋的中央部分」，建議搭配道路情境加深印象！"},{"id":"m_233","v":"scooter","c":"rules","src":"機車筆試 #233","q":"機車儀錶板上用以表示行駛里程累積數的是下列何者？","o":["里程計","速度表","轉速表"],"a":0,"e":"交通部官方標準答案為「里程計」，建議搭配道路情境加深印象！"},{"id":"m_234","v":"scooter","c":"rules","src":"機車筆試 #234","q":"機車油量表顯示「E」時，表示什麼意思？","o":["油量充足，可以繼續行駛","表示油量已不高，應儘速加油","機油不足，應添加機油"],"a":1,"e":"交通部官方標準答案為「表示油量已不高，應儘速加油」，建議搭配道路情境加深印象！"},{"id":"m_235","v":"scooter","c":"rules","src":"機車筆試 #235","q":"關於大型重型機車(逾250c.c.)的定期檢驗規定，下列敘述何者正確？","o":["出廠滿1 年後，每年應至少檢驗1 次","出廠年份未滿5 年者，免予定期檢驗","出廠滿5 年以上者，每滿半年應檢驗1 次"],"a":1,"e":"交通部官方標準答案為「出廠年份未滿5 年者，免予定期檢驗」，建議搭配道路情境加深印象！"},{"id":"m_236","v":"scooter","c":"hazard","src":"機車筆試 #236","q":"夜間騎乘機車，對向來車持續開啟遠光燈造成眩目，下列何種做法最能確保安全？","o":["以遠光燈回應示意對方切換近光燈","視線略偏向右側路緣標線，維持穩定車速與車道，避免直視對向燈光","減速至路邊停車，等待對向車輛通過平交道、強制險、環保駕駛、特殊天候、"],"a":1,"e":"交通部官方標準答案為「視線略偏向右側路緣標線，維持穩定車速與車道，避免直視對向燈光」，建議搭配道路情境加深印象！"},{"id":"m_237","v":"scooter","c":"hazard","src":"機車筆試 #237","q":"行車速度愈快，則煞車距離愈長，速度若增加 1 倍，煞車距離即會增為","o":["2 倍","4 倍","8 倍"],"a":1,"e":"交通部官方標準答案為「4 倍」，建議搭配道路情境加深印象！"},{"id":"m_238","v":"scooter","c":"rules","src":"機車筆試 #238","q":"行車速度愈快，駕駛人的視野","o":["不變","愈狹窄","愈寬廣"],"a":1,"e":"交通部官方標準答案為「愈狹窄」，建議搭配道路情境加深印象！"},{"id":"m_239","v":"scooter","c":"rules","src":"機車筆試 #239","q":"行駛在積水路段，應","o":["低速行駛","快速通過","多使用煞車"],"a":0,"e":"交通部官方標準答案為「低速行駛」，建議搭配道路情境加深印象！"},{"id":"m_240","v":"scooter","c":"rules","src":"機車筆試 #240","q":"對肇事責任鑑定有異議，","o":["絕對服從","向覆議機關申請覆議","向警察機關提出告訴"],"a":1,"e":"交通部官方標準答案為「向覆議機關申請覆議」，建議搭配道路情境加深印象！"},{"id":"m_241","v":"scooter","c":"rules","src":"機車筆試 #241","q":"下列何者最接近防衛駕駛觀念?","o":["即使自己遵守交通規則，還是必須小心防範他人違規對自己造成傷害","選購耐撞車種，並加強安全配備","騎在路中間，大家都看得到"],"a":0,"e":"交通部官方標準答案為「即使自己遵守交通規則，還是必須小心防範他人違規對自己造成傷害」，建議搭配道路情境加深印象！"},{"id":"m_242","v":"scooter","c":"rules","src":"機車筆試 #242","q":"行車安全距離的描述，下列何者錯誤?","o":["因機車車身小，故行駛其後所保持的安全距離與同車速的汽車相比，可以再縮短一些","即使停車時也該保持安全距離","被超車後應該略為減速重新取得安全距離"],"a":0,"e":"交通部官方標準答案為「因機車車身小，故行駛其後所保持的安全距離與同車速的汽車相比，可以再縮短一些」，建議搭配道路情境加深印象！"},{"id":"m_243","v":"scooter","c":"rules","src":"機車筆試 #243","q":"關於「購買安全帽注意事項」，下列何者錯誤?","o":["必須貼有標準檢驗局之認證合格標籤","安全帽受過強力撞擊後，若外觀沒有損壞則不必更換","應選擇顏色鮮明或有反光材料之安全帽"],"a":1,"e":"交通部官方標準答案為「安全帽受過強力撞擊後，若外觀沒有損壞則不必更換」，建議搭配道路情境加深印象！"},{"id":"m_244","v":"scooter","c":"rules","src":"機車筆試 #244","q":"請問應如何選購機車安全帽較為適當?","o":["用工程用安全帽，又輕又透風","選擇貼有標準檢驗局之認證合格標籤，比較有保障","選深色的，比較不容易髒"],"a":1,"e":"交通部官方標準答案為「選擇貼有標準檢驗局之認證合格標籤，比較有保障」，建議搭配道路情境加深印象！"},{"id":"m_245","v":"scooter","c":"hazard","src":"機車筆試 #245","q":"關於內輪差的敘述，何者錯誤?","o":["車輛在轉彎時，後輪向內偏移","軸距越長的車輛內輪差越大","小客車沒有內輪差"],"a":2,"e":"交通部官方標準答案為「小客車沒有內輪差」，建議搭配道路情境加深印象！"},{"id":"m_246","v":"scooter","c":"rules","src":"機車筆試 #246","q":"機車駕駛人行經路面積水路段時應如何操作較恰當?","o":["低速行駛","多使用煞車","快速通過"],"a":0,"e":"交通部官方標準答案為「低速行駛」，建議搭配道路情境加深印象！"},{"id":"m_247","v":"scooter","c":"rules","src":"機車筆試 #247","q":"以下何者「不是」騎乘機車時的危險行為?","o":["騎車後座載人","參加車隊夜間狂飆","聚餐酒後夜遊"],"a":0,"e":"交通部官方標準答案為「騎車後座載人」，建議搭配道路情境加深印象！"},{"id":"m_248","v":"scooter","c":"rules","src":"機車筆試 #248","q":"車輛行駛彎道時速度愈高，所產生的離心力","o":["愈大","愈小","不變"],"a":0,"e":"交通部官方標準答案為「愈大」，建議搭配道路情境加深印象！"},{"id":"m_249","v":"scooter","c":"hazard","src":"機車筆試 #249","q":"機車緊急煞車時切記不可以用力過猛而鎖死輪胎，並採取","o":["放開油門後控制後輪煞車","放開油門後使用前後輪煞車","放開油門後控制前輪煞車"],"a":1,"e":"交通部官方標準答案為「放開油門後使用前後輪煞車」，建議搭配道路情境加深印象！"},{"id":"m_250","v":"scooter","c":"rules","src":"機車筆試 #250","q":"騎乘機車時良好的手肘姿勢為何？","o":["向前伸直","向身體靠攏","向外張開"],"a":1,"e":"交通部官方標準答案為「向身體靠攏」，建議搭配道路情境加深印象！"},{"id":"m_251","v":"scooter","c":"rules","src":"機車筆試 #251","q":"騎車穿越積水路段後，應特別注意","o":["試開燈光","試拉煞車","試轉動油門加油"],"a":1,"e":"交通部官方標準答案為「試拉煞車」，建議搭配道路情境加深印象！"},{"id":"m_252","v":"scooter","c":"rules","src":"機車筆試 #252","q":"人的身體哪個部位一經撞擊，所產生死亡和後遺症是最高的?","o":["四肢","頭部","背部"],"a":1,"e":"交通部官方標準答案為「頭部」，建議搭配道路情境加深印象！"},{"id":"m_253","v":"scooter","c":"rules","src":"機車筆試 #253","q":"路面上積有油污，你騎車因而滑倒，你應該","o":["自認倒霉駛離","不必向最近警察派出所報案","用樹枝或其他標識放置兩端，提醒來往車輛注意，並通知警察機關處理"],"a":2,"e":"交通部官方標準答案為「用樹枝或其他標識放置兩端，提醒來往車輛注意，並通知警察機關處理」，建議搭配道路情境加深印象！"},{"id":"m_254","v":"scooter","c":"rules","src":"機車筆試 #254","q":"在郊外駕車如發現鵝群橫越道路時應","o":["大鳴喇叭促其趕快通過","加速通過鵝群","減速慢行待其通過後再行前進"],"a":2,"e":"交通部官方標準答案為「減速慢行待其通過後再行前進」，建議搭配道路情境加深印象！"},{"id":"m_255","v":"scooter","c":"rules","src":"機車筆試 #255","q":"汽機車強制保險針對車禍當事人死亡或全殘最高給付新臺幣","o":["10 萬元","20 萬元","300 萬元"],"a":2,"e":"交通部官方標準答案為「300 萬元」，建議搭配道路情境加深印象！"},{"id":"m_256","v":"scooter","c":"rules","src":"機車筆試 #256","q":"駕駛人行車速度，超過規定之最高時速經當場舉發者，應處","o":["罰鍰並記違規點數","吊扣行車執照","吊扣駕駛執照"],"a":0,"e":"交通部官方標準答案為「罰鍰並記違規點數」，建議搭配道路情境加深印象！"},{"id":"m_257","v":"scooter","c":"rules","src":"機車筆試 #257","q":"駕駛人因違規而被處罰鍰並記點，以後應","o":["不予理會","遵守交通規則，勿再違規","小心駕駛，以躲避警察取締"],"a":1,"e":"交通部官方標準答案為「遵守交通規則，勿再違規」，建議搭配道路情境加深印象！"},{"id":"m_258","v":"scooter","c":"rules","src":"機車筆試 #258","q":"不服從執行交通勤務之警察或依法令執行交通稽查任務人員之指揮或稽查，經當場舉發者，應處","o":["吊扣駕照 1 個月","吊扣駕照 2 個月","罰鍰並予記點"],"a":2,"e":"交通部官方標準答案為「罰鍰並予記點」，建議搭配道路情境加深印象！"},{"id":"m_259","v":"scooter","c":"rules","src":"機車筆試 #259","q":"領用牌照不需使用時，","o":["可以借供他車使用","得向當地公路監理機關申請繳銷","自行保存"],"a":1,"e":"交通部官方標準答案為「得向當地公路監理機關申請繳銷」，建議搭配道路情境加深印象！"},{"id":"m_260","v":"scooter","c":"rules","src":"機車筆試 #260","q":"領有重型機車駕駛執照者，可駕駛","o":["輕型機車","小型貨車","小客車"],"a":0,"e":"交通部官方標準答案為「輕型機車」，建議搭配道路情境加深印象！"},{"id":"m_261","v":"scooter","c":"rules","src":"機車筆試 #261","q":"駕駛人允許無駕駛執照之人駕駛其車輛者，應吊扣駕駛執照","o":["2 個月","3 個月","4 個月"],"a":1,"e":"交通部官方標準答案為「3 個月」，建議搭配道路情境加深印象！"},{"id":"m_262","v":"scooter","c":"rules","src":"機車筆試 #262","q":"駕駛人使用偽照、變造或矇領之駕駛執照駕車時，應處","o":["罰鍰","吊銷駕照","罰鍰並扣繳駕照"],"a":2,"e":"交通部官方標準答案為「罰鍰並扣繳駕照」，建議搭配道路情境加深印象！"},{"id":"m_264","v":"scooter","c":"hazard","src":"機車筆試 #264","q":"聞消防車、救護車、警備車、工程救險車、毒性化學物質災害事故應變車之警號，不立即避讓者，應處","o":["吊扣駕駛執照 3 個月","罰鍰並吊銷駕照","罰鍰"],"a":1,"e":"交通部官方標準答案為「罰鍰並吊銷駕照」，建議搭配道路情境加深印象！"},{"id":"m_265","v":"scooter","c":"rules","src":"機車筆試 #265","q":"違反道路交通管理事件行為人，接獲違反道路交通管理事件通知單後，應於幾天內得不經裁決，逕依罰鍰基準規定，向指定之處所繳納結案？","o":["10 天內","20 天內","30 天內"],"a":2,"e":"交通部官方標準答案為「30 天內」，建議搭配道路情境加深印象！"},{"id":"m_266","v":"scooter","c":"rules","src":"機車筆試 #266","q":"駕駛人駕車撞傷正執行交通勤務中之警察時，","o":["吊銷駕照並處罰鍰","吊扣駕照並處罰鍰","處最高罰鍰"],"a":0,"e":"交通部官方標準答案為「吊銷駕照並處罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_267","v":"scooter","c":"rules","src":"機車筆試 #267","q":"駕駛執照破損不易辨明時，要","o":["申請換發","重行考領","仍可持以行駛"],"a":0,"e":"交通部官方標準答案為「申請換發」，建議搭配道路情境加深印象！"},{"id":"m_268","v":"scooter","c":"rules","src":"機車筆試 #268","q":"駕駛人超速駕車者，但行車速度未超過規定之最高時速 40 公里以上，經當場舉發，應處以","o":["罰鍰","罰鍰並吊扣駕照 1 個月","罰鍰並記違規點數 1 點"],"a":2,"e":"交通部官方標準答案為「罰鍰並記違規點數 1 點」，建議搭配道路情境加深印象！"},{"id":"m_269","v":"scooter","c":"rules","src":"機車筆試 #269","q":"將駕照借供他人駕車，處罰吊扣駕照","o":["1 個月","2 個月","3 個月"],"a":2,"e":"交通部官方標準答案為「3 個月」，建議搭配道路情境加深印象！"},{"id":"m_270","v":"scooter","c":"rules","src":"機車筆試 #270","q":"利用機車犯罪，經判決有期徒刑以上之刑確定者，除吊銷駕駛執照外","o":["1 年內不得考領","3 年內不得考領","終身不得考領(但符合特定條件，且所受吊銷駕駛執照處分，執行已逾相關規定時間者，不在此限)"],"a":2,"e":"交通部官方標準答案為「終身不得考領(但符合特定條件，且所受吊銷駕駛執照處分，執行已逾相關規定時間者，不在此限)」，建議搭配道路情境加深印象！"},{"id":"m_271","v":"scooter","c":"rules","src":"機車筆試 #271","q":"違反道路交通安全規則，因而肇事致人重傷者，吊扣其駕照","o":["3 個月至 6 個月","1 個月至 2 個月","2 個月至 4 個月"],"a":0,"e":"交通部官方標準答案為「3 個月至 6 個月」，建議搭配道路情境加深印象！"},{"id":"m_272","v":"scooter","c":"rules","src":"機車筆試 #272","q":"駕駛人如肇事致人重傷或死亡，應即時處理，並向警察機關報告，不得逃逸，違者應處罰","o":["吊銷駕駛執照，並終身不得再考領(但符合特定條件，且所受吊銷駕駛執照處分，執行已逾相關規定時間者，不在此限)","應予罰鍰","吊扣駕駛執照 1 年"],"a":0,"e":"交通部官方標準答案為「吊銷駕駛執照，並終身不得再考領(但符合特定條件，且所受吊銷駕駛執照處分，執行已逾相關規定時間者，不在此限)」，建議搭配道路情境加深印象！"},{"id":"m_273","v":"scooter","c":"rules","src":"機車筆試 #273","q":"駕駛人在 1 年內，違規記點每達 12 點以上者，吊扣駕駛執照","o":["6 個月","2 個月","1 年"],"a":1,"e":"交通部官方標準答案為「2 個月」，建議搭配道路情境加深印象！"},{"id":"m_274","v":"scooter","c":"rules","src":"機車筆試 #274","q":"駕駛人因違規記點，2 年內經吊扣駕駛執照 2 次，再經記違規點數者，處以：","o":["罰鍰","吊扣駕照 1 個月","吊銷駕照"],"a":2,"e":"交通部官方標準答案為「吊銷駕照」，建議搭配道路情境加深印象！"},{"id":"m_275","v":"scooter","c":"rules","src":"機車筆試 #275","q":"臨時停車規定時間","o":["不得超過 3 分鐘，並保持立即行駛之狀態","不得超過 10 分鐘，駕駛人亦可離開座位","只要不超過 5 分鐘即可"],"a":0,"e":"交通部官方標準答案為「不得超過 3 分鐘，並保持立即行駛之狀態」，建議搭配道路情境加深印象！"},{"id":"m_277","v":"scooter","c":"rules","src":"機車筆試 #277","q":"在車站或其他公共場所出、入口","o":["可以停車","不得停車","無規定"],"a":1,"e":"交通部官方標準答案為「不得停車」，建議搭配道路情境加深印象！"},{"id":"m_278","v":"scooter","c":"rules","src":"機車筆試 #278","q":"重型機車在駕駛人後設有固定座位者，可附載","o":["1 人","2 人","3 人"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：1 人。"},{"id":"m_279","v":"scooter","c":"hazard","src":"機車筆試 #279","q":"聞有消防車、警備車、救護車、工程救險車、毒性化學物質災害事故應變車等之警號時，不論來自何方，應該","o":["不須避讓","只要不跨線行駛，就不必避讓","均應立即避讓，並不得在後跟隨急駛"],"a":2,"e":"交通部官方標準答案為「均應立即避讓，並不得在後跟隨急駛」，建議搭配道路情境加深印象！"},{"id":"m_280","v":"scooter","c":"rules","src":"機車筆試 #280","q":"機車路考不合格，申請再考驗者，距上次考驗時間，不得少於","o":["7 天","15 天","30 天"],"a":0,"e":"交通部官方標準答案為「7 天」，建議搭配道路情境加深印象！"},{"id":"m_281","v":"scooter","c":"rules","src":"機車筆試 #281","q":"機車車主及駕駛人有住址變更","o":["應持有關證件向公路監理機關辦理變更登記","不必辦理變更登記","向附近警察派出所辦理登記"],"a":0,"e":"交通部官方標準答案為「應持有關證件向公路監理機關辦理變更登記」，建議搭配道路情境加深印象！"},{"id":"m_282","v":"scooter","c":"rules","src":"機車筆試 #282","q":"機車報廢，應填具異動登記書，向公路監理機關辦理報廢登記，並同時繳還","o":["駕駛執照","號牌及行車執照","行車執照"],"a":1,"e":"交通部官方標準答案為「號牌及行車執照」，建議搭配道路情境加深印象！"},{"id":"m_283","v":"scooter","c":"rules","src":"機車筆試 #283","q":"機車未經登記檢驗又未領用牌照","o":["不准行駛","可以行駛","可在郊外行駛"],"a":0,"e":"交通部官方標準答案為「不准行駛」，建議搭配道路情境加深印象！"},{"id":"m_285","v":"scooter","c":"rules","src":"機車筆試 #285","q":"依現行規定，持普通重型機車駕駛執照，不得駕駛汽缸排氣量","o":["50 立方公分以上 250 立方公分以下","50 立方公分以下","逾 250 立方公分以上之二輪機車"],"a":2,"e":"交通部官方標準答案為「逾 250 立方公分以上之二輪機車」，建議搭配道路情境加深印象！"},{"id":"m_286","v":"scooter","c":"rules","src":"機車筆試 #286","q":"下列何者氣象資訊與道路災害息息相關，應多加留意？","o":["潮汐","降雨","氣溫"],"a":1,"e":"交通部官方標準答案為「降雨」，建議搭配道路情境加深印象！"},{"id":"m_287","v":"scooter","c":"rules","src":"機車筆試 #287","q":"下列哪種駕駛行為有誤？","o":["隨時收聽警察廣播電台，掌握即時路況訊息","如於道路上受困可利用路側之公路里程牌確認目前位置並求援","遭遇落石阻道時，可隨意將車輛停放路邊，不用特別觀察附近是否安全"],"a":2,"e":"交通部官方標準答案為「遭遇落石阻道時，可隨意將車輛停放路邊，不用特別觀察附近是否安全」，建議搭配道路情境加深印象！"},{"id":"m_288","v":"scooter","c":"rules","src":"機車筆試 #288","q":"假設不幸受困於山區道路應如何處置？","o":["利用公路里程牌確認目前位置後向外聯繫呼救","確認最近之安全停駐空間或緊急暫停空間，前往避險等待救援","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_289","v":"scooter","c":"rules","src":"機車筆試 #289","q":"下列何者「非」公路單位執行封橋封路等交通管制之目的？","o":["道路橋樑致災風險提升，行駛該路段可能造成人車危害，故提前封閉道路避免人車進入危險區域而造成生命財產損失","因施工或已發生災害造成道路阻斷，為加速搶修及確保用路人安全","封路封橋只是為了造成用路人不便，行程受阻"],"a":2,"e":"交通部官方標準答案為「封路封橋只是為了造成用路人不便，行程受阻」，建議搭配道路情境加深印象！"},{"id":"m_290","v":"scooter","c":"rules","src":"機車筆試 #290","q":"機車駕駛人如果未隨身攜帶駕駛執照、未隨車攜帶行車執照及強制汽車責任保險卡者：","o":["處罰鍰","勸導、告誡","免處罰鍰"],"a":2,"e":"交通部官方標準答案為「免處罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_291","v":"scooter","c":"rules","src":"機車筆試 #291","q":"普通重型機車附載物件之重量規定","o":["以 80 公斤為限","以 40 公斤為限","以 30 公斤為限"],"a":0,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：以 80 公斤為限。"},{"id":"m_292","v":"scooter","c":"rules","src":"機車筆試 #292","q":"駕駛汽機車未隨身攜帶駕駛執照不再處罰，主要原因為何？","o":["執法人員可透過電腦系統即時查詢駕駛資格","駕駛執照已全面電子化","駕駛執照已與國民身分證合併"],"a":0,"e":"交通部官方標準答案為「執法人員可透過電腦系統即時查詢駕駛資格」，建議搭配道路情境加深印象！"},{"id":"m_293","v":"scooter","c":"rules","src":"機車筆試 #293","q":"自中華民國 95 年 6 月 15 日起，機車出廠五年以上辦理轉讓過戶者，應申請實施","o":["臨時檢驗","定期檢驗","變更檢驗"],"a":0,"e":"交通部官方標準答案為「臨時檢驗」，建議搭配道路情境加深印象！"},{"id":"m_294","v":"scooter","c":"rules","src":"機車筆試 #294","q":"考領輕型機車或普通重型機車駕駛執照須年滿","o":["16 歲","18 歲","20 歲"],"a":1,"e":"交通部官方標準答案為「18 歲」，建議搭配道路情境加深印象！"},{"id":"m_295","v":"scooter","c":"rules","src":"機車筆試 #295","q":"駕駛執照業經吊銷、註銷仍駕駛機車者，除處罰鍰、當場禁止其駕駛外，該駕照並應","o":["自行銷毀","扣繳","無另外規定"],"a":1,"e":"交通部官方標準答案為「扣繳」，建議搭配道路情境加深印象！"},{"id":"m_296","v":"scooter","c":"rules","src":"機車筆試 #296","q":"駕駛執照吊扣期間仍駕駛機車者，除處罰鍰、當場禁止其駕駛外，並應","o":["處違規記點","處違規紀錄","吊銷駕駛執照"],"a":2,"e":"交通部官方標準答案為「吊銷駕駛執照」，建議搭配道路情境加深印象！"},{"id":"m_297","v":"scooter","c":"rules","src":"機車筆試 #297","q":"領有聯結車、大客車、大貨車或小型車駕駛執照，駕駛重型機車者，應處","o":["罰鍰","當場禁止其駕駛","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_298","v":"scooter","c":"rules","src":"機車筆試 #298","q":"機車駕駛人佔用自行車專用道行駛，經當場舉發者，應處","o":["加以勸導","罰鍰並記違規點數 1 點","無規定"],"a":1,"e":"交通部官方標準答案為「罰鍰並記違規點數 1 點」，建議搭配道路情境加深印象！"},{"id":"m_299","v":"scooter","c":"rules","src":"機車筆試 #299","q":"下列何者不得參加駕駛執照考驗","o":["有酒精、麻醉劑、興奮劑中毒者","未取得醫師出具最近兩年以上未發作診斷證明書之癲癇疾病者","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_300","v":"scooter","c":"rules","src":"機車筆試 #300","q":"牌照遺失或破損，不報請公路主管機關補發、換發或重新申請者應處以","o":["罰鍰及責令補換牌照","禁止其駕駛","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_301","v":"scooter","c":"rules","src":"機車筆試 #301","q":"號牌污穢，不洗刷清楚或為他物遮蔽，非行車途中因遇雨、雪道路泥濘所致者","o":["罰鍰及責令改正","禁止其駕駛","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_302","v":"scooter","c":"rules","src":"機車筆試 #302","q":"使用偽造、變造或矇領之駕駛執照駕駛小型車或機車者","o":["罰鍰並當場禁止其駕駛","未滿 18 歲之駕駛人及其法定代理人或監護人應同時施以道路交通安全講習","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_303","v":"scooter","c":"rules","src":"機車筆試 #303","q":"駕駛人行經泥濘或積水道路，不減速慢行，致污濕他人身體、衣物者","o":["罰鍰","記違規點數 1 點","吊扣駕照 1 個月"],"a":0,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_304","v":"scooter","c":"hazard","src":"機車筆試 #304","q":"駕駛人因雨、霧視線不清或道路上臨時發生障礙，不減速慢行者","o":["罰鍰","記違規點數 1 點","吊扣駕照 1 個月"],"a":0,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_305","v":"scooter","c":"hazard","src":"機車筆試 #305","q":"駕駛人在起駛前，不讓行進中之車輛、行人優先通行，經當場舉發者","o":["吊扣駕照 1 個月","施以道路交通安全講習","罰鍰並記違規點數 1 點"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：罰鍰並記違規點數 1 點。"},{"id":"m_306","v":"scooter","c":"rules","src":"機車筆試 #306","q":"不服從交通勤務警察或依法令執行交通指揮、稽查任務人員之指揮或稽查，經當場舉發者","o":["吊扣駕照 1 個月","罰鍰並記違規點數 1 點","施以道路交通安全講習"],"a":1,"e":"交通部官方標準答案為「罰鍰並記違規點數 1 點」，建議搭配道路情境加深印象！"},{"id":"m_307","v":"scooter","c":"rules","src":"機車筆試 #307","q":"依據現行法規，投保義務人於強制汽車責任保險期間屆滿後，逾多久仍未重新訂立保險契約者，主管機關得移請公路監理機關註銷其牌照？","o":["3 個月","6 個月","9 個月"],"a":1,"e":"交通部官方標準答案為「6 個月」，建議搭配道路情境加深印象！"},{"id":"m_308","v":"scooter","c":"rules","src":"機車筆試 #308","q":"依強制汽車責任保險法所處之罰鍰經限期繳納，屆期未繳納者","o":["吊扣駕照 1 個月","依法移送強制執行","以上皆是"],"a":1,"e":"交通部官方標準答案為「依法移送強制執行」，建議搭配道路情境加深印象！"},{"id":"m_309","v":"scooter","c":"rules","src":"機車筆試 #309","q":"報廢之汽車仍行駛者","o":["應處以罰鍰","禁止其行駛，車輛並沒入之","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_310","v":"scooter","c":"rules","src":"機車筆試 #310","q":"號牌遺失不報請公路主管機關補發，經舉發後仍不辦理而行駛者，處以","o":["罰鍰","禁止其行駛","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_311","v":"scooter","c":"hazard","src":"機車筆試 #311","q":"事故車輛機件及車上痕跡證據尚須檢驗、鑑定或查證者，警察機關","o":["不可扣留處理","扣留期間不得超過 1 個月","扣留期間不得超過 3 個月"],"a":2,"e":"交通部官方標準答案為「扣留期間不得超過 3 個月」，建議搭配道路情境加深印象！"},{"id":"m_312","v":"scooter","c":"hazard","src":"機車筆試 #312","q":"以下何者「非」道路交通事故案件之可向警察機關申請閱覽或提供相關資料之人？","o":["當事人","目擊證人","利害關係人"],"a":1,"e":"交通部官方標準答案為「目擊證人」，建議搭配道路情境加深印象！"},{"id":"m_313","v":"scooter","c":"hazard","src":"機車筆試 #313","q":"事故車輛機件損壞，其行駛安全堪虞者應","o":["禁止其行駛","強制沒入","緩慢駛離"],"a":0,"e":"交通部官方標準答案為「禁止其行駛」，建議搭配道路情境加深印象！"},{"id":"m_314","v":"scooter","c":"rules","src":"機車筆試 #314","q":"處理違反道路交通管理事件，有關文書送達之程序，依下列何者之規定？","o":["民法","刑法","行政程序法"],"a":2,"e":"交通部官方標準答案為「行政程序法」，建議搭配道路情境加深印象！"},{"id":"m_315","v":"scooter","c":"rules","src":"機車筆試 #315","q":"道路交通管理之稽查，違規紀錄，非由下列何者執行之？","o":["交通勤務警察","依法令執行交通稽查任務人員","地方法院法官"],"a":2,"e":"交通部官方標準答案為「地方法院法官」，建議搭配道路情境加深印象！"},{"id":"m_316","v":"scooter","c":"rules","src":"機車筆試 #316","q":"交通勤務警察或依法令執行交通稽查任務人員，對不服稽查而逃逸之人、車","o":["為免發生危險，不得追蹤稽查","得追蹤稽查","須鳴槍示警"],"a":1,"e":"交通部官方標準答案為「得追蹤稽查」，建議搭配道路情境加深印象！"},{"id":"m_317","v":"scooter","c":"rules","src":"機車筆試 #317","q":"違反道路交通管理事件受處罰人，無法 1 次完納罰鍰者","o":["吊扣駕照 1 至 3 個月","可拿物品抵押","得申請分期繳納罰鍰"],"a":2,"e":"交通部官方標準答案為「得申請分期繳納罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_318","v":"scooter","c":"hazard","src":"機車筆試 #318","q":"道路交通事故案件當事人或利害關係人得於幾日內向警察機關申請閱覽或提供相關資料？","o":["於事故現場提出申請該事故當事人登記聯單","於事故 7 日後得申請閱覽或提供現場圖現場照片","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_319","v":"scooter","c":"rules","src":"機車筆試 #319","q":"下列何者為道路交通安全規則所稱「慢車」？","o":["腳踏自行車","電動自行車","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_320","v":"scooter","c":"rules","src":"機車筆試 #320","q":"報考機車駕照，體格檢查視力之標準為何？","o":["單眼裸視視力各達 0.5，雙眼裸視視力應達 0.6","單眼矯正視力各達 0.6，雙眼矯正視力應達 0.8","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_321","v":"scooter","c":"rules","src":"機車筆試 #321","q":"機車車身式樣、車身、頭燈等設備或使用性質、顏色等如要變更，均應向公路監理機關辦理登記；違反者以下列何者為處分對象？","o":["車主","駕駛人","變更設備的機車車行"],"a":0,"e":"交通部官方標準答案為「車主」，建議搭配道路情境加深印象！"},{"id":"m_322","v":"scooter","c":"rules","src":"機車筆試 #322","q":"依現行規定，初次考領機車駕駛執照之流程，下列何者正確？","o":["筆試→路考→講習→領照","筆試→講習→路考→領照","講習→筆試→路考→領照"],"a":2,"e":"交通部官方標準答案為「講習→筆試→路考→領照」，建議搭配道路情境加深印象！"},{"id":"m_323","v":"scooter","c":"rules","src":"機車筆試 #323","q":"機車行車速度，超過規定最高時速幾公里以上即可能遭處罰新臺幣 6,000 元以上 36,000 元以下罰鍰、吊扣牌照 6 個月，及接受道安講習？","o":["40 公里","50 公里","60 公里"],"a":0,"e":"交通部官方標準答案為「40 公里」，建議搭配道路情境加深印象！"},{"id":"m_324","v":"scooter","c":"rules","src":"機車筆試 #324","q":"使用中之機車皆須投保強制汽車責任保險，且申請換發牌照、異動登記或過戶時，保險證有效期間至少應滿","o":["20 日","30 日","35 日以上"],"a":1,"e":"交通部官方標準答案為「30 日」，建議搭配道路情境加深印象！"},{"id":"m_325","v":"scooter","c":"rules","src":"機車筆試 #325","q":"車牌裝置於旋轉架上以規避違規超速照相取締之罰則，下列何者不正確？","o":["以車主為處分對象","吊扣牌照","處以罰鍰"],"a":1,"e":"交通部官方標準答案為「吊扣牌照」，建議搭配道路情境加深印象！"},{"id":"m_326","v":"scooter","c":"rules","src":"機車筆試 #326","q":"未滿 18 歲駕駛人違反無照騎車之處分，下列何者須施以道路交通安全講習？","o":["僅駕駛人","駕駛人之法定代理人或監護人","駕駛人及其法定代理人或監護人"],"a":2,"e":"交通部官方標準答案為「駕駛人及其法定代理人或監護人」，建議搭配道路情境加深印象！"},{"id":"m_327","v":"scooter","c":"rules","src":"機車筆試 #327","q":"機車失竊，其汽車燃料使用費徵至","o":["失竊前 1 天","至監理單位辦理失竊登記日","報案日"],"a":0,"e":"交通部官方標準答案為「失竊前 1 天」，建議搭配道路情境加深印象！"},{"id":"m_328","v":"scooter","c":"rules","src":"機車筆試 #328","q":"駕駛人之體格及體能變化已不符合格標準，應","o":["駕照繳回當地監理機關","不需繳回駕照","評估仍可駕駛即無需繳回"],"a":0,"e":"交通部官方標準答案為「駕照繳回當地監理機關」，建議搭配道路情境加深印象！"},{"id":"m_329","v":"scooter","c":"rules","src":"機車筆試 #329","q":"申請機車考驗，筆試不及格者，不得參加路考，其及格標準為","o":["交通規則 80 分，路考 70 分","交通規則 85 分，路考 70 分","交通規則及路考各 80 分"],"a":1,"e":"交通部官方標準答案為「交通規則 85 分，路考 70 分」，建議搭配道路情境加深印象！"},{"id":"m_330","v":"scooter","c":"rules","src":"機車筆試 #330","q":"駕駛人其視力檢查合格標準，下列何者為非","o":["兩眼祼視力達 0.6 以上者，且每眼各達 0.5 以上者","矯正後兩眼視力達 0.8 以上，且每眼各達 0.6 以上者","兩眼祼視力及每眼需達 0.6 以上"],"a":2,"e":"交通部官方標準答案為「兩眼祼視力及每眼需達 0.6 以上」，建議搭配道路情境加深印象！"},{"id":"m_331","v":"scooter","c":"rules","src":"機車筆試 #331","q":"駕駛人經考驗及格，未領有駕駛執照前，","o":["不可駕駛汽車","可駕駛汽車","駕駛技術優良則可駕車"],"a":0,"e":"交通部官方標準答案為「不可駕駛汽車」，建議搭配道路情境加深印象！"},{"id":"m_332","v":"scooter","c":"rules","src":"機車筆試 #332","q":"申請駕駛執照考驗，不依規定或利用不正當手段報名參加應考者，下列何者不正確？","o":["已考領駕駛執照者無效，由公路監理機關註銷並追繳之","報考人及代考人均自查獲之日起五年內不得再行報考","已考領駕駛執照者無法註銷"],"a":2,"e":"交通部官方標準答案為「已考領駕駛執照者無法註銷」，建議搭配道路情境加深印象！"},{"id":"m_333","v":"scooter","c":"rules","src":"機車筆試 #333","q":"行車速度超過規定之最高速限或低於規定之最低速限違規之舉發，採用科學儀器取得證據資料，於一般道路應於多少距離明顯標示？","o":["100 公尺至 300 公尺間","200 公尺至 400 公尺間","300 公尺至 500 公尺間"],"a":0,"e":"交通部官方標準答案為「100 公尺至 300 公尺間」，建議搭配道路情境加深印象！"},{"id":"m_334","v":"scooter","c":"rules","src":"機車筆試 #334","q":"受處分人不服道路交通管理處罰條例第 8 條或第 37 條第 5 項處罰之裁決者，應以原處分機關為被告，逕向管轄之高等行政法院地方行政訴訟庭提起訴訟；其中撤銷訴訟之提起，應於裁決書送達後幾日內為之？","o":["20 日","30 日","60 日"],"a":1,"e":"交通部官方標準答案為「30 日」，建議搭配道路情境加深印象！"},{"id":"m_335","v":"scooter","c":"rules","src":"機車筆試 #335","q":"逕行舉發違規停車之情形，而駕駛人、汽車所有人不在場或未能將汽車移置，每逾幾小時得連續舉發？","o":["2 小時","3 小時","6 小時"],"a":0,"e":"交通部官方標準答案為「2 小時」，建議搭配道路情境加深印象！"},{"id":"m_336","v":"scooter","c":"rules","src":"機車筆試 #336","q":"駕駛人駕駛汽車肇事致人受傷而逃逸者，吊銷其駕駛執照且多久不得考領？","o":["1 年","2 年","3 年"],"a":2,"e":"交通部官方標準答案為「3 年」，建議搭配道路情境加深印象！"},{"id":"m_337","v":"scooter","c":"rules","src":"機車筆試 #337","q":"機車號牌遺失者，重新申領牌照，需要檢附何者開立之車牌遺失證明單？","o":["村里長","警察機關","機車購買廠商"],"a":1,"e":"交通部官方標準答案為「警察機關」，建議搭配道路情境加深印象！"},{"id":"m_338","v":"scooter","c":"rules","src":"機車筆試 #338","q":"機車行照自中華民國 102 年 1 月 1 日起需不需要申請換發","o":["需要","不需要","車齡 10 年以上才需要"],"a":1,"e":"交通部官方標準答案為「不需要」，建議搭配道路情境加深印象！"},{"id":"m_339","v":"scooter","c":"rules","src":"機車筆試 #339","q":"機車已不堪使用應向監理機關申請","o":["過戶","停駛","報廢"],"a":2,"e":"交通部官方標準答案為「報廢」，建議搭配道路情境加深印象！"},{"id":"m_340","v":"scooter","c":"rules","src":"機車筆試 #340","q":"機車買賣或讓予應向監理機關申請","o":["過戶","停駛","報廢"],"a":0,"e":"交通部官方標準答案為「過戶」，建議搭配道路情境加深印象！"},{"id":"m_341","v":"scooter","c":"rules","src":"機車筆試 #341","q":"機車失竊時應檢附警察機關車輛失竊證明單向公路監理機關申辦","o":["註銷牌照登記","車輛報廢","過戶登記"],"a":0,"e":"交通部官方標準答案為「註銷牌照登記」，建議搭配道路情境加深印象！"},{"id":"m_342","v":"scooter","c":"rules","src":"機車筆試 #342","q":"機車號牌規定下列何者不正確？","o":["不得偽造、變造或矇領","不得私下買賣","可借供他車使用"],"a":2,"e":"交通部官方標準答案為「可借供他車使用」，建議搭配道路情境加深印象！"},{"id":"m_343","v":"scooter","c":"signs","src":"機車筆試 #343","q":"鐵路平交道上無看守人員管理或無遮斷器、警鈴、閃光號誌之設備者，駕駛人應在軌道外幾公尺前暫停、看、聽鐵路兩方無火車來時，始得通過？","o":["1 至 2 公尺","3 至 6 公尺","無規定"],"a":1,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：3 至 6 公尺。"},{"id":"m_344","v":"scooter","c":"rules","src":"機車筆試 #344","q":"鐵路平交道設有遮斷器或看守人員管理者，下列何者為不正確？","o":["如警鈴已響、閃光號誌已顯示或遮斷器已開始放下或看守人員表示停止時，應即暫停，俟遮斷器開放或看守人員表示通行後，始得通過","如遮斷器未放下或看守人員未表示停止時，仍應看、聽鐵路兩方無火車駛來，始得通過","遮斷器開放後應盡速通過，無需左右查看"],"a":2,"e":"交通部官方標準答案為「遮斷器開放後應盡速通過，無需左右查看」，建議搭配道路情境加深印象！"},{"id":"m_345","v":"scooter","c":"rules","src":"機車筆試 #345","q":"駕駛執照遺失後應","o":["重新考領駕照","向公路監理機關申請補發","登報作廢即可"],"a":1,"e":"交通部官方標準答案為「向公路監理機關申請補發」，建議搭配道路情境加深印象！"},{"id":"m_346","v":"scooter","c":"rules","src":"機車筆試 #346","q":"駕駛執照破爛損毀不易辨明時，要","o":["申請換發","重行考領","不須換領"],"a":0,"e":"交通部官方標準答案為「申請換發」，建議搭配道路情境加深印象！"},{"id":"m_347","v":"scooter","c":"rules","src":"機車筆試 #347","q":"駕駛人無正當理由，不依規定接受道路交通安全講習者，處新臺幣 1,800 元罰鍰，經再通知依限參加講習，逾期 6 個月以上仍不參加者，應罰","o":["吊扣行車執照","吊銷駕駛執照","吊扣駕駛執照"],"a":2,"e":"交通部官方標準答案為「吊扣駕駛執照」，建議搭配道路情境加深印象！"},{"id":"m_348","v":"scooter","c":"rules","src":"機車筆試 #348","q":"肇事逃逸案件，經通知所有人到場說明，無故不到場說明，或不提供駕駛人相關資料者","o":["吊銷牌照","吊扣牌照","吊扣駕照"],"a":1,"e":"交通部官方標準答案為「吊扣牌照」，建議搭配道路情境加深印象！"},{"id":"m_349","v":"scooter","c":"rules","src":"機車筆試 #349","q":"機車所有人或駕駛人於辦理各項監理登記或異動時","o":["應繳清未結之違規罰鍰","不需要繳清未結之違規罰鍰","沒規定"],"a":0,"e":"交通部官方標準答案為「應繳清未結之違規罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_350","v":"scooter","c":"rules","src":"機車筆試 #350","q":"交通違規案件，民眾得敘明違規事實或檢具違規證據資料，向公路主管或警察機關檢舉，經查證屬實者，應即舉發。但行為終了日起逾多少日期之檢舉，不予舉發：","o":["7 日","30 日","60 日"],"a":0,"e":"交通部官方標準答案為「7 日」，建議搭配道路情境加深印象！"},{"id":"m_351","v":"scooter","c":"rules","src":"機車筆試 #351","q":"駕駛執照受吊銷、註銷或吊扣處分時應如何處理：","o":["沒有規定","應將駕駛執照繳回當地公路監理機關","繳交警察機關"],"a":1,"e":"交通部官方標準答案為「應將駕駛執照繳回當地公路監理機關」，建議搭配道路情境加深印象！"},{"id":"m_352","v":"scooter","c":"rules","src":"機車筆試 #352","q":"駕駛人駕車肇事，雖無人受傷或死亡，卻未依規定處置且逃逸者，除處罰鍰外，並：","o":["吊扣行車執照","吊扣駕駛執照","吊銷駕駛執照"],"a":1,"e":"交通部官方標準答案為「吊扣駕駛執照」，建議搭配道路情境加深印象！"},{"id":"m_353","v":"scooter","c":"rules","src":"機車筆試 #353","q":"經終身吊銷駕駛執照之受處分人，如為肇事致人死亡案件，經吊銷駕駛執照處分執行已逾幾年，得向公路主管機關申請考領駕駛執照：","o":["8 年","10 年","12 年"],"a":2,"e":"交通部官方標準答案為「12 年」，建議搭配道路情境加深印象！"},{"id":"m_354","v":"scooter","c":"rules","src":"機車筆試 #354","q":"機車駕駛人酒後駕車，酒精濃度超過規定標準，被當場移置保管車輛，並處：","o":["吊扣駕駛執照 3 個月","罰鍰新臺幣 18,000~120,000","吊銷駕駛執照"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：罰鍰新臺幣 18,000~120,000。"},{"id":"m_355","v":"scooter","c":"rules","src":"機車筆試 #355","q":"未領有駕照駕駛機車者應處罰鍰新臺幣：","o":["300～600 元","3,600～7,200 元","18,000～36,000 元"],"a":2,"e":"交通部官方標準答案為「18,000～36,000 元」，建議搭配道路情境加深印象！"},{"id":"m_356","v":"scooter","c":"rules","src":"機車筆試 #356","q":"逕行舉發超速行駛時，其：","o":["違規時間相隔 4 分鐘以上或行駛經過 1 個路口以上","違規時間相隔 5 分鐘以上或行駛經過 1 個路口以上","違規時間相隔 6 分鐘以上或行駛經過 1 個路口以上得連續舉發之。但其違規地點在隧道內者，不在此限"],"a":2,"e":"交通部官方標準答案為「違規時間相隔 6 分鐘以上或行駛經過 1 個路口以上得連續舉發之。但其違規地點在隧道內者，不在此限」，建議搭配道路情境加深印象！"},{"id":"m_357","v":"scooter","c":"rules","src":"機車筆試 #357","q":"車輛於一般道路超速行駛遭逕行舉發，依規定須符合何種條件，始得對該車輛連續舉發？","o":["違規時間相隔 3 分鐘以上，且行駛經過 1 個路口以上","違規時間相隔 4 分鐘以上，或行駛經過 2 個路口以上","違規時間相隔 6 分鐘以上，或行駛經過 1 個路口以上"],"a":2,"e":"交通部官方標準答案為「違規時間相隔 6 分鐘以上，或行駛經過 1 個路口以上」，建議搭配道路情境加深印象！"},{"id":"m_358","v":"scooter","c":"rules","src":"機車筆試 #358","q":"機車進入加油站加油時，","o":["可撥、接行動電話","只可接聽、不可撥打行動電話","嚴禁撥、接行動電話"],"a":2,"e":"交通部官方標準答案為「嚴禁撥、接行動電話」，建議搭配道路情境加深印象！"},{"id":"m_360","v":"scooter","c":"rules","src":"機車筆試 #360","q":"機車進入加油站等候加油時","o":["引擎必先熄火","引擎不須熄火","以上皆可"],"a":0,"e":"交通部官方標準答案為「引擎必先熄火」，建議搭配道路情境加深印象！"},{"id":"m_361","v":"scooter","c":"rules","src":"機車筆試 #361","q":"下列何者是錯誤之機車加油知識?","o":["避免使用來路不明汽油","辛烷值代表抗爆震強度","辛烷值愈高的無鉛汽油對引擎愈好"],"a":2,"e":"交通部官方標準答案為「辛烷值愈高的無鉛汽油對引擎愈好」，建議搭配道路情境加深印象！"},{"id":"m_362","v":"scooter","c":"hazard","src":"機車筆試 #362","q":"機車行駛於下列哪個路面狀況易發生打滑危險？","o":["路面標線","施工路段鐵板","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_363","v":"scooter","c":"rules","src":"機車筆試 #363","q":"機車駕駛人行經路面積水路段應","o":["快速通過","低速通過","蛇行閃避"],"a":1,"e":"交通部官方標準答案為「低速通過」，建議搭配道路情境加深印象！"},{"id":"m_364","v":"scooter","c":"rules","src":"機車筆試 #364","q":"騎乘機車遇降雨，已離目的地不遠，應","o":[")減速慢行，以免打滑失控","撐傘繼續前進","加速繼續前進"],"a":0,"e":"交通部官方標準答案為「)減速慢行，以免打滑失控」，建議搭配道路情境加深印象！"},{"id":"m_365","v":"scooter","c":"rules","src":"機車筆試 #365","q":"根據道路交通規則的規定，一般正常人報考駕照之視力標準","o":["兩眼裸視必須達到 0.6 以上、且每眼各達 0.5 以上","矯正後兩眼必須達到 0.8 以上、且每眼各達 0.6 以上","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_366","v":"scooter","c":"rules","src":"機車筆試 #366","q":"駕駛人在行車過程中獲取資訊最重要之感覺：","o":["視覺","聽覺","觸覺"],"a":0,"e":"交通部官方標準答案為「視覺」，建議搭配道路情境加深印象！"},{"id":"m_367","v":"scooter","c":"rules","src":"機車筆試 #367","q":"機車行駛有慢車道之單行道，可行駛於","o":["慢車道","慢車道旁之快車道","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_368","v":"scooter","c":"hazard","src":"機車筆試 #368","q":"騎乘機車遇濃霧應","o":["開啟頭燈","放慢車速，保持安全距離","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_369","v":"scooter","c":"rules","src":"機車筆試 #369","q":"騎乘機車應避免行駛於","o":["機車優先道","最外側車道","路面標線上"],"a":2,"e":"交通部官方標準答案為「路面標線上」，建議搭配道路情境加深印象！"},{"id":"m_370","v":"scooter","c":"rules","src":"機車筆試 #370","q":"一般交通秩序混亂造成交通阻塞、癱瘓甚至造成車禍，其主要原因在於","o":["用路人不遵守交通規則","車輛數太多","道路路面不夠寬敞"],"a":0,"e":"交通部官方標準答案為「用路人不遵守交通規則」，建議搭配道路情境加深印象！"},{"id":"m_371","v":"scooter","c":"rules","src":"機車筆試 #371","q":"行經泥濘及積水路段正有行人通過，應","o":["加速衝過積水","大鳴喇叭促使行人走避","減速慢行，避免污水濺及行人"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，避免污水濺及行人。"},{"id":"m_372","v":"scooter","c":"rules","src":"機車筆試 #372","q":"於郊區道路行車，發現有人牽牲畜橫越馬路時，應","o":["大鳴喇叭促使快速通過","急加速搶在牲畜前通過","減速慢行，待其通過後再前進"],"a":2,"e":"交通部官方標準答案為「減速慢行，待其通過後再前進」，建議搭配道路情境加深印象！"},{"id":"m_373","v":"scooter","c":"rules","src":"機車筆試 #373","q":"騎乘山路時身體動作要領，右手主控車輛控制油門，保持後輪推力方式過彎：","o":["在彎道前應移動臀部，利用身體與車輛同方向前傾","左彎放鬆左肩、左手肘、左手腕；右彎放鬆右肩、右手肘、右手腕","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_374","v":"scooter","c":"rules","src":"機車筆試 #374","q":"機車加裝防風手把套，可能會導致什麼危險？","o":["如果沒有綁好，可能卡住油門，導致爆衝的危險","後方的超車車輛不小心會勾到手把套，可能摔車釀禍","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_375","v":"scooter","c":"rules","src":"機車筆試 #375","q":"機車騎士誤上國道時，以下何種應變方式不正確？","o":["暫停於路肩安全處，並打通報電話求助","盡量跟上車流速度行駛於外側車道，在下一個交流道駛離國道","沿著路肩逆向行駛，趕緊駛離國道"],"a":2,"e":"交通部官方標準答案為「沿著路肩逆向行駛，趕緊駛離國道」，建議搭配道路情境加深印象！"},{"id":"m_376","v":"scooter","c":"rules","src":"機車筆試 #376","q":"騎車跟前車行到鐵路平交道前，應","o":["減速慢行與前車保持更大距離","與平常一樣行駛","從旁加速超車通過"],"a":0,"e":"交通部官方標準答案為「減速慢行與前車保持更大距離」，建議搭配道路情境加深印象！"},{"id":"m_377","v":"scooter","c":"signs","src":"機車筆試 #377","q":"行駛中，駕駛人看到鐵路平交道標誌或標線後，應即將速度減低至時速","o":["15 公里以下","30 公里以下","無規定"],"a":0,"e":"交通部官方標準答案為「15 公里以下」，建議搭配道路情境加深印象！"},{"id":"m_378","v":"scooter","c":"signs","src":"機車筆試 #378","q":"駕駛人不遵守平交道看守人員指示，或警鈴已響、閃光號誌已顯示，或遮斷器開始放下，仍強行闖越，除罰鍰外，吊扣駕照 1 年並應接受道路交通安全講習，因而肇事者","o":["吊扣駕駛執照","吊銷駕駛執照停考 1 年","吊銷駕駛執照終身不得考領"],"a":2,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：吊銷駕駛執照終身不得考領。"},{"id":"m_379","v":"scooter","c":"signs","src":"機車筆試 #379","q":"駕駛人不遵守平交道看守人員指示，或警鈴已響、閃光號誌已顯示，或遮斷器開始放下，仍強行闖越，除罰鍰外","o":["吊扣駕照","應接受道路交通安全講習","以上皆是"],"a":2,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：以上皆是。"},{"id":"m_380","v":"scooter","c":"rules","src":"機車筆試 #380","q":"駕駛人闖越平交道因而肇事者，","o":["罰鍰","吊銷駕照終身不得考領","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_381","v":"scooter","c":"rules","src":"機車筆試 #381","q":"駕駛人在鐵路平交道上超車，迴車、倒車、臨時停車或停車，","o":["處新臺幣 15,000 元以上 90,000 元以下罰鍰，並吊扣其駕駛執照","因而肇事者並吊銷其駕駛執照","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_382","v":"scooter","c":"rules","src":"機車筆試 #382","q":"發現鐵路平交道有故障車輛停滯時，應","o":["立即按下平交道「緊急按鈕」","撥打鐵路緊急聯絡電話 1933","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_383","v":"scooter","c":"rules","src":"機車筆試 #383","q":"鐵路平交道設有遮斷器或看守人員管理，如看守人員未表示停止時，","o":["仍應看、聽鐵路兩方無火車駛來時，始得通過","緊跟前車，加速通過","把握時機，加速通過"],"a":0,"e":"交通部官方標準答案為「仍應看、聽鐵路兩方無火車駛來時，始得通過」，建議搭配道路情境加深印象！"},{"id":"m_384","v":"scooter","c":"rules","src":"機車筆試 #384","q":"鐵路平交道設有遮斷器或看守人員管理，如遮斷器未放下，","o":["應把握時間快速通過","緊跟前車，加速通過","仍應看、聽鐵路兩方無火車駛來時，始得通過"],"a":2,"e":"交通部官方標準答案為「仍應看、聽鐵路兩方無火車駛來時，始得通過」，建議搭配道路情境加深印象！"},{"id":"m_385","v":"scooter","c":"signs","src":"機車筆試 #385","q":"鐵路平交道設有警鈴、閃光號誌者，如警鈴未響、閃光號誌未顯示，","o":["仍應看、聽鐵路兩方無火車駛來時，始得通過","緊跟前車，加速通過","把握時機，加速通過"],"a":0,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：仍應看、聽鐵路兩方無火車駛來時，始得通過。"},{"id":"m_387","v":"scooter","c":"rules","src":"機車筆試 #387","q":"騎乘機車經過平交道時應：","o":["緊跟前車","與前車保持適當距離","加速通過"],"a":1,"e":"交通部官方標準答案為「與前車保持適當距離」，建議搭配道路情境加深印象！"},{"id":"m_388","v":"scooter","c":"rules","src":"機車筆試 #388","q":"按平交道旁機柱上之紅色緊急按鈕，順序為：","o":["一、推、二、按、三、跑","一、跑、二、推、三、按","一、按、二、推、三、跑"],"a":2,"e":"交通部官方標準答案為「一、按、二、推、三、跑」，建議搭配道路情境加深印象！"},{"id":"m_389","v":"scooter","c":"rules","src":"機車筆試 #389","q":"依據《強制汽車責任保險法》規定，投保義務人未投保強制汽車責任保險而肇事時，下列敘述何者正確？","o":["僅處罰鍰，不扣留車輛牌照","處罰鍰，並扣留車輛牌照至依規定投保後發還","僅扣留車輛牌照，不處罰鍰"],"a":0,"e":"交通部官方標準答案為「僅處罰鍰，不扣留車輛牌照」，建議搭配道路情境加深印象！"},{"id":"m_390","v":"scooter","c":"rules","src":"機車筆試 #390","q":"強制汽車責任保險法規定的給付項目有","o":["生命身體的傷害給付","事故車輛財產損失給付","車輛失竊損失給付"],"a":0,"e":"交通部官方標準答案為「生命身體的傷害給付」，建議搭配道路情境加深印象！"},{"id":"m_391","v":"scooter","c":"rules","src":"機車筆試 #391","q":"機車有投保強制汽車責任保險，駕駛人酒後騎車載友人回家，行駛彎道過快不慎撞擊電線桿，兩人都受傷。可否申請保險金?","o":["兩人都可以申請","兩人都不可以申請","乘客可以申請"],"a":2,"e":"交通部官方標準答案為「乘客可以申請」，建議搭配道路情境加深印象！"},{"id":"m_392","v":"scooter","c":"rules","src":"機車筆試 #392","q":"甲、乙騎車發生追撞並受傷，經鑑定甲有過失，乙無過失。甲、乙是否都可以申請強制汽車責任保險理賠?","o":["兩人都可以申請","兩人都不可以申請","乙可以申請"],"a":0,"e":"交通部官方標準答案為「兩人都可以申請」，建議搭配道路情境加深印象！"},{"id":"m_393","v":"scooter","c":"rules","src":"機車筆試 #393","q":"甲、乙騎車發生追撞並受傷，經鑑定甲有酒後騎車情形，乙無過失。甲、乙是否都可以申請強制汽車責任保險理賠?","o":["兩人都可以申請","兩人都不可以申請","乙可以申請"],"a":2,"e":"交通部官方標準答案為「乙可以申請」，建議搭配道路情境加深印象！"},{"id":"m_394","v":"scooter","c":"rules","src":"機車筆試 #394","q":"於颱風天外出，遭遇山崩、土石流，駕駛人順利逃離，同車乘客受重傷，誰可要求強制汽車責任險理賠？","o":["駕駛人","同車乘客","以上皆是"],"a":1,"e":"交通部官方標準答案為「同車乘客」，建議搭配道路情境加深印象！"},{"id":"m_396","v":"scooter","c":"rules","src":"機車筆試 #396","q":"購買機車，依規定必須投保哪種車輛保險?","o":["強制汽車責任險","強制駕駛人壽險","強制汽車損失險"],"a":0,"e":"交通部官方標準答案為「強制汽車責任險」，建議搭配道路情境加深印象！"},{"id":"m_397","v":"scooter","c":"rules","src":"機車筆試 #397","q":"依規定需強制投保「強制汽車責任保險」之車輛為那些?","o":["腳踏車","機車及汽車","以上皆是"],"a":1,"e":"交通部官方標準答案為「機車及汽車」，建議搭配道路情境加深印象！"},{"id":"m_398","v":"scooter","c":"rules","src":"機車筆試 #398","q":"環保駕駛對個人的好處有哪些？甲、減少汽油消耗乙、增進交通安全丙、減少車輛維修成本丁、降低駕駛者及乘客搭乘壓力","o":["甲、乙、丙、丁","甲、乙","丙、丁"],"a":0,"e":"交通部官方標準答案為「甲、乙、丙、丁」，建議搭配道路情境加深印象！"},{"id":"m_399","v":"scooter","c":"rules","src":"機車筆試 #399","q":"下列何種駕駛行為，可以減少車輛維修成本?","o":["經常急加油加速","定速行駛","經常急煞車減速"],"a":1,"e":"交通部官方標準答案為「定速行駛」，建議搭配道路情境加深印象！"},{"id":"m_400","v":"scooter","c":"rules","src":"機車筆試 #400","q":"胎壓不足、載重越重等耗油的主要因素為?","o":["輪胎與地面的磨擦阻力增加","油門控制不當","暖車較久"],"a":0,"e":"交通部官方標準答案為「輪胎與地面的磨擦阻力增加」，建議搭配道路情境加深印象！"},{"id":"m_401","v":"scooter","c":"rules","src":"機車筆試 #401","q":"車輛啟動時，環保駕駛的動作不包括下列何者?","o":["暖車 3-5 分鐘","緩慢地加速，5 秒中達到時速 20 公里","引擎發動後輕加油門行駛"],"a":0,"e":"交通部官方標準答案為「暖車 3-5 分鐘」，建議搭配道路情境加深印象！"},{"id":"m_402","v":"scooter","c":"rules","src":"機車筆試 #402","q":"下列何者不是環保駕駛的好處?","o":["增加行車時間","降低二氧化碳的排放量","減少汽油消耗"],"a":0,"e":"交通部官方標準答案為「增加行車時間」，建議搭配道路情境加深印象！"},{"id":"m_403","v":"scooter","c":"signs","src":"機車筆試 #403","q":"雨天騎乘機車行經標線、人孔蓋或鐵板路面時，應如何操控車輛？","o":["快速通過以減少輪胎在濕滑處停留時間","避免在上方急煞或急轉彎，儘量直線減速通過","標線與人孔蓋設計有防滑功能，正常騎乘即可"],"a":1,"e":"交通部官方標準答案為「避免在上方急煞或急轉彎，儘量直線減速通過」，建議搭配道路情境加深印象！"},{"id":"m_404","v":"scooter","c":"rules","src":"機車筆試 #404","q":"騎乘機車行經學校、醫院等行人較多區域時，下列何種騎乘方式最適當？","o":["行人應注意來車，騎士依正常速度通過即可","減速慢行並隨時注意兩側，預判行人可能突然穿越","按喇叭提醒行人注意後快速通過"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行並隨時注意兩側，預判行人可能突然穿越。"},{"id":"m_424","v":"scooter","c":"signs","src":"機車筆試 #424","q":"機車駕駛人如果在道路上發現圖中的橫向標線時，應該如何反應？","o":["減速慢行","加速通過","檢查輪胎"],"a":0,"e":"交通部官方標準答案為「減速慢行」，建議搭配道路情境加深印象！"},{"id":"m_425","v":"scooter","c":"signs","src":"機車筆試 #425","q":"圖中最外側的路面邊線與車道線中間的白色實線為何種標線？","o":["快慢車道分隔線","行車分向線","雙方禁止超車線"],"a":0,"e":"交通部官方標準答案為「快慢車道分隔線」，建議搭配道路情境加深印象！"},{"id":"m_426","v":"scooter","c":"signs","src":"機車筆試 #426","q":"圖中路口交叉型標線是？","o":["對角線行人穿越道線","網狀線","自行車穿越道線。"],"a":0,"e":"交通部官方標準答案為「對角線行人穿越道線」，建議搭配道路情境加深印象！"},{"id":"m_444","v":"scooter","c":"rules","src":"機車筆試 #444","q":"自行車騎士手勢預告即將","o":["右轉","左轉","減速暫停"],"a":0,"e":"交通部官方標準答案為「右轉」，建議搭配道路情境加深印象！"},{"id":"m_448","v":"scooter","c":"signs","src":"機車筆試 #448","q":"機車進入單一車道依道路線型行駛，因其於單一無分岔車道行駛，依路面箭頭標線指向轉彎時，關於方向燈之使用，下列敘述何者正確？","o":["既屬轉彎行為，就應使用方向燈","為提醒後車轉彎通行，應使用方向燈","於單一車道依道路線型行駛且無變換車道，無須使用方向燈"],"a":2,"e":"交通部官方標準答案為「於單一車道依道路線型行駛且無變換車道，無須使用方向燈」，建議搭配道路情境加深印象！"},{"id":"m_449","v":"scooter","c":"signs","src":"機車筆試 #449","q":"機車於號誌轉為紅燈前已通過停止線進入路口，因橫向車流阻隔停等於路口內，紅燈期間俟車流空隙穿越至銜接路段，下列敘述何者正確？","o":["紅燈期間穿越路口，視為闖紅燈","綠燈時已進入路口，臨時停車於路口致阻礙交通，仍屬違規行為","應依闖紅燈及不遵守標線指示併罰"],"a":1,"e":"交通部官方標準答案為「綠燈時已進入路口，臨時停車於路口致阻礙交通，仍屬違規行為」，建議搭配道路情境加深印象！"},{"id":"m_450","v":"scooter","c":"signs","src":"機車筆試 #450","q":"機車駕駛人於紅燈期間，以牽引方式通過停止線或號誌管制路口後繼續騎乘機車，此行為應如何認定？","o":["以牽引方式視同行人，無違規","行為人視同闖紅燈","僅違反不遵守標線指示，非屬闖紅燈"],"a":1,"e":"交通部官方標準答案為「行為人視同闖紅燈」，建議搭配道路情境加深印象！"},{"id":"m_451","v":"scooter","c":"signs","src":"機車筆試 #451","q":"機車行駛於設有機慢車左轉待轉區之路口，於號誌為紅燈時跨越停止線行駛至待轉區內停等，下列敘述何者正確？","o":["待轉區係供機車合法停等，無違規","因需跨越停止線及行人穿越道，視同違規行為","僅違反不依規定兩段式左轉"],"a":1,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：因需跨越停止線及行人穿越道，視同違規行為。"},{"id":"m_452","v":"scooter","c":"hazard","src":"機車筆試 #452","q":"機車駕駛人於道路上使用香菸或電子煙，煙霧飄散影響周遭駕駛人，關於舉發依據，下列敘述何者正確？","o":["電子煙非屬菸酒管理法及菸害防制法規定之菸品，不得舉發","如致有影響他人行車安全，可依道路交通管理處罰條例第 31 條之 1 第 3 項舉發","僅能依菸害防制法處以罰鍰"],"a":1,"e":"交通部官方標準答案為「如致有影響他人行車安全，可依道路交通管理處罰條例第 31 條之 1 第 3 項舉發」，建議搭配道路情境加深印象！"},{"id":"m_453","v":"scooter","c":"rules","src":"機車筆試 #453","q":"巷道與其臨近之道路系統形成交叉路口，關於該路口十公尺內臨時停車之規定，下列敘述何者正確？","o":["巷道非屬道路交通管理處罰條例所稱之道路，不適用該規定","交叉路口十公尺內不得臨時停車","巷道口僅適用五公尺內禁止臨時停車之規定"],"a":1,"e":"交通部官方標準答案為「交叉路口十公尺內不得臨時停車」，建議搭配道路情境加深印象！"},{"id":"m_454","v":"scooter","c":"signs","src":"機車筆試 #454","q":"該路口未劃設左彎待轉區，機車行駛於左轉專用車道，當直行箭頭綠燈亮起時超越停止線進入路口內停等左轉，此行為應如何認定？","o":["依直行號誌合法進入路口停等，無違規","違反轉彎時不依標線、號誌指示之規定","視同闖紅燈，應依處罰條例第 53 條舉發"],"a":1,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：違反轉彎時不依標線、號誌指示之規定。"},{"id":"m_455","v":"scooter","c":"rules","src":"機車筆試 #455","q":"機車駕駛人熄火以牽引機車方式進入人行道並停放於機車停車格內，此行為應如何認定？","o":["視同機車駕駛人，構成駕車行駛人行道違規","駕駛行為已中止，視同行人，無違規","僅違反未遵守標線指示"],"a":1,"e":"交通部官方標準答案為「駕駛行為已中止，視同行人，無違規」，建議搭配道路情境加深印象！"},{"id":"m_456","v":"scooter","c":"rules","src":"機車筆試 #456","q":"機車可正常行駛無故障，駕駛人牽引機車在車道上移動時，應遵守下列何種規定？","o":["視為機車駕駛行為，必須遵守相關管制規定","視為行人行為，並受行人相關管制規定","機車未熄火正常情形下，可在道路上牽引車輛"],"a":0,"e":"交通部官方標準答案為「視為機車駕駛行為，必須遵守相關管制規定」，建議搭配道路情境加深印象！"},{"id":"m_457","v":"scooter","c":"rules","src":"機車筆試 #457","q":"機車駕駛人因違反道路交通管理處罰條例規定，1 年內經記違規點數滿 12 點者，應予何種處分？","o":["吊銷其駕駛執照，且 1 年內不得重新考領","吊扣其駕駛執照 2 個月，並應接受道安講習","處新臺幣 600 元罰鍰，並施以道路交通安全講習"],"a":1,"e":"交通部官方標準答案為「吊扣其駕駛執照 2 個月，並應接受道安講習」，建議搭配道路情境加深印象！"},{"id":"m_458","v":"scooter","c":"rules","src":"機車筆試 #458","q":"機車駕駛執照經公路監理機關註銷後，駕駛人如欲重新取得機車駕駛資格，下列敘述何者正確？","o":["向監理機關申請補發駕照並繳納規費後，即可恢復駕駛資格","須重新報考筆試及路考，通過考驗後方可領取駕照","完成道路交通安全講習並經監理機關審核通過後，得申請恢復原駕照效力"],"a":1,"e":"交通部官方標準答案為「須重新報考筆試及路考，通過考驗後方可領取駕照」，建議搭配道路情境加深印象！"},{"id":"m_459","v":"scooter","c":"rules","src":"機車筆試 #459","q":"申請汽車駕駛執照考驗，不依規定或利用不正當手段報名參加應考者，如已領有駕照，應受下列何種處分？","o":["吊銷駕照並終身不得再考領","僅予警告，不吊銷駕照","駕照由公路監理機關註銷並追繳之，並自查獲之日起五年內不得再行報考"],"a":2,"e":"交通部官方標準答案為「駕照由公路監理機關註銷並追繳之，並自查獲之日起五年內不得再行報考」，建議搭配道路情境加深印象！"},{"id":"m_460","v":"scooter","c":"rules","src":"機車筆試 #460","q":"機車駕駛執照經吊扣、註銷時，仍駕車者將受何種處罰？","o":["不受處罰","僅記點、處分道安講習","處罰鍰並當場禁止駕駛、吊銷其駕照"],"a":2,"e":"交通部官方標準答案為「處罰鍰並當場禁止駕駛、吊銷其駕照」，建議搭配道路情境加深印象！"},{"id":"m_461","v":"scooter","c":"rules","src":"機車筆試 #461","q":"依規定，未滿18歲駕駛人可否騎乘機車？","o":["無論如何都不可以騎乘機車","無須任何證明即可騎乘機車","徵得監護人同意即可以騎乘機車"],"a":0,"e":"交通部官方標準答案為「無論如何都不可以騎乘機車」，建議搭配道路情境加深印象！"},{"id":"m_462","v":"scooter","c":"rules","src":"機車筆試 #462","q":"中華民國112年6月 30日起，新考領之汽車駕駛執照是否可以駕駛輕型機車？","o":["可以，汽車駕照仍包含輕型機車的駕駛資格","不可以，新考領的汽車駕照已不再具備駕駛輕型機車之資格","須經過筆試，通過後方可駕駛輕型機車"],"a":1,"e":"交通部官方標準答案為「不可以，新考領的汽車駕照已不再具備駕駛輕型機車之資格」，建議搭配道路情境加深印象！"},{"id":"m_463","v":"scooter","c":"rules","src":"機車筆試 #463","q":"考領輕型機車駕駛執照年齡限制，下列何者正確？","o":["須年滿18 歲，最高年齡不受限制","須年滿16 歲，最高不得超過70歲","須年滿18 歲，最高不得超過75歲"],"a":0,"e":"交通部官方標準答案為「須年滿18 歲，最高年齡不受限制」，建議搭配道路情境加深印象！"},{"id":"m_464","v":"scooter","c":"rules","src":"機車筆試 #464","q":"持有下列何種駕照者，得駕駛普通重型機車？","o":["普通聯結車駕照","職業小型車駕照","大型重型機車駕照"],"a":2,"e":"交通部官方標準答案為「大型重型機車駕照」，建議搭配道路情境加深印象！"},{"id":"m_465","v":"scooter","c":"rules","src":"機車筆試 #465","q":"駕駛人受吊扣駕照處分尚未期滿時，關於參加駕照考驗之規定，下列敘述何者正確？","o":["吊扣處分期間不得報考任何駕照，須待處分期滿並領回原駕照後方可報考","吊扣處分僅限制駕駛行為，不影響報考其他類別駕照之資格","已完成繳納罰鍰及道路交通安全講習者，得於吊扣期間報考駕照"],"a":0,"e":"交通部官方標準答案為「吊扣處分期間不得報考任何駕照，須待處分期滿並領回原駕照後方可報考」，建議搭配道路情境加深印象！"},{"id":"m_466","v":"scooter","c":"rules","src":"機車筆試 #466","q":"未滿 14歲之人，若違反道路交通管理處罰條例，處罰","o":["法定代理人或監護人","父母親或兄弟姊妹","自己"],"a":0,"e":"交通部官方標準答案為「法定代理人或監護人」，建議搭配道路情境加深印象！"},{"id":"m_467","v":"scooter","c":"rules","src":"機車筆試 #467","q":"有關普通重型機車，下列敘述何者正確？","o":["排氣量50cc以下","排氣量逾50cc~250cc","排氣量逾250cc"],"a":1,"e":"交通部官方標準答案為「排氣量逾50cc~250cc」，建議搭配道路情境加深印象！"},{"id":"m_468","v":"scooter","c":"rules","src":"機車筆試 #468","q":"汽缸總排氣量 50cc 以下之機車，屬於何種分類？","o":["普通輕型機車","普通重型機車","大型重型機車"],"a":0,"e":"交通部官方標準答案為「普通輕型機車」，建議搭配道路情境加深印象！"},{"id":"m_469","v":"scooter","c":"rules","src":"機車筆試 #469","q":"汽缸總排氣量超過 250cc 之機車，在分類上屬於：","o":["普通輕型機車","大型重型機車","普通重型機車"],"a":1,"e":"交通部官方標準答案為「大型重型機車」，建議搭配道路情境加深印象！"},{"id":"m_470","v":"scooter","c":"rules","src":"機車筆試 #470","q":"機車報廢時，所有人應如何辦理？","o":["只要將車輛棄置於公路監理機關即可","應向公路監理機關申請報廢，並需自費回報公路監理機關申請銷毀","應向公路監理機關申請報廢，並繳還牌照"],"a":2,"e":"交通部官方標準答案為「應向公路監理機關申請報廢，並繳還牌照」，建議搭配道路情境加深印象！"},{"id":"m_472","v":"scooter","c":"rules","src":"機車筆試 #472","q":"機車申請牌照登記時，其車輛應經何種檢驗？","o":["僅需提供車輛製造證明即可","需經公路監理機關檢驗合格","可自行將車輛送至民間修車廠檢驗"],"a":1,"e":"交通部官方標準答案為「需經公路監理機關檢驗合格」，建議搭配道路情境加深印象！"},{"id":"m_473","v":"scooter","c":"rules","src":"機車筆試 #473","q":"輕型機車在駕駛人座位後有固定座位，附載規定何者正確？","o":["不得載人","得附載 1 人","無限制"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：得附載 1 人。"},{"id":"m_474","v":"scooter","c":"rules","src":"機車筆試 #474","q":"關於機車性能認識與行車安全之關係，下列敘述何者正確？","o":["現代機車配備 ABS 等安全輔助系統，駕駛人無須深入了解車輛性能即可安全騎乘","了解機車煞車、轉向及動力等特性，有助於安全操作與因應突發狀況","機車性能知識屬於維修保養範疇，駕駛人僅需熟練操控技術即可確保行車安全"],"a":1,"e":"交通部官方標準答案為「了解機車煞車、轉向及動力等特性，有助於安全操作與因應突發狀況」，建議搭配道路情境加深印象！"},{"id":"m_475","v":"scooter","c":"hazard","src":"機車筆試 #475","q":"騎乘機車，關於車輛特性及煞車效果，下列敘述何者正確？","o":["突然減速煞車才能知道機車性能及煞車效果","應該透過安全的騎乘瞭解機車及煞車性能","是否了解機車性能無關安全"],"a":1,"e":"交通部官方標準答案為「應該透過安全的騎乘瞭解機車及煞車性能」，建議搭配道路情境加深印象！"},{"id":"m_476","v":"scooter","c":"rules","src":"機車筆試 #476","q":"機車行駛中遇有車輛或行人突然自路側進入車道時，關於防禦駕駛之應對方式，下列敘述何者正確？","o":["應立即鳴按喇叭警示對方注意，使其停止前進或退回路側","應迅速變換至鄰近車道閃避，以維持行車順暢並避免碰撞","應立即放慢速度並準備煞車，同時與對方保持適當安全間隔"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應立即放慢速度並準備煞車，同時與對方保持適當安全間隔。"},{"id":"m_477","v":"scooter","c":"hazard","src":"機車筆試 #477","q":"機車行駛中遭遇濃霧、大雨或路面砂石等特殊狀況時，關於安全駕駛之處置方式，下列敘述何者正確？","o":["開啟頭燈並提高警覺後，得視路況熟悉程度維持正常速度行駛","跟隨前車行駛軌跡並保持安全距離，可維持與前車相同之速度通過","應開啟頭燈減速慢行並拉長跟車距離，必要時靠邊暫停待狀況改善後再行駛"],"a":2,"e":"交通部官方標準答案為「應開啟頭燈減速慢行並拉長跟車距離，必要時靠邊暫停待狀況改善後再行駛」，建議搭配道路情境加深印象！"},{"id":"m_478","v":"scooter","c":"rules","src":"機車筆試 #478","q":"機車行駛中遇道路施工路段時，關於通過方式，下列敘述何者正確？","o":["應減速慢行並依施工路段指示標誌或引導人員指揮小心通過","施工路段已設置完善警示設施，得維持原速小心通過","施工現場有交通引導人員指揮時，依其指示方向行駛即可，無須特別減速"],"a":0,"e":"交通部官方標準答案為「應減速慢行並依施工路段指示標誌或引導人員指揮小心通過」，建議搭配道路情境加深印象！"},{"id":"m_479","v":"scooter","c":"hazard","src":"機車筆試 #479","q":"關於機車行駛中變換車道之規定，下列敘述何者錯誤？","o":["變換車道前應先顯示方向燈，並注意前後左右有無車輛","道路交通順暢且與鄰車保持安全間距時，得變換車道以利行進","變換車道時不得驟然或任意變換，應讓直行車先行"],"a":1,"e":"交通部官方標準答案為「道路交通順暢且與鄰車保持安全間距時，得變換車道以利行進」，建議搭配道路情境加深印象！"},{"id":"m_480","v":"scooter","c":"rules","src":"機車筆試 #480","q":"機車駕駛執照經公路監理機關註銷後，關於駕駛機車之規定，下列敘述何者正確？","o":["持有小型車以上駕照者，依規定仍得駕駛輕型機車","完成道路交通安全講習並繳清相關罰鍰後，即可恢復駕駛資格","不得駕駛任何種類之機車，須依規定重新考領駕照後方可駕駛"],"a":2,"e":"交通部官方標準答案為「不得駕駛任何種類之機車，須依規定重新考領駕照後方可駕駛」，建議搭配道路情境加深印象！"},{"id":"m_481","v":"scooter","c":"rules","src":"機車筆試 #481","q":"下列何者不是機車駕駛人在交岔路口轉彎前必要做的動作?","o":["減速、禮讓","開亮頭燈","顯示方向燈"],"a":1,"e":"交通部官方標準答案為「開亮頭燈」，建議搭配道路情境加深印象！"},{"id":"m_482","v":"scooter","c":"signs","src":"機車筆試 #482","q":"行車管制號誌顯示紅燈時：","o":["禁止通行","右轉車可以繼續通行","交通狀況許可時，可以左轉彎"],"a":0,"e":"交通部官方標準答案為「禁止通行」，建議搭配道路情境加深印象！"},{"id":"m_483","v":"scooter","c":"rules","src":"機車筆試 #483","q":"騎機車駛近鐵路平交道，正好遮斷柵欄慢慢放下，前行很多機車，都加速搶先穿越，你應該怎麼辦：","o":["馬上跟著前車搶先通過","停車看一邊確認沒有危險，再從柵欄下穿過去","停下來等火車通過了柵欄拉起後再通過"],"a":2,"e":"交通部官方標準答案為「停下來等火車通過了柵欄拉起後再通過」，建議搭配道路情境加深印象！"},{"id":"m_484","v":"scooter","c":"rules","src":"機車筆試 #484","q":"駕駛人駕車行駛人行道，或經行人穿越道不依規定讓行人優先通行，因而致人受傷或死亡，依法應負刑事責任者加重其刑至","o":["一倍","二倍","二分之一"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：二分之一。"},{"id":"m_485","v":"scooter","c":"signs","src":"機車筆試 #485","q":"機車駕駛人行經有燈光號誌管制之交岔路口闖紅燈，經當場舉發者，除罰鍰外，並予記違規點數","o":["1 點","2 點","3 點"],"a":2,"e":"交通部官方標準答案為「3 點」，建議搭配道路情境加深印象！"},{"id":"m_486","v":"scooter","c":"signs","src":"機車筆試 #486","q":"駕駛機車有闖紅燈行為，經當場舉發之處罰是","o":["罰鍰新臺幣 1,200 元至 3,600 元","吊扣駕駛執照 1 個月","罰鍰新臺幣 1,800 元至 5,400 元並記違規點數 3 點"],"a":2,"e":"交通部官方標準答案為「罰鍰新臺幣 1,800 元至 5,400 元並記違規點數 3 點」，建議搭配道路情境加深印象！"},{"id":"m_487","v":"scooter","c":"rules","src":"機車筆試 #487","q":"行近行人穿越道時，","o":["應減速慢行，遇有行人穿越，應暫停讓行人先行","鳴喇叭穿越通過","應加速通過"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應減速慢行，遇有行人穿越，應暫停讓行人先行。"},{"id":"m_488","v":"scooter","c":"rules","src":"機車筆試 #488","q":"在鐵路平交道、交岔路口、快車道、行人穿越道","o":["可以停車","可以臨時停車","不得臨時停車"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：不得臨時停車。"},{"id":"m_490","v":"scooter","c":"signs","src":"機車筆試 #490","q":"行駛至交岔路口，如未設標誌、標線或號誌劃分幹、支線道者，","o":["多線道車應暫停讓少線道先行","少線道車應暫停讓多線道先行","以上皆可"],"a":1,"e":"交通部官方標準答案為「少線道車應暫停讓多線道先行」，建議搭配道路情境加深印象！"},{"id":"m_491","v":"scooter","c":"rules","src":"機車筆試 #491","q":"行駛至交岔路口，其左(右)轉彎時應距交岔路口多少公尺前顯示方向燈或手勢？","o":["10 公尺","20 公尺","30 公尺"],"a":2,"e":"交通部官方標準答案為「30 公尺」，建議搭配道路情境加深印象！"},{"id":"m_492","v":"scooter","c":"signs","src":"機車筆試 #492","q":"行近未設行車管制號誌之行人穿越道前，應","o":["加速通行","減速慢行","無規定"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行。"},{"id":"m_493","v":"scooter","c":"rules","src":"機車筆試 #493","q":"騎乘機車時，下列何種行為屬違規行為？","o":["快接近交岔路口停止線前燈光號誌已轉為紅燈，趕緊加速通過","紅燈右轉","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_494","v":"scooter","c":"signs","src":"機車筆試 #494","q":"行至無號誌或號誌故障而無交通指揮人員指揮之交岔路口","o":["支線道車應暫停讓幹線道車先行","幹線道車應暫停讓支線道車先行","以上均可"],"a":0,"e":"交通部官方標準答案為「支線道車應暫停讓幹線道車先行」，建議搭配道路情境加深印象！"},{"id":"m_495","v":"scooter","c":"rules","src":"機車筆試 #495","q":"駕駛汽車行經行人穿越道有行人穿越時，不暫停讓行人先行通過者，處分為","o":["罰鍰","吊扣駕照 1 個月","施以道路交通安全講習 1 小時"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：罰鍰。"},{"id":"m_496","v":"scooter","c":"rules","src":"機車筆試 #496","q":"車身顏色變更需要向何者申請變更登記？","o":["原購買機車廠商","監理機關","環保機關"],"a":1,"e":"交通部官方標準答案為「監理機關」，建議搭配道路情境加深印象！"},{"id":"m_497","v":"scooter","c":"rules","src":"機車筆試 #497","q":"行車遇有行人穿越時，下列何者不正確？","o":["行近未設行車管制號誌之行人穿越道前，應減速慢行","行經行人穿越道，遇有行人穿越時，無論有無交通指揮人員指揮或號誌指示，均應暫停讓行人先行通過","未劃設"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：未劃設。"},{"id":"m_498","v":"scooter","c":"signs","src":"機車筆試 #498","q":"行經交岔路口，行車管制號誌為綠燈時，","o":["通行權在我，應加速通過","應停車，再重新起步行駛通過","應減速並小心行駛通過"],"a":2,"e":"交通部官方標準答案為「應減速並小心行駛通過」，建議搭配道路情境加深印象！"},{"id":"m_499","v":"scooter","c":"signs","src":"機車筆試 #499","q":"機車駕駛人行經無號誌交岔路口，何者非正確行為?","o":["接近無號誌交岔路口時，減速慢行","同時抵達無號誌交岔路口時，幹道車輛優先通行","同時抵達無號誌"],"a":2,"e":"交通部官方標準答案為「同時抵達無號誌」，建議搭配道路情境加深印象！"},{"id":"m_500","v":"scooter","c":"signs","src":"機車筆試 #500","q":"機車駕駛人行經閃黃燈交岔路口","o":["停車再開","減速慢行","僅供參考"],"a":1,"e":"交通部官方標準答案為「減速慢行」，建議搭配道路情境加深印象！"},{"id":"m_501","v":"scooter","c":"signs","src":"機車筆試 #501","q":"機車駕駛人行經閃紅燈交岔路口，","o":["停車再開","減速慢行","僅供參考"],"a":0,"e":"交通部官方標準答案為「停車再開」，建議搭配道路情境加深印象！"},{"id":"m_502","v":"scooter","c":"signs","src":"機車筆試 #502","q":"交岔路口一方為閃黃燈、另一方為閃紅燈","o":["閃紅燈者優先行駛","閃黃燈者優先行駛","左方車優先通行"],"a":1,"e":"交通部官方標準答案為「閃黃燈者優先行駛」，建議搭配道路情境加深印象！"},{"id":"m_503","v":"scooter","c":"signs","src":"機車筆試 #503","q":"機車駕駛人行經交岔路口，黃燈亮起時已越行人穿越道，應","o":["立即停車","退回機車停等區","繼續前進"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：繼續前進。"},{"id":"m_504","v":"scooter","c":"signs","src":"機車筆試 #504","q":"騎乘機車在路口停等紅燈時，應","o":["儘量避免停於快車道前","隨時從照後鏡觀察後方車輛動態","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_505","v":"scooter","c":"signs","src":"機車筆試 #505","q":"機車行駛至有大眾捷運系統車輛共用通行，但聲光號誌故障而無交通指揮人員指揮之交岔路口時，駕駛人應","o":["直接加速通過","暫停、看、聽兩方無大眾捷運系統車輛駛來，始得通過","按鳴喇叭通過"],"a":1,"e":"交通部官方標準答案為「暫停、看、聽兩方無大眾捷運系統車輛駛來，始得通過」，建議搭配道路情境加深印象！"},{"id":"m_506","v":"scooter","c":"signs","src":"機車筆試 #506","q":"機車行駛至大眾捷運系統車輛共用通行交岔路口，若聲光號誌故障而無交通指揮人員指揮時，駕駛人應","o":["直接加速通過","按鳴喇叭通過","停、看、聽兩方無輕軌車輛駛來，始得通過"],"a":2,"e":"交通部官方標準答案為「停、看、聽兩方無輕軌車輛駛來，始得通過」，建議搭配道路情境加深印象！"},{"id":"m_508","v":"scooter","c":"rules","src":"機車筆試 #508","q":"有關微型電動二輪車以下敘述何者正確？","o":["擅自改裝微型電動二輪車，將處以罰鍰，並須改回原有規格","微型電動二輪車最大行駛速率為每小時 25 公里以下，若超速行駛，將處以罰鍰","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_535","v":"scooter","c":"signs","src":"機車筆試 #535","q":"關於闖紅燈之違規認定標準，下列敘述何者錯誤？","o":["車輛於紅燈亮起後，車身超越停止線並足以妨害其他方向人車通行者，構成闖紅燈","車輛於紅燈亮起後，前輪超越停止線即已構成闖紅燈，不以車身完全越線為必要","車輛於紅燈亮起後，車身超越停止線，但實際上未妨害其他方向車輛通行者，不構成闖紅燈"],"a":1,"e":"交通部官方標準答案為「車輛於紅燈亮起後，前輪超越停止線即已構成闖紅燈，不以車身完全越線為必要」，建議搭配道路情境加深印象！"},{"id":"m_536","v":"scooter","c":"signs","src":"機車筆試 #536","q":"機車於路口等候時，號誌轉為紅燈後始跨越停止線進行迴轉，關於此行為之違規認定，下列敘述何者正確？","o":["紅燈時車身跨越停止線即構成闖紅燈，不因後續迴轉或轉向動作而改變認定","迴轉係掉頭返回原道路，未實際穿越路口進入對向，應依違規迴轉處罰而非闖紅燈","若該路口設有禁止迴轉標誌，則以違反標誌指示處罰；未設禁止標誌者，不構成違規"],"a":0,"e":"交通部官方標準答案為「紅燈時車身跨越停止線即構成闖紅燈，不因後續迴轉或轉向動作而改變認定」，建議搭配道路情境加深印象！"},{"id":"m_537","v":"scooter","c":"signs","src":"機車筆試 #537","q":"下列行為何者不屬於闖紅燈行為？","o":["車輛面對紅燈亮起後，車身仍超越停止線並足以妨害其他方向人、車通行","車輛於紅燈亮起前通過停止線，但因對向來車眾多，而於各行向號誌為紅燈時才轉至銜接路段","車輛面對紅燈亮起後，超越停止線迴轉至銜接路段"],"a":1,"e":"交通部官方標準答案為「車輛於紅燈亮起前通過停止線，但因對向來車眾多，而於各行向號誌為紅燈時才轉至銜接路段」，建議搭配道路情境加深印象！"},{"id":"m_538","v":"scooter","c":"signs","src":"機車筆試 #538","q":"機車於號誌燈號變換之際，因未能依號誌指示及時停止，致前輪伸越停止線，但車身主體仍在停止線後，關於此情形之違規認定，下列敘述何者正確？","o":["僅前輪越線而車身主體未超越停止線，視為不遵守標線指示","紅燈時車輛任何部分超越停止線即構成闖紅燈，與越線程度無關","駕駛人已及時煞停且未繼續前行，顯示有遵守號誌之意，不構成任何違規"],"a":0,"e":"交通部官方標準答案為「僅前輪越線而車身主體未超越停止線，視為不遵守標線指示」，建議搭配道路情境加深印象！"},{"id":"m_539","v":"scooter","c":"signs","src":"機車筆試 #539","q":"車輛面對號誌為綠燈時，前行或轉彎之車道交通擁塞而逕行駛入交岔路口內，於號誌轉換後未能通過，致妨礙其他車輛通行，關於此行為之違規認定，下列敘述何者正確？","o":["沒有違規","闖紅燈","進入路口時號誌為綠燈，不構成闖紅燈，但仍會因妨礙其他車輛通行，而被處以罰鍰"],"a":2,"e":"交通部官方標準答案為「進入路口時號誌為綠燈，不構成闖紅燈，但仍會因妨礙其他車輛通行，而被處以罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_540","v":"scooter","c":"signs","src":"機車筆試 #540","q":"車輛於紅燈亮起前通過停止線，僅因橫向車流阻隔或因路口範圍甚大等，而於紅燈後仍停等於路口範圍，並俟他向車流減少或空隙之時，逕予穿越路口至銜接路段，應如何認定?","o":["闖紅燈","屬於特殊情況，不視為闖紅燈","視為不遵守標線指示"],"a":1,"e":"交通部官方標準答案為「屬於特殊情況，不視為闖紅燈」，建議搭配道路情境加深印象！"},{"id":"m_541","v":"scooter","c":"signs","src":"機車筆試 #541","q":"機車駕駛人面對紅燈亮起後，仍超越停止線，並足以妨害其他方向車輛或行人通行時，應如何認定？","o":["不視為闖紅燈","闖紅燈","僅處罰鍰，不記點"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：闖紅燈。"},{"id":"m_542","v":"scooter","c":"rules","src":"機車筆試 #542","q":"關於平面交叉路口範圍之界定，下列敘述，何者正確?","o":["路口範圍一律以各方向道路停止線相互連接之區域為準","路口範圍以交通號誌或標誌所涵蓋之管制區域為界定標準","劃有停止線者，自停止線劃設後所涵蓋之路面;未劃停止線者，以道路或人行道邊緣虛擬連接線以外 5 公尺劃設後所涵蓋之路面"],"a":2,"e":"交通部官方標準答案為「劃有停止線者，自停止線劃設後所涵蓋之路面;未劃停止線者，以道路或人行道邊緣虛擬連接線以外 5 公尺劃設後所涵蓋之路面」，建議搭配道路情境加深印象！"},{"id":"m_543","v":"scooter","c":"signs","src":"機車筆試 #543","q":"機車行經無號誌之交岔路口，行車速度應該如何?","o":["加速通過","減速慢行","維持原速"],"a":1,"e":"交通部官方標準答案為「減速慢行」，建議搭配道路情境加深印象！"},{"id":"m_544","v":"scooter","c":"signs","src":"機車筆試 #544","q":"行近交叉路口前，見到遠方行車管制號誌燈已轉為黃燈，且尚未通過停止線，機車駕駛人應如何行駛？","o":["為趕時間可以加速繼續行駛，以免浪費時間空等紅燈","應維持原速通過路口，以免影響後方車流","應適當減速慢行，並於停止線前等候紅燈"],"a":2,"e":"交通部官方標準答案為「應適當減速慢行，並於停止線前等候紅燈」，建議搭配道路情境加深印象！"},{"id":"m_545","v":"scooter","c":"signs","src":"機車筆試 #545","q":"駕駛人為了趕時間而闖紅燈，如遭當場舉發者，依法將處罰？","o":["僅處罰鍰","應處罰鍰，並上道安講習 3 小時","應處罰鍰，並記違規點數 3 點"],"a":2,"e":"交通部官方標準答案為「應處罰鍰，並記違規點數 3 點」，建議搭配道路情境加深印象！"},{"id":"m_546","v":"scooter","c":"signs","src":"機車筆試 #546","q":"機車駕駛人行經有燈光號誌管制之交叉路口，搶快闖紅燈者，依規定將處罰多少金額之罰鍰？","o":["處新臺幣 1,800～5,400 元罰鍰","處新臺幣 1,200～3,600 元罰鍰","處新臺幣 900～1,800 元罰鍰"],"a":0,"e":"交通部官方標準答案為「處新臺幣 1,800～5,400 元罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_547","v":"scooter","c":"signs","src":"機車筆試 #547","q":"駕駛人行經有燈光號誌管制之交叉路口，紅燈右轉者？","o":["處新臺幣 600～1,800 元罰鍰","處新臺幣 1,200～2,400 元罰鍰","處新臺幣 1,200～1,800 元罰鍰"],"a":0,"e":"交通部官方標準答案為「處新臺幣 600～1,800 元罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_548","v":"scooter","c":"signs","src":"機車筆試 #548","q":"兩輛機車從不同方向，同時抵達一個未設有任何交通號誌或停(讓)標誌(線)且進入路口行向車道數相同的交叉路口，若兩車皆為直行，關於通行的優先權，下列何者正確？","o":["右方車應讓左方車輛優先通行","左方車應讓右方車輛優先通行","應由車速較快的車輛優先通行"],"a":1,"e":"交通部官方標準答案為「左方車應讓右方車輛優先通行」，建議搭配道路情境加深印象！"},{"id":"m_549","v":"scooter","c":"rules","src":"機車筆試 #549","q":"機車駕駛人行經設有行人穿越道的路口時，若看到行人正在穿越道路，下列哪項處置方式是正確的？","o":["只要保持足夠距離，從行人前後空隙緩慢通過","靠近行人，按鳴喇叭示意行人加速通過","停車，讓行人優先通過"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：停車，讓行人優先通過。"},{"id":"m_550","v":"scooter","c":"signs","src":"機車筆試 #550","q":"機車行駛至交叉路口，遇綠燈時應如何通過路口？","o":["綠燈時有絕對路權，可加速通過","放慢車速，小心通過","綠燈時有絕對路權，可保持原速通過"],"a":1,"e":"交通部官方標準答案為「放慢車速，小心通過」，建議搭配道路情境加深印象！"},{"id":"m_551","v":"scooter","c":"rules","src":"機車筆試 #551","q":"機車行駛至交叉路口時，關於安全通過之方式，下列敘述何者正確？","o":["號誌為綠燈時即可直接通過，無須再行觀察路口動態","應注意前方及兩側動態路況，並依號誌、標誌、標線指示行駛","跟隨前車行進並保持安全距離，即可安全通過路口"],"a":1,"e":"交通部官方標準答案為「應注意前方及兩側動態路況，並依號誌、標誌、標線指示行駛」，建議搭配道路情境加深印象！"},{"id":"m_552","v":"scooter","c":"signs","src":"機車筆試 #552","q":"機車行駛至劃設有「機慢車停等區」之交叉路口遇紅燈時，關於停車位置，下列敘述何者正確？","o":["機慢車停等區與左轉待轉區均為機車專用，可視當時空間擇一停入","應依標線指示停於機慢車停等區內或停止線後，不得停入左轉待轉區","若待轉區有空間，可直接進入，以縮短等候時間"],"a":1,"e":"交通部官方標準答案為「應依標線指示停於機慢車停等區內或停止線後，不得停入左轉待轉區」，建議搭配道路情境加深印象！"},{"id":"m_553","v":"scooter","c":"signs","src":"機車筆試 #553","q":"機車行經行人穿越道時，遇行人違規闖紅燈穿越，關於駕駛人之處置方式，下列敘述何者正確？","o":["行人違規在先，駕駛人依號誌行駛具有路權，按鳴喇叭警示後得逕行通過","行人違規時駕駛人雖應減速，但若發生碰撞，肇事責任歸屬於違規之行人","行人違規要受罰，駕駛人仍應注意停讓行人先行通過"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：行人違規要受罰，駕駛人仍應注意停讓行人先行通過。"},{"id":"m_554","v":"scooter","c":"signs","src":"機車筆試 #554","q":"車輛行至無號誌之圓環路口時，關於通行優先順序，下列敘述何者正確？","o":["應依「左方車讓右方車先行」原則，右側欲進入圓環之車輛優先","應讓已在圓環內行駛之車輛先行，再依序駛入","由較寬或車流量較大道路駛來之車輛，優先進入圓環"],"a":1,"e":"交通部官方標準答案為「應讓已在圓環內行駛之車輛先行，再依序駛入」，建議搭配道路情境加深印象！"},{"id":"m_555","v":"scooter","c":"signs","src":"機車筆試 #555","q":"行車遇閃光紅燈號誌時，關於其交通意義及駕駛人應有之行為，下列敘述何者正確？","o":["閃光紅燈表示警告，車輛應減速接近，注意安全後通過","閃光紅燈視同「停車再開」，車輛應先停車，確認安全後方可通行","閃光紅燈表示前方為次要道路，確認幹道無來車後即可通過"],"a":1,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：閃光紅燈視同「停車再開」，車輛應先停車，確認安全後方可通行。"},{"id":"m_556","v":"scooter","c":"signs","src":"機車筆試 #556","q":"機車行駛至交叉路口遇綠燈亮起時，關於通過路口之方式，下列敘述何者較為正確？","o":["綠燈表示允許通行，確認前方無車輛阻擋後即可直接通過","綠燈時行人依規定不得穿越，故駕駛人可依號誌指示正常通過","綠燈時仍應注意路口動態，如有行人穿越應讓其先行"],"a":2,"e":"交通部官方標準答案為「綠燈時仍應注意路口動態，如有行人穿越應讓其先行」，建議搭配道路情境加深印象！"},{"id":"m_557","v":"scooter","c":"signs","src":"機車筆試 #557","q":"在交叉路口，交通指揮人員之指揮手勢與燈光號誌同時存在且不一致時，應依何者為準？","o":["燈光號誌","交通標誌或標線","交通指揮人員之指揮"],"a":2,"e":"交通部官方標準答案為「交通指揮人員之指揮」，建議搭配道路情境加深印象！"},{"id":"m_558","v":"scooter","c":"signs","src":"機車筆試 #558","q":"機車駕駛人行至號誌化路口時，見紅燈亮起，應於何處停車？","o":["應於行人穿越道線前停車","不得超越停止線或進入路口","應於路口中央等待"],"a":1,"e":"交通部官方標準答案為「不得超越停止線或進入路口」，建議搭配道路情境加深印象！"},{"id":"m_559","v":"scooter","c":"signs","src":"機車筆試 #559","q":"機車行近未設行車管制號誌之行人穿越道時，關於駕駛人應有之行為，下列敘述何者正確？","o":["目視確認穿越道上無行人時，得維持原速通過","無論穿越道上有無行人，均應減速慢行接近","行人尚未踏入穿越道前，車輛具有優先通行權注意大型車行駛及轉彎(內輪差、視野死角、不並行)"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：無論穿越道上有無行人，均應減速慢行接近。"},{"id":"m_560","v":"scooter","c":"rules","src":"機車筆試 #560","q":"汽車轉彎時，軸距愈長則內外輪差也愈大，也就是所需路面的寬度也","o":["愈小","愈大","不變"],"a":1,"e":"交通部官方標準答案為「愈大」，建議搭配道路情境加深印象！"},{"id":"m_561","v":"scooter","c":"hazard","src":"機車筆試 #561","q":"執行任務完畢的消防車、救護車、警備車其行車速度應","o":["不受限制","每小時 50 公里","依道路速限規定行駛"],"a":2,"e":"交通部官方標準答案為「依道路速限規定行駛」，建議搭配道路情境加深印象！"},{"id":"m_562","v":"scooter","c":"hazard","src":"機車筆試 #562","q":"車輛內輪差觀念，下列何者不正確？","o":["小客車沒有內輪差","軸距愈長車輛內輪差愈大","聯結車、砂石車等大型車，轉彎時會出現較大之內輪差"],"a":0,"e":"交通部官方標準答案為「小客車沒有內輪差」，建議搭配道路情境加深印象！"},{"id":"m_563","v":"scooter","c":"rules","src":"機車筆試 #563","q":"在轉彎處發生車禍的原因，常是駕駛人","o":["疏忽視野死角","疏忽大型車輛內輪差","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_565","v":"scooter","c":"signs","src":"機車筆試 #565","q":"關於闖紅燈之違規認定標準，下列敘述何者正確？","o":["車輛面對號誌非為紅燈時超越停止線，惟於紅燈亮起後仍停等於路口範圍內","車輛面對圓形紅燈，以牽引(騎乘)方式至其他非為紅燈號誌行向之道路後繼續騎乘","車輛於紅燈亮起後，前輪超越停止線，惟未妨害橫向人車通行"],"a":1,"e":"交通部官方標準答案為「車輛面對圓形紅燈，以牽引(騎乘)方式至其他非為紅燈號誌行向之道路後繼續騎乘」，建議搭配道路情境加深印象！"},{"id":"m_566","v":"scooter","c":"rules","src":"機車筆試 #566","q":"機車在道路行駛時，發現有大型車跟在後方時，應怎麼做較為適當？","o":["加速，保持車距","靠右減速行駛或適當禮讓，讓大型車超車","立刻停車"],"a":1,"e":"交通部官方標準答案為「靠右減速行駛或適當禮讓，讓大型車超車」，建議搭配道路情境加深印象！"},{"id":"m_567","v":"scooter","c":"rules","src":"機車筆試 #567","q":"機車行駛在大型車輛旁，應如何駕駛？","o":["應緊貼大型車輛，保持並行","應避免與大型車輛並行，並保持足夠間隔","因車體較小，可於大小車兩側並行行駛"],"a":1,"e":"交通部官方標準答案為「應避免與大型車輛並行，並保持足夠間隔」，建議搭配道路情境加深印象！"},{"id":"m_568","v":"scooter","c":"rules","src":"機車筆試 #568","q":"下列關於執行緊急任務的特種車輛行車速度限制，何者敘述正確？","o":["所有執行緊急任務的特種車輛，其行車速度仍必須完全遵守一般道路速限","執行任務中的消防車、救護車、警備車及毒性化學物質災害事故應變車等，其行車速度不受一般規定限制","執行任務中的警備車及工程救險車雖可略微超速，但仍需比照高速公路最高速限行駛"],"a":1,"e":"交通部官方標準答案為「執行任務中的消防車、救護車、警備車及毒性化學物質災害事故應變車等，其行車速度不受一般規定限制」，建議搭配道路情境加深印象！"},{"id":"m_569","v":"scooter","c":"hazard","src":"機車筆試 #569","q":"執行緊急任務中的消防車、救護車及警備車等，在行駛時可以使用哪些車道？","o":["僅限行駛內側車道，以便快速抵達現場","僅限行駛外側車道，避免影響正常車流","內、外側車道均可行駛，不受車道及行車方向限制"],"a":2,"e":"交通部官方標準答案為「內、外側車道均可行駛，不受車道及行車方向限制」，建議搭配道路情境加深印象！"},{"id":"m_570","v":"scooter","c":"hazard","src":"機車筆試 #570","q":"發現有執行任務之救護車行駛時，機車駕駛人應如何處置？","o":["加速超越該車輛，立即超車","緊跟車後追行","應避讓該車，不得超越"],"a":2,"e":"交通部官方標準答案為「應避讓該車，不得超越」，建議搭配道路情境加深印象！"},{"id":"m_571","v":"scooter","c":"rules","src":"機車筆試 #571","q":"下列何種車輛，機車駕駛人不須禮讓？","o":["身心障礙者用特製車、警備車","幼童專用車、教練車","垃圾車、郵務車"],"a":2,"e":"交通部官方標準答案為「垃圾車、郵務車」，建議搭配道路情境加深印象！"},{"id":"m_572","v":"scooter","c":"rules","src":"機車筆試 #572","q":"行駛中發現前方大型車輛開啟右轉方向燈準備右轉，騎士應如何因應？","o":["趁大型車輛減速時從其右側加速超越","減速並保持距離在大型車輛後方，避免進入其右側內輪差範圍","緊靠大型車輛右後方跟隨轉彎"],"a":1,"e":"交通部官方標準答案為「減速並保持距離在大型車輛後方，避免進入其右側內輪差範圍」，建議搭配道路情境加深印象！"},{"id":"m_573","v":"scooter","c":"rules","src":"機車筆試 #573","q":"在轉彎時發生車禍的原因為機車駕駛人","o":["僅疏忽視野死角","僅疏忽內輪差","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_574","v":"scooter","c":"rules","src":"機車筆試 #574","q":"設有劃分島劃分快慢車道之道路，在慢車道上行駛之車輛不得","o":["左轉","右轉","左右轉"],"a":0,"e":"交通部官方標準答案為「左轉」，建議搭配道路情境加深印象！"},{"id":"m_575","v":"scooter","c":"rules","src":"機車筆試 #575","q":"設有劃分島劃分快慢車道之道路，在快車道行駛之車輛不得","o":["左轉","右轉","左右轉"],"a":1,"e":"交通部官方標準答案為「右轉」，建議搭配道路情境加深印象！"},{"id":"m_576","v":"scooter","c":"rules","src":"機車筆試 #576","q":"路口轉彎時顯示方向燈應在幾公尺前提醒其他用路人？","o":["100 公尺","30 公尺","10 公尺"],"a":1,"e":"交通部官方標準答案為「30 公尺」，建議搭配道路情境加深印象！"},{"id":"m_577","v":"scooter","c":"signs","src":"機車筆試 #577","q":"機車行駛至交岔路口，其轉彎，應依標誌或標線之規定行駛，無標誌或標線者，內側車道設有禁行機車標誌或標線者，應","o":["兩段方式進行左轉","可以由內側左轉","由其他車道左轉"],"a":0,"e":"交通部官方標準答案為「兩段方式進行左轉」，建議搭配道路情境加深印象！"},{"id":"m_578","v":"scooter","c":"rules","src":"機車筆試 #578","q":"未設機慢車左(右)轉待轉路段，對向行駛之左右轉彎車輛，已轉彎進入同一車道時應讓：","o":["右轉彎車輛先行","左轉彎車輛先行","同時前進"],"a":1,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：左轉彎車輛先行。"},{"id":"m_580","v":"scooter","c":"rules","src":"機車筆試 #580","q":"下列何者非機車彎道行駛安全事項?","o":["彎道前應確實減速","彎道中配合彎道加速以保持車身平衡","出彎確認安全後再適度加速回復原速度"],"a":1,"e":"交通部官方標準答案為「彎道中配合彎道加速以保持車身平衡」，建議搭配道路情境加深印象！"},{"id":"m_581","v":"scooter","c":"rules","src":"機車筆試 #581","q":"下列何者非機車駕駛人轉彎前應做動作","o":["顯示方向燈","讓大型車先行","開亮頭燈"],"a":2,"e":"交通部官方標準答案為「開亮頭燈」，建議搭配道路情境加深印象！"},{"id":"m_589","v":"scooter","c":"signs","src":"機車筆試 #589","q":"圖中白色虛線為：","o":["路口行車導引線","網狀線","槽化線"],"a":0,"e":"交通部官方標準答案為「路口行車導引線」，建議搭配道路情境加深印象！"},{"id":"m_595","v":"scooter","c":"signs","src":"機車筆試 #595","q":"下列行為何者屬於闖紅燈行為？","o":["機車駕駛人於號誌為紅燈時，跨越停止線行駛至前方機慢車左轉待轉區","車輛面對紅燈亮起時，車輛前輪超越停止線，但車身未進入路口","車輛於紅燈亮起前通過停止線等待左轉，但對向來車眾多，俟全紅時段轉至銜接路段"],"a":0,"e":"交通部官方標準答案為「機車駕駛人於號誌為紅燈時，跨越停止線行駛至前方機慢車左轉待轉區」，建議搭配道路情境加深印象！"},{"id":"m_596","v":"scooter","c":"signs","src":"機車筆試 #596","q":"機車駕駛人面對紅燈時，在行人專用號誌為綠燈之狀況下，下車牽引機車通過行人穿越道至機慢車待轉區內暫停，並於綠燈後駛離，此行為應如何認定？","o":["視同行人，無須遵守","僅違反不遵守標線指示","因已跨越停止線及"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：因已跨越停止線及。"},{"id":"m_597","v":"scooter","c":"signs","src":"機車筆試 #597","q":"機車於設有待轉區之路口進行兩段式左轉時，關於進入待轉區之方式，下列敘述何者正確？","o":["利用直行車道進入待轉區，進入前減速，顯示煞車燈即可","利用右轉車道進入待轉區，以避免妨礙直行車輛通行","待轉區空間有限時，得暫停於"],"a":0,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：利用直行車道進入待轉區，進入前減速，顯示煞車燈即可。"},{"id":"m_598","v":"scooter","c":"signs","src":"機車筆試 #598","q":"於機慢車左轉待轉區線停等之機車駕駛人，未俟其行向之號誌允許直行時，即直行至銜接路段，下列敘述何者正確？","o":["視為闖紅燈","沒有違規","視為不遵守標線指示"],"a":0,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：視為闖紅燈。"},{"id":"m_599","v":"scooter","c":"hazard","src":"機車筆試 #599","q":"機車駕駛人依規定變換車道或轉彎時，應在距離交叉路口或轉彎地點多少公尺前顯示方向燈？","o":["10 公尺前","20 公尺前","30 公尺前"],"a":2,"e":"交通部官方標準答案為「30 公尺前」，建議搭配道路情境加深印象！"},{"id":"m_600","v":"scooter","c":"rules","src":"機車筆試 #600","q":"在禁止左轉路段是否可實施迴車？","o":["可以，但應注意後方來車","不可以，違者，經當場舉發，除罰鍰外並記違規點數 1 點","可以，但須先打左轉燈"],"a":1,"e":"交通部官方標準答案為「不可以，違者，經當場舉發，除罰鍰外並記違規點數 1 點」，建議搭配道路情境加深印象！"},{"id":"m_601","v":"scooter","c":"rules","src":"機車筆試 #601","q":"有關迴車規定，下列何者正確？","o":["行經圓環路口可直接迴車","行經分向限制線可以直接迴車","禁止左轉路段，不得迴車"],"a":2,"e":"交通部官方標準答案為「禁止左轉路段，不得迴車」，建議搭配道路情境加深印象！"},{"id":"m_602","v":"scooter","c":"rules","src":"機車筆試 #602","q":"機車行駛於三快車道以上之單行道道路，關於轉彎方式之規定，下列敘述何者正確？","o":["行駛於右側車道或慢車道欲左轉時，應先變換至左側車道後再行左轉","行駛於左側車道欲右轉時，應先變換至右側車道後再行右轉","行駛於右側車道欲左轉，或行駛於左側車道欲右轉，均應以兩段方式轉彎"],"a":2,"e":"交通部官方標準答案為「行駛於右側車道欲左轉，或行駛於左側車道欲右轉，均應以兩段方式轉彎」，建議搭配道路情境加深印象！"},{"id":"m_603","v":"scooter","c":"signs","src":"機車筆試 #603","q":"機車行至設有「機慢車兩段左轉」標誌之路口，遇深夜時段車流稀少，關於左轉方式，下列敘述何者正確？","o":["深夜離峰時段車流量低，確認安全無虞後得直接左轉","無論車流量多寡或時段，均應依規定進行兩段式左轉","該標誌屬建議性質，駕駛人得視現場車流狀況自行判斷左轉方式"],"a":1,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：無論車流量多寡或時段，均應依規定進行兩段式左轉。"},{"id":"m_604","v":"scooter","c":"signs","src":"機車筆試 #604","q":"機車行駛至交通號誌路口欲左轉彎時，若需須進行兩段式左轉，應如何操作？","o":["應先駛入右前方待轉區等待號誌","應在停止線後等待號誌並直接左轉","應直接依車道行進方向行駛"],"a":0,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：應先駛入右前方待轉區等待號誌。"},{"id":"m_605","v":"scooter","c":"rules","src":"機車筆試 #605","q":"機車行駛道路時，若遇內側車道為「禁行機車」路段，欲左轉彎時應依何種方式左轉？","o":["直接左轉","兩段式左轉","任意選擇轉彎方式"],"a":1,"e":"交通部官方標準答案為「兩段式左轉」，建議搭配道路情境加深印象！"},{"id":"m_606","v":"scooter","c":"rules","src":"機車筆試 #606","q":"機車行駛至不須兩段式左轉之交岔路口，左轉彎時應依規定使用方向燈，以下敘述何者正確？","o":["應距交岔路口 30 公尺前顯示方向燈，換入內側車道或左轉車道","機車轉彎時，不需顯示方向燈","機車轉彎只要看見路口淨空就可變更方向行駛中應注意事項(保持安全車距、注意前車狀況)"],"a":0,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：應距交岔路口 30 公尺前顯示方向燈，換入內側車道或左轉車道。"},{"id":"m_607","v":"scooter","c":"rules","src":"機車筆試 #607","q":"騎乘機車時，看見前方路邊有球滾動出來，應","o":["減速注意路況，做好隨時煞停之準備，因預期將有小朋友會衝出來撿球","臨時閃避，快速通過","鳴按喇叭，騎至對向車道"],"a":0,"e":"交通部官方標準答案為「減速注意路況，做好隨時煞停之準備，因預期將有小朋友會衝出來撿球」，建議搭配道路情境加深印象！"},{"id":"m_608","v":"scooter","c":"rules","src":"機車筆試 #608","q":"騎乘機車經過煙塵路段時，應該如何駕駛？","o":["緊跟在大型車後方，其尾燈有助看清路況","減速慢行，開亮頭燈，與前車保持更長之行車安全距離","加速通過"],"a":1,"e":"交通部官方標準答案為「減速慢行，開亮頭燈，與前車保持更長之行車安全距離」，建議搭配道路情境加深印象！"},{"id":"m_609","v":"scooter","c":"hazard","src":"機車筆試 #609","q":"夜間騎車，駕駛人不易發現的目標是","o":["移動中的行人","站立的人物","移動中的車輛"],"a":1,"e":"交通部官方標準答案為「站立的人物」，建議搭配道路情境加深印象！"},{"id":"m_612","v":"scooter","c":"rules","src":"機車筆試 #612","q":"大型車輛通過時猶如唧筒吸走空氣，隨後會產生強力之吸力，故與大型車輛併行或會車時應","o":["握穩把手","身體放鬆","無所謂"],"a":0,"e":"交通部官方標準答案為「握穩把手」，建議搭配道路情境加深印象！"},{"id":"m_613","v":"scooter","c":"rules","src":"機車筆試 #613","q":"在狹路與他車交會時應：","o":["搶先前進使對方讓路","預先估計有足夠位置，儘量靠邊停讓他車先行","大鳴喇叭，警告對方避讓"],"a":1,"e":"交通部官方標準答案為「預先估計有足夠位置，儘量靠邊停讓他車先行」，建議搭配道路情境加深印象！"},{"id":"m_614","v":"scooter","c":"rules","src":"機車筆試 #614","q":"因所駕駛之機車車速較慢，聞後方按喇叭請求讓路時應：","o":["立即停車，讓其超越","仍依原行駛路線行車，不予理會","略靠右側行車，並亮方向燈號或手勢表示允讓"],"a":2,"e":"交通部官方標準答案為「略靠右側行車，並亮方向燈號或手勢表示允讓」，建議搭配道路情境加深印象！"},{"id":"m_615","v":"scooter","c":"rules","src":"機車筆試 #615","q":"在深夜郊外道路上，空曠無車無人的情況下：","o":["可以用高速練習開快車","仍應按規定速限內行駛","可以隨便開車"],"a":1,"e":"交通部官方標準答案為「仍應按規定速限內行駛」，建議搭配道路情境加深印象！"},{"id":"m_616","v":"scooter","c":"rules","src":"機車筆試 #616","q":"車輛行駛速度愈高，所產生的衝擊力：","o":["愈小","愈大","不變"],"a":1,"e":"交通部官方標準答案為「愈大」，建議搭配道路情境加深印象！"},{"id":"m_618","v":"scooter","c":"rules","src":"機車筆試 #618","q":"後車超越前車時，應該","o":["由前車右側超車","由前車左側超越","任意超越"],"a":1,"e":"交通部官方標準答案為「由前車左側超越」，建議搭配道路情境加深印象！"},{"id":"m_619","v":"scooter","c":"signs","src":"機車筆試 #619","q":"機車在已劃分快慢車道之雙向道路行駛，而無標誌、標線規定者，應於","o":["最內側車道行駛","在最外側快車道及慢車道行駛","無規定"],"a":1,"e":"交通部官方標準答案為「在最外側快車道及慢車道行駛」，建議搭配道路情境加深印象！"},{"id":"m_620","v":"scooter","c":"signs","src":"機車筆試 #620","q":"機車行車速度，依速限標誌或標線之規定，無速限標誌或標線者，在未劃設車道線或行車分向線之道路，行車速度每小時","o":["不得超過 20 公里","不得超過 30 公里","不得超過 40 公里"],"a":1,"e":"交通部官方標準答案為「不得超過 30 公里」，建議搭配道路情境加深印象！"},{"id":"m_621","v":"scooter","c":"signs","src":"機車筆試 #621","q":"機車行車速度，依速限標誌或標線之規定，無速限標誌或標線者，行車時速不得超過","o":["50 公里","40 公里","30 公里"],"a":0,"e":"交通部官方標準答案為「50 公里」，建議搭配道路情境加深印象！"},{"id":"m_622","v":"scooter","c":"rules","src":"機車筆試 #622","q":"機車同一方向行駛時，後車與前車","o":["應保持隨時可以煞停之距離","不需保持距離","應平行前進"],"a":0,"e":"交通部官方標準答案為「應保持隨時可以煞停之距離」，建議搭配道路情境加深印象！"},{"id":"m_623","v":"scooter","c":"rules","src":"機車筆試 #623","q":"機車在未劃分快慢車道之單行道行駛，應在","o":["最左、右車道行駛","只能在最右車道行駛","任何車道均可行駛"],"a":0,"e":"交通部官方標準答案為「最左、右車道行駛」，建議搭配道路情境加深印象！"},{"id":"m_625","v":"scooter","c":"signs","src":"機車筆試 #625","q":"機車行車速度，依標誌之規定行駛，無速限標誌或標線者，在設有快慢車道分隔線之慢車道上行駛，時速不得超過","o":["40 公里","50 公里","60 公里"],"a":0,"e":"交通部官方標準答案為「40 公里」，建議搭配道路情境加深印象！"},{"id":"m_626","v":"scooter","c":"rules","src":"機車筆試 #626","q":"按鳴喇叭的時間，每次","o":["不得超過二秒鐘","不得超過一秒鐘","不得超過半秒鐘"],"a":2,"e":"交通部官方標準答案為「不得超過半秒鐘」，建議搭配道路情境加深印象！"},{"id":"m_627","v":"scooter","c":"signs","src":"機車筆試 #627","q":"無標誌或標線指示，機車在未劃分快慢車道之道路，應行駛","o":["內側車道","最外側 2 車道","內側車道中央"],"a":1,"e":"交通部官方標準答案為「最外側 2 車道」，建議搭配道路情境加深印象！"},{"id":"m_628","v":"scooter","c":"rules","src":"機車筆試 #628","q":"行車時兩車交會，其相互間隔不得少於","o":["半公尺","1 公尺","2 公尺"],"a":0,"e":"交通部官方標準答案為「半公尺」，建議搭配道路情境加深印象！"},{"id":"m_629","v":"scooter","c":"signs","src":"機車筆試 #629","q":"駕車行經彎道、陡坡、狹橋、隧道、交岔路口標誌之路段或鐵路平交道、道路施工地段時，","o":["不得超車","可以超車","無規定"],"a":0,"e":"交通部官方標準答案為「不得超車」，建議搭配道路情境加深印象！"},{"id":"m_630","v":"scooter","c":"rules","src":"機車筆試 #630","q":"關於行車間距的控制，下列何者不正確？","o":["行車時兩車交會，其左右相互間隔不得少於半公尺","經過路邊臨停的車輛，應保持 1 公尺(約 1 個車門)以上安全間隔","以能通過為原則，不必考慮行車間隔"],"a":2,"e":"交通部官方標準答案為「以能通過為原則，不必考慮行車間隔」，建議搭配道路情境加深印象！"},{"id":"m_631","v":"scooter","c":"rules","src":"機車筆試 #631","q":"機車在同一車道行駛時，與前車之間應保持","o":["隨時可以煞停之距離","5 公尺距離","10 公尺距離"],"a":0,"e":"交通部官方標準答案為「隨時可以煞停之距離」，建議搭配道路情境加深印象！"},{"id":"m_632","v":"scooter","c":"rules","src":"機車筆試 #632","q":"在同向二車道行車時，如遇汽車或機車行駛於與你同一車道的前方，你應","o":["鳴按喇叭促其駛至慢車道","直接併行超越之","跟隨其後不得隨意超車"],"a":2,"e":"交通部官方標準答案為「跟隨其後不得隨意超車」，建議搭配道路情境加深印象！"},{"id":"m_633","v":"scooter","c":"rules","src":"機車筆試 #633","q":"由同向二車道進入一車道，應讓直行車道之車輛先行，無直行車道者，","o":["內車道之車輛先行","外車道之車輛先行","搶快者先行"],"a":0,"e":"交通部官方標準答案為「內車道之車輛先行」，建議搭配道路情境加深印象！"},{"id":"m_634","v":"scooter","c":"rules","src":"機車筆試 #634","q":"機車與汽車或其他機車會車時，相互之間隔，不得少於","o":["2 公尺","1 公尺","半公尺"],"a":2,"e":"交通部官方標準答案為「半公尺」，建議搭配道路情境加深印象！"},{"id":"m_635","v":"scooter","c":"signs","src":"機車筆試 #635","q":"機車行駛之車道，應依標誌或標線之規定行駛；無標誌或標線者，","o":["得在人行道行駛","不得在人行道行駛","無規定"],"a":1,"e":"交通部官方標準答案為「不得在人行道行駛」，建議搭配道路情境加深印象！"},{"id":"m_636","v":"scooter","c":"rules","src":"機車筆試 #636","q":"駕駛人行車速度，低於規定之最低時速，經當場舉發者","o":["罰鍰並記違規點數 1 點","吊扣駕照 1 個月","無規定"],"a":0,"e":"交通部官方標準答案為「罰鍰並記違規點數 1 點」，建議搭配道路情境加深印象！"},{"id":"m_637","v":"scooter","c":"signs","src":"機車筆試 #637","q":"駕駛人行經設有彎道、坡路、狹路、狹橋或隧道標誌之路段或道路施工路段，不減速慢行者","o":["罰鍰","記違規點數 1 點","吊扣駕照 1 個月"],"a":0,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_638","v":"scooter","c":"signs","src":"機車筆試 #638","q":"駕駛人行經設有學校、醫院標誌之路段，不減速慢行，經逕行舉發者","o":["罰鍰","記違規點數 1 點","吊扣駕照 1 個月"],"a":0,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_639","v":"scooter","c":"rules","src":"機車筆試 #639","q":"機車不在規定車道行駛，經當場舉發者","o":["吊扣駕照 1 個月","罰鍰並記違規點數 1 點","施以道路交通安全講習"],"a":1,"e":"交通部官方標準答案為「罰鍰並記違規點數 1 點」，建議搭配道路情境加深印象！"},{"id":"m_640","v":"scooter","c":"rules","src":"機車筆試 #640","q":"下列何項設施設置之目的在於提供車輛駕駛人及行人有關道路路況之警告、禁制、指示等資訊，以便利行旅及促進交通安全？","o":["標誌、標線","號誌","以上皆是"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：以上皆是。"},{"id":"m_641","v":"scooter","c":"signs","src":"機車筆試 #641","q":"機車行駛之車道，無標誌或標線者，在未劃分快慢車道之道路，應在最外側 2 車道行駛，單行道應在","o":["最左側車道行駛","最右側車道行駛","以上均可"],"a":2,"e":"交通部官方標準答案為「以上均可」，建議搭配道路情境加深印象！"},{"id":"m_642","v":"scooter","c":"signs","src":"機車筆試 #642","q":"機車行駛之車道，應依標誌或標線之規定行駛，無標誌或標線者，由同向 2 車道進入 1 車道，應讓直行車道之車輛先行，無直行車道者，","o":["外車道之車輛應讓內車道之車輛先行","內車道之車輛應讓外車道之車輛先行","以上均可"],"a":0,"e":"交通部官方標準答案為「外車道之車輛應讓內車道之車輛先行」，建議搭配道路情境加深印象！"},{"id":"m_643","v":"scooter","c":"signs","src":"機車筆試 #643","q":"行經設有彎道、陡坡、狹橋、隧道、交岔路口標誌之路段或鐵路平交道、道路施工地段","o":["可以超車","須先按鳴喇叭示警並獲允讓方可超車","不得超車"],"a":2,"e":"交通部官方標準答案為「不得超車」，建議搭配道路情境加深印象！"},{"id":"m_644","v":"scooter","c":"signs","src":"機車筆試 #644","q":"在設有學校、醫院標誌或其他設有禁止超車標誌、標線之處所、地段或對面有來車交會或前行車連貫 2 輛以上者，","o":["可以超車","須先按鳴喇叭示警並獲允讓方可超車","不得超車"],"a":2,"e":"交通部官方標準答案為「不得超車」，建議搭配道路情境加深印象！"},{"id":"m_645","v":"scooter","c":"rules","src":"機車筆試 #645","q":"超越同 1 車道之前車時，預先按鳴喇叭 2 單響或變換燈光 1 次，但","o":["不得連續密集按鳴喇叭，迫使前車允讓","不得連續變換燈光，迫使前車允讓","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_646","v":"scooter","c":"hazard","src":"機車筆試 #646","q":"聞消防車、救護車、警備車、工程救險車、毒性化學物質災害事故應變車之警號，不避讓者，除罰鍰外，並","o":["違規記點","吊扣駕駛執照 3 個月","吊銷駕照"],"a":2,"e":"交通部官方標準答案為「吊銷駕照」，建議搭配道路情境加深印象！"},{"id":"m_647","v":"scooter","c":"rules","src":"機車筆試 #647","q":"行車最高指導原則，絕對是","o":["車速越慢越好","與前車保持安全車距","緊跟前車較不易出錯"],"a":1,"e":"交通部官方標準答案為「與前車保持安全車距」，建議搭配道路情境加深印象！"},{"id":"m_648","v":"scooter","c":"rules","src":"機車筆試 #648","q":"遇有特殊情況，必須行駛道路左側時，應該","o":["加速快行","減速慢行並注意前方來車及路旁行人","多按鳴喇叭，使對面來車知道"],"a":1,"e":"交通部官方標準答案為「減速慢行並注意前方來車及路旁行人」，建議搭配道路情境加深印象！"},{"id":"m_649","v":"scooter","c":"hazard","src":"機車筆試 #649","q":"變換車道時，應先","o":["按鳴喇叭","變換燈光","顯示方向燈"],"a":2,"e":"交通部官方標準答案為「顯示方向燈」，建議搭配道路情境加深印象！"},{"id":"m_650","v":"scooter","c":"rules","src":"機車筆試 #650","q":"在雙向 2 車道上「欲」超越前行車，發現對向有來車，你應該","o":["立即減速放棄超車","馬上加速搶先超越","按鳴喇叭，促來車減速或避讓"],"a":0,"e":"交通部官方標準答案為「立即減速放棄超車」，建議搭配道路情境加深印象！"},{"id":"m_651","v":"scooter","c":"rules","src":"機車筆試 #651","q":"在市區交通頻繁之道路","o":["按鳴喇叭兩長聲後，可以超車","按鳴喇叭兩短聲後，可以超車","不可按鳴喇叭或超車"],"a":2,"e":"交通部官方標準答案為「不可按鳴喇叭或超車」，建議搭配道路情境加深印象！"},{"id":"m_652","v":"scooter","c":"signs","src":"機車筆試 #652","q":"行車中，駕駛人看到鐵路平交道標誌或標線後，應即將車速減低至時速","o":["15 公里以下","20 公里以下","30 公里以下"],"a":0,"e":"交通部官方標準答案為「15 公里以下」，建議搭配道路情境加深印象！"},{"id":"m_653","v":"scooter","c":"rules","src":"機車筆試 #653","q":"禁止停車路段，其禁止時間為每日之","o":["上午 7 時至晚間 8 時","下午 7 時至上午 8 時","全天 24 小時。如有延長或縮短之必要時，應以標誌及附牌標示之"],"a":0,"e":"交通部官方標準答案為「上午 7 時至晚間 8 時」，建議搭配道路情境加深印象！"},{"id":"m_655","v":"scooter","c":"rules","src":"機車筆試 #655","q":"禁止臨時停車路段","o":["禁止臨時停車，但可以停車","禁止停車，但可以臨時停車","不得臨時停車也不得停車"],"a":2,"e":"交通部官方標準答案為「不得臨時停車也不得停車」，建議搭配道路情境加深印象！"},{"id":"m_657","v":"scooter","c":"hazard","src":"機車筆試 #657","q":"變換車道時，應：","o":["讓直行車先行","讓轉彎車先行","不須禮讓"],"a":0,"e":"交通部官方標準答案為「讓直行車先行」，建議搭配道路情境加深印象！"},{"id":"m_659","v":"scooter","c":"rules","src":"機車筆試 #659","q":"除行駛在單行道或指定行駛於左側車道外，在未劃行車分向線或分向限制線之道路，應：","o":["靠右行駛","靠左行駛","在道路中間行駛"],"a":0,"e":"交通部官方標準答案為「靠右行駛」，建議搭配道路情境加深印象！"},{"id":"m_660","v":"scooter","c":"signs","src":"機車筆試 #660","q":"在未劃有分向標線之道路，或鐵路平交道，或不良道路會車時，應該：","o":["加速快行","減速慢行","照常行駛"],"a":1,"e":"交通部官方標準答案為「減速慢行」，建議搭配道路情境加深印象！"},{"id":"m_661","v":"scooter","c":"rules","src":"機車筆試 #661","q":"在峻狹坡道會車時，應該：","o":["下坡車讓上坡車先行","上坡車讓下坡車先行","不須相讓"],"a":0,"e":"交通部官方標準答案為「下坡車讓上坡車先行」，建議搭配道路情境加深印象！"},{"id":"m_662","v":"scooter","c":"signs","src":"機車筆試 #662","q":"在設有彎道、坡路、狹橋、隧道標誌路段或鐵路平交道處：","o":["可以迴車","減速至 5 公里左右始可迴車","不得迴車"],"a":2,"e":"交通部官方標準答案為「不得迴車」，建議搭配道路情境加深印象！"},{"id":"m_663","v":"scooter","c":"rules","src":"機車筆試 #663","q":"交岔路口、公共汽車招呼站多少公尺內不得臨時停車：","o":["10 公尺","20 公尺","30 公尺"],"a":0,"e":"交通部官方標準答案為「10 公尺」，建議搭配道路情境加深印象！"},{"id":"m_664","v":"scooter","c":"signs","src":"機車筆試 #664","q":"行經設有學校、醫院標誌之路段，應該：","o":["減速慢行，作隨時停車之準備","多按鳴喇叭，使行人注意","加速通過，以免人車擁塞"],"a":0,"e":"交通部官方標準答案為「減速慢行，作隨時停車之準備」，建議搭配道路情境加深印象！"},{"id":"m_665","v":"scooter","c":"signs","src":"機車筆試 #665","q":"行駛在設有彎道、坡路、狹路標誌之路段，應該：","o":["加速通過，以免車輛擁塞","前車行駛速度太慢時，應按鳴喇叭使前車加速前進","均應減速慢行，作隨時停車之準備"],"a":2,"e":"交通部官方標準答案為「均應減速慢行，作隨時停車之準備」，建議搭配道路情境加深印象！"},{"id":"m_666","v":"scooter","c":"rules","src":"機車筆試 #666","q":"駛近學校、醫院等處時：","o":["多按鳴喇叭，使學生或病人等注意","除遇有緊急或危險情況外，不得按鳴喇叭","只能按喇叭 1 短聲"],"a":1,"e":"交通部官方標準答案為「除遇有緊急或危險情況外，不得按鳴喇叭」，建議搭配道路情境加深印象！"},{"id":"m_667","v":"scooter","c":"rules","src":"機車筆試 #667","q":"駕駛人有下列情形之一者，應施以道路交通安全講習：","o":["闖越鐵路平交道","於交岔路口 10 公尺內臨時停車","變換車道時，未注意安全距離"],"a":0,"e":"交通部官方標準答案為「闖越鐵路平交道」，建議搭配道路情境加深印象！"},{"id":"m_668","v":"scooter","c":"rules","src":"機車筆試 #668","q":"駕駛人駕車，違反道路交通安全規則，因而肇事致人死亡者：","o":["吊扣行車執照","吊扣駕駛執照","吊銷駕駛執照"],"a":2,"e":"交通部官方標準答案為「吊銷駕駛執照」，建議搭配道路情境加深印象！"},{"id":"m_669","v":"scooter","c":"rules","src":"機車筆試 #669","q":"兩輛以上之機車在道路上競駛或競技者，除處罰駕駛人新臺幣 30, 000~90,000 元罰鍰，及當場禁止其駕駛，並應：","o":["吊扣其駕駛執照","吊銷其牌照","吊銷其駕駛執照"],"a":2,"e":"交通部官方標準答案為「吊銷其駕駛執照」，建議搭配道路情境加深印象！"},{"id":"m_670","v":"scooter","c":"rules","src":"機車筆試 #670","q":"遇幼童專用車、校車不依規定禮讓，或減速慢行，經當場舉發者，除記違規點數外，並處：","o":["罰鍰","吊銷駕照","吊扣駕照"],"a":0,"e":"交通部官方標準答案為「罰鍰」，建議搭配道路情境加深印象！"},{"id":"m_671","v":"scooter","c":"hazard","src":"機車筆試 #671","q":"長時間連續使用煞車會使煞車來令片過熱，造成煞車效果","o":["提升","減弱","無差別"],"a":1,"e":"交通部官方標準答案為「減弱」，建議搭配道路情境加深印象！"},{"id":"m_672","v":"scooter","c":"rules","src":"機車筆試 #672","q":"發動機車引擎時，必先","o":["開啟頭燈","打開危險警示燈","握住煞車拉桿"],"a":2,"e":"交通部官方標準答案為「握住煞車拉桿」，建議搭配道路情境加深印象！"},{"id":"m_673","v":"scooter","c":"rules","src":"機車筆試 #673","q":"行車安全指導原則：","o":["車速愈慢愈安全","與前車、旁車保持安全車距","緊跟前車較不易出錯"],"a":1,"e":"交通部官方標準答案為「與前車、旁車保持安全車距」，建議搭配道路情境加深印象！"},{"id":"m_674","v":"scooter","c":"rules","src":"機車筆試 #674","q":"機車行車時與旁車應保持之安全距離間隔為","o":["0.5 公尺以上","1 公尺以上","隨時可以超車之間隔"],"a":0,"e":"交通部官方標準答案為「0.5 公尺以上」，建議搭配道路情境加深印象！"},{"id":"m_675","v":"scooter","c":"rules","src":"機車筆試 #675","q":"機車行經路邊停車之汽車旁，應保持之安全間隔為","o":["隨時可以煞停之距離","1 公尺以上(約 1 個車門)","0.5 公尺以上"],"a":1,"e":"交通部官方標準答案為「1 公尺以上(約 1 個車門)」，建議搭配道路情境加深印象！"},{"id":"m_676","v":"scooter","c":"rules","src":"機車筆試 #676","q":"良好之騎乘姿勢是騎乘安全的保障之一，眼睛要","o":["保持直視","不時注意速度表以免超速","注意四周"],"a":2,"e":"交通部官方標準答案為「注意四周」，建議搭配道路情境加深印象！"},{"id":"m_677","v":"scooter","c":"rules","src":"機車筆試 #677","q":"良好之騎乘姿勢是騎乘安全的保障之一，腳掌要","o":["保持自然下垂","平放踏板上","一腳保持自然下垂、一腳平放踏板上"],"a":1,"e":"交通部官方標準答案為「平放踏板上」，建議搭配道路情境加深印象！"},{"id":"m_678","v":"scooter","c":"rules","src":"機車筆試 #678","q":"行車速率愈高，駕駛人之反應距離：","o":["愈長","愈短","不變"],"a":0,"e":"交通部官方標準答案為「愈長」，建議搭配道路情境加深印象！"},{"id":"m_679","v":"scooter","c":"rules","src":"機車筆試 #679","q":"最小安全跟車距離必須","o":["大於","小於","等於停車距離"],"a":0,"e":"交通部官方標準答案為「大於」，建議搭配道路情境加深印象！"},{"id":"m_680","v":"scooter","c":"rules","src":"機車筆試 #680","q":"適當的跟車距離可以預防肇事，因為","o":["有摩擦力","有牽引力","有足夠反應時間與空間"],"a":2,"e":"交通部官方標準答案為「有足夠反應時間與空間」，建議搭配道路情境加深印象！"},{"id":"m_681","v":"scooter","c":"signs","src":"機車筆試 #681","q":"行經無號誌管制之交岔路口，比較安全的做法：","o":["先看右、後看左、再看右","先看左、後看右、再看左","先看哪邊無差別"],"a":1,"e":"交通部官方標準答案為「先看左、後看右、再看左」，建議搭配道路情境加深印象！"},{"id":"m_682","v":"scooter","c":"hazard","src":"機車筆試 #682","q":"緊急煞車時易致車輪鎖死，煞車距離會","o":["變長","變短","不變"],"a":0,"e":"交通部官方標準答案為「變長」，建議搭配道路情境加深印象！"},{"id":"m_683","v":"scooter","c":"hazard","src":"機車筆試 #683","q":"下列何者不是機車正確的煞車方法?","o":["同時使用前後輪煞車","將油門保持在加油狀況","依煞車特性逐漸加強煞車力至最大"],"a":1,"e":"交通部官方標準答案為「將油門保持在加油狀況」，建議搭配道路情境加深印象！"},{"id":"m_684","v":"scooter","c":"rules","src":"機車筆試 #684","q":"下列何種行為不利於行車安全?","o":["夜間市區行車使用近光燈","彎道行車加速以保持車身平衡","低速行駛時以控制油門取得平衡"],"a":1,"e":"交通部官方標準答案為「彎道行車加速以保持車身平衡」，建議搭配道路情境加深印象！"},{"id":"m_685","v":"scooter","c":"rules","src":"機車筆試 #685","q":"機車超車十分危險，下列何者為錯誤行為?","o":["應確定該行駛路段允許超車","輕按喇叭警示前車、顯示左方向燈警示後方來車","以適當速度，由前方機車右側超越"],"a":2,"e":"交通部官方標準答案為「以適當速度，由前方機車右側超越」，建議搭配道路情境加深印象！"},{"id":"m_686","v":"scooter","c":"rules","src":"機車筆試 #686","q":"下列何者非騎乘機車正確行為?","o":["行經圓環應讓環外車輛優先通行","加油站出口大多無號誌管制，駕駛人應減速慢行並注意車輛動向","行駛於巷道應放慢速度，並利用反射鏡查看有無來車"],"a":0,"e":"交通部官方標準答案為「行經圓環應讓環外車輛優先通行」，建議搭配道路情境加深印象！"},{"id":"m_687","v":"scooter","c":"rules","src":"機車筆試 #687","q":"騎乘機車如遇強風從左側吹來，應","o":["加速行駛通過","向左側傾斜車身","雙手握穩機車把手"],"a":2,"e":"交通部官方標準答案為「雙手握穩機車把手」，建議搭配道路情境加深印象！"},{"id":"m_688","v":"scooter","c":"rules","src":"機車筆試 #688","q":"騎乘機車如遇蚊蟲飛進眼睛，最適切之第一反應動作為","o":["在原車道立刻煞車處理","減速安全停靠路邊處理","開亮頭燈"],"a":1,"e":"交通部官方標準答案為「減速安全停靠路邊處理」，建議搭配道路情境加深印象！"},{"id":"m_689","v":"scooter","c":"rules","src":"機車筆試 #689","q":"騎乘機車遇前方有人孔蓋時，應","o":["騎至對向車道","通過時握穩把手","加速通過"],"a":1,"e":"交通部官方標準答案為「通過時握穩把手」，建議搭配道路情境加深印象！"},{"id":"m_690","v":"scooter","c":"rules","src":"機車筆試 #690","q":"騎乘機車經過崎嶇路段時，應","o":["握穩把手避免車輛偏移","減速慢行，隨時準備停車","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_691","v":"scooter","c":"rules","src":"機車筆試 #691","q":"騎乘機車經過施工路段，見地面鋪有鐵板時，應","o":["減速通過","加速通過","臨時閃避"],"a":0,"e":"交通部官方標準答案為「減速通過」，建議搭配道路情境加深印象！"},{"id":"m_692","v":"scooter","c":"rules","src":"機車筆試 #692","q":"騎乘機車時，看見前方有脫落之輪胎皮，何者為錯誤之處置?","o":["快速通過","緊握機車把手","減速慢行"],"a":0,"e":"交通部官方標準答案為「快速通過」，建議搭配道路情境加深印象！"},{"id":"m_693","v":"scooter","c":"rules","src":"機車筆試 #693","q":"機車行駛一般道路時，除擬超越同一車道前車外，後車與前車之間應保持多少距離？","o":["隨時可以煞停","1 個車身","2 個車身"],"a":0,"e":"交通部官方標準答案為「隨時可以煞停」，建議搭配道路情境加深印象！"},{"id":"m_694","v":"scooter","c":"rules","src":"機車筆試 #694","q":"騎乘機車行經路邊攤販、招牌、大型障礙物或停放之汽車時，應","o":["減速慢行","保持適當距離","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_695","v":"scooter","c":"rules","src":"機車筆試 #695","q":"騎乘機車至山區道路發現山壁已有落石","o":["停止前進或改道","機車體積小、機動性高，可以閃避前進","戴全罩式安全帽者可繼續前進"],"a":0,"e":"交通部官方標準答案為「停止前進或改道」，建議搭配道路情境加深印象！"},{"id":"m_696","v":"scooter","c":"rules","src":"機車筆試 #696","q":"駕駛人在高速行駛狀況下，生理上對於緊急事件之處理","o":["反應較平常遲鈍，應變能力減退","和平常狀況相同","較平常狀況，應變能力加強"],"a":0,"e":"交通部官方標準答案為「反應較平常遲鈍，應變能力減退」，建議搭配道路情境加深印象！"},{"id":"m_697","v":"scooter","c":"rules","src":"機車筆試 #697","q":"在深夜郊區道路上空曠無車，騎乘機車","o":["可以超速行車","仍應按照速限行駛","在安全限度內稍微超速行駛，但不宜太快"],"a":1,"e":"交通部官方標準答案為「仍應按照速限行駛」，建議搭配道路情境加深印象！"},{"id":"m_698","v":"scooter","c":"rules","src":"機車筆試 #698","q":"排檔機車行進時，拉離合器拉桿：","o":["車輛會慣性滑行","車輪空滑","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"m_720","v":"scooter","c":"signs","src":"機車筆試 #720","q":"圖中黃色實線是指：","o":["行人穿越道線","禁止停車線","停止線"],"a":1,"e":"交通部官方標準答案為「禁止停車線」，建議搭配道路情境加深印象！"},{"id":"m_723","v":"scooter","c":"signs","src":"機車筆試 #723","q":"圖中白色虛線是指：","o":["枕木紋行人穿越道線","車道線","路面邊線"],"a":1,"e":"交通部官方標準答案為「車道線」，建議搭配道路情境加深印象！"},{"id":"m_724","v":"scooter","c":"signs","src":"機車筆試 #724","q":"圖中黃色雙實線是指：","o":["禁止停車線","雙向禁止超車線","路寬變更線"],"a":1,"e":"交通部官方標準答案為「雙向禁止超車線」，建議搭配道路情境加深印象！"},{"id":"m_725","v":"scooter","c":"signs","src":"機車筆試 #725","q":"圖中紅色實線是指：","o":["停止線","禁止臨時停車線","車輛停放線。"],"a":1,"e":"交通部官方標準答案為「禁止臨時停車線」，建議搭配道路情境加深印象！"},{"id":"m_726","v":"scooter","c":"signs","src":"機車筆試 #726","q":"圖中白色倒三角形標線是指：","o":["讓路線","停止線","近障礙物線"],"a":0,"e":"交通部官方標準答案為「讓路線」，建議搭配道路情境加深印象！"},{"id":"m_741","v":"scooter","c":"rules","src":"機車筆試 #741","q":"左臂向上，手掌向右微曲，表示：","o":["右轉彎","左轉彎","讓後車超車"],"a":0,"e":"交通部官方標準答案為「右轉彎」，建議搭配道路情境加深印象！"},{"id":"m_742","v":"scooter","c":"rules","src":"機車筆試 #742","q":"左臂平伸，手掌向下，表示：","o":["右轉彎","左轉彎","慢行"],"a":1,"e":"交通部官方標準答案為「左轉彎」，建議搭配道路情境加深印象！"},{"id":"m_743","v":"scooter","c":"rules","src":"機車筆試 #743","q":"左臂向下垂伸，手掌向後，表示：","o":["減速暫停","讓後車超越","倒車"],"a":0,"e":"交通部官方標準答案為「減速暫停」，建議搭配道路情境加深印象！"},{"id":"m_746","v":"scooter","c":"signs","src":"機車筆試 #746","q":"本標誌為高速公路指引標誌，用以指引：","o":["快速公路","高速公路","一般道路之車輛駛往高速公路交流道"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：一般道路之車輛駛往高速公路交流道。"},{"id":"m_750","v":"scooter","c":"rules","src":"機車筆試 #750","q":"機車行駛彎路時，關於安全駕駛之操作方式，下列敘述何者正確？","o":["應於進入彎道前充分減速，並於彎道中保持穩定速度通過","彎道中若發現車速過快，應壓低車身即可，不必減速","通過彎道期間時應持續輕含煞車，以便隨時控制車速應變突發狀況"],"a":0,"e":"交通部官方標準答案為「應於進入彎道前充分減速，並於彎道中保持穩定速度通過」，建議搭配道路情境加深印象！"},{"id":"m_751","v":"scooter","c":"rules","src":"機車筆試 #751","q":"機車行駛時應保持隨時可以煞停之安全距離，其距離判斷，下列何者正確？","o":["與前車保持適當的距離，以能隨時煞停為準","與前車保持一個輪胎之距離","與前車保持一個車身長度"],"a":0,"e":"交通部官方標準答案為「與前車保持適當的距離，以能隨時煞停為準」，建議搭配道路情境加深印象！"},{"id":"m_752","v":"scooter","c":"signs","src":"機車筆試 #752","q":"在同向三車道的道路上，如無標誌或標線規定者，大型重型機車以外的機車如何行駛?","o":["應行駛於最外側二車道","應行駛於最內側快車道","可以隨意行駛任一車道"],"a":0,"e":"交通部官方標準答案為「應行駛於最外側二車道」，建議搭配道路情境加深印象！"},{"id":"m_753","v":"scooter","c":"rules","src":"機車筆試 #753","q":"在雙向二車道道路，對面有來車交會時，應採何種方式超車？","o":["應加速超車","不得超車","依據來車車種決定是否超車"],"a":1,"e":"交通部官方標準答案為「不得超車」，建議搭配道路情境加深印象！"},{"id":"m_754","v":"scooter","c":"rules","src":"機車筆試 #754","q":"於設有行車分向線之雙向二車道超車時，滯留對向車道時間與肇事危險機率是否有關？","o":["無關","滯留時間越久，肇事危險的機率越大","滯留時間越久，肇事危險的機率越小"],"a":1,"e":"交通部官方標準答案為「滯留時間越久，肇事危險的機率越大」，建議搭配道路情境加深印象！"},{"id":"m_755","v":"scooter","c":"rules","src":"機車筆試 #755","q":"在平坦筆直路段，雖劃有雙實黃線，但遇對向車道無來車時，可否超車？","o":["仍不可跨越或駛入對向車道超車","只要注意安全，仍可暫時駛入對向車道超車","可超車，但必須加速通過"],"a":0,"e":"交通部官方標準答案為「仍不可跨越或駛入對向車道超車」，建議搭配道路情境加深印象！"},{"id":"m_756","v":"scooter","c":"rules","src":"機車筆試 #756","q":"後車跟隨前車行駛時，應如何保持最小安全跟車距離？","o":["應大於停車距離","應小於停車距離","不一定，但是與停車距離無關"],"a":0,"e":"交通部官方標準答案為「應大於停車距離」，建議搭配道路情境加深印象！"},{"id":"m_757","v":"scooter","c":"rules","src":"機車筆試 #757","q":"關於機車行駛時防止追撞前車之措施，下列敘述何者正確？","o":["保持適當安全跟車距離與車速是防止追撞前車最有效的措施","隨時注意前車煞車燈號變化，較保持安全距離更能有效防止追撞","機車煞車性能良好者，得縮短跟車距離以提升道路通行效率"],"a":0,"e":"交通部官方標準答案為「保持適當安全跟車距離與車速是防止追撞前車最有效的措施」，建議搭配道路情境加深印象！"},{"id":"m_758","v":"scooter","c":"rules","src":"機車筆試 #758","q":"機車駕駛人行進間應隨時注意後照鏡(例如每隔 5 秒)，且不得長時間(例如超過 2 秒)盯住前方或單一目標。此敘述：","o":["正確","錯誤","只需看左後鏡即可"],"a":0,"e":"交通部官方標準答案為「正確」，建議搭配道路情境加深印象！"},{"id":"m_759","v":"scooter","c":"signs","src":"機車筆試 #759","q":"機車行駛於劃有分向限制線(雙黃實線)之路段，關於跨越該標線之規定，下列敘述何者正確？","o":["分向限制線禁止車輛跨越，不得駛入對向車道","確認對向車道無來車且安全無虞時，得暫時跨越進行超車","前方同向車輛行駛緩慢或暫停時，得跨越至對向車道繞行通過"],"a":0,"e":"交通部官方標準答案為「分向限制線禁止車輛跨越，不得駛入對向車道」，建議搭配道路情境加深印象！"},{"id":"m_760","v":"scooter","c":"rules","src":"機車筆試 #760","q":"機車在行駛中遇有障礙物時，應與障礙物保持最少的橫向安全距離間隔？","o":["30 公分","40 公分","50 公分"],"a":2,"e":"交通部官方標準答案為「50 公分」，建議搭配道路情境加深印象！"},{"id":"m_761","v":"scooter","c":"rules","src":"機車筆試 #761","q":"機車行駛於劃設行車分向線之雙向道路，關於行駛位置之敘述，下列何者正確？","o":["為便利後方汽車超越，機車應盡量靠車道右側路緣行駛","機車應保持於所行駛車道之中央位置行駛","機車車身較窄，可於同一車道內左右變換位置以保持靈活"],"a":1,"e":"交通部官方標準答案為「機車應保持於所行駛車道之中央位置行駛」，建議搭配道路情境加深印象！"},{"id":"m_762","v":"scooter","c":"rules","src":"機車筆試 #762","q":"機車行駛於已劃分快慢車道之道路，應在","o":["只能在慢車道行駛","最外側快車道及慢車道行駛","所有快車道及慢車道都可以行駛"],"a":1,"e":"交通部官方標準答案為「最外側快車道及慢車道行駛」，建議搭配道路情境加深印象！"},{"id":"m_763","v":"scooter","c":"signs","src":"機車筆試 #763","q":"未設立標誌或標線規定機車行駛車道時，普通重型機車不得行駛於以下哪一個車道？","o":["最外側車道(由外側算起)","第二車道(由外側算起)","最內側車道"],"a":2,"e":"交通部官方標準答案為「最內側車道」，建議搭配道路情境加深印象！"},{"id":"m_764","v":"scooter","c":"rules","src":"機車筆試 #764","q":"行駛於未劃設分向限制線或行車分向線之道路，與對向來車交會時，下列何種駕駛行為正確？","o":["道路寬度足夠兩車通行時，得維持原速通過以保持車流順暢","無論道路寬度或路況條件，均應減速慢行","若對向來車已減速禮讓，本車得維持原速優先通過"],"a":1,"e":"交通部官方標準答案為「無論道路寬度或路況條件，均應減速慢行」，建議搭配道路情境加深印象！"},{"id":"m_765","v":"scooter","c":"rules","src":"機車筆試 #765","q":"跟隨前車行駛時，前後兩車之距離應如何保持？","o":["應保持固定一個車身距離","應保持隨時可煞停之安全距離","緊跟前車以免被其他車輛超越"],"a":1,"e":"交通部官方標準答案為「應保持隨時可煞停之安全距離」，建議搭配道路情境加深印象！"},{"id":"m_766","v":"scooter","c":"rules","src":"機車筆試 #766","q":"欲超越前車時，下列駕駛行為何者正確？","o":["應由右方加速超車","應由左方超車","左右方皆可超車"],"a":1,"e":"交通部官方標準答案為「應由左方超車」，建議搭配道路情境加深印象！"},{"id":"m_767","v":"scooter","c":"rules","src":"機車筆試 #767","q":"車輛與對向車輛交會時，相互之間應離多少距離較為安全？","o":["30 公分以上","50 公分以上","緊貼邊緣即可"],"a":1,"e":"交通部官方標準答案為「50 公分以上」，建議搭配道路情境加深印象！"},{"id":"m_768","v":"scooter","c":"rules","src":"機車筆試 #768","q":"機車行駛時，與左右相鄰車輛之間應保持多少公分以上間隔？","o":["20 公分","30 公分","50 公分"],"a":2,"e":"交通部官方標準答案為「50 公分」，建議搭配道路情境加深印象！"},{"id":"m_769","v":"scooter","c":"signs","src":"機車筆試 #769","q":"關於分向限制線(雙黃實線)之交通規範，下列敘述何者錯誤？","o":["車輛不得跨越雙黃實線超車","車輛不得於雙黃實線路段迴轉","對向車道淨空無來車時，得暫時跨越雙黃實線行駛"],"a":2,"e":"交通部官方標準答案為「對向車道淨空無來車時，得暫時跨越雙黃實線行駛」，建議搭配道路情境加深印象！"},{"id":"m_770","v":"scooter","c":"signs","src":"機車筆試 #770","q":"機車行駛於劃設雙黃實線之雙向二車道公路，關於超車之規定，下列敘述何者正確？","o":["前車速度明顯低於速限且妨礙交通時，得跨越雙黃實線超車","確認對向車道淨空且能於安全距離內完成時，得暫時跨越雙黃實線超車","雙黃實線路段禁止超車，不得跨越或駛入對向車道超車"],"a":2,"e":"交通部官方標準答案為「雙黃實線路段禁止超車，不得跨越或駛入對向車道超車」，建議搭配道路情境加深印象！"},{"id":"m_771","v":"scooter","c":"signs","src":"機車筆試 #771","q":"在道路上劃設有黃色虛線，欲超越前車應？","o":["由前方車輛左側超越","由前方車輛右側超越","視情況而由左側或右側超越"],"a":0,"e":"交通部官方標準答案為「由前方車輛左側超越」，建議搭配道路情境加深印象！"},{"id":"m_772","v":"scooter","c":"rules","src":"機車筆試 #772","q":"避免碰撞發生的準則，下列何者適當？","o":["不論車速多少，與前車均保持 1 個車身距離","與前車應保持安全跟車距離","與前車保持速度一致"],"a":1,"e":"交通部官方標準答案為「與前車應保持安全跟車距離」，建議搭配道路情境加深印象！"},{"id":"m_773","v":"scooter","c":"hazard","src":"機車筆試 #773","q":"關於行車安全距離與變換車道之觀念，下列敘述何者正確？","o":["跟車過近、任意變換車道及搶道轉彎皆為常見肇事主因，駕駛人應隨時保持安全距離並避免任意變換車道","保持安全距離主要適用於高速公路及快速道路，一般市區道路因車速較慢，可縮短跟車距離以維持車流順暢","駕駛技術純熟者可依經驗判斷適當跟車距離，不受安全距離規範之限制"],"a":0,"e":"交通部官方標準答案為「跟車過近、任意變換車道及搶道轉彎皆為常見肇事主因，駕駛人應隨時保持安全距離並避免任意變換車道」，建議搭配道路情境加深印象！"},{"id":"m_774","v":"scooter","c":"rules","src":"機車筆試 #774","q":"騎乘機車行駛時，應與路邊停放之車輛保持多少安全間隔，以避免突發狀況(如車門開啟)？","o":["保持隨時可煞停的距離","至少 1 公尺(約 1 個車門)以上","50 公分以上"],"a":1,"e":"交通部官方標準答案為「至少 1 公尺(約 1 個車門)以上」，建議搭配道路情境加深印象！"},{"id":"m_775","v":"scooter","c":"rules","src":"機車筆試 #775","q":"機車駕駛人行經交叉路口、彎道或遇有視線不良之處時，應如何行駛？","o":["應減速慢行，並隨時注意路況與左右來車，確保行車安全","應加速通過，避免在路口或彎道處逗留","只要保持原速，專注於前方視野，不必注意兩側動態"],"a":0,"e":"交通部官方標準答案為「應減速慢行，並隨時注意路況與左右來車，確保行車安全」，建議搭配道路情境加深印象！"},{"id":"m_776","v":"scooter","c":"rules","src":"機車筆試 #776","q":"機車在未劃設車道線、行車分向線或分向限制線的道路上，行車時速應為多少？","o":["不得超過 30 公里","不得超過 40 公里","不得超過 50 公里"],"a":0,"e":"交通部官方標準答案為「不得超過 30 公里」，建議搭配道路情境加深印象！"},{"id":"m_777","v":"scooter","c":"rules","src":"機車筆試 #777","q":"機車行駛於「已劃分快慢車道分隔線」之道路，行駛於慢車道，在未設有道路速限路段，此時最高行車時速限制為何？","o":["不得超過 30 公里","不得超過 40 公里","不得超過 50 公里"],"a":1,"e":"交通部官方標準答案為「不得超過 40 公里」，建議搭配道路情境加深印象！"},{"id":"m_778","v":"scooter","c":"signs","src":"機車筆試 #778","q":"機車行駛於未設有速限標誌或標線之一般道路時，其最高行車時速為多少？","o":["不得超過 40 公里","不得超過 50 公里","不得超過 60 公里正確使用燈光(頭燈、霧燈、方向燈)"],"a":1,"e":"交通部官方標準答案為「不得超過 50 公里」，建議搭配道路情境加深印象！"},{"id":"m_779","v":"scooter","c":"hazard","src":"機車筆試 #779","q":"夜間行駛，應使用燈光，如市區照明清楚時，","o":["戴有色眼鏡","使用遠光燈","使用近光燈"],"a":2,"e":"交通部官方標準答案為「使用近光燈」，建議搭配道路情境加深印象！"},{"id":"m_780","v":"scooter","c":"hazard","src":"機車筆試 #780","q":"變換車道時，為預防因自己的駕駛死角而發生危險，應","o":["提前顯示方向燈，觀看照後鏡並擺頭察看","緊盯前方注意路況","與前方車輛保持安全距離"],"a":0,"e":"交通部官方標準答案為「提前顯示方向燈，觀看照後鏡並擺頭察看」，建議搭配道路情境加深印象！"},{"id":"m_781","v":"scooter","c":"hazard","src":"機車筆試 #781","q":"夜間行車遙見對向有來車時應：","o":["使用遠光燈及大鳴喇叭警告來車，並加速前進","立即就地停車，並熄滅全部燈光，以待來車通過","使用近光燈，並減速交會"],"a":2,"e":"交通部官方標準答案為「使用近光燈，並減速交會」，建議搭配道路情境加深印象！"},{"id":"m_782","v":"scooter","c":"hazard","src":"機車筆試 #782","q":"夜間跟隨他車行駛之車輛：","o":["用近光燈","用遠光燈","不必開燈"],"a":0,"e":"交通部官方標準答案為「用近光燈」，建議搭配道路情境加深印象！"},{"id":"m_783","v":"scooter","c":"rules","src":"機車筆試 #783","q":"機車在隧道內行駛時：","o":["不得開燈","應開燈快行","應開燈慢行"],"a":2,"e":"交通部官方標準答案為「應開燈慢行」，建議搭配道路情境加深印象！"},{"id":"m_784","v":"scooter","c":"signs","src":"機車筆試 #784","q":"在紅燈亮時，行人穿越道上無人穿越，且交叉路口車輛不擁擠時:","o":["可以向前行駛","可以右轉行駛","禁止行駛"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：禁止行駛。"},{"id":"m_786","v":"scooter","c":"hazard","src":"機車筆試 #786","q":"機車夜間在照明清楚之市區行駛","o":["使用近光燈","可用遠光燈","可以關燈"],"a":0,"e":"交通部官方標準答案為「使用近光燈」，建議搭配道路情境加深印象！"},{"id":"m_787","v":"scooter","c":"rules","src":"機車筆試 #787","q":"下列何者並非機車行駛時應開亮頭燈之情形？","o":["夜間或行經隧道","遇濃霧、雨、雪、天色昏暗或視線不清時","行經市區道路"],"a":2,"e":"交通部官方標準答案為「行經市區道路」，建議搭配道路情境加深印象！"},{"id":"m_789","v":"scooter","c":"rules","src":"機車筆試 #789","q":"使用燈光規定下列何者不正確？","o":["夜間應開亮頭燈","行經隧道、調撥車道應開亮頭燈","天色昏暗或視線不清時，得使用霧燈"],"a":2,"e":"交通部官方標準答案為「天色昏暗或視線不清時，得使用霧燈」，建議搭配道路情境加深印象！"},{"id":"m_790","v":"scooter","c":"hazard","src":"機車筆試 #790","q":"夜間行車交會，來車不變換近光燈時應如何處置?","o":["以眼還眼，也用遠光燈報復","不和對方一般見識，以近光燈減速行駛","按喇叭警告"],"a":1,"e":"交通部官方標準答案為「不和對方一般見識，以近光燈減速行駛」，建議搭配道路情境加深印象！"},{"id":"m_791","v":"scooter","c":"signs","src":"機車筆試 #791","q":"機車行駛於最外側車道要進入待轉區時，方向燈的使用方式何者正確？","o":["需打右轉方向燈","需打左轉方向燈","無須打方向燈"],"a":2,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：無須打方向燈。"},{"id":"m_793","v":"scooter","c":"rules","src":"機車筆試 #793","q":"機車駕駛人行駛至交叉路口，右轉彎之操作順序，下列何者為正確?","o":["檢查照後鏡→打方向燈→確認安全→換入外側車道、右轉車道或慢車道，駛至路口後再行右轉","打方向燈→檢查照後鏡→確認安全→換入外側車道、右轉車道或慢車道，駛至路口後再行右轉","打方向燈→換入外側車道、右轉車道或慢車道，駛至路口後再行右轉→檢查照後鏡→確認安全"],"a":1,"e":"交通部官方標準答案為「打方向燈→檢查照後鏡→確認安全→換入外側車道、右轉車道或慢車道，駛至路口後再行右轉」，建議搭配道路情境加深印象！"},{"id":"m_794","v":"scooter","c":"rules","src":"機車筆試 #794","q":"為增加車輛辨識度，機車駕駛人行駛於道路時，頭燈於何時開啟？","o":["僅在夜間、隧道或視線不良時應開啟","僅行經郊區或山區道路時應開啟","全日均可開啟(白天可開啟頭燈或日間行車燈)"],"a":2,"e":"交通部官方標準答案為「全日均可開啟(白天可開啟頭燈或日間行車燈)」，建議搭配道路情境加深印象！"},{"id":"m_795","v":"scooter","c":"hazard","src":"機車筆試 #795","q":"雖然是白天，有濃霧時，應如何使用燈號？","o":["僅需開霧燈","應開啟頭燈及霧燈","僅需開頭燈"],"a":1,"e":"交通部官方標準答案為「應開啟頭燈及霧燈」，建議搭配道路情境加深印象！"},{"id":"m_796","v":"scooter","c":"hazard","src":"機車筆試 #796","q":"為免對向車輛駕駛人目眩，夜間會車時，機車駕駛人應如何使用燈光？","o":["使用近光燈","使用遠光燈","交互使用遠光燈和近光燈"],"a":0,"e":"交通部官方標準答案為「使用近光燈」，建議搭配道路情境加深印象！"},{"id":"m_797","v":"scooter","c":"hazard","src":"機車筆試 #797","q":"機車夜間跟車行駛於照明不足之道路時，關於燈光使用方式，下列敘述何者正確？","o":["應開啟頭燈並使用近光燈，以利辨識前方路況並避免影響前車駕駛人視線","應開啟遠光燈以獲得較遠照明範圍，確保充分掌握前方道路狀況","跟隨前車行駛時可借助前車燈光照明，僅需開啟定位燈標示車輛位置即可"],"a":0,"e":"交通部官方標準答案為「應開啟頭燈並使用近光燈，以利辨識前方路況並避免影響前車駕駛人視線」，建議搭配道路情境加深印象！"},{"id":"m_798","v":"scooter","c":"hazard","src":"機車筆試 #798","q":"機車於夜間或視線不清之路段臨時停車時，關於燈光顯示之規定，下列敘述何者正確？","o":["停放於路燈照明範圍內或有反光設施處，得免開啟停車燈光","應顯示停車燈光或反光標示，以利其他用路人辨識","已放置車輛故障標誌或反光三角牌者，得免開啟停車燈光"],"a":1,"e":"交通部官方標準答案為「應顯示停車燈光或反光標示，以利其他用路人辨識」，建議搭配道路情境加深印象！"},{"id":"m_799","v":"scooter","c":"hazard","src":"機車筆試 #799","q":"依道路交通安全規則，除夜間外，車輛行經下列何種情況時應開啟頭燈？","o":["僅於無照明設施之隧道或涵洞時須開啟頭燈，有照明設施者得免開燈","行經隧道、涵洞、調撥車道或遇濃霧、大雨致視線不清時，應開啟頭燈","行經設有完善照明之地下道時，因環境亮度充足，得免開啟頭燈"],"a":1,"e":"交通部官方標準答案為「行經隧道、涵洞、調撥車道或遇濃霧、大雨致視線不清時，應開啟頭燈」，建議搭配道路情境加深印象！"},{"id":"m_800","v":"scooter","c":"rules","src":"機車筆試 #800","q":"機車駕駛人，警員現場攔查舉發不依規定使用燈光者，將會有何種處罰？","o":["僅處以罰鍰","處以罰鍰加記違規點數","吊扣駕駛執照"],"a":1,"e":"交通部官方標準答案為「處以罰鍰加記違規點數」，建議搭配道路情境加深印象！"},{"id":"m_801","v":"scooter","c":"hazard","src":"機車筆試 #801","q":"機車於路邊停車起駛時，駕駛人應如何處置？","o":["因速度慢，不須顯示方向燈","應顯示方向燈，並注意前後左右來車，確認安全後始得起駛","應顯示方向燈即可起駛"],"a":1,"e":"交通部官方標準答案為「應顯示方向燈，並注意前後左右來車，確認安全後始得起駛」，建議搭配道路情境加深印象！"},{"id":"m_802","v":"scooter","c":"hazard","src":"機車筆試 #802","q":"夜間騎乘機車，下列何種行為最能提高行車安全？","o":["開啟遠光燈以獲得最佳照明","穿著淺色或反光衣物，並確認車燈及反光裝置功能正常","夜間車少，可加快車速以縮短行駛時間"],"a":1,"e":"交通部官方標準答案為「穿著淺色或反光衣物，並確認車燈及反光裝置功能正常」，建議搭配道路情境加深印象！"},{"id":"m_803","v":"scooter","c":"rules","src":"機車筆試 #803","q":"電動機車起步時，駕駛人應特別注意下列何項特性？","o":["起步加速較慢，需多催油門","扭力輸出直接快速，應謹慎控制電門","需預熱引擎後才能起步"],"a":1,"e":"交通部官方標準答案為「扭力輸出直接快速，應謹慎控制電門」，建議搭配道路情境加深印象！"},{"id":"m_804","v":"scooter","c":"rules","src":"機車筆試 #804","q":"騎乘電動機車行經住宅區巷弄時，下列何種做法最為適當？","o":["因車輛安靜，可快速通過以減少干擾","應減速慢行並提高警覺，因行人可能未察覺車輛接近","持續按喇叭提醒行人注意"],"a":1,"e":"交通部官方標準答案為「應減速慢行並提高警覺，因行人可能未察覺車輛接近」，建議搭配道路情境加深印象！"},{"id":"m_805","v":"scooter","c":"rules","src":"機車筆試 #805","q":"根據國際(OECD)研究，當撞擊速度從時速 30 公里提高到時速 50 公里時，機車騎士死亡的機率變化為何？","o":["從 10％增加至約 40％。","從 10％大幅增加至約 80％。","從 30％增加至約 60％"],"a":1,"e":"交通部官方標準答案為「從 10％大幅增加至約 80％。」，建議搭配道路情境加深印象！"},{"id":"m_806","v":"scooter","c":"rules","src":"機車筆試 #806","q":"根據國際(OECD)研究，當平均行車速度增加時，下列敘述何者正確？","o":["受傷事故與死亡事故增加幅度大致相同。","死亡事故增加幅度遠大於受傷事故增加幅度。","只要未超過速限，事故風險不會明顯改變"],"a":1,"e":"交通部官方標準答案為「死亡事故增加幅度遠大於受傷事故增加幅度。」，建議搭配道路情境加深印象！"},{"id":"m_807","v":"scooter","c":"rules","src":"機車筆試 #807","q":"燃油機車出廠滿幾年起，每年要前往經環保局認可委託的定檢站，執行排氣定期檢驗？","o":["1 年","3 年","5 年"],"a":2,"e":"交通部官方標準答案為「5 年」，建議搭配道路情境加深印象！"},{"id":"m_808","v":"scooter","c":"rules","src":"機車筆試 #808","q":"關於燃油機車的排氣定期檢驗期限，下列敘述何者正確？","o":["行車執照原發照月份前後 1 個月","行車執照原發照月份前後 2 個月","行車執照原發照月份前後 3 個月"],"a":0,"e":"交通部官方標準答案為「行車執照原發照月份前後 1 個月」，建議搭配道路情境加深印象！"},{"id":"mh_001","v":"scooter","c":"hazard","src":"機車危感 #001","q":"身為騎士的您，當左側車輛顯示方向燈欲變換車道或轉彎時，應如何行駛較為安全？","o":["注意相鄰車輛狀況，預作煞車或減速的準備。","按鳴喇叭，促使對方避讓，讓自己前進。","只要自己安全無虞，不用理會其他的用路人"],"a":0,"e":"交通部官方標準答案為「注意相鄰車輛狀況，預作煞車或減速的準備。」，建議搭配道路情境加深印象！"},{"id":"mh_002","v":"scooter","c":"hazard","src":"機車危感 #002","q":"身為騎士的您，行經號誌化路口，當對向有左轉車輛時，應如何行駛較為安全？","o":["只要注意路口紅綠燈號，綠燈亮起就代表可以通行，無須注意周遭車輛。","隨時注意周遭車輛，感知對向車輛可能未依規定轉彎，須預作準備。","對向車輛轉彎未依規定顯示方向燈，所以我車要加速通過路口"],"a":1,"e":"交通部官方標準答案為「隨時注意周遭車輛，感知對向車輛可能未依規定轉彎，須預作準備。」，建議搭配道路情境加深印象！"},{"id":"mh_003","v":"scooter","c":"hazard","src":"機車危感 #003","q":"身為騎士的您，在路口有視線遮蔽之橫向道路有車輛突然駛出時，應如何行駛較為安全？","o":["騎乘機車時，除注意車前狀況外，也應留意橫向道路車輛的動態。","為了阻止對方車輛違規，所以我車要搶先前進，使對方讓道。","遇到突然駛出的車輛，要立刻緊急煞車停止，才是安全行為"],"a":0,"e":"交通部官方標準答案為「騎乘機車時，除注意車前狀況外，也應留意橫向道路車輛的動態。」，建議搭配道路情境加深印象！"},{"id":"mh_004","v":"scooter","c":"hazard","src":"機車危感 #004","q":"身為騎士的您，看到前方道路右側路外停車場出入口有車輛駛出時，應如何行駛較為安全？","o":["駕車為了安全，眼睛只能直視前方，不需要注意左右方向道路情況。","駕車除了注意前方狀況外，也要注意周圍車輛是否會突然駛出。","只要自己安全無虞，看到其他車輛從路旁駛出亦無須理會"],"a":1,"e":"交通部官方標準答案為「駕車除了注意前方狀況外，也要注意周圍車輛是否會突然駛出。」，建議搭配道路情境加深印象！"},{"id":"mh_005","v":"scooter","c":"hazard","src":"機車危感 #005","q":"身為騎士的您，看到前方左側車道車輛突然往右變換車道時，應如何行駛較為安全？","o":["騎乘機車時，除注意車前狀況外，也應留意左右車道車輛的動態。","由於所有的用路人都會遵守交通規則，所以我們不須隨時保持警覺。","只要自己安全無虞，看到其他車輛從路旁突然衝出都無須理會"],"a":0,"e":"交通部官方標準答案為「騎乘機車時，除注意車前狀況外，也應留意左右車道車輛的動態。」，建議搭配道路情境加深印象！"},{"id":"mh_006","v":"scooter","c":"hazard","src":"機車危感 #006","q":"身為騎士的您，看到前方非號誌路口右方有車輛突然駛出時，應如何行駛較為安全？","o":["雖然自己是行駛在幹道上，但還是要隨時注意支道車輛動態。","行經非號誌路口時，要看雙方道路大小來判斷是否需要停車再開。","行經非號誌路口時，如果對方車輛是左方車，就可加速通過"],"a":0,"e":"交通部官方標準答案為「雖然自己是行駛在幹道上，但還是要隨時注意支道車輛動態。」，建議搭配道路情境加深印象！"},{"id":"mh_008","v":"scooter","c":"hazard","src":"機車危感 #008","q":"身為騎士的您，看到前方行人從暗處行經行人穿越道時，應如何行駛較為妥適？","o":["機車行近行人穿越道或轉彎時，均應停讓行人優先通行。","因為我車行向是綠燈，可按鳴喇叭，促使行人避讓我車前進。","由於行人是不依號誌穿越行人穿越道，所以我不用禮讓他"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：機車行近行人穿越道或轉彎時，均應停讓行人優先通行。。"},{"id":"mh_009","v":"scooter","c":"hazard","src":"機車危感 #009","q":"身為騎士的您，當遇到有車輛跨越分向限制線逆向超車時，應如何行駛較為安全？","o":["以安全駕駛而言，看到後應該立即煞車，不用理會後方來車。","以防禦駕駛而言，應預想對向車輛可能跨越中心線，隨時注意。","以預防肇事而言，過彎時要按鳴喇叭，讓對向車道注意我車"],"a":1,"e":"交通部官方標準答案為「以防禦駕駛而言，應預想對向車輛可能跨越中心線，隨時注意。」，建議搭配道路情境加深印象！"},{"id":"mh_011","v":"scooter","c":"hazard","src":"機車危感 #011","q":"身為騎士的您，當發現路旁有車輛使用方向燈欲進入我車行進車道時，應如何行駛較為妥適？","o":["減速慢行，觀察旁邊車輛動向，並做隨時停車之準備。","按鳴喇叭，示警對方車輛立即避讓，以便讓我車通過。","只要專心注意前方有無來車即可，不需要禮讓該車通過"],"a":0,"e":"交通部官方標準答案為「減速慢行，觀察旁邊車輛動向，並做隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_012","v":"scooter","c":"hazard","src":"機車危感 #012","q":"身為騎士的您，當發現前方道路放置有車輛故障標誌時，應如何行駛較為妥適？","o":["不用管其他用路人行為，我車繼續往前加速繞過行進即可。","減速慢行，認知前方可能有故障車輛或事故現場，避免追撞。","為了避免惹禍上身，趕快變換車道繞開，並加速離開現場"],"a":1,"e":"交通部官方標準答案為「減速慢行，認知前方可能有故障車輛或事故現場，避免追撞。」，建議搭配道路情境加深印象！"},{"id":"mh_013","v":"scooter","c":"hazard","src":"機車危感 #013","q":"身為騎士的您，當發現前方有球、小孩、行人或其他異物侵入車道時，應如何行駛較為妥適？？","o":["應鬆開油門減速慢行，並預做隨時停車之準備。","按鳴喇叭，遏阻可能追球的小孩或行人撞上我車。","只是一顆球或其他異物侵入車道，完全無須理會"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應鬆開油門減速慢行，並預做隨時停車之準備。。"},{"id":"mh_014","v":"scooter","c":"hazard","src":"機車危感 #014","q":"身為騎士的您，當現場視線不佳或視線昏暗情況下，發現右方有路邊停車，且右側機車為閃避該車而變換行向通過我車前方時，應如何行駛較為安全？","o":["直接煞車，且不用考慮就往左變換行向，以閃避該機車及路邊停車。","應減速慢行，擺頭確認左方無來車，顯示方向燈往左變換車道。","直接緊急變換車道，並按鳴喇叭，以避免自己被該機車撞到"],"a":1,"e":"交通部官方標準答案為「應減速慢行，擺頭確認左方無來車，顯示方向燈往左變換車道。」，建議搭配道路情境加深印象！"},{"id":"mh_015","v":"scooter","c":"hazard","src":"機車危感 #015","q":"身為騎士的您，當進入、離開涵洞或隧道時，因光線強度的急遽變化容易造成眩光，應如何行駛較為安全？","o":["進出涵洞或隧道時，應該要開啟車輛頭燈，減速拉大安全距離，並做隨時停車之準備。","光線強度的急遽變化，對於騎士眼睛是沒有影響的，因此可以立刻變換車道或超車。","光線強度的急遽變化，會讓騎士眼睛不舒服，因此要立刻在路邊緊急煞車暫停一下"],"a":0,"e":"交通部官方標準答案為「進出涵洞或隧道時，應該要開啟車輛頭燈，減速拉大安全距離，並做隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_016","v":"scooter","c":"hazard","src":"機車危感 #016","q":"身為騎士的您，如遇車輛由道路右方車道匯入時，應如何行駛較為安全？","o":["行經無號誌路口或交岔路段時，應注意周遭車輛動態，避免事故的發生。","因光線強弱不會影響騎士眼睛視力，所以不用注意周圍車輛動態。","按鳴喇叭，示警對方車輛立即避讓，以便讓我車通過"],"a":0,"e":"交通部官方標準答案為「行經無號誌路口或交岔路段時，應注意周遭車輛動態，避免事故的發生。」，建議搭配道路情境加深印象！"},{"id":"mh_017","v":"scooter","c":"hazard","src":"機車危感 #017","q":"身為騎士的您，遇到公車停靠路邊公車站時，應如何行駛較安全?","o":["減速後先顯示右方向燈，察看右方及後方有無來車後從公車右側超車。","減速後在公車後方安全距離停等，待公車起步後保持安全距離再行駛。","緊靠公車後方停等，並按鳴喇叭，請公車盡快前行並緊靠公車行駛"],"a":1,"e":"交通部官方標準答案為「減速後在公車後方安全距離停等，待公車起步後保持安全距離再行駛。」，建議搭配道路情境加深印象！"},{"id":"mh_019","v":"scooter","c":"hazard","src":"機車危感 #019","q":"身為騎士的您，於巷弄中應如何行駛較安全?","o":["依速限規定行駛，不須理會周遭車輛與行人之動向。","維持原速度行駛，按鳴喇叭提醒周邊行人有機車行駛，使其自行避讓。","依速限規定行駛，並預判周邊人車接下來可能的動向，避免反應不及發生危險"],"a":2,"e":"交通部官方標準答案為「依速限規定行駛，並預判周邊人車接下來可能的動向，避免反應不及發生危險」，建議搭配道路情境加深印象！"},{"id":"mh_020","v":"scooter","c":"hazard","src":"機車危感 #020","q":"身為騎士的您，行駛於巷弄中察覺有行人進入車道時，應如何行駛較安全?","o":["先減速，繞過行人後駛離。","先減速，按鳴喇叭提醒行人避讓。","先減速並停等，禮讓行人先行"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：先減速並停等，禮讓行人先行。"},{"id":"mh_023","v":"scooter","c":"hazard","src":"機車危感 #023","q":"身為騎士的您，如遇行人在公車後方隨意穿越馬路，應如何行駛較安全?","o":["減速慢行，按鳴喇叭，使行人避讓。","減速慢行，並注意行人動態。","減速慢行，行人違規所以無須禮讓"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，並注意行人動態。。"},{"id":"mh_024","v":"scooter","c":"hazard","src":"機車危感 #024","q":"身為騎士的您，行近路口時見前方車輛煞車燈亮起並遮蔽視線時，應如何行駛較安全?","o":["先減速，察看左右來車，確認已無來車後再通行。","緊貼左方車輛行駛作為屏障可繼續直行。","維持原車速度繼續直行"],"a":0,"e":"交通部官方標準答案為「先減速，察看左右來車，確認已無來車後再通行。」，建議搭配道路情境加深印象！"},{"id":"mh_026","v":"scooter","c":"hazard","src":"機車危感 #026","q":"身為騎士的您，當行經山區彎道時，應如何行駛較安全?","o":["為順利過彎，壓低重心加速行駛。","按鳴喇叭，提醒對向車輛避讓。","減速慢行，提前注意彎道對向車輛行駛動態，並避免緊急煞車"],"a":2,"e":"交通部官方標準答案為「減速慢行，提前注意彎道對向車輛行駛動態，並避免緊急煞車」，建議搭配道路情境加深印象！"},{"id":"mh_027","v":"scooter","c":"hazard","src":"機車危感 #027","q":"身為騎士的您，遇前方道路施工，右前方車輛突變換車道時，應如何行駛較安全?","o":["須注意前方車輛行駛動向，減速慢行以利避讓。","加速行駛超越前車，避免影響後方車流。","不須理會前方車輛行駛動向，維持原本的速度行駛即可"],"a":0,"e":"交通部官方標準答案為「須注意前方車輛行駛動向，減速慢行以利避讓。」，建議搭配道路情境加深印象！"},{"id":"mh_028","v":"scooter","c":"hazard","src":"機車危感 #028","q":"身為騎士的您，遇前方車輛倒車駛入停車格，應如何行駛較安全?","o":["按鳴喇叭，使前方車輛加速駛入停車格，以免影響後方車流。","減速後不顯示方向燈和擺頭察看左右來車，直接變換車道。","保持安全距離先行停等，待前方車輛駛入停車格後再繼續行駛"],"a":2,"e":"交通部官方標準答案為「保持安全距離先行停等，待前方車輛駛入停車格後再繼續行駛」，建議搭配道路情境加深印象！"},{"id":"mh_029","v":"scooter","c":"hazard","src":"機車危感 #029","q":"身為騎士的您，如遇見公車未顯示方向燈即變換車道並右轉，應如何行駛較安全?","o":["趁公車尚未完全變換車道及轉彎時，顯示右方向燈後，從右側超越公車後直行。","應與公車保持安全距離並減速慢行，觀察公車動態後再行駛。","察覺公車要變換車道及右轉時，顯示左方向燈後，即可從左側超車"],"a":1,"e":"交通部官方標準答案為「應與公車保持安全距離並減速慢行，觀察公車動態後再行駛。」，建議搭配道路情境加深印象！"},{"id":"mh_031","v":"scooter","c":"hazard","src":"機車危感 #031","q":"身為騎士的您，行經交岔路口時，看見機車騎士違規左轉，應如何行駛較安全?","o":["維持相同速度直接通過路口。","按鳴喇叭，示警對方避讓。","減速慢行，並做隨時停車之準備"],"a":2,"e":"交通部官方標準答案為「減速慢行，並做隨時停車之準備」，建議搭配道路情境加深印象！"},{"id":"mh_034","v":"scooter","c":"hazard","src":"機車危感 #034","q":"身為騎士的您，行駛至影片交岔路口欲左轉時，應如何行駛較安全?","o":["距交岔路口 30 公尺前顯示方向燈或手勢，確認前後及對向無來車後，無須行駛至路口中心直接左轉，避免影響後方車流。","距交岔路口 30 公尺前顯示方向燈或手勢，並減速行駛至交岔路口中心處，確認前後及對向無來車與行人後再左轉。","距交岔路口 30 公尺前顯示方向燈或手勢並減速行駛至行人穿越道，察看無來車及行人後即可左轉"],"a":1,"e":"交通部官方標準答案為「距交岔路口 30 公尺前顯示方向燈或手勢，並減速行駛至交岔路口中心處，確認前後及對向無來車與行人後再左轉。」，建議搭配道路情境加深印象！"},{"id":"mh_035","v":"scooter","c":"hazard","src":"機車危感 #035","q":"身為騎士的您，行經設有機車待轉區之路口時，應如何行駛較安全?","o":["先減速，按鳴喇叭示意機車待轉區內之機車退讓。","先減速，並注意機車待轉區內之機車。","維持原行駛速度，並繞過停等之機車，直接通過路口"],"a":1,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：先減速，並注意機車待轉區內之機車。。"},{"id":"mh_036","v":"scooter","c":"hazard","src":"機車危感 #036","q":"身為騎士的您，當行駛於彎道上，下列敘述何者為非？","o":["應有防禦駕駛的觀念，入彎前減速慢行預測接下來的道路可能有障礙物。","應加速通過，避免速度過慢遭後車撞擊。","應隨時留意對向車道車輛可能會違規跨越分向限制線"],"a":1,"e":"交通部官方標準答案為「應加速通過，避免速度過慢遭後車撞擊。」，建議搭配道路情境加深印象！"},{"id":"mh_037","v":"scooter","c":"hazard","src":"機車危感 #037","q":"身為騎士的您，遇道路施工修補，應如何因應較為妥適？","o":["減速慢行通過。","迅速靠左行駛閃避障礙物。","快速通過，避免阻塞交通"],"a":0,"e":"交通部官方標準答案為「減速慢行通過。」，建議搭配道路情境加深印象！"},{"id":"mh_038","v":"scooter","c":"hazard","src":"機車危感 #038","q":"身為騎士的您，行駛過程中接獲行動電話，應如何因應較為妥適?","o":["邊騎車邊接聽，避免漏接重要電話。","應先將手機拿起查看來電者，重要電話再接聽。","應停靠至路邊安全位置後，熄火再接聽"],"a":2,"e":"交通部官方標準答案為「應停靠至路邊安全位置後，熄火再接聽」，建議搭配道路情境加深印象！"},{"id":"mh_039","v":"scooter","c":"hazard","src":"機車危感 #039","q":"身為騎士的您，遇前車騎車接聽電話，應做何處置較適當？","o":["按鳴喇叭，示意對方注意安全。","減速慢行並隨時注意前車及左右狀況，確認安全無虞後再超車。","拿起手機跟隨拍照蒐證，向警方檢舉"],"a":1,"e":"交通部官方標準答案為「減速慢行並隨時注意前車及左右狀況，確認安全無虞後再超車。」，建議搭配道路情境加深印象！"},{"id":"mh_040","v":"scooter","c":"hazard","src":"機車危感 #040","q":"身為騎士的您，如綠燈時看到左前方汽車煞車減速，下列敘述何者為非？","o":["注意紅綠燈狀況後，便可通過路口。","可能有人、車或動物等闖入車道，我們應做隨時煞車減速之準備。","可能道路路面有異物或施工，我們應減速慢行小心留意"],"a":0,"e":"交通部官方標準答案為「注意紅綠燈狀況後，便可通過路口。」，建議搭配道路情境加深印象！"},{"id":"mh_041","v":"scooter","c":"hazard","src":"機車危感 #041","q":"身為騎士的您，行經號誌化路口時遇左前方汽車遮蔽視線，應如何行駛較為妥適？","o":["注意本車車道狀況安全後，便可直行通過。","視線可能被前車遮蔽，要留意對向來車左轉。","綠燈時，本車擁有絕對路權可以直行通過"],"a":1,"e":"交通部官方標準答案為「視線可能被前車遮蔽，要留意對向來車左轉。」，建議搭配道路情境加深印象！"},{"id":"mh_042","v":"scooter","c":"hazard","src":"機車危感 #042","q":"身為騎士的您，遇有左方機車超越本車，應如何因應較為妥適？","o":["應與前方機車保持隨時可煞停之距離。","注意前方車輛狀況後，可從左側閃避通過。","為避免碰撞，應先按鳴喇叭，示警對方避讓"],"a":0,"e":"交通部官方標準答案為「應與前方機車保持隨時可煞停之距離。」，建議搭配道路情境加深印象！"},{"id":"mh_043","v":"scooter","c":"hazard","src":"機車危感 #043","q":"身為騎士的您，在車道中看到左前方車輛煞車減速，下列敘述何者正確？","o":["注意左前方車輛動向，預作減速煞車準備。","靠右行駛加速通過，避開可能危險。","按鳴喇叭，提醒左前方車輛後，加速通過"],"a":0,"e":"交通部官方標準答案為「注意左前方車輛動向，預作減速煞車準備。」，建議搭配道路情境加深印象！"},{"id":"mh_044","v":"scooter","c":"hazard","src":"機車危感 #044","q":"身為騎士的您，遇前方車輛顯示方向燈隨即右轉，應如何因應較為妥適？","o":["向左繞行避開危險。","直行快速通過。","減速慢行，作隨時停車之準備"],"a":2,"e":"交通部官方標準答案為「減速慢行，作隨時停車之準備」，建議搭配道路情境加深印象！"},{"id":"mh_045","v":"scooter","c":"hazard","src":"機車危感 #045","q":"身為騎士的您，如遇對向車道有機車突然左轉彎駛入加油站時，應如何因應較為妥適？","o":["隨時注意對向車道車輛動向，預作煞車減速等措施。","直行車路權相較轉彎車大，應直行通過。","迅速靠左行駛，避免發生車輛碰撞"],"a":0,"e":"交通部官方標準答案為「隨時注意對向車道車輛動向，預作煞車減速等措施。」，建議搭配道路情境加深印象！"},{"id":"mh_046","v":"scooter","c":"hazard","src":"機車危感 #046","q":"身為騎士的您，行經無號誌路口，遇前方機車煞車燈亮起，應如何因應較為妥適?","o":["行經無號誌路口時，可能遇有橫向直行車，先到路口者即有優先路權。","除了注意前方車輛狀況外，橫向車輛也要注意。","遇橫向車道有來車時，左方車應讓右方車先行，故本車不必禮讓"],"a":1,"e":"交通部官方標準答案為「除了注意前方車輛狀況外，橫向車輛也要注意。」，建議搭配道路情境加深印象！"},{"id":"mh_047","v":"scooter","c":"hazard","src":"機車危感 #047","q":"身為騎士的您，行經閃光號誌路口，遇橫向車道有來車，應如何因應較為妥適?","o":["遇閃光黃燈號誌，應減速慢行，小心通過。","加快速度，直行通過。","本車行駛於閃光黃燈號誌之車道，擁有優先路權可以直行通過"],"a":0,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：遇閃光黃燈號誌，應減速慢行，小心通過。。"},{"id":"mh_048","v":"scooter","c":"hazard","src":"機車危感 #048","q":"身為騎士的您，行駛在昏暗的道路上，行經閃光號誌路口，以下騎車行為何者較為妥適?","o":["天色昏暗時，應開啟頭燈，並留意道路上是否有障礙物。","注意本車車道狀況安全後，便可直行通過。","行經路口遇橫向來車，應按鳴喇叭，使對方避讓"],"a":0,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：天色昏暗時，應開啟頭燈，並留意道路上是否有障礙物。。"},{"id":"mh_049","v":"scooter","c":"hazard","src":"機車危感 #049","q":"身為騎士的您，行經閃光號誌路口，遇前方汽車煞車燈亮起，下列敘述何者為非?","o":["遇閃光黃燈號誌，應減速慢行，小心通過。","除了注意前方狀況外，對向及橫向車輛也要注意。","同樣是直行車，左方車應暫停讓右方車先行，故我應禮讓右方車優先通行"],"a":2,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：同樣是直行車，左方車應暫停讓右方車先行，故我應禮讓右方車優先通行。"},{"id":"mh_050","v":"scooter","c":"hazard","src":"機車危感 #050","q":"身為騎士的您，行經閃光號誌路口，如遇前方汽車煞車燈亮起，應該如何因應較為妥適?","o":["本車行駛於閃光黃燈號誌之車道，擁有優先路權可以直行通過。","除了注意前方狀況外，對向及橫向車輛也要注意。","行經路口，所有車輛減速時，機車機動性強，可立即催油門搶先通過"],"a":1,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：除了注意前方狀況外，對向及橫向車輛也要注意。。"},{"id":"mh_051","v":"scooter","c":"hazard","src":"機車危感 #051","q":"身為騎士的您，遇機車未顯示方向燈即駛入本車道，應如何因應較為妥適?","o":["按鳴喇叭搶快行駛，使對方避讓。","減速慢行，並做隨時煞車之準備。","為避免碰撞，應從右側閃避通過"],"a":1,"e":"交通部官方標準答案為「減速慢行，並做隨時煞車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_052","v":"scooter","c":"hazard","src":"機車危感 #052","q":"身為騎士的您，遇右側車道汽車煞車燈亮起，應如何因應較為妥適？","o":["視線遮蔽處可能有人、車或動物等闖入車道，我們應做隨時煞車減速之準備。","可能右側汽車準備路邊停車，直行行駛通過即可。","迅速靠左行駛，避免與突然闖入車道之車輛碰撞"],"a":0,"e":"交通部官方標準答案為「視線遮蔽處可能有人、車或動物等闖入車道，我們應做隨時煞車減速之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_053","v":"scooter","c":"hazard","src":"機車危感 #053","q":"身為騎士的您，如遇影片左邊快車道車輛顯示方向燈，該如何反應？","o":["行經路口前應注意快車道車輛動態，預作減速、停車等措施。","連續按鳴喇叭，阻止快車道車輛進入。","確保自己安全無虞，就可繼續直行"],"a":0,"e":"交通部官方標準答案為「行經路口前應注意快車道車輛動態，預作減速、停車等措施。」，建議搭配道路情境加深印象！"},{"id":"mh_054","v":"scooter","c":"hazard","src":"機車危感 #054","q":"身為騎士的您，如遇見影片左邊內車道車輛顯示方向燈，下列何者反應為非？","o":["只要專心注意前方有無來車即可。","注意相鄰車輛狀況，預作煞車準備。","除注意車前狀況外，當身旁出現車輛時應留意其動向"],"a":0,"e":"交通部官方標準答案為「只要專心注意前方有無來車即可。」，建議搭配道路情境加深印象！"},{"id":"mh_055","v":"scooter","c":"hazard","src":"機車危感 #055","q":"身為騎士的您，於號誌路口起步時應注意事項，下列何者正確？","o":["只要注意紅綠燈號，綠燈亮起就代表可以通行。","看到綠燈亮起要快速通過才不會被後車按鳴喇叭催促。","綠燈亮起雖然代表可以通過，但仍應注意是否會有闖紅燈車輛"],"a":2,"e":"交通部官方標準答案為「綠燈亮起雖然代表可以通過，但仍應注意是否會有闖紅燈車輛」，建議搭配道路情境加深印象！"},{"id":"mh_056","v":"scooter","c":"hazard","src":"機車危感 #056","q":"身為騎士的您，在路口停等紅燈時，下列何者正確？","o":["可以利用停等紅燈時查看手機。","察看四周是否有新的廣告招牌。","起步前左右擺頭，留意是否有違規車輛"],"a":2,"e":"交通部官方標準答案為「起步前左右擺頭，留意是否有違規車輛」，建議搭配道路情境加深印象！"},{"id":"mh_057","v":"scooter","c":"hazard","src":"機車危感 #057","q":"身為騎士的您，行經路口遇有違規車輛，以下敘述何者正確?","o":["加快車速並連續按鳴喇叭警告違規車輛須禮讓。","行經路口時應注意其他車輛動態，預作減速、停車等措施。","加快車速緊跟著大型車才能順利通過路口"],"a":1,"e":"交通部官方標準答案為「行經路口時應注意其他車輛動態，預作減速、停車等措施。」，建議搭配道路情境加深印象！"},{"id":"mh_059","v":"scooter","c":"hazard","src":"機車危感 #059","q":"身為騎士的您，遇有機車於分向限制線缺口逆向竄出時，應採取何種動作較為妥適?","o":["按鳴喇叭警示，從右側直接加速超越。","應減速並作隨時停車之準備。","只要自己沒違規，維持等速繼續直行"],"a":1,"e":"交通部官方標準答案為「應減速並作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_060","v":"scooter","c":"hazard","src":"機車危感 #060","q":"身為騎士的您，行經路口欲左轉時，發現左後方有來車，以下敘述何者為是?","o":["轉彎時應提前顯示方向燈並注意照後鏡、轉頭察看。","只要顯示方向燈提醒其他車輛，就可以馬上轉彎。","為順利左轉彎，可以提前跨越分向限制線"],"a":0,"e":"交通部官方標準答案為「轉彎時應提前顯示方向燈並注意照後鏡、轉頭察看。」，建議搭配道路情境加深印象！"},{"id":"mh_061","v":"scooter","c":"hazard","src":"機車危感 #061","q":"身為騎士的您，左側來車違規跨越分向限制線，應如何行駛較為妥適？","o":["因對方違規，應連續按鳴喇叭，使對方避讓。","減速慢行，並做隨時停車之準備。","為了阻止對方違規，所以我要搶先前進，使對方讓道"],"a":1,"e":"交通部官方標準答案為「減速慢行，並做隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_062","v":"scooter","c":"hazard","src":"機車危感 #062","q":"身為騎士的您，當左側來車未顯示方向燈及未保持車距超車，應如何反應較為妥適？","o":["注意前方路況，乖乖行駛在我方車道就沒有危險。","車道狹小且車輛很多，要連續按鳴喇叭提醒他人提高警覺。","除了注意車前狀況，也要隨時注意照後鏡，預先做減速準備"],"a":2,"e":"交通部官方標準答案為「除了注意車前狀況，也要隨時注意照後鏡，預先做減速準備」，建議搭配道路情境加深印象！"},{"id":"mh_063","v":"scooter","c":"hazard","src":"機車危感 #063","q":"身為騎士的您，行經路口有左側來車，以下敘述何者為是?","o":["行駛於車陣中，視野死角多，應留意是否有車輛或行人從車縫中衝出。","交通壅塞時，應把握時間加速通過，才不會造成塞車。","我方有優先路權，所以要搶先前進，迫使對方讓道"],"a":0,"e":"交通部官方標準答案為「行駛於車陣中，視野死角多，應留意是否有車輛或行人從車縫中衝出。」，建議搭配道路情境加深印象！"},{"id":"mh_064","v":"scooter","c":"hazard","src":"機車危感 #064","q":"身為騎士的您，行駛中行人從車陣中竄出，應如何反應較為妥適？","o":["因行人違規穿越分向限制線，可長按鳴喇叭加速通過。","減速慢行，注意察看行人動向，作隨時停車之準備。","因行人專心講手機，未察覺道路狀況，無須禮讓"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，注意察看行人動向，作隨時停車之準備。。"},{"id":"mh_065","v":"scooter","c":"hazard","src":"機車危感 #065","q":"身為騎士的您，行駛中行人任意穿越馬路，應如何反應較為妥適？","o":["減速慢行，注意察看行人動向，作隨時停車之準備。","行人未依規定於行人穿越道過馬路，連續按鳴喇叭使其讓路。","行人穿越馬路動作緩慢，為節省時間可加速通過"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，注意察看行人動向，作隨時停車之準備。。"},{"id":"mh_066","v":"scooter","c":"hazard","src":"機車危感 #066","q":"身為騎士的您，行人下公車後任意穿越馬路，應如何反應，請選出正確的。","o":["行人未依規定於行人穿越道過馬路，連續按鳴喇叭使其讓路。","天雨路滑，為避免緊急煞車滑倒，應快速通過。","天雨路滑降低車速，並注意察看行人動向，預作停車準備"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：天雨路滑降低車速，並注意察看行人動向，預作停車準備。"},{"id":"mh_067","v":"scooter","c":"hazard","src":"機車危感 #067","q":"身為騎士的您，遇到低頭族的行人通過路口，你該如何因應？","o":["採取減速、預作停車等必要措施。","按鳴喇叭並出聲提醒。","緊急煞車嚇阻低頭族"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：採取減速、預作停車等必要措施。。"},{"id":"mh_068","v":"scooter","c":"hazard","src":"機車危感 #068","q":"身為騎士的您，遇到不依規定左轉的機車，你該如何因應？","o":["採取減速、預作停車等必要措施。","按鳴喇叭並出聲提醒。","緊急煞車嚇阻違規騎士"],"a":0,"e":"交通部官方標準答案為「採取減速、預作停車等必要措施。」，建議搭配道路情境加深印象！"},{"id":"mh_069","v":"scooter","c":"hazard","src":"機車危感 #069","q":"身為騎士的您，行駛中如遇前方大型車輛顯示方向燈時，你該如何因應？","o":["加速超車前方車輛。","車輛減速並保持安全車距。","緊急加速超車並按鳴喇叭告知"],"a":1,"e":"交通部官方標準答案為「車輛減速並保持安全車距。」，建議搭配道路情境加深印象！"},{"id":"mh_070","v":"scooter","c":"hazard","src":"機車危感 #070","q":"身為騎士的您，行駛中如遇併行車輛視線遮蔽，該如何反應？","o":["注意號誌並留意視線遮蔽處有無來車，做好防禦駕駛行為。","綠燈路權最大，加速通過以防燈號改變。","直接通過路口事故風險低"],"a":0,"e":"交通部官方標準答案為「注意號誌並留意視線遮蔽處有無來車，做好防禦駕駛行為。」，建議搭配道路情境加深印象！"},{"id":"mh_071","v":"scooter","c":"hazard","src":"機車危感 #071","q":"身為騎士的您，看到大型車右轉卻打左方向燈，應該要有什麼觀念？","o":["大型車是要右轉，單純打錯方向燈。","大型車是要左轉，只是內輪差限制需先往右靠。","方向燈誤打不可信，應以車輛偏移軌跡判斷大型車轉彎方向"],"a":1,"e":"交通部官方標準答案為「大型車是要左轉，只是內輪差限制需先往右靠。」，建議搭配道路情境加深印象！"},{"id":"mh_072","v":"scooter","c":"hazard","src":"機車危感 #072","q":"身為騎士的您，遇前方車輛故障需變換車道時，應先完成什麼動作？","o":["顯示遠光燈後變換車道。","顯示方向燈並察看照後鏡與擺頭確認交通情況，再變換車道。","按鳴喇叭並伸手示意後變換車道"],"a":1,"e":"交通部官方標準答案為「顯示方向燈並察看照後鏡與擺頭確認交通情況，再變換車道。」，建議搭配道路情境加深印象！"},{"id":"mh_073","v":"scooter","c":"hazard","src":"機車危感 #073","q":"身為騎士的您，路口左轉時遇對向來車右轉進同一車道，請問誰的路權優先？","o":["對向右轉車輛。","左轉彎車輛。","先跨越停止線進入路口之車輛優先"],"a":1,"e":"交通部官方標準答案為「左轉彎車輛。」，建議搭配道路情境加深印象！"},{"id":"mh_075","v":"scooter","c":"hazard","src":"機車危感 #075","q":"身為騎士的您遇到有車輛突然從前方岔路左轉進入您行駛之車道，應該如何反應？","o":["注意前方，繼續維持前進速度。","加速前進，在前方車輛轉入車道前超越它。","注意車前狀況並減速慢行，預作停車等必要措施"],"a":2,"e":"交通部官方標準答案為「注意車前狀況並減速慢行，預作停車等必要措施」，建議搭配道路情境加深印象！"},{"id":"mh_076","v":"scooter","c":"hazard","src":"機車危感 #076","q":"身為騎士的您遇到前方車輛違規跨越雙黃線左轉，應該如何反應？","o":["直行車路權高於轉彎車，繼續維持前進速度。","注意車前狀況並減速慢行，預作停車等必要措施。","按鳴喇叭並伸手示意後變換車道繞開"],"a":1,"e":"交通部官方標準答案為「注意車前狀況並減速慢行，預作停車等必要措施。」，建議搭配道路情境加深印象！"},{"id":"mh_077","v":"scooter","c":"hazard","src":"機車危感 #077","q":"身為騎士的您，在天色昏暗且內側車道車輛違規右轉時，您應如何反應？","o":["顯示遠光燈示意超車。","按鳴喇叭並伸手示意後變換車道超車。","注意車前狀況並減速慢行，預作停車等必要措施"],"a":2,"e":"交通部官方標準答案為「注意車前狀況並減速慢行，預作停車等必要措施」，建議搭配道路情境加深印象！"},{"id":"mh_078","v":"scooter","c":"hazard","src":"機車危感 #078","q":"身為騎士的您遇前方道路縮減路段，鄰車顯示方向燈併入時，應該如何行駛比較安全？","o":["直行車優先繼續維持前進速度即可。","注意車前狀況並減速慢行，預作停車等必要措施。","按鳴喇叭並伸手示意後變換車道繞開"],"a":1,"e":"交通部官方標準答案為「注意車前狀況並減速慢行，預作停車等必要措施。」，建議搭配道路情境加深印象！"},{"id":"mh_079","v":"scooter","c":"hazard","src":"機車危感 #079","q":"身為騎士的您，於路口遇號誌變換為綠燈，此時應該採取什麼動作較為妥適?","o":["留意橫向道路闖紅燈車輛的動態，作隨時停車之準備。","號誌已變換為綠燈，快速通過路口避免交通阻塞。","橫向道路車輛已進入路口，應按鳴喇叭 3 單響使其停讓"],"a":0,"e":"交通部官方標準答案為「留意橫向道路闖紅燈車輛的動態，作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_081","v":"scooter","c":"hazard","src":"機車危感 #081","q":"身為騎士的您，此時最可能會遇到何種危險?","o":["對向來車侵入我方車道。","後方機車未保持安全距離導致追撞。","路面標線濕滑導致車輛失去控制"],"a":0,"e":"交通部官方標準答案為「對向來車侵入我方車道。」，建議搭配道路情境加深印象！"},{"id":"mh_082","v":"scooter","c":"hazard","src":"機車危感 #082","q":"身為騎士的您，遇前方疑似有車輛準備倒車時，應該採取什麼動作較為妥適?","o":["按鳴喇叭 3 次，提醒路邊車輛後減速通過。","減速注意路邊車輛動向，作隨時停車之準備。","停車上前拍打路邊車輛警告其已侵入我方行車動線"],"a":1,"e":"交通部官方標準答案為「減速注意路邊車輛動向，作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_083","v":"scooter","c":"hazard","src":"機車危感 #083","q":"身為騎士的您，見同車道前方大貨車減速且視線不良的情況下，應採取什麼動作較為妥適?","o":["察看右照後鏡確認無來車後，由前車右側通過。","減速慢行，觀察前方車輛動向並作隨時停車之準備。","顯示左方向燈後跨越行車分向線進行超車"],"a":1,"e":"交通部官方標準答案為「減速慢行，觀察前方車輛動向並作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_084","v":"scooter","c":"hazard","src":"機車危感 #084","q":"身為騎士的您，行近路口見橫向道路有大貨車欲右轉且可能侵入我方車道，此時應該採取什麼動作較為妥適?","o":["減速慢行、顯示右側方向燈後變換至路肩行駛。","減速慢行，觀察大貨車動向並作隨時停車之準備。","按鳴喇叭 3 單響，提醒大貨車並減速慢行"],"a":1,"e":"交通部官方標準答案為「減速慢行，觀察大貨車動向並作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_085","v":"scooter","c":"hazard","src":"機車危感 #085","q":"身為騎士的您，見路邊車輛起駛，此時應採取什麼動作較為妥適？","o":["該車可能違規迴轉，應減速慢行並作隨時停車之準備。","該車起駛後將進入外側車道，與我車無關，繼續行駛即可。","該車應依序變換至我方車道並禮讓我車，因此繼續行駛即可"],"a":0,"e":"交通部官方標準答案為「該車可能違規迴轉，應減速慢行並作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_086","v":"scooter","c":"hazard","src":"機車危感 #086","q":"身為騎士的您，行駛於內側車道且前方有車輛準備左轉，此時不應該採取什麼動作?","o":["直接變換至外側車道後，加速繞過前方大貨車。","減速暫停，待前方車輛左轉完成後，再繼續前進。","顯示右方向燈並禮讓直行車先行後，變換至外側車道行駛"],"a":0,"e":"交通部官方標準答案為「直接變換至外側車道後，加速繞過前方大貨車。」，建議搭配道路情境加深印象！"},{"id":"mh_087","v":"scooter","c":"hazard","src":"機車危感 #087","q":"身為騎士的您，欲與大貨車同時進行右轉彎，此時應該採取什麼動作較為妥適?","o":["大貨車起步較慢，把握時機加速右轉即可。","勿與大貨車併行，應停讓使大貨車先行駛。","大貨車與我行駛於不同車道，可以一起右轉"],"a":1,"e":"交通部官方標準答案為「勿與大貨車併行，應停讓使大貨車先行駛。」，建議搭配道路情境加深印象！"},{"id":"mh_089","v":"scooter","c":"hazard","src":"機車危感 #089","q":"身為騎士的您，於夜間發現對向有車行駛而來，此時應採取什麼動作較為妥適?","o":["按鳴喇叭提醒汽車駕駛人應關閉遠光燈。","靠右減速慢行並作隨時停車之準備。","開啟遠光燈增加視野並減速慢行"],"a":1,"e":"交通部官方標準答案為「靠右減速慢行並作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_090","v":"scooter","c":"hazard","src":"機車危感 #090","q":"身為騎士的您，此時應採取什麼動作較為妥適?","o":["按鳴喇叭 1 單響，提醒單車騎士後方有來車並減速慢行。","按鳴喇叭 1 秒，提醒單車騎士我方將進行超車。","按鳴喇叭 3 單響，提醒單車騎士後方有來車並減速慢行"],"a":0,"e":"交通部官方標準答案為「按鳴喇叭 1 單響，提醒單車騎士後方有來車並減速慢行。」，建議搭配道路情境加深印象！"},{"id":"mh_095","v":"scooter","c":"hazard","src":"機車危感 #095","q":"身為騎士的您，騎乘機車行經單線雙向之車道，且路邊停有車輛，應如何因應較為妥適?","o":["右邊已停有車輛無法通行，故靠左直行。","減速慢行，注意是否有行人竄出或車門突然開啟。","為避免危險，直行車優先快速通過"],"a":1,"e":"交通部官方標準答案為「減速慢行，注意是否有行人竄出或車門突然開啟。」，建議搭配道路情境加深印象！"},{"id":"mh_096","v":"scooter","c":"hazard","src":"機車危感 #096","q":"身為騎士的您，發現有行人行走車道上，該如何因應較為妥適?","o":["繞過行人，繼續直行。","在車道上緊急煞車等行人通過。","減速慢行，預作閃避之準備"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，預作閃避之準備。"},{"id":"mh_097","v":"scooter","c":"hazard","src":"機車危感 #097","q":"身為騎士的您，行經匝道出入口處，行駛內側車道遇同向岔路有機車變換車道，該如何因應較為妥適?","o":["減速並預作停車之準備。","加速通過，不用禮讓。","直行車優先，不用管其他用路人行為"],"a":0,"e":"交通部官方標準答案為「減速並預作停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_098","v":"scooter","c":"hazard","src":"機車危感 #098","q":"身為騎士的您，行經橋梁路段，且左前方有小型車同行，請問此時您可能會遇到何種危險?","o":["已經靠右行駛，僅注意車前狀況即可。","突然有車輛從右方超車。","專注於前方小型車，是否會靠右行駛"],"a":0,"e":"交通部官方標準答案為「已經靠右行駛，僅注意車前狀況即可。」，建議搭配道路情境加深印象！"},{"id":"mh_099","v":"scooter","c":"hazard","src":"機車危感 #099","q":"身為騎士的您，遇有車輛從左側超車時，該如何因應較為妥適?","o":["加速行駛，阻礙其超車。","直行車優先，繼續直行。","減速讓其先行超車"],"a":2,"e":"交通部官方標準答案為「減速讓其先行超車」，建議搭配道路情境加深印象！"},{"id":"mh_100","v":"scooter","c":"hazard","src":"機車危感 #100","q":"身為騎士的您，行經鄉間蔓草叢生的單線車道時，遇有汽車會車，該如何因應較為妥適?","o":["減速慢行，靠右行駛，讓其先行。","勉強可以會車，趕快往前通行。","按鳴喇叭，使其再靠邊行駛，方便會車"],"a":0,"e":"交通部官方標準答案為「減速慢行，靠右行駛，讓其先行。」，建議搭配道路情境加深印象！"},{"id":"mh_101","v":"scooter","c":"hazard","src":"機車危感 #101","q":"身為騎士的您，如遇汽車變換車道至左前方上交流道時，該如何因應較為妥適？","o":["加速通過，不用禮讓。","減速慢行，並注意後方車輛動向。","按鳴喇叭，警告應讓直行車。 \""],"a":1,"e":"交通部官方標準答案為「減速慢行，並注意後方車輛動向。」，建議搭配道路情境加深印象！"},{"id":"mh_102","v":"scooter","c":"hazard","src":"機車危感 #102","q":"身為騎士的您，行駛於狹窄道路，見對向大型車駛近，應有什麼樣的適當行為呢？","o":["保持隨時可以減速煞停因應的空間。","按鳴喇叭，使對方避讓。","按鳴喇叭直接加速通過"],"a":0,"e":"交通部官方標準答案為「保持隨時可以減速煞停因應的空間。」，建議搭配道路情境加深印象！"},{"id":"mh_103","v":"scooter","c":"hazard","src":"機車危感 #103","q":"身為騎士的您，看到分向島缺口處有車輛顯示左側方向燈並迴轉，應有什麼樣的適當行為呢？","o":["維持原車速度繼續直行。","減速讓該車先行，避免危險發生。","按鳴喇叭無須做煞停準備"],"a":1,"e":"交通部官方標準答案為「減速讓該車先行，避免危險發生。」，建議搭配道路情境加深印象！"},{"id":"mh_104","v":"scooter","c":"hazard","src":"機車危感 #104","q":"身為騎士的您，行經路幅狹小且有違停車輛的路口時，以下敘述何者為是？","o":["無須理會其他違規車輛，繼續直行。","應預判橫向車輛轉彎會侵犯到本車的行駛空間。","違停車輛並沒有遮蔽橫向駕駛人轉彎時之視線"],"a":1,"e":"交通部官方標準答案為「應預判橫向車輛轉彎會侵犯到本車的行駛空間。」，建議搭配道路情境加深印象！"},{"id":"mh_105","v":"scooter","c":"hazard","src":"機車危感 #105","q":"身為騎士的您，發現路口有違規停車，橫向小貨車右轉時繞越路口，應有什麼樣的適當行為呢？","o":["應減速停讓。","不須減速，直接通過路口。","加速並緊鄰該車之間隙通過"],"a":0,"e":"交通部官方標準答案為「應減速停讓。」，建議搭配道路情境加深印象！"},{"id":"mh_106","v":"scooter","c":"hazard","src":"機車危感 #106","q":"身為騎士的您，看到小客車顯示右側方向燈違規變換車道，應有什麼樣的適當行為呢？","o":["按鳴喇叭，使對方避讓。","提高警覺，拉大安全距離。","直接切入右側車道，繞過前車"],"a":1,"e":"交通部官方標準答案為「提高警覺，拉大安全距離。」，建議搭配道路情境加深印象！"},{"id":"mh_107","v":"scooter","c":"hazard","src":"機車危感 #107","q":"身為騎士的您，看到路旁加油站小客車由路外駛入，應有什麼樣的適當行為呢？","o":["減速慢行，觀察前方車輛動向並做隨時停車之準備。","無須禮讓，直接變換至內側車道。","看到車輛衝出，按鳴喇叭無須做煞停準備"],"a":0,"e":"交通部官方標準答案為「減速慢行，觀察前方車輛動向並做隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_108","v":"scooter","c":"hazard","src":"機車危感 #108","q":"身為騎士的您，於綠燈時看到機車違規行駛行穿線，應有什麼樣的適當行為呢？","o":["按照燈號繼續直行。","減速慢行，並做隨時停車之準備。","按鳴喇叭即可，無須留意騎士動態"],"a":1,"e":"交通部官方標準答案為「減速慢行，並做隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"mh_109","v":"scooter","c":"hazard","src":"機車危感 #109","q":"身為騎士的您，見左前方小客車於路口綠燈時突然減速，應有什麼樣的適當行為呢？","o":["應預判視線遮蔽處可能有車輛駛出或行人衝出，保持隨時減速的準備。","只要注意前方車輛動態，不須注意兩旁物體動態。","只要自己安全無虞，無須理會其他用路人的反應"],"a":0,"e":"交通部官方標準答案為「應預判視線遮蔽處可能有車輛駛出或行人衝出，保持隨時減速的準備。」，建議搭配道路情境加深印象！"},{"id":"mh_113","v":"scooter","c":"hazard","src":"機車危感 #113","q":"身為騎士的您，基於防禦駕駛觀念，此時應採取什麼動作較為妥適?","o":["按鳴喇叭 1 單響，提醒對方應禮讓，本車減速通過即可。","轉彎車應讓直行車先行，本車減速通過即可。","減速慢行，並作隨時停車之準備"],"a":2,"e":"交通部官方標準答案為「減速慢行，並作隨時停車之準備」，建議搭配道路情境加深印象！"},{"id":"mh_115","v":"scooter","c":"hazard","src":"機車危感 #115","q":"身為騎士的您，行駛於無號誌路口，見橫向多車通過該路口，以下敘述何者正確?","o":["本車車道劃設有慢標字，屬支線道，因此本車應停讓。","左方車應讓右方車先行，因此紅色汽車應讓本車先行。","橫向路段劃設有分向限制線，屬於幹線道，因此本車應停讓"],"a":1,"e":"交通部官方標準答案為「左方車應讓右方車先行，因此紅色汽車應讓本車先行。」，建議搭配道路情境加深印象！"},{"id":"mh_117","v":"scooter","c":"hazard","src":"機車危感 #117","q":"身為騎士的您，見前車減速，此時應該採取什麼動作較為妥適?","o":["減速慢行，待對向來車淨空後，抓住適當時機由左方車道超車。","按鳴喇叭 1 單響或顯示超車燈光，待前行車表示允讓後，由右方超車。","減速慢行，觀察前行車動向及視線所及處交通情況並作隨時停車之準備"],"a":2,"e":"交通部官方標準答案為「減速慢行，觀察前行車動向及視線所及處交通情況並作隨時停車之準備」，建議搭配道路情境加深印象！"},{"id":"mh_118","v":"scooter","c":"hazard","src":"機車危感 #118","q":"身為騎士的您，欲繼續前行，除顯示左邊方向燈外，應採取什麼動作較為妥適？","o":["遵守指向線指示，立即換入內側車道行駛，避免阻礙車流。","應讓直行車道之車輛先行，確認安全後依規定換入內側車道。","待行駛至車道末端後，換入內側車道行駛，避免阻礙車流"],"a":1,"e":"交通部官方標準答案為「應讓直行車道之車輛先行，確認安全後依規定換入內側車道。」，建議搭配道路情境加深印象！"},{"id":"mh_119","v":"scooter","c":"hazard","src":"機車危感 #119","q":"身為機車騎士的您，欲超越前方自行車騎士，應該採取什麼方式較為妥適?","o":["於彎道處，見對向來車淨空後即可超車。","可利用自行車騎士右方空間，進行超車。","待行駛至劃設行車分向線路段後，才可超車"],"a":2,"e":"交通部官方標準答案為「待行駛至劃設行車分向線路段後，才可超車」，建議搭配道路情境加深印象！"},{"id":"mh_125","v":"scooter","c":"hazard","src":"機車危感 #125","q":"身為騎士的您，此時最可能遭遇何種危險?","o":["行人自右方樹蔭死角處闖入我方車動線上。","行人自左前方車前死角處進入我方車動線上。","左前方車輛突然右轉穿越我方車動線上"],"a":1,"e":"交通部官方標準答案為「行人自左前方車前死角處進入我方車動線上。」，建議搭配道路情境加深印象！"},{"id":"c_vis_guide","v":"car","c":"signs","src":"汽車筆試 #580","q":"路口內繪設的白色虛線（如圖所示），其名稱與用途為何？","o":["路口行車導引線（引導轉彎車輛循正確路徑行駛）","網狀線","槽化線"],"a":0,"e":"路口內劃設之白色虛線為「路口行車導引線」，引導轉彎車輛沿正確軌跡駛入銜接車道，並非停止線。","svgKey":"mark_guide_line"},{"id":"c_vis_waitbox","v":"car","c":"rules","src":"路口左彎待轉區規範","q":"汽車行駛於左轉專用車道，路口號誌僅亮「直行箭頭綠燈」（左轉箭頭未亮），但前方地面劃設有「左彎待轉區」（兩側白色虛線延伸與前方停止線）時，左轉車應如何行駛？","o":["可以越過第一道停止線，往前駛入左彎待轉區停等，待左轉箭頭綠燈亮起時再左轉","紅燈或直行箭頭亮起時皆可直接左轉通過路口","必須停在第一道停止線後方，絕對不可進入左彎待轉區"],"a":0,"e":"當路口劃設有「左彎待轉區」時，直行箭頭綠燈亮起即可向前駛入待轉區停在前端停止線後，等左轉箭頭綠燈亮起再左轉（紅燈時待轉區必須淨空）。","svgKey":"mark_guide_line"},{"id":"c_4","v":"car","c":"hazard","src":"汽車筆試 #4","q":"當開車進入「國道施工路段」時，下列哪一項駕駛行為最能有效預防事故發生？","o":["在施工縮減車道處加速超車。","開啟駕駛輔助系統後便放心地看手機。","提早變換至未施工車道，並保持隨時準備煞車的安全距離與專注力"],"a":2,"e":"交通部官方標準答案為「提早變換至未施工車道，並保持隨時準備煞車的安全距離與專注力」，建議搭配道路情境加深印象！"},{"id":"c_5","v":"car","c":"hazard","src":"汽車筆試 #5","q":"駕駛配備有 Level 2 等級先進駕駛輔助系統 (ADAS) 的新車行駛於國道。關於在駕駛過程中的行為與認知，下列哪一項最符合安全規範並能有效預防事故？","o":["認知到目前的系統對「靜止工程車」辨識有限制，行經施工路段時應主動介入駕駛，而非依賴系統。","系統會自動跟車與修正方向盤，可以趁機滑手機或閉目養神。","因為系統能辨識車道線，所以行駛於大雨或大霧路段時，交給電腦操作比人工駕駛更安全"],"a":0,"e":"交通部官方標準答案為「認知到目前的系統對「靜止工程車」辨識有限制，行經施工路段時應主動介入駕駛，而非依賴系統。」，建議搭配道路情境加深印象！"},{"id":"c_6","v":"car","c":"hazard","src":"汽車筆試 #6","q":"下列關於「變換車道」的行為，何者錯誤？","o":["變換車道時，應讓直行車先行，並注意安全距離。","在雙白實線上可雙邊變換車道。","顯示方向燈、轉頭察看照後鏡、檢查"],"a":1,"e":"交通部官方標準答案為「在雙白實線上可雙邊變換車道。」，建議搭配道路情境加深印象！"},{"id":"c_7","v":"car","c":"rules","src":"汽車筆試 #7","q":"駕駛人行駛至交岔路口，其行進、轉彎時，下列規定何者正確？","o":["由慢車道右轉彎時應於距交岔路口 20 至 40 公尺處，換入慢車道。","右轉彎時，應距交岔路口 50 公尺前顯示方向燈。","於外側車道右轉彎時，應距交岔路口 30 公尺前顯示方向燈"],"a":2,"e":"交通部官方標準答案為「於外側車道右轉彎時，應距交岔路口 30 公尺前顯示方向燈」，建議搭配道路情境加深印象！"},{"id":"c_8","v":"car","c":"hazard","src":"汽車筆試 #8","q":"汽車行駛中變換車道時，若未依規定全程顯示方向燈，其規定為何？","o":["不論一般道路或高速公路，均屬違規行為，應依法裁罰。","行駛於高速公路時，才屬違規行為。","只要確認後方無來車，未顯示方向燈亦不具罰責"],"a":0,"e":"交通部官方標準答案為「不論一般道路或高速公路，均屬違規行為，應依法裁罰。」，建議搭配道路情境加深印象！"},{"id":"c_9","v":"car","c":"signs","src":"汽車筆試 #9","q":"汽車在同向二車道以上之道路，除應依標誌或標線之指示行駛外，下列何種行為正確？","o":["變換車道時，應讓直行車先行並注意安全距離。","小型汽車行駛速度較慢時，應在外側車道行駛，但可任意變換車道。","執行任務中之救護車，應行駛內側車道"],"a":0,"e":"交通部官方標準答案為「變換車道時，應讓直行車先行並注意安全距離。」，建議搭配道路情境加深印象！"},{"id":"c_10","v":"car","c":"hazard","src":"汽車筆試 #10","q":"汽車駕駛人於車流中利用空隙頻繁變換車道超車，下列何者正確？","o":["屬合理駕駛行為。","未影響他人可接受。","不得任意以迫近，驟然變換車道或其他不當方式，迫使他車讓道"],"a":2,"e":"交通部官方標準答案為「不得任意以迫近，驟然變換車道或其他不當方式，迫使他車讓道」，建議搭配道路情境加深印象！"},{"id":"c_11","v":"car","c":"rules","src":"汽車筆試 #11","q":"汽車駕駛人行駛於高速公路、快速公路，以變換燈光、連續密集按鳴喇叭迫使前車讓道，下列何者正確？","o":["提醒前車讓路並無違規。","處新臺幣 3,000 元以上；6,000 元以下罰鍰。","只要未發生事故不處罰"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：處新臺幣 3,000 元以上；6,000 元以下罰鍰。。"},{"id":"c_12","v":"car","c":"rules","src":"汽車筆試 #12","q":"關於車輛配置之「先進駕駛輔助系統(ADAS)，如自動車距保持系統(ACC)、車道維持輔助系統 (LKA)」，下列敘述何者正確？","o":["開啟系統後，駕駛人可以滑手機或短暫閉眼休息。","系統能辨識前方靜止障礙物(如工程車)，不必擔心追撞。","屬輔助功能，駕駛人應隨時注意前方路況，並雙手握持方向盤主動監控"],"a":2,"e":"交通部官方標準答案為「屬輔助功能，駕駛人應隨時注意前方路況，並雙手握持方向盤主動監控」，建議搭配道路情境加深印象！"},{"id":"c_13","v":"car","c":"hazard","src":"汽車筆試 #13","q":"汽車駕駛人在道路上任意以迫近、驟然變換車道方式迫使他車讓道：","o":["有顯示方向燈即為正當行為。","屬於不當駕駛行為。","只要不發生事故即可"],"a":1,"e":"交通部官方標準答案為「屬於不當駕駛行為。」，建議搭配道路情境加深印象！"},{"id":"c_14","v":"car","c":"rules","src":"汽車筆試 #14","q":"汽車駕駛人行經路口，遇有交通指揮人員之指揮與燈號顯示不一致時，應如何行駛？","o":["以燈號顯示為準。","依從交通指揮人員之指揮行駛。","視當時交通狀況，跟隨前車行駛"],"a":1,"e":"交通部官方標準答案為「依從交通指揮人員之指揮行駛。」，建議搭配道路情境加深印象！"},{"id":"c_15","v":"car","c":"rules","src":"汽車筆試 #15","q":"曾因酒駕經吊銷駕駛執照，於重新考照後，必須加裝何種設備於車上始得行駛？","o":["行車紀錄器。","車用滅火器。","車輛點火自動鎖定裝置(酒精鎖)"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：車輛點火自動鎖定裝置(酒精鎖)。"},{"id":"c_16","v":"car","c":"rules","src":"汽車筆試 #16","q":"完成酒駕防制教育或酒癮治療並經考驗合格後，拿到的駕照僅能開裝設有車輛點火自動鎖定裝置(酒精鎖)之汽車且強制使用時間為？","o":["半年。","1 年。","3 年"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：1 年。。"},{"id":"c_17","v":"car","c":"rules","src":"汽車筆試 #17","q":"關於酒駕之規定，下列何者正確？","o":["酒測值標準是吐氣所含酒精濃度達每公升 0.25 毫克或血液中酒精濃度達 0.10%以上。","12 年內再犯酒駕，處新臺幣 120,000 元罰鍰。","酒駕拒測處新臺幣 180,000 元罰鍰，並當場移置保管該汽機車、吊銷其駕駛執照"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：酒駕拒測處新臺幣 180,000 元罰鍰，並當場移置保管該汽機車、吊銷其駕駛執照。"},{"id":"c_18","v":"car","c":"rules","src":"汽車筆試 #18","q":"汽車駕駛人，駕駛汽車經測試檢定吐氣所含酒精濃度達每公升 0.25 毫克或血液中酒精濃度達 0.05%以上，18 歲以上未滿 70 歲之同車乘客，倘無特殊原因，是否應受處罰，下列敘述何者正確？","o":["同車乘客應受處罰。","同車乘客無處罰機制。","同車乘客只要無飲酒即無須受處罰"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：同車乘客應受處罰。。"},{"id":"c_19","v":"car","c":"rules","src":"汽車筆試 #19","q":"汽車駕駛人飲酒後已間隔一段時間，自認酒精已代謝且無不適，下列何者正確？","o":["可依自身感覺駕駛。","只要身體未出現不適，即可駕駛。","喝酒後不得駕車"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：喝酒後不得駕車。"},{"id":"c_20","v":"car","c":"rules","src":"汽車筆試 #20","q":"汽車駕駛人酒後駕車初犯，酒精濃度測試超過法規標準，下列何者正確？","o":["處新臺幣 1 萬 5 千至 9 萬元罰鍰。","處新臺幣 3 萬 6 千元至 15 萬元罰鍰，並吊扣駕照。","僅警告"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：處新臺幣 3 萬 6 千元至 15 萬元罰鍰，並吊扣駕照。。"},{"id":"c_21","v":"car","c":"rules","src":"汽車筆試 #21","q":"汽車駕駛人 10 年內第 3 次以上酒駕，下列何者正確？","o":["僅增加罰鍰。","按前次處罰鍰金額加罰新臺幣 9 萬元並吊銷駕照，公布其姓名。","僅記違規點數"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：按前次處罰鍰金額加罰新臺幣 9 萬元並吊銷駕照，公布其姓名。。"},{"id":"c_22","v":"car","c":"rules","src":"汽車筆試 #22","q":"根據現行規定，若駕駛人遭遇警察攔檢並明確表示「拒絕接受酒精濃度測試」，其初次違規的處罰為何？","o":["視酒精濃度決定罰鍰金額高低，當場移置保管該汽機車及吊扣其駕駛執照，接受道路交通安全講習。","處新臺幣 9 萬元罰鍰，當場移置保管該汽機車及吊銷其駕駛執照，接受道路交通安全講習。","處新臺幣 18 萬元罰鍰，當場移置保管該汽機車及吊銷其駕駛執照，接受道路交通安全講習"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：處新臺幣 18 萬元罰鍰，當場移置保管該汽機車及吊銷其駕駛執照，接受道路交通安全講習。"},{"id":"c_23","v":"car","c":"rules","src":"汽車筆試 #23","q":"關於酒駕「累犯」的加重處罰規定，若駕駛人在幾年內第二次違反酒駕規定，將會被視為累犯並處以最高額罰鍰，且其後每次違規都會按次加罰 9 萬元？","o":["5 年內。","10 年內。","終身計算，無期限限制"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：10 年內。。"},{"id":"c_24","v":"car","c":"rules","src":"汽車筆試 #24","q":"推廣「代駕服務」是減少酒駕的重要手段。關於代駕服務的觀念，下列哪一項敘述最能正確體現安全保障？","o":["若叫不到代駕，可以先休息一下再慢慢開車回家。","代駕只需負責把車開走，乘客不需在意代駕是否有專業執照。","代駕服務雖然需付費，但比起酒駕產生的罰鍰、刑事責任與人命損失，是成本最低的選擇"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：代駕服務雖然需付費，但比起酒駕產生的罰鍰、刑事責任與人命損失，是成本最低的選擇。"},{"id":"c_25","v":"car","c":"rules","src":"汽車筆試 #25","q":"汽車駕駛人有酒駕之情形，除汽車駕駛人處罰鍰及吊扣駕照處分外，所駕駛之該車輛尚須？","o":["該車汽車所有人如非駕駛人，須接受口頭警告並參加講習。","吊扣該汽車牌照二年，並於移置保管該汽車時，扣繳其牌照。","吊銷該汽車牌照六個月，並於移置保管該汽車時，扣繳其牌照"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊扣該汽車牌照二年，並於移置保管該汽車時，扣繳其牌照。。"},{"id":"c_26","v":"car","c":"rules","src":"汽車筆試 #26","q":"關於汽機車駕駛人「酒測值超標」時，針對「同車乘客」之連坐處分，下列何種情況「免予處罰」？","o":["乘客聲稱並不知道駕駛人有飲酒者。","乘客為未滿 18 歲、或年滿 70 歲者。","乘客與駕駛人並無親屬關係者"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：乘客為未滿 18 歲、或年滿 70 歲者。。"},{"id":"c_27","v":"car","c":"rules","src":"汽車筆試 #27","q":"駕駛人酒精濃度超過規定標準，駕車肇事致人重傷或死亡者，除依刑法處置外，其行政處分為何？","o":["吊扣駕駛執照 2 年，並參加道路交通安全講習。","吊銷駕駛執照，並 3 年內不得考領。","吊銷駕駛執照，並終身不得再考領"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊銷駕駛執照，並終身不得再考領。"},{"id":"c_28","v":"car","c":"rules","src":"汽車筆試 #28","q":"汽車駕駛人酒精濃度超過規定標準，且同車附載未滿 12 歲兒童，依規定其處罰為何？","o":["處新臺幣 3 萬 6 千元以上至 15 萬元以下罰鍰，並吊扣其駕駛執照 2 年至 4 年。","處新臺幣 3 萬 6 千元以上至 15 萬元以下罰鍰，並吊扣其駕駛執照 1 年至 2 年。","處最高新臺幣 15 萬元罰鍰並吊銷駕駛執照"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：處新臺幣 3 萬 6 千元以上至 15 萬元以下罰鍰，並吊扣其駕駛執照 2 年至 4 年。。"},{"id":"c_29","v":"car","c":"rules","src":"汽車筆試 #29","q":"若駕駛人拒絕接受酒精濃度測試檢定，依現行法規應處以：","o":["新臺幣 18 萬元罰鍰，且當場移置保管該車及吊銷駕照。","新臺幣 6 萬元罰鍰及吊扣汽車牌照 6 個月。","新臺幣 9 萬元罰鍰，並記違規點數 3 點"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：新臺幣 18 萬元罰鍰，且當場移置保管該車及吊銷駕照。。"},{"id":"c_30","v":"car","c":"rules","src":"汽車筆試 #30","q":"酒駕防制教育訓練課程內容含括道路交通法令、肇事預防處理及法律責任等，總時數共：","o":["10 小時。","12 小時。","15 小時"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：15 小時。"},{"id":"c_31","v":"car","c":"rules","src":"汽車筆試 #31","q":"汽車駕駛人申請參加酒駕防制教育訓練之費用由誰負擔？","o":["汽車駕駛人。","衛生福利部。","訓練辦理機關"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：汽車駕駛人。。"},{"id":"c_32","v":"car","c":"rules","src":"汽車筆試 #32","q":"駕駛他人車輛酒駕違規是否須受吊扣牌照處分？","o":["仍須吊扣牌照。","只要不是自己的車就不用吊扣。","無特別規定"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：仍須吊扣牌照。。"},{"id":"c_33","v":"car","c":"rules","src":"汽車筆試 #33","q":"汽車駕駛人於幾年內第 2 次違反「酒精濃度超過規定標準」規定，依其駕駛車輛所定罰鍰最高額處罰之？","o":["5 年。","10 年。","15 年"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：10 年。。"},{"id":"c_34","v":"car","c":"rules","src":"汽車筆試 #34","q":"汽車所有人明知汽車駕駛人有吸食毒品、迷幻藥等情形，而不予禁止駕駛者，依道路交通管理處罰條例之規定，除處罰鍰外，將對該汽車採取何種處分？","o":["吊扣該汽車牌照 6 個月","吊扣該汽車牌照 1 年","沒入該車輛"],"a":2,"e":"交通部官方標準答案為「沒入該車輛」，建議搭配道路情境加深印象！"},{"id":"c_35","v":"car","c":"rules","src":"汽車筆試 #35","q":"汽車駕駛人酒後駕車經抽血檢測，血液中酒精濃度超過 0.05%，依照道路交通管理處罰條例下列何者為錯誤？","o":["同車年滿 18 歲乘客應受罰鍰。","同車年逾 70 歲或公車乘客不必受罰。","只有汽車駕駛人受罰"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：只有汽車駕駛人受罰。"},{"id":"c_36","v":"car","c":"rules","src":"汽車筆試 #36","q":"裝設車輛點火自動鎖定裝置(酒精鎖)之車輛，駕駛人啟動前須符合何種條件？","o":["插入鑰匙即可啟動。","吐氣酒精濃度檢測為 0。","經車主同意"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吐氣酒精濃度檢測為 0。。"},{"id":"c_37","v":"car","c":"rules","src":"汽車筆試 #37","q":"汽車駕駛人行車時，遇前方道路壅塞情況下應？","o":["緊貼前車，避免後車超車。","與前車維持適當安全距離，依序前進。","於車流間蛇行穿梭"],"a":1,"e":"交通部官方標準答案為「與前車維持適當安全距離，依序前進。」，建議搭配道路情境加深印象！"},{"id":"c_38","v":"car","c":"rules","src":"汽車筆試 #38","q":"汽車駕駛人在道路上蛇行，或以其他危險方式駕車(如惡意逼車)，下列處罰何者正確？","o":["處以罰鍰，並不禁止其駕駛。","處以罰鍰，因而肇事者，並吊銷其駕駛執照，當場禁止駕駛。","處以罰鍰，並吊銷其駕駛執照"],"a":1,"e":"交通部官方標準答案為「處以罰鍰，因而肇事者，並吊銷其駕駛執照，當場禁止駕駛。」，建議搭配道路情境加深印象！"},{"id":"c_39","v":"car","c":"rules","src":"汽車筆試 #39","q":"汽車駕駛人有吸食毒品、迷幻藥、麻醉藥品或其相類似之管制藥品，拒絕接受稽查或測試檢定者，處罰鍰新臺幣","o":["18 萬元","27 萬元","15 萬元"],"a":1,"e":"交通部官方標準答案為「27 萬元」，建議搭配道路情境加深印象！"},{"id":"c_40","v":"car","c":"rules","src":"汽車筆試 #40","q":"汽車駕駛人於行駛道路時，手持香菸、吸食、點燃，有影響他人安全者，下列何者正確？","o":["個人嗜好不處罰。","違反道路交通管理處罰條例處新臺幣 1,200 元罰鍰。","屬於違反環保法規問題"],"a":1,"e":"交通部官方標準答案為「違反道路交通管理處罰條例處新臺幣 1,200 元罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_41","v":"car","c":"rules","src":"汽車筆試 #41","q":"關於汽車裝載貨物之規定，下列何者屬於「不當行為」且會受罰？","o":["裝載貨物綑紮牢固，堆置穩妥。","裝載貨物超過規定的長度、寬度、高度，或未覆蓋嚴密致散落物掉落路面。","裝載物品重量未超過核定總重量"],"a":1,"e":"交通部官方標準答案為「裝載貨物超過規定的長度、寬度、高度，或未覆蓋嚴密致散落物掉落路面。」，建議搭配道路情境加深印象！"},{"id":"c_42","v":"car","c":"rules","src":"汽車筆試 #42","q":"汽車駕駛人拒絕接受酒精濃度測試檢定者，應處罰鍰新臺幣多少？","o":["6 萬元。","9 萬元。","18 萬元"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：18 萬元。"},{"id":"c_43","v":"car","c":"signs","src":"汽車筆試 #43","q":"關於路側劃設之「紅色實線」(禁止臨時停車線)，其禁止臨時停車之時間原則為何？","o":["僅限於每日上午 7 時至晚間 8 時。","除另有規定外，原則上為全天 24 小時。","僅限於夜間時段以維護交通安全"],"a":1,"e":"交通部官方標準答案為「除另有規定外，原則上為全天 24 小時。」，建議搭配道路情境加深印象！"},{"id":"c_44","v":"car","c":"rules","src":"汽車筆試 #44","q":"駕駛人酒精濃度超過規定標準，駕車肇事致人重傷或死亡者，其處分為何？","o":["吊銷駕駛執照，1 年內不得考領。","吊銷駕駛執照，2 年內不得考領。","吊銷駕駛執照，終身不得再考領"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊銷駕駛執照，終身不得再考領。"},{"id":"c_45","v":"car","c":"rules","src":"汽車筆試 #45","q":"汽車行駛下長坡時，正確的駕駛方式為何？","o":["儘量使用腳煞車控制速度。","完全不使用任何煞車，讓車輛自然滑行。","善用低速檔引擎煞車，避免過度使用腳煞車"],"a":2,"e":"交通部官方標準答案為「善用低速檔引擎煞車，避免過度使用腳煞車」，建議搭配道路情境加深印象！"},{"id":"c_46","v":"car","c":"rules","src":"汽車筆試 #46","q":"下列哪一項敘述是錯誤的？","o":["設有禁止停車之標誌路段，可以臨時停車。","設有禁止停車之標誌路段，不可以臨時停車。","設有禁止停車之標線路段，如無其他標誌、標線規定，夜間 8 時以後至隔日清晨 7 時以前可以停車、臨時停車"],"a":1,"e":"交通部官方標準答案為「設有禁止停車之標誌路段，不可以臨時停車。」，建議搭配道路情境加深印象！"},{"id":"c_47","v":"car","c":"rules","src":"汽車筆試 #47","q":"汽車駕駛人於 10 年內第 2 次違反酒駕規定，其罰鍰金額為新臺幣？","o":["6 萬元。","9 萬元。","15 萬元"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：15 萬元。"},{"id":"c_48","v":"car","c":"rules","src":"汽車筆試 #48","q":"汽車駕駛人連續駕車超過 8 小時，如應歸責於汽車所有人者，應受到何種處分？","o":["吊銷汽車牌照。","吊扣汽車牌照 3 個月。","罰鍰 3 萬元"],"a":1,"e":"交通部官方標準答案為「吊扣汽車牌照 3 個月。」，建議搭配道路情境加深印象！"},{"id":"c_49","v":"car","c":"signs","src":"汽車筆試 #49","q":"在設有禁止停車標誌、標線(黃實線)的路段，停車規定為何？","o":["禁止臨時停車。","可以臨時停車。","可以停車"],"a":1,"e":"交通部官方標準答案為「可以臨時停車。」，建議搭配道路情境加深印象！"},{"id":"c_50","v":"car","c":"signs","src":"汽車筆試 #50","q":"小型車在設有彎道、狹路、坡路、單行道標誌之路段，因讓車、停車或起駛有必要者，是否可以倒車？","o":["可以。","不可以。","須有人在車後指引才可以"],"a":0,"e":"交通部官方標準答案為「可以。」，建議搭配道路情境加深印象！"},{"id":"c_51","v":"car","c":"rules","src":"汽車筆試 #51","q":"汽車駕駛人將駕照借供他人駕車者，應處罰：","o":["吊扣其駕照。","吊銷其駕照。","吊扣其車輛牌照"],"a":0,"e":"交通部官方標準答案為「吊扣其駕照。」，建議搭配道路情境加深印象！"},{"id":"c_52","v":"car","c":"rules","src":"汽車筆試 #52","q":"汽車駕駛人在 1 年內違規記點每達 12 點者，除施以道安講習，並處：","o":["吊銷駕照。","罰鍰。","吊扣駕照"],"a":2,"e":"交通部官方標準答案為「吊扣駕照」，建議搭配道路情境加深印象！"},{"id":"c_53","v":"car","c":"rules","src":"汽車筆試 #53","q":"汽車駕駛人酒精濃度超過規定標準者，處新臺幣多少元罰鍰？","o":["1,200 元~2,400 元。","6,000 元~1 萬 2,000 元。","3 萬 6 千元~15 萬元"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：3 萬 6 千元~15 萬元。"},{"id":"c_54","v":"car","c":"signs","src":"汽車筆試 #54","q":"在設有彎道、坡路、狹路、狹橋、隧道標誌之路段或鐵路平交道可否迴車？","o":["可以。","不可以。","無特別規定"],"a":1,"e":"交通部官方標準答案為「不可以。」，建議搭配道路情境加深印象！"},{"id":"c_55","v":"car","c":"rules","src":"汽車筆試 #55","q":"職業汽車駕駛人之職業駕駛執照因逾期審驗被註銷時，關於其申請與駕駛規定，下列何者正確？","o":["得憑該已註銷之職業駕駛執照申請換發同等車類之普通駕駛執照，且在未換發前仍可駕駛汽車。","不得申請換發普通駕駛執照，須重新考照後方可駕駛。","得申請換發同等車類之普通駕駛執照，但在未換發前不得駕駛汽車"],"a":2,"e":"交通部官方標準答案為「得申請換發同等車類之普通駕駛執照，但在未換發前不得駕駛汽車」，建議搭配道路情境加深印象！"},{"id":"c_56","v":"car","c":"rules","src":"汽車筆試 #56","q":"汽車駕駛人行駛道路下列何者為對？","o":["遇有急事要聯絡，可以使用行動電話。","以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為，均為禁止之行為。","只要不妨礙他人安寧都可以使用撥接通話"],"a":1,"e":"交通部官方標準答案為「以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為，均為禁止之行為。」，建議搭配道路情境加深印象！"},{"id":"c_57","v":"car","c":"rules","src":"汽車筆試 #57","q":"關於汽車載人規定，下列何者正確？","o":["車廂外可視情況載人。","只要車速低即可於車外載人。","汽車車廂以外不得載人"],"a":2,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：汽車車廂以外不得載人。"},{"id":"c_58","v":"car","c":"rules","src":"汽車筆試 #58","q":"小型汽車在同向二車道以上道路行駛時，下列何者敘述正確？","o":["內外側車道均可行駛。","行駛速度較慢時，應靠內側車道行駛。","可任意變換車道"],"a":0,"e":"交通部官方標準答案為「內外側車道均可行駛。」，建議搭配道路情境加深印象！"},{"id":"c_61","v":"car","c":"rules","src":"汽車筆試 #61","q":"汽車行駛時，駕駛人對於視線範圍內顯示設備之使用，下列何者正確？","o":["行車時可使用車內影音設備，只要關閉聲音即可。","娛樂性顯示設備應關閉，但導航或倒車影像等行車輔助顯示可使用。","所有顯示設備均不得開啟，以免影響駕駛注意力"],"a":1,"e":"交通部官方標準答案為「娛樂性顯示設備應關閉，但導航或倒車影像等行車輔助顯示可使用。」，建議搭配道路情境加深印象！"},{"id":"c_62","v":"car","c":"rules","src":"汽車筆試 #62","q":"汽車駕駛人飲酒後駕駛汽車(酒精濃度超過規定標準)，下列何者錯誤？","o":["若因而肇事致人死亡者，處罰鍰並當場移置保管車輛、吊銷駕駛執照，終身不得再考領。","僅處罰鍰。","處罰鍰並當場移置保管車輛、吊扣駕照。題號答"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：僅處罰鍰。。"},{"id":"c_63","v":"car","c":"rules","src":"汽車筆試 #63","q":"駕駛人將車輛駛入加油站準備加油，下列做法何者正確？","o":["熄火並關閉電氣設備，加油全程不使用行動電話，加油完畢後再啟動引擎駛離。","加油時間短暫，可維持引擎怠速運轉並開啟空調，待加油完畢再出發。","加油過程中為節省時間，可在車內使用打火機點菸或檢查行李廂內物品"],"a":0,"e":"交通部官方標準答案為「熄火並關閉電氣設備，加油全程不使用行動電話，加油完畢後再啟動引擎駛離。」，建議搭配道路情境加深印象！"},{"id":"c_64","v":"car","c":"rules","src":"汽車筆試 #64","q":"駕駛人行車中發現後座孩童將手伸出車窗外，下列做法何者正確？","o":["車速不快且路旁無來車時，短暫伸出並無大礙，提醒孩童注意即可。","行駛中乘客不得將頭手伸出車外，駕駛人應立即制止並關閉車窗或開啟車窗安全鎖。","乘客自身行為由乘客負責，駕駛人專心駕駛不宜分心處理"],"a":1,"e":"交通部官方標準答案為「行駛中乘客不得將頭手伸出車外，駕駛人應立即制止並關閉車窗或開啟車窗安全鎖。」，建議搭配道路情境加深印象！"},{"id":"c_65","v":"car","c":"rules","src":"汽車筆試 #65","q":"汽車行駛於道路時，駕駛人：","o":["可以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為。","不可以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為。","路況良好時可以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為"],"a":1,"e":"交通部官方標準答案為「不可以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為。」，建議搭配道路情境加深印象！"},{"id":"c_66","v":"car","c":"rules","src":"汽車筆試 #66","q":"在行車途中，精神疲勞稍有睡意，你應該怎麼辦：","o":["提起精神，並減速慢行。","擦抹或服食藥物助長精神，照常行駛。","在最近適當路邊停車，下車稍作休息，恢復精神再開車"],"a":2,"e":"交通部官方標準答案為「在最近適當路邊停車，下車稍作休息，恢復精神再開車」，建議搭配道路情境加深印象！"},{"id":"c_67","v":"car","c":"hazard","src":"汽車筆試 #67","q":"行駛市區道路時，後方有消防車鳴笛駛近，而駕駛人恰好與消防車同方向同路線，下列做法何者正確？","o":["跟隨消防車行駛可通過壅塞路段，只要保持安全距離即可。","應靠右讓路待消防車通過後，依正常速限行駛，不得尾隨急駛。","消防車通過後路面已無障礙，應加速跟上以儘快通過該路段避免回堵"],"a":1,"e":"交通部官方標準答案為「應靠右讓路待消防車通過後，依正常速限行駛，不得尾隨急駛。」，建議搭配道路情境加深印象！"},{"id":"c_68","v":"car","c":"rules","src":"汽車筆試 #68","q":"駕駛人赴宴飲酒後，自覺僅喝了一點且頭腦清醒，同行友人亦表示看不出異狀，下列觀念何者正確？","o":["飲酒後即使自覺清醒，酒精仍會影響反應與判斷能力，應改搭計程車或代駕。","經同行友人觀察確認並無異狀，且自覺意識清楚，可自行駕車返家。","先在車內休息 30 分鐘待酒精消退後，即可安全駕車上路"],"a":0,"e":"交通部官方標準答案為「飲酒後即使自覺清醒，酒精仍會影響反應與判斷能力，應改搭計程車或代駕。」，建議搭配道路情境加深印象！"},{"id":"c_69","v":"car","c":"rules","src":"汽車筆試 #69","q":"依道路交通安全規則規定，下列何者不得參加汽車駕駛執照考驗？","o":["已戒除酒癮並取得醫師證明、體檢合格者。","酒精、麻醉藥品、鴉片類或其代用品成癮者。","曾因酒後駕車被吊銷駕照，禁考期間已屆滿者"],"a":1,"e":"交通部官方標準答案為「酒精、麻醉藥品、鴉片類或其代用品成癮者。」，建議搭配道路情境加深印象！"},{"id":"c_71","v":"car","c":"rules","src":"汽車筆試 #71","q":"汽車駕駛人，行車速度超過規定之最高時速 40 公里以上者，處罰鍰新臺幣：","o":["1,200～ 2,400 元。","2,400～6,000 元。","6,000～ 36,000 元"],"a":2,"e":"交通部官方標準答案為「6,000～ 36,000 元」，建議搭配道路情境加深印象！"},{"id":"c_72","v":"car","c":"rules","src":"汽車筆試 #72","q":"酒醉駕車或行經行人穿越道不讓行人優先通行因而致人傷亡，如應負刑責者：","o":["加重其刑至二分之一。","不須處罰。","仍按原來刑度處罰"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：加重其刑至二分之一。。"},{"id":"c_73","v":"car","c":"rules","src":"汽車筆試 #73","q":"汽車駕駛人於行駛道路時，以手持方式使用行動電話、電腦或其他相類功能裝置進行撥接、通話、數據通訊或其他有礙駕駛安全之行為者，處罰鍰新臺幣：","o":["3,000 元。","2,000 元。","1,000 元"],"a":0,"e":"交通部官方標準答案為「3,000 元。」，建議搭配道路情境加深印象！"},{"id":"c_74","v":"car","c":"rules","src":"汽車筆試 #74","q":"駕車酒精濃度超過規定標準，除當場移置保管該汽機車及吊扣其駕駛執照 1 至 2 年，並處罰鍰新臺幣：","o":["機車 18,000 ~120,000 元、汽車 36,000~150,000 元。","機車 10,000~90,000 元、汽車 30,000 元~90,000 元。","機車 6,000 ~ 12,000 元、汽車 30,000 元~90,000 元"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：機車 18,000 ~120,000 元、汽車 36,000~150,000 元。。"},{"id":"c_75","v":"car","c":"rules","src":"汽車筆試 #75","q":"酒精濃度超過規定標準駕車之違規人，於 10 年內第 2 次違反酒後駕車之規定，除處罰鍰新臺幣 150,000 元，及當場移置保管該汽車，並應施以道路交通安全講習：","o":["吊扣其牌照。","吊銷其駕駛執照。","吊扣其駕駛執照"],"a":1,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊銷其駕駛執照。。"},{"id":"c_76","v":"car","c":"rules","src":"汽車筆試 #76","q":"兩輛以上之汽車在道路上競駛或競技者，除處罰汽車駕駛人新台幣 30,000~90,000 元罰鍰，及當場禁止其駕駛，並應：","o":["吊扣其駕駛執照。","吊銷其牌照。","吊銷其駕駛執照，並吊扣汽車牌照 6 個月"],"a":2,"e":"交通部官方標準答案為「吊銷其駕駛執照，並吊扣汽車牌照 6 個月」，建議搭配道路情境加深印象！"},{"id":"c_77","v":"car","c":"rules","src":"汽車筆試 #77","q":"汽車駕駛人若拒絕接受酒精濃度測試檢定者，除處罰鍰新臺幣 180,000 元，並應施以道路交通安全講習：","o":["吊銷其駕駛執照。","吊扣其駕駛執照。","吊扣其牌照"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：吊銷其駕駛執照。。"},{"id":"c_78","v":"car","c":"rules","src":"汽車筆試 #78","q":"汽車所有人，明知駕駛人有酒後駕車之情形，而不予禁止者，除處罰鍰外，並應：","o":["吊銷該汽車牌照。","吊扣其駕照。","吊扣該汽車牌照"],"a":2,"e":"交通部官方標準答案為「吊扣該汽車牌照」，建議搭配道路情境加深印象！"},{"id":"c_79","v":"car","c":"rules","src":"汽車筆試 #79","q":"汽車駕駛人無照駕駛或酒醉駕車因而致人受傷或死亡，依法應負刑事責任者，加重其刑至：","o":["三分之一。","二分之一。","一倍"],"a":1,"e":"交通部官方標準答案為「二分之一。」，建議搭配道路情境加深印象！"},{"id":"c_80","v":"car","c":"rules","src":"汽車筆試 #80","q":"汽機車駕駛人，駕駛汽機車經酒精濃度測試檢定超過標準值，除罰鍰、當場移置保管該汽機車外，並吊扣其駕駛執照：","o":["3 個月。","6 個月。","1 至 2 年"],"a":2,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：1 至 2 年。"},{"id":"c_81","v":"car","c":"rules","src":"汽車筆試 #81","q":"汽車駕駛人於道路上蛇行駕駛，應處以：","o":["罰鍰。","講習。","罰鍰及吊扣牌照 6 個月並應接受道路交通安全講習"],"a":2,"e":"交通部官方標準答案為「罰鍰及吊扣牌照 6 個月並應接受道路交通安全講習」，建議搭配道路情境加深印象！"},{"id":"c_82","v":"car","c":"rules","src":"汽車筆試 #82","q":"汽車駕駛人初犯有吸食毒品、迷幻藥、麻醉藥品或其相類似之管制藥品，或拒絕接受稽查或測試檢定者，處：","o":["吊扣駕駛執照 2～4 年","車輛沒入、吊銷駕駛執照","最高額罰鍰 15 萬元"],"a":1,"e":"交通部官方標準答案為「車輛沒入、吊銷駕駛執照」，建議搭配道路情境加深印象！"},{"id":"c_83","v":"car","c":"rules","src":"汽車筆試 #83","q":"在高速或快速公路行車：","o":["不得超速競駛，不得低速併行。","可以超速競駛，但不得低速併行。","不得超速競駛，卻可以低速併行"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：不得超速競駛，不得低速併行。。"},{"id":"c_84","v":"car","c":"rules","src":"汽車筆試 #84","q":"酒後開車，對駕駛人會產生「視覺之隧道效應」，駕駛者猶如在隧道中行車，前有亮光但四周漆黑，故酒後駕車：","o":["視野不變。","視野變廣。","視野變窄"],"a":2,"e":"交通部官方標準答案為「視野變窄」，建議搭配道路情境加深印象！"},{"id":"c_85","v":"car","c":"rules","src":"汽車筆試 #85","q":"汽車駕駛人駕駛汽車經測試檢定，其吐氣所含酒精濃度不得達每公升：","o":["0.15 毫克。","0.25 毫克。","0.55 毫克"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：0.15 毫克。。"},{"id":"c_86","v":"car","c":"rules","src":"汽車筆試 #86","q":"小客車附載幼童未依規定安置於安全椅者，應處駕駛人：","o":["吊扣駕駛執照。","吊銷駕駛執照。","罰鍰"],"a":2,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：罰鍰。"},{"id":"c_87","v":"car","c":"rules","src":"汽車筆試 #87","q":"汽車駕駛人對於 6 歲以下或需要特別看護之兒童，單獨留置車內者，處駕駛人：","o":["罰鍰。","罰鍰並施以 4 小時道路交通安全講習。","罰鍰並予違規記點"],"a":1,"e":"交通部官方標準答案為「罰鍰並施以 4 小時道路交通安全講習。」，建議搭配道路情境加深印象！"},{"id":"c_88","v":"car","c":"rules","src":"汽車筆試 #88","q":"汽車駕駛人對幾歲以下或需要特別看護之兒童，單獨留置於車內者，處駕駛人新臺幣 3,000 元罰鍰，並施以 4 小時道路交通安全講習：","o":["4 歲。","5 歲。","6 歲"],"a":2,"e":"交通部官方標準答案為「6 歲」，建議搭配道路情境加深印象！"},{"id":"c_89","v":"car","c":"rules","src":"汽車筆試 #89","q":"汽車駕駛人行車速度，超過規定之最高時速多少公里以上者，處新臺幣 6,000～36,000 元罰鍰，並當場禁止其駕駛：","o":["40 公里。","50 公里。","60 公里"],"a":0,"e":"交通部官方標準答案為「40 公里。」，建議搭配道路情境加深印象！"},{"id":"c_90","v":"car","c":"rules","src":"汽車筆試 #90","q":"汽車駕駛人駕駛營業大客車，因酒後駕駛應吊銷其駕駛執照，並：","o":["2 年內不得考領。","3 年內不得考領。","4 年內不得考領"],"a":2,"e":"交通部官方標準答案為「4 年內不得考領」，建議搭配道路情境加深印象！"},{"id":"c_91","v":"car","c":"rules","src":"汽車筆試 #91","q":"駕車於上坡路段使用二檔時，下坡應使用：","o":["四檔。","三檔。","二檔"],"a":2,"e":"交通部官方標準答案為「二檔」，建議搭配道路情境加深印象！"},{"id":"c_92","v":"car","c":"rules","src":"汽車筆試 #92","q":"汽車下長坡時，最安全控制速度的方法，是使用：","o":["腳煞車。","手煞車。","低速檔適時配合引擎煞車"],"a":2,"e":"交通部官方標準答案為「低速檔適時配合引擎煞車」，建議搭配道路情境加深印象！"},{"id":"c_93","v":"car","c":"rules","src":"汽車筆試 #93","q":"下列敍述何者正確：","o":["駕駛人、前座及小型車後座乘客均應繫妥安全帶。","起駛後才應顯示方向燈。","兒童須乘坐於小客車之前座"],"a":0,"e":"交通部官方標準答案為「駕駛人、前座及小型車後座乘客均應繫妥安全帶。」，建議搭配道路情境加深印象！"},{"id":"c_94","v":"car","c":"rules","src":"汽車筆試 #94","q":"禁止停車路段，其禁止時間為每日之：","o":["上午 7 時至晚間 8 時。","下午 7 時至上午 8 時。","全天 24 小時。如有延長或縮短之必要時，應以標誌及附牌標示之"],"a":0,"e":"交通部官方標準答案為「上午 7 時至晚間 8 時。」，建議搭配道路情境加深印象！"},{"id":"c_95","v":"car","c":"rules","src":"汽車筆試 #95","q":"禁止臨時停車路段，其禁止時間為每日之：","o":["上午 7 時至晚間 8 時。","下午 7 時至上午 8 時。","全天 24 小時。如有縮短之必要時，應以標誌及附牌標示之"],"a":2,"e":"交通部官方標準答案為「全天 24 小時。如有縮短之必要時，應以標誌及附牌標示之」，建議搭配道路情境加深印象！"},{"id":"c_96","v":"car","c":"rules","src":"汽車筆試 #96","q":"禁止臨時停車路段：","o":["禁止臨時停車，但可以停車。","禁止停車，但可以臨時停車。","不得臨時停車也不得停車"],"a":2,"e":"交通部官方標準答案為「不得臨時停車也不得停車」，建議搭配道路情境加深印象！"},{"id":"c_98","v":"car","c":"rules","src":"汽車筆試 #98","q":"汽車可停車路段，若無停車位時:","o":["可以併排停車。","可任意併排停車。","不得併排停車"],"a":2,"e":"交通部官方標準答案為「不得併排停車」，建議搭配道路情境加深印象！"},{"id":"c_99","v":"car","c":"signs","src":"汽車筆試 #99","q":"汽車行駛至設有禁止迴車標誌、禁止左轉標誌，劃有分向限制線、禁止超車線或禁止變換車道線之路段：","o":["不得迴車。","可以倒車。","無來車時可迴車"],"a":0,"e":"交通部官方標準答案為「不得迴車。」，建議搭配道路情境加深印象！"},{"id":"c_100","v":"car","c":"rules","src":"汽車筆試 #100","q":"汽車駕駛人拆除消音器造成噪音，處罰鍰丶當場禁止其行駛丶吊扣汽車牌照 6 個月，於 1 年內再犯者，處：","o":["吊銷駕照。","吊扣駕照 1 個月。","吊扣駕照 6 個月。分類其他(平交道、強制險、環保駕駛、特殊天候、駕駛道德)題號答案圖示題目"],"a":2,"e":"交通部官方標準答案為「吊扣駕照 6 個月。分類其他(平交道、強制險、環保駕駛、特殊天候、駕駛道德)題號答案圖示題目」，建議搭配道路情境加深印象！"},{"id":"c_139","v":"car","c":"rules","src":"汽車筆試 #139","q":"自行車騎士手勢預告即將","o":["右轉","左轉","減速暫停"],"a":0,"e":"交通部官方標準答案為「右轉」，建議搭配道路情境加深印象！"},{"id":"c_141","v":"car","c":"signs","src":"汽車筆試 #141","q":"用以劃分路面成雙向車道，禁止車輛跨越行駛，並不得迴轉的「黃色雙實線」稱為什麼？","o":["分向限制線。","路面邊線。","禁止變換車道線"],"a":0,"e":"交通部官方標準答案為「分向限制線。」，建議搭配道路情境加深印象！"},{"id":"c_142","v":"car","c":"hazard","src":"汽車筆試 #142","q":"汽車駕駛人行經鐵路平交道時，若車輛在鐵軌上突然熄火且無法發動，此時警鈴已響、遮斷器開始降下。根據事故預防與緊急處置程序，下列哪一項應變作為最正確？","o":["立即打電話給保險公司或拖吊車，等專業人員到場處理。","因為還沒看到火車，為了保護車輛，應該留在車內不斷嘗試重新發動引擎，直到發動為止。","應立即按下平交道旁的「緊急鈕」，並設法將車輛推離軌道；若火車已近，應迅速離開車輛往兩側空曠處逃生"],"a":2,"e":"交通部官方標準答案為「應立即按下平交道旁的「緊急鈕」，並設法將車輛推離軌道；若火車已近，應迅速離開車輛往兩側空曠處逃生」，建議搭配道路情境加深印象！"},{"id":"c_143","v":"car","c":"rules","src":"汽車筆試 #143","q":"以下對於輪胎維護的敘述何者正確？","o":["定期檢查胎壓，保持正常胎壓可減少油耗並延長輪胎壽命。","輪胎胎面磨損至胎面磨耗指示點後，只要沒爆胎就繼續駕駛。","胎壓越高越省油，所以應該充氣到極限"],"a":0,"e":"交通部官方標準答案為「定期檢查胎壓，保持正常胎壓可減少油耗並延長輪胎壽命。」，建議搭配道路情境加深印象！"},{"id":"c_144","v":"car","c":"rules","src":"汽車筆試 #144","q":"汽車行經鐵路平交道，遇車輛拋錨等突發狀況卡在鐵軌上無法駛離時，駕駛人應如何處置最為正確？","o":["立即按下平交道旁之紅色「緊急按鈕」，並設法將車輛推離軌道。","只要平交道感應器啟動，火車會自動煞停，人留在車上即可。","立即撥打 110"],"a":0,"e":"交通部官方標準答案為「立即按下平交道旁之紅色「緊急按鈕」，並設法將車輛推離軌道。」，建議搭配道路情境加深印象！"},{"id":"c_145","v":"car","c":"rules","src":"汽車筆試 #145","q":"行近鐵路平交道，若遮斷器故障保持在上方未放下，但現場已有看守人員手持旗號示警，駕駛人應如何處置？","o":["觀察無來車可直接通過。","應立即減速停車，服從看守人員指揮停止或通行。","鳴按喇叭後快速通過，以免影響交通"],"a":1,"e":"交通部官方標準答案為「應立即減速停車，服從看守人員指揮停止或通行。」，建議搭配道路情境加深印象！"},{"id":"c_146","v":"car","c":"rules","src":"汽車筆試 #146","q":"車輛行經平交道遇拋錨或障礙時，應立即進行應變。其順序為：","o":["按下「平交道緊急按鈕」→ 「將故障車輛推離平交道」→「火車接近時，人員迅速跑離平交道」。","「火車接近時，人員迅速跑離平交道」→「將故障車輛推離平交道」→按下「平交道緊急按鈕」。","按下「平交道緊急按鈕」→「火車接近時，人員迅速跑離平交道」。→「將故障車輛推離平交道」"],"a":0,"e":"交通部官方標準答案為「按下「平交道緊急按鈕」→ 「將故障車輛推離平交道」→「火車接近時，人員迅速跑離平交道」。」，建議搭配道路情境加深印象！"},{"id":"c_147","v":"car","c":"rules","src":"汽車筆試 #147","q":"汽車駕駛人行近鐵路平交道前方車輛已通過，警示燈光已亮、警鈴已響起，下列何者正確？","o":["可緊跟前車通過。","繼續加速通過。","應於鐵路平交道停止線前停車"],"a":2,"e":"交通部官方標準答案為「應於鐵路平交道停止線前停車」，建議搭配道路情境加深印象！"},{"id":"c_148","v":"car","c":"rules","src":"汽車筆試 #148","q":"下列何項在鐵路平交道的行為，違者可處新臺幣 15,000 元以上 90,000 元以下罰鍰？","o":["不將時速減至十五公里以下。","在平交道前 10 公尺處停車。","在平交道上超車、迴轉、倒車或臨時停車"],"a":2,"e":"交通部官方標準答案為「在平交道上超車、迴轉、倒車或臨時停車」，建議搭配道路情境加深印象！"},{"id":"c_149","v":"car","c":"rules","src":"汽車筆試 #149","q":"關於在鐵路平交道違規之處罰，下列敘述何者正確？","o":["在鐵路平交道超車或臨時停車，因屬一般違規停車行為，處新臺幣 600 元至 1,200 元罰鍰。","在鐵路平交道迴車或倒車，比照「在禁止迴車路段迴車」之規定，處新臺幣 600 元至 1,800 元罰鍰。","在鐵路平交道超車、迴車、倒車、臨時停車或停車，因涉及列車碰撞之重大風險，處新臺幣 15,000 元至 90,000 元罰鍰並吊扣駕照 1 年"],"a":2,"e":"交通部官方標準答案為「在鐵路平交道超車、迴車、倒車、臨時停車或停車，因涉及列車碰撞之重大風險，處新臺幣 15,000 元至 90,000 元罰鍰並吊扣駕照 1 年」，建議搭配道路情境加深印象！"},{"id":"c_150","v":"car","c":"signs","src":"汽車筆試 #150","q":"汽車行駛至有大眾捷運系統共用通行之交岔路口，遇警鈴已響、閃光號誌已顯示時，駕駛人應如何處理？","o":["只要捷運車輛還沒到，應快速通過。","鳴喇叭提醒捷運車輛減速，並快速通過。","應暫停待捷運車輛通過後，看、聽兩方無捷運車輛駛來，始得通過"],"a":2,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：應暫停待捷運車輛通過後，看、聽兩方無捷運車輛駛來，始得通過。"},{"id":"c_151","v":"car","c":"rules","src":"汽車筆試 #151","q":"汽車行近鐵路平交道前，若前車尚未駛離平交道，後車應如何處理？","o":["緊隨其後進入。","應停在停止線後方，俟前車駛離平交道適當距離而後車能安全通過後，方可通過。","按鳴喇叭催促前車快走"],"a":1,"e":"交通部官方標準答案為「應停在停止線後方，俟前車駛離平交道適當距離而後車能安全通過後，方可通過。」，建議搭配道路情境加深印象！"},{"id":"c_152","v":"car","c":"rules","src":"汽車筆試 #152","q":"若車輛在鐵路平交道上熄火時，緊急應變的正確順序為何？","o":["撥打 119、將車推離、按下平交道旁緊急按鈕。","按下平交道旁緊急按鈕、將車推離、人員儘快離開平交道。","連續按鳴喇叭、將車推離、撥打 119"],"a":1,"e":"交通部官方標準答案為「按下平交道旁緊急按鈕、將車推離、人員儘快離開平交道。」，建議搭配道路情境加深印象！"},{"id":"c_153","v":"car","c":"signs","src":"汽車筆試 #153","q":"行近鐵路平交道時，若看到警鈴已響、閃光告警燈已閃爍，但遮斷器還沒放下來，駕駛人應該：","o":["立刻加速通過平交道。","應即在停止線前停下，不得強行進入。","先觀察是否有火車後再決定是否通過"],"a":1,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：應即在停止線前停下，不得強行進入。。"},{"id":"c_154","v":"car","c":"rules","src":"汽車筆試 #154","q":"關於「強制汽車責任保險」，若駕駛人因酒後駕車肇事，保險公司在給付受害人理賠金後，法律上如何處理？","o":["為法定車輛保險理賠，不予向酒駕者追償。","保險公司可代位行使求償權，向酒駕者追償已支付之賠償金。","由政府預算補償保險公司"],"a":1,"e":"交通部官方標準答案為「保險公司可代位行使求償權，向酒駕者追償已支付之賠償金。」，建議搭配道路情境加深印象！"},{"id":"c_155","v":"car","c":"rules","src":"汽車筆試 #155","q":"下列何種駕駛行為，最符合環保駕駛原則？","o":["為保持動力順暢，行駛中適時補油門提高轉速。","為避免頻繁啟動耗油，長時間停等紅燈時持續怠速運轉。","預期前方車流狀況，平穩加減速、避免急踩油門並保持安全距離"],"a":2,"e":"交通部官方標準答案為「預期前方車流狀況，平穩加減速、避免急踩油門並保持安全距離」，建議搭配道路情境加深印象！"},{"id":"c_156","v":"car","c":"hazard","src":"汽車筆試 #156","q":"國道曾發生多起車輛啟用先進駕駛輔助系統(ADAS)系統追撞緩撞車的事故，下列有關 ADAS 的敘述，何者錯誤？","o":["具自動駕駛功能，不需要駕駛人主動監督路況。","追撞緩撞車係由於系統未能正確辨識靜止物。","具輔助駕駛功能，協助駕駛提高行車安全性"],"a":0,"e":"交通部官方標準答案為「具自動駕駛功能，不需要駕駛人主動監督路況。」，建議搭配道路情境加深印象！"},{"id":"c_157","v":"car","c":"rules","src":"汽車筆試 #157","q":"在國道行車時，常會看到後方裝有大型黃色緩衝裝置的「緩撞車」(或緩撞拖車)。關於緩撞車的功能與認知，下列敘述何者正確？","o":["它是為了加強防護施工人員及事故處理者，避免遭分心駕駛車輛直接撞擊並吸收大量撞擊動能、保護施工人員的「防護盾牌」。","緩撞車只會出現在夜間施工路段。","緩撞車可以百分之百吸收撞擊力，撞上去也沒關係"],"a":0,"e":"交通部官方標準答案為「它是為了加強防護施工人員及事故處理者，避免遭分心駕駛車輛直接撞擊並吸收大量撞擊動能、保護施工人員的「防護盾牌」。」，建議搭配道路情境加深印象！"},{"id":"c_158","v":"car","c":"rules","src":"汽車筆試 #158","q":"自中華民國 115 年 2 月 28日起新登檢領照之自用小客車有黏貼隔熱紙者，前擋風玻璃可見光透過率應為：","o":["50%以上。","60%以上。","70%以上"],"a":2,"e":"交通部官方標準答案為「70%以上」，建議搭配道路情境加深印象！"},{"id":"c_159","v":"car","c":"rules","src":"汽車筆試 #159","q":"受限制駕駛人不依規定駕駛安裝「車輛點火自動鎖定裝置(酒精鎖)」之車輛者，除處罰鍰外，該車輛應如何處置？","o":["當場移置保管該汽車。","吊扣該汽車牌照一年。","沒入該汽車輛並公開拍賣"],"a":0,"e":"酒駕零容忍！罰鍰、吊扣駕照與牌照處分極重，同車乘客也可能連坐受罰。正解：當場移置保管該汽車。。"},{"id":"c_160","v":"car","c":"signs","src":"汽車筆試 #160","q":"汽車行至交岔路口，即便前方號誌為「綠燈」，但聽聞後方或橫向有緊急車輛(如救護車)警號時：","o":["本車有優先路權，應儘速通過路口。","緊跟前車行駛即可。","應避讓緊急車輛優先通行，不可因綠燈而強行搶道"],"a":2,"e":"交通部官方標準答案為「應避讓緊急車輛優先通行，不可因綠燈而強行搶道」，建議搭配道路情境加深印象！"},{"id":"c_161","v":"car","c":"rules","src":"汽車筆試 #161","q":"國道路肩(外側路肩)在特定時段會開放行駛。下列有關路肩的使用規定，何者錯誤？","o":["為了躲避前方主線塞車，可以隨時切入路肩行駛。","行駛開放路肩至終點前，應依序切回主線車道。","若無公告開放，路肩僅供救護車、消防車及公務執行車輛通行"],"a":0,"e":"交通部官方標準答案為「為了躲避前方主線塞車，可以隨時切入路肩行駛。」，建議搭配道路情境加深印象！"},{"id":"c_162","v":"car","c":"rules","src":"汽車筆試 #162","q":"檢查自動變速箱油量時，通常需要在什麼狀態下檢查較準確？","o":["引擎啟動怠速且達到工作溫度。","冷車熄火狀態。","車輛發動時即可檢查"],"a":0,"e":"交通部官方標準答案為「引擎啟動怠速且達到工作溫度。」，建議搭配道路情境加深印象！"},{"id":"c_164","v":"car","c":"rules","src":"汽車筆試 #164","q":"領有汽車駕照，駕駛重型機車者：","o":["免罰。","罰緩。","罰緩並禁止其行駛"],"a":2,"e":"交通部官方標準答案為「罰緩並禁止其行駛」，建議搭配道路情境加深印象！"},{"id":"c_165","v":"car","c":"signs","src":"汽車筆試 #165","q":"汽車行駛至鐵路平交道，警鈴已噹噹響起，鐵路平交道號誌雙紅燈閃爍，此時若車輛因故停留於軌道區且無法駛離時，駕駛人最重要的保命處置程序為何？","o":["留在車上猛踩油門試圖脫困。","儘速按下「緊急按鈕」、或以手機撥打免付費緊急通報電話「1933」通知相關單位。","先下車尋找附近民眾幫忙將車輛推離"],"a":1,"e":"交通部官方標準答案為「儘速按下「緊急按鈕」、或以手機撥打免付費緊急通報電話「1933」通知相關單位。」，建議搭配道路情境加深印象！"},{"id":"c_166","v":"car","c":"signs","src":"汽車筆試 #166","q":"鐵路平交道上無看守人員管理或無遮斷器、警鈴、閃光號誌之設備者駕駛人應在軌道外多少公尺前暫停、看、聽鐵路兩方無火車來時，始得通過：","o":["1～2 公尺前。","3～6 公尺前。","4 ～8 公尺前"],"a":1,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：3～6 公尺前。。"},{"id":"c_167","v":"car","c":"rules","src":"汽車筆試 #167","q":"汽車駕駛人在一年內違規記點共達多少點時，應施以道路交通安全講習？","o":["9 點。","12 點。","15 點"],"a":1,"e":"交通部官方標準答案為「12 點。」，建議搭配道路情境加深印象！"},{"id":"c_168","v":"car","c":"rules","src":"汽車筆試 #168","q":"汽車駕駛人駕駛汽車肇事，無人受傷或死亡而未依規定處置且逃逸者，除處新臺幣 1,000 元以上 3,000 元以下罰鍰外，應併予何種處分？","o":["吊銷其駕駛執照。","吊扣駕駛執照 1~3 個月。","吊扣汽車牌照 1~3 個月"],"a":1,"e":"交通部官方標準答案為「吊扣駕駛執照 1~3 個月。」，建議搭配道路情境加深印象！"},{"id":"c_169","v":"car","c":"rules","src":"汽車筆試 #169","q":"未滿 60 歲之職業駕駛人之職業駕駛執照，應自發照之日起，應每滿幾年審驗 1 次？","o":["每 1 年審驗 1 次。","每 2 年審驗 1 次。","每 3 年審驗 1次"],"a":2,"e":"交通部官方標準答案為「每 3 年審驗 1次」，建議搭配道路情境加深印象！"},{"id":"c_170","v":"car","c":"rules","src":"汽車筆試 #170","q":"根據法規定義，以規定之線條、圖形、標字或其他導向裝置，劃設於路面或其他設施上，用以管制道路上車輛駕駛人與行人行止之交通管制設施，稱之為？","o":["標誌。","標線。","號誌"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：標線。。"},{"id":"c_171","v":"car","c":"signs","src":"汽車筆試 #171","q":"當車輛故障於高速公路邊待援並設置警告標誌及警示燈時，下列敘述何者正確？","o":["全體乘員應留在車內並繫好安全帶。","駕駛應站在車輛正後方指揮交通者。","乘員應退至護欄外或安全防護後方"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：乘員應退至護欄外或安全防護後方。"},{"id":"c_172","v":"car","c":"hazard","src":"汽車筆試 #172","q":"行駛中若發現儀表板紅色「煞車系統警示燈」持續亮起(已確認手煞車完全放下)，駕駛人應如何正確處理？","o":["只要煞車還踩得動，應維持原速行駛至目的地再行檢查。","應立即開啟閃光警示燈，減速靠邊停靠安全處所並聯絡拖吊。","放鬆油門，踩煞車踏板直到燈號熄滅為止"],"a":1,"e":"交通部官方標準答案為「應立即開啟閃光警示燈，減速靠邊停靠安全處所並聯絡拖吊。」，建議搭配道路情境加深印象！"},{"id":"c_173","v":"car","c":"rules","src":"汽車筆試 #173","q":"汽車出廠滿 8 年汽車所有人未依規定期限實施排放空氣污染物定期檢驗之法律責任，下列敘述何者正確？","o":["記該車違規紀錄 1 次，不需罰鍰。","依法應處以罰鍰並限期完成改善。","屬自主管理項目不具任何法律約束"],"a":1,"e":"交通部官方標準答案為「依法應處以罰鍰並限期完成改善。」，建議搭配道路情境加深印象！"},{"id":"c_174","v":"car","c":"rules","src":"汽車筆試 #174","q":"自民國 96 年 2 月起，已領有大貨車駕照「直接晉級」考領聯結車駕照者，其駕駛資格為何？","o":["得駕駛大客車。","不得駕駛大客車。","僅得在夜間駕駛大客車"],"a":1,"e":"交通部官方標準答案為「不得駕駛大客車。」，建議搭配道路情境加深印象！"},{"id":"c_175","v":"car","c":"rules","src":"汽車筆試 #175","q":"自民國 112 年 6 月 30 日起，新考領大貨車駕駛執照者，依規定得駕駛下列哪種車輛？","o":["小型車。","普通輕型機車。","曳引車"],"a":0,"e":"交通部官方標準答案為「小型車。」，建議搭配道路情境加深印象！"},{"id":"c_176","v":"car","c":"rules","src":"汽車筆試 #176","q":"下列敘述何者正確？","o":["本標誌用以指示駕駛人，從中壢進入高速公路有二處入口。","本標誌用以指示駕駛人，前面二處高速公路出口通往地點都是中壢。","本標誌用以指示駕駛人，前方僅第二處高速公路出口通往地點中壢"],"a":1,"e":"交通部官方標準答案為「本標誌用以指示駕駛人，前面二處高速公路出口通往地點都是中壢。」，建議搭配道路情境加深印象！"},{"id":"c_178","v":"car","c":"rules","src":"汽車筆試 #178","q":"汽缸總排氣量在 1,200 立方公分(Ｃ.Ｃ.)以下之汽車在高速或快速公路行駛有無限制？","o":["有行駛時間限制。","出廠 10 年以上的車禁止行駛。","無限制"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：無限制。"},{"id":"c_179","v":"car","c":"rules","src":"汽車筆試 #179","q":"關於超車時的排檔操作方式，下列敘述何者正確？","o":["先將排檔升高一檔，以增加加速力完成超車。","先將排檔降低一檔，以增加加速力完成超車。","先將排檔升高二檔，以增加加速力完成超車"],"a":1,"e":"交通部官方標準答案為「先將排檔降低一檔，以增加加速力完成超車。」，建議搭配道路情境加深印象！"},{"id":"c_180","v":"car","c":"rules","src":"汽車筆試 #180","q":"在高速公路服務區、休息站內停放之車輛，其停放時間最多以多久為限？","o":["4 小時。","12 小時。","並無時間限制，但不得超過該服務區營業時間"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：4 小時。。"},{"id":"c_181","v":"car","c":"hazard","src":"汽車筆試 #181","q":"關於長下坡路段善用引擎煞車以輔助控制車速，下列敘述何者正確？","o":["手排車可自由選擇檔位，引擎煞車效果較自排車為佳，但仍應搭配腳煞車使用。","自排車排入 D 檔時，變速箱會自動調整至最佳檔位，引擎煞車效果與手排車相當。","無論手排或自排車，引擎煞車已足以應付各種下坡狀況，無需額外使用腳煞車"],"a":0,"e":"交通部官方標準答案為「手排車可自由選擇檔位，引擎煞車效果較自排車為佳，但仍應搭配腳煞車使用。」，建議搭配道路情境加深印象！"},{"id":"c_182","v":"car","c":"rules","src":"汽車筆試 #182","q":"行駛中儀錶板「低引擎機油壓力」警示燈突然亮起，駕駛人應如何處置？","o":["該燈號僅為保養提醒，可待下次定期保養時再檢查機油。","應儘速安全靠邊停車熄火，檢查機油量並聯絡維修，不宜繼續行駛。","應立即加速提高引擎轉速，使機油幫浦增壓恢復正常油壓"],"a":1,"e":"交通部官方標準答案為「應儘速安全靠邊停車熄火，檢查機油量並聯絡維修，不宜繼續行駛。」，建議搭配道路情境加深印象！"},{"id":"c_184","v":"car","c":"rules","src":"汽車筆試 #184","q":"圖 1 圖 2 圖 3 下列敘述何者正確?","o":["上列標誌，皆為停車檢查標誌。","只有圖 2 是停車檢查標誌。","只有圖 1、圖 2 是停車檢查標誌"],"a":0,"e":"交通部官方標準答案為「上列標誌，皆為停車檢查標誌。」，建議搭配道路情境加深印象！"},{"id":"c_186","v":"car","c":"rules","src":"汽車筆試 #186","q":"有關汽車省油駕駛方法，下列何者正確？","o":["冷車啟動後原地踩油門完成暖車再行駛。","轉彎要柔和、平穩，應儘量避免使用引擎煞車。","與前車保持安全距離，避免緊急煞車"],"a":2,"e":"交通部官方標準答案為「與前車保持安全距離，避免緊急煞車」，建議搭配道路情境加深印象！"},{"id":"c_187","v":"car","c":"rules","src":"汽車筆試 #187","q":"汽車儀表板上顯示此圖示時，通常是指:","o":["遠光指示燈。","霧燈指示燈。","大燈指示燈"],"a":0,"e":"交通部官方標準答案為「遠光指示燈。」，建議搭配道路情境加深印象！"},{"id":"c_188","v":"car","c":"rules","src":"汽車筆試 #188","q":"依據法規定義，「道路」不包含下列何處？","o":["騎樓、走廊。","私人停車場。","廣場、巷衖"],"a":1,"e":"交通部官方標準答案為「私人停車場。」，建議搭配道路情境加深印象！"},{"id":"c_189","v":"car","c":"hazard","src":"汽車筆試 #189","q":"欲利用引擎煞車減速(如下長坡)時，應如何操作？","o":["開啟 O/D 檔。","關閉 O/D 檔或切換低速檔。","切換至 N 檔"],"a":1,"e":"交通部官方標準答案為「關閉 O/D 檔或切換低速檔。」，建議搭配道路情境加深印象！"},{"id":"c_190","v":"car","c":"rules","src":"汽車筆試 #190","q":"汽車駕駛人因違反道路交通安全規則，致人重傷者，除罰鍰外還會受到何種處分？","o":["吊扣駕照 3 個月至 6 個月。","吊銷駕照。","沒入車輛"],"a":0,"e":"交通部官方標準答案為「吊扣駕照 3 個月至 6 個月。」，建議搭配道路情境加深印象！"},{"id":"c_191","v":"car","c":"rules","src":"汽車筆試 #191","q":"行駛中急踩剎車時，車體右後側向右甩滑失控，方向盤應如何操作？","o":["向左修正。","向右修正。","保持直行"],"a":1,"e":"交通部官方標準答案為「向右修正。」，建議搭配道路情境加深印象！"},{"id":"c_192","v":"car","c":"rules","src":"汽車筆試 #192","q":"關於「繳銷」牌照之敘述，下列何者正確？","o":["車輛永久不得再使用。","車輛經檢驗合格得重新申請牌照。","毋須向監理機關申請異動登記"],"a":1,"e":"交通部官方標準答案為「車輛經檢驗合格得重新申請牌照。」，建議搭配道路情境加深印象！"},{"id":"c_193","v":"car","c":"signs","src":"汽車筆試 #193","q":"「禁止會車」與「雙向道」兩種標誌均涉及對向來車，關於兩者差異之敘述，下列何者正確？","o":["「禁止會車」為警告標誌，預告前方有對向來車；「雙向道」為禁制標誌，禁止車輛雙向通行。","「禁止會車」為禁制標誌，禁止兩車在該路段交會；「雙向道」為警告標誌，預告前方道路由單行道轉為雙向通行。","兩者功能相同，皆為提醒前方有對向來車，僅設置路段寬度不同"],"a":1,"e":"交通部官方標準答案為「「禁止會車」為禁制標誌，禁止兩車在該路段交會；「雙向道」為警告標誌，預告前方道路由單行道轉為雙向通行。」，建議搭配道路情境加深印象！"},{"id":"c_194","v":"car","c":"rules","src":"汽車筆試 #194","q":"圖中自行車騎士手勢預告即將:","o":["左轉。","右轉。","暫停"],"a":1,"e":"交通部官方標準答案為「右轉。」，建議搭配道路情境加深印象！"},{"id":"c_195","v":"car","c":"hazard","src":"汽車筆試 #195","q":"汽車行駛高速公路及快速公路，遇有濃霧、濃煙、強風、大雨或其他特殊狀況，致能見度甚低時，其時速應低於幾公里?","o":["60 公里。","50 公里。","40 公里"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：40 公里。"},{"id":"c_196","v":"car","c":"rules","src":"汽車筆試 #196","q":"汽車行駛中應以平穩漸進的速度行駛，在同一車速下，使用何種檔位的輸出扭力較大？","o":["高速檔扭力較大。","低速檔扭力較大。","兩者扭力相同"],"a":1,"e":"交通部官方標準答案為「低速檔扭力較大。」，建議搭配道路情境加深印象！"},{"id":"c_197","v":"car","c":"rules","src":"汽車筆試 #197","q":"手排車踩離合器踏板的動作為何?","o":["慢踩快放。","快踩慢放。","快踩快放"],"a":1,"e":"交通部官方標準答案為「快踩慢放。」，建議搭配道路情境加深印象！"},{"id":"c_198","v":"car","c":"signs","src":"汽車筆試 #198","q":"我國公路路線編號標誌以不同外框形狀區分道路等級，下列配對何者正確？","o":["國道為梅花形、省道為方形、市縣道為盾形。","國道為梅花形、省道為盾形、市縣道為方形。","國道為盾形、省道為梅花形、市縣道為三角形"],"a":1,"e":"交通部官方標準答案為「國道為梅花形、省道為盾形、市縣道為方形。」，建議搭配道路情境加深印象！"},{"id":"c_199","v":"car","c":"signs","src":"汽車筆試 #199","q":"汽車行至交岔路口前，見到路口行車管制號誌已變換為黃燈時，應如何行駛最安全？","o":["加速通過。","提早減速煞車。","緊急煞車"],"a":1,"e":"交通部官方標準答案為「提早減速煞車。」，建議搭配道路情境加深印象！"},{"id":"c_200","v":"car","c":"rules","src":"汽車筆試 #200","q":"汽車在 3 個月內因違規記次累計 3 次，應受何種處分？","o":["吊扣汽車牌照 1 個月。","吊銷汽車牌照。","吊扣車主駕照 1 個月"],"a":0,"e":"交通部官方標準答案為「吊扣汽車牌照 1 個月。」，建議搭配道路情境加深印象！"},{"id":"c_201","v":"car","c":"signs","src":"汽車筆試 #201","q":"行駛中發現前方設有「道路封閉」施工標誌時，駕駛人應如何處置？","o":["減速慢行，小心通過施工路段。","依現場指示改道行駛，不得強行進入。","開啟警示燈後，沿施工區邊緣緩慢通過。"],"a":1,"e":"交通部官方標準答案為「依現場指示改道行駛，不得強行進入。」，建議搭配道路情境加深印象！"},{"id":"c_203","v":"car","c":"rules","src":"汽車筆試 #203","q":"下列有關高速公路長途駕車之敘述，何者錯誤？","o":["駕駛人要保持專注，定期休息，避免疲勞駕駛。","如感覺精神不濟應將車輛暫停在避車彎內稍作休息後再上路。","出發前確認車輛狀況，並備妥緊急裝備和道路救援資訊，以備不時之需"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：如感覺精神不濟應將車輛暫停在避車彎內稍作休息後再上路。。"},{"id":"c_204","v":"car","c":"rules","src":"汽車筆試 #204","q":"引擎排氣呈現「藍白色煙」時，通常代表引擎發生什麼問題？","o":["漏冷卻水。","燃燒機油。","引擎進水"],"a":1,"e":"交通部官方標準答案為「燃燒機油。」，建議搭配道路情境加深印象！"},{"id":"c_205","v":"car","c":"rules","src":"汽車筆試 #205","q":"儀表板上顯示此圖示時，通常是指？","o":["燃油量不足。","機油壓力不足。","冷卻水不足"],"a":0,"e":"交通部官方標準答案為「燃油量不足。」，建議搭配道路情境加深印象！"},{"id":"c_206","v":"car","c":"rules","src":"汽車筆試 #206","q":"本燈號使用時機？","o":["車輛故障或車輛暫時停靠路邊時。","顯示方向。","超車時"],"a":0,"e":"交通部官方標準答案為「車輛故障或車輛暫時停靠路邊時。」，建議搭配道路情境加深印象！"},{"id":"c_207","v":"car","c":"rules","src":"汽車筆試 #207","q":"臨時停車時若車上有 6 歲以下小孩，何者正確？","o":["臨停 3 分鐘內可把小孩單獨留在車內，離座時應取下鑰匙並上鎖，始可遠離車輛，但不可超過 20 分鐘。","不可單獨將小孩留在車內。","車內有 2 位小孩作伴可留在車內，離座時應取下鑰匙並上鎖，始可遠離車輛，但不可超過 20 分鐘"],"a":1,"e":"交通部官方標準答案為「不可單獨將小孩留在車內。」，建議搭配道路情境加深印象！"},{"id":"c_208","v":"car","c":"rules","src":"汽車筆試 #208","q":"違反處罰條例之受處罰人不服處罰之裁決者，應以誰為被告，逕向管轄之高等行政法院地方行政訴訟庭提起訴訟？","o":["原處罰機關承辦人。","原處分機關。","原舉發機關"],"a":1,"e":"交通部官方標準答案為「原處分機關。」，建議搭配道路情境加深印象！"},{"id":"c_209","v":"car","c":"signs","src":"汽車筆試 #209","q":"駕駛人行駛高速公路，發現應從前方匝道駛出，但目前所在車道與外側出口車道之間繪有白色雙實線「禁止變換車道線」，應如何處置？","o":["開啟方向燈並確認安全後，即可跨越白色雙實線變換至出口車道。","不得跨越白色雙實線，應繼續前行至下一交流道再繞回。","減速至低於 40 公里後，可短暫跨越白色雙實線駛入出口車道"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：不得跨越白色雙實線，應繼續前行至下一交流道再繞回。。"},{"id":"c_210","v":"car","c":"signs","src":"汽車筆試 #210","q":"道路中央之黃色標線與同向車道間之白色標線，均可能出現實線與虛線併列的形式，關於兩者之差異，下列何者正確？","o":["黃色實虛併列為「單向禁止超車線」，劃設於道路中央，管制對向超車行為；白色實虛併列為「單邊禁止變換車道線」，劃設於同向車道間，管制車道變換行為。","黃色與白色實虛併列標線功能相同，僅以顏色區分速限路段等級。","黃色實虛併列為「單向禁止變換車道線」，劃設於同向車道間；白色實虛併列為「單向禁止超車線」，劃設於道路中央"],"a":0,"e":"交通部官方標準答案為「黃色實虛併列為「單向禁止超車線」，劃設於道路中央，管制對向超車行為；白色實虛併列為「單邊禁止變換車道線」，劃設於同向車道間，管制車道變換行為。」，建議搭配道路情境加深印象！"},{"id":"c_214","v":"car","c":"signs","src":"汽車筆試 #214","q":"車輛行駛於圖中道路，於哪種標線可超車？","o":["黃色虛線。","黃色實線。","白色實線"],"a":0,"e":"交通部官方標準答案為「黃色虛線。」，建議搭配道路情境加深印象！"},{"id":"c_215","v":"car","c":"rules","src":"汽車筆試 #215","q":"禁止臨時停車線為？","o":["紅色實線。","黃色實線。","白色實線"],"a":0,"e":"交通部官方標準答案為「紅色實線。」，建議搭配道路情境加深印象！"},{"id":"c_216","v":"car","c":"rules","src":"汽車筆試 #216","q":"有關駕駛輔助系統下列何者敘述正確？","o":["在雨天或霧天等能見度不佳情況下有可能無法正常運作。","溫度低時，可能無法正常運作。","所有類型天氣皆可正常運作"],"a":0,"e":"交通部官方標準答案為「在雨天或霧天等能見度不佳情況下有可能無法正常運作。」，建議搭配道路情境加深印象！"},{"id":"c_217","v":"car","c":"rules","src":"汽車筆試 #217","q":"自動排檔車輛，將排檔桿放置於何檔位不可啟動引擎？","o":["N 檔。","P 檔。","R 檔"],"a":2,"e":"交通部官方標準答案為「R 檔」，建議搭配道路情境加深印象！"},{"id":"c_218","v":"car","c":"rules","src":"汽車筆試 #218","q":"座位數(包括駕駛人在內)幾座以下之客車為小客車？","o":["5 座。","7 座。","9 座"],"a":2,"e":"交通部官方標準答案為「9 座」，建議搭配道路情境加深印象！"},{"id":"c_219","v":"car","c":"rules","src":"汽車筆試 #219","q":"關於駕駛自動排檔車輛上高速公路的敘述，使用檔位下列何者正確？","o":["L2 檔。","L 檔。","D 檔"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：D 檔。"},{"id":"c_220","v":"car","c":"rules","src":"汽車筆試 #220","q":"持有職業駕駛執照未滿 60 歳之駕駛人，其職業駕駛執照，應自發照之日起：","o":["每滿 1 年審驗 1 次。","每滿 3 年審驗 1 次。","每滿 5 年審驗 1 次"],"a":1,"e":"交通部官方標準答案為「每滿 3 年審驗 1 次。」，建議搭配道路情境加深印象！"},{"id":"c_221","v":"car","c":"signs","src":"汽車筆試 #221","q":"關於行人穿越道標線之外觀樣式，下列敘述何者正確？","o":["斑馬紋為與路面中心線平行之白色縱向長條紋，枕木紋為白色斜紋線。","斑馬紋為白色斜紋線，枕木紋為與路面中心線垂直之白色橫向線條。","斑馬紋與枕木紋外觀相同，僅以設置地點區分名稱"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：斑馬紋為白色斜紋線，枕木紋為與路面中心線垂直之白色橫向線條。。"},{"id":"c_222","v":"car","c":"signs","src":"汽車筆試 #222","q":"設有禁止臨時停車標誌之路段？","o":["僅禁止停車，可臨時停車。","僅白天禁止臨時停車。","全天不得臨時停車及停車"],"a":2,"e":"交通部官方標準答案為「全天不得臨時停車及停車」，建議搭配道路情境加深印象！"},{"id":"c_223","v":"car","c":"rules","src":"汽車筆試 #223","q":"汽缸總排氣量超過 250 立方公分以上大型重型機車行駛路權，下列何者正確？","o":["250cc 以上大型重型機車即可行駛高速公路。","550cc 以上大型重型機車即可行駛高速公路。","550cc 以上大型重型機車僅可行駛於經公告允許之高速公路路段"],"a":2,"e":"交通部官方標準答案為「550cc 以上大型重型機車僅可行駛於經公告允許之高速公路路段」，建議搭配道路情境加深印象！"},{"id":"c_224","v":"car","c":"signs","src":"汽車筆試 #224","q":"「禁止會車」與「禁止超車」均為紅色圓形禁制標誌，且圖案皆涉及兩車關係，關於兩者管制行為之差異，下列何者正確？","o":["「禁止會車」禁止同向車輛超越前車；「禁止超車」禁止對向車輛在該路段交會。","「禁止會車」禁止對向車輛在該路段交會；「禁止超車」禁止同向車輛跨越對向車道超越前車。","兩者皆禁止車輛跨越道路中心線，僅適用路段寬度不同。"],"a":1,"e":"交通部官方標準答案為「「禁止會車」禁止對向車輛在該路段交會；「禁止超車」禁止同向車輛跨越對向車道超越前車。」，建議搭配道路情境加深印象！"},{"id":"c_225","v":"car","c":"rules","src":"汽車筆試 #225","q":"自下列何者時間起，新考領汽車駕照者不得駕駛輕型機車？","o":["110 年 6 月30 日。","111 年 6 月 30 日。","112 年 6 月 30 日"],"a":2,"e":"交通部官方標準答案為「112 年 6 月 30 日」，建議搭配道路情境加深印象！"},{"id":"c_226","v":"car","c":"rules","src":"汽車筆試 #226","q":"有關小型車職業駕駛人，職業年齡至多可延長至幾歲，年滿後即應依規定申請換發同等車類之普通駕駛執照？","o":["65 歲。","68 歲。","70 歲"],"a":2,"e":"交通部官方標準答案為「70 歲」，建議搭配道路情境加深印象！"},{"id":"c_227","v":"car","c":"rules","src":"汽車筆試 #227","q":"高速公路減速車道之設置位置為何？","o":["主線最內側。","主線車道與匝道之間，專供車輛從主線駛離至匝道。","匝道與主線車道之間，專供車輛從匝道匯入主線"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：主線車道與匝道之間，專供車輛從主線駛離至匝道。。"},{"id":"c_228","v":"car","c":"rules","src":"汽車筆試 #228","q":"未經前車允讓即強行超車？","o":["是否屬違規行為，要視駕駛路段而定。","非屬違規行為，不予以罰。","屬違規行為，應處罰鍰"],"a":2,"e":"交通部官方標準答案為「屬違規行為，應處罰鍰」，建議搭配道路情境加深印象！"},{"id":"c_229","v":"car","c":"rules","src":"汽車筆試 #229","q":"汽車行駛高速公路，在正常天候狀況下，行駛速率為每小時 100 公里時，前後兩車間之最小行車安全距離？","o":["大型車為 80 公尺，小型車為 50 公尺。","大型車為 90 公尺，小型車為 50 公尺。","大型車為 80 公尺，小型車為 60 公尺"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：大型車為 80 公尺，小型車為 50 公尺。。"},{"id":"c_230","v":"car","c":"rules","src":"汽車筆試 #230","q":"汽車駕駛人駕駛汽車肇事，無人受傷或死亡而未依規定處置者，罰鍰是多少？","o":["1,000~3,000 元。","3,000~5,000 元。","5,000~10,000 元"],"a":0,"e":"交通部官方標準答案為「1,000~3,000 元。」，建議搭配道路情境加深印象！"},{"id":"c_231","v":"car","c":"hazard","src":"汽車筆試 #231","q":"車輛行駛過程中，如有急加速或急煞車行為，下列何者敘述錯誤？","o":["肇事機率變大。","輪胎及煞車來令磨損較快。","不會產生廢氣汙染"],"a":2,"e":"交通部官方標準答案為「不會產生廢氣汙染」，建議搭配道路情境加深印象！"},{"id":"c_232","v":"car","c":"rules","src":"汽車筆試 #232","q":"下列駕駛人之倒車行為，何者未違反交通法規規定？","o":["在單行道路段倒車，以節省行車時間。","在鐵路平交道前倒車迴轉。","路邊停車時短距離倒車"],"a":2,"e":"交通部官方標準答案為「路邊停車時短距離倒車」，建議搭配道路情境加深印象！"},{"id":"c_234","v":"car","c":"rules","src":"汽車筆試 #234","q":"汽缸總排氣量達 550 立方公分以上之大型重型機車，行駛於高速公路及快速公路時，下列何者不符合規定？","o":["應配戴全面式或露臉式安全帽。","應全天候開啟頭燈。","附載乘客以一人為限"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：附載乘客以一人為限。"},{"id":"c_235","v":"car","c":"signs","src":"汽車筆試 #235","q":"圖中黃色雙實線的作用為？","o":["用以分隔對向車道，並雙向禁止超車。","用以分隔同向車道，並雙邊禁止變換車道。","用以分隔同向車道，並單邊禁止變換車道"],"a":0,"e":"交通部官方標準答案為「用以分隔對向車道，並雙向禁止超車。」，建議搭配道路情境加深印象！"},{"id":"c_236","v":"car","c":"rules","src":"汽車筆試 #236","q":"領有大客車駕照者？","o":["可以駕駛聯結車。","可以駕駛大型重型機車。","可以駕駛大貨車"],"a":2,"e":"交通部官方標準答案為「可以駕駛大貨車」，建議搭配道路情境加深印象！"},{"id":"c_237","v":"car","c":"rules","src":"汽車筆試 #237","q":"關於駕駛人的行為，下列敘述何者正確？","o":["遵守交通法規與秩序，只能算是優良駕駛人，與駕駛道德無關。","遵守交通法規與秩序，不僅是優良駕駛人，也是駕駛道德的一部份。","駕駛道德只與禮讓行人有關，與遵守交通法規無關"],"a":1,"e":"交通部官方標準答案為「遵守交通法規與秩序，不僅是優良駕駛人，也是駕駛道德的一部份。」，建議搭配道路情境加深印象！"},{"id":"c_238","v":"car","c":"hazard","src":"汽車筆試 #238","q":"關於特種車輛，如消防車、救護車、警備車、工程救險車及毒性化學物質災害事故應變車，其行車速度，下列敘述何者正確？","o":["行車速度完全不受任何規定限制。","執行緊急任務時，可不受規定限制。","執行任務時與一般車輛相同，必須遵守速限規定"],"a":1,"e":"交通部官方標準答案為「執行緊急任務時，可不受規定限制。」，建議搭配道路情境加深印象！"},{"id":"c_239","v":"car","c":"rules","src":"汽車筆試 #239","q":"汽車駕駛人駕駛汽車肇事，若無人受傷或死亡且汽車尚能行駛，卻不儘速將汽車位置標繪並移置路邊，導致妨礙交通者，依規定應如何處罰？","o":["處駕駛人新臺幣 3,000 元以上 6,000 元以下罰鍰。","處駕駛人新臺幣 600 元以上 1,800 元以下罰鍰。","處汽車所有人新臺幣 1,200 元以上 3,600 元以下罰鍰"],"a":1,"e":"交通部官方標準答案為「處駕駛人新臺幣 600 元以上 1,800 元以下罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_240","v":"car","c":"rules","src":"汽車筆試 #240","q":"汽車駕駛人領有小型車駕駛執照，駕駛聯結車、大客車或大貨車者，其處罰規定為何？","o":["處罰駕駛人新臺幣 3 萬 6,000 元以上 6 萬元以下罰鍰，並記該車違規紀錄 1 次。","處罰汽車所有人新臺幣 3 萬 6,000 元以上 6 萬元以下罰鍰。","汽車所有人及駕駛人各處新臺幣 4 萬~8 萬元罰鍰，並吊扣汽車牌照"],"a":2,"e":"交通部官方標準答案為「汽車所有人及駕駛人各處新臺幣 4 萬~8 萬元罰鍰，並吊扣汽車牌照」，建議搭配道路情境加深印象！"},{"id":"c_241","v":"car","c":"rules","src":"汽車筆試 #241","q":"汽車行至坡度大約相等的上、下坡道，上坡時若以 2 檔行駛，下坡時應如何選用檔位以達到省油、安全又節省時間的效果？","o":["以 3 檔或 4 檔行駛。","換入空檔(N 檔)。","使用 2 檔或 1 檔行駛"],"a":2,"e":"交通部官方標準答案為「使用 2 檔或 1 檔行駛」，建議搭配道路情境加深印象！"},{"id":"c_243","v":"car","c":"hazard","src":"汽車筆試 #243","q":"汽車駕駛人聽聞消防車、救護車、警備車、工程救險車、毒性化學物質災害事故應變車之警號時，不立即避讓，依據道路交通管理處罰條例，將會受到何種處罰？","o":["處新臺幣 1,200 元以上 2,400 元以下罰鍰，並吊扣駕照。","處新臺幣 3,600 元以上，3 萬元以下罰鍰，並吊扣駕照。","處新臺幣 6,000 元以上，3 萬元以下罰鍰，並吊銷駕駛執照及吊扣該汽車牌照 6 個月"],"a":2,"e":"交通部官方標準答案為「處新臺幣 6,000 元以上，3 萬元以下罰鍰，並吊銷駕駛執照及吊扣該汽車牌照 6 個月」，建議搭配道路情境加深印象！"},{"id":"c_244","v":"car","c":"hazard","src":"汽車筆試 #244","q":"關於駕駛人聞消防車、救護車等緊急車輛警號而未避讓之處罰，下列敘述何者正確？","o":["未避讓但未造成事故者，處新臺幣 3,600 元罰鍰並記違規點數 1 點；若因而致人死傷，加重為處新臺幣 6,000 元至 3 萬元罰鍰並吊扣駕照。","無論是否造成事故，一律處新臺幣 1 萬元至 10 萬元罰鍰並吊銷駕照，以嚇阻駕駛人心存僥倖。","未避讓而未肇事者，處新臺幣 6,000 元以上 3 萬以下罰鍰；若因而致人死傷，加重為處新臺幣 1 萬元至 10 萬元罰緩，並吊銷駕駛執照及該汽車牌照"],"a":2,"e":"交通部官方標準答案為「未避讓而未肇事者，處新臺幣 6,000 元以上 3 萬以下罰鍰；若因而致人死傷，加重為處新臺幣 1 萬元至 10 萬元罰緩，並吊銷駕駛執照及該汽車牌照」，建議搭配道路情境加深印象！"},{"id":"c_245","v":"car","c":"rules","src":"汽車筆試 #245","q":"汽車行駛於非高、快速公路之一般道路上，若駕駛人或乘客未繫安全帶，應處駕駛人多少罰鍰？","o":["新臺幣 3,000 元。","新臺幣 1,000 元。","新臺幣1,500 元"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：新臺幣1,500 元。"},{"id":"c_246","v":"car","c":"rules","src":"汽車筆試 #246","q":"此交通指揮人員之手勢表示何意？","o":["左方來車右轉彎。","右方來車左轉彎。","左方來車左轉彎"],"a":1,"e":"交通部官方標準答案為「右方來車左轉彎。」，建議搭配道路情境加深印象！"},{"id":"c_249","v":"car","c":"signs","src":"汽車筆試 #249","q":"圖中用以促使車輛駕駛人減速慢行之標誌表示將近何處？","o":["休息站。","救護站。","岔路"],"a":2,"e":"交通部官方標準答案為「岔路」，建議搭配道路情境加深印象！"},{"id":"c_250","v":"car","c":"signs","src":"汽車筆試 #250","q":"三角形紅邊、白底、黑色圖案的交通標誌，其主要類別為何？","o":["注意標誌。","指示標誌。","警告標誌"],"a":2,"e":"交通部官方標準答案為「警告標誌」，建議搭配道路情境加深印象！"},{"id":"c_251","v":"car","c":"signs","src":"汽車筆試 #251","q":"在國道行駛時，看到交流道出口預告標誌下方標示「2,000m」或「2km」，代表什麼意義？","o":["代表該標誌至交流道出口之減速距離。","代表交流道的編號。","代表該標誌與前方交流道出口距離為 2,000 公尺"],"a":2,"e":"交通部官方標準答案為「代表該標誌與前方交流道出口距離為 2,000 公尺」，建議搭配道路情境加深印象！"},{"id":"c_253","v":"car","c":"rules","src":"汽車筆試 #253","q":"自中華民國 112 年 6 月 30日起，新考領之汽車駕駛執照，關於駕駛輕型機車之規定為何？","o":["仍可憑汽車駕駛執照駕駛輕型機車。","不得駕駛輕型機車。","僅限於偏遠地區可以駕駛輕型機車"],"a":1,"e":"交通部官方標準答案為「不得駕駛輕型機車。」，建議搭配道路情境加深印象！"},{"id":"c_254","v":"car","c":"signs","src":"汽車筆試 #254","q":"某路口同時禁止直行與左轉，僅允許車輛右轉，此時應設置下列何種標誌？","o":["設置「禁止左轉」禁制標誌即可，駕駛人自然會選擇右轉。","設置「僅准右轉通行」道路遵行標誌，以指示駕駛人僅能右轉。","同時設置「禁止左轉」與「禁止直行」兩面禁制標誌"],"a":1,"e":"交通部官方標準答案為「設置「僅准右轉通行」道路遵行標誌，以指示駕駛人僅能右轉。」，建議搭配道路情境加深印象！"},{"id":"c_255","v":"car","c":"rules","src":"汽車筆試 #255","q":"年滿 68 歲小型車職業駕駛人，若欲延長其職業駕駛執照有效期間至年滿 70 歲止，下列規定何者正確？","o":["只要依規定體格檢查判定合格，不論前一年是否有受處分紀錄，均可直接延長。","須前一年內未受吊扣駕駛執照處分，且體格檢查合格、檢附通過認知功能測驗或無失智症證明文件，得每年辦理換發或加註延長。","僅需檢附無患有失智症證明文件，即可一次換發有效期間為兩年之職業駕駛執照"],"a":1,"e":"交通部官方標準答案為「須前一年內未受吊扣駕駛執照處分，且體格檢查合格、檢附通過認知功能測驗或無失智症證明文件，得每年辦理換發或加註延長。」，建議搭配道路情境加深印象！"},{"id":"c_256","v":"car","c":"rules","src":"汽車筆試 #256","q":"未領有汽車駕駛執照之人，若違反道路交通管理處罰條例規定，而應受「吊扣」駕駛執照處分時，關於其考領執照之規定為何？","o":["只要繳清罰鍰，即可立即參加駕駛執照考驗。","在所規定之最長吊扣期間內，不得考領駕駛執照。","須接受違規再教育 1 個月後，方可參加駕駛執照考驗"],"a":1,"e":"交通部官方標準答案為「在所規定之最長吊扣期間內，不得考領駕駛執照。」，建議搭配道路情境加深印象！"},{"id":"c_257","v":"car","c":"hazard","src":"汽車筆試 #257","q":"執行任務中的消防車、救護車、警備車、工程救險車，在同向二車道以上之道路行駛時可行駛何處?","o":["限駕內側車道。","限駕外側車道。","內外側車道均可行駛"],"a":2,"e":"交通部官方標準答案為「內外側車道均可行駛」，建議搭配道路情境加深印象！"},{"id":"c_258","v":"car","c":"rules","src":"汽車筆試 #258","q":"受吊銷駕駛執照終身不得考領處分者，須先完成違規教育講習(重新申請考驗班)後，始得參加駕照考驗。請問汽車班應接受之講習時數為何？","o":["2 天，共 15 小時。","2.5 天，共 18 小時。","3 天，共 24 小時"],"a":1,"e":"交通部官方標準答案為「2.5 天，共 18 小時。」，建議搭配道路情境加深印象！"},{"id":"c_259","v":"car","c":"signs","src":"汽車筆試 #259","q":"「單行道」標誌與「道路遵行方向」標誌均為藍底白色箭頭，下列關於兩者差異之敘述，何者正確？","o":["「單行道」為圓形標誌，設於路口，指示該路口僅能朝箭頭方向行駛。","「道路遵行方向」為圓形標誌，設於路口，指示車輛應依箭頭方向行進；「單行道」為方形標誌，設於單向通行道路上，表示該路段僅允許同一方向行駛。","兩者僅名稱不同，功能與設置位置完全相同，可互相替代使用"],"a":1,"e":"交通部官方標準答案為「「道路遵行方向」為圓形標誌，設於路口，指示車輛應依箭頭方向行進；「單行道」為方形標誌，設於單向通行道路上，表示該路段僅允許同一方向行駛。」，建議搭配道路情境加深印象！"},{"id":"c_260","v":"car","c":"rules","src":"汽車筆試 #260","q":"汽車駕駛人駕駛汽車肇事致人受傷或死亡者，以下處置何者正確?","o":["逕行移動肇事汽車至路旁，不待案件當事人同意。","移除現場對我方不利之痕跡證據。","應即採取救護措施"],"a":2,"e":"交通部官方標準答案為「應即採取救護措施」，建議搭配道路情境加深印象！"},{"id":"c_262","v":"car","c":"rules","src":"汽車筆試 #262","q":"駕駛人依交通指揮人員停止手勢在路口等候後，見指揮人員變換手勢示意其方向通行，此時應如何起步？","o":["立即加速駛離，以免耽誤後方車輛通行。","起步前仍應注意路口內人車動態，確認安全後再平穩駛出。","應等候至少五秒確認手勢不再變換後，方可起步通行。"],"a":1,"e":"交通部官方標準答案為「起步前仍應注意路口內人車動態，確認安全後再平穩駛出。」，建議搭配道路情境加深印象！"},{"id":"c_263","v":"car","c":"rules","src":"汽車筆試 #263","q":"汽車駕駛人拆除消音器造成噪音，處罰鍰丶當場禁止其行駛丶吊扣汽車牌照多久?","o":["6 個月。","3 個月。","2 個月"],"a":0,"e":"交通部官方標準答案為「6 個月。」，建議搭配道路情境加深印象！"},{"id":"c_264","v":"car","c":"rules","src":"汽車筆試 #264","q":"癲癇疾病患者，檢具醫療院所醫師出具最近 2 年以上未發作診斷證明書者？","o":["仍不得報考駕照。","僅得報考機車駕照。","得報考機車及普通小型車駕照"],"a":2,"e":"交通部官方標準答案為「得報考機車及普通小型車駕照」，建議搭配道路情境加深印象！"},{"id":"c_265","v":"car","c":"hazard","src":"汽車筆試 #265","q":"夜間行車使用遠光燈時，下列何種情況應立即切換為近光燈？","o":["行經照明充足之市區道路時，可維持遠光燈以提高自身視野。","與對向來車交會或接近前方同向車輛時，應切換為近光燈，避免造成他人眩光。","僅在進入隧道時須切換為近光燈，其餘路段可全程使用遠光燈"],"a":1,"e":"交通部官方標準答案為「與對向來車交會或接近前方同向車輛時，應切換為近光燈，避免造成他人眩光。」，建議搭配道路情境加深印象！"},{"id":"c_266","v":"car","c":"rules","src":"汽車筆試 #266","q":"駕駛執照考驗，路考之及格分數為？","o":["60 分。","70 分。","80 分"],"a":1,"e":"交通部官方標準答案為「70 分。」，建議搭配道路情境加深印象！"},{"id":"c_267","v":"car","c":"rules","src":"汽車筆試 #267","q":"汽缸總排氣量未滿多少之機車不得行駛高速公路？","o":["未滿 450 立方公分。","未滿 550 立方公分。","未滿 650 立方公分"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：未滿 550 立方公分。。"},{"id":"c_268","v":"car","c":"rules","src":"汽車筆試 #268","q":"我國國道系統之路線編號，下列何者正確？","o":["國道一號為東西向高速公路。","國道三號為南北向高速公路。","國道五號為西部縱貫高速公路"],"a":1,"e":"交通部官方標準答案為「國道三號為南北向高速公路。」，建議搭配道路情境加深印象！"},{"id":"c_269","v":"car","c":"signs","src":"汽車筆試 #269","q":"同向車道間繪有白色虛線「車道線」與白色實線「禁止變換車道線」，關於兩者之差異，下列何者正確？","o":["白色虛線表示車輛可在安全情況下變換車道；白色實線表示禁止跨越變換車道。","白色虛線表示車道即將消失，應盡速匯入鄰近車道；白色實線表示可正常變換車道。","兩者功能相同，皆為劃分車道之用，虛線與實線僅為路段等級之區分"],"a":0,"e":"交通部官方標準答案為「白色虛線表示車輛可在安全情況下變換車道；白色實線表示禁止跨越變換車道。」，建議搭配道路情境加深印象！"},{"id":"c_270","v":"car","c":"rules","src":"汽車筆試 #270","q":"汽車行駛速度愈高，則愈省油，這個說法是否正確？","o":["正確，高速行駛可縮短時間，因此較省油。","正確，只要維持固定高速就一定最省油。","錯誤，車速過高會增加風阻與油耗"],"a":2,"e":"交通部官方標準答案為「錯誤，車速過高會增加風阻與油耗」，建議搭配道路情境加深印象！"},{"id":"c_271","v":"car","c":"signs","src":"汽車筆試 #271","q":"道路入口處設有「禁止四輪以上汽車進入」標誌，下列何種車輛可進入該路段？","o":["自用小客車，因屬小型車輛，不在管制範圍內。","普通重型機車，因非屬四輪以上之汽車。","小型貨車，因以載貨為目的，與一般汽車性質不同"],"a":1,"e":"交通部官方標準答案為「普通重型機車，因非屬四輪以上之汽車。」，建議搭配道路情境加深印象！"},{"id":"c_272","v":"car","c":"rules","src":"汽車筆試 #272","q":"高速公路及快速公路管理機關為何？","o":["交通部高速公路局及交通部公路局。","均為交通部公路局。","交通部運輸研究所"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：交通部高速公路局及交通部公路局。。"},{"id":"c_274","v":"car","c":"rules","src":"汽車筆試 #274","q":"汽車行駛應繳費之公路橋樑逃避繳費，並有致收費人員受傷或死亡者之情事者，應？","o":["扣留其車輛牌照 6 個月。","吊扣其駕駛執照 6 個月。","吊銷其駕駛執照"],"a":2,"e":"交通部官方標準答案為「吊銷其駕駛執照」，建議搭配道路情境加深印象！"},{"id":"c_275","v":"car","c":"signs","src":"汽車筆試 #275","q":"關於「禁止任何車輛進入」與「禁止通行」兩種禁制標誌之差異，下列敘述何者正確？","o":["「禁止任何車輛進入」禁止車輛及行人進入；「禁止通行」僅禁止車輛進入。","「禁止任何車輛進入」僅禁止車輛進入，行人不受限制；「禁止通行」則車輛或行人均禁止進入。","兩者管制對象完全相同，僅設置路段等級不同，可互相替代使用"],"a":1,"e":"交通部官方標準答案為「「禁止任何車輛進入」僅禁止車輛進入，行人不受限制；「禁止通行」則車輛或行人均禁止進入。」，建議搭配道路情境加深印象！"},{"id":"c_276","v":"car","c":"rules","src":"汽車筆試 #276","q":"駕駛人於倒車時，若發現視線受阻或無法由後視鏡完全確定車後狀況是否安全，下列何種作法最為正確？","o":["全神貫注盯著倒車影像或雷達，不需下車。","連續長按喇叭示警，並緩慢加速倒車。","應下車親自察看實際狀況後，再行倒車"],"a":2,"e":"交通部官方標準答案為「應下車親自察看實際狀況後，再行倒車」，建議搭配道路情境加深印象！"},{"id":"c_277","v":"car","c":"rules","src":"汽車筆試 #277","q":"汽車行駛至槽化線區域時，正確的行為為何？","o":["可停車上下客。","可臨時停車但不得久停。","不得進入或跨越"],"a":2,"e":"交通部官方標準答案為「不得進入或跨越」，建議搭配道路情境加深印象！"},{"id":"c_278","v":"car","c":"rules","src":"汽車筆試 #278","q":"關於領有國內駕駛執照之人申請換領「國際駕駛執照」的規定，下列敘述何者正確？","o":["換領國際駕照後，國內原有的駕駛執照即失效並由公路監理機關收回。","必須重新通過國際道路交通標誌考試後，方得領取。","在國內駕照有效期間內，得憑原照換領同等車類之國際駕照"],"a":2,"e":"交通部官方標準答案為「在國內駕照有效期間內，得憑原照換領同等車類之國際駕照」，建議搭配道路情境加深印象！"},{"id":"c_280","v":"car","c":"rules","src":"汽車筆試 #280","q":"汽缸總排氣量 550 立方公分以上之大型重型機車，下列敘述何者正確？","o":["可於任何道路及時段行駛高速公路。","駕駛技術優良即可不受道路限制行駛。","應依規定之道路及時段行駛，不得任意進入高速公路"],"a":2,"e":"交通部官方標準答案為「應依規定之道路及時段行駛，不得任意進入高速公路」，建議搭配道路情境加深印象！"},{"id":"c_281","v":"car","c":"rules","src":"汽車筆試 #281","q":"關於汽車牌照使用之規定，下列何者正確？","o":["可借用他車牌照行駛，但須經雙方同意。","汽車牌照不得偽造、變造、借供他車使用或使用他車牌照。","僅禁止偽造，借用他車牌照不在限制內"],"a":1,"e":"交通部官方標準答案為「汽車牌照不得偽造、變造、借供他車使用或使用他車牌照。」，建議搭配道路情境加深印象！"},{"id":"c_282","v":"car","c":"rules","src":"汽車筆試 #282","q":"汽車駕駛人肇事致人重傷或死亡而逃逸，其駕照處分為何？","o":["吊扣駕照 1 年。","吊銷駕照，且不得再考領，但符合特定條件者除外。","僅處罰鍰，不影響駕照"],"a":1,"e":"交通部官方標準答案為「吊銷駕照，且不得再考領，但符合特定條件者除外。」，建議搭配道路情境加深印象！"},{"id":"c_283","v":"car","c":"rules","src":"汽車筆試 #283","q":"利用汽車犯罪，經判決有期徒刑以上之刑確定者，將處：","o":["吊銷其駕照。","吊扣其駕照。","換發高風險駕駛執照"],"a":0,"e":"交通部官方標準答案為「吊銷其駕照。」，建議搭配道路情境加深印象！"},{"id":"c_284","v":"car","c":"rules","src":"汽車筆試 #284","q":"轉動汽車方向盤半圈以上時，應採用何種操作方法？","o":["平穩輸送式旋轉。","單手控制旋轉。","連續交叉旋轉"],"a":2,"e":"交通部官方標準答案為「連續交叉旋轉」，建議搭配道路情境加深印象！"},{"id":"c_285","v":"car","c":"rules","src":"汽車筆試 #285","q":"其出入口完全控制，中央分隔雙向行駛，除起迄點外，並與其他道路立體相交，專供汽車行駛之公路為何？","o":["高速公路。","快速道路。","匝道"],"a":0,"e":"交通部官方標準答案為「高速公路。」，建議搭配道路情境加深印象！"},{"id":"c_286","v":"car","c":"rules","src":"汽車筆試 #286","q":"車輛駕駛人駕車時，因疏忽致人死傷，除負行政責任外，亦應擔負以下何種責任？","o":["刑事責任。","民事責任。","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"c_287","v":"car","c":"rules","src":"汽車筆試 #287","q":"受終身不得考領駕駛執照之處分者，下列何者正確？","o":["一經處分即終身不得再考照。","符合條件且限制期間屆滿者，得重新申請報考駕照。","繳清罰鍰後即可立即恢復考照資格"],"a":1,"e":"交通部官方標準答案為「符合條件且限制期間屆滿者，得重新申請報考駕照。」，建議搭配道路情境加深印象！"},{"id":"c_288","v":"car","c":"rules","src":"汽車筆試 #288","q":"關於汽車學習駕駛證，下列何者正確？","o":["可依教練指示駕駛任何車種。","僅可學習指定車種，學習大型車汽車駕駛，應領有小型車駕駛執照。","取得後即可單獨上路練習"],"a":1,"e":"交通部官方標準答案為「僅可學習指定車種，學習大型車汽車駕駛，應領有小型車駕駛執照。」，建議搭配道路情境加深印象！"},{"id":"c_289","v":"car","c":"rules","src":"汽車筆試 #289","q":"抗拒執行交通勤務警察，或依法執行交通稽查任務人員之取締，因而引起傷害或死亡者，下列何者正確？","o":["僅處罰鍰及吊銷駕照，仍可重新考領駕照。","除罰鍰及吊銷駕照外，並終身不得考領駕照；但符合特定條件且已逾規定期間者，不在此限。","處罰鍰並吊扣牌照"],"a":1,"e":"交通部官方標準答案為「除罰鍰及吊銷駕照外，並終身不得考領駕照；但符合特定條件且已逾規定期間者，不在此限。」，建議搭配道路情境加深印象！"},{"id":"c_290","v":"car","c":"hazard","src":"汽車筆試 #290","q":"執行任務之消防車、警備車、工程救險車？","o":["在緊急狀況下可短暫停車，仍應遵守一般停車地點限制。","執行任務時，得依實際需要停車。","僅可停於不影響交通之地點，其餘仍須依一般停車規定辦理"],"a":1,"e":"交通部官方標準答案為「執行任務時，得依實際需要停車。」，建議搭配道路情境加深印象！"},{"id":"c_291","v":"car","c":"rules","src":"汽車筆試 #291","q":"我國公路路線編號系統，以編號之奇偶數區分道路走向，下列敘述何者正確？","o":["奇數編號代表東西向道路，偶數編號代表南北向道路。","奇數編號代表南北向道路，偶數編號代表東西向道路。","編號之奇偶數僅為流水序號，與道路走向無關"],"a":1,"e":"交通部官方標準答案為「奇數編號代表南北向道路，偶數編號代表東西向道路。」，建議搭配道路情境加深印象！"},{"id":"c_292","v":"car","c":"rules","src":"汽車筆試 #292","q":"車輛停車怠速之時間限制，下列何者正確？","o":["車輛停車時可持續怠速運轉，無時間限制。","行車時應盡量減少怠速，不但節能也可減少排放汙染物。","因為怕熱可待在冷氣開啟之車內"],"a":1,"e":"交通部官方標準答案為「行車時應盡量減少怠速，不但節能也可減少排放汙染物。」，建議搭配道路情境加深印象！"},{"id":"c_293","v":"car","c":"signs","src":"汽車筆試 #293","q":"有關高速公路或快速公路之行車標誌使用方式，下列何者正確？","o":["僅使用高速或快速公路專用標誌，不再使用一般行車標誌。","以高速或快速公路專用標誌為主，部分情形仍會使用一般行車標誌。","僅使用一般行車標誌，與一般道路無差異"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：以高速或快速公路專用標誌為主，部分情形仍會使用一般行車標誌。。"},{"id":"c_294","v":"car","c":"rules","src":"汽車筆試 #294","q":"汽車行駛於大眾捷運系統車輛共用通行之車道時，聞或見大眾捷運系統車輛臨近之聲號或燈光時，下列處置何者正確？","o":["應即依規定變換車道，避讓其優先通行，並不得在後跟隨迫近。但道路主管機關另有規定者，不在此限。","只要保持安全距離，可與捷運車輛並排於原車道行駛。","可加速在捷運車輛前方行駛，以利疏導車流"],"a":0,"e":"交通部官方標準答案為「應即依規定變換車道，避讓其優先通行，並不得在後跟隨迫近。但道路主管機關另有規定者，不在此限。」，建議搭配道路情境加深印象！"},{"id":"c_295","v":"car","c":"hazard","src":"汽車筆試 #295","q":"汽車行駛於長下坡，為避免煞車過度使用而失靈，駕駛人應如何操作最為安全？","o":["將排檔排入空檔滑行，以節省油耗。","保持 D 檔行駛，並使用腳踏板煞車控制車速。","將檔位排入低速檔，配合引擎煞車而勿過度使用腳煞車"],"a":2,"e":"交通部官方標準答案為「將檔位排入低速檔，配合引擎煞車而勿過度使用腳煞車」，建議搭配道路情境加深印象！"},{"id":"c_296","v":"car","c":"rules","src":"汽車筆試 #296","q":"小貨車因業務需求必須附載隨車作業人員時，其人數規定為何？","o":["包含駕駛人在內，最多不得超過 4 人。","車廂內有多寬，即可乘坐多少人。","除駕駛人外，不得超過 2 人"],"a":2,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：除駕駛人外，不得超過 2 人。"},{"id":"c_297","v":"car","c":"hazard","src":"汽車筆試 #297","q":"關於高速公路與快速公路之交通事故，各自由何單位全權負責處理？","o":["兩者皆統一由內政部警政署國道公路警察局處理。","高速公路由國道公路警察局處理；快速公路則由所轄縣、市政府警察機關或警政署指定機關處理。","皆由當地縣、市政府警察機關處理"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：高速公路由國道公路警察局處理；快速公路則由所轄縣、市政府警察機關或警政署指定機關處理。。"},{"id":"c_298","v":"car","c":"rules","src":"汽車筆試 #298","q":"參加汽車駕駛執照考驗時，筆試(交通規則)之及格標準為幾分？","o":["80 分。","85 分。","90 分"],"a":1,"e":"交通部官方標準答案為「85 分。」，建議搭配道路情境加深印象！"},{"id":"c_299","v":"car","c":"signs","src":"汽車筆試 #299","q":"圖片(梅花標誌)代表之路線編號意義為何？","o":["省道路線編號。","縣道路線編號。","國道路線編號"],"a":2,"e":"交通部官方標準答案為「國道路線編號」，建議搭配道路情境加深印象！"},{"id":"c_300","v":"car","c":"rules","src":"汽車筆試 #300","q":"為達到環保及節能減碳之駕駛習慣，開車時應儘量避免下列何種駕駛行為以減少油耗？","o":["尖峰時間通過車多、壅塞路線，且頻繁加減速。","提早規劃路線，避開擁擠路段並保持勻速行駛。","適當使用引擎煞車代替頻繁踩踏腳煞車"],"a":0,"e":"交通部官方標準答案為「尖峰時間通過車多、壅塞路線，且頻繁加減速。」，建議搭配道路情境加深印象！"},{"id":"c_301","v":"car","c":"rules","src":"汽車筆試 #301","q":"關於車輛配備之「駕駛輔助系統」，下列敘述何者正確？","o":["加入駕駛輔助功能之主要目的，是協助駕駛人在行駛過程中提高行車安全。","啟用後即可完全取代駕駛人判斷，駕駛人無須再注意路況。","啟用後即可不受道路速限與號誌指示拘束，由車輛自主判斷"],"a":0,"e":"交通部官方標準答案為「加入駕駛輔助功能之主要目的，是協助駕駛人在行駛過程中提高行車安全。」，建議搭配道路情境加深印象！"},{"id":"c_302","v":"car","c":"signs","src":"汽車筆試 #302","q":"汽車駕駛人行至有燈光號誌管制之交岔路口闖紅燈，並因而肇事致人重傷時，關於駕駛執照處分下列何者正確？","o":["無須另為駕駛執照處分。","除依闖紅燈規定處罰外，並吊扣其駕駛執照 3 個月至 6 個月。","一律吊銷其駕駛執照，並終身不得再考領"],"a":1,"e":"交通部官方標準答案為「除依闖紅燈規定處罰外，並吊扣其駕駛執照 3 個月至 6 個月。」，建議搭配道路情境加深印象！"},{"id":"c_303","v":"car","c":"hazard","src":"汽車筆試 #303","q":"汽車行駛涉水路段後，對於煞車系統有何影響？","o":["水會沖去煞車皮髒污，故煞車效能更佳。","煞車效能不變，無須特別注意。","水分會使煞車來令片與煞車盤間產生水膜，導致煞車效能大幅降低，應在安全狀況下輕踩煞車以摩擦生熱排除水分"],"a":2,"e":"交通部官方標準答案為「水分會使煞車來令片與煞車盤間產生水膜，導致煞車效能大幅降低，應在安全狀況下輕踩煞車以摩擦生熱排除水分」，建議搭配道路情境加深印象！"},{"id":"c_304","v":"car","c":"rules","src":"汽車筆試 #304","q":"關於領有學習駕駛證之學員，其道路駕駛規定何者正確？","o":["學習駕駛證可暫時充當駕駛執照，學員得隨時單獨開車上路，警察依法不得取締。","必須在有駕照的駕駛者或駕訓班合格教練陪同下，依規定之指定路線及時間內始得進行道路駕駛學習。","只要有合格駕駛執照的人陪同，即可開車上高速公路練習"],"a":1,"e":"交通部官方標準答案為「必須在有駕照的駕駛者或駕訓班合格教練陪同下，依規定之指定路線及時間內始得進行道路駕駛學習。」，建議搭配道路情境加深印象！"},{"id":"c_305","v":"car","c":"signs","src":"汽車筆試 #305","q":"圖片標誌代表之涵義為何？","o":["禁止進入。","讓路。","停車檢查"],"a":2,"e":"交通部官方標準答案為「停車檢查」，建議搭配道路情境加深印象！"},{"id":"c_306","v":"car","c":"signs","src":"汽車筆試 #306","q":"圖片標誌之涵義為何？","o":["指示前方設有渡口，備有渡船可供車輛過渡。","指示前方為停車檢查處所。","指示前方為機車專用道"],"a":0,"e":"交通部官方標準答案為「指示前方設有渡口，備有渡船可供車輛過渡。」，建議搭配道路情境加深印象！"},{"id":"c_307","v":"car","c":"rules","src":"汽車筆試 #307","q":"關於汽車駕駛行為與油耗、廢氣排放的關係，下列敘述何者錯誤？","o":["頻繁急加減速不僅危險，更是造成高油耗的主因。","急加減速次數愈多，排放的廢氣污染會愈嚴重。","只要車輛保養得宜，不論加減速多頻繁都不會影響廢氣排放量"],"a":2,"e":"交通部官方標準答案為「只要車輛保養得宜，不論加減速多頻繁都不會影響廢氣排放量」，建議搭配道路情境加深印象！"},{"id":"c_308","v":"car","c":"rules","src":"汽車筆試 #308","q":"小客車駕駛人附載幼童行駛於市區一般道路時，若未依規定將幼童安置於兒童安全椅上，下列何者為正確處分？","o":["處新臺幣 600～1,200 元罰鍰，並記違規點數 1 點。","處新臺幣 1,500 ～3,000 元罰鍰。","處新臺幣 3,000～6,000 元罰鍰，並吊扣駕駛執照 1 個月"],"a":1,"e":"機車載物口訣「高度不超肩、寬度不超把手10公分、車尾不超後輪軸50公分」。正解：處新臺幣 1,500 ～3,000 元罰鍰。。"},{"id":"c_309","v":"car","c":"rules","src":"汽車筆試 #309","q":"關於汽車車速與駕駛人視野的關係，下列敘述何者正確？","o":["車速愈快，駕駛人的視野愈大，兩邊景物愈易看清。","車速愈快，駕駛人的可見視野會越狹窄，周邊物體容易模糊。","視野大小僅與擋風玻璃大小有關，與車速毫無關係。題號答"],"a":1,"e":"交通部官方標準答案為「車速愈快，駕駛人的可見視野會越狹窄，周邊物體容易模糊。」，建議搭配道路情境加深印象！"},{"id":"c_310","v":"car","c":"rules","src":"汽車筆試 #310","q":"駕駛人駕車行經設有行人穿越道之路口，發現有行人正準備穿越時，下列處置何者正確？","o":["應在行人穿越道前停讓行人優先通行，待行人安全通過後再起步。","預判行人通過速度後加速通過，以減少對後方車流之影響。","鳴按喇叭警示行人退讓，俟車輛通過後行人再行穿越"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應在行人穿越道前停讓行人優先通行，待行人安全通過後再起步。。"},{"id":"c_311","v":"car","c":"rules","src":"汽車筆試 #311","q":"乘客遺留財物在車上，應：","o":["通知乘客並可索取其物價值十分之一以上的報酬","捐贈公益團體幫助弱勢。","送交附近警察機關招領"],"a":2,"e":"交通部官方標準答案為「送交附近警察機關招領」，建議搭配道路情境加深印象！"},{"id":"c_312","v":"car","c":"rules","src":"汽車筆試 #312","q":"客車上下乘客應在：","o":["右邊路側。","左邊路側。","任意停放即可"],"a":0,"e":"交通部官方標準答案為「右邊路側。」，建議搭配道路情境加深印象！"},{"id":"c_313","v":"car","c":"signs","src":"汽車筆試 #313","q":"駕駛人駕車進入道路施工路段，前方設有施工警告標誌及交通錐排列縮減車道，下列駕駛行為何者正確？","o":["提前依指示變換車道，並依施工區公告速限減速通過，注意施工人員動態。","確認後方無車時，可由原車道直接加速通過縮減段。","跨越交通錐至原本封閉車道行駛，可避開壅塞車流"],"a":0,"e":"交通部官方標準答案為「提前依指示變換車道，並依施工區公告速限減速通過，注意施工人員動態。」，建議搭配道路情境加深印象！"},{"id":"c_314","v":"car","c":"rules","src":"汽車筆試 #314","q":"駕駛人欲建立安全的用路習慣，下列何項做法最為適當？","o":["全程遵守交通規則，不因路況順暢、車流稀少或時間緊迫而違規。","視當下狀況彈性調整，例如深夜無車時可不停紅燈以節省時間。","路口無監視器時可加速通過，以提升通勤效率"],"a":0,"e":"交通部官方標準答案為「全程遵守交通規則，不因路況順暢、車流稀少或時間緊迫而違規。」，建議搭配道路情境加深印象！"},{"id":"c_315","v":"car","c":"rules","src":"汽車筆試 #315","q":"駕駛人駕車於市區道路行駛時，前方路旁停有大型車輛或設有施工圍籬，導致視線受遮蔽而無法看清前方狀況時，下列駕駛行為何者最為正確？","o":["應降低車速並保持高度警覺，預防有行人、機車或自行車自遮蔽物後方突然出現，以保留足夠之反應距離與煞車時間。","應儘量靠近遮蔽物緩慢通過，藉以縮小視線死角範圍並擴大觀察視角，待確認遮蔽物後方無來人或車輛後再加速駛離。","因己方行駛於主車道具優先路權，自遮蔽物後方出現之人或車應主動注意主車道車流，駕駛人只要維持原速並隨時準備煞車即可"],"a":0,"e":"交通部官方標準答案為「應降低車速並保持高度警覺，預防有行人、機車或自行車自遮蔽物後方突然出現，以保留足夠之反應距離與煞車時間。」，建議搭配道路情境加深印象！"},{"id":"c_316","v":"car","c":"rules","src":"汽車筆試 #316","q":"根據國際 OECD 研究，汽車與行人、機車或自行車發生碰撞時，當撞擊速度由時速 30 公里提高至時速 50 公里，被撞用路人之死亡機率變化為何？","o":["由約 10%增加至約 30%，速度增加之影響呈線性比例。","由約 10%大幅增加至約 80%，速度增加之影響呈非線性陡升。","由約 20%增加至約 50%，速度增加之影響相對溫和。"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：由約 10%大幅增加至約 80%，速度增加之影響呈非線性陡升。。"},{"id":"c_317","v":"car","c":"rules","src":"汽車筆試 #317","q":"跟前車行到鐵路平交道前應該：","o":["減速慢行與前車保持適當距離。","與平常一樣行駛。","加速通過平交道"],"a":0,"e":"交通部官方標準答案為「減速慢行與前車保持適當距離。」，建議搭配道路情境加深印象！"},{"id":"c_318","v":"car","c":"signs","src":"汽車筆試 #318","q":"駕駛人因塞車，發現前方路口號誌已轉為黃燈，此時最適當的做法是：","o":["評估已接近停止線且車速較快，不易安全煞停，因此加速通過。","仍應減速停車等候下一個綠燈。","切換至旁邊車道加速通過，以減少路口滯留時間"],"a":1,"e":"交通部官方標準答案為「仍應減速停車等候下一個綠燈。」，建議搭配道路情境加深印象！"},{"id":"c_319","v":"car","c":"rules","src":"汽車筆試 #319","q":"行車中發現後方車輛持續逼近且頻繁閃燈催促，此時最適當的做法是：","o":["適當減速，靠右讓出車道，讓後車先行通過。","加速拉開與後車的距離，以維護行車安全。","維持原速不予理會，避免助長對方逼車行為"],"a":0,"e":"交通部官方標準答案為「適當減速，靠右讓出車道，讓後車先行通過。」，建議搭配道路情境加深印象！"},{"id":"c_320","v":"car","c":"rules","src":"汽車筆試 #320","q":"在駕車時，如發現有人牽著動物橫越道路時應:","o":["按鳴喇叭，促其趕快通過。","加速搶越通過。","暫停，待其通過後再前進"],"a":2,"e":"交通部官方標準答案為「暫停，待其通過後再前進」，建議搭配道路情境加深印象！"},{"id":"c_321","v":"car","c":"rules","src":"汽車筆試 #321","q":"駕車行經泥濘或積水地段正有行人行走時應：","o":["減速慢行，避免污水濺及行人。","加速衝過積水。","連續按鳴喇叭及變換燈光，迫使行人讓道"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，避免污水濺及行人。。"},{"id":"c_322","v":"car","c":"rules","src":"汽車筆試 #322","q":"遇老弱婦孺身心障礙者乘搭客車時應：","o":["婉拒乘載。","待全部上車坐穩後再行開車。","可以趁機加倍收費"],"a":1,"e":"交通部官方標準答案為「待全部上車坐穩後再行開車。」，建議搭配道路情境加深印象！"},{"id":"c_323","v":"car","c":"rules","src":"汽車筆試 #323","q":"長隧道內設置停車彎，其目的是供：","o":["停車休息。","故障車輛停放。","前車阻路超車用"],"a":1,"e":"交通部官方標準答案為「故障車輛停放。」，建議搭配道路情境加深印象！"},{"id":"c_324","v":"car","c":"rules","src":"汽車筆試 #324","q":"汽車行駛於長隧道內：","o":["可以任意變換車道。","不可以任意變換車道。","若因車道壅塞，可以變換至車輛較少之車道"],"a":1,"e":"交通部官方標準答案為「不可以任意變換車道。」，建議搭配道路情境加深印象！"},{"id":"c_325","v":"car","c":"rules","src":"汽車筆試 #325","q":"汽車定期檢驗，逾期一個月以上者，應處罰：","o":["罰鍰及吊扣牌照。","吊銷牌照。","罰鍰"],"a":0,"e":"交通部官方標準答案為「罰鍰及吊扣牌照。」，建議搭配道路情境加深印象！"},{"id":"c_326","v":"car","c":"rules","src":"汽車筆試 #326","q":"汽車駕駛人，允許無駕駛執照之人，駕駛其車輛者應處罰：","o":["吊扣其駕駛執照。","吊銷其駕駛執照。","吊銷其車輛牌照"],"a":0,"e":"交通部官方標準答案為「吊扣其駕駛執照。」，建議搭配道路情境加深印象！"},{"id":"c_327","v":"car","c":"rules","src":"汽車筆試 #327","q":"汽車駕駛人駕駛汽車肇事致人受傷或死亡，應即時處理，如肇事致人重傷或死亡而逃逸者：","o":["吊銷駕駛執照，並終身不得再考領。","應予罰鍰。","吊扣駕照 1 年"],"a":0,"e":"交通部官方標準答案為「吊銷駕駛執照，並終身不得再考領。」，建議搭配道路情境加深印象！"},{"id":"c_328","v":"car","c":"rules","src":"汽車筆試 #328","q":"營業車(營業大客車除外)每年檢驗次數，應為：","o":["出廠年份未滿 5 年者，每年至少檢驗 1 次; 5 年以上者，每年至少檢驗 2 次。","出廠年份滿 3 年以上者，每年至少檢驗 1 次。","出廠年份未滿 5 年者，每年至少檢驗 2 次"],"a":0,"e":"交通部官方標準答案為「出廠年份未滿 5 年者，每年至少檢驗 1 次; 5 年以上者，每年至少檢驗 2 次。」，建議搭配道路情境加深印象！"},{"id":"c_329","v":"car","c":"rules","src":"汽車筆試 #329","q":"汽車檢驗分 3 種：","o":["停駛、定期、臨時檢驗。","申請牌照、定期、臨時檢驗。","報廢、排煙(氣)、定期檢驗"],"a":1,"e":"交通部官方標準答案為「申請牌照、定期、臨時檢驗。」，建議搭配道路情境加深印象！"},{"id":"c_330","v":"car","c":"rules","src":"汽車筆試 #330","q":"未滿 60 歲職業汽車駕駛人之職業駕駛執照，應自發照之日起，每滿幾年審驗 1 次：","o":["1 年。","2 年。","3 年"],"a":2,"e":"交通部官方標準答案為「3 年」，建議搭配道路情境加深印象！"},{"id":"c_331","v":"car","c":"rules","src":"汽車筆試 #331","q":"領有學習駕駛證者應在何處學習駕駛：","o":["駕駛學習場內或依公路或市區道路主管機關指定之道路及時間內為之。","快速道路上。","高速公路"],"a":0,"e":"交通部官方標準答案為「駕駛學習場內或依公路或市區道路主管機關指定之道路及時間內為之。」，建議搭配道路情境加深印象！"},{"id":"c_332","v":"car","c":"rules","src":"汽車筆試 #332","q":"自用小客車領有牌照，其出廠年份未滿幾年者，免予定期檢驗：","o":["4 年。","5 年。","6 年"],"a":1,"e":"交通部官方標準答案為「5 年。」，建議搭配道路情境加深印象！"},{"id":"c_333","v":"car","c":"rules","src":"汽車筆試 #333","q":"因患病、出國等事由，職業駕駛執照未能按時審驗時，可持原照及有關證明，向當地公路監理機關申請補辦審驗，但須在病癒或回國後：","o":["1 個月內。","3 個月內。","6 個月內"],"a":2,"e":"交通部官方標準答案為「6 個月內」，建議搭配道路情境加深印象！"},{"id":"c_334","v":"car","c":"rules","src":"汽車筆試 #334","q":"應考小型車普通駕駛執照者，須有學習駕駛多少時間之經歷：","o":["6 個月以上。","3 個月以上。","2 個月以上"],"a":1,"e":"交通部官方標準答案為「3 個月以上。」，建議搭配道路情境加深印象！"},{"id":"c_335","v":"car","c":"rules","src":"汽車筆試 #335","q":"應考小型車職業駕駛執照者，須有學習駕駛經歷：","o":["6 個月以上或領有小型車普通駕駛執照 3 個月以上。","9 個月以上。","10 個月"],"a":0,"e":"交通部官方標準答案為「6 個月以上或領有小型車普通駕駛執照 3 個月以上。」，建議搭配道路情境加深印象！"},{"id":"c_336","v":"car","c":"rules","src":"汽車筆試 #336","q":"託人代考駕照者，單就報考人之處分為：","o":["取消報考人之考試資格，註銷已領有之駕駛執照，且自查獲之日起 5 年內不能再行報考。","3 個月內不准再報考。","半年內不准再報考"],"a":0,"e":"交通部官方標準答案為「取消報考人之考試資格，註銷已領有之駕駛執照，且自查獲之日起 5 年內不能再行報考。」，建議搭配道路情境加深印象！"},{"id":"c_337","v":"car","c":"rules","src":"汽車筆試 #337","q":"癲癇疾病患者，檢具醫療院所醫師出具最近二年以上未發作診斷證明書者：","o":["得參加駕駛執照考驗。","不可參加普通駕駛執照考驗。","沒有特別規定"],"a":0,"e":"交通部官方標準答案為「得參加駕駛執照考驗。」，建議搭配道路情境加深印象！"},{"id":"c_338","v":"car","c":"rules","src":"汽車筆試 #338","q":"臨時停車停止時間：","o":["未滿 3 分鐘。","未滿 5 分鐘。","未滿 10 分鐘"],"a":0,"e":"交通部官方標準答案為「未滿 3 分鐘。」，建議搭配道路情境加深印象！"},{"id":"c_341","v":"car","c":"rules","src":"汽車筆試 #341","q":"汽車駕駛人駕車，違反道路交通安全規則，因而肇事致人死亡者：","o":["吊扣行車執照。","吊扣駕駛執照。","吊銷駕駛執照"],"a":2,"e":"交通部官方標準答案為「吊銷駕駛執照」，建議搭配道路情境加深印象！"},{"id":"c_342","v":"car","c":"rules","src":"汽車筆試 #342","q":"汽車駕駛人駕駛汽車肇事，雖無人受傷或死亡，卻未依規定處置且逃逸者，除處罰鍰外，並：","o":["吊扣行車執照。","吊扣駕駛執照。","吊銷駕駛執照"],"a":1,"e":"交通部官方標準答案為「吊扣駕駛執照。」，建議搭配道路情境加深印象！"},{"id":"c_343","v":"car","c":"signs","src":"汽車筆試 #343","q":"駕駛人不在未劃分標線道路之中央右側駕車者，應處：","o":["吊扣駕駛執照。","罰鍰。","吊扣行車執照"],"a":1,"e":"交通部官方標準答案為「罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_344","v":"car","c":"hazard","src":"汽車筆試 #344","q":"消防栓、消防車出入口，多少距離以內不得臨時停車：","o":["10 公尺。","5 公尺。","15 公尺"],"a":1,"e":"交通部官方標準答案為「5 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_345","v":"car","c":"rules","src":"汽車筆試 #345","q":"汽車駛近學校、醫院等處時：","o":["多按鳴喇叭，使學生或病人等注意。","除遇有緊急或危險情況外，不得按鳴喇叭。","只能按喇叭 1 短聲"],"a":1,"e":"交通部官方標準答案為「除遇有緊急或危險情況外，不得按鳴喇叭。」，建議搭配道路情境加深印象！"},{"id":"c_346","v":"car","c":"signs","src":"汽車筆試 #346","q":"汽車行經設有學校、醫院標誌之路段，應該：","o":["減速慢行，作隨時停車之準備。","多按鳴喇叭，使行人注意。","加速通過，以免人車擁塞"],"a":0,"e":"交通部官方標準答案為「減速慢行，作隨時停車之準備。」，建議搭配道路情境加深印象！"},{"id":"c_347","v":"car","c":"rules","src":"汽車筆試 #347","q":"在市區交通頻繁之道路：","o":["按鳴喇叭兩長聲後，可以超車。","按鳴喇叭兩短聲後，可以超車。","不可按鳴喇叭或超車"],"a":2,"e":"交通部官方標準答案為「不可按鳴喇叭或超車」，建議搭配道路情境加深印象！"},{"id":"c_348","v":"car","c":"rules","src":"汽車筆試 #348","q":"領有臨時牌照之車輛：","o":["不得載運客貨收費營業。","可以載貨營業。","無規定"],"a":0,"e":"交通部官方標準答案為「不得載運客貨收費營業。」，建議搭配道路情境加深印象！"},{"id":"c_349","v":"car","c":"rules","src":"汽車筆試 #349","q":"前行車駕駛人聞後行車超車之喇叭聲，如車前路況無障礙時：","o":["應減速靠邊或表示允讓。","不必避讓。","加速行駛"],"a":0,"e":"交通部官方標準答案為「應減速靠邊或表示允讓。」，建議搭配道路情境加深印象！"},{"id":"c_350","v":"car","c":"hazard","src":"汽車筆試 #350","q":"聞有消防車、救護車、警備車、工程救險車、毒性化學物質災害事故應變車等之警號時，不論來自何方，應：","o":["立即避讓。","不須避讓。","只要不跨線行駛，就不必避讓"],"a":0,"e":"交通部官方標準答案為「立即避讓。」，建議搭配道路情境加深印象！"},{"id":"c_351","v":"car","c":"rules","src":"汽車筆試 #351","q":"鐵路平交道遮斷器未放下，或看守人員未表示停止時，應該：","o":["仍應看、聽鐵路兩端確無火車駛來，始得通過。","加速通過。","俟看守人表示後通過"],"a":0,"e":"交通部官方標準答案為「仍應看、聽鐵路兩端確無火車駛來，始得通過。」，建議搭配道路情境加深印象！"},{"id":"c_353","v":"car","c":"rules","src":"汽車筆試 #353","q":"使用偽造、變造、或矇領之牌照者，應處：","o":["罰鍰並禁止其行駛。","扣繳牌照。","罰鍰，扣繳牌照並當場移置保管該汽車"],"a":2,"e":"交通部官方標準答案為「罰鍰，扣繳牌照並當場移置保管該汽車」，建議搭配道路情境加深印象！"},{"id":"c_354","v":"car","c":"rules","src":"汽車筆試 #354","q":"汽車駕駛人有下列情形之一者，應施以道路交通安全講習：","o":["闖越鐵路平交道。","於交岔路口 10 公尺內臨時停車。","變換車道時，未注意安全距離"],"a":0,"e":"交通部官方標準答案為「闖越鐵路平交道。」，建議搭配道路情境加深印象！"},{"id":"c_355","v":"car","c":"rules","src":"汽車筆試 #355","q":"領有牌照之自用小客車，除使用液化石油氣及壓縮天然氣為燃料者外，檢驗次數應為：","o":["出廠年份未滿 5 年者，免定期檢驗；5 年以上未滿 10 年者，每年至少檢驗 1 次；10 年以上者每年至少檢驗 2 次。","出廠年份 10 年以上者每年至少檢驗 3 次。","出廠年份未滿 5 年者，每年至少檢驗 2 次"],"a":0,"e":"交通部官方標準答案為「出廠年份未滿 5 年者，免定期檢驗；5 年以上未滿 10 年者，每年至少檢驗 1 次；10 年以上者每年至少檢驗 2 次。」，建議搭配道路情境加深印象！"},{"id":"c_356","v":"car","c":"rules","src":"汽車筆試 #356","q":"小型車駕駛執照吊扣期間駕駛小型車者，除處新臺幣 36,000～60,000 元罰鍰，並當場移置保管該汽車外，並應：","o":["再吊扣其行照。","再吊扣其駕照。","吊銷其駕照"],"a":2,"e":"交通部官方標準答案為「吊銷其駕照」，建議搭配道路情境加深印象！"},{"id":"c_357","v":"car","c":"rules","src":"汽車筆試 #357","q":"於身心障礙專用停車位違規停車者：","o":["罰鍰。","吊扣牌照。","勸導"],"a":0,"e":"交通部官方標準答案為「罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_358","v":"car","c":"rules","src":"汽車筆試 #358","q":"牌照借供他車使用或使用他車牌照行駛者，除罰鍰外，並應：","o":["吊扣牌照。","吊銷牌照。","沒入車輛"],"a":1,"e":"交通部官方標準答案為「吊銷牌照。」，建議搭配道路情境加深印象！"},{"id":"c_359","v":"car","c":"rules","src":"汽車筆試 #359","q":"汽車駕駛人行駛高速公路、快速公路而不遵守管制規定，經當場舉發之處罰：","o":["記點不罰鍰。","罰鍰並違規記點。","罰鍰"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：罰鍰並違規記點。。"},{"id":"c_360","v":"car","c":"rules","src":"汽車筆試 #360","q":"在鐵路平交道超車、迴車、倒車或停車者，應處以：","o":["罰鍰。","罰鍰並違規記點。","罰鍰並吊扣駕照"],"a":2,"e":"交通部官方標準答案為「罰鍰並吊扣駕照」，建議搭配道路情境加深印象！"},{"id":"c_361","v":"car","c":"rules","src":"汽車筆試 #361","q":"強行闖越鐵路平交道之處罰是：","o":["罰鍰並吊扣駕照。","吊銷駕照。","罰鍰"],"a":0,"e":"交通部官方標準答案為「罰鍰並吊扣駕照。」，建議搭配道路情境加深印象！"},{"id":"c_362","v":"car","c":"rules","src":"汽車筆試 #362","q":"汽車駕駛人因違規記點，2 年內經吊扣駕駛執照 2 次，再違反記點規定者，處以：","o":["吊扣其駕駛執照。","吊銷其駕駛執照。","罰鍰"],"a":1,"e":"交通部官方標準答案為「吊銷其駕駛執照。」，建議搭配道路情境加深印象！"},{"id":"c_363","v":"car","c":"rules","src":"汽車筆試 #363","q":"占用道路之廢棄車輛，經民眾檢舉或由警察機關、環境保護主管機關查報後，由警察機關通知車主限期處理而屆期未清理者：","o":["環保機關可移置保管，並可向車主收取費用。","任其占用。","直接銷毀"],"a":0,"e":"交通部官方標準答案為「環保機關可移置保管，並可向車主收取費用。」，建議搭配道路情境加深印象！"},{"id":"c_364","v":"car","c":"rules","src":"汽車筆試 #364","q":"占用道路之廢棄車輛，由環保單位或委託民間單位移置保管，經公告多久無人認領，可依廢棄物清除：","o":["1 個月。","2 個月。","3 個月"],"a":0,"e":"交通部官方標準答案為「1 個月。」，建議搭配道路情境加深印象！"},{"id":"c_365","v":"car","c":"rules","src":"汽車筆試 #365","q":"逕行舉發汽車超速行駛時，其違規地點相距：","o":["14 公里以上。","8 公里以上。","6 公里以上。得連續舉發之，但其違規地點在隧道內者，不在此限"],"a":2,"e":"交通部官方標準答案為「6 公里以上。得連續舉發之，但其違規地點在隧道內者，不在此限」，建議搭配道路情境加深印象！"},{"id":"c_366","v":"car","c":"rules","src":"汽車筆試 #366","q":"汽車所有人或汽車駕駛人接獲違反道路交通管理事件通知單後，於","o":["10 日。","30 日。","50 日。內得不經裁決，逕依處罰條例第 92 條第 4 項之罰鍰基準規定，向指定之處所繳納結案"],"a":1,"e":"交通部官方標準答案為「30 日。」，建議搭配道路情境加深印象！"},{"id":"c_367","v":"car","c":"rules","src":"汽車筆試 #367","q":"小客車前座或貨車駕駛室乘人超過規定人數者，處汽車駕駛人：","o":["吊扣駕照。","罰鍰。","罰鍰並吊扣駕照"],"a":1,"e":"交通部官方標準答案為「罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_368","v":"car","c":"rules","src":"汽車筆試 #368","q":"汽車肇事逃逸案件，經通知汽車所有人到場說明，無故不到場說明，或不提供汽車駕駛人相關資料者：","o":["吊銷該汽車牌照。","吊扣該汽車牌照。","吊扣汽車所有人駕照"],"a":1,"e":"交通部官方標準答案為「吊扣該汽車牌照。」，建議搭配道路情境加深印象！"},{"id":"c_370","v":"car","c":"rules","src":"汽車筆試 #370","q":"受處分人，如有不服處罰之裁決者，應以原處分機關為被告，逕向管轄之高等行政法院地方行政訴訟庭提起訴訟；其中撤銷訴訟之提起，應於裁決書送達後：","o":["10 日。","20 日。","30 日。之不變期間內為之"],"a":2,"e":"交通部官方標準答案為「30 日。之不變期間內為之」，建議搭配道路情境加深印象！"},{"id":"c_371","v":"car","c":"rules","src":"汽車筆試 #371","q":"下列何種違規行為得對汽車所有人逕行舉發處罰：","o":["無照駕駛。","酒醉駕車。","違規停車而駕駛人不在場"],"a":2,"e":"交通部官方標準答案為「違規停車而駕駛人不在場」，建議搭配道路情境加深印象！"},{"id":"c_372","v":"car","c":"rules","src":"汽車筆試 #372","q":"拼裝車輛未經核准領用牌證行駛或報廢車仍行駛道路者，其車輛：","o":["沒入之並罰鍰。","公告拍賣之。","繳清罰鍰後始得領回"],"a":0,"e":"交通部官方標準答案為「沒入之並罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_373","v":"car","c":"rules","src":"汽車筆試 #373","q":"汽車駕駛人無照駕駛大貨車、大客車、聯結車之行為，經舉發後除罰鍰外，並：","o":["吊銷牌照。","當場禁止其駕駛。","車輛沒入"],"a":1,"e":"交通部官方標準答案為「當場禁止其駕駛。」，建議搭配道路情境加深印象！"},{"id":"c_374","v":"car","c":"rules","src":"汽車筆試 #374","q":"駕駛汽車行駛於高速公路或快速公路，汽車駕駛人、前座或小型車後座乘客未繫安全帶者，將處駕駛人罰鍰新臺幣：","o":["1,000～ 2,000 元。","1,500～3,000 元。","3,000～6,000 元"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：3,000～6,000 元。"},{"id":"c_375","v":"car","c":"rules","src":"汽車筆試 #375","q":"違規停車經舉發後仍未改正，每逾：","o":["1 小時。","2 小時。","半小時。得連續舉發"],"a":1,"e":"交通部官方標準答案為「2 小時。」，建議搭配道路情境加深印象！"},{"id":"c_376","v":"car","c":"rules","src":"汽車筆試 #376","q":"逕行舉發汽車超速行駛時，其：","o":["違規時間相隔 4 分鐘以上或行駛經過 1 個路口以上。","違規時間相隔 5 分鐘以上或行駛經過 1 個路口以上。","違規地點相距 6 公里以上、違規時間相隔 6 分鐘以上或行駛經過 1 個路口以上。得連續舉發之。但其違規地點在隧道內者，不在此限"],"a":2,"e":"交通部官方標準答案為「違規地點相距 6 公里以上、違規時間相隔 6 分鐘以上或行駛經過 1 個路口以上。得連續舉發之。但其違規地點在隧道內者，不在此限」，建議搭配道路情境加深印象！"},{"id":"c_377","v":"car","c":"rules","src":"汽車筆試 #377","q":"汽車駕駛人違規併排停車將處罰鍰新臺幣：","o":["1,200 元以上 3,000 元以下。","1,800 元以上 3,000 元以下。","2,400 元以上 3,000 元以下。"],"a":1,"e":"交通部官方標準答案為「1,800 元以上 3,000 元以下。」，建議搭配道路情境加深印象！"},{"id":"c_378","v":"car","c":"rules","src":"汽車筆試 #378","q":"汽車駕駛人無正當理由，不依規定接受道路交通安全講習者，處新臺幣 1,800 元罰鍰，經再通知依限參加講習，逾期 6 個月以上仍不參加者，應罰：","o":["吊扣行車執照。","吊銷駕駛執照。","吊扣駕駛執照"],"a":2,"e":"交通部官方標準答案為「吊扣駕駛執照」，建議搭配道路情境加深印象！"},{"id":"c_379","v":"car","c":"rules","src":"汽車筆試 #379","q":"汽車所有人或駕駛人於辦理車輛過戶、停駛、復駛、繳交牌照、註銷牌照、換發牌照或駕駛執照前：","o":["應。","不需要。","沒規定。繳清未結之違規罰鍰"],"a":0,"e":"交通部官方標準答案為「應。」，建議搭配道路情境加深印象！"},{"id":"c_380","v":"car","c":"rules","src":"汽車筆試 #380","q":"高速或快速公路匝道上速度限制每小時為：","o":["20 公里。","30 公里。","應依速限標誌指示"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應依速限標誌指示。"},{"id":"c_381","v":"car","c":"rules","src":"汽車筆試 #381","q":"在高速公路最高速限每小時 90 公里以上之路段，行駛速率低於每小時：","o":["60 公里。","70 公里。","80 公里。之較慢速小型車，應行駛於外側車道"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：80 公里。之較慢速小型車，應行駛於外側車道。"},{"id":"c_382","v":"car","c":"rules","src":"汽車筆試 #382","q":"在高速或快速公路同一車道上行駛之小型車輛時速在 70 公里時，前後兩車間最少距離應為：","o":["15 公尺。","25 公尺。","35 公尺"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：35 公尺。"},{"id":"c_383","v":"car","c":"rules","src":"汽車筆試 #383","q":"大型車輛在高速或快速公路行駛，應在：","o":["內側車道行駛。","外側車道行駛。","可以任意在內外側車道行駛"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：外側車道行駛。。"},{"id":"c_384","v":"car","c":"rules","src":"汽車筆試 #384","q":"汽車在高速或快速公路行駛中：","o":["不得利用路肩超車。","可以利用路肩超車。","僅能利用加速車道超車"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：不得利用路肩超車。。"},{"id":"c_385","v":"car","c":"rules","src":"汽車筆試 #385","q":"正常天候下，高速或快速公路之最高行車速度限制為：","o":["120 公里/小時。","110 公里/小時。","應依速限標誌指示"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應依速限標誌指示。"},{"id":"c_386","v":"car","c":"hazard","src":"汽車筆試 #386","q":"濃霧、濃煙、大雨、強風，致能見度甚低時在高速或快速公路行駛之車輛時速：","o":["應保持最低速度限制 60 公里以上。","應以低於 40 公里行駛或暫停路肩，並顯示危險警告燈。","應維持正常速度行車"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應以低於 40 公里行駛或暫停路肩，並顯示危險警告燈。。"},{"id":"c_387","v":"car","c":"rules","src":"汽車筆試 #387","q":"在單車道之匝道及加減速車道上駕駛車輛：","o":["可以超車。","不得超車。","可以暫停行駛"],"a":1,"e":"交通部官方標準答案為「不得超車。」，建議搭配道路情境加深印象！"},{"id":"c_388","v":"car","c":"rules","src":"汽車筆試 #388","q":"在高速或快速公路行車錯過了出口匝道：","o":["暫停路旁，等待後方無來車，就可以迴轉下匝道。","繼續往前駛至次一出口。","暫停路旁，等待後方無來車，就可以倒車下匝道"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：繼續往前駛至次一出口。。"},{"id":"c_389","v":"car","c":"signs","src":"汽車筆試 #389","q":"梅花型的交通標誌是：","o":["設在道路旁的裝飾圖案。","重要公路的表示。","國道標誌圖案"],"a":2,"e":"交通部官方標準答案為「國道標誌圖案」，建議搭配道路情境加深印象！"},{"id":"c_390","v":"car","c":"rules","src":"汽車筆試 #390","q":"高速或快速公路之內側車道為超車道，但小型車輛於不堵塞行車之狀況下：","o":["可以慢速。","不可以。","得以該路段容許之最高速限。行駛於內側車道"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：得以該路段容許之最高速限。行駛於內側車道。"},{"id":"c_391","v":"car","c":"rules","src":"汽車筆試 #391","q":"一般交通秩序會混亂，因而造成交通堵塞、癱瘓甚至造成車禍，其主要原因在於：","o":["駕駛人或用路人不遵守交通規則。","車輛數量太多。","道路路面不寬敞"],"a":0,"e":"交通部官方標準答案為「駕駛人或用路人不遵守交通規則。」，建議搭配道路情境加深印象！"},{"id":"c_392","v":"car","c":"rules","src":"汽車筆試 #392","q":"車禍之發生大都是人為因素不遵守交通規則疏忽造成，因此應加強何者為先：","o":["交通規則教育訓練，培養駕駛道德。","提高駕駛技術考驗。","灌輸車輛保養方法"],"a":0,"e":"交通部官方標準答案為「交通規則教育訓練，培養駕駛道德。」，建議搭配道路情境加深印象！"},{"id":"c_393","v":"car","c":"rules","src":"汽車筆試 #393","q":"汽車在強風中行駛，若感覺車身有搖晃現象時應：","o":["穩握方向盤，減低行車速度，加大跟車距離，避免變換車道","加速通過。","不影響行車安全不必理會"],"a":0,"e":"交通部官方標準答案為「穩握方向盤，減低行車速度，加大跟車距離，避免變換車道」，建議搭配道路情境加深印象！"},{"id":"c_395","v":"car","c":"rules","src":"汽車筆試 #395","q":"汽車號牌遺失不報請補發，經舉發後仍不辦理而行駛者：","o":["免罰但應禁止其行駛。","處汽車所有人罰鍰，並禁止其行駛。","處汽車駕駛人罰鍰"],"a":1,"e":"交通部官方標準答案為「處汽車所有人罰鍰，並禁止其行駛。」，建議搭配道路情境加深印象！"},{"id":"c_396","v":"car","c":"rules","src":"汽車筆試 #396","q":"經終身吊銷汽車駕駛執照之受處分人，如為肇事致人死亡案件，經吊銷駕駛執照處分執行已逾幾年，得向公路主管機關申請考領駕駛執照：","o":["8 年。","10 年。","12 年"],"a":2,"e":"交通部官方標準答案為「12 年」，建議搭配道路情境加深印象！"},{"id":"c_397","v":"car","c":"rules","src":"汽車筆試 #397","q":"汽、機車進入加油站加油時：","o":["應熄火後再加油。","熄火或不熄火都可加油。","由於車內需開空調以保持循環，因此不能熄火"],"a":0,"e":"交通部官方標準答案為「應熄火後再加油。」，建議搭配道路情境加深印象！"},{"id":"c_399","v":"car","c":"hazard","src":"汽車筆試 #399","q":"一般汽車緊急煞車時，如導致車輪鎖死，若將方向盤向右轉，車輛的行進方向為：","o":["向右。","向左。","方向無法控制"],"a":2,"e":"交通部官方標準答案為「方向無法控制」，建議搭配道路情境加深印象！"},{"id":"c_400","v":"car","c":"hazard","src":"汽車筆試 #400","q":"行駛途中，遇前方路上發生事故，警察已到現場處理，應：","o":["用手機打開視訊直播，以告知親友。","把車停在路旁觀看，以增廣見聞。","繞道離開，不可好奇在現場停留觀看，以免造成塞車困擾"],"a":2,"e":"交通部官方標準答案為「繞道離開，不可好奇在現場停留觀看，以免造成塞車困擾」，建議搭配道路情境加深印象！"},{"id":"c_401","v":"car","c":"rules","src":"汽車筆試 #401","q":"領有學習駕駛證學習道路駕駛之行駛路線，須報請哪個機關核准：","o":["公路監理機關。","公路或市區道路主管機關。","當地警察機關"],"a":1,"e":"交通部官方標準答案為「公路或市區道路主管機關。」，建議搭配道路情境加深印象！"},{"id":"c_402","v":"car","c":"rules","src":"汽車筆試 #402","q":"領有學習駕駛證學習道路駕駛時，應在哪些道路實施始為恰當：","o":["公路或市區道路主管機關核定之道路。","一般平面道路。","快速公路或高速公路"],"a":0,"e":"交通部官方標準答案為「公路或市區道路主管機關核定之道路。」，建議搭配道路情境加深印象！"},{"id":"c_403","v":"car","c":"rules","src":"汽車筆試 #403","q":"領有學習駕駛證學習道路駕駛時，如未領有駕駛執照之人在旁監護指導者，屬違規行為，應處以：","o":["罰鍰。","扣車。","吊銷牌照"],"a":0,"e":"交通部官方標準答案為「罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_404","v":"car","c":"rules","src":"汽車筆試 #404","q":"雖帶有學習駕駛證，而在未經許可之道路或規定之時間，開車練習道路駕駛者：","o":["屬於違規的行為應處以罰鍰。","有駕駛教練在旁指導即可。","並無特別規定"],"a":0,"e":"交通部官方標準答案為「屬於違規的行為應處以罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_405","v":"car","c":"rules","src":"汽車筆試 #405","q":"停車時應依車輛順行方向緊靠道路邊緣，其前後輪胎外側距離緣石或路面邊緣，不得逾：","o":["40 公分。","50 公分。","60 公分"],"a":0,"e":"交通部官方標準答案為「40 公分。」，建議搭配道路情境加深印象！"},{"id":"c_406","v":"car","c":"rules","src":"汽車筆試 #406","q":"小型汽車於路邊臨時停車時，應依車輛順行方向緊靠道路邊緣，其右側前後輪胎外側距離緣石或路面邊緣不得超過：","o":["60 公分。","70 公分。","80 公分"],"a":0,"e":"交通部官方標準答案為「60 公分。」，建議搭配道路情境加深印象！"},{"id":"c_407","v":"car","c":"rules","src":"汽車筆試 #407","q":"汽車須臨時停車時，應在無禁止臨時停車路段：","o":["依車輛順行方向緊靠道路邊緣臨時停車。","可以任意臨時停車。","顯示危險警告燈即可臨時停車"],"a":0,"e":"交通部官方標準答案為「依車輛順行方向緊靠道路邊緣臨時停車。」，建議搭配道路情境加深印象！"},{"id":"c_408","v":"car","c":"signs","src":"汽車筆試 #408","q":"汽車在設有彎道、陡坡、狹橋、隧道標誌之路段，或是鐵路平交道路段：","o":["為行車方便可倒車。","可以超車。","不得超車"],"a":2,"e":"交通部官方標準答案為「不得超車」，建議搭配道路情境加深印象！"},{"id":"c_409","v":"car","c":"hazard","src":"汽車筆試 #409","q":"執行任務完畢的消防車、救護車、警備車、工程救險車及毒性化學物質災害事故應變車其行車速度應：","o":["不受限制。","每小時 50 公里。","依道路交通全規則規定行駛"],"a":2,"e":"交通部官方標準答案為「依道路交通全規則規定行駛」，建議搭配道路情境加深印象！"},{"id":"c_410","v":"car","c":"rules","src":"汽車筆試 #410","q":"行駛中如發現道路上設有交通錐、拒馬、護欄等施工封閉設施或機具，但卻無施工人員時，表示：","o":["尚未開始施工，可將封閉設施移開並小心通過。","施工完畢但尚未撤除施工設施或機具，可將封閉設施移開並小心通過。","不得擅自進入施工區域或碰撞施工設施"],"a":2,"e":"交通部官方標準答案為「不得擅自進入施工區域或碰撞施工設施」，建議搭配道路情境加深印象！"},{"id":"c_411","v":"car","c":"rules","src":"汽車筆試 #411","q":"遇有內側車道封閉施工時，可否使用外側路肩通行？","o":["依「暫行路肩」標誌指示，使用路肩小心行車；並依「禁行路肩」標誌指示，停止使用路肩。","施工路段都可使用路肩行車。","沒看到警察就可以使用路肩"],"a":0,"e":"交通部官方標準答案為「依「暫行路肩」標誌指示，使用路肩小心行車；並依「禁行路肩」標誌指示，停止使用路肩。」，建議搭配道路情境加深印象！"},{"id":"c_412","v":"car","c":"rules","src":"汽車筆試 #412","q":"計程車駕駛人對乘客繫安全帶之規定，已盡告知義務乘客仍不繫安全帶應處罰：","o":["駕駛人。","乘客。","都不處罰"],"a":1,"e":"交通部官方標準答案為「乘客。」，建議搭配道路情境加深印象！"},{"id":"c_413","v":"car","c":"rules","src":"汽車筆試 #413","q":"汽缸總排氣量 550 立方公分以上大型重型機車行駛高速公路，其駕駛人應有","o":["汽缸總排氣量 550 立方公分以上大型重型機車駕駛執照 1 年以上","小型車以上之駕駛執照","以上皆必備"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：以上皆必備。"},{"id":"c_414","v":"car","c":"rules","src":"汽車筆試 #414","q":"下列何者氣象資訊與道路災害息息相關，應多加留意?","o":["潮汐。","降雨。","氣溫"],"a":1,"e":"交通部官方標準答案為「降雨。」，建議搭配道路情境加深印象！"},{"id":"c_415","v":"car","c":"rules","src":"汽車筆試 #415","q":"下列哪種駕駛行為有誤?","o":["隨時收聽警察廣播電台，掌握即時路況訊息。","如於道路上受困可利用路側之公路里程牌確認目前位置並求援。","遭遇落石阻道時，可隨意將車輛停放路邊，不用特別觀察附近是否安全"],"a":2,"e":"交通部官方標準答案為「遭遇落石阻道時，可隨意將車輛停放路邊，不用特別觀察附近是否安全」，建議搭配道路情境加深印象！"},{"id":"c_416","v":"car","c":"rules","src":"汽車筆試 #416","q":"下列何者「非」公路單位執行封橋封路等交通管制之目的?","o":["道路橋樑致災風險提升，行駛該路段可能造成人車危害，故提前封閉道路避。免人車進入危險區域而造成生命財產損失。","因施工或已發生災害造成道路阻斷，為加速搶修及確保用路人安全。","封路封橋只是為了造成用路人不便，行程受阻"],"a":2,"e":"交通部官方標準答案為「封路封橋只是為了造成用路人不便，行程受阻」，建議搭配道路情境加深印象！"},{"id":"c_417","v":"car","c":"hazard","src":"汽車筆試 #417","q":"雪地行車的油門及煞車操控方式何者正確？","o":["急踩油門及煞車才不會打滑。","油門跟煞車都要很緩和的控制。","與一般路面行車並無差異"],"a":1,"e":"交通部官方標準答案為「油門跟煞車都要很緩和的控制。」，建議搭配道路情境加深印象！"},{"id":"c_418","v":"car","c":"rules","src":"汽車筆試 #418","q":"冬季行經高山地區如遇下雪，應如何行車才安全","o":["趕緊下山以避開下雪山區。","應加裝雪鏈行駛，如無雪鏈不應勉強開車，以策安全。","剛下雪山區不會有行車安全疑慮"],"a":1,"e":"交通部官方標準答案為「應加裝雪鏈行駛，如無雪鏈不應勉強開車，以策安全。」，建議搭配道路情境加深印象！"},{"id":"c_419","v":"car","c":"rules","src":"汽車筆試 #419","q":"雪地駕車過彎操控方式何者正確?","o":["打空檔，滑行過彎","無須連環輕踩煞車降低車速，直接開過去","連環輕踩煞車降低車速，避開彎道內的積雪、結冰"],"a":2,"e":"交通部官方標準答案為「連環輕踩煞車降低車速，避開彎道內的積雪、結冰」，建議搭配道路情境加深印象！"},{"id":"c_420","v":"car","c":"hazard","src":"汽車筆試 #420","q":"依據車輛具駕駛輔助系統功能的車主手冊內容，該功能遇下列何種道路情境可能無法即時正常運作正確辨識，進而造成交通事故危險","o":["正常天候環境。","前車行駛於車道正中間。","與前車速差過大或前車靜止狀態下"],"a":2,"e":"交通部官方標準答案為「與前車速差過大或前車靜止狀態下」，建議搭配道路情境加深印象！"},{"id":"c_421","v":"car","c":"rules","src":"汽車筆試 #421","q":"在使用駕駛輔助系統時，駕駛人應如何應對突然的交通情況變化？","o":["加速超車以迅速通過。","保持正確駕駛姿勢並保持專注力。","忽視警示信號以防止干擾系統"],"a":1,"e":"交通部官方標準答案為「保持正確駕駛姿勢並保持專注力。」，建議搭配道路情境加深印象！"},{"id":"c_422","v":"car","c":"hazard","src":"汽車筆試 #422","q":"能偵測前方障礙物資訊並適時提供駕駛人警告，必要時直接介入煞車之輔助系統稱為?","o":["防鎖死煞車輔助系統。","自動緊急煞車輔助系統。","被動緊急煞車輔助系統"],"a":1,"e":"交通部官方標準答案為「自動緊急煞車輔助系統。」，建議搭配道路情境加深印象！"},{"id":"c_423","v":"car","c":"rules","src":"汽車筆試 #423","q":"下列哪項不是使用車輛駕駛輔助系統的優點？","o":["可以幫助降低人為失誤造成的碰撞事故風險。","可以讓駕駛人使用手機或短暫休息。","可以使停車更容易"],"a":1,"e":"交通部官方標準答案為「可以讓駕駛人使用手機或短暫休息。」，建議搭配道路情境加深印象！"},{"id":"c_424","v":"car","c":"rules","src":"汽車筆試 #424","q":"使用車輛駕駛輔助系統時最重要的注意事項是什麼？","o":["車輛駕駛輔助系統始終可以安全依賴。","車輛駕駛輔助系統絕不應使用。","車輛駕駛輔助系統是可以協助駕駛的工具，但不能替代安全駕駛行為"],"a":2,"e":"交通部官方標準答案為「車輛駕駛輔助系統是可以協助駕駛的工具，但不能替代安全駕駛行為」，建議搭配道路情境加深印象！"},{"id":"c_447","v":"car","c":"rules","src":"汽車筆試 #447","q":"行經路口發現有攜帶白手杖或導盲犬之行人正在穿越道路時，應如何行駛？","o":["不論有無號誌，均應暫停讓其優先通過，並保持較寬之安全距離。","繞過他們直接通過。","靠近時按鳴喇叭提醒行人小心通過"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：不論有無號誌，均應暫停讓其優先通過，並保持較寬之安全距離。。"},{"id":"c_448","v":"car","c":"signs","src":"汽車筆試 #448","q":"綠燈時，開車行經行人穿越道，若遇行人不依號誌擅自穿越，下列敘述何者錯誤？","o":["行人處新臺幣 500 元罰鍰。","駕駛人若未停讓處新臺幣 1200 元罰鍰。","若導致駕駛人來不及反應而發生車禍，行人仍有責任"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：駕駛人若未停讓處新臺幣 1200 元罰鍰。。"},{"id":"c_449","v":"car","c":"hazard","src":"汽車筆試 #449","q":"為消除「A 柱視野死角」並落實行人優先，汽車轉彎行近行人穿越道前，最安全的作法是：","o":["減速後暫停並擺頭察看 A 柱後方是否有行人，確認無人始得通過。","只要沒看到行人就直接轉彎。","按鳴喇叭示警行人即直接轉彎"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速後暫停並擺頭察看 A 柱後方是否有行人，確認無人始得通過。。"},{"id":"c_450","v":"car","c":"rules","src":"汽車筆試 #450","q":"所謂二段式開門方法，是：","o":["將車門分兩次開，不必確認前後方有無來車及行人。","先打開車門少許，並確認前後方無來車及行人後再打開。","以上皆是。"],"a":1,"e":"交通部官方標準答案為「先打開車門少許，並確認前後方無來車及行人後再打開。」，建議搭配道路情境加深印象！"},{"id":"c_451","v":"car","c":"signs","src":"汽車筆試 #451","q":"甲為自用小客車駕駛人，乙為營業大貨車職業駕駛人。兩人一年內均有 2 次闖紅燈紀錄，依 115 年新制，下列敘述何者正確？","o":["甲、乙均已達三項指定違規之累計門檻，兩人皆須參加矯正防制班。","甲尚未達門檻暫免參加；乙因營業大型車適用較低門檻，須參加矯正防制班。","甲、乙門檻相同皆為 3 次，兩人目前均為 2 次，尚未達標，暫無須參加"],"a":1,"e":"交通部官方標準答案為「甲尚未達門檻暫免參加；乙因營業大型車適用較低門檻，須參加矯正防制班。」，建議搭配道路情境加深印象！"},{"id":"c_452","v":"car","c":"rules","src":"汽車筆試 #452","q":"根據 115 年 3 月 31 日起實施之新制，關於駕駛人須參加矯正防制班講習，下列敘述何者正確？","o":["汽機車駕駛人於一年內，違反闖紅燈行為累計達三次者。","汽機車駕駛人於兩年內，因不同交通違規行為累計記點達 12 點者。","營業大型車駕駛人於一年內，闖紅燈行為達一次者"],"a":0,"e":"交通部官方標準答案為「汽機車駕駛人於一年內，違反闖紅燈行為累計達三次者。」，建議搭配道路情境加深印象！"},{"id":"c_453","v":"car","c":"signs","src":"汽車筆試 #453","q":"自 115 年 3 月 31 日起，營業大型車職業駕駛人 1 年內闖紅燈違規達幾次者，即應自費參加道路交通安全講習？","o":["1 次。","2 次。","3 次"],"a":1,"e":"交通部官方標準答案為「2 次。」，建議搭配道路情境加深印象！"},{"id":"c_454","v":"car","c":"rules","src":"汽車筆試 #454","q":"115 年 3 月31 日起，營業大型車職業駕駛人應納入道安講習對象之特定違規行為？","o":["無號誌路口未依路權行駛。","行近未設行車管制號誌之行人穿越道、醫院及學校等未依規定減速。","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"c_455","v":"car","c":"rules","src":"汽車筆試 #455","q":"汽車駕駛人行至設有「右轉彎專用車道」的交岔路口，準備執行右轉。下列哪一項行為最符合法規並能體現「主動停讓」精神？","o":["若前方直行車道回堵，可以先占用右轉專用車道直行，再切回主線。","應依規定進入右轉專用車道，並在轉彎時減速，並暫停讓行人穿越道線上的行人先行。","只要右轉燈號亮起，轉彎車即擁有優先路權，不須理會已進入路口的行人"],"a":1,"e":"交通部官方標準答案為「應依規定進入右轉專用車道，並在轉彎時減速，並暫停讓行人穿越道線上的行人先行。」，建議搭配道路情境加深印象！"},{"id":"c_456","v":"car","c":"rules","src":"汽車筆試 #456","q":"大型車接近行人穿越道，行人尚未踏入但有通行意圖時，下列何者正確？","o":["行人未進入可先行通過。","鳴喇叭提醒行人後再行通過。","應減速並準備隨時停車，禮讓"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應減速並準備隨時停車，禮讓。"},{"id":"c_457","v":"car","c":"rules","src":"汽車筆試 #457","q":"汽車駕駛人行近路口，未停讓行人穿越道上行人先行通過者，以下何者為錯誤？","o":["因而肇事致人重傷或死亡者，記違規點數 2 點。","處新臺幣 1,200 元至 6,000 元罰鍰。","不讓攜帶白色手杖或導盲犬之視障者先行通過,處新臺幣 2,400 元至 7,200 元罰鍰"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：因而肇事致人重傷或死亡者，記違規點數 2 點。。"},{"id":"c_458","v":"car","c":"signs","src":"汽車筆試 #458","q":"汽車駕駛人在路口看到綠燈亮起準備左轉，此時行人穿越道線上仍有行人正緩慢過馬路，下列行為何項正確？","o":["在行人前方約 3 公尺處停車，保持完全靜止直到行人通過。","緩慢滑行靠近行人，趁行人過到分向線，可從行人後方加速穿越。","只要行人還沒走進自己的行車路徑，就可以維持車速轉彎"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：在行人前方約 3 公尺處停車，保持完全靜止直到行人通過。。"},{"id":"c_459","v":"car","c":"signs","src":"汽車筆試 #459","q":"行經無號誌且未劃分支幹道的路口時，若汽車駕駛人要左轉，而對向有一輛右轉車同時要進入同一個車道，以下敘述何者正確？","o":["體積較大的車輛優先通行，體積小的應禮讓。","左轉彎車應禮讓右轉彎車先行。","右轉彎車應禮讓左轉彎車先行"],"a":2,"e":"交通部官方標準答案為「右轉彎車應禮讓左轉彎車先行」，建議搭配道路情境加深印象！"},{"id":"c_460","v":"car","c":"signs","src":"汽車筆試 #460","q":"在無號誌交岔路口，橫線有分向標線、縱線未劃設分向標線，但同為雙向各有 1 車道之道路，兩車皆為轉彎車，請問要如何行駛？","o":["行駛於未劃設分向標線者應停讓有分向標線者先行。","少線道車應主動停讓多線道車先行。","左方車應停讓右方車先行"],"a":2,"e":"交通部官方標準答案為「左方車應停讓右方車先行」，建議搭配道路情境加深印象！"},{"id":"c_461","v":"car","c":"hazard","src":"汽車筆試 #461","q":"夜間遇到前方有行人穿越時，應該怎麼做？","o":["切換遠光燈提醒行人，減速確認安全後再通過。","維持近光燈，減速確認安全後再通過。","維持近光燈並保持速度通過"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：維持近光燈，減速確認安全後再通過。。"},{"id":"c_462","v":"car","c":"rules","src":"汽車筆試 #462","q":"汽車駕駛人在多車道路段行駛，準備在路口左轉。下列哪一種駕駛行為是錯誤且具有危險性？","o":["進入路口中心點處再行轉彎，不占用對向車道。","從外側第二車道直接「大迴轉」或橫跨車道左轉。","在設有左轉專用道時，提早切換進入專用道等候"],"a":1,"e":"交通部官方標準答案為「從外側第二車道直接「大迴轉」或橫跨車道左轉。」，建議搭配道路情境加深印象！"},{"id":"c_463","v":"car","c":"rules","src":"汽車筆試 #463","q":"汽車駕駛人行至交岔路口，遇前車停等禮讓行人時，以下何者正確？","o":["自後方變換車道，繞過前車直接通過路口。","猛按喇叭催促前車。","依序停等，禮讓行人先通過"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：依序停等，禮讓行人先通過。"},{"id":"c_464","v":"car","c":"rules","src":"汽車筆試 #464","q":"汽車駕駛人，駕駛汽車行近行人穿越道或其他依法可供行人穿越之交岔路口，不暫停讓行人先行通過，因而肇事致人受傷者，處新臺幣 18,000～36,000 元罰鍰，且其駕駛執照：","o":["吊銷。","吊扣 6 個月～1 年。","吊扣 1～2 年"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：吊扣 1～2 年。"},{"id":"c_465","v":"car","c":"rules","src":"汽車筆試 #465","q":"汽車行經未劃設行人穿越道之交岔路口，遇有行人穿越時，應如何處理？","o":["按鳴喇叭示意行人快速通過。","減速慢行，並視情況保持距離通過。","無論有無交通指揮人員指揮或號誌指示，均應暫停讓"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：無論有無交通指揮人員指揮或號誌指示，均應暫停讓。"},{"id":"c_466","v":"car","c":"signs","src":"汽車筆試 #466","q":"行至路口遇閃光紅燈號誌時，駕駛人應：","o":["減速接近，確認安全後，小心通過。","應先停止於停止線前，觀察左右無來車或行人後，方得起步。","閃光紅燈與閃光黃燈路權相同，不須停讓"],"a":1,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：應先停止於停止線前，觀察左右無來車或行人後，方得起步。。"},{"id":"c_467","v":"car","c":"rules","src":"汽車筆試 #467","q":"汽車駕駛人，駕駛汽車行近行人穿越道或其他依法可供行人穿越之交岔路口，遇有攜帶白手杖或導盲犬之視覺功能障礙者時，不暫停讓其先行通過者，處新臺幣：","o":["600-1,800 元罰鍰。","1,200-6,000 元罰鍰。","2,400-7,200 元罰鍰"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：2,400-7,200 元罰鍰。"},{"id":"c_468","v":"car","c":"rules","src":"汽車筆試 #468","q":"汽車行近行人穿越道前，應如何落實停讓觀念？","o":["應減速慢行，遇有行人穿越時應暫停。","若行人還在路邊等待，就儘速通過。","當行人距離車輛一條車道寬時，可以不減速通過"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應減速慢行，遇有行人穿越時應暫停。。"},{"id":"c_469","v":"car","c":"signs","src":"汽車筆試 #469","q":"行經設有「行人優先區」起點標誌之區域或巷道，汽車駕駛人應：","o":["減速慢行，並隨時準備暫停讓行人先行通過。","按鳴喇叭提醒行人小心。","只要行人沒擋路，可照常車速行駛"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，並隨時準備暫停讓行人先行通過。。"},{"id":"c_470","v":"car","c":"rules","src":"汽車筆試 #470","q":"駕駛人行近行人穿越道未依規定停讓行人，導致行人受傷或死亡，其法律責任為何？","o":["須繳納罰鍰並參加講習。","罰鍰並吊扣駕駛執照 1 至 2 年。","罰鍰、吊扣/吊銷其駕駛執照，依法負刑事責任，並加重其刑至二分之一"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：罰鍰、吊扣/吊銷其駕駛執照，依法負刑事責任，並加重其刑至二分之一。"},{"id":"c_471","v":"car","c":"rules","src":"汽車筆試 #471","q":"轉彎車行經路口遇有行人時，正確的防禦駕駛觀念是：","o":["減速先轉過去，再讓車頭前的行人先通過。","暫停並確認 A 柱及照後鏡死角後，讓行人完全通過後再起步。","按鳴喇叭，提醒行人注意來車"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：暫停並確認 A 柱及照後鏡死角後，讓行人完全通過後再起步。。"},{"id":"c_472","v":"car","c":"signs","src":"汽車筆試 #472","q":"若路口已顯示綠燈，但行人穿越道上仍有尚未走完之行人，應如何處理？","o":["綠燈已亮，可緩慢接近行人提醒。","繞過行人加速通過。","持續暫停，待其安全通過後再起步"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：持續暫停，待其安全通過後再起步。"},{"id":"c_473","v":"car","c":"signs","src":"汽車筆試 #473","q":"汽車行駛至交岔路口遇綠燈亮起時，關於通過路口之方式，下列敘述何者較為正確？","o":["綠燈表示允許通行，如行人穿越道有行人可按鳴喇叭警示後通過。","綠燈時行人依規定不得穿越，故駕駛人可依號誌指示正常通過。","綠燈時仍應注意路口動態，如有行人穿越應讓其先行"],"a":2,"e":"交通部官方標準答案為「綠燈時仍應注意路口動態，如有行人穿越應讓其先行」，建議搭配道路情境加深印象！"},{"id":"c_474","v":"car","c":"rules","src":"汽車筆試 #474","q":"接近設有行人穿越道的路口時，駕駛人應如何處置？","o":["行人尚未踏入穿越道即可加速通過。","只要號誌綠燈即可通行。","應減速並隨時準備停車讓"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應減速並隨時準備停車讓。"},{"id":"c_475","v":"car","c":"rules","src":"汽車筆試 #475","q":"建立「路口停讓文化」對於道路安全的終極目標是：","o":["建立以人為本、互相尊重的安全環境。","增加政府稅收。","讓駕駛人開車不便，以減少道路交通量"],"a":0,"e":"交通部官方標準答案為「建立以人為本、互相尊重的安全環境。」，建議搭配道路情境加深印象！"},{"id":"c_476","v":"car","c":"rules","src":"汽車筆試 #476","q":"汽車行經以下交岔路口應依規定停讓，何者不正確？","o":["設有停車再開標誌、停標字之交岔路口。","閃光紅燈號誌之交岔路口。","閃光黃燈號誌之交岔路口"],"a":2,"e":"交通部官方標準答案為「閃光黃燈號誌之交岔路口」，建議搭配道路情境加深印象！"},{"id":"c_477","v":"car","c":"rules","src":"汽車筆試 #477","q":"「防禦駕駛」在路口最重要的觀念是？","o":["爭取優先路權。","預測他人可能違規。","速度越快越安全"],"a":1,"e":"交通部官方標準答案為「預測他人可能違規。」，建議搭配道路情境加深印象！"},{"id":"c_478","v":"car","c":"rules","src":"汽車筆試 #478","q":"汽車準備右轉彎前，應於多少距離前換入最右側車道並顯示方向燈？","o":["10 公尺。","30 公尺。","到達路口再換"],"a":1,"e":"交通部官方標準答案為「30 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_479","v":"car","c":"signs","src":"汽車筆試 #479","q":"汽車行近未設行車管制號誌之行人穿越道時，關於駕駛人應有之行為，下列敘述何者正確？","o":["確認穿越道上無行人時，得維持原速通過。","無論穿越道上有無行人，均應減速慢行接近。","行人尚未踏入穿越道前，車輛具有優先通行權"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：無論穿越道上有無行人，均應減速慢行接近。。"},{"id":"c_480","v":"car","c":"signs","src":"汽車筆試 #480","q":"「行走行人」之綠色燈號閃光顯示時，表示：","o":["警告行人，剩餘之綠燈時間不多，尚未進入道路者，避免跨入；已進入道路者，應儘速通過，或停止於道路中之交通島上。","行人可穿越道路。","行人禁止進入道路"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：警告行人，剩餘之綠燈時間不多，尚未進入道路者，避免跨入；已進入道路者，應儘速通過，或停止於道路中之交通島上。。"},{"id":"c_481","v":"car","c":"rules","src":"汽車筆試 #481","q":"在路口遇大型車輛右轉時，小型車應如何應對？","o":["從右側快速通過。","靠近大型車行駛避免被插隊。","行駛大型車後方並保持距離，避免進入內輪差範圍"],"a":2,"e":"交通部官方標準答案為「行駛大型車後方並保持距離，避免進入內輪差範圍」，建議搭配道路情境加深印象！"},{"id":"c_482","v":"car","c":"signs","src":"汽車筆試 #482","q":"在無號誌、無標誌且路權相同的路口，兩車均為直行車且同時到達，應如何通行？","o":["先按鳴喇叭者優先。","大型車優先通行。","左方來車讓右方來車先行"],"a":2,"e":"交通部官方標準答案為「左方來車讓右方來車先行」，建議搭配道路情境加深印象！"},{"id":"c_483","v":"car","c":"signs","src":"汽車筆試 #483","q":"有關行車速度，依速限標誌或標線之規定，無速限標誌或標線者，下列敘述何者錯誤？","o":["行車時速不得超過 50 公里，設有快慢車道分隔線之慢車道亦同。","未劃設車道線、行車分向線或分向限制線之道路，時速不得超過 30 公里。","行經設有彎道、隧道、學校、醫院標誌之路段、無號誌之交岔路口及其他人車擁擠處所，均應減速慢行，作隨時停車之準備"],"a":0,"e":"交通部官方標準答案為「行車時速不得超過 50 公里，設有快慢車道分隔線之慢車道亦同。」，建議搭配道路情境加深印象！"},{"id":"c_484","v":"car","c":"signs","src":"汽車筆試 #484","q":"兩輛汽車從不同方向，同時抵達無號誌路口且進入路口行向車道數相同，關於通行的優先權，下列何者正確？","o":["左方為直行車，右方為轉彎車，左方車應讓右方車先行。","兩車均為直行車，左方車應讓右方車先行。","兩車均為直行車，右方車應讓左方車先行"],"a":1,"e":"交通部官方標準答案為「兩車均為直行車，左方車應讓右方車先行。」，建議搭配道路情境加深印象！"},{"id":"c_485","v":"car","c":"rules","src":"汽車筆試 #485","q":"駕駛人在路口進行「擺頭察看」動作，其主要目的是：","o":["舒緩頸部疲勞。","避免車輛 A 柱遮蔽視線所造成視覺死角，確認有無行人。","讓警察知道我有看路，避免罰單"],"a":1,"e":"交通部官方標準答案為「避免車輛 A 柱遮蔽視線所造成視覺死角，確認有無行人。」，建議搭配道路情境加深印象！"},{"id":"c_486","v":"car","c":"signs","src":"汽車筆試 #486","q":"接近路口時號誌由綠轉黃，最安全且合法的作法為何？","o":["加速通過路口避免紅燈。","前輪如尚未通過停止線，停止通過路口。","一律緊急煞車停車"],"a":1,"e":"交通部官方標準答案為「前輪如尚未通過停止線，停止通過路口。」，建議搭配道路情境加深印象！"},{"id":"c_487","v":"car","c":"signs","src":"汽車筆試 #487","q":"下列哪一種情形在交通法規中不屬於「闖紅燈」的定義？","o":["號誌剛轉為紅燈，仍加速穿越路口。","紅燈亮起時，汽車穿越停止線至行人穿越道上停等。","黃燈亮起時，車身已完全通過停止線"],"a":2,"e":"交通部官方標準答案為「黃燈亮起時，車身已完全通過停止線」，建議搭配道路情境加深印象！"},{"id":"c_488","v":"car","c":"signs","src":"汽車筆試 #488","q":"汽車駕駛行經交岔路口遇紅燈亮起時，前輪通過停止線煞停在行人穿越道上，是否屬闖紅燈行為？","o":["只要沒有把車開過路口就不算。","雖然前輪越過停止線，但只要停住就不算。","視為闖紅燈"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：視為闖紅燈。"},{"id":"c_489","v":"car","c":"signs","src":"汽車筆試 #489","q":"關於闖紅燈之違規認定標準，下列敘述何者錯誤？","o":["車輛面對紅燈亮起後，仍超越停止線至銜接路段，含左轉、直行、迴轉及右轉(依箭頭綠燈允許行駛者除外)。","車輛面對紅燈亮起後，車身仍超越停止線並足以妨害其他方向人(若有行人穿越道)、車通行。","車輛面對號誌非為紅燈時，已超越停止線"],"a":2,"e":"交通部官方標準答案為「車輛面對號誌非為紅燈時，已超越停止線」，建議搭配道路情境加深印象！"},{"id":"c_490","v":"car","c":"signs","src":"汽車筆試 #490","q":"車輛面對紅燈亮起後，車身仍超越停止線，下列敘述何者錯誤？","o":["若足以妨害其他方向人(有行人穿越道)、車通行視同闖紅燈。","只要不侵入行人穿越道，則不會受罰。","若僅前輪超越停止線者，則視為「不遵守標線指示」"],"a":1,"e":"交通部官方標準答案為「只要不侵入行人穿越道，則不會受罰。」，建議搭配道路情境加深印象！"},{"id":"c_491","v":"car","c":"signs","src":"汽車筆試 #491","q":"汽車駕駛人行經有燈光號誌管制之交岔路口，在無箭頭導向燈號之狀況下，闖紅燈而左轉或右轉應如何處罰?","o":["右轉彎不依標誌、標線、號誌指示。","闖紅燈。","併罰轉彎不依標誌、標線、號誌指示及闖紅燈"],"a":1,"e":"交通部官方標準答案為「闖紅燈。」，建議搭配道路情境加深印象！"},{"id":"c_492","v":"car","c":"signs","src":"汽車筆試 #492","q":"汽車駕駛人跟隨大型車後方，因視線受阻未察燈號轉紅而通過停止線進入路口繼續行駛，下列何者正確？","o":["因視線被遮蔽不具故意行為，應予免罰。","應負「闖紅燈」之違規責任。","應由前方大型車負擔視線阻擋之違規責任"],"a":1,"e":"交通部官方標準答案為「應負「闖紅燈」之違規責任。」，建議搭配道路情境加深印象！"},{"id":"c_493","v":"car","c":"signs","src":"汽車筆試 #493","q":"號誌故障之路口，經現場依法令執行指揮交通之人員指揮前進時，其效力為何？","o":["指揮人員手勢優於號誌，聽從指揮前行合法。","應以燈號顯示紅燈為準，否則視同闖紅燈。","駕駛人應根據車流自行判斷，手勢僅具建議性質"],"a":0,"e":"交通部官方標準答案為「指揮人員手勢優於號誌，聽從指揮前行合法。」，建議搭配道路情境加深印象！"},{"id":"c_494","v":"car","c":"signs","src":"汽車筆試 #494","q":"汽車左轉時，若超越停止線前燈號已轉換為紅燈，下列敘述何者正確？","o":["屬「左轉彎未依規定」，處新臺幣 600 元罰鍰。","屬「闖紅燈」，因其超越停止線瞬間燈號為紅燈。","視為「路口餘裕通行」，不予處罰"],"a":1,"e":"交通部官方標準答案為「屬「闖紅燈」，因其超越停止線瞬間燈號為紅燈。」，建議搭配道路情境加深印象！"},{"id":"c_495","v":"car","c":"signs","src":"汽車筆試 #495","q":"汽車駕駛人因避讓執行任務之消防車而越線闖紅燈，關於其處置程序下列何者正確？","o":["避讓後逕行駛離路口，不予理會罰單。","應在安全避讓後儘速靜止，若遭檢舉可檢具事實申訴撤單。","應加速通過路口，以利消防車前進"],"a":1,"e":"交通部官方標準答案為「應在安全避讓後儘速靜止，若遭檢舉可檢具事實申訴撤單。」，建議搭配道路情境加深印象！"},{"id":"c_496","v":"car","c":"signs","src":"汽車筆試 #496","q":"汽車行至無號誌路口，支線道車輛遇幹線道車輛時，其通行權規定下列何者正確？","o":["支線道車應禮讓幹線道車先行。","視雙方車速而定，車速較快者先行。","只要幹線道車輛尚遠，支線道車可直接通過路口"],"a":0,"e":"交通部官方標準答案為「支線道車應禮讓幹線道車先行。」，建議搭配道路情境加深印象！"},{"id":"c_497","v":"car","c":"signs","src":"汽車筆試 #497","q":"汽車駕駛人行至有號誌之交岔路口，遇交通擁擠而逕行駛入交岔路口範圍內，致妨礙其他車輛通行者，以下何者正確？","o":["視同闖紅燈處新臺幣 1,800 元至 5,400 元罰鍰，並記駕駛人違規點數 3 點。","處罰鍰新臺幣 600 元至 1,200 元。","情形特殊，不能歸責汽車駕駛人，故不予處罰"],"a":1,"e":"交通部官方標準答案為「處罰鍰新臺幣 600 元至 1,200 元。」，建議搭配道路情境加深印象！"},{"id":"c_498","v":"car","c":"signs","src":"汽車筆試 #498","q":"汽車於紅燈時，跨越停止線在路口內進行迴轉，其行為應如何認定？","o":["屬「違規迴轉」，須處以罰鍰。","屬「闖紅燈」，因其在紅燈時跨越停止線進入路口範圍。","只要迴轉後未超越路口對端，即不具違規事實"],"a":1,"e":"交通部官方標準答案為「屬「闖紅燈」，因其在紅燈時跨越停止線進入路口範圍。」，建議搭配道路情境加深印象！"},{"id":"c_499","v":"car","c":"signs","src":"汽車筆試 #499","q":"在設有號誌路口，紅燈亮起時，直接右轉，係屬何種違規行為？","o":["屬闖紅燈行為。","不屬闖紅燈行為，屬紅燈右轉行為。","只要沒肇事就不屬闖紅燈行為"],"a":0,"e":"交通部官方標準答案為「屬闖紅燈行為。」，建議搭配道路情境加深印象！"},{"id":"c_500","v":"car","c":"signs","src":"汽車筆試 #500","q":"車輛於未繪設路口範圍，無視於紅燈號誌，而有穿越路口之企圖，其車身並已伸越停止線且足以妨害其他方向人車通行者，是否為闖紅燈之行為？","o":["是。","否。","無特別規定"],"a":0,"e":"交通部官方標準答案為「是。」，建議搭配道路情境加深印象！"},{"id":"c_501","v":"car","c":"signs","src":"汽車筆試 #501","q":"救護車非執行緊急救護勤務未鳴警號時，行經有號誌管制之交岔路口闖紅燈，是否為闖紅燈之行為？","o":["是。","否。","無特別規定"],"a":0,"e":"交通部官方標準答案為「是。」，建議搭配道路情境加深印象！"},{"id":"c_502","v":"car","c":"signs","src":"汽車筆試 #502","q":"下列哪一種情況會被認定為「闖紅燈」？","o":["紅燈亮起前已完全駛入路口且安全通過。","紅燈亮起時，前輪逾停止線後，停放於行人穿越道。","紅燈亮起時車輛仍停在停止線前"],"a":1,"e":"交通部官方標準答案為「紅燈亮起時，前輪逾停止線後，停放於行人穿越道。」，建議搭配道路情境加深印象！"},{"id":"c_503","v":"car","c":"signs","src":"汽車筆試 #503","q":"關於汽車於紅燈亮起後，車身跨壓行人穿越道之法律效果，下列敘述何者正確？","o":["依「紅燈越線」，處分。","依「闖紅燈」處分。","若不至於妨礙行人通行，只勸導，不處以罰鍰"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：依「闖紅燈」處分。。"},{"id":"c_504","v":"car","c":"rules","src":"汽車筆試 #504","q":"汽車駕駛人行駛至交岔路口轉彎時應：","o":["多車道路口可以由外側車道直接左轉。","左轉彎時，距交岔路口 30 公尺前顯示方向燈，換入內車道或左轉車道。","多車道路口內側車道車輛，可以直接右轉"],"a":1,"e":"交通部官方標準答案為「左轉彎時，距交岔路口 30 公尺前顯示方向燈，換入內車道或左轉車道。」，建議搭配道路情境加深印象！"},{"id":"c_505","v":"car","c":"signs","src":"汽車筆試 #505","q":"在紅燈停等時，若橫向號誌已變紅燈，但自身方向綠燈尚未亮起，即先行起步跨越行人穿越道，進行迴轉，下列敘述何者正確？","o":["屬「闖紅燈」。","在我方綠燈亮起前，搶先一步起步迴轉，反正又不妨礙其他人車通行，屬「正常起步」。","認定「不遵守道路交通標誌、標線、號誌之指示」行駛，處以罰鍰"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：屬「闖紅燈」。。"},{"id":"c_506","v":"car","c":"signs","src":"汽車筆試 #506","q":"車道設有「左轉彎專用道」，當僅直行及右轉綠箭頭亮起時，汽車駕駛人逕行透過左轉彎專用道左轉之法律後果為何？","o":["視同「闖紅燈」，因該方向箭頭未亮即禁止通行。","視為「合法轉彎」，但須負絕對路權之注意義務。","視為「轉彎時，不依標誌、標線、號誌指示」，處罰鍰"],"a":2,"e":"交通部官方標準答案為「視為「轉彎時，不依標誌、標線、號誌指示」，處罰鍰」，建議搭配道路情境加深印象！"},{"id":"c_507","v":"car","c":"rules","src":"汽車筆試 #507","q":"當汽車行近行人穿越道，行人穿越道上已有行人通行，汽車應與行人保持多少距離才不違規？","o":["應至少保持 3 公尺之距離。","應保持 1 公尺之安全避讓距離。","只要車輛不與行人發生碰撞，並無特定距離限制"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應至少保持 3 公尺之距離。。"},{"id":"c_509","v":"car","c":"signs","src":"汽車筆試 #509","q":"關於「閃光紅燈」與「閃光黃燈」之區別，下列敘述何者正確？","o":["閃光紅燈表示車輛應「停車再開」；閃光黃燈表示車輛應「減速接近，注意安全，小心通過」。","兩者皆只需放慢油門即可通過。","閃光黃燈必須完全停止後再開；閃光紅燈則只需減速"],"a":0,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：閃光紅燈表示車輛應「停車再開」；閃光黃燈表示車輛應「減速接近，注意安全，小心通過」。。"},{"id":"c_510","v":"car","c":"signs","src":"汽車筆試 #510","q":"車輛行至無號誌之圓環路口時，關於通行優先順序，下列敘述何者正確？","o":["應依「左方車讓右方車先行」原則，右側欲進入圓環之車輛優先。","應讓已在圓環內行駛之車輛先行，再依序駛入。","由較寬或車流量較大道路駛來之車輛，優先進入圓環"],"a":1,"e":"交通部官方標準答案為「應讓已在圓環內行駛之車輛先行，再依序駛入。」，建議搭配道路情境加深印象！"},{"id":"c_511","v":"car","c":"rules","src":"汽車筆試 #511","q":"駕駛汽車進入「行人優先區」，此時前方有行人在路中行走且未注意到後方來車，防禦作為為何？","o":["輕點喇叭提醒行人，待其靠邊後加速通過。","在行人後方保持安全距離，減速慢行並暫停等待，不得按鳴喇叭促其讓路。","從行人側邊狹窄空間快速駛過以淨空道路"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：在行人後方保持安全距離，減速慢行並暫停等待，不得按鳴喇叭促其讓路。。"},{"id":"c_512","v":"car","c":"signs","src":"汽車筆試 #512","q":"汽車駕駛人行至有燈光號誌管制之大眾捷運系統車輛共用通行交岔路口，紅燈右轉者，處罰鍰新臺幣多少？","o":["600~1,800 元。","900~2,700 元。","1,200~3,600 元"],"a":2,"e":"交通部官方標準答案為「1,200~3,600 元」，建議搭配道路情境加深印象！"},{"id":"c_513","v":"car","c":"signs","src":"汽車筆試 #513","q":"關於道路上設置之「通學區起點」標誌，其主要之法規功能定義為何？","o":["告示該路段為學生上下學主要路徑，提醒駕駛人應減速慢行。","告示該路段禁止任何車輛進入，僅供校車及教職員車輛通行。","告示該路段為私人土地，僅限該校師生於特定時段進出使用"],"a":0,"e":"交通部官方標準答案為「告示該路段為學生上下學主要路徑，提醒駕駛人應減速慢行。」，建議搭配道路情境加深印象！"},{"id":"c_514","v":"car","c":"signs","src":"汽車筆試 #514","q":"在設有「左轉箭頭」及「圓形」綠燈的交岔路口，若此時亮起「圓形綠燈」，下列敘述何者正確？","o":["圓形綠燈具備全向通行功能，車輛在禮讓對向直行車後可以左轉。","必須等待左轉箭頭綠燈亮起後，才可以左轉。","圓形綠燈亮起時，任何情況下均禁止左轉"],"a":0,"e":"交通部官方標準答案為「圓形綠燈具備全向通行功能，車輛在禮讓對向直行車後可以左轉。」，建議搭配道路情境加深印象！"},{"id":"c_515","v":"car","c":"signs","src":"汽車筆試 #515","q":"駕駛人行經山區道路，見前方設有「危險」警告標誌，但未附設說明牌，此時應如何處置？","o":["該標誌僅為一般提醒，維持原速通過即可。","提高警覺、減速慢行，注意前方各種可能之危險狀況。","該路段必定有落石，應立即停車觀察後再通行"],"a":1,"e":"交通部官方標準答案為「提高警覺、減速慢行，注意前方各種可能之危險狀況。」，建議搭配道路情境加深印象！"},{"id":"c_516","v":"car","c":"signs","src":"汽車筆試 #516","q":"汽車行至無號誌路口，未劃分幹、支線道且車道數相同時，下列敘述何者錯誤？","o":["轉彎車應暫停讓直行車先行。","同為直行車或轉彎車者，左方車應暫停讓右方車先行。","優先進入路口之車輛先行"],"a":2,"e":"交通部官方標準答案為「優先進入路口之車輛先行」，建議搭配道路情境加深印象！"},{"id":"c_517","v":"car","c":"signs","src":"汽車筆試 #517","q":"三角形「注意號誌」警告標誌，最可能設置於下列何種路段？","o":["設有行車管制號誌之路口處，用以加強號誌辨識度。","號誌不易察覺之路口前方適當距離，預先提醒駕駛人。","未設置號誌之路口，用以替代行車管制號誌管制交通"],"a":1,"e":"交通部官方標準答案為「號誌不易察覺之路口前方適當距離，預先提醒駕駛人。」，建議搭配道路情境加深印象！"},{"id":"c_518","v":"car","c":"rules","src":"汽車筆試 #518","q":"圖中交通指揮手勢為:","o":["全部車輛停止。","前面來車停止。","左方來車停止"],"a":0,"e":"交通部官方標準答案為「全部車輛停止。」，建議搭配道路情境加深印象！"},{"id":"c_519","v":"car","c":"rules","src":"汽車筆試 #519","q":"交通指揮人員可藉由手勢的指揮來引導行進車輛，此指揮手勢代表的意義為？","o":["左面來車左轉彎。","右面來車左轉彎。","右面來車速行"],"a":0,"e":"交通部官方標準答案為「左面來車左轉彎。」，建議搭配道路情境加深印象！"},{"id":"c_520","v":"car","c":"rules","src":"汽車筆試 #520","q":"駕駛人行經路口，交通指揮人員以手勢示意其左轉彎，此時駕駛人應如何行駛？","o":["依手勢指示立即左轉，指揮人員已確保路口淨空，無須再注意其他人車。","依手勢指示左轉，但轉彎時仍應減速慢行，注意對向直行車及路口行人。","先自行觀察確認安全後再決定是否左轉，指揮手勢僅為建議"],"a":1,"e":"交通部官方標準答案為「依手勢指示左轉，但轉彎時仍應減速慢行，注意對向直行車及路口行人。」，建議搭配道路情境加深印象！"},{"id":"c_521","v":"car","c":"signs","src":"汽車筆試 #521","q":"行車管制號誌由綠燈轉為紅燈之前，會先顯示黃燈。關於黃燈之意義，下列何者正確？","o":["黃燈表示「注意」，車輛應減速慢行，可繼續通過路口。","黃燈表示「警告車輛駕駛人及行人，表示紅色燈號即將顯示，屆時將失去通行路權。」，已過停止線者應迅速通過，未過者應停等。","黃燈為紅綠燈轉換之過場燈號，無法律上管制效力"],"a":1,"e":"交通部官方標準答案為「黃燈表示「警告車輛駕駛人及行人，表示紅色燈號即將顯示，屆時將失去通行路權。」，已過停止線者應迅速通過，未過者應停等。」，建議搭配道路情境加深印象！"},{"id":"c_522","v":"car","c":"rules","src":"汽車筆試 #522","q":"交通指揮人員可藉由手勢的指揮來引導行進車輛，圖中交通指揮人員手勢表示？","o":["右面來車速行。","左面來車速行。","全部車輛停止"],"a":1,"e":"交通部官方標準答案為「左面來車速行。」，建議搭配道路情境加深印象！"},{"id":"c_524","v":"car","c":"signs","src":"汽車筆試 #524","q":"關於行人穿越道標線，「枕木紋」與「斑馬紋」之設置原則，下列何者正確？","o":["枕木紋設於無號誌路段，斑馬紋設於有號誌路口。","枕木紋設於有或無號誌的交岔路口，斑馬紋設於有號誌，道路中段，行人穿越眾多之地點。","兩者用途相同，僅為外觀不同，可互相替換設置"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：枕木紋設於有或無號誌的交岔路口，斑馬紋設於有號誌，道路中段，行人穿越眾多之地點。。"},{"id":"c_525","v":"car","c":"signs","src":"汽車筆試 #525","q":"駕駛人行經路口時，發現交通指揮人員之手勢與行車管制號誌指示不一致，應如何遵行？","o":["以行車管制號誌為準，因號誌具有法律效力，手勢僅供參考。","以交通指揮人員之手勢為準，指揮手勢優先於號誌指示。","駕駛人得自行判斷路口狀況，擇一遵行即可"],"a":1,"e":"交通部官方標準答案為「以交通指揮人員之手勢為準，指揮手勢優先於號誌指示。」，建議搭配道路情境加深印象！"},{"id":"c_526","v":"car","c":"rules","src":"汽車筆試 #526","q":"圖中手勢代表何種意義？","o":["左方來車停止。","右方來車停止。","前方來車停止"],"a":0,"e":"交通部官方標準答案為「左方來車停止。」，建議搭配道路情境加深印象！"},{"id":"c_527","v":"car","c":"rules","src":"汽車筆試 #527","q":"行至圓環時，下列何者正確？","o":["可以在圓環臨時停車。","行至無號誌之圓環路口時，應讓已進入圓環車道之車輛先行。","圓環標誌，為禁制標誌，用以促使車輛駕駛人注意慢行，讓外環車輛優先通行"],"a":1,"e":"交通部官方標準答案為「行至無號誌之圓環路口時，應讓已進入圓環車道之車輛先行。」，建議搭配道路情境加深印象！"},{"id":"c_528","v":"car","c":"signs","src":"汽車筆試 #528","q":"以下標誌意義為何？","o":["行人優先區起點標誌。","行人危險標誌。","行人禁止進入標誌"],"a":0,"e":"交通部官方標準答案為「行人優先區起點標誌。」，建議搭配道路情境加深印象！"},{"id":"c_529","v":"car","c":"signs","src":"汽車筆試 #529","q":"以上標誌意義為何？","o":["指示前端道路無出口不能通行，設於不通道路之入口處。","前方道路施工中。","單行道"],"a":0,"e":"交通部官方標準答案為「指示前端道路無出口不能通行，設於不通道路之入口處。」，建議搭配道路情境加深印象！"},{"id":"c_530","v":"car","c":"signs","src":"汽車筆試 #530","q":"關於「停止線」，下列敘述何者錯誤？","o":["引導車輛駕駛人循指示之路線行駛。","本標線為白實線。","用以指示車輛停止之界線"],"a":0,"e":"交通部官方標準答案為「引導車輛駕駛人循指示之路線行駛。」，建議搭配道路情境加深印象！"},{"id":"c_531","v":"car","c":"signs","src":"汽車筆試 #531","q":"地上白色倒三角型標線為？","o":["讓路線。","單行道。","禁止停車"],"a":0,"e":"交通部官方標準答案為「讓路線。」，建議搭配道路情境加深印象！"},{"id":"c_532","v":"car","c":"rules","src":"汽車筆試 #532","q":"請問此手勢為何？","o":["右方來車速行。","左方來車速行。","右方來車左轉彎"],"a":0,"e":"交通部官方標準答案為「右方來車速行。」，建議搭配道路情境加深印象！"},{"id":"c_533","v":"car","c":"signs","src":"汽車筆試 #533","q":"駕駛人行經路口見路面繪有白色倒三角形「讓路線」標線，下列何種駕駛行為符合規定？","o":["須在標線前完全停車，確認安全後方可再行駛。","應減速慢行，注意幹道來車動態，禮讓幹道車輛優先通行。","標線僅提醒前方有路口，駕駛人可維持原速通過"],"a":1,"e":"交通部官方標準答案為「應減速慢行，注意幹道來車動態，禮讓幹道車輛優先通行。」，建議搭配道路情境加深印象！"},{"id":"c_535","v":"car","c":"signs","src":"汽車筆試 #535","q":"駕駛人行經山區道路，見前方設有「左側斷崖」警告標誌時，應如何因應？","o":["將車輛駛向道路左側，以便觀察崖邊狀況提早應變。","減速慢行，靠道路右側行駛，遠離斷崖側並注意路況變化。","加速通過該路段，縮短車輛暴露於危險區域之時間"],"a":1,"e":"交通部官方標準答案為「減速慢行，靠道路右側行駛，遠離斷崖側並注意路況變化。」，建議搭配道路情境加深印象！"},{"id":"c_536","v":"car","c":"rules","src":"汽車筆試 #536","q":"這個警察指揮手勢表示？","o":["前方來車停止。","前後停止左右通行。","全部車輛停止"],"a":0,"e":"交通部官方標準答案為「前方來車停止。」，建議搭配道路情境加深印象！"},{"id":"c_537","v":"car","c":"rules","src":"汽車筆試 #537","q":"汽車駕駛人行至輕軌捷運系統路口時？","o":["應減速慢行，確認安全後通過，必要時可停留於軌道區。","應注意列車動態，於確保安全下迅速通過，不得停留於軌道區。","若前方車輛壅塞，仍可駛入軌道區等待通行"],"a":1,"e":"交通部官方標準答案為「應注意列車動態，於確保安全下迅速通過，不得停留於軌道區。」，建議搭配道路情境加深印象！"},{"id":"c_538","v":"car","c":"signs","src":"汽車筆試 #538","q":"關於「車道管制號誌」，下列敘述何者正確？","o":["以紅、黃、綠圓形燈號管制車輛在路口之行止，設於交叉路口。","以「✕」形紅燈，「⬇️」形綠燈或「↙️」「↘️」形黃燈，管制個別車道之使用，常用於調撥車道路段。","以紅、綠色人形燈號指示行人可否通行，設於行人穿越道端點"],"a":1,"e":"交通部官方標準答案為「以「✕」形紅燈，「⬇️」形綠燈或「↙️」「↘️」形黃燈，管制個別車道之使用，常用於調撥車道路段。」，建議搭配道路情境加深印象！"},{"id":"c_539","v":"car","c":"signs","src":"汽車筆試 #539","q":"駕駛人行經無號誌路段之「斑馬紋行人穿越道」時，遇有行人正在穿越，應如何處置？","o":["減速並鳴按喇叭示警，提醒行人加速通過。","暫停讓行人優先通過，不得強行搶道。","行人應注意來車自行避讓，駕駛人可維持車速通過"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：暫停讓行人優先通過，不得強行搶道。。"},{"id":"c_540","v":"car","c":"signs","src":"汽車筆試 #540","q":"駕駛人行駛中見到「注意號誌」警告標誌時，應如何因應？","o":["表示前方號誌即將轉為紅燈，應立即減速準備停車。","表示前方設有行車管制號誌，應提前注意並準備依號誌指示行駛。","表示前方號誌僅供參考，駕駛人可自行判斷是否通行"],"a":1,"e":"交通部官方標準答案為「表示前方設有行車管制號誌，應提前注意並準備依號誌指示行駛。」，建議搭配道路情境加深印象！"},{"id":"c_541","v":"car","c":"signs","src":"汽車筆試 #541","q":"行車管制號誌顯示綠燈時，駕駛人應如何行駛？","o":["綠燈即享有絕對通行權，加速通過路口以避免號誌轉換。","可以通行，但轉彎時仍應禮讓直行車及行進中之行人優先通過。","綠燈僅表示建議通行，駕駛人仍須停車觀察後再起步"],"a":1,"e":"交通部官方標準答案為「可以通行，但轉彎時仍應禮讓直行車及行進中之行人優先通過。」，建議搭配道路情境加深印象！"},{"id":"c_542","v":"car","c":"rules","src":"汽車筆試 #542","q":"駕駛人接近路口時，見交通指揮人員對其方向做出停止手勢，此時駕駛人應將車輛停於何處？","o":["立即就地停車，不論車輛當時位於何處。","停於路口之停止線前方；無停止線者，停於路口邊緣前方。","緩慢駛入路口中央後停車，以利指揮人員辨識車輛動態"],"a":1,"e":"交通部官方標準答案為「停於路口之停止線前方；無停止線者，停於路口邊緣前方。」，建議搭配道路情境加深印象！"},{"id":"c_543","v":"car","c":"signs","src":"汽車筆試 #543","q":"「雙向道」警告標誌最主要設置於下列何種路段？","o":["所有雙向通行之道路，提醒駕駛人注意對向來車。","單行道路即將結束、轉為雙向通行之路段前方，預先警示駕駛人。","車道數減少之路段前方，提醒駕駛人注意匯流"],"a":1,"e":"交通部官方標準答案為「單行道路即將結束、轉為雙向通行之路段前方，預先警示駕駛人。」，建議搭配道路情境加深印象！"},{"id":"c_544","v":"car","c":"signs","src":"汽車筆試 #544","q":"「當心兒童」警告標誌最常設置於下列何種路段？","o":["人潮眾多之商圈或觀光景點周邊道路。","鄰近學校、幼兒園或兒童遊樂場所之道路。","設有行人穿越道之各路口。"],"a":1,"e":"交通部官方標準答案為「鄰近學校、幼兒園或兒童遊樂場所之道路。」，建議搭配道路情境加深印象！"},{"id":"c_545","v":"car","c":"rules","src":"汽車筆試 #545","q":"交通指揮人員做出不同手勢時，停止與通行之對象各有不同。下列關於指揮手勢之敘述，何者正確？","o":["單臂高舉過頭，僅正面來車停止，其餘方向來車可通行。","單臂高舉過頭，所有方向車輛均應停止。","單臂高舉過頭，前後方向來車停止，左右方向來車可通行"],"a":1,"e":"交通部官方標準答案為「單臂高舉過頭，所有方向車輛均應停止。」，建議搭配道路情境加深印象！"},{"id":"c_546","v":"car","c":"rules","src":"汽車筆試 #546","q":"執勤之交通警察比出圖片手勢時，其代表之涵義為何？","o":["前面來車停止。","右面來車停止。","左面來車速行"],"a":1,"e":"交通部官方標準答案為「右面來車停止。」，建議搭配道路情境加深印象！"},{"id":"c_547","v":"car","c":"signs","src":"汽車筆試 #547","q":"行車管制號誌以紅、黃、綠三色燈號，管制道路上車輛之行止。下列何者為行車管制號誌之正確功能？","o":["以紅、黃燈交替閃光，警示駕駛人注意慢行或停車再開。","以紅、綠燈號指示行人可否通行，並搭配倒數秒數顯示。","以紅、黃、綠燈號輪流顯示，指示車輛停止、注意或通行"],"a":2,"e":"交通部官方標準答案為「以紅、黃、綠燈號輪流顯示，指示車輛停止、注意或通行」，建議搭配道路情境加深印象！"},{"id":"c_548","v":"car","c":"signs","src":"汽車筆試 #548","q":"道路上設有紅色三角形「危險」警告標誌，其設置目的為何？","o":["前方為事故多發路段，提醒駕駛人減速慢行。","前方有未設專用警告標誌之危險路況，提醒駕駛人注意安全。","前方道路即將封閉，提醒駕駛人準備改道。"],"a":1,"e":"交通部官方標準答案為「前方有未設專用警告標誌之危險路況，提醒駕駛人注意安全。」，建議搭配道路情境加深印象！"},{"id":"c_549","v":"car","c":"rules","src":"汽車筆試 #549","q":"高速公路或快速公路與其他道路或其他高快速公路相互連接，並以匝道構成立體相交之部分，稱之為何？","o":["交流道。","系統端點。","平交路口"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：交流道。。"},{"id":"c_550","v":"car","c":"rules","src":"汽車筆試 #550","q":"汽車駕駛人行至多車道之圓環時，關於車輛優先權之規定何者正確？","o":["外側車道之車輛具有絕對優先權。","外側車道之車輛，應讓內側車道之車輛先行。","誰的車速快，誰就先行通過"],"a":1,"e":"交通部官方標準答案為「外側車道之車輛，應讓內側車道之車輛先行。」，建議搭配道路情境加深印象！"},{"id":"c_551","v":"car","c":"signs","src":"汽車筆試 #551","q":"駕駛人行駛中見前方設有「右側縮減」警告標誌，應如何因應？","o":["前方道路兩側同時變窄，應減速並居中行駛。","前方道路右側路寬縮減，應減速並提前靠左側車道行駛，注意匯流車輛。","前方右側道路封閉施工，應停車等候施工人員指揮通行。題號答"],"a":1,"e":"交通部官方標準答案為「前方道路右側路寬縮減，應減速並提前靠左側車道行駛，注意匯流車輛。」，建議搭配道路情境加深印象！"},{"id":"c_552","v":"car","c":"signs","src":"汽車筆試 #552","q":"行車至交岔路口，並已越過停止線，如果黃燈亮了，應該：","o":["停車。","退回行人穿越道後面。","繼續前進"],"a":2,"e":"交通部官方標準答案為「繼續前進」，建議搭配道路情境加深印象！"},{"id":"c_553","v":"car","c":"rules","src":"汽車筆試 #553","q":"汽車行駛至交岔路口，其設有劃分島，劃分快慢車道者，在慢車道上行駛之車輛：","o":["不得左轉。","可以左轉。","並無規定"],"a":0,"e":"交通部官方標準答案為「不得左轉。」，建議搭配道路情境加深印象！"},{"id":"c_554","v":"car","c":"rules","src":"汽車筆試 #554","q":"對向行駛之左右轉彎車輛，已轉彎須進入同一車道時應讓：","o":["右轉彎車輛先行。","左轉彎車輛先行。","同時前進"],"a":1,"e":"交通部官方標準答案為「左轉彎車輛先行。」，建議搭配道路情境加深印象！"},{"id":"c_555","v":"car","c":"signs","src":"汽車筆試 #555","q":"汽車行至號誌故障而無交通指揮人員指揮之交岔路口：","o":["支線道車應讓幹線道車先行。","幹線道車讓支線道車。","可以不相讓"],"a":0,"e":"交通部官方標準答案為「支線道車應讓幹線道車先行。」，建議搭配道路情境加深印象！"},{"id":"c_556","v":"car","c":"signs","src":"汽車筆試 #556","q":"汽車行駛至交岔路口，其行進轉彎，遇有交通指揮人員指揮與燈光號誌並用時，以：","o":["交通指揮人員指揮為準。","燈光號誌為準。","無規定"],"a":0,"e":"交通部官方標準答案為「交通指揮人員指揮為準。」，建議搭配道路情境加深印象！"},{"id":"c_557","v":"car","c":"rules","src":"汽車筆試 #557","q":"汽車行近行人穿越道前，應該：","o":["減速慢行，遇有行人穿越時，應暫停讓行人優先通過。","依號誌指示或交通指揮人員之指揮通過。","按鳴喇叭加速通過"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速慢行，遇有行人穿越時，應暫停讓行人優先通過。。"},{"id":"c_558","v":"car","c":"signs","src":"汽車筆試 #558","q":"汽車駕駛人行經有燈光號誌管制之交岔路口闖紅燈，經當場舉發者：","o":["罰鍰新臺幣 3,600~5,400 元。","吊扣駕照 1 個月。","罰鍰新臺幣 1,800~5,400 元並予違規記點"],"a":2,"e":"交通部官方標準答案為「罰鍰新臺幣 1,800~5,400 元並予違規記點」，建議搭配道路情境加深印象！"},{"id":"c_559","v":"car","c":"signs","src":"汽車筆試 #559","q":"汽車駕駛人，駕車闖紅燈，經當場舉發，除罰鍰外並記違規點數：","o":["1 點。","2 點。","3 點"],"a":2,"e":"交通部官方標準答案為「3 點」，建議搭配道路情境加深印象！"},{"id":"c_560","v":"car","c":"rules","src":"汽車筆試 #560","q":"在多車道之路口前：","o":["不得在雙白實線區變換車道。","為方便路口左右轉向，可在雙白實線區變換車道。","可在雙黃實線區變換車道"],"a":0,"e":"交通部官方標準答案為「不得在雙白實線區變換車道。」，建議搭配道路情境加深印象！"},{"id":"c_561","v":"car","c":"signs","src":"汽車筆試 #561","q":"汽車行經交岔路口，行車管制號誌為綠燈時：","o":["通行權在我，應加速通過。","應停車，再重新起步行駛通過。","應減速並小心行駛通過"],"a":2,"e":"交通部官方標準答案為「應減速並小心行駛通過」，建議搭配道路情境加深印象！"},{"id":"c_562","v":"car","c":"signs","src":"汽車筆試 #562","q":"行車至交岔路口，號誌為閃光黃燈時，應該如何處置才正確：","o":["停車察看，即可通過。","不必察看，快速通過。","減速接近，左右察看小心通過"],"a":2,"e":"閃光紅燈＝支線道「停車再開」；閃光黃燈＝幹線道「減速警告」。正解：減速接近，左右察看小心通過。"},{"id":"c_563","v":"car","c":"signs","src":"汽車筆試 #563","q":"汽車行經無號誌管制之交岔路口，比較安全的做法是：","o":["先看右，後看左。","先看左，後看右。","先看哪邊都無所謂"],"a":1,"e":"交通部官方標準答案為「先看左，後看右。」，建議搭配道路情境加深印象！"},{"id":"c_564","v":"car","c":"signs","src":"汽車筆試 #564","q":"汽車駕駛人，行經有燈光號誌管制之大眾捷運系統車輛共用通行交岔路口闖紅燈，經當場舉發者：","o":["罰鍰新臺幣 1,800～5,400 元並予違規記點。","吊扣駕照 1 個月。","罰鍰新臺幣 3,600～10,800 元並予違規記點"],"a":2,"e":"交通部官方標準答案為「罰鍰新臺幣 3,600～10,800 元並予違規記點」，建議搭配道路情境加深印象！"},{"id":"c_565","v":"car","c":"signs","src":"汽車筆試 #565","q":"汽車行駛至有大眾捷運系統車輛共用通行，但聲光號誌故障而無交通指揮人員指揮之交岔路口時，駕駛人應","o":["不用理會大眾捷運系統車輛的行車狀況，可直接通過。","暫停、看、聽兩方無大眾捷運系統車輛駛來，始得通過","按鳴喇叭，警示行人注意，即可通過"],"a":1,"e":"交通部官方標準答案為「暫停、看、聽兩方無大眾捷運系統車輛駛來，始得通過」，建議搭配道路情境加深印象！"},{"id":"c_566","v":"car","c":"signs","src":"汽車筆試 #566","q":"車輛行經輕軌號誌化路口，如何安全通過路口？","o":["注意有無輕軌通過，自行判斷通過路口","號誌燈指示為直行箭頭綠燈時，可自行左、右轉","遵守路口標誌標號及號誌指示行止"],"a":2,"e":"交通部官方標準答案為「遵守路口標誌標號及號誌指示行止」，建議搭配道路情境加深印象！"},{"id":"c_567","v":"car","c":"rules","src":"汽車筆試 #567","q":"下列哪種駕駛行為有誤？","o":["輕軌軌道黃線區禁止停留並儘速通過","輕軌聲光號誌警示音聲響時，不用停看聽，趕快加速通過","行經輕軌捷運共用通行交岔路口時，要遵守交通號誌"],"a":1,"e":"交通部官方標準答案為「輕軌聲光號誌警示音聲響時，不用停看聽，趕快加速通過」，建議搭配道路情境加深印象！"},{"id":"c_568","v":"car","c":"rules","src":"汽車筆試 #568","q":"汽車駕駛人，駕駛汽車行近行人穿越道或其他依法可供行人穿越之交岔路口，有行人穿越時，不暫停讓行人先行通過，經當場舉發者，處：","o":["罰鍰新臺幣 1,200~3,600 元並違規記點。","罰鍰新臺幣 1,200~6,000 元並違規記點及參加道安講習。","罰鍰新臺幣 1,800~5,400 元並違規記點"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：罰鍰新臺幣 1,200~6,000 元並違規記點及參加道安講習。。"},{"id":"c_569","v":"car","c":"rules","src":"汽車筆試 #569","q":"汽車駕駛人，駕駛汽車行近行人穿越道或其他依法可供行人穿越之交岔路口，有行人穿越時，不暫停讓行人先行通過，因而肇事致人受傷者，處：","o":["罰鍰新臺幣 1,200~6,000 元並違規記點。","罰鍰新臺幣 7,200~24,000 元並吊扣駕照 1 年。","罰鍰新臺幣 18,000~36,000 元並吊扣駕照 1 年至 2 年及參加道安講習。分類轉彎(左右轉、迴轉)題號答案圖示題目"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：罰鍰新臺幣 18,000~36,000 元並吊扣駕照 1 年至 2 年及參加道安講習。分類轉彎(左右轉、迴轉)題號答案圖示題目。"},{"id":"c_583","v":"car","c":"rules","src":"汽車筆試 #583","q":"設有劃分島劃分快慢車道之道路，大型車駕駛行駛時，其轉彎規定何者正確？","o":["慢車道可左轉、快車道亦可右轉，只需注意來車。","慢車道不得左轉、快車道不得右轉，但有標誌、標線或號誌指示者從其規定。","大型車可依車流狀況自行選擇轉彎方式"],"a":1,"e":"交通部官方標準答案為「慢車道不得左轉、快車道不得右轉，但有標誌、標線或號誌指示者從其規定。」，建議搭配道路情境加深印象！"},{"id":"c_584","v":"car","c":"signs","src":"汽車筆試 #584","q":"有關汽車行至無號誌或號誌故障而無交通指揮人員指揮之交岔路口，下列敘述何者錯誤？","o":["支線道車應暫停讓幹線道車先行。","未設標誌、標線或號誌劃分幹、支線道者，少線道車應暫停讓多線道車先行。","同為直行車或轉彎車者，右方車應暫停讓左方車先行"],"a":2,"e":"交通部官方標準答案為「同為直行車或轉彎車者，右方車應暫停讓左方車先行」，建議搭配道路情境加深印象！"},{"id":"c_585","v":"car","c":"rules","src":"汽車筆試 #585","q":"有關汽車行駛至交岔路口，其行進、轉彎之規定，以下敘述何者錯誤？","o":["由同向二車道進入一車道，無直行車道者，內車道之車輛應讓外車道之車輛先行。","由同向二車道進入一車道，應讓直行車道之車輛先行。","在交通壅塞時，內、外側車道車輛應互為禮讓，逐車交互輪流行駛，並保持安全距離及間隔"],"a":0,"e":"交通部官方標準答案為「由同向二車道進入一車道，無直行車道者，內車道之車輛應讓外車道之車輛先行。」，建議搭配道路情境加深印象！"},{"id":"c_586","v":"car","c":"rules","src":"汽車筆試 #586","q":"車輛轉彎時，下列何者不正確：","o":["汽車在同向二車道以上之道路，除準備左轉彎外，不得在內側車道行駛。","設有左右轉彎專用車道之交岔路口，直行車不得占用轉彎專用車道。","於無號誌管制路口且車道數相同時，轉彎車應暫停讓直行車先行"],"a":0,"e":"交通部官方標準答案為「汽車在同向二車道以上之道路，除準備左轉彎外，不得在內側車道行駛。」，建議搭配道路情境加深印象！"},{"id":"c_587","v":"car","c":"hazard","src":"汽車筆試 #587","q":"有關汽車駕駛人轉彎或變換車道時之規定，以下敘述何者正確？","o":["行經交岔路口未達中心處，占用來車道搶先左轉彎，處新臺幣 600～1,800 元。","設有左、右轉彎專用車道之交岔路口，直行車可行駛在專用車道上。","多車道左轉彎，不得駛入內側車道"],"a":0,"e":"交通部官方標準答案為「行經交岔路口未達中心處，占用來車道搶先左轉彎，處新臺幣 600～1,800 元。」，建議搭配道路情境加深印象！"},{"id":"c_588","v":"car","c":"rules","src":"汽車筆試 #588","q":"汽車駕駛人於路口左轉時，未禮讓對向直行車先行，依應受何種處罰？","o":["處罰鍰並吊扣牌照。","處新臺幣 600～1,800 元罰鍰。","處罰鍰並吊銷駕照"],"a":1,"e":"交通部官方標準答案為「處新臺幣 600～1,800 元罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_589","v":"car","c":"hazard","src":"汽車筆試 #589","q":"車輛左(右)轉彎時，應先顯示車輛前後之左(右)邊方向燈光；變換車道時，應先顯示欲變換車道方向之燈光，何者正確？","o":["顯示之方向燈應為 5 秒鐘。","顯示之方向燈光，應至完成轉彎或變換車道之行為。","顯示之方向燈，只要有顯示即可"],"a":1,"e":"交通部官方標準答案為「顯示之方向燈光，應至完成轉彎或變換車道之行為。」，建議搭配道路情境加深印象！"},{"id":"c_590","v":"car","c":"hazard","src":"汽車筆試 #590","q":"以下何種車輛轉彎時，會造成內輪差：","o":["小型車。","大型車。","兩者皆會"],"a":2,"e":"交通部官方標準答案為「兩者皆會」，建議搭配道路情境加深印象！"},{"id":"c_591","v":"car","c":"rules","src":"汽車筆試 #591","q":"汽車駕駛人於多車道路口右轉彎時，應如何選擇車道？","o":["任意車道皆可右轉。","應依標誌標線或利用外側車道轉彎。","由內側車道轉彎較安全"],"a":1,"e":"交通部官方標準答案為「應依標誌標線或利用外側車道轉彎。」，建議搭配道路情境加深印象！"},{"id":"c_592","v":"car","c":"rules","src":"汽車筆試 #592","q":"汽車駕駛人於路口左轉彎時，若前方已有車輛等待轉彎，應如何行為較為適當？","o":["繞過前車先行左轉。","依序停等。","直接進入對向車道轉彎"],"a":1,"e":"內側禁行機車或設有兩段左轉標誌時，應依規定兩段式左轉。正解：依序停等。。"},{"id":"c_593","v":"car","c":"signs","src":"汽車筆試 #593","q":"汽車駕駛人於設有路口行車導引線之路口，未依導引線行駛而直接切入轉彎路徑者：","o":["只要不影響他車行駛，並無違規。","不遵守標線指示，應處罰鍰。","僅需減速慢行即可"],"a":1,"e":"交通部官方標準答案為「不遵守標線指示，應處罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_594","v":"car","c":"rules","src":"汽車筆試 #594","q":"未領有汽車駕照駕駛小型車者應處罰鍰新臺幣：","o":["300～600 元。","3,600～7,200 元。","36,000～60,000 元"],"a":2,"e":"交通部官方標準答案為「36,000～60,000 元」，建議搭配道路情境加深印象！"},{"id":"c_595","v":"car","c":"signs","src":"汽車筆試 #595","q":"關於「行車方向指示標誌」，其在交通法規中的正式功能定義為何？","o":["用以指示行車方向之路線方位及編號。","用以告示車輛駕駛人必須遵照標誌指示方向行駛，具強制命令性質。","用以標示該路段為"],"a":0,"e":"交通部官方標準答案為「用以指示行車方向之路線方位及編號。」，建議搭配道路情境加深印象！"},{"id":"c_596","v":"car","c":"signs","src":"汽車筆試 #596","q":"關於圓環路段之交通標誌，下列敘述何者正確？","o":["「圓環」警告標誌設於圓環路口內，指示車輛應依逆時針方向行駛。","「圓環」警告標誌設於接近圓環路段前方，預告前方有圓環路口。","「圓環」警告標誌與「圓環遵行方向」標誌功能相同，可互相替代設置"],"a":1,"e":"交通部官方標準答案為「「圓環」警告標誌設於接近圓環路段前方，預告前方有圓環路口。」，建議搭配道路情境加深印象！"},{"id":"c_597","v":"car","c":"signs","src":"汽車筆試 #597","q":"汽車行駛至無號誌交岔路口時，下列敘述何者正確？","o":["直行車應讓轉彎車先行。","直行車尚未進入路口時轉彎車先行。","對向轉彎車應讓直行車先行"],"a":2,"e":"交通部官方標準答案為「對向轉彎車應讓直行車先行」，建議搭配道路情境加深印象！"},{"id":"c_598","v":"car","c":"signs","src":"汽車筆試 #598","q":"駕駛人行經路口見設有「右轉方向」遵行標誌，但其目的地位於左方，應如何處置？","o":["該標誌僅為建議性質，駕駛人可視需要自行決定轉彎方向。","應依標誌指示右轉，再另尋適當路徑前往目的地。","可先直行通過路口，於下一路口再左轉前往目的地"],"a":1,"e":"交通部官方標準答案為「應依標誌指示右轉，再另尋適當路徑前往目的地。」，建議搭配道路情境加深印象！"},{"id":"c_599","v":"car","c":"signs","src":"汽車筆試 #599","q":"汽車在設有劃分島劃分快慢車道之道路行駛，除另設有標誌、標線或號誌管制者，應依其指示行駛外，原則要如何行駛？","o":["快車道行駛之車輛不得左轉彎。","慢車道須先切入快車道再右轉。","慢車道上行駛之車輛不得左轉"],"a":2,"e":"交通部官方標準答案為「慢車道上行駛之車輛不得左轉」，建議搭配道路情境加深印象！"},{"id":"c_600","v":"car","c":"hazard","src":"汽車筆試 #600","q":"行至長隧道，若遇火災等緊急事故時，駕駛人應？","o":["保持鎮定，車輛立即向隧道兩側停靠，讓出通道以利救災車輛進入。","可利用車行聯絡隧道逕行迴車，趕快駛離現場。","將車輛停在原地"],"a":0,"e":"交通部官方標準答案為「保持鎮定，車輛立即向隧道兩側停靠，讓出通道以利救災車輛進入。」，建議搭配道路情境加深印象！"},{"id":"c_601","v":"car","c":"rules","src":"汽車筆試 #601","q":"在哪種情形下，汽車駕駛人可按鳴喇叭？","o":["行至急彎。","在郊外同一車道欲超越前車時。","以上皆可"],"a":2,"e":"交通部官方標準答案為「以上皆可」，建議搭配道路情境加深印象！"},{"id":"c_602","v":"car","c":"hazard","src":"汽車筆試 #602","q":"汽車行駛於彎道時，如發生輪胎打滑，最安全之處理方式為何？","o":["立即踩煞車減速。","迅速轉動方向盤修正方向。","放鬆油門，避免急加速或急煞"],"a":2,"e":"交通部官方標準答案為「放鬆油門，避免急加速或急煞」，建議搭配道路情境加深印象！"},{"id":"c_603","v":"car","c":"signs","src":"汽車筆試 #603","q":"駕駛人行駛中見前方設有「岔路」警告標誌，應如何因應？","o":["前方有道路交會，應減速慢行，注意側方可能有車輛匯入。","前方道路即將中斷，應準備迴轉或改道行駛。","前方道路分為兩線，應選擇內側車道加速駛離分流路段"],"a":0,"e":"交通部官方標準答案為「前方有道路交會，應減速慢行，注意側方可能有車輛匯入。」，建議搭配道路情境加深印象！"},{"id":"c_604","v":"car","c":"rules","src":"汽車筆試 #604","q":"汽車行駛至多車道圓環時，關於通行優先順序，下列敘述何者正確？","o":["應讓內側車道車輛先行。","應讓外側車道車輛先行。","由道路較寬或車流量較大道路駛來之車輛，優先進入圓環"],"a":0,"e":"交通部官方標準答案為「應讓內側車道車輛先行。」，建議搭配道路情境加深印象！"},{"id":"c_607","v":"car","c":"signs","src":"汽車筆試 #607","q":"行至設有左轉專用號誌路口，左轉號誌亮起時駕駛人應？","o":["立即加速通過路口，以免影響後方車流。","應依號誌指示左轉，並注意其他車輛及行人。","應先停車觀察，確認無車後再慢速左轉"],"a":1,"e":"交通部官方標準答案為「應依號誌指示左轉，並注意其他車輛及行人。」，建議搭配道路情境加深印象！"},{"id":"c_608","v":"car","c":"rules","src":"汽車筆試 #608","q":"在設有劃分島劃分快慢車道之道路，於慢車道行駛之車輛，其轉向規定下列何者正確？","o":["在安全無虞下，慢車道之車輛得隨時左轉。","慢車道之車輛不得直接左轉彎。","僅於無來車時，慢車道之車輛可直接左轉"],"a":1,"e":"交通部官方標準答案為「慢車道之車輛不得直接左轉彎。」，建議搭配道路情境加深印象！"},{"id":"c_609","v":"car","c":"signs","src":"汽車筆試 #609","q":"汽車行駛至交岔路口等候左轉，當號誌轉換為圓形綠燈時，應如何行駛？","o":["為維持交通順暢，應打方向燈後搶先左轉。","須等候對向無直行車輛，並確認安全後始得左轉，不得搶先通行。","無需理會對向直行車，只要是在路口中心點內即可優先左轉"],"a":1,"e":"交通部官方標準答案為「須等候對向無直行車輛，並確認安全後始得左轉，不得搶先通行。」，建議搭配道路情境加深印象！"},{"id":"c_611","v":"car","c":"rules","src":"汽車筆試 #611","q":"汽車行駛至交岔路口，右轉彎時，應先：","o":["顯示方向燈或手勢。","變換車道。","轉彎"],"a":0,"e":"交通部官方標準答案為「顯示方向燈或手勢。」，建議搭配道路情境加深印象！"},{"id":"c_612","v":"car","c":"rules","src":"汽車筆試 #612","q":"汽車向右轉彎時：","o":["應先顯示車輛前後之右邊方向燈。","應先顯示車輛前後之左邊方向燈。","右臂平伸向右表示向右轉彎"],"a":0,"e":"交通部官方標準答案為「應先顯示車輛前後之右邊方向燈。」，建議搭配道路情境加深印象！"},{"id":"c_613","v":"car","c":"signs","src":"汽車筆試 #613","q":"汽車行駛在設有彎道、坡路、狹路標誌之路段，應該：","o":["加速通過，以免車輛擁塞。","前車行駛速度太慢時，應按鳴喇叭使前車加速前進。","均應減速慢行，作隨時停車之準備"],"a":2,"e":"交通部官方標準答案為「均應減速慢行，作隨時停車之準備」，建議搭配道路情境加深印象！"},{"id":"c_614","v":"car","c":"rules","src":"汽車筆試 #614","q":"在內側車道行駛之車輛，欲在交岔路口左轉彎時，應該：","o":["在交岔路口 30 公尺前顯示方向燈，行至交岔路口中心處左轉。","行至交岔路口處即行左轉。","顯示右方向燈左轉"],"a":0,"e":"交通部官方標準答案為「在交岔路口 30 公尺前顯示方向燈，行至交岔路口中心處左轉。」，建議搭配道路情境加深印象！"},{"id":"c_615","v":"car","c":"signs","src":"汽車筆試 #615","q":"在設有彎道、坡路、狹橋、隧道標誌路段或鐵路平交道處：","o":["可以迴車。","減速至 5 公里左右始可迴車。","不得迴車"],"a":2,"e":"交通部官方標準答案為「不得迴車」，建議搭配道路情境加深印象！"},{"id":"c_617","v":"car","c":"rules","src":"汽車筆試 #617","q":"車輛於交岔路口左轉，以下何者為錯：","o":["等左轉燈號亮才可左轉前進。","等直行車通過後才可左轉前進。","綠燈亮即可搶先左轉"],"a":2,"e":"交通部官方標準答案為「綠燈亮即可搶先左轉」，建議搭配道路情境加深印象！"},{"id":"c_618","v":"car","c":"rules","src":"汽車筆試 #618","q":"汽車駕駛人行經道路設有劃分島，劃分快、慢車道，在快車道：","o":["可以右轉彎。","不得右轉彎。","無特別規定"],"a":1,"e":"交通部官方標準答案為「不得右轉彎。」，建議搭配道路情境加深印象！"},{"id":"c_619","v":"car","c":"rules","src":"汽車筆試 #619","q":"大型汽車在同向三車道以上之道路，除準備左轉彎外，不得行駛：","o":["內側車道。","中線車道。","外側車道"],"a":0,"e":"交通部官方標準答案為「內側車道。」，建議搭配道路情境加深印象！"},{"id":"c_620","v":"car","c":"rules","src":"汽車筆試 #620","q":"對向行駛之汽車，左右轉彎進入二車道以上之道路時：","o":["左轉彎車應進入外側車道，右轉彎車進入內側車道。","右轉彎車應進入外側車道，左轉彎車應進入內側車道。","任意行駛不受限制"],"a":1,"e":"交通部官方標準答案為「右轉彎車應進入外側車道，左轉彎車應進入內側車道。」，建議搭配道路情境加深印象！"},{"id":"c_621","v":"car","c":"rules","src":"汽車筆試 #621","q":"汽車行駛彎道時速度愈快，所產生的離心力：","o":["愈大。","愈小。","不變"],"a":0,"e":"交通部官方標準答案為「愈大。」，建議搭配道路情境加深印象！"},{"id":"c_622","v":"car","c":"hazard","src":"汽車筆試 #622","q":"汽車轉彎或變換車道時，駕駛人要養成將頭左右擺動察看的習性，是因為要：","o":["察看前方來車。","注意照後鏡的視野死角。","避開擋風玻璃的反光。分類注意大型車行駛及轉彎(內輪差、"],"a":1,"e":"交通部官方標準答案為「注意照後鏡的視野死角。」，建議搭配道路情境加深印象！"},{"id":"c_623","v":"car","c":"rules","src":"汽車筆試 #623","q":"當你開車停在路口，大型車停在你左前方準備右轉，下列何者最合理？","o":["轉彎車要禮讓直行車，所以應儘速通過。","若看得到大型車後視鏡，即代表對方一定看得到你。","應避免靠近其右側與轉彎內側範圍禮讓大型車先行右轉，避免陷入其內輪差與"],"a":2,"e":"交通部官方標準答案為「應避免靠近其右側與轉彎內側範圍禮讓大型車先行右轉，避免陷入其內輪差與」，建議搭配道路情境加深印象！"},{"id":"c_624","v":"car","c":"hazard","src":"汽車筆試 #624","q":"關於主動車距控制巡航系統(ACC)之感測限制，下列何種物體最容易導致系統誤判而進一步發生事故？","o":["於車道前方以正常速度穩定行進之大型車輛。","於施工路段，完全靜止狀態停留之工程緩撞車輛。","於鄰近車道以穩定速度變換車道之普通重型機車"],"a":1,"e":"交通部官方標準答案為「於施工路段，完全靜止狀態停留之工程緩撞車輛。」，建議搭配道路情境加深印象！"},{"id":"c_625","v":"car","c":"signs","src":"汽車筆試 #625","q":"大型車行駛於隧道內，前方車速較慢且無明顯禁止標誌時，下列何者正確？","o":["應待在原車道並維持安全距離行駛。","可隨時變換車道超車。","可短暫加速超車後，再回原車道"],"a":0,"e":"交通部官方標準答案為「應待在原車道並維持安全距離行駛。」，建議搭配道路情境加深印象！"},{"id":"c_626","v":"car","c":"hazard","src":"汽車筆試 #626","q":"大型車右轉時，為避免內輪差造成事故，應如何操作最正確？","o":["車輛右轉時應在距離交岔路口 30 公尺前顯示方向燈，換入外側車道、右轉車道或慢車道，行駛至路口後再行右轉。","靠右直接轉彎以縮短距離。","加速通過避免阻礙交通"],"a":0,"e":"交通部官方標準答案為「車輛右轉時應在距離交岔路口 30 公尺前顯示方向燈，換入外側車道、右轉車道或慢車道，行駛至路口後再行右轉。」，建議搭配道路情境加深印象！"},{"id":"c_627","v":"car","c":"rules","src":"汽車筆試 #627","q":"大型車裝載貨物行經隧道且遇交通壅塞時，下列何者最符合規定？","o":["可緊跟前車避免其他車輛插入。","應保持安全距離，注意貨物穩固並避免任意變換車道。","可視情況變換車道提高通行效率"],"a":1,"e":"交通部官方標準答案為「應保持安全距離，注意貨物穩固並避免任意變換車道。」，建議搭配道路情境加深印象！"},{"id":"c_628","v":"car","c":"rules","src":"汽車筆試 #628","q":"在高速公路行駛，遇前方車輛減速時，應如何處置？","o":["立即緊急煞車。","保持安全距離並逐漸減速。","變換車道快速超越"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：保持安全距離並逐漸減速。。"},{"id":"c_629","v":"car","c":"rules","src":"汽車筆試 #629","q":"在多車道道路欲由外側變換至中間車道，駕駛應依下列那一項規定行駛？","o":["先顯示欲變換車道方向之燈光或手勢。","安全距離足夠即可直接變換車道。","靠喇叭提示後再行變換車道"],"a":0,"e":"交通部官方標準答案為「先顯示欲變換車道方向之燈光或手勢。」，建議搭配道路情境加深印象！"},{"id":"c_630","v":"car","c":"rules","src":"汽車筆試 #630","q":"汽車駕駛人超車、讓車，以下何者為錯誤？","o":["彎道、陡坡、狹橋、隧道及施工路段，不得超車。","超越前車時，連續按鳴喇叭、變換燈光迫使前車讓道。","應禮讓教練車、幼童專用車、身心障礙者用特製車及校車"],"a":1,"e":"交通部官方標準答案為「超越前車時，連續按鳴喇叭、變換燈光迫使前車讓道。」，建議搭配道路情境加深印象！"},{"id":"c_631","v":"car","c":"hazard","src":"汽車筆試 #631","q":"大型貨車在雨天視線不佳的下坡路段行駛，裝載高重心貨物並略超出車尾，前方為狹窄隧道出口及交岔路口，附近有行人及機車正在接近，你作為駕駛最正確的行車處置是？","o":["降至低速檔，利用引擎煞車減速並保持隨時可煞停狀態，拉大跟車距離，注意內輪差及較大迴轉半徑、死角、行人優先、貨物穩固，並隨時準備停車。","保持速限行駛，只注意後方車流即可。","按鳴喇叭提示周圍後快速通過險區，保持流暢行車"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：降至低速檔，利用引擎煞車減速並保持隨時可煞停狀態，拉大跟車距離，注意內輪差及較大迴轉半徑、死角、行人優先、貨物穩固，並隨時準備停車。。"},{"id":"c_632","v":"car","c":"signs","src":"汽車筆試 #632","q":"汽車駕駛人跟隨大型車後方行駛在接近前方路口時，號誌燈即將轉換為紅燈，最適當處置方法為何？","o":["立即超越前車，加速通過以避免停等。","應減速並與前方大型車保持安全距離。","緊緊靠近大型車行駛，以避免其他車輛插入"],"a":1,"e":"交通部官方標準答案為「應減速並與前方大型車保持安全距離。」，建議搭配道路情境加深印象！"},{"id":"c_633","v":"car","c":"hazard","src":"汽車筆試 #633","q":"汽車行駛於高速公路，遇濃霧、濃煙、強風、大雨、夜間行車或其他特殊狀況，與前車應保持何種安全距離？","o":["維持正常的安全距離。","小型車的安全距離改為大型車的安全距離，大型車的安全距離不變。","安全距離應酌量增加，並保持隨時可以煞停之距離"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：安全距離應酌量增加，並保持隨時可以煞停之距離。"},{"id":"c_634","v":"car","c":"rules","src":"汽車筆試 #634","q":"在正常天候狀況下，車輛行駛高速公路或快速公路，行車速率為每小時 90 公里時，車輛與前車之安全距離為：","o":["大型車 45 公尺、小型車 70 公尺。","大型車 70 公尺、小型車 45 公尺。","大、小型車都是 70 公尺"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：大型車 70 公尺、小型車 45 公尺。。"},{"id":"c_635","v":"car","c":"rules","src":"汽車筆試 #635","q":"我方車尚未進入交岔路口，而對向大型車已進入路口並轉彎，我應如何處置較為適當？","o":["轉彎車應讓直行車先行，大型車應讓我優先通過。","預先於停止線停車，讓其先行通過。","猛按喇叭促使大型車讓路"],"a":1,"e":"交通部官方標準答案為「預先於停止線停車，讓其先行通過。」，建議搭配道路情境加深印象！"},{"id":"c_636","v":"car","c":"rules","src":"汽車筆試 #636","q":"小型汽車跟隨大型車行駛時，應如何確保安全？","o":["貼近行駛以便超車。","保持安全距離並注意前車動態。","瞬間加速超車"],"a":1,"e":"交通部官方標準答案為「保持安全距離並注意前車動態。」，建議搭配道路情境加深印象！"},{"id":"c_637","v":"car","c":"rules","src":"汽車筆試 #637","q":"大型車行駛狹窄道路，若對向來車為小型車，最適當作法為何？","o":["由大型車優先通行。","視情況減速禮讓。","鳴喇叭要求讓道"],"a":1,"e":"交通部官方標準答案為「視情況減速禮讓。」，建議搭配道路情境加深印象！"},{"id":"c_638","v":"car","c":"rules","src":"汽車筆試 #638","q":"行經狹窄道路會車時應如何？","o":["減速並禮讓。","加速通過。","鳴喇叭要求對方讓路"],"a":0,"e":"交通部官方標準答案為「減速並禮讓。」，建議搭配道路情境加深印象！"},{"id":"c_639","v":"car","c":"signs","src":"汽車筆試 #639","q":"大型車行至無號誌交岔路口，遇對向車輛已進入優先通行範圍時，最正確的行為是？","o":["可憑體積優先。","減速並讓對方先行。","不需減速，只注意後方"],"a":1,"e":"交通部官方標準答案為「減速並讓對方先行。」，建議搭配道路情境加深印象！"},{"id":"c_640","v":"car","c":"rules","src":"汽車筆試 #640","q":"使用燈光之相關規定下列何者有誤？","o":["行經隧道，由於隧道內照明清楚，視線也清晰，可以不開亮頭燈，以節省耗電。","非遇雨、霧、雪時，不得使用霧燈。","行經公路主管機關或警察機關公告之山區或特殊路線之路段，涵洞或車行地下道，應依標誌指示使用燈光"],"a":0,"e":"交通部官方標準答案為「行經隧道，由於隧道內照明清楚，視線也清晰，可以不開亮頭燈，以節省耗電。」，建議搭配道路情境加深印象！"},{"id":"c_641","v":"car","c":"signs","src":"汽車筆試 #641","q":"大型車裝載砂石行駛於設有快慢車道分隔島之道路慢車道，行經無號誌交岔路口且遇路面顛簸時，下列何者最符合規定？","o":["應確實覆蓋及固定貨物，並依慢車道速限行駛且減速慢行、隨時準備停車。","只要未超速即可，貨物顛簸屬正常現象無需處理。","僅需符合慢車道速限 40 公里，無須特別覆蓋貨物"],"a":0,"e":"交通部官方標準答案為「應確實覆蓋及固定貨物，並依慢車道速限行駛且減速慢行、隨時準備停車。」，建議搭配道路情境加深印象！"},{"id":"c_642","v":"car","c":"signs","src":"汽車筆試 #642","q":"車輛發生故障不能行駛，應即設法移置於無礙交通之處，在未移置前或移置後之車輛故障標誌處理做法下列何者有誤？","o":["在行車時速 40 公里以下之路段，應豎立於車身後方 100 公尺之路面上，車前適當位置得視需要設置。","在行車時速逾 40 公里之路段，應豎立於車身後方 30 公尺至 100 公尺之路面上，車前適當位置得視需要設置。","交通擁擠之路段，應懸掛於車身之後部，車前適當位置得視需要設置"],"a":0,"e":"交通部官方標準答案為「在行車時速 40 公里以下之路段，應豎立於車身後方 100 公尺之路面上，車前適當位置得視需要設置。」，建議搭配道路情境加深印象！"},{"id":"c_643","v":"car","c":"hazard","src":"汽車筆試 #643","q":"避免與大型車發生事故，以下何者為正確觀念？","o":["盡量靠近大型車行駛。","避免進入死角並保持安全距離。","從右側快速通過"],"a":1,"e":"交通部官方標準答案為「避免進入死角並保持安全距離。」，建議搭配道路情境加深印象！"},{"id":"c_644","v":"car","c":"rules","src":"汽車筆試 #644","q":"汽車駕駛人於路口停等時停在大型車右前方，最可能產生何種風險？","o":["大型車因視線良好，能清楚辨識右前方小型車，雙方可安全通過。","小型車進入大型車側內輪差範圍，大型車駕駛難以察覺，有遭捲入輾壓之風險。","大型車起步較慢，小型車可趁機搶先通過路口，不會有危險"],"a":1,"e":"交通部官方標準答案為「小型車進入大型車側內輪差範圍，大型車駕駛難以察覺，有遭捲入輾壓之風險。」，建議搭配道路情境加深印象！"},{"id":"c_645","v":"car","c":"hazard","src":"汽車筆試 #645","q":"大型車在夜間停於路邊，遇視線不清時，或在夜間無燈光設備或照明不清之道路時，下列處理方式何者正確？","o":["僅開啟小燈即可。","不需任何燈光標示。","應顯示停車燈或反光標識"],"a":2,"e":"交通部官方標準答案為「應顯示停車燈或反光標識」，建議搭配道路情境加深印象！"},{"id":"c_646","v":"car","c":"rules","src":"汽車筆試 #646","q":"大型車行駛高速公路，與前車距離過近時最可能發生何種危險？","o":["提升行車效率。","增加車輛穩定性。","反應時間縮短導致發生追撞"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：反應時間縮短導致發生追撞。"},{"id":"c_647","v":"car","c":"rules","src":"汽車筆試 #647","q":"車輛暫停於路邊時，下列規定何者有誤？","o":["禁止臨時停車處所，只要不妨礙其他人車通行，可以暫停。","機場、車站、碼頭、學校、娛樂、展覽、競技、市場或其他公共場所出、入口及消防栓之前，不得停車。","臨時停車時應依車輛順行方向緊靠道路邊緣，其前後輪胎外側距離緣石或路面邊緣不得逾 60 公分"],"a":0,"e":"交通部官方標準答案為「禁止臨時停車處所，只要不妨礙其他人車通行，可以暫停。」，建議搭配道路情境加深印象！"},{"id":"c_648","v":"car","c":"rules","src":"汽車筆試 #648","q":"小型汽車駕駛人突然切入大型車前方車道並急減速，這種行為應如何認定？","o":["緊急狀況合法駕駛行為，並無違規。","屬違規駕駛行為，易導致交通事故。","小型車有優先通行權，僅需注意車距即可"],"a":1,"e":"交通部官方標準答案為「屬違規駕駛行為，易導致交通事故。」，建議搭配道路情境加深印象！"},{"id":"c_649","v":"car","c":"hazard","src":"汽車筆試 #649","q":"下列何者為大型車「視野死角」之正確意義？","o":["駕駛人透過照後鏡即可完全看見之範圍。","駕駛人無法直接或間接觀察之區域。","僅限車輛後方看不到之區域"],"a":1,"e":"交通部官方標準答案為「駕駛人無法直接或間接觀察之區域。」，建議搭配道路情境加深印象！"},{"id":"c_650","v":"car","c":"hazard","src":"汽車筆試 #650","q":"關於大型車視野死角，下列何者為錯誤觀念？","o":["死角可能存在於車輛側方。","只要看見駕駛人即可確保被看見。","死角範圍可能隨車型不同而改變。題號答"],"a":1,"e":"交通部官方標準答案為「只要看見駕駛人即可確保被看見。」，建議搭配道路情境加深印象！"},{"id":"c_651","v":"car","c":"rules","src":"汽車筆試 #651","q":"在高速或快速公路上，大型車除超車外，應利用：","o":["外側車道。","內側車道。","未規定。行駛"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：外側車道。。"},{"id":"c_652","v":"car","c":"rules","src":"汽車筆試 #652","q":"在轉彎時發生車禍的原因為駕駛人：","o":["僅疏忽視野死角。","僅疏忽內輪差。","既疏忽"],"a":2,"e":"交通部官方標準答案為「既疏忽」，建議搭配道路情境加深印象！"},{"id":"c_653","v":"car","c":"rules","src":"汽車筆試 #653","q":"大型車輛通過時猶如唧筒吸走空氣，隨後會產生強大之吸力，故與大型車併行或會車時應：","o":["握緊方向盤。","放鬆方向盤。","左右晃動方向盤"],"a":0,"e":"交通部官方標準答案為「握緊方向盤。」，建議搭配道路情境加深印象！"},{"id":"c_654","v":"car","c":"rules","src":"汽車筆試 #654","q":"汽車轉彎時，軸距愈長則內外輪差也愈大，也就是所需路面的寬度也：","o":["愈小。","愈大。","不變"],"a":1,"e":"交通部官方標準答案為「愈大。」，建議搭配道路情境加深印象！"},{"id":"c_691","v":"car","c":"rules","src":"汽車筆試 #691","q":"汽車所有人已領有號牌而不懸掛或不依指定位置懸掛者，應處罰：","o":["罰鍰並吊扣牌照。","罰鍰並吊銷牌照。","罰鍰，當場移置保管該汽車並吊銷牌照"],"a":2,"e":"交通部官方標準答案為「罰鍰，當場移置保管該汽車並吊銷牌照」，建議搭配道路情境加深印象！"},{"id":"c_692","v":"car","c":"hazard","src":"汽車筆試 #692","q":"行經積水路面時，若感覺車輛產生「水漂現象」(輪胎失去抓地力浮於水面)，應如何處置？","o":["立即用力踩下煞車，試圖增加阻力。","握穩方向盤維持直線，並緩慢鬆開油門，切勿急踩煞車。","大力踩下油門，衝出積水區"],"a":1,"e":"交通部官方標準答案為「握穩方向盤維持直線，並緩慢鬆開油門，切勿急踩煞車。」，建議搭配道路情境加深印象！"},{"id":"c_693","v":"car","c":"hazard","src":"汽車筆試 #693","q":"行車時若發現輪胎突然爆胎，下列哪一種反應是「錯誤」的？","o":["緊握方向盤並維持直線行駛。","應立即猛踩煞車，務求在最短距離內停下車輛。","緩慢鬆開油門，並尋求安全地點靠邊停放"],"a":1,"e":"交通部官方標準答案為「應立即猛踩煞車，務求在最短距離內停下車輛。」，建議搭配道路情境加深印象！"},{"id":"c_694","v":"car","c":"hazard","src":"汽車筆試 #694","q":"汽車行駛於道路上時，保持安全距離，如遇前車突然減速或煞車時，此時最小安全跟車距離為？","o":["供駕駛人反應距離及煞車距離。","供駕駛人反應距離。","供駕駛人煞車距離"],"a":0,"e":"交通部官方標準答案為「供駕駛人反應距離及煞車距離。」，建議搭配道路情境加深印象！"},{"id":"c_695","v":"car","c":"rules","src":"汽車筆試 #695","q":"汽車駕駛人駕駛車輛，行駛於道路時，應避免發生下列何種行為？","o":["與前車保持適當安全距離。","注意車前狀況。","任意變換車道"],"a":2,"e":"交通部官方標準答案為「任意變換車道」，建議搭配道路情境加深印象！"},{"id":"c_696","v":"car","c":"hazard","src":"汽車筆試 #696","q":"汽車駕駛人於雨天行駛，遇地面濕滑且前方車輛行駛不穩時，應如何駕駛？","o":["加速超越前車。","緊跟前車避免後方車輛超車。","增加安全距離並隨時注意前方車輛"],"a":2,"e":"交通部官方標準答案為「增加安全距離並隨時注意前方車輛」，建議搭配道路情境加深印象！"},{"id":"c_697","v":"car","c":"rules","src":"汽車筆試 #697","q":"汽車駕駛人決定是否超車時，最重要之判斷因素為何？","o":["車速是否較快。","是否具備足夠安全距離與視線。","是否能快速完成動作"],"a":1,"e":"交通部官方標準答案為「是否具備足夠安全距離與視線。」，建議搭配道路情境加深印象！"},{"id":"c_698","v":"car","c":"rules","src":"汽車筆試 #698","q":"下列敘述何者錯誤？","o":["大型汽車在同向 3 車道以上之道路，除準備左轉彎外，不得在內側車道行駛。","小型汽車內外側車道均可行駛，行駛速度較慢時，應在外側車道行駛，且得任意變換車道。","除準備停車或臨時停車外，不得駛出路面邊線或跨越兩條車道行駛"],"a":1,"e":"交通部官方標準答案為「小型汽車內外側車道均可行駛，行駛速度較慢時，應在外側車道行駛，且得任意變換車道。」，建議搭配道路情境加深印象！"},{"id":"c_699","v":"car","c":"rules","src":"汽車筆試 #699","q":"汽車行駛中，欲超越同一車道之前車時應顯示左方向燈並與前車左側保持多少距離以上之間隔超過，行至安全距離後，再顯示右方向燈駛入原行路線：","o":["0.5 公尺。","1 公尺。","2 公尺"],"a":0,"e":"交通部官方標準答案為「0.5 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_700","v":"car","c":"rules","src":"汽車筆試 #700","q":"在未設有快慢車道分隔島之道路，四輪以上汽車及大型重型機車在劃有快慢車道分隔線之道路行駛，下列何種行為不得行駛慢車道？","o":["起駛。","準備轉彎。","超車"],"a":2,"e":"交通部官方標準答案為「超車」，建議搭配道路情境加深印象！"},{"id":"c_701","v":"car","c":"rules","src":"汽車筆試 #701","q":"汽車行駛中，遇到下列車種，何者須禮讓：","o":["教練車。","幼童專用車。","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"c_702","v":"car","c":"hazard","src":"汽車筆試 #702","q":"行駛中遇到救護車、消防車、警備車等執行勤務時，應如何避讓？","o":["在原地立即緊急煞車。","向左右兩側避讓(如靠向路邊)，讓出中間通道供其通行。","尾隨救護車後方行駛，以利快速通過路口"],"a":1,"e":"交通部官方標準答案為「向左右兩側避讓(如靠向路邊)，讓出中間通道供其通行。」，建議搭配道路情境加深印象！"},{"id":"c_703","v":"car","c":"rules","src":"汽車筆試 #703","q":"行駛中胎壓偵測警示燈持續恆亮，代表：","o":["胎壓偵測系統(TPMS)故障或通訊異常。","一或二輪以上輪胎沒氣(胎壓不足)，盡快至安全處檢查四輪胎壓是否正常。","剛保養或換胎後，未進行系統重置或傳感器配對"],"a":1,"e":"交通部官方標準答案為「一或二輪以上輪胎沒氣(胎壓不足)，盡快至安全處檢查四輪胎壓是否正常。」，建議搭配道路情境加深印象！"},{"id":"c_704","v":"car","c":"rules","src":"汽車筆試 #704","q":"8 公噸以上汽車未依規定裝設行車紀錄器及行車視野輔助系統者，處汽車所有人：","o":["罰鍰。","吊扣行車執照","吊銷駕照"],"a":0,"e":"交通部官方標準答案為「罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_705","v":"car","c":"rules","src":"汽車筆試 #705","q":"計程車駕駛人，不依規定辦理執業登記，並領取登記證，即行執業者：","o":["吊扣駕照。","吊銷駕照。","處以罰鍰"],"a":2,"e":"交通部官方標準答案為「處以罰鍰」，建議搭配道路情境加深印象！"},{"id":"c_706","v":"car","c":"hazard","src":"汽車筆試 #706","q":"關於預防水漂現象的駕駛行為，下列敘述何者最正確？","o":["水漂現象主要與路面積水深度有關，只要積水未超過輪胎胎面高度，維持正常速度行駛即可安全通過。","雨天行經積水路段前應提前減速，因為車速愈高，輪胎排水能力愈不足，水漂風險隨車速顯著增加；同時應確保胎紋深度足夠以維持排水功能。","現代車輛普遍配備 ABS 防鎖死煞車系統，已能有效防止水漂現象，駕駛人只需正常行駛，必要時全力踩下煞車即可由系統自動處理"],"a":1,"e":"交通部官方標準答案為「雨天行經積水路段前應提前減速，因為車速愈高，輪胎排水能力愈不足，水漂風險隨車速顯著增加；同時應確保胎紋深度足夠以維持排水功能。」，建議搭配道路情境加深印象！"},{"id":"c_707","v":"car","c":"hazard","src":"汽車筆試 #707","q":"夜間行駛於無照明設備之郊區道路，且對向無來車或前方無前車時，應使用何種燈光？","o":["開啟霧燈。","適時使用遠光燈，以增加視距。","開啟近光燈，以免耗電"],"a":1,"e":"交通部官方標準答案為「適時使用遠光燈，以增加視距。」，建議搭配道路情境加深印象！"},{"id":"c_708","v":"car","c":"signs","src":"汽車筆試 #708","q":"行駛中若發現儀表板之「水溫警示燈」亮起紅燈，代表引擎溫度過高，應如何處理？","o":["加速趕往最近的加油站。","儘速找安全處停車熄火，待引擎冷卻後再檢查，切勿立即開啟水箱蓋。","不須理會，只要車輛還能行駛就代表沒有壞"],"a":1,"e":"交通部官方標準答案為「儘速找安全處停車熄火，待引擎冷卻後再檢查，切勿立即開啟水箱蓋。」，建議搭配道路情境加深印象！"},{"id":"c_709","v":"car","c":"rules","src":"汽車筆試 #709","q":"設於主線車道與匝道之間，專供汽車駛離主線車道進入匝道前之車道稱為？","o":["加速車道。","減速車道。","路肩匝道"],"a":1,"e":"交通部官方標準答案為「減速車道。」，建議搭配道路情境加深印象！"},{"id":"c_710","v":"car","c":"signs","src":"汽車筆試 #710","q":"行車速度，依速限標誌或標線之規定，無標誌或標線者，在設有快慢車道分隔線之「慢車道」行駛，其最高時速限制為何？","o":["行車時速不得超過 30 公里。","行車時速不得超過 40 公里。","行車時速不得超過 50 公里"],"a":1,"e":"交通部官方標準答案為「行車時速不得超過 40 公里。」，建議搭配道路情境加深印象！"},{"id":"c_711","v":"car","c":"rules","src":"汽車筆試 #711","q":"下列關於「行車分向線」與「分向限制線」的法規定義差異，何者正確？","o":["行車分向線為黃虛線，准許跨越超車；分向限制線為雙黃實線，禁止跨越、迴轉。","兩者皆為白實線，僅用於區分快慢車道。","行車分向線僅設置於國道，一般道路僅有分向限制線"],"a":0,"e":"交通部官方標準答案為「行車分向線為黃虛線，准許跨越超車；分向限制線為雙黃實線，禁止跨越、迴轉。」，建議搭配道路情境加深印象！"},{"id":"c_712","v":"car","c":"signs","src":"汽車筆試 #712","q":"關於路面上劃設之黃色虛線「行車分向線」，其在法規上的主要功能為何？","o":["用以分隔對向車道，禁止變換車道。","用以分隔對向車道，在安全情況下准許超車。","用以標示路邊停車範圍，禁止臨時停車"],"a":1,"e":"交通部官方標準答案為「用以分隔對向車道，在安全情況下准許超車。」，建議搭配道路情境加深印象！"},{"id":"c_713","v":"car","c":"rules","src":"汽車筆試 #713","q":"大型車輛在高速公路行駛時，若欲超越前行車，下列敘述何者正確？","o":["得利用內側超車道進行超車。","得暫時利用緊臨外側車道之車道進行超車。","只要不堵塞行車可由路肩進行超車"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：得暫時利用緊臨外側車道之車道進行超車。。"},{"id":"c_714","v":"car","c":"rules","src":"汽車筆試 #714","q":"在高速或快速公路之加速車道、減速車道或單車道匝道上，下列敘述何者正確？","o":["不得超越前車。","前車慢行阻路時，可以在加速車道超車。","只要保持安全距離，可以在減速車道超車"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：不得超越前車。。"},{"id":"c_716","v":"car","c":"rules","src":"汽車筆試 #716","q":"關於高速或快速公路「減速車道」的定義與位置，下列何者正確？","o":["設於主線車道與匝道之間，供汽車駛進主線前之車道。","設於主線車道與匝道之間，供汽車駛離主線進入匝道前之車道。","設於主線出口處，供汽車匯入主線之車道"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：設於主線車道與匝道之間，供汽車駛離主線進入匝道前之車道。。"},{"id":"c_718","v":"car","c":"rules","src":"汽車筆試 #718","q":"以下有關交流道的敘述何者錯誤？","o":["指高速公路與快速公路相互間，高速公路或快速公路與其他道路連接，以匝道構成立體相交之部份。","速限一般為 40~60 公里/小時。","指設於主線入口最右側，供汽車駛進主線前加速之車道"],"a":2,"e":"交通部官方標準答案為「指設於主線入口最右側，供汽車駛進主線前加速之車道」，建議搭配道路情境加深印象！"},{"id":"c_719","v":"car","c":"signs","src":"汽車筆試 #719","q":"道路入口處設有「禁止任何車輛進入」標誌，下列何種車輛之通行方式符合規定？","o":["機車體積較小，可減速慢行進入該路段。","任何車輛均不得進入，但執行緊急任務之消防車、救護車等不受限制。","該標誌僅禁止汽車進入，自行車與機車不在管制範圍內"],"a":1,"e":"交通部官方標準答案為「任何車輛均不得進入，但執行緊急任務之消防車、救護車等不受限制。」，建議搭配道路情境加深印象！"},{"id":"c_720","v":"car","c":"rules","src":"汽車筆試 #720","q":"關於「路寬變更線」之功能，下列敘述何者正確？","o":["以黃色虛線標繪，警告前方道路正在施工，應減速慢行。","警告車輛駕駛人路寬縮減或車道數減少，應謹慎行車，並禁止超車。其線型為雙黃實線或黃虛線與黃實線並列，線寬與間隔均為 10 公分。","以雙白實線標繪於車道減少處，禁止車輛跨越變換車道。"],"a":1,"e":"交通部官方標準答案為「警告車輛駕駛人路寬縮減或車道數減少，應謹慎行車，並禁止超車。其線型為雙黃實線或黃虛線與黃實線並列，線寬與間隔均為 10 公分。」，建議搭配道路情境加深印象！"},{"id":"c_721","v":"car","c":"rules","src":"汽車筆試 #721","q":"汽車行駛至多車道的圓環，下列何者正確?","o":["應讓外側車道之車輛先行。","應讓內側車道之車輛先行。","應讓未進入圓環之車輛先行"],"a":1,"e":"交通部官方標準答案為「應讓內側車道之車輛先行。」，建議搭配道路情境加深印象！"},{"id":"c_722","v":"car","c":"rules","src":"汽車筆試 #722","q":"大型車行駛高速或快速公路，應行駛之駕駛行為，請選出正確選項？","o":["應行駛於外側車道。","得暫時利用緊鄰外側車道之車道超越前車。","以上皆是"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：以上皆是。"},{"id":"c_724","v":"car","c":"rules","src":"汽車筆試 #724","q":"關於國道高速公路之最高速限規定，下列敘述何者正確？","o":["每小時 120 公里。","依速限標誌指示。","每小時 110 公里"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：依速限標誌指示。。"},{"id":"c_726","v":"car","c":"rules","src":"汽車筆試 #726","q":"汽車欲自交流道、服務區或休息站進入高速公路主線車道時，應在加速車道中如何行駛？","o":["加速後即可進入。","逐漸加速行駛至末端停等後進入。","逐漸加速並判明交通情況確達安全距離後進入"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：逐漸加速並判明交通情況確達安全距離後進入。"},{"id":"c_727","v":"car","c":"rules","src":"汽車筆試 #727","q":"「車道線」或「行車分向線」，關於兩者之差異，下列何者正確？","o":["「車道線」用以劃分同向車道，供同方向車輛分道行駛；「行車分向線」用以劃分對向車流，區隔雙向來車。","「車道線」用以劃分對向車流，禁止車輛跨越至對向車道；「行車分向線」用以劃分同向車道。","兩者皆用以劃分同向車道，差異僅在設置路段之速限不同"],"a":0,"e":"交通部官方標準答案為「「車道線」用以劃分同向車道，供同方向車輛分道行駛；「行車分向線」用以劃分對向車流，區隔雙向來車。」，建議搭配道路情境加深印象！"},{"id":"c_729","v":"car","c":"rules","src":"汽車筆試 #729","q":"高速公路速限 90 公里以上路段，時速低於 80 公里的小型車應行駛於？","o":["內側車道。","外側車道。","以上均可"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：外側車道。。"},{"id":"c_730","v":"car","c":"rules","src":"汽車筆試 #730","q":"有關高速或快速公路加速車道之敘述，下列何者錯誤？","o":["專供汽車由匝道駛入主線車道前加速使用。","設於匝道與主線車道之間。","供汽車駛離主線加速用"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：供汽車駛離主線加速用。"},{"id":"c_731","v":"car","c":"signs","src":"汽車筆試 #731","q":"下列何者非圖中標誌告示意義:","o":["遵行方向。","僅准直行。","單行道"],"a":2,"e":"交通部官方標準答案為「單行道」，建議搭配道路情境加深印象！"},{"id":"c_732","v":"car","c":"signs","src":"汽車筆試 #732","q":"駕駛人行經狹窄路段，見設有「禁止會車」標誌，此時對向已有來車駛入該路段，應如何處置？","o":["加速搶先通過，避免兩車在狹窄路段並行。","暫停等候對向車輛先行通過後，再駛入該路段。","兩車同時減速慢行，小心緩慢交會通過即可"],"a":1,"e":"交通部官方標準答案為「暫停等候對向車輛先行通過後，再駛入該路段。」，建議搭配道路情境加深印象！"},{"id":"c_734","v":"car","c":"signs","src":"汽車筆試 #734","q":"駕駛人行駛中見前方設有橙色底「指示改道方向」標誌，下列敘述何者正確？","o":["屬於長期設置之遵行標誌，表示該道路已永久變更行車方向。","屬於臨時性施工標誌，表示前方道路施工，應依箭頭方向改道行駛。","屬於建議性質之指示標誌，駕駛人可自行評估是否改道"],"a":1,"e":"交通部官方標準答案為「屬於臨時性施工標誌，表示前方道路施工，應依箭頭方向改道行駛。」，建議搭配道路情境加深印象！"},{"id":"c_735","v":"car","c":"rules","src":"汽車筆試 #735","q":"小型車輛行駛於高快速公路時，於不堵塞行車之狀況下，得以該路段容許之最高速限行駛於超車道，請問下列何者為高快速道路之超車道？","o":["最內側車道。","最外側車道。","中間車道"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：最內側車道。。"},{"id":"c_736","v":"car","c":"hazard","src":"汽車筆試 #736","q":"四輪以上汽車除起駛、準備轉彎、準備停車或臨時停車外，針對行駛於慢車道敘述何者正確？","o":["可以在設有快慢車道分隔島之道路行駛。","可以在劃有快慢車道分隔線之道路行駛。","以上皆可"],"a":0,"e":"交通部官方標準答案為「可以在設有快慢車道分隔島之道路行駛。」，建議搭配道路情境加深印象！"},{"id":"c_737","v":"car","c":"rules","src":"汽車筆試 #737","q":"欲超越同一車道之前車時，應如何處理？","o":["只要有足夠安全距離，就可以直接加速超車。","先鳴喇叭 2 單響或變換燈光 1 次，俟前車減速靠邊或以手勢表示允讓後，始得超越。","只需靠近前車並閃大燈告知即可超車，不需等待回應"],"a":1,"e":"交通部官方標準答案為「先鳴喇叭 2 單響或變換燈光 1 次，俟前車減速靠邊或以手勢表示允讓後，始得超越。」，建議搭配道路情境加深印象！"},{"id":"c_738","v":"car","c":"rules","src":"汽車筆試 #738","q":"汽車行駛於未劃設慢車道之雙向二車道，在劃有行車分向線之直線路段，有關超車的敘述，下列何者正確？","o":["禁止超車，也不得駛越行車分向線。","超車時得駛越行車分向線，但不能並行競駛。","超車時得駛越行車分向線，也可並行競駛"],"a":1,"e":"交通部官方標準答案為「超車時得駛越行車分向線，但不能並行競駛。」，建議搭配道路情境加深印象！"},{"id":"c_739","v":"car","c":"signs","src":"汽車筆試 #739","q":"道路設有「車輛總重限制」標誌，標示限重 10 公噸。下列關於「總重」定義之敘述，何者正確？","o":["「總重」係指車輛裝載貨物之重量，不含車身本體重量。","「總重」係指車輛本身空車重量加上乘客、貨物等裝載重量之合計。","「總重」係指車輛出廠時之空車重量，不含任何裝載物"],"a":1,"e":"交通部官方標準答案為「「總重」係指車輛本身空車重量加上乘客、貨物等裝載重量之合計。」，建議搭配道路情境加深印象！"},{"id":"c_741","v":"car","c":"signs","src":"汽車筆試 #741","q":"依速限標誌或標線之規定，在無標誌或標線下，行車速度不得超過多少公里？","o":["70 公里。","60 公里。","50 公里"],"a":2,"e":"交通部官方標準答案為「50 公里」，建議搭配道路情境加深印象！"},{"id":"c_745","v":"car","c":"hazard","src":"汽車筆試 #745","q":"開車起駛時，駕駛人眼睛的視距應如何調整才符合安全駕駛原則？","o":["視距應保持很近，不須隨車速改變。","視距保持固定不變即可。","應隨車速增加，而將視距加遠"],"a":2,"e":"交通部官方標準答案為「應隨車速增加，而將視距加遠」，建議搭配道路情境加深印象！"},{"id":"c_746","v":"car","c":"rules","src":"汽車筆試 #746","q":"汽車倒車時，應如何警告其他車輛或行人？","o":["應按鳴喇叭 3 長聲。","應顯示倒車燈光，或由駕駛人表示左臂平伸，手掌向後並前後擺動之手勢。","應連續按鳴喇叭"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：應顯示倒車燈光，或由駕駛人表示左臂平伸，手掌向後並前後擺動之手勢。。"},{"id":"c_748","v":"car","c":"hazard","src":"汽車筆試 #748","q":"反應距離加煞車距離，即為?","o":["會車間隔距離。","行駛距離。","停車距離"],"a":2,"e":"交通部官方標準答案為「停車距離」，建議搭配道路情境加深印象！"},{"id":"c_749","v":"car","c":"rules","src":"汽車筆試 #749","q":"在正常天候狀況下，汽車行駛於高速或快速公路時，小型車車速為每小時 90 公里，前後兩車之間應保持之最小行車安全距離為何？","o":["30 公尺以上。","45 公尺以上。","60 公尺以上"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：45 公尺以上。。"},{"id":"c_750","v":"car","c":"rules","src":"汽車筆試 #750","q":"在高速公路或快速公路行駛時，汽車是否可以在加速車道、減速車道或單車道匝道上超越前車？","o":["可以，在這些車道上可自由超車。","可以，但僅限於車速很慢時。","不可以，這些車道不得用於超車"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：不可以，這些車道不得用於超車。"},{"id":"c_751","v":"car","c":"rules","src":"汽車筆試 #751","q":"小型車行駛高速公路及快速公路，前後兩車間之行車安全距離，在正常天候狀況下，下列何者正確？","o":["車輛速率之每小時公里數值除以 2(單位為公尺)。","車輛速率之每小時公里數值減 20(單位公尺)。","安全距離靠自己衡量，沒有規定"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：車輛速率之每小時公里數值除以 2(單位為公尺)。。"},{"id":"c_752","v":"car","c":"signs","src":"汽車筆試 #752","q":"駕駛人行經道路中央設有分隔島或障礙物之路段，見設有「靠右行駛」遵行標誌，下列敘述何者正確？","o":["車輛應由障礙物或分隔島之右側通過，不得駛入左側。","該標誌僅為提醒我國靠右通行之慣例，駕駛人可視路況自行選擇左右通過。","該標誌表示前方為單行道，所有車輛僅能朝同一方向行駛"],"a":0,"e":"交通部官方標準答案為「車輛應由障礙物或分隔島之右側通過，不得駛入左側。」，建議搭配道路情境加深印象！"},{"id":"c_753","v":"car","c":"signs","src":"汽車筆試 #753","q":"在設置有最低速限標誌之道路行車時，下列何者正確？","o":["以低於最低速限之速度行駛者，處罰鍰。","只要未影響交通安全即可低於速限。","低速行駛較安全，並未違規"],"a":0,"e":"交通部官方標準答案為「以低於最低速限之速度行駛者，處罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_754","v":"car","c":"signs","src":"汽車筆試 #754","q":"道路中央繪有黃色實線與黃色虛線併列之「單向禁止超車線」，關於兩側車輛之通行規定，下列何者正確？","o":["實線側與虛線側車輛均禁止跨越超車，效力等同雙黃實線。","靠近實線側之車輛禁止跨越超車；靠近虛線側之車輛在安全情況下可跨越超車。","靠近虛線側之車輛禁止跨越超車；靠近實線側之車輛在安全情況下可跨越超車"],"a":1,"e":"交通部官方標準答案為「靠近實線側之車輛禁止跨越超車；靠近虛線側之車輛在安全情況下可跨越超車。」，建議搭配道路情境加深印象！"},{"id":"c_755","v":"car","c":"signs","src":"汽車筆試 #755","q":"「路面高突」與「路面顛簸」均為路面狀況之警告標誌，關於兩者差異之敘述，下列何者正確？","o":["「路面高突」指前方有局部明顯凸起路面；「路面顛簸」指前方路面連續不平整。兩者均應減速慢行。","兩者描述之路面狀況相同，僅設置路段速限不同，駕駛人維持原速通過即可。","「路面高突」指前方路面連續不平整；「路面顛簸」指前方有局部凸起。兩者均應加速快速通過以降低顛簸感"],"a":0,"e":"交通部官方標準答案為「「路面高突」指前方有局部明顯凸起路面；「路面顛簸」指前方路面連續不平整。兩者均應減速慢行。」，建議搭配道路情境加深印象！"},{"id":"c_757","v":"car","c":"hazard","src":"汽車筆試 #757","q":"夜間燈光照射變遠表示？","o":["前方為上坡路段。","前方為下坡路段。","前方路面平整"],"a":1,"e":"交通部官方標準答案為「前方為下坡路段。」，建議搭配道路情境加深印象！"},{"id":"c_759","v":"car","c":"rules","src":"汽車筆試 #759","q":"汽車行至管制道路，其通行規定為何？","o":["自行移開管制設施，自由通行。","應依公告或標誌所示之交通管制規定通行。","無管制人員在場時，即可通行"],"a":1,"e":"交通部官方標準答案為「應依公告或標誌所示之交通管制規定通行。」，建議搭配道路情境加深印象！"},{"id":"c_760","v":"car","c":"signs","src":"汽車筆試 #760","q":"圖中黃色標線的意義是？","o":["近障礙物線。","停止線。","車道線"],"a":0,"e":"交通部官方標準答案為「近障礙物線。」，建議搭配道路情境加深印象！"},{"id":"c_761","v":"car","c":"hazard","src":"汽車筆試 #761","q":"汽車急速起駛對車輛及油耗之影響，下列何者正確？","o":["可提升燃油效率，使車輛更省油。","會增加燃油消耗，降低行車效率。","對油耗無明顯影響，僅影響行車速度"],"a":1,"e":"交通部官方標準答案為「會增加燃油消耗，降低行車效率。」，建議搭配道路情境加深印象！"},{"id":"c_762","v":"car","c":"rules","src":"汽車筆試 #762","q":"汽車在劃有分向限制線雙向二車道之路段行駛？","o":["對向車道無車時，可駛入對向車道超車。","禁止駛入對向車道。","可任意行駛於任何車道"],"a":1,"e":"交通部官方標準答案為「禁止駛入對向車道。」，建議搭配道路情境加深印象！"},{"id":"c_763","v":"car","c":"signs","src":"汽車筆試 #763","q":"同向車道間繪有白色雙實線「雙邊禁止變換車道線」，最常設置於下列何種路段？","o":["接近路口處、匝道出入口或事故易發路段，防止車輛任意變換車道影響交通安全。","車流量較低之郊區直線路段，提醒駕駛人保持於同一車道行駛。","所有設有中央分隔島之道路，用以區分對向車流方向"],"a":0,"e":"交通部官方標準答案為「接近路口處、匝道出入口或事故易發路段，防止車輛任意變換車道影響交通安全。」，建議搭配道路情境加深印象！"},{"id":"c_764","v":"car","c":"rules","src":"汽車筆試 #764","q":"汽缸總排氣量 550 立方公分以上之大型重型機車，於高速公路或快速公路行駛時？","o":["只要保持安全距離，即可於同車道併駛或超車。","應依規定於同一車道內依次行駛，不得併駛或於同車道內超車。","車流量較少時，得於同車道併駛或超車"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應依規定於同一車道內依次行駛，不得併駛或於同車道內超車。。"},{"id":"c_765","v":"car","c":"signs","src":"汽車筆試 #765","q":"駕駛人行經設有「禁止超車」標誌之路段，下列何種行為仍屬違規？","o":["在不跨越道路中心線之情況下，利用同向車道超越前方慢車。","前方車輛因故障停於路邊，駕駛人由其左側繞越通過。","以高於前車之速度，自同向左側車道超越前車後隨即駛回原車道"],"a":2,"e":"交通部官方標準答案為「以高於前車之速度，自同向左側車道超越前車後隨即駛回原車道」，建議搭配道路情境加深印象！"},{"id":"c_766","v":"car","c":"rules","src":"汽車筆試 #766","q":"汽車行駛於道路，關於駕駛人使用「行車輔助顯示設備」，下列敘述何者正確？","o":["只要是原廠配備，車輛行駛中即可任意操作行車輔助顯示設備。","起駛前應先完成行車輔助顯示設備設定，車輛行駛中禁止操作該設備。","行車輔助顯示設備於車輛行駛中，可持續觀看或操作以取代注意路況"],"a":1,"e":"交通部官方標準答案為「起駛前應先完成行車輔助顯示設備設定，車輛行駛中禁止操作該設備。」，建議搭配道路情境加深印象！"},{"id":"c_767","v":"car","c":"signs","src":"汽車筆試 #767","q":"路口前方路面繪有白色箭頭「指向線」，與車道內繪有「行車方向專用車道標線」，兩者差異之敘述何者正確？","o":["「指向線」具強制性，車輛必須依箭頭方向行駛，不得變換至其他車道。","「指向線」用以預告前方路口應行駛之方向，引導駕駛人提前駛入適當車道；「行車方向專用車道標線」則強制規定該車道僅供箭頭方向之車輛行駛。","兩者功能相同，僅箭頭大小與繪設位置不同"],"a":1,"e":"交通部官方標準答案為「「指向線」用以預告前方路口應行駛之方向，引導駕駛人提前駛入適當車道；「行車方向專用車道標線」則強制規定該車道僅供箭頭方向之車輛行駛。」，建議搭配道路情境加深印象！"},{"id":"c_768","v":"car","c":"rules","src":"汽車筆試 #768","q":"大客車行駛於高速公路或快速公路時，關於車內人員繫安全帶之規定，下列何者正確？","o":["僅駕駛人及前座乘客必須繫安全帶。","駕駛人及乘載之 4 歲以上乘客均應繫安全帶。","僅駕駛人必須繫安全帶，乘客則視個人意願"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：駕駛人及乘載之 4 歲以上乘客均應繫安全帶。。"},{"id":"c_769","v":"car","c":"signs","src":"汽車筆試 #769","q":"道路中央設有分隔島，分隔島兩端分別設有「靠右行駛」與「靠左行駛」遵行標誌，下列關於其設置之敘述，何者正確？","o":["兩種標誌設於同一側，由駕駛人依車速自行選擇遵循何者。","「靠右行駛」設於駛近端，指示車輛由右側通過；「靠左行駛」設於駛離端，引導車輛駛回原車道。","兩種標誌功能相同，僅因道路方向不同而箭頭相反，不影響實際行車路線"],"a":1,"e":"交通部官方標準答案為「「靠右行駛」設於駛近端，指示車輛由右側通過；「靠左行駛」設於駛離端，引導車輛駛回原車道。」，建議搭配道路情境加深印象！"},{"id":"c_770","v":"car","c":"rules","src":"汽車筆試 #770","q":"汽車在狹窄的山路會車時，下列關於優先通行權之規定何者正確？","o":["靠山壁車輛，應讓道路外緣之車輛優先通過。","道路外緣之車輛，應讓靠山壁車輛優先通過。","上坡車輛必須無條件讓下坡車輛優先通過"],"a":0,"e":"交通部官方標準答案為「靠山壁車輛，應讓道路外緣之車輛優先通過。」，建議搭配道路情境加深印象！"},{"id":"c_771","v":"car","c":"rules","src":"汽車筆試 #771","q":"防衛駕駛觀念中，所謂的「安全邊際」意指為何？","o":["道路兩側用以區分車道與人行道的物理邊界。","駕駛人對各種行車因素，因疏忽而發生危險時可供緩衝的限度。","車輛安全氣囊展開時的最大保護半徑"],"a":1,"e":"交通部官方標準答案為「駕駛人對各種行車因素，因疏忽而發生危險時可供緩衝的限度。」，建議搭配道路情境加深印象！"},{"id":"c_772","v":"car","c":"rules","src":"汽車筆試 #772","q":"圖片高速公路綠底白字指示牌的涵義為何？","o":["指示通往前方兩處出口的地點，分別為楊梅和新竹，且距該兩處出口之里程分別為 5 公里與 30 公里。","指示該路段之最低速限為 5 公里，最高速限為 30 公里。","指示楊梅與新竹皆為地磅站，距休息點還有 30 公里"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：指示通往前方兩處出口的地點，分別為楊梅和新竹，且距該兩處出口之里程分別為 5 公里與 30 公里。。"},{"id":"c_773","v":"car","c":"signs","src":"汽車筆試 #773","q":"圖片紅圈白底標誌之涵義為何？","o":["最低速限。","最高速限。","保持 50 公尺安全距離"],"a":1,"e":"交通部官方標準答案為「最高速限。」，建議搭配道路情境加深印象！"},{"id":"c_774","v":"car","c":"rules","src":"汽車筆試 #774","q":"交岔路口所繪設之黃色網狀線，其代表禁止下列何種行為？","o":["告示車輛駕駛人在該標線範圍內禁止臨時停車，須保持路口淨空。","告示該區為公車專用停靠區。","告示該路段禁止超車"],"a":0,"e":"交通部官方標準答案為「告示車輛駕駛人在該標線範圍內禁止臨時停車，須保持路口淨空。」，建議搭配道路情境加深印象！"},{"id":"c_775","v":"car","c":"signs","src":"汽車筆試 #775","q":"駕駛人遇紅燈應在停止線前停車等候，關於正確停車位置之敘述，下列何者正確？","o":["車輛前輪應對齊停止線停放，使駕駛人保有最佳路口視野。","車輛全部應停於停止線後方，車身任何部分不得超越停止線。","僅需車輛後軸不超越停止線即可，車頭超出停止線不構成違規"],"a":1,"e":"交通部官方標準答案為「車輛全部應停於停止線後方，車身任何部分不得超越停止線。」，建議搭配道路情境加深印象！"},{"id":"c_776","v":"car","c":"signs","src":"汽車筆試 #776","q":"駕駛人行駛於劃有黃色雙實線「分向限制線」之路段，欲左轉進入對向之巷道，應如何處置？","o":["開啟左轉方向燈後即可跨越雙黃實線左轉駛入巷道。","不得跨越雙黃實線，應另尋適當合法路口迴轉或繞道前往。","於車速低於 20 公里時，可短暫跨越雙黃實線左轉進入"],"a":1,"e":"交通部官方標準答案為「不得跨越雙黃實線，應另尋適當合法路口迴轉或繞道前往。」，建議搭配道路情境加深印象！"},{"id":"c_777","v":"car","c":"rules","src":"汽車筆試 #777","q":"高速公路或快速公路車道中，可供汽車直駛之車道稱之為何？","o":["減速車道。","爬坡車道。","主線車道"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：主線車道。"},{"id":"c_778","v":"car","c":"rules","src":"汽車筆試 #778","q":"在高速行車狀況下，駕駛人的動態視覺會有何種變化？","o":["視覺與平時怠速時一樣，無任何影響。","車速愈快，駕駛人的視野愈寬廣，遠方景色愈清晰。","車速愈快，駕駛人的視角會變窄(隧道效應)，對於兩側事物的敏感度大幅降低"],"a":2,"e":"交通部官方標準答案為「車速愈快，駕駛人的視角會變窄(隧道效應)，對於兩側事物的敏感度大幅降低」，建議搭配道路情境加深印象！"},{"id":"c_779","v":"car","c":"signs","src":"汽車筆試 #779","q":"劃設於道路邊緣之黃色實線，代表之意義為何？","o":["禁止臨時停車線(紅線)。","禁止停車線(黃線，但允許短暫臨停)。","讓路線"],"a":1,"e":"交通部官方標準答案為「禁止停車線(黃線，但允許短暫臨停)。」，建議搭配道路情境加深印象！"},{"id":"c_780","v":"car","c":"rules","src":"汽車筆試 #780","q":"汽車行駛於高速公路、快速公路或設站管制之道路，若未依規定保持行車安全距離，下列何者為正確處分？","o":["處新臺幣 1,200～2,400 元罰鍰，並吊扣駕駛執照 1 個月。","處新臺幣 3,000～6,000 元罰鍰。","處新臺幣 6,000～12,000 元罰鍰，並當場吊銷駕駛執照。題號答"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：處新臺幣 3,000～6,000 元罰鍰。。"},{"id":"c_781","v":"car","c":"rules","src":"汽車筆試 #781","q":"汽車在隧道內行駛時：","o":["白天不須開燈，晚上才開燈，以節省電力。","應開燈、減速慢行，以策安全。","應開亮頭燈並依規定速限行駛"],"a":2,"e":"交通部官方標準答案為「應開亮頭燈並依規定速限行駛」，建議搭配道路情境加深印象！"},{"id":"c_782","v":"car","c":"rules","src":"汽車筆試 #782","q":"在內側車道行駛之汽車，利用外側車道超車：","o":["不可以。","可以。","沒有規定"],"a":0,"e":"交通部官方標準答案為「不可以。」，建議搭配道路情境加深印象！"},{"id":"c_783","v":"car","c":"rules","src":"汽車筆試 #783","q":"在狹路與他車交會時應：","o":["搶先前進迫使對方讓路。","減速，尋找路幅較寬處停車避讓。","大鳴喇叭，警告對方避讓"],"a":1,"e":"交通部官方標準答案為「減速，尋找路幅較寬處停車避讓。」，建議搭配道路情境加深印象！"},{"id":"c_784","v":"car","c":"rules","src":"汽車筆試 #784","q":"在雙向二車道上〝欲〞超越前行車，發現對向有來車，你應該：","o":["立即減速放棄超車。","馬上加速搶先超越。","按鳴喇叭，促來車減速或避讓"],"a":0,"e":"交通部官方標準答案為「立即減速放棄超車。」，建議搭配道路情境加深印象！"},{"id":"c_785","v":"car","c":"rules","src":"汽車筆試 #785","q":"在哪種情形下，車輛可從公路行車分向線左邊行駛：","o":["當車道範圍內右側停有車輛或障礙物而對向又無來車時。","上下坡時。","準備停車時"],"a":0,"e":"交通部官方標準答案為「當車道範圍內右側停有車輛或障礙物而對向又無來車時。」，建議搭配道路情境加深印象！"},{"id":"c_786","v":"car","c":"rules","src":"汽車筆試 #786","q":"在深夜郊外道路上，空曠無車無人的情況下：","o":["可以超速行車。","仍應按規定速限內行駛。","可以稍微超過限制，但不宜太快"],"a":1,"e":"交通部官方標準答案為「仍應按規定速限內行駛。」，建議搭配道路情境加深印象！"},{"id":"c_787","v":"car","c":"signs","src":"汽車筆試 #787","q":"行車速度，依速限標誌或標線之規定，無標誌或標線者，行車時速不得超過 50 公里。但在未劃設車道線、行車分向線或分向限制線之道路，時速不得超過：","o":["40 公里。","50 公里。","30 公里"],"a":2,"e":"交通部官方標準答案為「30 公里」，建議搭配道路情境加深印象！"},{"id":"c_788","v":"car","c":"rules","src":"汽車筆試 #788","q":"汽車駛至鐵路平交道前，如前面有車輛時，應俟前車駛離鐵路平交道多少公尺始得通過：","o":["5 公尺。","適當距離而後車能安全通過後。","15 公尺"],"a":1,"e":"交通部官方標準答案為「適當距離而後車能安全通過後。」，建議搭配道路情境加深印象！"},{"id":"c_789","v":"car","c":"signs","src":"汽車筆試 #789","q":"行車中，駕駛人看到鐵路平交道標誌或標線後，應即將車速減低至時速：","o":["15 公里以下。","20 公里以下。","30 公里以下"],"a":0,"e":"交通部官方標準答案為「15 公里以下。」，建議搭配道路情境加深印象！"},{"id":"c_790","v":"car","c":"rules","src":"汽車筆試 #790","q":"汽車在同向二車道以上道路，速度較慢之小型汽車，應行駛：","o":["內側車道。","外側車道。","慢車道"],"a":1,"e":"交通部官方標準答案為「外側車道。」，建議搭配道路情境加深印象！"},{"id":"c_791","v":"car","c":"rules","src":"汽車筆試 #791","q":"在同向二車道以上之道路，小型車應行駛於：","o":["內側車道。","外側車道。","內外側車道均可，但不得任意變換車道"],"a":2,"e":"交通部官方標準答案為「內外側車道均可，但不得任意變換車道」，建議搭配道路情境加深印象！"},{"id":"c_792","v":"car","c":"rules","src":"汽車筆試 #792","q":"汽車按鳴喇叭規定：","o":["不得連續按鳴 3 次以上。","不得連續按鳴 4 次以上。","不得連續按鳴 5 次以上"],"a":0,"e":"交通部官方標準答案為「不得連續按鳴 3 次以上。」，建議搭配道路情境加深印象！"},{"id":"c_793","v":"car","c":"rules","src":"汽車筆試 #793","q":"汽車按鳴喇叭時間，每次：","o":["不得超過 2 秒。","不得超過 1 秒。","不得超過半秒"],"a":2,"e":"交通部官方標準答案為「不得超過半秒」，建議搭配道路情境加深印象！"},{"id":"c_794","v":"car","c":"rules","src":"汽車筆試 #794","q":"汽車在同一車道行駛時，後車與前車之間，應保持：","o":["1 公尺以上。","5 公尺以上。","隨時可以煞停之距離"],"a":2,"e":"交通部官方標準答案為「隨時可以煞停之距離」，建議搭配道路情境加深印象！"},{"id":"c_795","v":"car","c":"rules","src":"汽車筆試 #795","q":"汽車除行駛在單行道或指定行駛於左側車道外，在未劃行車分向線或分向限制線之道路，應：","o":["靠右行駛。","靠左行駛。","在道路中間行駛"],"a":0,"e":"交通部官方標準答案為「靠右行駛。」，建議搭配道路情境加深印象！"},{"id":"c_796","v":"car","c":"rules","src":"汽車筆試 #796","q":"汽車遇有特殊情況，必須行駛道路左側時，應該：","o":["加速快行。","減速慢行並注意前方來車及路旁行人。","多按鳴喇叭，使對面來車知道"],"a":1,"e":"交通部官方標準答案為「減速慢行並注意前方來車及路旁行人。」，建議搭配道路情境加深印象！"},{"id":"c_797","v":"car","c":"rules","src":"汽車筆試 #797","q":"汽車在峻狹坡路交會時，原則上應如何讓車？","o":["下坡車讓上坡車先行。","上坡車讓下坡車先行。","不須相讓"],"a":0,"e":"交通部官方標準答案為「下坡車讓上坡車先行。」，建議搭配道路情境加深印象！"},{"id":"c_798","v":"car","c":"signs","src":"汽車筆試 #798","q":"在未劃有分向標線之道路，或鐵路平交道，或不良道路會車時，應該：","o":["加速快行。","減速慢行。","照常行駛"],"a":1,"e":"交通部官方標準答案為「減速慢行。」，建議搭配道路情境加深印象！"},{"id":"c_800","v":"car","c":"rules","src":"汽車筆試 #800","q":"汽車在雙向二車道並劃有分向限制線之路段：","o":["不得駛入來車之車道內。","可以駛入來車之車道內。","如前無來車，即可駛入來車之車道內"],"a":0,"e":"交通部官方標準答案為「不得駛入來車之車道內。」，建議搭配道路情境加深印象！"},{"id":"c_801","v":"car","c":"rules","src":"汽車筆試 #801","q":"汽車會車時，相互之間隔，不得少於：","o":["2 公尺。","1 公尺。","半公尺"],"a":2,"e":"交通部官方標準答案為「半公尺」，建議搭配道路情境加深印象！"},{"id":"c_802","v":"car","c":"hazard","src":"汽車筆試 #802","q":"汽車變換車道時，應先：","o":["按鳴喇叭。","變換燈光。","顯示方向燈或手勢"],"a":2,"e":"交通部官方標準答案為「顯示方向燈或手勢」，建議搭配道路情境加深印象！"},{"id":"c_803","v":"car","c":"rules","src":"汽車筆試 #803","q":"交岔路口、公共汽車招呼站多少公尺內不得臨時停車：","o":["10 公尺。","20 公尺。","30 公尺"],"a":0,"e":"交通部官方標準答案為「10 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_804","v":"car","c":"rules","src":"汽車筆試 #804","q":"遇幼童專用車、校車不依規定禮讓，或減速慢行，經當場舉發者，除記違規點數外，並處：","o":["罰鍰。","吊銷駕照。","吊扣駕照"],"a":0,"e":"交通部官方標準答案為「罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_805","v":"car","c":"rules","src":"汽車筆試 #805","q":"汽車駕駛人超速駕車，經當場舉發者，應處以：","o":["罰鍰。","只記點不罰鍰。","罰鍰並違規記點"],"a":2,"e":"交通部官方標準答案為「罰鍰並違規記點」，建議搭配道路情境加深印象！"},{"id":"c_806","v":"car","c":"rules","src":"汽車筆試 #806","q":"在高速公路行車時突然發現車輛性能低落，車速無法達到 60 公里時應：","o":["迅即進入最近交流道離開高速公路，以免被他車追撞危險。","應即停車修理。","仍繼續行駛"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：迅即進入最近交流道離開高速公路，以免被他車追撞危險。。"},{"id":"c_807","v":"car","c":"hazard","src":"汽車筆試 #807","q":"行駛高速或快速公路欲變換車道時，除顯示方向燈外，最重要的是：","o":["有空位立即插入。","僅須注意前車之安全距離即可。","應注意前車及後方來車之安全距離"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應注意前車及後方來車之安全距離。"},{"id":"c_809","v":"car","c":"rules","src":"汽車筆試 #809","q":"行駛高速或快速公路駛入主線：","o":["先在加速車道減速，確認安全後才可駛入。","開啟左方向燈即可駛入。","先在加速車道加速，確認安全後才可駛入"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：先在加速車道加速，確認安全後才可駛入。"},{"id":"c_810","v":"car","c":"rules","src":"汽車筆試 #810","q":"行駛高速或快速公路駛離主線：","o":["可隨意轉出。","應先靠右行駛，逐漸減速駛出。","開啟右方向燈，即可駛出"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應先靠右行駛，逐漸減速駛出。。"},{"id":"c_811","v":"car","c":"hazard","src":"汽車筆試 #811","q":"夜間行車如發現照射前方路面的燈光消失，可能是道路中斷、橋樑斷裂或路面坍陷，為了行車安全，應即：","o":["停車查看清楚後再行駛。","繼續前行不理它。","關閉大燈以免周圍反射看不清楚"],"a":0,"e":"交通部官方標準答案為「停車查看清楚後再行駛。」，建議搭配道路情境加深印象！"},{"id":"c_812","v":"car","c":"rules","src":"汽車筆試 #812","q":"適當的跟車距離，為什麼可以防止肇事，因為：","o":["跟著前車走，才不至於偏離主要幹道。","有足夠的反應時間與空間。","才跟得上前車，不至於脫隊"],"a":1,"e":"交通部官方標準答案為「有足夠的反應時間與空間。」，建議搭配道路情境加深印象！"},{"id":"c_813","v":"car","c":"rules","src":"汽車筆試 #813","q":"最小安全跟車距離，必須：","o":["大於。","小於。","等於。停車距離"],"a":0,"e":"交通部官方標準答案為「大於。」，建議搭配道路情境加深印象！"},{"id":"c_816","v":"car","c":"hazard","src":"汽車筆試 #816","q":"夜間駕車，駕駛人不易發現的目標是：","o":["移動中的行人。","站立的人物。","移動中的車輛"],"a":1,"e":"交通部官方標準答案為「站立的人物。」，建議搭配道路情境加深印象！"},{"id":"c_817","v":"car","c":"hazard","src":"汽車筆試 #817","q":"緊急煞車致使車輪鎖死時，煞車距離會：","o":["縮短。","變長。","不變"],"a":1,"e":"交通部官方標準答案為「變長。」，建議搭配道路情境加深印象！"},{"id":"c_818","v":"car","c":"rules","src":"汽車筆試 #818","q":"行車最高指導原則，絕對是：","o":["車速越慢越好。","與前車保持安全車距。","緊跟前車較不易出錯"],"a":1,"e":"交通部官方標準答案為「與前車保持安全車距。」，建議搭配道路情境加深印象！"},{"id":"c_819","v":"car","c":"rules","src":"汽車筆試 #819","q":"行駛於長度 4 公里以上或經管理機關公告之隧道時小型車應保持：","o":["40 公尺。","50 公尺。","60 公尺。以上之行車安全距離"],"a":1,"e":"交通部官方標準答案為「50 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_820","v":"car","c":"hazard","src":"汽車筆試 #820","q":"汽車行駛於長度 4 公里以上或經管理機關公告之隧道內因隧道壅塞、事故導致車速低於每小時 20 公里或停止時，仍應保持：","o":["20 公尺。","30 公尺。","50 公尺。以上之安全距離"],"a":0,"e":"交通部官方標準答案為「20 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_821","v":"car","c":"signs","src":"汽車筆試 #821","q":"行駛郊區道路，該路段如未設有速限標誌：","o":["可隨自己喜好開車。","趕時間可超速行駛。","時速不得超過 50 公里"],"a":2,"e":"交通部官方標準答案為「時速不得超過 50 公里」，建議搭配道路情境加深印象！"},{"id":"c_822","v":"car","c":"rules","src":"汽車筆試 #822","q":"小型車行駛高速公路或快速公路，前後兩車間之行車安全距離為，在正常天候狀況下，依車輛速率之每小時公里數值：","o":["除以二。","除以三。","除以四。所得之數值，其單位為公尺"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：除以二。。"},{"id":"c_823","v":"car","c":"rules","src":"汽車筆試 #823","q":"汽車駕駛人行駛高速公路，未保持安全距離因而肇事致人死亡者，處罰：","o":["吊扣駕駛執照。","吊銷駕駛執照。","吊銷車輛牌照"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：吊銷駕駛執照。。"},{"id":"c_824","v":"car","c":"rules","src":"汽車筆試 #824","q":"行經施工區，車速應：","o":["依平時行駛的速度行駛。","依原來道路的最高速限行駛。","依施工路段最高速限標誌指示，小心行駛"],"a":2,"e":"交通部官方標準答案為「依施工路段最高速限標誌指示，小心行駛」，建議搭配道路情境加深印象！"},{"id":"c_825","v":"car","c":"rules","src":"汽車筆試 #825","q":"行駛於長度 4 公里以上或經管理機關公告之隧道時大型車應保持：","o":["40 公尺。","50 公尺。","100 公尺。以上之行車安全距離"],"a":2,"e":"交通部官方標準答案為「100 公尺。以上之行車安全距離」，建議搭配道路情境加深印象！"},{"id":"c_826","v":"car","c":"rules","src":"汽車筆試 #826","q":"汽車駕駛人行駛於快車道，若有微型電動二輪車靠近時應?","o":["不予理會繼續行駛","長按喇叭，以資警惕","減速並注意其行車動向。分類正確使用燈光(頭燈、霧燈、方向燈)題號答案圖示題目"],"a":2,"e":"交通部官方標準答案為「減速並注意其行車動向。分類正確使用燈光(頭燈、霧燈、方向燈)題號答案圖示題目」，建議搭配道路情境加深印象！"},{"id":"c_828","v":"car","c":"hazard","src":"汽車筆試 #828","q":"在下雨天行駛時，若發現前方車輛激起大量水花(水霧)導致視線不清，下列哪種防禦駕駛行為最能確保安全？","o":["立即開啟遠光燈，試圖穿透水霧看清前車。","增加與前車的安全距離，並確認開啟大燈(頭燈)。","緊跟前車尾燈，利用前車燈光導引行進方向"],"a":1,"e":"交通部官方標準答案為「增加與前車的安全距離，並確認開啟大燈(頭燈)。」，建議搭配道路情境加深印象！"},{"id":"c_829","v":"car","c":"hazard","src":"汽車筆試 #829","q":"關於變換車道與轉彎時的燈光使用，下列哪一種行為最符合法規要求並能體現防禦駕駛精神？","o":["變換車道時，只要轉動方向盤的瞬間閃兩下方向燈即可，不必提早顯示。","應先顯示欲變換方向的方向燈，並保持閃爍至完成轉彎或變換車道，讓後車有足夠反應時間。","在超車時，應連續閃爍遠近光燈直到前車讓路為止，屬於合法的燈光使用"],"a":1,"e":"交通部官方標準答案為「應先顯示欲變換方向的方向燈，並保持閃爍至完成轉彎或變換車道，讓後車有足夠反應時間。」，建議搭配道路情境加深印象！"},{"id":"c_830","v":"car","c":"hazard","src":"汽車筆試 #830","q":"汽車行駛於道路時，若前方車輛開啟方向燈時，後車應如何應對以預防事故？","o":["加速趕在對方變換車道或轉彎前通過","應減速慢行，並保持安全距離","持續按鳴喇叭警告對方不得變換車道或轉彎"],"a":1,"e":"交通部官方標準答案為「應減速慢行，並保持安全距離」，建議搭配道路情境加深印象！"},{"id":"c_831","v":"car","c":"rules","src":"汽車筆試 #831","q":"汽車駕駛人行駛在設有「慢車道」的同向二車道上，準備右轉進入路口前，必須先從快車道變換至慢車道。下列何項駕駛行為正確？","o":["只要慢車道沒車，可以不打方向燈直接快速切入，以免擋到後方快車道的車流。","慢車道屬於次要車道，快車道車輛擁有優先路權，變換車道時不須注意安全距離。","應先顯示右方向燈，主動讓慢車道上的直行車(如機車、自行車)優先通行，並在保持安全距離後變換車道"],"a":2,"e":"交通部官方標準答案為「應先顯示右方向燈，主動讓慢車道上的直行車(如機車、自行車)優先通行，並在保持安全距離後變換車道」，建議搭配道路情境加深印象！"},{"id":"c_832","v":"car","c":"hazard","src":"汽車筆試 #832","q":"汽車駕駛人欲變換車道時，為了確實消除視覺死角並預防碰撞事故，下列哪一種操作流程最正確？","o":["先看照後鏡，只要鏡中沒看到車就立即轉向。","先顯示方向燈，觀察照後鏡，並將頭轉向欲變換的車道方向，確認死角無車後再變換。","快速變換車道，縮短待在兩個車道中間的時間以維護安全"],"a":1,"e":"交通部官方標準答案為「先顯示方向燈，觀察照後鏡，並將頭轉向欲變換的車道方向，確認死角無車後再變換。」，建議搭配道路情境加深印象！"},{"id":"c_833","v":"car","c":"rules","src":"汽車筆試 #833","q":"車輛行駛於外側車道欲右轉彎時，應距交岔路口幾公尺前顯示方向燈或手勢？","o":["30 公尺。","50 公尺。","40 公尺"],"a":0,"e":"交通部官方標準答案為「30 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_834","v":"car","c":"hazard","src":"汽車筆試 #834","q":"汽車駕駛人變換車道前，應該：","o":["不顯示方向燈，急加速後變換車道。","先顯示方向燈、，並確認安全距離。","打開方向燈並立即切換車道"],"a":1,"e":"交通部官方標準答案為「先顯示方向燈、，並確認安全距離。」，建議搭配道路情境加深印象！"},{"id":"c_835","v":"car","c":"hazard","src":"汽車筆試 #835","q":"變換車道或轉彎前，依規定應如何使用燈光？","o":["不需使用燈光。","開啟遠光燈警示。","應先顯示方向燈至完成轉彎或變換車道之行為"],"a":2,"e":"交通部官方標準答案為「應先顯示方向燈至完成轉彎或變換車道之行為」，建議搭配道路情境加深印象！"},{"id":"c_836","v":"car","c":"hazard","src":"汽車筆試 #836","q":"關於汽車行駛中「變換車道」時方向燈的使用，下列敘述何者正確？","o":["開始變換車道時始同時顯示方向燈。","應先顯示欲變換車道方向之燈光，並應顯示至完成變換車道之行為。","部分車身進入欲變換之車道時，即可關閉方向燈"],"a":1,"e":"交通部官方標準答案為「應先顯示欲變換車道方向之燈光，並應顯示至完成變換車道之行為。」，建議搭配道路情境加深印象！"},{"id":"c_837","v":"car","c":"hazard","src":"汽車筆試 #837","q":"遇到前車緊急煞車，最佳反應是：","o":["立即加速超越。","保持安全車距並立即踩煞車。","打遠光燈提醒"],"a":1,"e":"交通部官方標準答案為「保持安全車距並立即踩煞車。」，建議搭配道路情境加深印象！"},{"id":"c_838","v":"car","c":"hazard","src":"汽車筆試 #838","q":"汽車駕駛人欲變換車道時，依法應先顯示方向燈，其主要目的為何？","o":["提醒周邊車輛並爭取反應時間，以維護變換車道安全。","表示自己取得絕對優先變換車道之權利。","僅為避免遭科技執法舉發，與行車安全無直接關聯"],"a":0,"e":"交通部官方標準答案為「提醒周邊車輛並爭取反應時間，以維護變換車道安全。」，建議搭配道路情境加深印象！"},{"id":"c_839","v":"car","c":"rules","src":"汽車筆試 #839","q":"行車欲超越前方車輛，除顯示方向燈外，應如何行駛才正確?","o":["與前車右側保持半公尺以上之間隔。","與前車左側保持半公尺以上之間隔。","與前車左側保持 1 公尺以上之間隔"],"a":1,"e":"交通部官方標準答案為「與前車左側保持半公尺以上之間隔。」，建議搭配道路情境加深印象！"},{"id":"c_840","v":"car","c":"rules","src":"汽車筆試 #840","q":"汽缸總排氣量 550 立方公分以上之大型重型機車行駛於快速公路，何時應開亮頭燈？","o":["只需在夜間。","只需在遇濃霧、雨、雪、天色昏暗或視線不清時。","全天"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：全天。"},{"id":"c_841","v":"car","c":"hazard","src":"汽車筆試 #841","q":"汽車起駛前，下列處置何者正確？","o":["不必顯示方向燈。","應按鳴喇叭 3 短聲。","應顯示方向燈"],"a":2,"e":"交通部官方標準答案為「應顯示方向燈」，建議搭配道路情境加深印象！"},{"id":"c_842","v":"car","c":"rules","src":"汽車筆試 #842","q":"儀表顯示此燈號為？","o":["轉向指示燈。","車寬指示燈。","危險警告燈"],"a":0,"e":"交通部官方標準答案為「轉向指示燈。」，建議搭配道路情境加深印象！"},{"id":"c_843","v":"car","c":"hazard","src":"汽車筆試 #843","q":"於夜間駕車時，遇對向車輛會車時，駕駛人應如何使用燈光？","o":["為看清對向來車，應全程使用遠光燈。","應切換使用霧燈。","應切換為近光燈，以免造成對向駕駛人眩光危險。題號答"],"a":2,"e":"交通部官方標準答案為「應切換為近光燈，以免造成對向駕駛人眩光危險。題號答」，建議搭配道路情境加深印象！"},{"id":"c_844","v":"car","c":"hazard","src":"汽車筆試 #844","q":"夜間跟隨前車行駛之車輛：","o":["用近光燈。","用遠光燈。","不必開燈"],"a":0,"e":"交通部官方標準答案為「用近光燈。」，建議搭配道路情境加深印象！"},{"id":"c_845","v":"car","c":"hazard","src":"汽車筆試 #845","q":"汽車在夜間行經市區照明情況良好處應該：","o":["開近光燈。","開遠光燈。","多鳴喇叭"],"a":0,"e":"交通部官方標準答案為「開近光燈。」，建議搭配道路情境加深印象！"},{"id":"c_846","v":"car","c":"rules","src":"汽車筆試 #846","q":"當我車前燈遠光將要照射到來車駕駛人眼睛前，應：","o":["改用近光燈。","燈光全熄。","仍開遠光燈"],"a":0,"e":"交通部官方標準答案為「改用近光燈。」，建議搭配道路情境加深印象！"},{"id":"c_847","v":"car","c":"rules","src":"汽車筆試 #847","q":"汽車行駛至交岔路口欲轉彎時，應距交岔路口多少公尺前顯示方向燈：","o":["10 公尺。","20 公尺。","30 公尺"],"a":2,"e":"交通部官方標準答案為「30 公尺」，建議搭配道路情境加深印象！"},{"id":"c_848","v":"car","c":"hazard","src":"汽車筆試 #848","q":"夜間會車，應使用：","o":["遠光燈。","近光燈。","熄燈避讓即可"],"a":1,"e":"交通部官方標準答案為「近光燈。」，建議搭配道路情境加深印象！"},{"id":"c_849","v":"car","c":"hazard","src":"汽車筆試 #849","q":"汽車起駛前，應：","o":["不必顯示方向燈。","按鳴喇叭 3 短聲。","顯示方向燈"],"a":2,"e":"交通部官方標準答案為「顯示方向燈」，建議搭配道路情境加深印象！"},{"id":"c_850","v":"car","c":"hazard","src":"汽車筆試 #850","q":"汽車行駛中遇濃霧，應該：","o":["使用方向燈。","使用煞車燈。","開亮頭燈"],"a":2,"e":"交通部官方標準答案為「開亮頭燈」，建議搭配道路情境加深印象！"},{"id":"c_851","v":"car","c":"hazard","src":"汽車筆試 #851","q":"汽車行進中，發現鄰側車道車輛已開啟方向燈，有變換車道意圖時應：","o":["加速行駛阻擋超越。","適度減低車速禮讓。","併行競駛"],"a":1,"e":"交通部官方標準答案為「適度減低車速禮讓。」，建議搭配道路情境加深印象！"},{"id":"c_852","v":"car","c":"hazard","src":"汽車筆試 #852","q":"夜間駕駛汽車行駛市區及會車或跟前車距離在 100 公尺以內時，為求安全：","o":["戴有色眼鏡。","使用遠光燈。","使用近光燈"],"a":2,"e":"交通部官方標準答案為「使用近光燈」，建議搭配道路情境加深印象！"},{"id":"c_853","v":"car","c":"hazard","src":"汽車筆試 #853","q":"夜間會車如來車以強烈的頭燈或遠光燈照射，駕駛人應：","o":["以遠光燈報復。","緊靠中心線行駛。","儘量靠右減速行駛，並注意周遭路況"],"a":2,"e":"交通部官方標準答案為「儘量靠右減速行駛，並注意周遭路況」，建議搭配道路情境加深印象！"},{"id":"c_854","v":"car","c":"rules","src":"汽車筆試 #854","q":"燈光照射距離突然變遠，表示可能正行駛在下坡路段，為防不測應：","o":["減速慢行。","加速前進。","關閉大燈。分類貨物裝載(防止掉落或滲漏)題號答案圖示題目"],"a":0,"e":"交通部官方標準答案為「減速慢行。」，建議搭配道路情境加深印象！"},{"id":"c_857","v":"car","c":"rules","src":"汽車筆試 #857","q":"有關貨車裝載，以下何者為錯誤？","o":["不可以前伸超過車頭以外。","廂式貨車裝載貨物，可以超出車廂以外。","不符合規定之傾卸式大貨車，不得裝載砂石、土方"],"a":1,"e":"交通部官方標準答案為「廂式貨車裝載貨物，可以超出車廂以外。」，建議搭配道路情境加深印象！"},{"id":"c_858","v":"car","c":"rules","src":"汽車筆試 #858","q":"汽車裝載貨物行駛時，以下何種駕駛行為較適當？","o":["佔用內車道，慢速行駛。","增加車距，注意前車動態並提前減速。","加快車速，任意超車"],"a":1,"e":"交通部官方標準答案為「增加車距，注意前車動態並提前減速。」，建議搭配道路情境加深印象！"},{"id":"c_859","v":"car","c":"rules","src":"汽車筆試 #859","q":"關於汽車裝載貨物超過核定總重量之處罰規定，下列敘述何者正確？","o":["不分超載程度一律處新臺幣 1 萬元罰鍰。","依超載程度採取級距式累進罰鍰。","對於累犯之車輛沒收該車裝載之貨物"],"a":1,"e":"交通部官方標準答案為「依超載程度採取級距式累進罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_860","v":"car","c":"rules","src":"汽車筆試 #860","q":"貨車裝載的規定下列何者正確？","o":["裝載貨物寬度，可以超出車身半公尺。","裝載依自己方便，沒特別規定。","裝載貨物寬度，不得超過車身"],"a":2,"e":"交通部官方標準答案為「裝載貨物寬度，不得超過車身」，建議搭配道路情境加深印象！"},{"id":"c_861","v":"car","c":"signs","src":"汽車筆試 #861","q":"汽車裝載貨物行至設有地磅處所 5 公里內路段，未依標誌、標線、號誌指示過磅者，應處汽車駕駛人多少罰鍰，並得強制其過磅？","o":["新臺幣 3 萬元。","新臺幣 6 萬元。","新臺幣 9 萬元"],"a":2,"e":"交通部官方標準答案為「新臺幣 9 萬元」，建議搭配道路情境加深印象！"},{"id":"c_862","v":"car","c":"rules","src":"汽車筆試 #862","q":"廂式貨車裝載貨物，下列何者正確？","o":["裝載貨物可略為超出車廂，但須固定。","裝載貨物之長度、寬度均不得超出車廂。","在不影響行車安全前題下可以超出"],"a":1,"e":"交通部官方標準答案為「裝載貨物之長度、寬度均不得超出車廂。」，建議搭配道路情境加深印象！"},{"id":"c_863","v":"car","c":"rules","src":"汽車筆試 #863","q":"載重貨車行駛於高速公路或快速公路所設置之地磅站時，若裝載貨物超過核定之總重量、總聯結重量逾 20％且無法當場卸貨分裝，經舉發後，駕駛人仍不依責令改正繼續行駛者，依法應如何處置？","o":["僅能舉發 1 次，後續路程不得重複開罰。","得連續舉發處罰。","應立即吊銷駕駛人駕照並沒入車輛"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：得連續舉發處罰。。"},{"id":"c_864","v":"car","c":"rules","src":"汽車筆試 #864","q":"小型貨車(非屬廂型貨車)裝載貨物時，其裝載高度由地面算起，依法不得超過多少公尺？","o":["2 公尺。","2.5 公尺。","2.85 公尺"],"a":2,"e":"交通部官方標準答案為「2.85 公尺」，建議搭配道路情境加深印象！"},{"id":"c_865","v":"car","c":"rules","src":"汽車筆試 #865","q":"關於貨車裝載貨物之長度規定，下列敘述何者正確？","o":["貨物無論多長皆可裝載，只要有綁緊即可。","長度不得前伸超過車頭。","長度可以前伸超過車頭 2 公尺。題號答"],"a":1,"e":"交通部官方標準答案為「長度不得前伸超過車頭。」，建議搭配道路情境加深印象！"},{"id":"c_866","v":"car","c":"rules","src":"汽車筆試 #866","q":"載運危險物品車輛是否可進入八卦山或雪山隧道內：","o":["可以。","不可以。","沒有特別規定"],"a":1,"e":"交通部官方標準答案為「不可以。」，建議搭配道路情境加深印象！"},{"id":"c_867","v":"car","c":"rules","src":"汽車筆試 #867","q":"貨車裝載貨物寬度：","o":["可以超出車身半公尺。","可以超出車身 1 公尺。","不得超出車身"],"a":2,"e":"交通部官方標準答案為「不得超出車身」，建議搭配道路情境加深印象！"},{"id":"c_868","v":"car","c":"rules","src":"汽車筆試 #868","q":"汽車裝載危險物品停車時，應停於：","o":["室內停車場。","露天空曠陰涼場所。","車多人少地方"],"a":1,"e":"交通部官方標準答案為「露天空曠陰涼場所。」，建議搭配道路情境加深印象！"},{"id":"c_869","v":"car","c":"rules","src":"汽車筆試 #869","q":"裝載危險物品車輛，發現外洩或滲漏時應即：","o":["趕快加速開往目的地。","停車予以妥善處理。","沒有法令規定"],"a":1,"e":"交通部官方標準答案為「停車予以妥善處理。」，建議搭配道路情境加深印象！"},{"id":"c_870","v":"car","c":"rules","src":"汽車筆試 #870","q":"汽車載運危險品行駛：","o":["應在車輛前後端懸掛布質三角紅旗，以示警告。","與一般載運相同。","沒有規定"],"a":0,"e":"交通部官方標準答案為「應在車輛前後端懸掛布質三角紅旗，以示警告。」，建議搭配道路情境加深印象！"},{"id":"c_871","v":"car","c":"rules","src":"汽車筆試 #871","q":"貨車裝載體積或長度非框式車廂所能容納之貨物，其伸後長度最多不得超過車輛全長：","o":["20% 。","25% 。","30%"],"a":2,"e":"交通部官方標準答案為「30%」，建議搭配道路情境加深印象！"},{"id":"c_872","v":"car","c":"rules","src":"汽車筆試 #872","q":"以下何種車輛應在車後方加漆牌照號碼：","o":["大客車。","自用小客車。","大貨車、小貨車"],"a":2,"e":"交通部官方標準答案為「大貨車、小貨車」，建議搭配道路情境加深印象！"},{"id":"c_873","v":"car","c":"rules","src":"汽車筆試 #873","q":"裝載貨物在同一汽車時，重的貨物應放在：","o":["車後部。","車前部。","平均分配在車底板上"],"a":2,"e":"交通部官方標準答案為「平均分配在車底板上」，建議搭配道路情境加深印象！"},{"id":"c_874","v":"car","c":"rules","src":"汽車筆試 #874","q":"裝載超長、超寬、超高及超重整體物品應：","o":["在晝間光線好的時候行駛。","須領有臨時通行證，並在車輛前後端懸掛危險標識。","貨物兩端應有人看守"],"a":1,"e":"交通部官方標準答案為「須領有臨時通行證，並在車輛前後端懸掛危險標識。」，建議搭配道路情境加深印象！"},{"id":"c_875","v":"car","c":"rules","src":"汽車筆試 #875","q":"汽車非經公路監理機關核准：","o":["可擅自附掛拖車。","不可擅自附掛拖車行駛。","只能附掛拖車一節"],"a":1,"e":"交通部官方標準答案為「不可擅自附掛拖車行駛。」，建議搭配道路情境加深印象！"},{"id":"c_876","v":"car","c":"rules","src":"汽車筆試 #876","q":"裝載危險物品之車輛，在橋樑、隧道、火場多少公尺範圍內，嚴禁停車：","o":["100 公尺。","200 公尺。","300 公尺"],"a":0,"e":"交通部官方標準答案為「100 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_877","v":"car","c":"rules","src":"汽車筆試 #877","q":"貨車雖未超載但超過所行駛橋樑之載重限制，經當場舉發者，應處以罰鍰並記：","o":["車主。","託運人。","駕駛人。違規點數 2 點"],"a":2,"e":"交通部官方標準答案為「駕駛人。違規點數 2 點」，建議搭配道路情境加深印象！"},{"id":"c_878","v":"car","c":"rules","src":"汽車筆試 #878","q":"汽車不依規定裝載危險物品，經當場舉發者，除罰鍰外並：","o":["違規記點。","吊扣牌照。","吊扣駕照"],"a":0,"e":"交通部官方標準答案為「違規記點。」，建議搭配道路情境加深印象！"},{"id":"c_879","v":"car","c":"rules","src":"汽車筆試 #879","q":"駕駛裝載危險物品車輛之駕駛員：","o":["應領有所駕駛車種之駕照外並經專業訓練合格並領有證書者。","只要有職業駕照即可。","有聯結車駕照即可"],"a":0,"e":"交通部官方標準答案為「應領有所駕駛車種之駕照外並經專業訓練合格並領有證書者。」，建議搭配道路情境加深印象！"},{"id":"c_880","v":"car","c":"rules","src":"汽車筆試 #880","q":"行駛高速或快速公路之汽車除在指定之場所外：","o":["可以隨時停車上下乘客及裝卸貨物。","只可下乘客卸貨不可上乘客裝貨。","不得停車上下乘客或裝卸貨物"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：不得停車上下乘客或裝卸貨物。"},{"id":"c_881","v":"car","c":"rules","src":"汽車筆試 #881","q":"汽車裝載危險物品行駛高速或快速公路時，應行駛：","o":["內側車道。","外側車道。","內外側車道均可。並禁止變換車道"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：外側車道。。"},{"id":"c_882","v":"car","c":"rules","src":"汽車筆試 #882","q":"汽車在高速行駛時，載重的重心愈低，其穩定性：","o":["愈佳。","不佳。","不受影響"],"a":0,"e":"交通部官方標準答案為「愈佳。」，建議搭配道路情境加深印象！"},{"id":"c_883","v":"car","c":"rules","src":"汽車筆試 #883","q":"汽車裝載時應依規定，下列何者正確：","o":["車廂以外得載人。","小型汽車附掛之拖車可裝載任何物品。","貨車駕駛室或小客車之前座乘人不得超過規定之人數。分類事故預防及處理(預防國道二次事故、急救常識)題號答案圖示題目"],"a":2,"e":"交通部官方標準答案為「貨車駕駛室或小客車之前座乘人不得超過規定之人數。分類事故預防及處理(預防國道二次事故、急救常識)題號答案圖示題目」，建議搭配道路情境加深印象！"},{"id":"c_888","v":"car","c":"signs","src":"汽車筆試 #888","q":"汽車於國道高速公路發生事故或其他緊急情況無法繼續行駛時，如車輛無法滑離車道，除顯示危險警告燈外，為防範二次事故，應於車輛後方多少公尺處設置車輛故障標誌？","o":["30 至 50 公尺。","50 至 100 公尺。","100 公尺以上"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：100 公尺以上。"},{"id":"c_889","v":"car","c":"hazard","src":"汽車筆試 #889","q":"在國道發生輕微擦撞事故(無人傷亡)，當事人下列作為何者正確？","o":["為處理人員蒐證、調查之需，應保留現場，直到警察抵達才可移動。","拍照錄影後應儘速將車移置安全處所。","在車道上放置車輛故障標誌後，等待警察到場處理"],"a":1,"e":"交通部官方標準答案為「拍照錄影後應儘速將車移置安全處所。」，建議搭配道路情境加深印象！"},{"id":"c_890","v":"car","c":"signs","src":"汽車筆試 #890","q":"當車輛發生道路交通事故時，依規定應於車後方放置車輛故障標誌或其他明顯警告設施，其距離何者正確？","o":["在快速道路於事故地點後方 70 公尺處。","在高速公路於事故地點後方 100 公尺處。","在最高速限 50 公里以下之路段於事故地點後方 20 公尺處"],"a":1,"e":"交通部官方標準答案為「在高速公路於事故地點後方 100 公尺處。」，建議搭配道路情境加深印象！"},{"id":"c_891","v":"car","c":"signs","src":"汽車筆試 #891","q":"在國道高速公路上開車時，車輛突然故障無法移動停止於車道上，在開啟警示燈並將車輛停妥後，應該在車後方大約多少公尺處放置車輛故障標誌(三角牌)，以符合法規並有效提醒後車？","o":["30 到50 公尺。","500 公尺以上。","100 公尺以上"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：100 公尺以上。"},{"id":"c_892","v":"car","c":"hazard","src":"汽車筆試 #892","q":"汽車駕駛人駕駛小客車行駛在高速公路主線車道，欲變換車道超車時，下列哪一項做法最符合「安全準則」與「防禦駕駛」精神？","o":["只要看到後方車輛還有距離，即使對方閃燈警告，也應加速切入以完成超車。","超車完成後，應立即切回原車道，不必刻意與被超車輛保持安全距離。","變換車道前應注意欲變換之車道的動態，確認安全距離再駛入；若遇後方車輛閃燈警告，應暫緩變換"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：變換車道前應注意欲變換之車道的動態，確認安全距離再駛入；若遇後方車輛閃燈警告，應暫緩變換。"},{"id":"c_893","v":"car","c":"hazard","src":"汽車筆試 #893","q":"關於高速公路的「路肩使用」與「故障應變」，下列哪一種情境處理方式是正確且能有效預防二次事故的？","o":["為了趕時間，若前方主線塞車，可以暫時行駛路肩，以維持車流順暢。","車輛若在行駛中發生故障，應緩慢駛向路肩停靠，並在車後方 50~100 公尺處放置車輛故障標誌，且人員應到護欄外等待救援。","發生事故後，為了保護車輛財產，所有乘客應留在車內並反鎖車門，直到拖吊車抵達"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：車輛若在行駛中發生故障，應緩慢駛向路肩停靠，並在車後方 50~100 公尺處放置車輛故障標誌，且人員應到護欄外等待救援。。"},{"id":"c_894","v":"car","c":"signs","src":"汽車筆試 #894","q":"發生交通事故後，放置「車輛故障標誌」的主要目的是什麼？","o":["警告後方來車，防止警察開單","警告後方來車，預防二次事故追撞","作為理賠時計算車損的基準點"],"a":1,"e":"交通部官方標準答案為「警告後方來車，預防二次事故追撞」，建議搭配道路情境加深印象！"},{"id":"c_895","v":"car","c":"hazard","src":"汽車筆試 #895","q":"關於夜間行車與路口停等的正確習慣，下列哪一項做法能有效提升安全性並預防事故？","o":["行經隧道時因為內部有照明，所以不一定要開啟車燈。","夜間在路口停等紅燈時，只要不是第一輛車，可關閉大燈以節省電力。","夜間停等紅燈，應維持開啟大燈，並隨時注意周遭行人與車輛動態"],"a":2,"e":"交通部官方標準答案為「夜間停等紅燈，應維持開啟大燈，並隨時注意周遭行人與車輛動態」，建議搭配道路情境加深印象！"},{"id":"c_896","v":"car","c":"hazard","src":"汽車筆試 #896","q":"駕駛人發生交通事故，若無人傷亡且車輛尚能行駛，應如何初步處理以防止二次事故？","o":["應先標繪或攝、錄影車輛位置及衝撞點，並將車輛移置路邊。","留在原地等待警察到場，不得移動車輛","直接離開現場，事後再報警即可"],"a":0,"e":"交通部官方標準答案為「應先標繪或攝、錄影車輛位置及衝撞點，並將車輛移置路邊。」，建議搭配道路情境加深印象！"},{"id":"c_897","v":"car","c":"hazard","src":"汽車筆試 #897","q":"車輛發生事故後，為防止二次事故，應優先採取何項措施？","o":["立即移動車輛。","開啟危險警告燈並設置車輛故障標誌。","關閉所有燈光"],"a":1,"e":"交通部官方標準答案為「開啟危險警告燈並設置車輛故障標誌。」，建議搭配道路情境加深印象！"},{"id":"c_898","v":"car","c":"hazard","src":"汽車筆試 #898","q":"汽車駕駛人欲長途旅行，出發前為落實「事故預防處理」的自主檢查。請問下列哪一項做法最符合「預防勝於治療」的安全觀念？","o":["輪胎胎壓只要看起來沒有扁掉就可以，胎紋深度或有無裂痕對行車安全影響不大。","生病服藥後若感覺精神還可以，為了趕行程仍應堅持開車，只需中途多喝咖啡提神。","檢查車況(含五油(燃油、機油、動力方向機油、變速箱油、煞車油)、三水(冷卻水、電瓶液、雨刷水)、六燈(頭燈、車寬燈、方向燈、霧燈、煞車燈、倒車燈)、胎紋)與胎壓，且若前晚睡眠不足，應先補眠或請他人代駕"],"a":2,"e":"交通部官方標準答案為「檢查車況(含五油(燃油、機油、動力方向機油、變速箱油、煞車油)、三水(冷卻水、電瓶液、雨刷水)、六燈(頭燈、車寬燈、方向燈、霧燈、煞車燈、倒車燈)、胎紋)與胎壓，且若前晚睡眠不足，應先補眠或請他人代駕」，建議搭配道路情境加深印象！"},{"id":"c_899","v":"car","c":"signs","src":"汽車筆試 #899","q":"行駛於高快速公路之隧道內，因緊急情況無法繼續行駛，應先停車待援，並在故障車輛後方幾公尺處設置車輛故障標誌警示？","o":["10 公尺。","50公尺。","100 公尺"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：100 公尺。"},{"id":"c_900","v":"car","c":"rules","src":"汽車筆試 #900","q":"駕駛人行駛於高速公路或快速公路時，若因車輛故障或其他緊急情況無法繼續行駛，其處置方式下列何者不正確？","o":["應將車輛滑離主車道，停放於路肩等待救援","待援期間應開啟危險警告燈，並於車輛後方設置車輛故障標誌警示","故障車輛停放於路肩時間不得超過 4 小時"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：故障車輛停放於路肩時間不得超過 4 小時。"},{"id":"c_901","v":"car","c":"signs","src":"汽車筆試 #901","q":"發生行車事故後，於後方設置車輛故障標誌之主要目的為何？","o":["加速通行。","防止二次事故。","減少責任"],"a":1,"e":"交通部官方標準答案為「防止二次事故。」，建議搭配道路情境加深印象！"},{"id":"c_902","v":"car","c":"hazard","src":"汽車筆試 #902","q":"若在道路上發生交通事故導致有人受傷，且雙方車輛無法移動時，應先為下列何者處置：","o":["應先報警，不須下車。","應在故障車輛後方適當距離放置車輛故障標誌。","下車站在車道中央指揮交通"],"a":1,"e":"交通部官方標準答案為「應在故障車輛後方適當距離放置車輛故障標誌。」，建議搭配道路情境加深印象！"},{"id":"c_903","v":"car","c":"hazard","src":"汽車筆試 #903","q":"發生交通事故後，第一步應該做什麼？","o":["馬上報警。","為避免影響交通，應立即移動車輛。","停車、開啟危險警示燈並於車後方放置車輛故障標誌"],"a":2,"e":"交通部官方標準答案為「停車、開啟危險警示燈並於車後方放置車輛故障標誌」，建議搭配道路情境加深印象！"},{"id":"c_904","v":"car","c":"hazard","src":"汽車筆試 #904","q":"為防止交通事故，行駛中最重要的做法是：","o":["保持安全車距。","超速行駛以快到目的地。","只注意前方車輛"],"a":0,"e":"交通部官方標準答案為「保持安全車距。」，建議搭配道路情境加深印象！"},{"id":"c_905","v":"car","c":"hazard","src":"汽車筆試 #905","q":"夜間車輛故障或事故停於道路上時，應如何警示後方來車？","o":["站在車後雙手揮舞。","僅開啟車內燈。","開啟危險警告燈並設置車輛故障標誌"],"a":2,"e":"交通部官方標準答案為「開啟危險警告燈並設置車輛故障標誌」，建議搭配道路情境加深印象！"},{"id":"c_906","v":"car","c":"hazard","src":"汽車筆試 #906","q":"在高速公路發生交通事故或車輛故障時，若需透過專責客服系統通報並請求協助，應撥打下列哪一專線？","o":["1968 APP(警政報案)。","1996。","1999"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：1968 APP(警政報案)。。"},{"id":"c_907","v":"car","c":"rules","src":"汽車筆試 #907","q":"汽車駕駛人駕駛汽車肇事，無人受傷或死亡且汽車尚能行駛時，下列處理程序何者正確？","o":["應先標繪車輛位置及拍攝相關證據後，將車輛移置不妨礙交通之處。","不得任意移動車輛，於現場等待警察到場，以保全原始證據。","僅需與對方達成口頭協議後，即可各自離開現場"],"a":0,"e":"交通部官方標準答案為「應先標繪車輛位置及拍攝相關證據後，將車輛移置不妨礙交通之處。」，建議搭配道路情境加深印象！"},{"id":"c_908","v":"car","c":"hazard","src":"汽車筆試 #908","q":"汽車行駛高速或快速公路，行至因事故或其他原因發生交通阻塞之路段時，下列哪項採取的措施為錯誤?","o":["遵守交通勤務警察指揮，不得將車輛暫停或停駐路肩。","視現場狀況將車輛移動到路肩。","停在主線車道之車輛應顯示危險警告燈"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：視現場狀況將車輛移動到路肩。。"},{"id":"c_909","v":"car","c":"rules","src":"汽車筆試 #909","q":"汽車因故停滯於長隧道內，應如何處理以維持隧道空氣品質？","o":["開啟強風空調。","開啟車窗通風。","暫時將引擎熄火"],"a":2,"e":"交通部官方標準答案為「暫時將引擎熄火」，建議搭配道路情境加深印象！"},{"id":"c_910","v":"car","c":"hazard","src":"汽車筆試 #910","q":"發生道路交通事故，但無人傷亡且車輛尚能行駛，應如何處理？","o":["不得任意移動肇事車輛及現場痕跡證據，等候警察到場處理。","應先標繪或攝、錄影車輛位置及衝撞點，並將車輛移置不妨礙交通之處所。","車輛直接移置路肩停放，並於適當距離處豎立車輛故障標誌"],"a":1,"e":"交通部官方標準答案為「應先標繪或攝、錄影車輛位置及衝撞點，並將車輛移置不妨礙交通之處所。」，建議搭配道路情境加深印象！"},{"id":"c_911","v":"car","c":"signs","src":"汽車筆試 #911","q":"汽車行駛於何種路段時發生故障，無法移置於無礙交通之場所時，應在車身後 5-30 公尺處之路面上設置車輛故障標誌？","o":["高快速公路。","行車時速逾 40 公里之非高快速公路路段。","行車時速 40 公里以下之路段"],"a":2,"e":"交通部官方標準答案為「行車時速 40 公里以下之路段」，建議搭配道路情境加深印象！"},{"id":"c_912","v":"car","c":"rules","src":"汽車筆試 #912","q":"車禍現場遇有失去意識傷者時，下列何者為處置不當？","o":["保持冷靜，避免隨意移動傷患。","儘速通知消防機關。","拍打或搖動傷者，試圖使其恢復意識"],"a":2,"e":"交通部官方標準答案為「拍打或搖動傷者，試圖使其恢復意識」，建議搭配道路情境加深印象！"},{"id":"c_913","v":"car","c":"rules","src":"汽車筆試 #913","q":"汽車駕駛人有下列何種情況，須參加道路交通安全講習：","o":["違規停車。","未帶駕照。","在道路上蛇行"],"a":2,"e":"交通部官方標準答案為「在道路上蛇行」，建議搭配道路情境加深印象！"},{"id":"c_916","v":"car","c":"rules","src":"汽車筆試 #916","q":"汽車於速限超過每小時 40 公里之路段發生故障無法行駛時，應如何處置？？","o":["僅開啟危險警告燈即可。","於車後 30-100 公尺之路面上設置車輛故障標誌。","將車輛留在原地並立即離開"],"a":1,"e":"交通部官方標準答案為「於車後 30-100 公尺之路面上設置車輛故障標誌。」，建議搭配道路情境加深印象！"},{"id":"c_917","v":"car","c":"rules","src":"汽車筆試 #917","q":"汽車在高速公路行駛時，碰到前方交通阻塞，可否使用路肩行駛，下列敘述何者正確？","o":["可利用路肩行駛。","不可隨意使用路肩行駛。","無發現交通執法人員即可使用路肩行駛"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：不可隨意使用路肩行駛。。"},{"id":"c_918","v":"car","c":"hazard","src":"汽車筆試 #918","q":"汽車於高速公路發生交通事故致人受傷或死亡時，下列何者正確？","o":["應立即將車輛移至路肩，以避免影響交通。","應先採取救護措施並報警處理，且不得任意移動車輛及現場證據；但致人受傷且當事人同意時，應先標繪位置或拍攝後再移置車輛。","先行離開現場，事後再報警處理"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應先採取救護措施並報警處理，且不得任意移動車輛及現場證據；但致人受傷且當事人同意時，應先標繪位置或拍攝後再移置車輛。。"},{"id":"c_919","v":"car","c":"hazard","src":"汽車筆試 #919","q":"汽車駕駛人發生交通事故，無人受傷或死亡時，下列何者正確？","o":["僅需自行協調處理，未報警離開現場不受處罰。","應依規定處置；如逃逸者，除處罰鍰外，並吊扣其駕駛執照。","因無人傷亡，得立即離開現場，不須後續處理"],"a":1,"e":"交通部官方標準答案為「應依規定處置；如逃逸者，除處罰鍰外，並吊扣其駕駛執照。」，建議搭配道路情境加深印象！"},{"id":"c_920","v":"car","c":"hazard","src":"汽車筆試 #920","q":"汽車駕駛人於行車中發生事故，有人員受傷時其處置作為下列何者正確？","o":["逕行將人送醫快速駛離現場。","應保持現場、於車後方放置車輛故障標誌並以最快方法報請相關單位處理。","以電話報警後，即可離開現場"],"a":1,"e":"交通部官方標準答案為「應保持現場、於車後方放置車輛故障標誌並以最快方法報請相關單位處理。」，建議搭配道路情境加深印象！"},{"id":"c_921","v":"car","c":"rules","src":"汽車筆試 #921","q":"汽油發生火災時，下列何種處置方式正確？","o":["應以大量清水直接潑灑，以迅速降低火勢。","使用滅火器、泥沙或以濕棉被、衣物覆蓋撲滅火源。","應先移動燃燒物，再以風吹方式使火勢減弱"],"a":1,"e":"交通部官方標準答案為「使用滅火器、泥沙或以濕棉被、衣物覆蓋撲滅火源。」，建議搭配道路情境加深印象！"},{"id":"c_922","v":"car","c":"hazard","src":"汽車筆試 #922","q":"交通事故當事人若對於「車輛行車事故鑑定會」之鑑定結果不服時，得於接到鑑定責任意見書之翌日起幾日內，向覆議會申請覆議？","o":["10 日內。","15 日內。","30 日內"],"a":2,"e":"交通部官方標準答案為「30 日內」，建議搭配道路情境加深印象！"},{"id":"c_923","v":"car","c":"hazard","src":"汽車筆試 #923","q":"發生道路交通事故，駕駛人或肇事人在事故地點位於車道或路肩時，應如何進行初步處置？","o":["保持現場原點不作任何動作，直到警察到達為止。","應在適當距離處豎立車輛故障標誌或其他警告設施，有受傷者應迅予救護並通知消防機關。","僅需下車指揮交通，無需放置任何警告設施。題號答"],"a":1,"e":"交通部官方標準答案為「應在適當距離處豎立車輛故障標誌或其他警告設施，有受傷者應迅予救護並通知消防機關。」，建議搭配道路情境加深印象！"},{"id":"c_924","v":"car","c":"rules","src":"汽車筆試 #924","q":"在行車途中，如目睹發生車禍，你應該：","o":["儘速駛離現場。","暫留現場協助救護，並向處理人員作證。","如有查詢謊稱未看到"],"a":1,"e":"交通部官方標準答案為「暫留現場協助救護，並向處理人員作證。」，建議搭配道路情境加深印象！"},{"id":"c_925","v":"car","c":"hazard","src":"汽車筆試 #925","q":"行車中，發覺煞車失靈應：","o":["立即變換低速檔，並亮右側方向燈，作靠邊停車準備。","立即向路旁停靠。","開亮車頭燈，並鳴喇叭，促使前方人車注意避讓"],"a":0,"e":"交通部官方標準答案為「立即變換低速檔，並亮右側方向燈，作靠邊停車準備。」，建議搭配道路情境加深印象！"},{"id":"c_926","v":"car","c":"hazard","src":"汽車筆試 #926","q":"行駛前發現煞車或方向盤失靈，駕駛人應：","o":["減速慢行。","照往常一樣行駛。","停止行駛，車輛送修"],"a":2,"e":"交通部官方標準答案為「停止行駛，車輛送修」，建議搭配道路情境加深印象！"},{"id":"c_927","v":"car","c":"rules","src":"汽車筆試 #927","q":"汽車進入長隧道遇火災發生時，應熄火停車：","o":["人員留於車內並緊閉車窗待援。","將車門上鎖後所有人員下車逃生。","所有人員下車逃生，半開車窗，鑰匙留置車內並不得將車門上鎖"],"a":2,"e":"交通部官方標準答案為「所有人員下車逃生，半開車窗，鑰匙留置車內並不得將車門上鎖」，建議搭配道路情境加深印象！"},{"id":"c_928","v":"car","c":"rules","src":"汽車筆試 #928","q":"汽車行駛於長隧道遇前方火災發生時，其逃生原則：","o":["留在車內等待救援。","依車行反方向逃生。","依車行方向逃生"],"a":1,"e":"交通部官方標準答案為「依車行反方向逃生。」，建議搭配道路情境加深印象！"},{"id":"c_929","v":"car","c":"rules","src":"汽車筆試 #929","q":"長隧道之車行聯絡隧道(車行橫坑)：","o":["供故障車輛停放。","危急必須開放時，車輛方得進入。","供一般車輛迴轉之用"],"a":1,"e":"交通部官方標準答案為「危急必須開放時，車輛方得進入。」，建議搭配道路情境加深印象！"},{"id":"c_930","v":"car","c":"rules","src":"汽車筆試 #930","q":"長隧道內若前方發生火災時，為降低火災產生黑煙之危害，逃生時如何方能避免濃煙、高溫擴散危害：","o":["降低身形往車行反方向疏散。","降低身形往車行方向疏散。","快速往車行方向疏散"],"a":0,"e":"交通部官方標準答案為「降低身形往車行反方向疏散。」，建議搭配道路情境加深印象！"},{"id":"c_931","v":"car","c":"rules","src":"汽車筆試 #931","q":"在行車時速 40 公里之路段汽車拋錨無法移置時：","o":["應在車身後方 5-30 公尺之路面上，豎立車輛故障標誌。","開亮所有車燈，並時常連續按鳴喇叭。","顯示前後燈即可"],"a":0,"e":"交通部官方標準答案為「應在車身後方 5-30 公尺之路面上，豎立車輛故障標誌。」，建議搭配道路情境加深印象！"},{"id":"c_932","v":"car","c":"rules","src":"汽車筆試 #932","q":"汽車駕駛人駕車：","o":["可連續駕駛 10 小時。","連續駕駛不可超過 8 小時。","可依體力決定"],"a":1,"e":"交通部官方標準答案為「連續駕駛不可超過 8 小時。」，建議搭配道路情境加深印象！"},{"id":"c_934","v":"car","c":"rules","src":"汽車筆試 #934","q":"汽車引擎、底盤、電系、車門損壞，不堪使用時，應：","o":["向公路監理機關申請報廢，繳回牌照。","報廢之車輛任意丟棄。","可租借給想考汽車駕照的人練習開車使用"],"a":0,"e":"交通部官方標準答案為「向公路監理機關申請報廢，繳回牌照。」，建議搭配道路情境加深印象！"},{"id":"c_935","v":"car","c":"rules","src":"汽車筆試 #935","q":"兒童乘坐小客車時，應坐於：","o":["前座。","後座。","前後座均可"],"a":1,"e":"交通部官方標準答案為「後座。」，建議搭配道路情境加深印象！"},{"id":"c_936","v":"car","c":"rules","src":"汽車筆試 #936","q":"汽車駕駛人駕駛汽車肇事無人受傷或死亡，且汽車尚能行駛而不儘速將汽車位置標繪移置路邊，致妨礙交通者處罰：","o":["留置該汽車。","罰鍰。","扣留牌照"],"a":1,"e":"交通部官方標準答案為「罰鍰。」，建議搭配道路情境加深印象！"},{"id":"c_937","v":"car","c":"hazard","src":"汽車筆試 #937","q":"在高速公路之交通事故由何機關處理：","o":["內政部警政署國道公路警察局。","所轄縣、市政府警察機關。","內政部警政署交通組"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：內政部警政署國道公路警察局。。"},{"id":"c_938","v":"car","c":"rules","src":"汽車筆試 #938","q":"在高速或快速公路上行駛之車輛，若發生故障時，應：","o":["滑離車道停靠路肩待援。","立即停車，乘客下車求援。","請朋友之車輛前來拖離"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：滑離車道停靠路肩待援。。"},{"id":"c_940","v":"car","c":"rules","src":"汽車筆試 #940","q":"對地區鑑定會之汽車肇事責任鑑定有異議時，應：","o":["絕對服從。","向覆議機關申請覆議。","向司法機關提出告訴"],"a":1,"e":"交通部官方標準答案為「向覆議機關申請覆議。」，建議搭配道路情境加深印象！"},{"id":"c_941","v":"car","c":"rules","src":"汽車筆試 #941","q":"超速是肇事的主因之一，預防之道：","o":["作好時間規劃適時出門，以免趕時間而超速。","把汽車引擎油門調小些。","把汽車的煞車設備加大"],"a":0,"e":"交通部官方標準答案為「作好時間規劃適時出門，以免趕時間而超速。」，建議搭配道路情境加深印象！"},{"id":"c_942","v":"car","c":"rules","src":"汽車筆試 #942","q":"行駛高速公路前，應注意收聽電台廣播及利用：","o":["104。","117。","1968。電話之路況報導，掌握即時道路交通狀況，彈性調整行駛路線"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：1968。電話之路況報導，掌握即時道路交通狀況，彈性調整行駛路線。"},{"id":"c_943","v":"car","c":"rules","src":"汽車筆試 #943","q":"行駛高速或快速公路時：","o":["僅大型車。","僅慢速車。","大型車及慢速車。不得佔用內側車道，以避免其他車輛為超車而任意變換車道"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：大型車及慢速車。不得佔用內側車道，以避免其他車輛為超車而任意變換車道。"},{"id":"c_944","v":"car","c":"rules","src":"汽車筆試 #944","q":"在同向二車道行車時，如遇機車行駛於與你同一車道的前方，你應：","o":["鳴喇叭促其駛回慢車道。","直接併行超越之。","跟隨其後或從內側車道予以超車"],"a":2,"e":"交通部官方標準答案為「跟隨其後或從內側車道予以超車」，建議搭配道路情境加深印象！"},{"id":"c_945","v":"car","c":"rules","src":"汽車筆試 #945","q":"汽車駕駛人駕車進入高速或快速公路時，應採何種方式:","o":["應先利用右側加速車道逐漸增加車速，顯示左方向燈，並擺頭察看左後方無來車再匯入外側車道。","只要顯示方向燈，便直接駛入外側車道。","可直接駛入外側車道或內側車道"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：應先利用右側加速車道逐漸增加車速，顯示左方向燈，並擺頭察看左後方無來車再匯入外側車道。。"},{"id":"c_946","v":"car","c":"rules","src":"汽車筆試 #946","q":"汽車肇事，傷者有休克現象時臉色呈：","o":["蒼白。","鉛灰色。","潮紅症狀"],"a":0,"e":"交通部官方標準答案為「蒼白。」，建議搭配道路情境加深印象！"},{"id":"c_947","v":"car","c":"rules","src":"汽車筆試 #947","q":"血色鮮紅血液連續作噴狀流出係：","o":["靜脈出血。","微血管出血。","動脈出血"],"a":2,"e":"交通部官方標準答案為「動脈出血」，建議搭配道路情境加深印象！"},{"id":"c_948","v":"car","c":"rules","src":"汽車筆試 #948","q":"汽車因碰撞起火燃燒，而致空氣中氧氣不足或呼吸道被物阻塞都會造成：","o":["休克。","窒息。","嘔吐"],"a":1,"e":"交通部官方標準答案為「窒息。」，建議搭配道路情境加深印象！"},{"id":"c_949","v":"car","c":"rules","src":"汽車筆試 #949","q":"斷骨穿出皮外大量流血時，應先：","o":["企圖把斷骨推回原位。","止血。","送醫治療"],"a":1,"e":"交通部官方標準答案為「止血。」，建議搭配道路情境加深印象！"},{"id":"c_950","v":"car","c":"rules","src":"汽車筆試 #950","q":"汽缸總排氣量 550 立方公分以上之大型重型機車行駛於快速公路途中，因機件故障或其他緊急情況無法繼續行駛時滑離車道，應顯示危險警告燈，牽移離開車道，在故障車輛後方：","o":["50 公尺處。","100 公尺處。","200 公尺處。設置車輛故障警示設施"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：100 公尺處。。"},{"id":"c_951","v":"car","c":"rules","src":"汽車筆試 #951","q":"汽車穿越積水路面後，應特別注意：","o":["試開燈光。","試踩離合器。","試踩煞車"],"a":2,"e":"交通部官方標準答案為「試踩煞車」，建議搭配道路情境加深印象！"},{"id":"c_952","v":"car","c":"rules","src":"汽車筆試 #952","q":"以下敘述何者正確：","o":["儀錶板如警告燈有亮起的狀況，可不用理會，繼續行駛車輛。","發現引擎有冒煙，可持續行駛至車輛沒有冒煙的狀況。","發現煞車失靈，應立即變換低速檔，開啓右側方向燈，向路邊空曠處停靠"],"a":2,"e":"交通部官方標準答案為「發現煞車失靈，應立即變換低速檔，開啓右側方向燈，向路邊空曠處停靠」，建議搭配道路情境加深印象！"},{"id":"c_953","v":"car","c":"rules","src":"汽車筆試 #953","q":"汽車駕駛人駕駛汽車肇事，無人受傷或死亡且汽車尚能行駛，應優先：","o":["等待警察前來處理。","將汽車位置標繪後並迅速移置路邊。","通知保險公司"],"a":1,"e":"交通部官方標準答案為「將汽車位置標繪後並迅速移置路邊。」，建議搭配道路情境加深印象！"},{"id":"c_954","v":"car","c":"rules","src":"汽車筆試 #954","q":"汽車肇事後在地面標繪相關證物位置後，下列何種狀況應將車輛立即移至路邊，切勿妨礙交通：","o":["輕微事故無人傷亡。","有人重傷。","有人死亡"],"a":0,"e":"交通部官方標準答案為「輕微事故無人傷亡。」，建議搭配道路情境加深印象！"},{"id":"c_955","v":"car","c":"signs","src":"汽車筆試 #955","q":"汽車肇事後在最高速限超過 50~60 公里之路段，應在車後多少公尺處放置車輛故障標誌：","o":["30 公尺。","50 公尺。","100 公尺"],"a":1,"e":"交通部官方標準答案為「50 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_956","v":"car","c":"rules","src":"汽車筆試 #956","q":"汽車肇事時，若以路權責任歸屬，下列何者為正確：","o":["直行車應讓轉彎車。","先到路口者先行。","轉彎車應讓直行車"],"a":2,"e":"交通部官方標準答案為「轉彎車應讓直行車」，建議搭配道路情境加深印象！"},{"id":"c_957","v":"car","c":"hazard","src":"汽車筆試 #957","q":"發生交通事故時，當事人應儘量在現場尋找：","o":["親朋好友。","目擊證人。","法律人士。以利協助案情釐清"],"a":1,"e":"交通部官方標準答案為「目擊證人。」，建議搭配道路情境加深印象！"},{"id":"c_958","v":"car","c":"rules","src":"汽車筆試 #958","q":"自車禍發生之日起，申請鑑定的期限為：","o":["1 個月。","3 個月。","6 個月"],"a":2,"e":"交通部官方標準答案為「6 個月」，建議搭配道路情境加深印象！"},{"id":"c_959","v":"car","c":"rules","src":"汽車筆試 #959","q":"高速公路違規行駛路肩，經當場舉發處以：","o":["罰鍰。","記點不罰鍰。","罰鍰並違規記點"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：罰鍰並違規記點。"},{"id":"c_960","v":"car","c":"rules","src":"汽車筆試 #960","q":"汽車駕駛人駕駛汽車肇事，無人受傷或死亡汽車尚能行駛，而不儘速將汽車位置標繪移置路邊，致妨礙交通者，處駕駛人新臺幣","o":["600 元以上 1,800 元以下","1,000 元以上 3,000 元以下","1,200 元以上 3,600 元以下罰鍰"],"a":0,"e":"交通部官方標準答案為「600 元以上 1,800 元以下」，建議搭配道路情境加深印象！"},{"id":"c_961","v":"car","c":"hazard","src":"汽車筆試 #961","q":"發生道路交通事故，駕駛人或肇事人應先為處置不包含以下那項","o":["事故地點在車道或路肩者，應在適當距離處豎立車輛故障標誌或其他明顯警告設施，事故現場排除後應即撤除","不得任意移動肇事車輛及現場痕跡證據。","趁沒人發現，儘速逃離現場"],"a":2,"e":"交通部官方標準答案為「趁沒人發現，儘速逃離現場」，建議搭配道路情境加深印象！"},{"id":"c_962","v":"car","c":"hazard","src":"汽車筆試 #962","q":"道路交通事故無人傷亡且車輛尚能行駛案件，當事人使用照相工具紀錄車輛位置與現場痕跡之方式時，下列何者為非","o":["拍攝及移車全程注意安全並放置車輛故障標誌。","以標線為基準，於前、後方將事故車輛與周邊設施攝入。","阻止對方當事人使用錄影工具紀錄車輛位置與現場痕跡"],"a":2,"e":"交通部官方標準答案為「阻止對方當事人使用錄影工具紀錄車輛位置與現場痕跡」，建議搭配道路情境加深印象！"},{"id":"c_963","v":"car","c":"rules","src":"汽車筆試 #963","q":"汽車駕駛人駕駛汽車肇事，無人受傷或死亡而未依規定處置者，處新臺幣","o":["1,000 元以上 3,000 元以下","1,200 元以上 3,600 元以下","1,800 元以上5,400 元以下罰鍰；逃逸者，並吊扣其駕駛執照一個月至三個月"],"a":0,"e":"交通部官方標準答案為「1,000 元以上 3,000 元以下」，建議搭配道路情境加深印象！"},{"id":"c_964","v":"car","c":"rules","src":"汽車筆試 #964","q":"汽車駕駛人肇事，無人傷亡汽車尚能行駛，應先標繪車輛位置及痕跡證據後，將車輛移置不妨礙交通之處，「標繪」方式包含：","o":["使用照相工具紀錄車輛位置與現場痕跡。","利用具標記功能的物品，將汽車的四個車角、機車兩個輪胎半圓與把手的位置於地面描繪。","以上兩者皆是"],"a":2,"e":"交通部官方標準答案為「以上兩者皆是」，建議搭配道路情境加深印象！"},{"id":"c_965","v":"car","c":"hazard","src":"汽車筆試 #965","q":"汽車於高速公路發生交通事故後：","o":["有人受傷或死亡時，應保持現場完整，並撥打 110、 1968 或1968App 報請警察機關或該管公路管理機關協助處理。","與我無關趕快駛離。","據理力爭，以脫責任"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：有人受傷或死亡時，應保持現場完整，並撥打 110、 1968 或1968App 報請警察機關或該管公路管理機關協助處理。。"},{"id":"c_966","v":"car","c":"hazard","src":"汽車筆試 #966","q":"汽車於高速公路發生交通事故後，無人受傷或死亡且汽車尚能行駛，應優先：","o":["等待警察前來處理。","將汽車位置標繪後，撥打 110、1968 或 1968App 報請警察機關或該管公路管理機關協助處理，並迅速移置路邊。","通知保險公司"],"a":1,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：將汽車位置標繪後，撥打 110、1968 或 1968App 報請警察機關或該管公路管理機關協助處理，並迅速移置路邊。。"},{"id":"c_967","v":"car","c":"hazard","src":"汽車筆試 #967","q":"汽車於高速公路發生交通事故後，駕駛人或肇事人應先為處置不包含以下那項","o":["事故地點在車道或路肩者，應在適當距離處豎立車輛故障標誌或其他明顯警告設施，事故現場排除後應即撤除","無人傷亡且車輛尚能行駛，或有人受傷且當事人均同意移置車輛時，應先標繪車輛位置及現場痕跡證據後，將車輛移置不妨礙交通之處所。","趁沒人發現，儘速逃離現場"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：趁沒人發現，儘速逃離現場。"},{"id":"c_968","v":"car","c":"signs","src":"汽車筆試 #968","q":"汽車於高速公路發生道路交通事故，應於車後方多少公尺處放置車輛故障標誌：","o":["10 公尺。","50 公尺。","100 公尺。分類行車檢查(設備、燈光)題號答案圖示題目"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：100 公尺。分類行車檢查(設備、燈光)題號答案圖示題目。"},{"id":"c_970","v":"car","c":"rules","src":"汽車筆試 #970","q":"汽車駕駛人開車前應進行車輛檢查。根據「五油、六燈、三水」及輪胎安全規範，下列哪一項做法是正確且安全的？","o":["檢查「三水」時，只需確認雨刷水充足即可，引擎冷卻水與電瓶水不影響行車安全。","檢查輪胎時，若發現胎紋深度磨損至低於 1.6mm(或磨損至胎面磨耗指示點)，應立即更換以防爆胎或雨天打滑。","「五油」檢查只包括引擎機油與燃汽油，煞車油、變速箱油與動力方向盤油屬於專業維修項目，行車前不必檢查"],"a":1,"e":"交通部官方標準答案為「檢查輪胎時，若發現胎紋深度磨損至低於 1.6mm(或磨損至胎面磨耗指示點)，應立即更換以防爆胎或雨天打滑。」，建議搭配道路情境加深印象！"},{"id":"c_971","v":"car","c":"rules","src":"汽車筆試 #971","q":"汽車駕駛人行車前，以下何者為正確？","o":["白天行車無需檢查燈光。","應詳細檢查相關安全設備確實有效,方可上路。","平時已依原廠規定時間、里程保養，開車前無須再檢查機油、水及輪胎"],"a":1,"e":"交通部官方標準答案為「應詳細檢查相關安全設備確實有效,方可上路。」，建議搭配道路情境加深印象！"},{"id":"c_972","v":"car","c":"rules","src":"汽車筆試 #972","q":"使用液化石油氣(LPG)或壓縮天然氣(CNG)為燃料之自用小客車，若其出廠年份未滿 5 年，法律規定的定期檢驗頻率為何？","o":["未滿 5 年之小客車免予檢驗。","每 1 年至少檢驗 1 次。","每 1 年至少檢驗 2 次"],"a":1,"e":"交通部官方標準答案為「每 1 年至少檢驗 1 次。」，建議搭配道路情境加深印象！"},{"id":"c_973","v":"car","c":"hazard","src":"汽車筆試 #973","q":"關於「手煞車(駐車小型裝置)」與「腳煞車(主煞車系統)」之操作觀念，下列敘述何者正確？","o":["兩者構造相似，可擇一使用。","上坡起步時可併用以防車輛後滑。","兩者同時併用將導致變速箱損壞"],"a":1,"e":"交通部官方標準答案為「上坡起步時可併用以防車輛後滑。」，建議搭配道路情境加深印象！"},{"id":"c_974","v":"car","c":"rules","src":"汽車筆試 #974","q":"關於自用小客車定期檢驗規定，下列何者正確？","o":["未滿 5 年免檢驗，5 年以上未滿 10 年每 2 年至少檢驗 1 次，10 年以上每年至少檢驗 1 次。","未滿 5 年免檢驗，5 年以上未滿 10 年每年至少檢驗 1 次，10 年以上每年至少檢驗 2 次。","未滿 5 年免檢驗，5 年以上未滿 10 年每年至少檢驗 2 次"],"a":1,"e":"交通部官方標準答案為「未滿 5 年免檢驗，5 年以上未滿 10 年每年至少檢驗 1 次，10 年以上每年至少檢驗 2 次。」，建議搭配道路情境加深印象！"},{"id":"c_975","v":"car","c":"rules","src":"汽車筆試 #975","q":"以下對動力轉向系統漏油的敘述何者正確？","o":["方向盤就完全無法轉動。","方向盤仍可轉動，但會變得較為吃力。","對方向盤轉動完全沒有任何影響"],"a":1,"e":"交通部官方標準答案為「方向盤仍可轉動，但會變得較為吃力。」，建議搭配道路情境加深印象！"},{"id":"c_976","v":"car","c":"rules","src":"汽車筆試 #976","q":"行車時若發現水溫錶指針超過上限，正確的處置方式為何？","o":["將車輛安全停靠後熄火，並馬上打開水箱蓋檢查水量。","繼續行駛至目的地，再進行檢查。","將車輛安全停靠後熄火，待引擎冷卻再檢查水箱"],"a":2,"e":"交通部官方標準答案為「將車輛安全停靠後熄火，待引擎冷卻再檢查水箱」，建議搭配道路情境加深印象！"},{"id":"c_977","v":"car","c":"rules","src":"汽車筆試 #977","q":"檢查水箱內冷卻水量、水質及是否有漏水現象時，最適當的時機為何？","o":["引擎冷卻後(冷車狀態)。","引擎正常工作溫度時，以確認循環正常。","引擎發動中，以便觀察有無漏水"],"a":0,"e":"交通部官方標準答案為「引擎冷卻後(冷車狀態)。」，建議搭配道路情境加深印象！"},{"id":"c_978","v":"car","c":"rules","src":"汽車筆試 #978","q":"檢查引擎冷卻水位的正確時機與做法為何？","o":["引擎發動中檢查。","引擎冷卻後檢查。","熄火後即可檢查"],"a":1,"e":"交通部官方標準答案為「引擎冷卻後檢查。」，建議搭配道路情境加深印象！"},{"id":"c_979","v":"car","c":"rules","src":"汽車筆試 #979","q":"電腦控制汽油噴射引擎低溫發動時，正確的操作方式為何？","o":["不踩油門直接啟動。","連踩油門三次後啟動。","邊踩油門邊啟動"],"a":0,"e":"交通部官方標準答案為「不踩油門直接啟動。」，建議搭配道路情境加深印象！"},{"id":"c_980","v":"car","c":"rules","src":"汽車筆試 #980","q":"汽車電瓶液不足時，應補充何種液體？","o":["自來水。","蒸餾水或純水。","稀硫酸溶液"],"a":1,"e":"交通部官方標準答案為「蒸餾水或純水。」，建議搭配道路情境加深印象！"},{"id":"c_981","v":"car","c":"rules","src":"汽車筆試 #981","q":"引擎低溫發動後排氣管會滴水，通常代表什麼？","o":["正常現象。","冷卻系統漏水。","汽缸墊片損壞"],"a":0,"e":"交通部官方標準答案為「正常現象。」，建議搭配道路情境加深印象！"},{"id":"c_982","v":"car","c":"rules","src":"汽車筆試 #982","q":"儀表板上以每分鐘來表示引擎之旋轉數的設備稱為？","o":["轉速表。","時速表。","里程表"],"a":0,"e":"交通部官方標準答案為「轉速表。」，建議搭配道路情境加深印象！"},{"id":"c_983","v":"car","c":"rules","src":"汽車筆試 #983","q":"汽車安裝雪胎或加裝雪鏈於結冰路面行駛時，下列敘述何者最安全？","o":["依照速限行駛即可。","慢速行駛並拉大與前車安全距離。","輪胎已不會打滑可加速行駛"],"a":1,"e":"交通部官方標準答案為「慢速行駛並拉大與前車安全距離。」，建議搭配道路情境加深印象！"},{"id":"c_984","v":"car","c":"rules","src":"汽車筆試 #984","q":"自排車發動引擎時，排檔桿應置於何檔位？","o":["D 或 R檔。","P 或 N 檔。","任何檔位皆可"],"a":1,"e":"交通部官方標準答案為「P 或 N 檔。」，建議搭配道路情境加深印象！"},{"id":"c_985","v":"car","c":"rules","src":"汽車筆試 #985","q":"關於引擎工作溫度與油耗的關係，下列何者正確？","o":["低溫較省油。","低溫較耗油。","溫度與油耗無關"],"a":1,"e":"交通部官方標準答案為「低溫較耗油。」，建議搭配道路情境加深印象！"},{"id":"c_986","v":"car","c":"rules","src":"汽車筆試 #986","q":"造成引擎過熱的原因，除了缺水外還可能包含？","o":["風扇皮帶斷裂。","水幫浦失效。","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"c_987","v":"car","c":"rules","src":"汽車筆試 #987","q":"正確檢查機油量的時機為何？","o":["引擎發動中即可檢查。","熄火並待數分鐘後。","熄火後立即檢查"],"a":1,"e":"交通部官方標準答案為「熄火並待數分鐘後。」，建議搭配道路情境加深印象！"},{"id":"c_988","v":"car","c":"rules","src":"汽車筆試 #988","q":"引擎運轉中，車上電器(如大燈、冷氣)的主要供電來源為何？","o":["電瓶。","發電機。","點火線圈"],"a":1,"e":"交通部官方標準答案為「發電機。」，建議搭配道路情境加深印象！"},{"id":"c_989","v":"car","c":"rules","src":"汽車筆試 #989","q":"汽車儀表板燃油錶指針指向 \"E\" 時，代表什麼意義？","o":["油量充足。","油量極低。","油量適當"],"a":1,"e":"交通部官方標準答案為「油量極低。」，建議搭配道路情境加深印象！"},{"id":"c_990","v":"car","c":"rules","src":"汽車筆試 #990","q":"進行救車接電時，救援車電瓶正極(搭電啟動)跨接線應接在故障車電瓶何處？","o":["負極。","正極。","以上皆可"],"a":1,"e":"交通部官方標準答案為「正極。」，建議搭配道路情境加深印象！"},{"id":"c_991","v":"car","c":"rules","src":"汽車筆試 #991","q":"自排車下險坡時，何者注意事項為非？","o":["需排入較低之檔位。","不得將引擎熄火，放空檔滑行。","上坡車均需禮讓下坡車先行"],"a":2,"e":"交通部官方標準答案為「上坡車均需禮讓下坡車先行」，建議搭配道路情境加深印象！"},{"id":"c_992","v":"car","c":"hazard","src":"汽車筆試 #992","q":"針對汽車用電腦控制 ABS 煞車系統敘述，下列何者為非？","o":["當 ABS 煞車系統燈號亮起時，表示防鎖死煞車功能已被開啟。","汽車用電腦控制 ABS 煞車系統，當高速行駛緊急煞車時，煞車踏板會自動上下震動，表示正常現象。","車用 ABS 煞車系統，最主要優點為當緊急煞車時，使煞車及轉向仍能保持正常"],"a":0,"e":"交通部官方標準答案為「當 ABS 煞車系統燈號亮起時，表示防鎖死煞車功能已被開啟。」，建議搭配道路情境加深印象！"},{"id":"c_993","v":"car","c":"rules","src":"汽車筆試 #993","q":"汽車於市區道路發生故障，無法移置於無礙交通場所時，應？","o":["按鳴喇叭，以警告他車。","懸掛車輛故障標誌於車身之後部，車前適當位置得視需要設置。","將車門開啟警示他車"],"a":1,"e":"交通部官方標準答案為「懸掛車輛故障標誌於車身之後部，車前適當位置得視需要設置。」，建議搭配道路情境加深印象！"},{"id":"c_994","v":"car","c":"hazard","src":"汽車筆試 #994","q":"高速行駛緊急煞車的過程，車輛裝設何種裝置，且駕駛人冷靜地操作方向盤，可能會閃過障礙物？","o":["ABS 防鎖死煞車裝置。","LDWS 車道偏離警示系統。","ACC 主動式車距巡航系統"],"a":0,"e":"交通部官方標準答案為「ABS 防鎖死煞車裝置。」，建議搭配道路情境加深印象！"},{"id":"c_995","v":"car","c":"rules","src":"汽車筆試 #995","q":"領有牌照之自用小客車(使用液化石油氣及壓縮天然氣為燃料者除外)，其出廠年份與定期檢驗規定，下列何者正確？","o":["未满 3 年者免予定期檢驗，3 年以上未滿 10 年者每年至少檢驗 1 次，10 年以上者每年至少檢驗 2 次。","未滿 5 年者免予定期檢驗，5 年以上未滿 10 年者每年至少檢驗 1 次，10 年以上者每年至少檢驗 2 次。","未滿 5 年者每年至少檢驗 1 次，5 年以上未滿 10 年者每年至少檢驗 2 次，10 年以上者每年至少檢驗 3 次"],"a":1,"e":"交通部官方標準答案為「未滿 5 年者免予定期檢驗，5 年以上未滿 10 年者每年至少檢驗 1 次，10 年以上者每年至少檢驗 2 次。」，建議搭配道路情境加深印象！"},{"id":"c_996","v":"car","c":"rules","src":"汽車筆試 #996","q":"汽車上加裝過多且耗電的電器用品，對於燃料消耗之敘述，下列何者正確？","o":["不影響引擎燃料消耗。","減少引擎燃料消耗。","使引擎耗費更多燃料"],"a":2,"e":"交通部官方標準答案為「使引擎耗費更多燃料」，建議搭配道路情境加深印象！"},{"id":"c_997","v":"car","c":"rules","src":"汽車筆試 #997","q":"依《道路交通安全規則》第 89 條規定，下列何者正確？","o":["小型車後座乘客只有在高、快速公路須強制繫上安全帶。","起駛前需顯示危險警示燈。","起駛前應關閉汽車駕駛人視線範圍內之娛樂性顯示設備。但提供行車輔助顯示，不在此限"],"a":2,"e":"交通部官方標準答案為「起駛前應關閉汽車駕駛人視線範圍內之娛樂性顯示設備。但提供行車輔助顯示，不在此限」，建議搭配道路情境加深印象！"},{"id":"c_998","v":"car","c":"rules","src":"汽車筆試 #998","q":"自動排檔車引擎發動時，排檔桿要在哪個位置？","o":["R 檔。","D 檔。","P 檔"],"a":2,"e":"交通部官方標準答案為「P 檔」，建議搭配道路情境加深印象！"},{"id":"c_999","v":"car","c":"hazard","src":"汽車筆試 #999","q":"煞車油如潑灑在漆面上，下列何者正確？","o":["煞車油不具腐蝕性，可不予理會。","應以抹布大力擦拭，把油擦乾。","應立刻用清水沖洗"],"a":2,"e":"交通部官方標準答案為「應立刻用清水沖洗」，建議搭配道路情境加深印象！"},{"id":"c_1000","v":"car","c":"rules","src":"汽車筆試 #1000","q":"電瓶沒電，引擎無法起動時，下列哪一項說法正確？","o":["不論手排或自排車都可以用推車方式起動。","只有手排車可以用推車方式起動。","手排與自排車都不可以用推車方式起動"],"a":1,"e":"交通部官方標準答案為「只有手排車可以用推車方式起動。」，建議搭配道路情境加深印象！"},{"id":"c_1001","v":"car","c":"rules","src":"汽車筆試 #1001","q":"關於儀表板上的「引擎冷卻水水溫表」，下列何者正確？","o":["水溫表不會因車外空氣溫度與駕駛狀況而改變。","水溫表會受到車外空氣溫度與駕駛狀況而改變。","水溫表只會在車子熄火時改變"],"a":1,"e":"交通部官方標準答案為「水溫表會受到車外空氣溫度與駕駛狀況而改變。」，建議搭配道路情境加深印象！"},{"id":"c_1002","v":"car","c":"rules","src":"汽車筆試 #1002","q":"圖中燈號代表何種意義?","o":["低機油壓力警示燈。","低燃油油位警示燈。","引擎故障警示燈"],"a":1,"e":"交通部官方標準答案為「低燃油油位警示燈。」，建議搭配道路情境加深印象！"},{"id":"c_1003","v":"car","c":"hazard","src":"汽車筆試 #1003","q":"汽車行至長坡道下坡時，為了行車安全及減少煞車系統負荷，駕駛人應如何操作？","o":["適當運用引擎煞車(換入低速檔)。","持續輕踩煞車，保持車速。","熄火下滑以節省燃料"],"a":0,"e":"交通部官方標準答案為「適當運用引擎煞車(換入低速檔)。」，建議搭配道路情境加深印象！"},{"id":"c_1005","v":"car","c":"rules","src":"汽車筆試 #1005","q":"檢查電瓶液若不足時，應補充何者?","o":["礦泉水。","硫酸。","蒸餾水"],"a":2,"e":"交通部官方標準答案為「蒸餾水」，建議搭配道路情境加深印象！"},{"id":"c_1006","v":"car","c":"rules","src":"汽車筆試 #1006","q":"小型車儀錶板上的「引擎轉速錶」，係表示引擎每分鐘之迴轉數(RPM)。當指針指在刻度「1」的位置時，表示引擎轉速為何？","o":["每分鐘 100 轉。","每分鐘 1,000 轉。","每分鐘 10,000 轉"],"a":1,"e":"交通部官方標準答案為「每分鐘 1,000 轉。」，建議搭配道路情境加深印象！"},{"id":"c_1007","v":"car","c":"rules","src":"汽車筆試 #1007","q":"請問此警示燈號為何？","o":["ABS 煞車警示燈。","煞車系統警示燈。","低燃油警示燈"],"a":1,"e":"交通部官方標準答案為「煞車系統警示燈。」，建議搭配道路情境加深印象！"},{"id":"c_1009","v":"car","c":"rules","src":"汽車筆試 #1009","q":"行駛中儀錶板亮起警示燈時，駕駛人應判斷其對應之車輛系統，下列配對何者正確？","o":["充電警示燈對應引擎燃燒系統；引擎故障燈對應電瓶充電系統；煞車警示燈對應制動系統。","充電警示燈對應發電機及電瓶充電系統；引擎故障燈對應引擎運轉相關系統；煞車警示燈對應制動系統。","三種警示燈均由行車電腦統一管控，僅表示整體車況異常，無須區分個別系統"],"a":1,"e":"交通部官方標準答案為「充電警示燈對應發電機及電瓶充電系統；引擎故障燈對應引擎運轉相關系統；煞車警示燈對應制動系統。」，建議搭配道路情境加深印象！"},{"id":"c_1010","v":"car","c":"rules","src":"汽車筆試 #1010","q":"汽缸總排氣量 550 立方公分以上之大型重型機車行駛高速公路及快速公路時，應妥為檢查車輛，在行駛途中輪胎胎紋深度不得有下列情形？","o":["任一點不足 1 公釐。","任一點不足 1.5 公釐。","任一點不足 1.6 公釐"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：任一點不足 1 公釐。。"},{"id":"c_1011","v":"car","c":"rules","src":"汽車筆試 #1011","q":"行駛中儀錶板「充電警示燈」持續亮起，下列關於其意義與處置之敘述，何者正確？","o":["表示車內電子設備用電過多，關閉冷氣與音響即可排除警示，可繼續正常行駛。","表示發電機或充電系統可能異常，電瓶無法正常充電，應儘速安全停車檢修。","表示電瓶電量已充飽，系統自動停止充電，屬正常狀態無須處理"],"a":1,"e":"交通部官方標準答案為「表示發電機或充電系統可能異常，電瓶無法正常充電，應儘速安全停車檢修。」，建議搭配道路情境加深印象！"},{"id":"c_1012","v":"car","c":"rules","src":"汽車筆試 #1012","q":"學習駕駛人於每次練習道路駕駛前，關於車輛安全狀況之確認，下列做法何者最為正確？","o":["雖有教練隨車指導及駕訓班定期保養，學員仍應主動學習並執行行車前車輛檢查，以養成日後獨自駕駛時自我負責之習慣。","因尚未取得正式駕駛執照，車輛安全責任全部由駕訓班及教練承擔，學員專注於操作技術即可。","駕訓班車輛已定期保養並由教練隨車監督，毋需於每次上路前重複檢查，以提升訓練時間之利用效率"],"a":0,"e":"交通部官方標準答案為「雖有教練隨車指導及駕訓班定期保養，學員仍應主動學習並執行行車前車輛檢查，以養成日後獨自駕駛時自我負責之習慣。」，建議搭配道路情境加深印象！"},{"id":"c_1013","v":"car","c":"rules","src":"汽車筆試 #1013","q":"水冷式引擎在無冷卻水情況下，下列何者正確？","o":["可發動引擎短程行駛。","不得發動引擎，以免造成引擎過熱損壞。","降低車速繼續行駛，可避免引擎過熱問題"],"a":1,"e":"交通部官方標準答案為「不得發動引擎，以免造成引擎過熱損壞。」，建議搭配道路情境加深印象！"},{"id":"c_1014","v":"car","c":"hazard","src":"汽車筆試 #1014","q":"汽車配備 ABS 防鎖死煞車系統，主要功能為何？","o":["在緊急煞車時提高煞車力道，使車輛能更快停止。","在緊急煞車時防止車輪鎖死，使駕駛仍能維持轉向與煞車控制。","在煞車時自動降低車速，以避免車輛打滑"],"a":1,"e":"交通部官方標準答案為「在緊急煞車時防止車輪鎖死，使駕駛仍能維持轉向與煞車控制。」，建議搭配道路情境加深印象！"},{"id":"c_1015","v":"car","c":"rules","src":"汽車筆試 #1015","q":"汽車駕駛人行車前對車輛機件之檢查，下列何者正確？","o":["已依日期實施定期檢驗，行車前可不必再行檢查機件。","僅需查看儀表板是否顯示異常，即可判定車輛狀況正常。","應檢查車輛重要機件是否正常，以確保行車安全"],"a":2,"e":"交通部官方標準答案為「應檢查車輛重要機件是否正常，以確保行車安全」，建議搭配道路情境加深印象！"},{"id":"c_1016","v":"car","c":"rules","src":"汽車筆試 #1016","q":"輪胎胎壓過高時，對行車可能造成之影響，下列何者正確？","o":["可提升輪胎抓地力，使煞車更穩定。","可能降低輪胎與地面接觸面積，影響煞車性能與操控性。","對行車安全無明顯影響"],"a":1,"e":"交通部官方標準答案為「可能降低輪胎與地面接觸面積，影響煞車性能與操控性。」，建議搭配道路情境加深印象！"},{"id":"c_1017","v":"car","c":"rules","src":"汽車筆試 #1017","q":"駕駛人於行車途中發現儀表板亮起紅色電瓶警示燈時，下列處置何者最為正確？","o":["此為車輛充電系統異常之警示，應儘快尋找安全處所停車並聯繫道路救援或維修廠處理，避免繼續行駛導致車輛中途失去動力。","此燈號表示電瓶正在充電中，可繼續安心行駛，待充電完成後燈號將自動熄滅。","此燈號表示電瓶水位不足，駕駛人應自行打開引擎蓋檢查並添加蒸餾水後再行駛。"],"a":0,"e":"交通部官方標準答案為「此為車輛充電系統異常之警示，應儘快尋找安全處所停車並聯繫道路救援或維修廠處理，避免繼續行駛導致車輛中途失去動力。」，建議搭配道路情境加深印象！"},{"id":"c_1018","v":"car","c":"rules","src":"汽車筆試 #1018","q":"車輛儀表板上之紅色電瓶警示燈於行車中亮起時，下列敘述何者最為正確？","o":["表示車輛充電系統可能發生故障，車輛將以電瓶剩餘電量繼續運轉，應儘速尋找安全處所停車並聯繫維修廠處理。","表示電瓶正在進行充電作業，屬車輛正常運作之指示燈號，待充電完成後將自動熄滅。","表示電瓶水位偏低，駕駛人應於行駛中維持較高車速，使發電機持續供電補充，無須停車處理。"],"a":0,"e":"交通部官方標準答案為「表示車輛充電系統可能發生故障，車輛將以電瓶剩餘電量繼續運轉，應儘速尋找安全處所停車並聯繫維修廠處理。」，建議搭配道路情境加深印象！"},{"id":"c_1019","v":"car","c":"rules","src":"汽車筆試 #1019","q":"檢查汽車機油油量之作法，下列何者為錯誤？","o":["檢查機油與地面無關，斜坡路段也可以量測。","檢查時引擎應熄火。","應於平坦地面檢查"],"a":0,"e":"交通部官方標準答案為「檢查機油與地面無關，斜坡路段也可以量測。」，建議搭配道路情境加深印象！"},{"id":"c_1020","v":"car","c":"rules","src":"汽車筆試 #1020","q":"檢查機油油量之正確作法，下列何者正確？","o":["引擎熄火應立即檢查，以取得最準確油量。","引擎熄火後稍待片刻，使機油回流後再檢查。","應於引擎發動狀態下檢查"],"a":1,"e":"交通部官方標準答案為「引擎熄火後稍待片刻，使機油回流後再檢查。」，建議搭配道路情境加深印象！"},{"id":"c_1021","v":"car","c":"hazard","src":"汽車筆試 #1021","q":"汽車夜間在市區道路行駛，如遇照明清楚之狀況時，應使用何種燈光？","o":["近光燈。","遠光燈。","霧燈"],"a":0,"e":"交通部官方標準答案為「近光燈。」，建議搭配道路情境加深印象！"},{"id":"c_1022","v":"car","c":"hazard","src":"汽車筆試 #1022","q":"汽車行駛中，儀錶板「煞車警示燈」亮起時，駕駛人應如何處置較為妥當？","o":["只要煞車踩踏感覺尚可，即可減速繼續開至目的地後再處理。","應儘速安全減速靠邊停車檢查，若無法立即排除異常，不得勉強繼續行駛。","這僅代表煞車燈泡燒毀，不影響行車安全"],"a":1,"e":"交通部官方標準答案為「應儘速安全減速靠邊停車檢查，若無法立即排除異常，不得勉強繼續行駛。」，建議搭配道路情境加深印象！"},{"id":"c_1023","v":"car","c":"rules","src":"汽車筆試 #1023","q":"為車輛添加引擎機油時，若加入過量機油，可能會造成下列何種影響？","o":["引擎冷卻與潤滑效果更佳，不易產生高溫。","會造成火星塞積碳、耗油及馬力降低等不良現象。","會導致煞車系統油壓過高而有失靈危險"],"a":1,"e":"交通部官方標準答案為「會造成火星塞積碳、耗油及馬力降低等不良現象。」，建議搭配道路情境加深印象！"},{"id":"c_1024","v":"car","c":"hazard","src":"汽車筆試 #1024","q":"關於煞車系統保養與煞車操作之敘述，選項何者正確？","o":["將煞車油超越上限加滿可增強煞車力道。","緊急狀況時應將煞車一腳踩死使輪胎鎖死，可獲得最短煞車距離。","煞車油應加至上、下限之間；而防鎖死煞車系統可防止重踩時輪胎鎖死，維持車輛轉向能力"],"a":2,"e":"交通部官方標準答案為「煞車油應加至上、下限之間；而防鎖死煞車系統可防止重踩時輪胎鎖死，維持車輛轉向能力」，建議搭配道路情境加深印象！"},{"id":"c_1025","v":"car","c":"rules","src":"汽車筆試 #1025","q":"關於車輛擋風玻璃與雨刷之保養，若噴水器之儲液桶內無水時，下列處置何者正確？","o":["仍可直接使用噴水器，不會損壞任何零件。","應避免啟動噴水馬達以免空轉燒毀，並盡速補充專用雨刷精或清水。","儲液桶無水代表煞車液不足，應回廠檢修"],"a":1,"e":"交通部官方標準答案為「應避免啟動噴水馬達以免空轉燒毀，並盡速補充專用雨刷精或清水。」，建議搭配道路情境加深印象！"},{"id":"c_1026","v":"car","c":"rules","src":"汽車筆試 #1026","q":"汽車儀錶板上的「總里程表(ODO)」，其功能為何？","o":["紀錄汽車從出廠以來所行駛的總里程數。","僅紀錄最近一次旅行的單趟里程數。","顯示當下剩餘燃油可行駛之預估里程"],"a":0,"e":"交通部官方標準答案為「紀錄汽車從出廠以來所行駛的總里程數。」，建議搭配道路情境加深印象！"},{"id":"c_1027","v":"car","c":"rules","src":"汽車筆試 #1027","q":"汽車於加油站加完燃油後，關於加油口蓋之處理方式，下列何者正確？","o":["只要大致蓋上即可，不必確認是否已關妥。","應依原車設計將加油口蓋確實關妥，避免油氣外洩或鬆脫。","應一律逆時針旋緊到底，直到完全無法再轉動為止"],"a":1,"e":"交通部官方標準答案為「應依原車設計將加油口蓋確實關妥，避免油氣外洩或鬆脫。」，建議搭配道路情境加深印象！"},{"id":"c_1028","v":"car","c":"rules","src":"汽車筆試 #1028","q":"駕駛自動排檔車輛在行駛(前進)中，排檔桿應如何操作？","o":["可隨時換入「P(停車)」檔，以達緊急煞車效果。","嚴禁在車輛未完全靜止前排入「P(停車)」檔或「R(倒車)」檔，以免嚴重損壞變速箱。","可隨時換入「R(倒車)」檔幫助減速"],"a":1,"e":"交通部官方標準答案為「嚴禁在車輛未完全靜止前排入「P(停車)」檔或「R(倒車)」檔，以免嚴重損壞變速箱。」，建議搭配道路情境加深印象！"},{"id":"c_1029","v":"car","c":"rules","src":"汽車筆試 #1029","q":"車主若想改變車輛外觀顏色，有哪些必須遵守之行政手續？","o":["改變車色純屬個人自由，無須通報任何機關。","只要找有合格立案證明的烤漆廠施作即可合法上路。","汽車可以變更顏色，但變更後應向公路監理機關辦理變更登記，並依規定申請實施臨時檢驗。題號答"],"a":2,"e":"交通部官方標準答案為「汽車可以變更顏色，但變更後應向公路監理機關辦理變更登記，並依規定申請實施臨時檢驗。題號答」，建議搭配道路情境加深印象！"},{"id":"c_1030","v":"car","c":"rules","src":"汽車筆試 #1030","q":"小客車係指座位在：","o":["10 座以下。","9 座以下。","11 座以下。之客車"],"a":1,"e":"交通部官方標準答案為「9 座以下。」，建議搭配道路情境加深印象！"},{"id":"c_1031","v":"car","c":"hazard","src":"汽車筆試 #1031","q":"行車前，應對方向盤、煞車等機件：","o":["詳細檢查。","不必檢查。","檢查或不檢查都不會影響行駛安全"],"a":0,"e":"交通部官方標準答案為「詳細檢查。」，建議搭配道路情境加深印象！"},{"id":"c_1033","v":"car","c":"hazard","src":"汽車筆試 #1033","q":"汽車發生交通事故遭受重大損壞，經修復後應實施：","o":["定期檢驗。","臨時檢驗。","申請牌照檢驗"],"a":1,"e":"交通部官方標準答案為「臨時檢驗。」，建議搭配道路情境加深印象！"},{"id":"c_1035","v":"car","c":"rules","src":"汽車筆試 #1035","q":"下列何種車輛應配置防止捲入裝置：","o":["3.5 公噸以下小貨車。","大客車。","拖車及大貨車"],"a":2,"e":"交通部官方標準答案為「拖車及大貨車」，建議搭配道路情境加深印象！"},{"id":"c_1036","v":"car","c":"rules","src":"汽車筆試 #1036","q":"哪些駕駛行為，得以科學儀器取得證據資料，逕行舉發處罰：","o":["行駛路肩。","未保持安全距離。","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"},{"id":"c_1037","v":"car","c":"rules","src":"汽車筆試 #1037","q":"裝置高音量喇叭或其他產生噪音器物者，處汽車所有人罰鍰並：","o":["沒入車輛。","沒入高音量喇叭或噪音器物。","吊銷牌照"],"a":1,"e":"交通部官方標準答案為「沒入高音量喇叭或噪音器物。」，建議搭配道路情境加深印象！"},{"id":"c_1038","v":"car","c":"rules","src":"汽車筆試 #1038","q":"汽車行駛高速公路或快速公路，應特別重視行車前保養及檢查：","o":["檢查「油」即可。","檢查「油」及「電」即可。","「油」、「水」、「電」均須檢查"],"a":2,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：「油」、「水」、「電」均須檢查。"},{"id":"c_1039","v":"car","c":"rules","src":"汽車筆試 #1039","q":"行車前應注意之事項，以下何者為非？","o":["駕駛人、前座及小型車後座乘客均應繫妥安全帶。","兒童須乘坐於小客車之前座。","起駛前應顯示方向燈"],"a":1,"e":"交通部官方標準答案為「兒童須乘坐於小客車之前座。」，建議搭配道路情境加深印象！"},{"id":"c_1040","v":"car","c":"rules","src":"汽車筆試 #1040","q":"汽車駕駛人駕駛汽車，應：","o":["開車前。","每週 1 次。","由於汽車都有定期進場實施保養，所以不需要。檢查車輛各項裝置是否正常"],"a":0,"e":"交通部官方標準答案為「開車前。」，建議搭配道路情境加深印象！"},{"id":"c_1041","v":"car","c":"rules","src":"汽車筆試 #1041","q":"汽車行駛前應檢查項目不包括下列何者：","o":["油量。","里程數。","胎壓"],"a":1,"e":"交通部官方標準答案為「里程數。」，建議搭配道路情境加深印象！"},{"id":"c_1042","v":"car","c":"rules","src":"汽車筆試 #1042","q":"引擎機油除定期檢查外：","o":["應定期更換。","不必更換。","看機油廠牌而定"],"a":0,"e":"交通部官方標準答案為「應定期更換。」，建議搭配道路情境加深印象！"},{"id":"c_1043","v":"car","c":"rules","src":"汽車筆試 #1043","q":"添加機油時，應由何處加入：","o":["機油尺孔。","引擎上機油蓋口。","水箱蓋口"],"a":1,"e":"交通部官方標準答案為「引擎上機油蓋口。」，建議搭配道路情境加深印象！"},{"id":"c_1044","v":"car","c":"rules","src":"汽車筆試 #1044","q":"更換機油濾清器：","o":["看機油廠牌而更換。","不必更換。","按照汽車使用手冊規定更換"],"a":2,"e":"交通部官方標準答案為「按照汽車使用手冊規定更換」，建議搭配道路情境加深印象！"},{"id":"c_1046","v":"car","c":"rules","src":"汽車筆試 #1046","q":"汽車使用中電瓶水不足時，應加入：","o":["稀硫酸。","蒸餾水。","電水"],"a":1,"e":"交通部官方標準答案為「蒸餾水。」，建議搭配道路情境加深印象！"},{"id":"c_1047","v":"car","c":"rules","src":"汽車筆試 #1047","q":"檢查電瓶液面高低，並進行補充時：","o":["只要檢查一孔即可。","只要檢查二孔即可。","必須每一孔都檢查及補充"],"a":2,"e":"交通部官方標準答案為「必須每一孔都檢查及補充」，建議搭配道路情境加深印象！"},{"id":"c_1048","v":"car","c":"hazard","src":"汽車筆試 #1048","q":"夜間黑暗處，檢查電瓶液時，不可使用之照明工具：","o":["手電筒。","打火機。","車上電源工作燈"],"a":1,"e":"交通部官方標準答案為「打火機。」，建議搭配道路情境加深印象！"},{"id":"c_1049","v":"car","c":"rules","src":"汽車筆試 #1049","q":"電瓶樁頭塗上何物，可以防止腐蝕，並使導電良好：","o":["油漆。","黃油。","柏油"],"a":1,"e":"交通部官方標準答案為「黃油。」，建議搭配道路情境加深印象！"},{"id":"c_1050","v":"car","c":"rules","src":"汽車筆試 #1050","q":"故障車輛實施供電救援時，使用之跨接導線，應：","o":["較細。","較粗。","一般銅線。則通電良好"],"a":1,"e":"交通部官方標準答案為「較粗。」，建議搭配道路情境加深印象！"},{"id":"c_1051","v":"car","c":"rules","src":"汽車筆試 #1051","q":"起動馬達使用之電源係來自：","o":["發電機供給。","電瓶供給。","發電機和電瓶供給"],"a":1,"e":"交通部官方標準答案為「電瓶供給。」，建議搭配道路情境加深印象！"},{"id":"c_1052","v":"car","c":"rules","src":"汽車筆試 #1052","q":"車上安裝過多耗電電器裝置時：","o":["增加馬力。","易發生火燒車。","對引擎無任何影響"],"a":1,"e":"交通部官方標準答案為「易發生火燒車。」，建議搭配道路情境加深印象！"},{"id":"c_1053","v":"car","c":"rules","src":"汽車筆試 #1053","q":"引擎冷卻水內之防銹劑：","o":["須定期更換。","冷卻水有變混濁再更換。","永久不必更換"],"a":0,"e":"交通部官方標準答案為「須定期更換。」，建議搭配道路情境加深印象！"},{"id":"c_1054","v":"car","c":"rules","src":"汽車筆試 #1054","q":"冷卻水產生水垢，容易使引擎冷卻系統：","o":["循環不良。","溫度下降。","防止漏水"],"a":0,"e":"交通部官方標準答案為「循環不良。」，建議搭配道路情境加深印象！"},{"id":"c_1055","v":"car","c":"rules","src":"汽車筆試 #1055","q":"若冷卻水溫錶所顯示的溫度超出正常範圍，應：","o":["保持車速繼續行駛。","儘快將車輛安全的靠邊停駛。","降低車速繼續行駛"],"a":1,"e":"交通部官方標準答案為「儘快將車輛安全的靠邊停駛。」，建議搭配道路情境加深印象！"},{"id":"c_1056","v":"car","c":"rules","src":"汽車筆試 #1056","q":"引擎溫度錶指針偏向\"H\"處，表示溫度：","o":["正常。","過高。","過低"],"a":1,"e":"交通部官方標準答案為「過高。」，建議搭配道路情境加深印象！"},{"id":"c_1057","v":"car","c":"rules","src":"汽車筆試 #1057","q":"汽車方向盤間隙過大時，會產生：","o":["無法轉向。","轉向操作不穩。","不影響轉向"],"a":1,"e":"交通部官方標準答案為「轉向操作不穩。」，建議搭配道路情境加深印象！"},{"id":"c_1058","v":"car","c":"rules","src":"汽車筆試 #1058","q":"動力轉向裝置的主要優點，為：","o":["可改變減速比。","可增大轉向角度。","轉向時可減少駕駛人的操作力"],"a":2,"e":"交通部官方標準答案為「轉向時可減少駕駛人的操作力」，建議搭配道路情境加深印象！"},{"id":"c_1059","v":"car","c":"rules","src":"汽車筆試 #1059","q":"將點煙器完全推入，當加熱完成後會自動彈出，使用後將其歸回原位。行車中：","o":["應全神貫注駕駛，不得使用點煙器。","自認安全，即可使用點煙器。","抽菸提神，當然必須使用點煙器"],"a":0,"e":"交通部官方標準答案為「應全神貫注駕駛，不得使用點煙器。」，建議搭配道路情境加深印象！"},{"id":"c_1060","v":"car","c":"rules","src":"汽車筆試 #1060","q":"開車調整座椅之時機為：","o":["車輛行駛前。","車輛行駛中。","車輛行駛後"],"a":0,"e":"交通部官方標準答案為「車輛行駛前。」，建議搭配道路情境加深印象！"},{"id":"c_1061","v":"car","c":"rules","src":"汽車筆試 #1061","q":"駕駛座頭枕之高度，應如何調整才安全：","o":["調整在駕駛人頭頂以上。","調整在駕駛人肩膀以下。","調整頭枕中心點與駕駛人耳朶上緣同高"],"a":2,"e":"交通部官方標準答案為「調整頭枕中心點與駕駛人耳朶上緣同高」，建議搭配道路情境加深印象！"},{"id":"c_1062","v":"car","c":"rules","src":"汽車筆試 #1062","q":"後車門之兒童安全鎖，其作用是避免兒童於後座不小心開啟車門，致使發生危險。當兒童安全鎖置於關閉位置時：","o":["只能從車內開啟後車門。","只能從車外開啟後車門。","車內、車外都不能開啟後車門"],"a":1,"e":"交通部官方標準答案為「只能從車外開啟後車門。」，建議搭配道路情境加深印象！"},{"id":"c_1063","v":"car","c":"rules","src":"汽車筆試 #1063","q":"要開啟後行李箱，一般可使用車內行李箱蓋釋放按鈕來開啟，在何種時機下，開啟才安全：","o":["車輛停好後。","車輛停好，排檔桿置於停車檔後。","車輛停好，排檔桿置於停車檔，並拉起手煞車後"],"a":2,"e":"交通部官方標準答案為「車輛停好，排檔桿置於停車檔，並拉起手煞車後」，建議搭配道路情境加深印象！"},{"id":"c_1064","v":"car","c":"rules","src":"汽車筆試 #1064","q":"汽車裝置照後鏡及室內鏡，其功能為：","o":["幫助駕駛人增大兩側視野及掌握車身後方的路況。","方便駕駛人化妝用。","作為行車娛樂系統替代螢幕之用"],"a":0,"e":"交通部官方標準答案為「幫助駕駛人增大兩側視野及掌握車身後方的路況。」，建議搭配道路情境加深印象！"},{"id":"c_1065","v":"car","c":"rules","src":"汽車筆試 #1065","q":"汽油引擎正常之排氣顏色為：","o":["黑色。","藍白色。","無色"],"a":2,"e":"交通部官方標準答案為「無色」，建議搭配道路情境加深印象！"},{"id":"c_1066","v":"car","c":"rules","src":"汽車筆試 #1066","q":"汽油引擎排氣顏色為黑色，表示：","o":["燃燒完全。","燃燒不完全。","燃燒引擎機油"],"a":1,"e":"交通部官方標準答案為「燃燒不完全。」，建議搭配道路情境加深印象！"},{"id":"c_1067","v":"car","c":"rules","src":"汽車筆試 #1067","q":"自排車要發動引擎時，應將排檔桿放在：","o":["D。","R。","P。之位置上"],"a":2,"e":"交通部官方標準答案為「P。之位置上」，建議搭配道路情境加深印象！"},{"id":"c_1068","v":"car","c":"rules","src":"汽車筆試 #1068","q":"自排車要將排檔桿從「P」檔排到「R」檔或「D」檔時，須先：","o":["踩油門。","踩煞車。","直接排入"],"a":1,"e":"交通部官方標準答案為「踩煞車。」，建議搭配道路情境加深印象！"},{"id":"c_1069","v":"car","c":"hazard","src":"汽車筆試 #1069","q":"自排車輛停車，駕駛人離開座位前，除應將手煞車拉緊外，排檔桿位置應置於：","o":["Ｄ檔。","Ｒ檔。","Ｐ檔。以防止車輛滑動"],"a":2,"e":"交通部官方標準答案為「Ｐ檔。以防止車輛滑動」，建議搭配道路情境加深印象！"},{"id":"c_1070","v":"car","c":"hazard","src":"汽車筆試 #1070","q":"自排車多數為前輪驅動，拖吊時除先放手煞車外，然後用什麼方式拖吊，才不致造成變速機構損壞：","o":["前輪吊起，後輪著地，由前拖吊的方式。","後輪吊起，前輪著地，由後拖吊的方式。","四輪著地，由後拖吊的方式"],"a":0,"e":"交通部官方標準答案為「前輪吊起，後輪著地，由前拖吊的方式。」，建議搭配道路情境加深印象！"},{"id":"c_1071","v":"car","c":"rules","src":"汽車筆試 #1071","q":"駕車時由前進檔換入倒檔，或是由倒檔換入前進檔時：","o":["不一定要車輛完全停止後再操作。","一定要車輛完全停止後再操作。","停不停都不影響操作"],"a":1,"e":"交通部官方標準答案為「一定要車輛完全停止後再操作。」，建議搭配道路情境加深印象！"},{"id":"c_1072","v":"car","c":"rules","src":"汽車筆試 #1072","q":"檢查輪胎氣壓必須在：","o":["隨時均可。","開車後輪胎高於常溫時。","未開車前輪胎處於常溫時"],"a":2,"e":"交通部官方標準答案為「未開車前輪胎處於常溫時」，建議搭配道路情境加深印象！"},{"id":"c_1073","v":"car","c":"rules","src":"汽車筆試 #1073","q":"輪胎氣壓不足時，易造成：","o":["輪胎兩側磨損。","輪胎中央磨損。","轉向變輕"],"a":0,"e":"交通部官方標準答案為「輪胎兩側磨損。」，建議搭配道路情境加深印象！"},{"id":"c_1074","v":"car","c":"rules","src":"汽車筆試 #1074","q":"輪胎氣壓太低會造成：","o":["省油。","方向盤較輕。","方向盤變重及耗油"],"a":2,"e":"交通部官方標準答案為「方向盤變重及耗油」，建議搭配道路情境加深印象！"},{"id":"c_1075","v":"car","c":"rules","src":"汽車筆試 #1075","q":"汽車各個輪胎胎壓不同時，易造成：","o":["引擎爆震。","行駛偏向。","不影響"],"a":1,"e":"交通部官方標準答案為「行駛偏向。」，建議搭配道路情境加深印象！"},{"id":"c_1076","v":"car","c":"rules","src":"汽車筆試 #1076","q":"輪胎構造中，那一部份強度最弱：","o":["胎面。","胎邊(側面)。","胎唇"],"a":1,"e":"交通部官方標準答案為「胎邊(側面)。」，建議搭配道路情境加深印象！"},{"id":"c_1077","v":"car","c":"rules","src":"汽車筆試 #1077","q":"輪胎胎面中央的花紋有較嚴重摩耗，其原因為：","o":["輪胎氣壓過高。","輪胎氣壓過低。","負載過多"],"a":0,"e":"交通部官方標準答案為「輪胎氣壓過高。」，建議搭配道路情境加深印象！"},{"id":"c_1078","v":"car","c":"rules","src":"汽車筆試 #1078","q":"車胎過度的磨損：","o":["車輛行駛會更四平八穩。","會影響車輛的轉向及煞車距離。","只要不爆胎，就可繼續行駛"],"a":1,"e":"交通部官方標準答案為「會影響車輛的轉向及煞車距離。」，建議搭配道路情境加深印象！"},{"id":"c_1079","v":"car","c":"hazard","src":"汽車筆試 #1079","q":"連續使用煞車導致煞車鼓溫度升高後，煞車效果將：","o":["變大。","變小。","不變"],"a":1,"e":"交通部官方標準答案為「變小。」，建議搭配道路情境加深印象！"},{"id":"c_1080","v":"car","c":"hazard","src":"汽車筆試 #1080","q":"汽車連續下坡，長時間使用煞車時，煞車油油溫容易：","o":["升高。","不變。","降低。而影響行車安全"],"a":0,"e":"交通部官方標準答案為「升高。」，建議搭配道路情境加深印象！"},{"id":"c_1081","v":"car","c":"rules","src":"汽車筆試 #1081","q":"下長陡坡聞到有燒焦臭味，其原因可能是：","o":["排氣管過熱。","離合器打滑。","煞車使用過度"],"a":2,"e":"交通部官方標準答案為「煞車使用過度」，建議搭配道路情境加深印象！"},{"id":"c_1082","v":"car","c":"hazard","src":"汽車筆試 #1082","q":"使用煞車時，車頭向右偏或左偏，是因為：","o":["煞車油太多。","兩前輪可能有一輪煞車失常。","煞車油管內有空氣"],"a":1,"e":"交通部官方標準答案為「兩前輪可能有一輪煞車失常。」，建議搭配道路情境加深印象！"},{"id":"c_1083","v":"car","c":"hazard","src":"汽車筆試 #1083","q":"煞車踏板踩下時，感到軟軟的，可能原因是因為：","o":["油管阻塞。","煞車來令上有機油。","煞車油管內有空氣"],"a":2,"e":"交通部官方標準答案為「煞車油管內有空氣」，建議搭配道路情境加深印象！"},{"id":"c_1084","v":"car","c":"hazard","src":"汽車筆試 #1084","q":"緊踩煞車踏板不放，再發動引擎，此時若發現煞車踏板有下降約一吋，即表示：","o":["正常現象。","煞車漏油。","真空煞車輔助器故障"],"a":0,"e":"交通部官方標準答案為「正常現象。」，建議搭配道路情境加深印象！"},{"id":"c_1085","v":"car","c":"rules","src":"汽車筆試 #1085","q":"駕駛人開車時應攜帶之重要證件為：","o":["行車執照、駕駛執照及強制責任保險卡。","車輛故障標誌。","隨車維修工具"],"a":0,"e":"交通部官方標準答案為「行車執照、駕駛執照及強制責任保險卡。」，建議搭配道路情境加深印象！"},{"id":"c_1086","v":"car","c":"rules","src":"汽車筆試 #1086","q":"領有牌照之自用小客車，其出廠年份超過 10 年以上者，每年至少定期檢驗：","o":["2 次。","3 次。","4 次"],"a":0,"e":"交通部官方標準答案為「2 次。」，建議搭配道路情境加深印象！"},{"id":"c_1087","v":"car","c":"rules","src":"汽車筆試 #1087","q":"小型車輛全高不得超過車輛全寬之 1.5 倍，其最高不得超過：","o":["2.75 公尺。","2.85 公尺。","2.5 公尺"],"a":1,"e":"交通部官方標準答案為「2.85 公尺。」，建議搭配道路情境加深印象！"},{"id":"c_1088","v":"car","c":"rules","src":"汽車筆試 #1088","q":"汽車行駛高速公路或快速公路，其輪胎胎面不得磨損至中華民國國家標準 CNS 1431 汽車用外胎(輪胎)標準或 CNS 4959 卡客車用翻修輪胎標準所訂之","o":["任一胎面磨耗指示點。","任一點不足 1.5 公釐。","任一點不足 1 公釐"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：任一胎面磨耗指示點。。"},{"id":"c_1089","v":"car","c":"signs","src":"汽車筆試 #1089","q":"駕駛自小客車接近路口，號誌轉為紅燈，前方枕木紋行人穿越道上有行人正在通行。下列關於停車等候位置的敘述，何者最正確？","o":["只要車輛前輪未壓到第一條白色枕木紋標線即可。","車輛前緣應停在行人穿越道前方至少 3 公尺以上處，約相當於一個車道寬或四條枕木紋以上的距離。","將車輛停在行人穿越道的枕木紋標線之間等候，以便綠燈時能最快起步"],"a":1,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：車輛前緣應停在行人穿越道前方至少 3 公尺以上處，約相當於一個車道寬或四條枕木紋以上的距離。。"},{"id":"c_1090","v":"car","c":"signs","src":"汽車筆試 #1090","q":"駕車行經無號誌路口，發現前方設有枕木紋行人穿越道，行人正踏上穿越道準備過馬路。下列何種處置最為安全？","o":["行人剛踏上穿越道，尚未走到車輛行經的車道範圍，可維持原速通過。","輕按喇叭提醒行人注意後加速通過，以避免雙方在穿越道上交會。","立即減速，在行人穿越道前方保持至少 3 公尺(約四條枕木紋寬度)的距離停車，待行人完全通過後再起步"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：立即減速，在行人穿越道前方保持至少 3 公尺(約四條枕木紋寬度)的距離停車，待行人完全通過後再起步。"},{"id":"ch_危感-01","v":"car","c":"hazard","src":"汽車危感 #危感-01","q":"對向的車輛持續顯示方向燈並未減速接近路口，你應該？","o":["先減速，並確認安全後再行駛。","按鳴喇叭或變換燈光，提醒該車輛讓你先通過。","直行車優先，預判對方會讓我先行"],"a":0,"e":"交通部官方標準答案為「先減速，並確認安全後再行駛。」，建議搭配道路情境加深印象！"},{"id":"ch_危感-02","v":"car","c":"hazard","src":"汽車危感 #危感-02","q":"行經無號誌路口時，發現橫向有機車接近且未減速，你應該？","o":["加速通過避免與對方衝突。","直行車優先，應預判對方會讓我先行。","減速並預作停車之準備"],"a":2,"e":"交通部官方標準答案為「減速並預作停車之準備」，建議搭配道路情境加深印象！"},{"id":"ch_危感-03","v":"car","c":"hazard","src":"汽車危感 #危感-03","q":"從照後鏡中發現有車輛接近並顯示方向燈，你應該？","o":["加速駛離避免與對方衝突。","放開油門減速因應。","對方不一定會影響我，不必理會"],"a":1,"e":"交通部官方標準答案為「放開油門減速因應。」，建議搭配道路情境加深印象！"},{"id":"ch_危感-04","v":"car","c":"hazard","src":"汽車危感 #危感-04","q":"綠燈起步時，發現橫向的車輛似乎沒有減速跡象，並快速逼近路口，你應該？","o":["暫緩起步並煞停，確認該橫向車輛停下或通過後再行駛。","預判對方會於路口煞停，維持正常速度起步即可。","因為我是綠燈，應立即起步並按喇叭提醒對方停車"],"a":0,"e":"交通部官方標準答案為「暫緩起步並煞停，確認該橫向車輛停下或通過後再行駛。」，建議搭配道路情境加深印象！"},{"id":"ch_危感-06","v":"car","c":"hazard","src":"汽車危感 #危感-06","q":"右轉時，路口的行人穿越道上有行人通行，你應該？","o":["減速暫停讓行人先行。","保持速度，並在行人進入本車行駛路線前通過。","按鳴喇叭，提醒行人本車先行"],"a":0,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：減速暫停讓行人先行。。"},{"id":"ch_危感-07","v":"car","c":"hazard","src":"汽車危感 #危感-07","q":"路邊有行人可能會穿越道路，你應該？","o":["按鳴喇叭或變換燈光以警示行人。","保持速度，直接閃避。","預先減速，讓行人先通行"],"a":2,"e":"行人優先！遇行人穿越務必暫停禮讓（保持 3 公尺以上距離）。正解：預先減速，讓行人先通行。"},{"id":"ch_危感-08","v":"car","c":"hazard","src":"汽車危感 #危感-08","q":"行駛在高速公路上，右前方的車輛向左變換車道，你應該？","o":["先判斷安全距離是否足夠，並預先減速。","不須理會，對方會自行判斷與本車的安全距離。","按鳴喇叭或連續變換燈光，提醒對方你要先行"],"a":0,"e":"高快速公路車速快，保持安全車距（小型車為時速除以2公尺）並依標線行駛。正解：先判斷安全距離是否足夠，並預先減速。。"},{"id":"ch_危感-09","v":"car","c":"hazard","src":"汽車危感 #危感-09","q":"準備在路邊起駛時，你應該？","o":["利用照後鏡確認後方沒有來車。","顯示方向燈。","以上皆是。、"],"a":2,"e":"交通部官方標準答案為「以上皆是。、」，建議搭配道路情境加深印象！"},{"id":"ch_危感-10","v":"car","c":"hazard","src":"汽車危感 #危感-10","q":"準備在路邊左轉彎時，你應該？","o":["顯示方向燈","確認行人穿越道線上沒有行人","以上皆是"],"a":2,"e":"交通部官方標準答案為「以上皆是」，建議搭配道路情境加深印象！"}];

function resolveItemSVG(svgKey) {
  if (!svgKey) return "";
  const s = SIGNS_CATALOG.find(item => item.id === svgKey);
  if (s) return s.svg;
  const m = MARKINGS_CATALOG.find(item => item.id === svgKey);
  if (m) return m.svg;
  return "";
}

const OFFICIAL_EXAM_BANK = RAW_OFFICIAL_DATA.map(item => ({
  id: item.id,
  vehicle: item.v,
  category: item.c,
  sourceLabel: item.src,
  question: item.q,
  options: item.o,
  answer: item.a,
  explanation: item.e,
  svg: resolveItemSVG(item.svgKey)
}));

/* ============================================================================
   四、考照必背口訣懶人包 & 冒險關卡地圖資料
   ============================================================================ */

const MNEMONICS_CARDS = [
  {
    tag: "🛵 機車載物口訣",
    title: "高肩、寬 10、長 50、重 80/50",
    formula: "高度不超肩膀｜寬度不超把手外緣 10 公分｜伸出車尾自後輪軸起不超 50 公分（半公尺）",
    detail: "重型機車載重上限 80 公斤、普通輕型機車載重上限 50 公斤；附載乘客一律不可側坐！",
    searchKeyword: "附載"
  },
  {
    tag: "🚶‍♂️ 主動停讓行人",
    title: "距離 3 公尺 ＝ 4 條枕木紋",
    formula: "車輛前緣應距離行人行進方向至少 3 公尺以上暫停禮讓（約一個車道寬）",
    detail: "無論有無號誌、甚至遇行人違規穿越，駕駛人均應暫停禮讓行人優先通過；汽車轉彎務必擺頭避開 A 柱死角！",
    searchKeyword: "行人穿越道"
  },
  {
    tag: "🛣️ 高速公路安全車距",
    title: "小型車「時速 ÷ 2」｜大型車「時速 - 20」",
    formula: "時速 100 公里時：小型車保持 50 公尺以上｜大型車保持 80 公尺以上",
    detail: "遇濃霧、大雨、強風或夜間視線不良時，應再加倍拉長安全距離，並開啟頭燈與危險警告燈減速慢行。",
    searchKeyword: "安全距離"
  },
  {
    tag: "🚦 路口左轉與待轉區",
    title: "箭頭看方向｜圓綠禮讓轉｜紅燈禁入待轉區",
    formula: "直行箭頭亮起時：地面【有】左彎待轉區可往前待轉；【無】待轉區須停第一道停止線後",
    detail: "亮「圓形綠燈」可伺機禮讓對向直行車後左轉；紅燈時待轉區必須淨空，越線進入視同闖紅燈！",
    searchKeyword: "待轉"
  },
  {
    tag: "🚫 酒駕與連坐免罰年齡",
    title: "同車連坐免罰：未滿 18 歲或年滿 70 歲",
    formula: "酒駕除重罰與吊扣駕照外，該車牌照吊扣 2 年；同車乘客連坐罰鍰（未滿18、滿70或心智障礙除外）",
    detail: "曾因酒駕吊銷駕照重考者，須加裝「車輛點火自動鎖定裝置（酒精鎖）」滿 1 年始得駕駛。",
    searchKeyword: "酒精"
  },
  {
    tag: "🚗 115 年最新隔熱紙新制",
    title: "前擋風玻璃透過率 70% 以上",
    formula: "自 115 年 2 月 28 日起新登檢領照自用小客車黏貼隔熱紙，前擋可見光透過率須達 70% 以上",
    detail: "前側窗可見光透過率則應達 40% 以上（計程車後側窗亦須 40% 以上），確保夜間與雨天行車視線安全。",
    searchKeyword: "隔熱紙"
  }
];

const ADVENTURE_STAGES = [
  {
    id: "stage_1",
    num: "第 1 關",
    title: "🌱 新手上路基本功",
    desc: "裝備、載物與基本行車規定（10 題）",
    filterFn: (q) => q.category === "rules" && !q.question.includes("高速公路")
  },
  {
    id: "stage_2",
    num: "第 2 關",
    title: "🚦 號誌標線與路口停讓",
    desc: "標誌、標線、號誌與行人路權（10 題）",
    filterFn: (q) => q.category === "signs" || q.question.includes("行人")
  },
  {
    id: "stage_3",
    num: "第 3 關",
    title: "⚠️ 危險感知大考驗",
    desc: "防禦駕駛、死角與緊急應變（10 題）",
    filterFn: (q) => q.category === "hazard"
  },
  {
    id: "stage_4",
    num: "第 4 關",
    title: "🔢 數字法規大魔王",
    desc: "速限、車距、酒駕罰則與新制（10 題）",
    filterFn: (q) => /[0-9０-９]/.test(q.question + q.options.join(""))
  },
  {
    id: "stage_5",
    num: "第 5 關",
    title: "👑 正式模擬考 20 題",
    desc: "全題庫隨機抽 20 題，85% 過關！（20 題）",
    count: 20,
    filterFn: () => true
  }
];

const VISUAL_CHALLENGE_BANK = [
  {
    id: "vis_01", vehicles: ["scooter", "car"], visualType: "sign", title: "停車再開標誌",
    promptMeaning: "告示車輛行至交岔路口前必須「完全停止」，確認幹線道無來車安全後，方得再開。",
    tfStatement: "八角形紅底白字「停」標誌為「停車再開標誌」，車輛行至路口前必須完全停止確認安全後才可起步。",
    tfIsTrue: true, explanation: "依據設置規則第 58 條，八角形「停」標誌表示必須完全停止（車輪靜止）確認安全後方得再開。",
    lawRef: "設置規則第 58 條", svg: SIGNS_CATALOG.find(s => s.id === "sign_stop").svg
  },
  {
    id: "vis_02", vehicles: ["scooter", "car"], visualType: "sign", title: "讓路標誌",
    promptMeaning: "白底紅邊倒三角形，告示支線道車輛應減速慢行，禮讓幹線道車輛優先通行。",
    tfStatement: "白底紅邊倒三角形標誌代表「前方有陡坡」，提醒駕駛人注意煞車。",
    tfIsTrue: false, explanation: "白底紅邊倒三角形是全台唯一的「讓路標誌」，告示支線道車輛應減速禮讓幹線道車輛優先通行。",
    lawRef: "設置規則第 59 條", svg: SIGNS_CATALOG.find(s => s.id === "sign_yield").svg
  },
  {
    id: "vis_03", vehicles: ["scooter"], visualType: "sign", title: "機慢車兩段左轉標誌",
    promptMeaning: "告示普通重型機車、輕型機車及慢車行經該路口左轉時，應先靠右駛入待轉區兩段式左轉。",
    tfStatement: "看到此藍底圓形標誌時，普通重型機車左轉應先靠右行駛至待轉區停等。",
    tfIsTrue: true, explanation: "依據設置規則第 65 條，設有此標誌之路口，機慢車左轉應依兩段式左轉規定行駛。",
    lawRef: "設置規則第 65 條", svg: SIGNS_CATALOG.find(s => s.id === "sign_two_stage_left").svg
  },
  {
    id: "vis_04", vehicles: ["scooter", "car"], visualType: "sign", title: "禁止進入標誌",
    promptMeaning: "紅底白橫槓圓形標誌，告示任何車輛均禁止進入該路段。",
    tfStatement: "此標誌為「禁止進入標誌」，任何汽車、機車與自行車均不得駛入。",
    tfIsTrue: true, explanation: "紅底中間一道白色橫槓為「禁止進入標誌」，常見於單行道出口端，任何車輛均禁止進入。",
    lawRef: "設置規則第 60 條", svg: SIGNS_CATALOG.find(s => s.id === "sign_no_entry").svg
  },
  {
    id: "vis_05", vehicles: ["scooter", "car"], visualType: "sign", title: "禁止臨時停車標誌",
    promptMeaning: "藍底紅邊雙交叉斜線（✕），告示車輛嚴禁在該路段臨時停車及停車。",
    tfStatement: "此藍底紅叉標誌為「禁止停車標誌」，只要不熄火就可以在路邊臨停 3 分鐘。",
    tfIsTrue: false, explanation: "雙交叉斜線（✕）是「禁止臨時停車標誌」（對應路邊紅線），連臨停都不行；單斜線（／）才是「禁止停車標誌」。",
    lawRef: "設置規則第 80 條", svg: SIGNS_CATALOG.find(s => s.id === "sign_no_stopping").svg
  },
  {
    id: "vis_06", vehicles: ["scooter", "car"], visualType: "sign", title: "當心行人標誌",
    promptMeaning: "紅邊三角形內繪有行人圖案，警告駕駛人前方有行人穿越道或行人活動，應減速準備停讓。",
    tfStatement: "三角形紅邊標誌屬於「警告標誌」，此圖提醒駕駛人前方有行人穿越道或行人活動。",
    tfIsTrue: true, explanation: "紅邊正三角形為警告標誌，此標誌為「當心行人」，提醒駕駛人提前降速並注意停讓行人。",
    lawRef: "設置規則第 44 條", svg: SIGNS_CATALOG.find(s => s.id === "sign_pedestrian").svg
  },
  {
    id: "vis_07", vehicles: ["scooter", "car"], visualType: "marking", title: "雙黃實線（分向限制線）",
    promptMeaning: "用以劃分對向車道，雙向車輛均嚴禁超車、跨越或迴轉。",
    tfStatement: "雙黃實線用於分隔同向車道，只要打方向燈就可以變換車道。",
    tfIsTrue: false, explanation: "黃線用來分隔「對向」車流，雙黃實線更是雙向嚴禁超車、跨越或迴轉；分隔同向車道的實線是「雙白實線」。",
    lawRef: "設置規則第 165 條", svg: MARKINGS_CATALOG.find(m => m.id === "mark_double_yellow").svg
  },
  {
    id: "vis_08", vehicles: ["scooter", "car"], visualType: "signal", title: "閃光紅燈號誌",
    promptMeaning: "設於支線道，表示「停車再開」，車輛應先停止於交岔路口前，讓幹線道車優先通行後安全方得續行。",
    tfStatement: "深夜行經閃光紅燈路口時，只要左右看沒車，減速慢行直接通過即可，不需要完全停車。",
    tfIsTrue: false, explanation: "閃光紅燈代表「停車再開」，無論白天或深夜，車輛都必須在停止線前完全停下，確認幹線道無來車後才可通過。",
    lawRef: "設置規則第 211 條", svg: SIGNALS_CATALOG.find(s => s.id === "sig_flash_red").svg
  }
];

const BADGES_LIST = [
  { id: "badge_first_try", icon: "🌱", title: "重返駕訓班", desc: "完成第 1 局官方題庫闖關測驗，踏出複習第一步！" },
  { id: "badge_reader_20", icon: "📚", title: "刷題小書蟲", desc: "在「趣味讀題庫」累計記熟至少 20 道官方考題！" },
  { id: "badge_sharp_eye", icon: "👀", title: "鷹眼辨識王", desc: "在單局測驗中獲得 85%（含）以上的高正確率！" },
  { id: "badge_speedster", icon: "⚡", title: "閃電反應王", desc: "完成 1 次「60 秒限時挑戰」並答對至少 5 題！" },
  { id: "badge_fixer", icon: "🛠️", title: "錯題終結者", desc: "透過錯題複習功能重練並成功答對曾做錯的題目！" },
  { id: "badge_master_800", icon: "👑", title: "交通法規大師", desc: "累積交通安全學習積分達到 800 分以上！" }
];

/* ============================================================================
   五、慶祝粒子特效與 localStorage 狀態管理
   ============================================================================ */

function spawnCelebrationParticles(targetEl) {
  const layer = document.getElementById("celebrationLayer");
  if (!layer) return;

  const rect = targetEl
    ? targetEl.getBoundingClientRect()
    : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };

  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  const emojis = ["🍩", "⭐", "✨", "🎉", "🌟"];

  for (let i = 0; i < 14; i++) {
    const span = document.createElement("span");
    span.className = "confetti-particle";
    span.textContent = emojis[i % emojis.length];
    const angle = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.4;
    const dist = 70 + Math.random() * 110;
    const dx = Math.round(Math.cos(angle) * dist);
    const dy = Math.round(Math.sin(angle) * dist - 40);
    const rot = Math.round((Math.random() - 0.5) * 360);

    span.style.left = `${originX}px`;
    span.style.top = `${originY}px`;
    span.style.setProperty("--dx", `${dx}px`);
    span.style.setProperty("--dy", `${dy}px`);
    span.style.setProperty("--rot", `${rot}deg`);

    layer.appendChild(span);
    setTimeout(() => span.remove(), 1100);
  }
}

const STORAGE_KEY = "dont_forget_license_official_v7";

const DEFAULT_RECORDS = {
  totalScore: 0,
  completedQuizzes: 0,
  totalAnswered: 0,
  totalCorrect: 0,
  bestAccuracy: 0,
  timedBestCorrect: 0,
  fixedWrongCount: 0,
  wrongQuestionIds: [],
  masteredIds: [],
  starredIds: [],
  stageStars: {}
};

let userRecords = loadRecords();

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_RECORDS));
    return { ...JSON.parse(JSON.stringify(DEFAULT_RECORDS)), ...JSON.parse(raw) };
  } catch (err) {
    return JSON.parse(JSON.stringify(DEFAULT_RECORDS));
  }
}

function saveRecords() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(userRecords));
  } catch (err) {}
  syncAllDisplays();
}

function showToast(msg) {
  const el = document.getElementById("toastBox");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/* ============================================================================
   六、頁面導覽與全域同步
   ============================================================================ */

let signFilterCategory = "all";
let signSearchKeyword = "";
let markingFilterCategory = "all";
let selectedVehicleBank = "scooter";

let studyVehicle = "scooter";
let studyViewMode = "flashcard";
let studyTopic = "all";
let studyKeyword = "";
let studyIndex = 0;
let studyListPage = 1;
let studyBlindMode = false;
let revealedInBlind = new Set();

window.navigateTo = navigateTo;
function navigateTo(pageId) {
  if (gameSession.timerId && pageId !== "game") {
    clearInterval(gameSession.timerId);
    gameSession.timerId = null;
  }

  document.querySelectorAll(".page-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `page-${pageId}`);
  });
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === pageId);
  });

  const navLinks = document.getElementById("navLinks");
  if (navLinks) navLinks.classList.remove("open");

  window.scrollTo({ top: 0, behavior: "smooth" });
  syncAllDisplays();
}

function syncAllDisplays() {
  const navScore = document.getElementById("navScore");
  const gameBannerScore = document.getElementById("gameBannerScore");
  if (navScore) navScore.textContent = userRecords.totalScore;
  if (gameBannerScore) gameBannerScore.textContent = userRecords.totalScore;

  const scooterCount = OFFICIAL_EXAM_BANK.filter(q => q.vehicle === "scooter").length;
  const carCount = OFFICIAL_EXAM_BANK.filter(q => q.vehicle === "car").length;

  ["scooterBankCount", "studyScooterCount"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = scooterCount;
  });
  ["carBankCount", "studyCarCount"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = carCount;
  });
  const starredEl = document.getElementById("studyStarredCount");
  if (starredEl) starredEl.textContent = userRecords.starredIds.length;

  const studyMasteredBadge = document.getElementById("studyMasteredBadge");
  const studyTotalBadge = document.getElementById("studyTotalBadge");
  if (studyMasteredBadge) studyMasteredBadge.textContent = userRecords.masteredIds.length;
  if (studyTotalBadge) studyTotalBadge.textContent = OFFICIAL_EXAM_BANK.length;

  const homeTotalScore = document.getElementById("homeTotalScore");
  const homeMasteredCount = document.getElementById("homeMasteredCount");
  const homeAccuracy = document.getElementById("homeAccuracy");
  const homeWrongCount = document.getElementById("homeWrongCount");

  if (homeTotalScore) {
    homeTotalScore.textContent = `${userRecords.totalScore} 分`;
    homeMasteredCount.textContent = `${userRecords.masteredIds.length} / ${OFFICIAL_EXAM_BANK.length} 題`;
    homeWrongCount.textContent = `${userRecords.wrongQuestionIds.length} 題`;
    if (userRecords.totalAnswered === 0) {
      homeAccuracy.textContent = "尚未作答";
    } else {
      const rate = Math.round((userRecords.totalCorrect / userRecords.totalAnswered) * 100);
      homeAccuracy.textContent = `${rate}%（${userRecords.totalCorrect}/${userRecords.totalAnswered}題）`;
    }
  }

  renderSignsCatalog();
  renderMarkingsCatalog();
  renderSignalsCatalog();
  renderStudyPage();
  renderAdventureStages();
  renderRecordsPage();
}

/* ============================================================================
   七、趣味讀題庫渲染（3D 翻牌記憶卡 ＋ 速讀刷題清單 ＋ 必背口訣）
   ============================================================================ */

function getFilteredStudyQuestions() {
  let pool = OFFICIAL_EXAM_BANK;
  if (studyVehicle === "scooter") {
    pool = pool.filter(q => q.vehicle === "scooter");
  } else if (studyVehicle === "car") {
    pool = pool.filter(q => q.vehicle === "car");
  } else if (studyVehicle === "starred") {
    pool = pool.filter(q => userRecords.starredIds.includes(q.id));
  }

  if (studyTopic === "numbers") {
    pool = pool.filter(q => /[0-9０-９]/.test(q.question + q.options.join("")));
  } else if (studyTopic !== "all") {
    pool = pool.filter(q => q.category === studyTopic);
  }

  const kw = studyKeyword.trim().toLowerCase();
  if (kw) {
    pool = pool.filter(
      q =>
        q.question.toLowerCase().includes(kw) ||
        q.options.some(o => o.toLowerCase().includes(kw)) ||
        q.sourceLabel.toLowerCase().includes(kw)
    );
  }
  return pool;
}

function renderStudyPage() {
  const fcView = document.getElementById("studyFlashcardView");
  const listView = document.getElementById("studyListView");
  const mnView = document.getElementById("studyMnemonicsView");
  const filterBar = document.getElementById("studyFilterBar");
  if (!fcView) return;

  fcView.classList.toggle("hidden", studyViewMode !== "flashcard");
  listView.classList.toggle("hidden", studyViewMode !== "list");
  mnView.classList.toggle("hidden", studyViewMode !== "mnemonics");
  if (filterBar) filterBar.classList.toggle("hidden", studyViewMode === "mnemonics");

  if (studyViewMode === "mnemonics") {
    renderMnemonicsView();
    return;
  }

  const pool = getFilteredStudyQuestions();

  if (studyViewMode === "flashcard") {
    const cardBox = document.getElementById("flashcardBox");
    cardBox.classList.remove("is-flipped");

    if (pool.length === 0) {
      document.getElementById("fcIndexBadge").textContent = "0 / 0 題";
      document.getElementById("fcSourceBadge").textContent = "無符合題目";
      document.getElementById("fcFrontSvg").classList.add("hidden");
      document.getElementById("fcQuestionText").textContent =
        studyVehicle === "starred"
          ? "⭐ 你的必考收藏夾目前是空的！在題庫中點擊「加入必考收藏」就會出現在這裡喔！"
          : "找不到符合篩選條件的題目，請更換關鍵字或主題篩選。";
      document.getElementById("fcOptionsPreview").innerHTML = "";
      document.getElementById("fcAnswerTitle").textContent = "目前無題目";
      document.getElementById("fcTipText").textContent = "";
      return;
    }

    if (studyIndex >= pool.length) studyIndex = 0;
    if (studyIndex < 0) studyIndex = pool.length - 1;

    const q = pool[studyIndex];
    const isMastered = userRecords.masteredIds.includes(q.id);
    const isStarred = userRecords.starredIds.includes(q.id);

    document.getElementById("fcIndexBadge").textContent = `第 ${studyIndex + 1} / ${pool.length} 題${isMastered ? "（✅ 已記熟）" : ""}`;
    document.getElementById("fcSourceBadge").textContent = `${q.vehicle === "car" ? "🚗" : "🛵"} ${q.sourceLabel}`;

    const svgSlot = document.getElementById("fcFrontSvg");
    if (q.svg) {
      svgSlot.innerHTML = q.svg;
      svgSlot.classList.remove("hidden");
    } else {
      svgSlot.innerHTML = "";
      svgSlot.classList.add("hidden");
    }

    document.getElementById("fcQuestionText").textContent = q.question;
    document.getElementById("fcOptionsPreview").innerHTML = q.options
      .map((opt, idx) => `<span class="fc-opt-tag">(${idx + 1}) ${opt}</span>`)
      .join("");

    document.getElementById("fcAnswerTitle").textContent = `✔ 正解：(${q.answer + 1}) ${q.options[q.answer]}`;
    document.getElementById("fcTipText").textContent = `💡 ${q.explanation}`;

    const starBtn = document.getElementById("fcStarBtn");
    starBtn.textContent = isStarred ? "🌟 已在必考收藏" : "⭐ 加入必考收藏";
    const masterBtn = document.getElementById("fcMasterBtn");
    masterBtn.textContent = isMastered ? "✅ 已記熟（再次複習）" : "✅ 我記熟了！(+5分)";
  } else if (studyViewMode === "list") {
    const pageSize = 20;
    const totalPages = Math.max(1, Math.ceil(pool.length / pageSize));
    if (studyListPage > totalPages) studyListPage = totalPages;
    if (studyListPage < 1) studyListPage = 1;

    document.getElementById("listMatchCount").textContent = pool.length;
    document.getElementById("listPageIndicator").textContent = `第 ${studyListPage} / ${totalPages} 頁`;

    const slice = pool.slice((studyListPage - 1) * pageSize, studyListPage * pageSize);
    const container = document.getElementById("studyCardsContainer");

    if (slice.length === 0) {
      container.innerHTML = `<div class="card" style="text-align:center;">找不到符合條件的題目，請嘗試清除搜尋關鍵字。</div>`;
      return;
    }

    container.innerHTML = slice
      .map((q) => {
        const isMastered = userRecords.masteredIds.includes(q.id);
        const isStarred = userRecords.starredIds.includes(q.id);
        const isRevealed = !studyBlindMode || revealedInBlind.has(q.id);

        return `
          <div class="study-row-card ${isMastered ? "is-mastered" : ""}">
            <div class="study-row-top">
              <div>
                <span class="vehicle-pill-tag ${q.vehicle === "car" ? "tag-pink" : "tag-yellow"}">${q.vehicle === "car" ? "🚗 汽車" : "🛵 機車"}</span>
                <span class="q-source-chip" style="margin-bottom:0;">${q.sourceLabel}</span>
                ${isMastered ? `<span class="cat-badge" style="background:#86EFAC;">✅ 已記熟</span>` : ""}
              </div>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-pink" data-toggle-star="${q.id}">${isStarred ? "🌟 已收藏" : "⭐ 收藏"}</button>
                <button type="button" class="btn btn-sm btn-green-solid" data-toggle-master="${q.id}">${isMastered ? "取消記熟" : "✅ 記熟"}</button>
              </div>
            </div>
            <div class="study-row-q">${q.question}</div>
            ${
              isRevealed
                ? `<div class="study-row-opts">
                    ${q.options
                      .map(
                        (opt, idx) =>
                          `<span class="study-opt-chip ${idx === q.answer ? "is-right-ans" : ""}">(${idx + 1}) ${opt} ${idx === q.answer ? "✔" : ""}</span>`
                      )
                      .join("")}
                  </div>
                  <div class="muted-text" style="font-size:0.86rem;">💡 ${q.explanation}</div>`
                : `<button type="button" class="blind-cover-btn" data-reveal-id="${q.id}">👀 答案已遮住，點擊偷看正解與解析！</button>`
            }
          </div>
        `;
      })
      .join("");

    container.querySelectorAll("[data-reveal-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        revealedInBlind.add(btn.dataset.revealId);
        renderStudyPage();
      });
    });

    container.querySelectorAll("[data-toggle-star]").forEach((btn) => {
      btn.addEventListener("click", () => toggleStarQuestion(btn.dataset.toggleStar));
    });

    container.querySelectorAll("[data-toggle-master]").forEach((btn) => {
      btn.addEventListener("click", () => toggleMasterQuestion(btn.dataset.toggleMaster, btn));
    });
  }
}

function renderMnemonicsView() {
  const grid = document.getElementById("mnemonicsGrid");
  if (!grid) return;

  grid.innerHTML = MNEMONICS_CARDS.map(
    (m) => `
    <article class="mnemonic-card">
      <span class="hero-badge" style="margin-bottom:4px;">${m.tag}</span>
      <h3 style="font-size:1.22rem; font-weight:900;">${m.title}</h3>
      <div class="mnemonic-formula">📌 ${m.formula}</div>
      <p class="muted-text">${m.detail}</p>
      <button type="button" class="btn btn-sm btn-yellow" data-jump-keyword="${m.searchKeyword}">🔍 立即刷相關官方考題 →</button>
    </article>
  `
  ).join("");

  grid.querySelectorAll("[data-jump-keyword]").forEach((btn) => {
    btn.addEventListener("click", () => {
      studyVehicle = "all";
      studyTopic = "all";
      studyKeyword = btn.dataset.jumpKeyword;
      studyViewMode = "list";
      studyListPage = 1;
      const input = document.getElementById("studySearchInput");
      if (input) input.value = studyKeyword;
      document.querySelectorAll("#studyViewModePills .pill-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.smode === "list");
      });
      renderStudyPage();
      showToast(`🔍 已為你篩選出「${studyKeyword}」相關官方考題！`);
    });
  });
}

function toggleStarQuestion(id) {
  if (userRecords.starredIds.includes(id)) {
    userRecords.starredIds = userRecords.starredIds.filter(x => x !== id);
    showToast("已從必考收藏夾移除");
  } else {
    userRecords.starredIds.push(id);
    showToast("⭐ 已加入必考收藏夾！");
  }
  saveRecords();
}

function toggleMasterQuestion(id, btnEl) {
  if (userRecords.masteredIds.includes(id)) {
    userRecords.masteredIds = userRecords.masteredIds.filter(x => x !== id);
    showToast("已取消記熟標記");
  } else {
    userRecords.masteredIds.push(id);
    userRecords.totalScore += 5;
    spawnCelebrationParticles(btnEl);
    showToast("✅ 記熟這題了！獎勵 +5 甜甜圈積分！");
  }
  saveRecords();
}

/* ============================================================================
   八、三大圖鑑渲染與兩個獨立左轉教學模擬器
   ============================================================================ */

function renderSignsCatalog() {
  const grid = document.getElementById("signsCatalogGrid");
  const totalBadge = document.getElementById("totalSignsBadge");
  if (!grid) return;

  if (totalBadge) totalBadge.textContent = SIGNS_CATALOG.length;

  const kw = signSearchKeyword.trim().toLowerCase();
  const filtered = SIGNS_CATALOG.filter((item) => {
    const matchCat = signFilterCategory === "all" || item.category === signFilterCategory;
    const matchKw =
      !kw ||
      item.name.toLowerCase().includes(kw) ||
      item.meaning.toLowerCase().includes(kw) ||
      item.usage.toLowerCase().includes(kw) ||
      item.categoryName.toLowerCase().includes(kw);
    return matchCat && matchKw;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="card" style="grid-column:1/-1; text-align:center;">找不到符合「${signSearchKeyword}」的交通標誌，請嘗試其他關鍵字或切換分類。</div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      (sign) => `
      <article class="sign-item-card" data-detail-type="sign" data-item-id="${sign.id}" role="button" tabindex="0">
        <div class="sign-card-top">
          <span class="cat-badge cat-${sign.category}">${sign.categoryName}</span>
          <span class="muted-text" style="font-size:0.8rem; font-weight:800;">點擊看詳解 🔍</span>
        </div>
        <div class="sign-svg-box">${sign.svg}</div>
        <h3>${sign.name}</h3>
        <p class="sign-meaning-preview">${sign.meaning}</p>
        <div class="sign-usage-box">💡 用途：${sign.usage}</div>
      </article>
    `
    )
    .join("");

  grid.querySelectorAll(".sign-item-card").forEach((card) => {
    const openFn = () => openItemDetailModal("sign", card.dataset.itemId);
    card.addEventListener("click", openFn);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openFn();
      }
    });
  });
}

function renderMarkingsCatalog() {
  const grid = document.getElementById("markingsGrid");
  const totalBadge = document.getElementById("totalMarkingsBadge");
  if (!grid) return;

  if (totalBadge) totalBadge.textContent = MARKINGS_CATALOG.length;

  const list =
    markingFilterCategory === "all"
      ? MARKINGS_CATALOG
      : MARKINGS_CATALOG.filter((m) => m.category === markingFilterCategory);

  grid.innerHTML = list
    .map(
      (m) => `
      <article class="marking-card">
        <div class="marking-visual">${m.svg}</div>
        <div class="marking-body">
          <h3>${m.name}</h3>
          <p class="muted-text">${m.meaning}</p>
          <div class="marking-rule-pill">📌 ${m.rule}（${m.lawRef}）</div>
        </div>
      </article>
    `
    )
    .join("");
}

function renderSignalsCatalog() {
  const grid = document.getElementById("signalsGrid");
  if (!grid) return;

  grid.innerHTML = SIGNALS_CATALOG.map(
    (sig) => `
    <article class="card signal-card">
      <div class="signal-icon-box">${sig.svg}</div>
      <div class="signal-info">
        <h3>${sig.name}</h3>
        <p>${sig.meaning}</p>
        <div class="marking-rule-pill">⚠️ ${sig.rule}（${sig.lawRef}）</div>
      </div>
    </article>
  `
  ).join("");
}

function updateSignalSimulator(simKey) {
  const target = SIGNALS_CATALOG.find((s) => s.simKey === simKey) || SIGNALS_CATALOG[0];
  const nameEl = document.getElementById("simSignalName");
  const ruleEl = document.getElementById("simSignalRule");
  const lawEl = document.getElementById("simSignalLaw");
  const stageEl = document.getElementById("simVisualStage");
  if (!nameEl || !stageEl) return;

  nameEl.textContent = target.name;
  ruleEl.textContent = `${target.meaning} ${target.rule}`;
  lawEl.textContent = `法規依據：《道路交通標誌標線號誌設置規則》${target.lawRef}`;
  stageEl.innerHTML = `<div style="width:130px; height:175px; display:grid; place-items:center;">${target.svg}</div>`;

  document.querySelectorAll("#simButtonGroup button").forEach((btn) => {
    const isSelected = btn.dataset.sim === simKey;
    btn.classList.toggle("btn-yellow", isSelected);
    btn.classList.toggle("btn-blue", !isSelected);
  });
}

function updateLeftTurnSignalSim(key) {
  const data = LEFT_TURN_SIGNAL_SCENARIOS[key] || LEFT_TURN_SIGNAL_SCENARIOS.arrow_left_go;
  const stage = document.getElementById("ltSignalVisualStage");
  const box = document.getElementById("ltSignalExplainBox");
  if (!stage || !box) return;

  stage.innerHTML = data.svg;
  box.innerHTML = `
    <h3>${data.title}</h3>
    <p>${data.detail}</p>
    <div class="lt-rule-tag">📘 ${data.lawTag}</div>
  `;

  document.querySelectorAll("#ltSignalBtns button").forEach((btn) => {
    const isSel = btn.dataset.ltsig === key;
    btn.classList.toggle("btn-yellow", isSel);
    btn.classList.toggle("btn-blue", !isSel);
  });
}

function updateLeftTurnBoxSim(key) {
  const data = LEFT_TURN_WAITING_SCENARIOS[key] || LEFT_TURN_WAITING_SCENARIOS.has_box_advance;
  const stage = document.getElementById("ltBoxVisualStage");
  const box = document.getElementById("ltBoxExplainBox");
  if (!stage || !box) return;

  stage.innerHTML = data.svg;
  box.innerHTML = `
    <h3>${data.title}</h3>
    <p>${data.detail}</p>
    <div class="lt-rule-tag">📘 ${data.lawTag}</div>
  `;

  document.querySelectorAll("#ltBoxBtns button").forEach((btn) => {
    const isSel = btn.dataset.ltbox === key;
    btn.classList.toggle("btn-yellow", isSel);
    btn.classList.toggle("btn-blue", !isSel);
  });
}

function openItemDetailModal(type, id) {
  const item = SIGNS_CATALOG.find((s) => s.id === id);
  if (!item) return;

  const modal = document.getElementById("detailModal");
  const content = document.getElementById("detailModalContent");
  content.innerHTML = `
    <div class="modal-head">
      <div class="modal-svg-large">${item.svg}</div>
      <div>
        <span class="cat-badge cat-${item.category}">${item.categoryName}</span>
        <h3 id="modalItemTitle" style="font-size:1.38rem; font-weight:900; margin-top:6px;">${item.name}</h3>
        <span class="muted-text" style="font-size:0.86rem; font-weight:800;">交通部${item.lawRef}</span>
      </div>
    </div>
    <div class="modal-info-block">
      <h4>📖 標誌代表意思</h4>
      <p>${item.meaning}</p>
    </div>
    <div class="modal-info-block">
      <h4>🚗 實際用途與駕駛注意事項</h4>
      <p>${item.usage}</p>
    </div>
  `;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

/* ============================================================================
   九、互動闖關遊戲引擎（主題關卡大冒險 ＋ 四大自由模式）
   ============================================================================ */

function renderAdventureStages() {
  const grid = document.getElementById("adventureStagesGrid");
  if (!grid) return;

  grid.innerHTML = ADVENTURE_STAGES.map((st) => {
    const key = `${selectedVehicleBank}_${st.id}`;
    const stars = userRecords.stageStars[key] || 0;
    const starText = stars === 3 ? "⭐⭐⭐" : stars === 2 ? "⭐⭐☆" : stars === 1 ? "⭐☆☆" : "☆☆☆";

    return `
      <div class="stage-node-card ${stars >= 2 ? "stage-cleared" : ""}">
        <span class="mode-badge" style="margin-bottom:2px;">${st.num}</span>
        <div class="stage-stars">${starText}</div>
        <h4 style="font-size:1.05rem; font-weight:900;">${st.title}</h4>
        <p class="muted-text" style="font-size:0.82rem;">${st.desc}</p>
        <button type="button" class="btn btn-sm ${stars >= 2 ? "btn-green-solid" : "btn-yellow"} btn-block" data-stage-id="${st.id}">
          ${stars >= 2 ? "🔄 再次挑戰" : "🚀 開始挑戰"}
        </button>
      </div>
    `;
  }).join("");

  grid.querySelectorAll("[data-stage-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const st = ADVENTURE_STAGES.find(s => s.id === btn.dataset.stageId);
      if (!st) return;
      const pool = OFFICIAL_EXAM_BANK.filter(q => q.vehicle === selectedVehicleBank && st.filterFn(q));
      const count = st.count || 10;
      const picked = shuffleList(pool).slice(0, Math.min(count, pool.length));
      startGameMode("stage_adventure", picked, st.id, `${st.num}：${st.title}`);
    });
  });
}

let gameSession = {
  mode: "official_exam",
  vehicle: "scooter",
  stageId: null,
  customLabel: null,
  questions: [],
  index: 0,
  score: 0,
  correctCount: 0,
  answeredCount: 0,
  combo: 0,
  sessionWrongIds: [],
  locked: false,
  timerId: null,
  timeLeft: 60
};

function shuffleList(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startGameMode(mode, customQuestionList = null, stageId = null, customLabel = null) {
  if (gameSession.timerId) {
    clearInterval(gameSession.timerId);
    gameSession.timerId = null;
  }

  const vehicle = selectedVehicleBank;
  const selectedTopic = document.getElementById("gameTopicSelect")?.value || "all";
  const desiredCount = parseInt(document.getElementById("gameQuestionCountSelect")?.value || "10", 10);

  let questionList = [];

  if (customQuestionList) {
    questionList = [...customQuestionList];
  } else if (mode === "meaning_to_pic" || mode === "true_false") {
    let vPool = VISUAL_CHALLENGE_BANK.filter(v => v.vehicles.includes(vehicle));
    if (vPool.length < 4) vPool = [...VISUAL_CHALLENGE_BANK];
    questionList = shuffleList(vPool).slice(0, Math.min(desiredCount, vPool.length));
  } else {
    let pool = OFFICIAL_EXAM_BANK.filter(q => q.vehicle === vehicle);
    if (selectedTopic !== "all") {
      const topicFiltered = pool.filter(q => q.category === selectedTopic);
      if (topicFiltered.length > 0) pool = topicFiltered;
    }
    questionList =
      mode === "timed"
        ? shuffleList([...pool, ...shuffleList(pool)])
        : shuffleList(pool).slice(0, Math.min(desiredCount, pool.length));
  }

  gameSession = {
    mode,
    vehicle,
    stageId,
    customLabel,
    questions: questionList,
    index: 0,
    score: 0,
    correctCount: 0,
    answeredCount: 0,
    combo: 0,
    sessionWrongIds: [],
    locked: false,
    timerId: null,
    timeLeft: 60
  };

  const modeNames = {
    official_exam: "模式 A：交通部筆試模擬",
    meaning_to_pic: "模式 B：看意思找圖示",
    true_false: "模式 C：真假辨識挑戰",
    timed: "模式 D：60 秒限時挑戰",
    wrong_review: "📝 官方錯題專項重練"
  };

  document.getElementById("hudVehicleLabel").textContent = vehicle === "car" ? "🚗 汽車正式題庫" : "🛵 機車正式題庫";
  document.getElementById("hudModeLabel").textContent = customLabel || modeNames[mode] || "互動闖關";
  document.getElementById("hudSessionScore").textContent = "0";

  const timerBox = document.getElementById("hudTimerBox");
  if (mode === "timed") {
    timerBox.classList.remove("hidden");
    document.getElementById("hudTimeLeft").textContent = "60";
    gameSession.timerId = setInterval(() => {
      gameSession.timeLeft -= 1;
      document.getElementById("hudTimeLeft").textContent = String(gameSession.timeLeft);
      if (gameSession.timeLeft <= 0) {
        clearInterval(gameSession.timerId);
        gameSession.timerId = null;
        showToast("⏰ 時間到！正在結算你的挑戰成績...");
        finishGameSession();
      }
    }, 1000);
  } else {
    timerBox.classList.add("hidden");
  }

  document.getElementById("gameMenuArea").classList.add("hidden");
  document.getElementById("gameSummaryArea").classList.add("hidden");
  document.getElementById("gamePlayArea").classList.remove("hidden");

  renderCurrentGameQuestion();
}

function renderCurrentGameQuestion() {
  if (gameSession.index >= gameSession.questions.length) {
    if (gameSession.mode === "timed") {
      const more = OFFICIAL_EXAM_BANK.filter(q => q.vehicle === gameSession.vehicle);
      gameSession.questions.push(...shuffleList(more));
    } else {
      finishGameSession();
      return;
    }
  }

  gameSession.locked = false;
  const q = gameSession.questions[gameSession.index];
  const renderArea = document.getElementById("questionRenderArea");
  const fbArea = document.getElementById("answerFeedbackArea");
  fbArea.classList.add("hidden");
  fbArea.classList.remove("fb-pass", "fb-fail");

  if (gameSession.mode === "timed") {
    document.getElementById("hudProgressText").textContent = `已作答 ${gameSession.answeredCount} 題（連對 ${gameSession.combo} 題）`;
    document.getElementById("gameProgressBar").style.width = `${Math.max(0, (gameSession.timeLeft / 60) * 100)}%`;
  } else {
    const total = gameSession.questions.length;
    const current = gameSession.index + 1;
    document.getElementById("hudProgressText").textContent = `第 ${current} / ${total} 題`;
    document.getElementById("gameProgressBar").style.width = `${Math.round((current / total) * 100)}%`;
  }

  if (gameSession.mode === "meaning_to_pic") {
    const distractors = shuffleList(VISUAL_CHALLENGE_BANK.filter(item => item.id !== q.id)).slice(0, 3);
    const picChoices = shuffleList([
      { item: q, isCorrect: true },
      ...distractors.map(d => ({ item: d, isCorrect: false }))
    ]);

    renderArea.innerHTML = `
      <div class="tf-statement-box">
        <span class="muted-text" style="display:block; font-size:0.86rem; font-weight:800; margin-bottom:4px;">請根據下列交通規則找出對應的標準圖示：</span>
        「${q.promptMeaning}」
      </div>
      <div class="pic-options-grid">
        ${picChoices
          .map(
            (pc, idx) => `
          <button type="button" class="pic-choice-btn" data-correct="${pc.isCorrect}" aria-label="圖片選項 ${idx + 1}">
            <div class="pic-choice-svg">${pc.item.svg}</div>
            <span style="font-size:0.86rem; font-weight:900;">選項 (${idx + 1})</span>
          </button>
        `
          )
          .join("")}
      </div>
    `;

    renderArea.querySelectorAll(".pic-choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const isCorrect = btn.dataset.correct === "true";
        renderArea.querySelectorAll(".pic-choice-btn").forEach((b) => {
          b.disabled = true;
          if (b.dataset.correct === "true") b.classList.add("is-correct");
          else if (b === btn && !isCorrect) b.classList.add("is-wrong");
        });
        submitGameAnswer(q, isCorrect, q.title, q.lawRef, btn);
      });
    });
  } else if (gameSession.mode === "true_false") {
    const visualClass =
      q.visualType === "marking" ? "q-visual-center is-marking" : q.visualType === "signal" ? "q-visual-center is-signal" : "q-visual-center";

    renderArea.innerHTML = `
      <div class="${visualClass}">${q.svg}</div>
      <div class="tf-statement-box">
        <span class="muted-text" style="display:block; font-size:0.86rem; font-weight:800; margin-bottom:4px;">請判斷圖示與下列法規說明是否相符：</span>
        「${q.tfStatement}」
      </div>
      <div class="tf-buttons-row">
        <button type="button" class="btn btn-yellow tf-btn" data-tf="true">⭕ 正確（完全相符）</button>
        <button type="button" class="btn btn-danger tf-btn" data-tf="false">❌ 錯誤（說明有誤）</button>
      </div>
    `;

    renderArea.querySelectorAll(".tf-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const userSaidTrue = btn.dataset.tf === "true";
        const isCorrect = userSaidTrue === q.tfIsTrue;
        renderArea.querySelectorAll(".tf-btn").forEach((b) => {
          b.disabled = true;
          const btnVal = b.dataset.tf === "true";
          if (btnVal === q.tfIsTrue) {
            b.style.background = "var(--grass-green)";
            b.style.color = "var(--ink)";
          } else if (b === btn && !isCorrect) {
            b.style.background = "var(--alert-red)";
            b.style.color = "#fff";
          }
        });
        submitGameAnswer(q, isCorrect, q.title, q.lawRef, btn);
      });
    });
  } else {
    const hasSvg = Boolean(q.svg);
    const isMarkingSvg = q.svg && q.svg.includes('viewBox="0 0 280 120"');
    const isSignalSvg = q.svg && (q.svg.includes('viewBox="0 0 70 110"') || q.svg.includes('viewBox="0 0 110 70"'));
    const visualClass = isMarkingSvg
      ? "q-visual-center is-marking"
      : isSignalSvg
      ? "q-visual-center is-signal"
      : "q-visual-center";

    renderArea.innerHTML = `
      <div><span class="q-source-chip">📋 ${q.sourceLabel || "交通部官方題庫"}</span></div>
      ${hasSvg ? `<div class="${visualClass}">${q.svg}</div>` : ""}
      <h3 class="q-prompt-title">${q.question}</h3>
      <div class="official-options-list">
        ${q.options
          .map(
            (optText, idx) => `
          <button type="button" class="opt-choice-btn" data-opt-idx="${idx}">
            <span class="opt-key">(${idx + 1})</span>
            <span>${optText}</span>
          </button>
        `
          )
          .join("")}
      </div>
    `;

    renderArea.querySelectorAll(".opt-choice-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosenIdx = parseInt(btn.dataset.optIdx, 10);
        const isCorrect = chosenIdx === q.answer;
        renderArea.querySelectorAll(".opt-choice-btn").forEach((b, idx) => {
          b.disabled = true;
          if (idx === q.answer) b.classList.add("is-correct");
          else if (idx === chosenIdx && !isCorrect) b.classList.add("is-wrong");
        });
        const rightAnswerLabel = `(${q.answer + 1}) ${q.options[q.answer]}`;
        submitGameAnswer(q, isCorrect, rightAnswerLabel, q.sourceLabel || "交通部公路局官方題庫", btn);
      });
    });
  }
}

function submitGameAnswer(q, isCorrect, correctAnswerText, lawSourceText, clickedBtnEl) {
  if (gameSession.locked) return;
  gameSession.locked = true;
  gameSession.answeredCount += 1;

  const fbArea = document.getElementById("answerFeedbackArea");
  const headline = document.getElementById("fbResultHeadline");
  const deltaEl = document.getElementById("fbPointDelta");
  const expText = document.getElementById("fbExplanationText");
  const lawEl = document.getElementById("fbLawCitation");
  const nextBtn = document.getElementById("nextGameQuestionBtn");

  fbArea.classList.remove("hidden", "fb-pass", "fb-fail");

  if (isCorrect) {
    gameSession.correctCount += 1;
    gameSession.combo += 1;
    const bonus = gameSession.combo >= 3 ? 5 : 0;
    const gained = 15 + bonus;
    gameSession.score += gained;

    if (userRecords.wrongQuestionIds.includes(q.id)) {
      userRecords.wrongQuestionIds = userRecords.wrongQuestionIds.filter((id) => id !== q.id);
      userRecords.fixedWrongCount += 1;
    }
    if (OFFICIAL_EXAM_BANK.some(item => item.id === q.id) && !userRecords.masteredIds.includes(q.id)) {
      userRecords.masteredIds.push(q.id);
    }

    fbArea.classList.add("fb-pass");
    headline.textContent = bonus > 0 ? `🔥 Woo-hoo! 連續答對 ${gameSession.combo} 題！` : "✅ Woo-hoo! 答對了！完全正確！";
    deltaEl.textContent = `+${gained} 分`;
    spawnCelebrationParticles(clickedBtnEl);
  } else {
    gameSession.combo = 0;
    if (!gameSession.sessionWrongIds.includes(q.id)) {
      gameSession.sessionWrongIds.push(q.id);
    }
    if (OFFICIAL_EXAM_BANK.some(item => item.id === q.id) && !userRecords.wrongQuestionIds.includes(q.id)) {
      userRecords.wrongQuestionIds.push(q.id);
    }

    fbArea.classList.add("fb-fail");
    headline.textContent = `❌ D'oh! 答錯囉！正確答案：${correctAnswerText}`;
    deltaEl.textContent = "+0 分（已加入錯題本）";
  }

  document.getElementById("hudSessionScore").textContent = String(gameSession.score);
  expText.textContent = q.explanation;
  lawEl.textContent = `出處依據：${lawSourceText}`;

  const isLastNormal = gameSession.mode !== "timed" && gameSession.index >= gameSession.questions.length - 1;
  nextBtn.textContent = isLastNormal ? "查看本局成績結算 🏆" : "下一題 →";

  fbArea.classList.remove("hidden");
  saveRecords();
}

function finishGameSession() {
  if (gameSession.timerId) {
    clearInterval(gameSession.timerId);
    gameSession.timerId = null;
  }

  const answered = gameSession.answeredCount;
  const correct = gameSession.correctCount;
  const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;

  if (answered > 0) {
    userRecords.completedQuizzes += 1;
    userRecords.totalAnswered += answered;
    userRecords.totalCorrect += correct;
    userRecords.totalScore += gameSession.score;
    if (accuracy > userRecords.bestAccuracy) {
      userRecords.bestAccuracy = accuracy;
    }
    if (gameSession.mode === "timed" && correct > userRecords.timedBestCorrect) {
      userRecords.timedBestCorrect = correct;
    }
    if (gameSession.stageId) {
      const earnedStars = accuracy >= 85 ? 3 : accuracy >= 70 ? 2 : accuracy >= 50 ? 1 : 0;
      const key = `${gameSession.vehicle}_${gameSession.stageId}`;
      const prev = userRecords.stageStars[key] || 0;
      if (earnedStars > prev) userRecords.stageStars[key] = earnedStars;
    }
  }
  saveRecords();

  document.getElementById("gamePlayArea").classList.add("hidden");
  const summaryCard = document.getElementById("gameSummaryArea");
  summaryCard.classList.remove("hidden");

  document.getElementById("sumCorrect").textContent = `${correct} / ${answered} 題`;
  document.getElementById("sumAccuracy").textContent = `${accuracy}%`;
  document.getElementById("sumPoints").textContent = `+${gameSession.score} 分`;

  const emojiEl = document.getElementById("summaryEmoji");
  const titleEl = document.getElementById("summaryTitle");
  const subEl = document.getElementById("summarySubtitle");

  if (accuracy >= 85) {
    emojiEl.textContent = "🏆";
    titleEl.textContent = "Woo-hoo! ⭐⭐⭐ 三星考照達人！";
    subEl.textContent = "已超越交通部筆試 85 分及格門檻，上路安全百分百！";
    spawnCelebrationParticles(summaryCard);
  } else if (accuracy >= 60) {
    emojiEl.textContent = "🍩";
    titleEl.textContent = "表現不錯！獎勵一顆粉紅甜甜圈！";
    subEl.textContent = "答錯的題目已自動收錄至「錯題本」，隨時可以針對弱點複習。";
    spawnCelebrationParticles(summaryCard);
  } else {
    emojiEl.textContent = "📘";
    titleEl.textContent = "D'oh! 距離 85 分及格還差一點！";
    subEl.textContent = "建議先逛逛「趣味讀題庫」翻牌速記口訣，再回來挑戰一次！";
  }

  const practiceWrongBtn = document.getElementById("practiceWrongNowBtn");
  const wrongOfficialInSession = OFFICIAL_EXAM_BANK.filter(q => gameSession.sessionWrongIds.includes(q.id));
  if (wrongOfficialInSession.length > 0) {
    practiceWrongBtn.classList.remove("hidden");
    practiceWrongBtn.textContent = `📝 立即重練本局錯題（${wrongOfficialInSession.length} 題）`;
  } else {
    practiceWrongBtn.classList.add("hidden");
  }
}

/* ============================================================================
   十、學習紀錄與成就頁面渲染
   ============================================================================ */

function getUnlockedBadgesSet() {
  const set = new Set();
  if (userRecords.completedQuizzes >= 1) set.add("badge_first_try");
  if (userRecords.masteredIds.length >= 20) set.add("badge_reader_20");
  if (userRecords.bestAccuracy >= 85) set.add("badge_sharp_eye");
  if (userRecords.timedBestCorrect >= 5) set.add("badge_speedster");
  if (userRecords.fixedWrongCount >= 1) set.add("badge_fixer");
  if (userRecords.totalScore >= 800) set.add("badge_master_800");
  return set;
}

function renderRecordsPage() {
  const recScore = document.getElementById("recScore");
  if (!recScore) return;

  recScore.textContent = `${userRecords.totalScore} 分`;
  document.getElementById("recMastered").textContent = `${userRecords.masteredIds.length} 題`;
  const acc =
    userRecords.totalAnswered > 0
      ? Math.round((userRecords.totalCorrect / userRecords.totalAnswered) * 100)
      : 0;
  document.getElementById("recAccuracy").textContent =
    userRecords.totalAnswered > 0 ? `${acc}%` : "0%";
  document.getElementById("recWrongCount").textContent = `${userRecords.wrongQuestionIds.length} 題`;

  const unlocked = getUnlockedBadgesSet();
  const badgesWall = document.getElementById("badgesWall");
  badgesWall.innerHTML = BADGES_LIST.map((b) => {
    const isOpen = unlocked.has(b.id);
    return `
      <div class="badge-item ${isOpen ? "unlocked" : ""}">
        <div class="badge-circle">${isOpen ? b.icon : "🔒"}</div>
        <div>
          <h4 style="font-weight:900;">${b.title}</h4>
          <p class="muted-text" style="font-size:0.84rem;">${b.desc}</p>
          <span class="badge-tag">${isOpen ? "✨ 已解鎖成就" : "尚未獲得"}</span>
        </div>
      </div>
    `;
  }).join("");

  const wrongContainer = document.getElementById("wrongQuestionsContainer");
  const wrongItems = OFFICIAL_EXAM_BANK.filter((q) => userRecords.wrongQuestionIds.includes(q.id));

  if (wrongItems.length === 0) {
    wrongContainer.innerHTML = `<div style="grid-column:1/-1; padding:18px; background:#FEF9C3; border:3px solid #111827; border-radius:14px; text-align:center; font-weight:800;">🎉 目前沒有待複習的錯題！繼續保持滿分紀錄吧！</div>`;
  } else {
    wrongContainer.innerHTML = wrongItems
      .map(
        (item) => `
        <div class="wrong-item-card">
          ${item.svg ? `<div class="wrong-mini-svg">${item.svg}</div>` : ""}
          <div style="flex:1;">
            <span class="vehicle-pill-tag ${item.vehicle === "car" ? "tag-pink" : "tag-yellow"}" style="margin-bottom:6px;">
              ${item.vehicle === "car" ? "🚗 汽車題庫" : "🛵 機車題庫"}
            </span>
            <div style="font-size:0.96rem; font-weight:900; margin-bottom:4px;">${item.question}</div>
            <div style="color:#15803D; font-size:0.88rem; font-weight:800; margin-bottom:4px;">
              ✔ 正解：(${item.answer + 1}) ${item.options[item.answer]}
            </div>
            <p class="muted-text" style="font-size:0.84rem; margin-bottom:8px;">${item.explanation}</p>
            <button type="button" class="btn btn-sm btn-yellow" data-repractice-id="${item.id}">單題重新練習 →</button>
          </div>
        </div>
      `
      )
      .join("");

    wrongContainer.querySelectorAll("[data-repractice-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = OFFICIAL_EXAM_BANK.find((q) => q.id === btn.dataset.repracticeId);
        if (target) {
          selectedVehicleBank = target.vehicle;
          navigateTo("game");
          startGameMode("wrong_review", [target]);
        }
      });
    });
  }
}

/* ============================================================================
   十一、初始化所有按鈕與事件監聽
   ============================================================================ */

function initApp() {
  if (window.__appInitialized) return;
  window.__appInitialized = true;

  document.addEventListener("click", (e) => {
    const pageTrigger = e.target.closest("[data-page]");
    if (pageTrigger) {
      e.preventDefault();
      navigateTo(pageTrigger.dataset.page);
      return;
    }
    const gotoTrigger = e.target.closest("[data-goto]");
    if (gotoTrigger) {
      e.preventDefault();
      navigateTo(gotoTrigger.dataset.goto);
    }
  });

  // 遊戲風格全螢幕封面：「進入網站」與點擊左上角 Logo 返回封面
  const gameCover = document.getElementById("gameCoverOverlay");
  const enterSiteBtn = document.getElementById("enterSiteBtn");
  const openCoverBrandBtn = document.getElementById("openCoverBrandBtn");

  if (enterSiteBtn && gameCover) {
    enterSiteBtn.addEventListener("click", () => {
      spawnCelebrationParticles(enterSiteBtn);
      gameCover.classList.add("is-hidden");
      navigateTo("signs");
    });
  }

  if (openCoverBrandBtn && gameCover) {
    openCoverBrandBtn.addEventListener("click", (e) => {
      e.preventDefault();
      gameCover.classList.remove("is-hidden");
    });
  }

  const coverSoundBtn = document.getElementById("coverSoundBtn");
  if (coverSoundBtn) {
    coverSoundBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!audioUnlocked && sfxEnabled) {
        unlockAudioContext();
        playCarHornSfx();
      } else {
        sfxEnabled = !sfxEnabled;
        if (sfxEnabled) {
          unlockAudioContext();
          playCarHornSfx();
        } else {
          syncSoundButtonsUI();
        }
      }
    });
  }

  // 使用者首次點擊封面任意處即自動解鎖瀏覽器音效政策（之後遇逆向車會自動叭叭叭）
  if (gameCover) {
    const autoUnlockOnce = () => {
      if (!audioUnlocked && sfxEnabled) {
        unlockAudioContext();
      }
    };
    gameCover.addEventListener("pointerdown", autoUnlockOnce, { once: true });
  }

  const soundBtn = document.getElementById("soundToggleBtn");
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      sfxEnabled = !sfxEnabled;
      if (sfxEnabled) unlockAudioContext();
      syncSoundButtonsUI();
      showToast(sfxEnabled ? "🔊 已開啟全站音效" : "🔇 已切換為靜音");
      if (sfxEnabled) playGameSfx("enter");
    });
  }

  syncSoundButtonsUI();
  initCoverTrafficAnimation();

  const scorePill = document.getElementById("navScorePill");
  if (scorePill) {
    scorePill.addEventListener("click", () => {
      spawnCelebrationParticles(scorePill);
      showToast(`🍩 目前累積 ${userRecords.totalScore} 甜甜圈積分！`);
    });
  }

  const navToggle = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
  }

  document.getElementById("resetAllBtn")?.addEventListener("click", () => {
    if (confirm("確定要清除所有積分、記熟進度、關卡星星與錯題本紀錄嗎？")) {
      userRecords = JSON.parse(JSON.stringify(DEFAULT_RECORDS));
      saveRecords();
      showToast("🔄 已重置所有學習紀錄");
    }
  });

  document.querySelectorAll("#signCategoryPills .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#signCategoryPills .pill-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      signFilterCategory = btn.dataset.cat;
      renderSignsCatalog();
    });
  });

  document.getElementById("signSearchInput")?.addEventListener("input", (e) => {
    signSearchKeyword = e.target.value;
    renderSignsCatalog();
  });

  document.querySelectorAll("#markingFilterPills .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#markingFilterPills .pill-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      markingFilterCategory = btn.dataset.mcat;
      renderMarkingsCatalog();
    });
  });

  document.querySelectorAll("#simButtonGroup button").forEach((btn) => {
    btn.addEventListener("click", () => updateSignalSimulator(btn.dataset.sim));
  });
  updateSignalSimulator("green");

  document.querySelectorAll("#ltSignalBtns button").forEach((btn) => {
    btn.addEventListener("click", () => updateLeftTurnSignalSim(btn.dataset.ltsig));
  });
  updateLeftTurnSignalSim("arrow_left_go");

  document.querySelectorAll("#ltBoxBtns button").forEach((btn) => {
    btn.addEventListener("click", () => updateLeftTurnBoxSim(btn.dataset.ltbox));
  });
  updateLeftTurnBoxSim("has_box_advance");

  document.querySelectorAll("#studyVehiclePills .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#studyVehiclePills .pill-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      studyVehicle = btn.dataset.sveh;
      studyIndex = 0;
      studyListPage = 1;
      renderStudyPage();
    });
  });

  document.querySelectorAll("#studyViewModePills .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#studyViewModePills .pill-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      studyViewMode = btn.dataset.smode;
      renderStudyPage();
    });
  });

  document.getElementById("studyTopicSelect")?.addEventListener("change", (e) => {
    studyTopic = e.target.value;
    studyIndex = 0;
    studyListPage = 1;
    renderStudyPage();
  });

  document.getElementById("studySearchInput")?.addEventListener("input", (e) => {
    studyKeyword = e.target.value;
    studyIndex = 0;
    studyListPage = 1;
    renderStudyPage();
  });

  const flashcardBox = document.getElementById("flashcardBox");
  const flipCardFn = () => flashcardBox?.classList.toggle("is-flipped");
  flashcardBox?.addEventListener("click", flipCardFn);
  document.getElementById("fcFlipBtn")?.addEventListener("click", flipCardFn);

  document.getElementById("fcPrevBtn")?.addEventListener("click", () => {
    studyIndex -= 1;
    renderStudyPage();
  });

  document.getElementById("fcNextBtn")?.addEventListener("click", () => {
    studyIndex += 1;
    renderStudyPage();
  });

  document.getElementById("fcRandomBtn")?.addEventListener("click", () => {
    const pool = getFilteredStudyQuestions();
    if (pool.length > 0) {
      studyIndex = Math.floor(Math.random() * pool.length);
      renderStudyPage();
      showToast("🎲 已隨機抽出一道官方考題！");
    }
  });

  document.getElementById("fcStarBtn")?.addEventListener("click", () => {
    const pool = getFilteredStudyQuestions();
    if (pool[studyIndex]) toggleStarQuestion(pool[studyIndex].id);
  });

  document.getElementById("fcMasterBtn")?.addEventListener("click", (e) => {
    const pool = getFilteredStudyQuestions();
    if (pool[studyIndex]) toggleMasterQuestion(pool[studyIndex].id, e.currentTarget);
  });

  document.getElementById("toggleBlindModeBtn")?.addEventListener("click", (e) => {
    studyBlindMode = !studyBlindMode;
    revealedInBlind.clear();
    e.currentTarget.textContent = studyBlindMode ? "🙈 遮住答案自我測驗：開啟中" : "🙈 遮住答案自我測驗：關閉";
    renderStudyPage();
  });

  document.getElementById("listPrevPageBtn")?.addEventListener("click", () => {
    studyListPage -= 1;
    renderStudyPage();
    window.scrollTo({ top: 180, behavior: "smooth" });
  });

  document.getElementById("listNextPageBtn")?.addEventListener("click", () => {
    studyListPage += 1;
    renderStudyPage();
    window.scrollTo({ top: 180, behavior: "smooth" });
  });

  const detailModal = document.getElementById("detailModal");
  document.getElementById("closeDetailModal")?.addEventListener("click", () => {
    detailModal.classList.remove("open");
    detailModal.setAttribute("aria-hidden", "true");
  });
  detailModal?.addEventListener("click", (e) => {
    if (e.target === detailModal) {
      detailModal.classList.remove("open");
      detailModal.setAttribute("aria-hidden", "true");
    }
  });

  document.querySelectorAll("#vehicleSelectorGrid .vehicle-card-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("#vehicleSelectorGrid .vehicle-card-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedVehicleBank = btn.dataset.vehicle;
      renderAdventureStages();
      showToast(selectedVehicleBank === "car" ? "🚗 已切換至「汽車駕照正式題庫」" : "🛵 已切換至「機車駕照正式題庫」");
    });
  });

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => startGameMode(btn.dataset.mode));
  });

  document.getElementById("nextGameQuestionBtn")?.addEventListener("click", () => {
    gameSession.index += 1;
    renderCurrentGameQuestion();
  });

  document.getElementById("quitGameBtn")?.addEventListener("click", () => {
    if (gameSession.timerId) {
      clearInterval(gameSession.timerId);
      gameSession.timerId = null;
    }
    document.getElementById("gamePlayArea").classList.add("hidden");
    document.getElementById("gameMenuArea").classList.remove("hidden");
  });

  document.getElementById("playAgainBtn")?.addEventListener("click", () => {
    if (gameSession.stageId) {
      const st = ADVENTURE_STAGES.find(s => s.id === gameSession.stageId);
      if (st) {
        const pool = OFFICIAL_EXAM_BANK.filter(q => q.vehicle === gameSession.vehicle && st.filterFn(q));
        const picked = shuffleList(pool).slice(0, Math.min(st.count || 10, pool.length));
        startGameMode("stage_adventure", picked, st.id, `${st.num}：${st.title}`);
        return;
      }
    }
    startGameMode(gameSession.mode);
  });

  document.getElementById("practiceWrongNowBtn")?.addEventListener("click", () => {
    const list = OFFICIAL_EXAM_BANK.filter((q) => gameSession.sessionWrongIds.includes(q.id));
    if (list.length > 0) startGameMode("wrong_review", list);
  });

  document.getElementById("backToModesBtn")?.addEventListener("click", () => {
    document.getElementById("gameSummaryArea").classList.add("hidden");
    document.getElementById("gameMenuArea").classList.remove("hidden");
  });

  document.getElementById("startWrongPracticeBtn")?.addEventListener("click", () => {
    const list = OFFICIAL_EXAM_BANK.filter((q) => userRecords.wrongQuestionIds.includes(q.id));
    if (list.length === 0) {
      showToast("🎉 目前沒有任何答錯的題目需要重練！");
      return;
    }
    navigateTo("game");
    startGameMode("wrong_review", list);
  });

  document.getElementById("clearWrongListBtn")?.addEventListener("click", () => {
    if (userRecords.wrongQuestionIds.length === 0) return;
    if (confirm("確定要清空錯題本清單嗎？")) {
      userRecords.wrongQuestionIds = [];
      saveRecords();
      showToast("已清空錯題本");
    }
  });

  syncAllDisplays();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
