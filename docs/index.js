(() => {
  "use strict";

  const root = document.documentElement;
  const isZh = root.dataset.defaultLang === "zh" || root.lang.toLowerCase().startsWith("zh");

  // 1. Theme toggle persisted in localStorage['lin-doc-theme']
  const themeBtn = document.getElementById("themeBtn");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.dataset.theme === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try { localStorage.setItem("lin-doc-theme", next); } catch {}
    });
  }

  // 2. Mobile navigation menu toggle
  const menuBtn = document.getElementById("menuBtn");
  const mainNav = document.getElementById("mainNav");
  if (menuBtn && mainNav) {
    menuBtn.addEventListener("click", () => {
      const open = mainNav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    mainNav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        mainNav.classList.remove("open");
        menuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // 3. Copy-to-clipboard buttons
  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch {}
    document.body.removeChild(ta);
  }

  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.copyTarget);
      if (!target) return;
      const text = target.textContent || "";
      const done = () => {
        const span = btn.querySelector("span");
        if (!span) return;
        const orig = span.textContent;
        span.textContent = isZh ? "已复制" : "Copied";
        setTimeout(() => { span.textContent = orig; }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => { fallbackCopy(text); done(); });
      } else {
        fallbackCopy(text);
        done();
      }
    });
  });

  // 4. Interactive Protocol Proof Block: Weak-Network Adaptive FEC & Wire Frame Budget Simulator
  const lossBtns = document.querySelectorAll("[data-loss-permille]");
  const iceBtns = document.querySelectorAll("[data-ice-mode]");
  const selK = document.getElementById("simDataShards");
  const selM = document.getElementById("simParityMode");
  const selPayload = document.getElementById("simPayload");
  const wireBar = document.getElementById("simWireBar");
  const wireMeta = document.getElementById("simWireMeta");
  const kpiFrame = document.getElementById("kpiFrameBytes");
  const kpiTolerance = document.getElementById("kpiFecTol");
  const kpiCodec = document.getElementById("kpiFecCodec");
  const kpiStatus = document.getElementById("kpiCoverage");
  const chipsEl = document.getElementById("simChips");
  const codeOut = document.getElementById("simCode");
  const codeTitle = document.getElementById("simCodeTitle");
  const lossReadout = document.getElementById("simLossReadout");

  if (!lossBtns.length || !wireBar || !codeOut) return;

  const state = { lossPermille: 150, iceMode: "direct" };

  // Mirrors AimdController.Snapshot() in src/mux.lin exactly
  function aimdParity(lossPermille) {
    if (lossPermille <= 10) return 1;
    if (lossPermille <= 80) return 2;
    if (lossPermille <= 180) return 4;
    if (lossPermille <= 280) return 6;
    return 8;
  }

  function render() {
    const k = Number(selK ? selK.value : 10);
    const mRaw = selM ? selM.value : "auto";
    const m = mRaw === "auto" ? aimdParity(state.lossPermille) : Number(mRaw);
    const payload = Number(selPayload ? selPayload.value : 1024);
    const totalShards = k + m;
    const hdrBytes = 16;
    const tagBytes = 16;
    const encFrameBytes = hdrBytes + payload + tagBytes;
    const frameOverheadPct = ((hdrBytes + tagBytes) / encFrameBytes * 100).toFixed(2);
    const tolPct = (m / totalShards * 100).toFixed(1);
    const expPct = (m / k * 100).toFixed(1);
    const lossPct = (state.lossPermille / 10).toFixed(1);
    const covered = Number(tolPct) >= Number(lossPct);
    const isXor = m === 1;
    const codecName = isXor ? "erasure.XorFecEncode" : "erasure.RsPacketFecEncode (GF(2^8))";

    if (lossReadout) {
      lossReadout.textContent = `${lossPct}% (${state.lossPermille}‰) → AIMD m=${aimdParity(state.lossPermille)}`;
    }

    // Proportional bar with readable minimum widths for 16B header & 16B AEAD tag
    const hdrFlex = Math.max(16, Math.round(hdrBytes / encFrameBytes * 100));
    const tagFlex = Math.max(16, Math.round(tagBytes / encFrameBytes * 100));
    const ctFlex = Math.max(36, 100 - hdrFlex - tagFlex);
    wireBar.innerHTML =
      `<div class="wire-seg hdr" style="flex:${hdrFlex}">${isZh ? "16B 帧头 (AAD)" : "16B Header (AAD)"}</div>` +
      `<div class="wire-seg ct" style="flex:${ctFlex}">${isZh ? "AES-256-GCM 密文" : "AES-256-GCM Ciphertext"} (${payload} B)</div>` +
      `<div class="wire-seg tag" style="flex:${tagFlex}">${isZh ? "16B 标签" : "16B Tag"}</div>`;

    if (wireMeta) {
      wireMeta.textContent = isZh
        ? `单帧总长 ${encFrameBytes} B（固定开销 32 B = ${frameOverheadPct}%，上限 MAX_FRAME_PAYLOAD = 16384 B）· 每组 ${k}+${m}=${totalShards} 片（冗余 +${expPct}%）`
        : `Wire frame = ${encFrameBytes} B (fixed 32 B = ${frameOverheadPct}% overhead; cap MAX_FRAME_PAYLOAD = 16384 B) · Group ${k}+${m}=${totalShards} shards (+${expPct}% parity)`;
    }

    if (kpiFrame) kpiFrame.textContent = `${encFrameBytes} B (${payload}B + 32B)`;
    if (kpiTolerance) kpiTolerance.textContent = `${m}/${totalShards} (${tolPct}%)`;
    if (kpiCodec) kpiCodec.textContent = isXor ? "XOR-FEC (1 parity)" : `Cauchy RS(${k},${m})`;
    if (kpiStatus) {
      kpiStatus.className = covered ? "ok" : "warn";
      kpiStatus.textContent = covered
        ? (isZh ? `可单组无损恢复 (${lossPct}% <= ${tolPct}%)` : `Covered in 1 group (${lossPct}% <= ${tolPct}%)`)
        : (isZh ? `建议提高 parityShards (${lossPct}% > ${tolPct}%)` : `Raise parityShards (${lossPct}% > ${tolPct}%)`);
    }

    if (chipsEl) {
      const chips = [
        { cls: "ok", text: isZh ? "64-slot @NoGC ReplayWindow (11.6 ns, 0 B)" : "64-slot @NoGC ReplayWindow (11.6 ns, 0 B)" },
        { cls: "", text: isZh ? "单调 Nonce [prefix:4][seq:8 BE] · 0xFFFFFFFF 强制重协商" : "Monotonic Nonce [prefix:4][seq:8 BE] · 0xFFFFFFFF rekey guard" },
        { cls: "", text: `Codec: ${codecName}` },
        state.iceMode === "direct"
          ? { cls: "ok", text: isZh ? "ICE-lite 直连探测 + RFC 5389 CRC32 FINGERPRINT" : "ICE-lite Direct Probe + RFC 5389 CRC32 FINGERPRINT" }
          : { cls: "warn", text: isZh ? "无状态 HMAC-SHA256 防放大 Cookie + 超时自动降级 Relay" : "Stateless HMAC-SHA256 Cookie + Auto TURN Relay Fallback" }
      ];
      chipsEl.innerHTML = chips.map((c) => `<span class="chip ${c.cls}">${c.text}</span>`).join("");
    }

    if (codeTitle) {
      codeTitle.textContent = state.iceMode === "direct"
        ? `lin_link_rs_${k}_${m}_direct.lin (v0.1.5)`
        : `lin_link_rs_${k}_${m}_relay_cookie.lin (v0.1.5)`;
    }

    const iceSnippet = state.iceMode === "direct"
      ? [
          "\t// RFC 5389 STUN / ICE-lite direct probe (mandatory CRC32 FINGERPRINT)",
          "\tvar agent = lin_link.IceLiteAgent.New(3)",
          '\tagent.AddCandidate(.Host, "192.0.2.10:51820", 100u16, txnId)',
          '\tlet probes = try agent.StartChecks("lin-link/0.1.5", "".Bytes())',
        ]
      : [
          "\t// Stateless HMAC-SHA256 anti-amplification cookie + TURN relay fallback",
          '\tlet cookie = lin_link.IssueAntiAmplificationCookie(secret, "203.0.113.8:51820", bucket)',
          "\tvar agent = lin_link.IceLiteAgent.New(3)",
          '\tagent.AddCandidate(.ServerReflexive, "203.0.113.8:51820", 60u16, txnId)',
          '\tagent.AddCandidate(.Relay, "turn.example:3478", 20u16, relayTxnId)',
          '\tlet probes = try agent.StartChecks("lin-link/0.1.5", cookie.AsSlice())',
        ];

    codeOut.textContent = [
      "import lin_link",
      "",
      "fun SetupWeakNetLink(remotePub: Array[U8, 32], salt: Slice[U8], txnId: Array[U8, 12]) -> Unit ! lin_link.LinkError {",
      "\t// 1. X25519 + HKDF-SHA256 + AES-256-GCM (16B header AAD, 64-slot ReplayWindow)",
      "\tvar kp = try lin_link.KeyPair.Generate()",
      "\tdefer { kp.Zeroize() }",
      "\tvar keys = try lin_link.DeriveSessionKeys(kp.secret, remotePub, true, salt)",
      "\tlet cipher = try lin_link.LinkCipher.New(keys)",
      "\tkeys.Zeroize()",
      "\tlet mux = try lin_link.MuxSession.NewWithMaxStreams(cipher, 256, 8, 1024)",
      "\tdefer { mux.Zeroize() }",
      "\tmux.OpenStream(1u16)",
      "",
      `\t// 2. Adaptive FEC: k=${k}, m=${m} (${isXor ? "XOR" : "SIMD GF(2^8) RS"}, payload=${payload} B -> ${encFrameBytes} B wire)`,
      `\tvar fecTx = try lin_link.FecSender.New(lin_link.FecConfig{ dataShards: ${k}; parityShards: ${m}; maxActiveGroups: 64 })`,
      "\tlet snap = mux.OnDeliveryStats(100, " + Math.round(state.lossPermille / 10) + ", 45_000)",
      "\ttry fecTx.SetParityShards(snap.recommendedParity)",
      "",
      ...iceSnippet,
      "\t_ = probes",
      "\t.Ok(.())",
      "}",
    ].join("\n");
  }

  lossBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.lossPermille = Number(btn.dataset.lossPermille || 150);
      lossBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    });
  });

  iceBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.iceMode = btn.dataset.iceMode || "direct";
      iceBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      render();
    });
  });

  [selK, selM, selPayload].forEach((el) => {
    if (el) el.addEventListener("change", render);
  });

  render();
})();
