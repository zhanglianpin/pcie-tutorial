// 主应用控制器：双主线导航（OSI Mini-Map + 六环链条）、测验打卡与主题管理
(function () {
  const OSI_MAP = [
    { id: "L7", osi: "L7 应用层", pdu: "Message", pcie: "Driver / MFD / Tools", i2c: "i2c-tools / 业务", target: "m8" },
    { id: "L6", osi: "L6 表示层", pdu: "Data / Struct", pcie: "BAR MMIO / 寄存器契约", i2c: "寄存器页偏移", target: "m5" },
    { id: "L5", osi: "L5 会话层", pdu: "Session", pcie: "UEFI 枚举 / 配置空间", i2c: "静态地址 / DT", target: "m4" },
    { id: "L4", osi: "L4 传输层", pdu: "Segment / Stream", pcie: "Split TLP / Tag / 保序", i2c: "阻塞读写事务", target: "m3" },
    { id: "L3", osi: "L3 网络层", pdu: "Packet (TLP)", pcie: "Address / ID / 隐式路由", i2c: "7-bit 从机地址", target: "m3" },
    { id: "L2", osi: "L2 链路层", pdu: "Frame", pcie: "Seq + LCRC / ACK-NAK / FC", i2c: "Byte + ACK", target: "m2" },
    { id: "L1", osi: "L1 物理层", pdu: "Bit / Symbol", pcie: "差分串行 / 编码 / LTSSM", i2c: "SCL/SDA 电平", target: "m1" }
  ];

  const CHAIN_TABS = [
    { key: "osi", label: "1. OSI 定位" },
    { key: "spec", label: "2. Spec 规范" },
    { key: "uefi", label: "3. UEFI / FW" },
    { key: "driver", label: "4. Linux 驱动" },
    { key: "tools", label: "5. Tools 工具" },
    { key: "realworld", label: "6. vesta 实机 & ASIC-A" }
  ];

  let currentId = (location.hash || "#m0").replace("#", "");
  if (!window.CURRICULUM.some(m => m.id === currentId)) currentId = "m0";
  let currentTab = "osi";
  let completed = JSON.parse(localStorage.getItem("pcie_tut_done") || "{}");

  function saveDone() {
    localStorage.setItem("pcie_tut_done", JSON.stringify(completed));
    updateProgress();
  }

  function updateProgress() {
    const total = window.CURRICULUM.length;
    const doneCnt = Object.keys(completed).filter(k => completed[k]).length;
    const pct = Math.round((doneCnt / total) * 100);
    document.getElementById("progress-fill").style.width = `${pct}%`;
    document.getElementById("progress-text").textContent = `学习进度 ${doneCnt}/${total} (${pct}%)`;
  }

  function renderMiniMap(mod) {
    const box = document.getElementById("osi-minimap");
    box.innerHTML = OSI_MAP.map(row => {
      const active = mod.osiLayers.includes(row.id);
      return `
        <div class="osi-row ${active ? "active" : ""}" data-target="${row.target}" title="点击跳转到对应核心模块">
          <span class="osi-id">${row.id}</span>
          <div class="osi-cols">
            <div class="osi-top-line">
              <span class="osi-pcie">${row.pcie}</span>
              <span class="osi-pdu">${row.pdu}</span>
            </div>
            <div class="osi-i2c">vs I2C: ${row.i2c}</div>
          </div>
        </div>
      `;
    }).join("");
    box.querySelectorAll(".osi-row").forEach(el => {
      el.onclick = () => selectModule(el.dataset.target);
    });
  }

  const NAV_GROUPS = [
    { label: "① 全景导学", ids: ["m0"] },
    { label: "② PCIe 硬件三层", ids: ["m1", "m2", "m3"] },
    { label: "③ 软硬交界契约", ids: ["m4", "m5"] },
    { label: "④ 跨层工程与实战手册", ids: ["m6", "m7", "m8", "m9"] }
  ];

  function formatOsiTag(layers) {
    if (layers.length >= 7) return "L1–L7";
    if (layers.length === 1) return layers[0];
    return `${layers[0]}·${layers[layers.length - 1]}`;
  }

  function renderNav() {
    const nav = document.getElementById("module-nav");
    nav.innerHTML = NAV_GROUPS.map(g => {
      const itemsHtml = g.ids.map(id => {
        const m = window.CURRICULUM.find(x => x.id === id);
        if (!m) return "";
        const isCur = m.id === currentId;
        const isDone = !!completed[m.id];
        return `
          <button class="nav-item ${isCur ? "active" : ""} ${isDone ? "done" : ""}" data-id="${m.id}">
            <span class="nav-code">${m.code}</span>
            <span class="nav-title">${m.shortTitle}</span>
            <span class="nav-osi">${formatOsiTag(m.osiLayers)}</span>
            <span class="nav-check">${isDone ? "✓" : ""}</span>
          </button>
        `;
      }).join("");
      return `<div class="nav-group-lbl">${g.label}</div>${itemsHtml}`;
    }).join("");
    nav.querySelectorAll(".nav-item").forEach(b => {
      b.onclick = () => selectModule(b.dataset.id);
    });
  }

  function renderChainBody(mod) {
    const c = mod.chain[currentTab];
    const body = document.getElementById("chain-body");

    if (currentTab === "osi") {
      body.innerHTML = `
        <p class="lead">${c.summary}</p>
        <ul class="bullet-list">${c.points.map(p => `<li>${p}</li>`).join("")}</ul>
      `;
    } else if (currentTab === "spec") {
      body.innerHTML = `
        <p class="lead">${c.summary}</p>
        <div class="ref-list">${c.refs.map(r => `<div class="ref-item">📘 ${r}</div>`).join("")}</div>
      `;
    } else if (currentTab === "uefi") {
      body.innerHTML = `
        <p class="lead">${c.summary}</p>
        <ul class="bullet-list">${c.points.map(p => `<li>${p}</li>`).join("")}</ul>
      `;
    } else if (currentTab === "driver") {
      body.innerHTML = `
        <p class="lead">${c.summary}</p>
        <pre class="code-block"><code>${escapeHtml(c.code)}</code></pre>
      `;
    } else if (currentTab === "tools") {
      const renderCmdRow = item => {
        const btnCls = item.danger ? "btn-danger" : (item.warn ? "btn-warn" : "btn-primary");
        const rowCls = item.danger ? "cmd-row-danger" : (item.warn ? "cmd-row-warn" : "");
        const btnTxt = item.btnLabel || "▶ 在脱机终端运行";
        return `
          <div class="cmd-row ${rowCls}">
            <div>
              <code class="cmd-code">$ ${escapeHtml(item.cmd)}</code>
              <div class="cmd-desc">${item.desc}</div>
            </div>
            <button class="btn btn-sm ${btnCls} run-in-term" data-cmd="${escapeHtml(item.cmd)}">${btnTxt}</button>
          </div>
        `;
      };

      const contentHtml = c.groups
        ? `<div class="tool-groups">
            ${c.groups.map(g => `
              <div class="tool-group">
                <div class="tool-group-head">
                  <span class="tool-group-title">${g.title}</span>
                  ${g.badge ? `<span class="tool-group-badge">${g.badge}</span>` : ""}
                </div>
                ${g.note ? `<div class="tool-group-note">${g.note}</div>` : ""}
                <div class="cmd-list">${g.commands.map(renderCmdRow).join("")}</div>
                ${g.snippet ? `
                  <div class="tool-snippet-wrap">
                    <div class="tool-snippet-lbl">📋 ${g.snippetTitle || "补充参考示例"}</div>
                    <pre class="code-block"><code>${escapeHtml(g.snippet)}</code></pre>
                  </div>` : ""}
              </div>
            `).join("")}
          </div>`
        : `<div class="cmd-list">${c.commands.map(renderCmdRow).join("")}</div>`;

      body.innerHTML = `<p class="lead">${c.summary}</p>${contentHtml}`;
      body.querySelectorAll(".run-in-term").forEach(btn => {
        btn.onclick = () => window.VestaTerminal.open(btn.dataset.cmd);
      });
    } else if (currentTab === "realworld") {
      body.innerHTML = `
        <div class="rw-grid">
          <div class="rw-card vesta">
            <div class="rw-tag">🟢 实机已验证 · vesta (04:00.0 daminglake)</div>
            <p>${c.vesta}</p>
          </div>
          <div class="rw-card asica">
            <div class="rw-tag">🟣 目标规格演进 · ASIC-A (SPM v3.18)</div>
            <p>${c.asica}</p>
          </div>
        </div>
      `;
    }
  }

  function renderQuiz(mod) {
    const q = mod.quiz;
    const box = document.getElementById("quiz-box");
    const isDone = !!completed[mod.id];
    box.innerHTML = `
      <div class="quiz-header">
        <span>✅ 本章实战检验</span>
        <span class="quiz-status ${isDone ? "ok" : ""}">${isDone ? "已通关打卡" : "答对自动打卡"}</span>
      </div>
      <div class="quiz-q">${q.question}</div>
      <div class="quiz-opts">
        ${q.options.map((opt, i) => `<button class="quiz-opt" data-idx="${i}"><span>${String.fromCharCode(65 + i)}.</span> ${opt}</button>`).join("")}
      </div>
      <div id="quiz-feedback"></div>
    `;
    box.querySelectorAll(".quiz-opt").forEach(btn => {
      btn.onclick = () => {
        const idx = +btn.dataset.idx;
        box.querySelectorAll(".quiz-opt").forEach(b => b.classList.remove("correct", "wrong"));
        const fb = document.getElementById("quiz-feedback");
        if (idx === q.answer) {
          btn.classList.add("correct");
          completed[mod.id] = true;
          saveDone();
          renderNav();
          fb.innerHTML = `<div class="alert-ok"><strong>🎉 回答正确！</strong> ${q.explanation}</div>`;
        } else {
          btn.classList.add("wrong");
          fb.innerHTML = `<div class="alert-danger"><strong>再想想：</strong>建议切换上方「六环贯通链条」或动手操作实验室后再试一次。</div>`;
        }
      };
    });
  }

  function renderMain() {
    const modIdx = window.CURRICULUM.findIndex(m => m.id === currentId);
    const mod = window.CURRICULUM[modIdx];

    renderNav();
    renderMiniMap(mod);

    const main = document.getElementById("main-content");
    main.innerHTML = `
      <section class="hero-card">
        <div class="hero-badges">
          <span class="badge badge-code">${mod.code}</span>
          <span class="badge badge-osi">${mod.osiBadge}</span>
          <span class="badge badge-pcie">${mod.pcieLayer}</span>
        </div>
        <h1>${mod.title}</h1>
        <p class="hero-sub">${mod.subtitle}</p>
      </section>

      <section class="section-block">
        <div class="section-title">⚖️ 横向对标：用 I2C 思维理解本层 PCIe</div>
        <div class="compare-grid">
          ${mod.i2cCompare.map(row => `
            <div class="compare-card">
              <div class="compare-dim">${row.dim}</div>
              <div class="compare-i2c"><strong>I2C：</strong>${row.i2c}</div>
              <div class="compare-pcie"><strong>PCIe：</strong>${row.pcie}</div>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="section-block">
        <div class="section-title">🔗 六环贯通学习链条（OSI → Spec → UEFI/FW → Driver → Tools → 实机）</div>
        <div class="chain-tabs" id="chain-tabs">
          ${CHAIN_TABS.map(t => `<button class="chain-tab ${t.key === currentTab ? "active" : ""}" data-key="${t.key}">${t.label}</button>`).join("")}
        </div>
        <div class="chain-body" id="chain-body"></div>
      </section>

      <section class="section-block">
        <div class="section-title">🧪 ${mod.labTitle}</div>
        <div id="lab-container"></div>
      </section>

      <section class="section-block">
        <div class="quiz-card" id="quiz-box"></div>
      </section>

      <footer class="module-pager">
        <button class="btn" id="btn-prev-mod" ${modIdx === 0 ? "disabled" : ""}>← 上一章</button>
        <button class="btn btn-primary" id="btn-next-mod" ${modIdx === window.CURRICULUM.length - 1 ? "disabled" : ""}>下一章 →</button>
      </footer>
    `;

    main.querySelectorAll(".chain-tab").forEach(btn => {
      btn.onclick = () => {
        currentTab = btn.dataset.key;
        main.querySelectorAll(".chain-tab").forEach(b => b.classList.toggle("active", b.dataset.key === currentTab));
        renderChainBody(mod);
      };
    });

    renderChainBody(mod);
    window.PCIeLabs.mount(mod.labId, document.getElementById("lab-container"));
    renderQuiz(mod);

    const prevBtn = document.getElementById("btn-prev-mod");
    const nextBtn = document.getElementById("btn-next-mod");
    if (modIdx > 0) prevBtn.onclick = () => selectModule(window.CURRICULUM[modIdx - 1].id);
    if (modIdx < window.CURRICULUM.length - 1) nextBtn.onclick = () => selectModule(window.CURRICULUM[modIdx + 1].id);

    document.querySelector(".main-scroll").scrollTop = 0;
  }

  function selectModule(id) {
    currentId = id;
    currentTab = "osi";
    history.replaceState(null, "", `#${id}`);
    renderMain();
  }

  function jumpToMsixLab(pane) {
    selectModule("m4");
    requestAnimationFrame(() => {
      const box = document.getElementById("m4-msix-lab");
      if (box) {
        if (pane && typeof box._switchPane === "function") box._switchPane(pane);
        box.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  window.PCIeApp = { selectModule, jumpToMsixLab };

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function initTheme() {
    const saved = localStorage.getItem("pcie_tut_theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    const btn = document.getElementById("btn-theme");
    btn.textContent = saved === "dark" ? "☀️ 浅色" : "🌙 深色";
    btn.onclick = () => {
      const cur = document.documentElement.getAttribute("data-theme");
      const next = cur === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("pcie_tut_theme", next);
      btn.textContent = next === "dark" ? "☀️ 浅色" : "🌙 深色";
    };
  }

  window.addEventListener("DOMContentLoaded", () => {
    initTheme();
    window.VestaTerminal.init();
    updateProgress();
    renderMain();
  });
})();
