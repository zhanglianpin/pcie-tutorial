// 9 大专属纯前端交互实验室渲染与仿真引擎 (M0 ~ M8)
window.PCIeLabs = (function () {
  const S = () => window.VESTA_SNAPSHOT;

  // =========================================================================
  // M0: 协议栈洋葱剥离器 + vesta 拓扑探索
  // =========================================================================
  function renderM0(el) {
    const steps = [
      {
        layer: "L7/L6 应用与表示层 · PDU: Message / Encoded Data",
        pcie: "Linux 驱动执行 ioread32(bar0_virt + 0x0008)，目标：读取 FPGA 编译日期 (物理地址 0x5e000008，32-bit 小端 BCD 数据)。",
        packet: "[Message: 读编译日期] → [Data: u32 @ 0x5e000008]",
        i2c: "驱动调用 i2c_smbus_read_byte_data(client, 0x00) —— 两者在 L7/L6 软件语义上都是“按寄存器偏移读数据”！"
      },
      {
        layer: "L4/L3 事务层 · PDU: Segment(Transaction) / Packet(TLP)",
        pcie: "Root Complex 把访存封装成一条 3DW Non-Posted MRd Packet (TLP)：包含 L3 路由地址 0x5e000008，以及 L4 端到端事务配对凭证 Requester ID=00:00.0 + Tag=0x07。",
        packet: "[L3/L4 TLP Packet: MRd | Tag=7 | Addr=0x5e000008]",
        i2c: "I2C 无独立路由包头，把 7-bit 从机地址 + R/W 位拼成一个寻址字节，并在单次 START..STOP 事务内阻塞等待。"
      },
      {
        layer: "L2 数据链路层 · PDU: Frame (L2 链路帧 & DLLP)",
        pcie: "在 TLP 包头前加 12-bit 序列号 (Seq=0x01A)，尾部加 32-bit LCRC 校验构成完整的 L2 Frame，检查 Credit > 0 后压入 Replay Buffer（控制确认用 DLLP 帧）。",
        packet: "[L2 Frame: Seq:01A + TLP Packet + 32b LCRC]",
        i2c: "I2C 帧单位极简：每传输 8-bit Byte 后附加第 9 位 ACK/NACK 应答位，无硬件 CRC 与重传缓冲。"
      },
      {
        layer: "L1 物理层 · PDU: Bit / Symbol / Electrical Signal",
        pcie: "前后包上 STP/END 帧定界符号 → 经 Gen2 8b/10b 编码成 10-bit Symbol 比特流（内嵌时钟）→ 经 1 对 5 GT/s 差分线 TX± 发射电信号！",
        packet: "[STP] [10-bit 8b/10b Symbols → 5GT/s 差分比特流] [END]",
        i2c: "SCL 输出 100kHz~400kHz 时钟方波，SDA 开漏线逐 Bit 吐出高低电平。"
      },
      {
        layer: "FPGA Endpoint 逐层解包 → 回传 0x20251209",
        pcie: "04:00.0 L1 解 Symbol → L2 校 Frame LCRC 并回 ACK DLLP → L3/L4 译码 BAR0+0x08 → 封装 CplD Packet (Tag=7, Data=0x20251209) 原路返回 CPU，L6 解码为编译日期 2025.12.9！",
        packet: "[CplD Packet | Tag=7 | 0x20251209] → L7 Message: 2025.12.9 ✅",
        i2c: "从机拉低 ACK → 主机发 Repeated START 切读模式 → 逐 Bit 回传字节 → 主机发 NACK + STOP 结束。"
      }
    ];

    const pduRows = [
      { l: "L7 应用层", osi: "Message / Application Data", alias: "应用报文 / 业务语义", pcie: "驱动读写意图（如读 FPGA 编译日期、i2cget 读光模块温度）", i2c: "光模块 DOM 温度值 / 传感器业务含义", vesta: "version_date = 2025.12.9" },
      { l: "L6 表示层", osi: "Data / Encoded Struct", alias: "字节序 / 位域 / 编码表示", pcie: "BAR0 MMIO 32-bit 小端字、BCD/位域编码、RO/RW/RC/RW1C 语义", i2c: "寄存器页偏移 + 大/小端字节排列", vesta: "0x5e000008 → 0x20251209 (小端 BCD)" },
      { l: "L5 会话层", osi: "Session / Control Context", alias: "对话建立 / 发现 / 电源态", pcie: "DFS 枚举发现、BDF 身份坐标、Capability 链表、D0–D3 会话态", i2c: "静态 7-bit 从机地址约定 / DT 绑定", vesta: "BDF 04:00.0 (1dee:4c11) 绑定驱动" },
      { l: "L4 传输层", osi: "Segment / Datagram / Stream", alias: "TCP 段·字节流 / UDP 数据报", pcie: "Split Transaction（分离事务）：靠 Requester ID + Tag 配对请求与完成并保序", i2c: "单次阻塞事务 (START → Addr → Data → STOP)", vesta: "MRd (Tag=7) ↔ CplD (Tag=7) + Read-back 保序" },
      { l: "L3 网络层", osi: "Packet", alias: "分组 / 路由数据包 (IP包)", pcie: "TLP (Transaction Layer Packet)：含 3DW/4DW 地址/ID/隐式路由头", i2c: "7-bit / 10-bit 从机地址寻址字节", vesta: "3DW MRd TLP (Address = 0x5e000008)" },
      { l: "L2 数据链路层", osi: "Frame", alias: "链路帧 (以太网帧)", pcie: "L2 封装帧 [SeqNum(12b) + TLP + LCRC(32b)] & 点对点控制帧 DLLP (ACK/NAK/UpdateFC)", i2c: "Byte + ACK 帧单元（8 bit 数据 + 第 9 位 ACK/NACK）", vesta: "零 BadDLLP / 零 Replay 重传健康帧流" },
      { l: "L1 物理层", osi: "Bit / Symbol / Signal", alias: "比特流 / 编码符号 / 物理波形", pcie: "8b/10b Symbol (Gen1/2) 或 128b/130b Block (Gen3) + TS1/TS2 有序集 + 差分信号", i2c: "SCL/SDA 开漏高低电平 Bit 与 START/STOP 边沿", vesta: "Gen2 x1 5GT/s 8b/10b Symbol + 100MHz REFCLK" }
    ];

    const nodes = [
      { id: "rc", label: "CPU / Root Complex", sub: "ARM64 8-Core | ECAM 0x40000000", detail: "主机根复合体，负责把 CPU 访存翻译为 PCIe TLP，并管理整棵 PCIe 树与 GIC ITS 中断接收。" },
      { id: "rp1", label: "00:01.0 Root Port", sub: "Cadence dc08", detail: "Bus primary=00, secondary=02, subordinate=02。下挂交换芯片 ASIC 02:00.0。" },
      { id: "asic", label: "02:00.0 交换芯片 ASIC", sub: "cb10:9200 | Gen2 x4 | MSI-X", detail: "辅助对比设备：64-bit 64MiB BAR0 + 16KiB BAR2，具备 [d0] MSI-X Count=8 与 ARI 能力，驱动 linux_dal。" },
      { id: "rp3", label: "00:03.0 Root Port", sub: "Cadence dc16 (Cap x8 → Sta x1)", detail: "核心教学链路的上游根端口：DevCap MPS=256B，Memory Behind Bridge 5e000000-5effffff (16MiB)。" },
      { id: "fpga", label: "04:00.0 核心 FPGA ★", sub: "1dee:4c11 → ASIC-A 0000:0A01", detail: "本课程主角！Gen2 x1, 16MiB BAR0, 实机 MSI 32/32 + 15路 I2C (daminglake)；演进目标 ASIC-A：MSI-X + 85路 I2C + Magic=0x5a。" }
    ];

    let cur = 0;
    el.innerHTML = `
      <div class="lab-grid-2">
        <div class="lab-card">
          <div class="lab-card-header">
            <span>🧅 协议栈洋葱剥离器（PCIe vs I2C 同步演示）</span>
            <div class="btn-group">
              <button class="btn btn-sm" id="m0-prev">上一步</button>
              <button class="btn btn-sm btn-primary" id="m0-next">下一步 ▶</button>
            </div>
          </div>
          <div class="step-pills" id="m0-pills"></div>
          <div id="m0-stage" class="onion-stage"></div>
        </div>
        <div class="lab-card">
          <div class="lab-card-header">
            <span>🌳 vesta 实机 PCIe 拓扑图（点击节点观测真机快照）</span>
          </div>
          <div class="topo-tree" id="m0-topo"></div>
          <div class="topo-detail" id="m0-topo-detail"></div>
        </div>
      </div>

      <!-- 新增：OSI 7 层信息表达单元 (PDU: Bit / Symbol / Frame / Packet / Segment / Stream / Message) 对照 -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>📦 OSI 7 层「信息表达单元（PDU）」全景对照：Bit / Symbol / Frame / Packet / Segment / Stream / Message</span>
        </div>
        <p class="hint-text" style="margin:0 0 10px;">平时大家常混用“帧、包、段、流、比特”，但在 OSI 与 PCIe 中每个词严格对应特定层级。<strong>同一份数据（vesta 编译日期 <code>0x20251209</code>）自上而下穿过 7 层时会经历完整的形态变形：</strong></p>
        <div style="overflow-x:auto;">
          <table class="mini-table pdu-table">
            <thead>
              <tr><th>OSI 层级</th><th>标准 PDU 表达单元</th><th>PCIe 对应信息形态 ★</th><th>I2C 对应形态</th><th>vesta 04:00.0 实例</th></tr>
            </thead>
            <tbody>
              ${pduRows.map(r => `
                <tr>
                  <td><b>${r.l}</b></td>
                  <td><code class="pdu-pill">${r.osi}</code><br><small style="color:var(--text-muted)">${r.alias}</small></td>
                  <td>${r.pcie}</td>
                  <td>${r.i2c}</td>
                  <td><code>${r.vesta}</code></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>

      <!-- 新增：理解总线的四维方法论 & 四协议横向对比（融合自 pcie-training 资料） -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🌐 宏观视角：理解一切总线的「四维思维框架」&amp; 四大协议横向对比</span>
        </div>
        <div class="four-dim-grid">
          <div class="four-dim-card"><strong>1. 层次 (Layer)</strong><span>协议分几层？层间接口是什么？报错属于物理/链路还是事务层？（参考 OSI 7 层）</span></div>
          <div class="four-dim-card"><strong>2. 角色 (Role)</strong><span>Root Complex (CPU 代理)、Switch (扇出)、Bridge (跨总线)、Endpoint (外设) 各自职责边界。</span></div>
          <div class="four-dim-card"><strong>3. 通讯模型</strong><span>为何 PCIe 分包+有 Switch 却不是去中心化网？因它解决的是 CPU-IO 耦合问题并兼容 PCI 树形软件模型！</span></div>
          <div class="four-dim-card"><strong>4. 管理 (Management)</strong><span>确定“谁是谁”(BDF 枚举)、路怎么走 (路由/BAR 窗口分配)——通信之外的必要治理开销。</span></div>
        </div>
        <div style="overflow-x:auto;margin-top:10px;">
          <table class="mini-table">
            <thead>
              <tr><th>对比维度</th><th>I2C (板级慢速控制)</th><th>PCIe (CPU-IO 高速树) ★</th><th>RapidIO (板级去中心化)</th><th>TCP/IP over Ethernet</th></tr>
            </thead>
            <tbody>
              <tr><td><b>软件协议栈开销</b></td><td>低（驱动直接控时序）</td><td><b>低/中</b>（L1–L3 全硬件实现，软件只写驱动）</td><td>低（L1–L3 硬件实现）</td><td>高（L3/L4 靠软件 TCP/IP 协议栈）</td></tr>
              <tr><td><b>硬件纠错重传</b></td><td>无（靠软件重试）</td><td><b>支持</b>（L2 Replay Buffer 自动重传）</td><td>支持</td><td>底层尽力而为（靠上层 TCP 重传）</td></tr>
              <tr><td><b>拓扑与对等互联</b></td><td>共享总线（单主多从）</td><td><b>PCI 树形</b>（以 CPU/RC 为中心）</td><td>任意拓扑（支持点对点对等）</td><td>任意网络（机间长距离通信）</td></tr>
              <tr><td><b>最大有效载荷</b></td><td>无硬上限（慢速字节流）</td><td><b>最大 4096 B</b>（常见 MPS 128/256/512 B）</td><td>256 B（小包降抖动）</td><td>1500 B（巨帧 9100 B）</td></tr>
              <tr><td><b>打包效率 (256B)</b></td><td>~88.9%（每字节 1b ACK）</td><td><b>≈ 82%</b>（类内存随机读写界面）</td><td>92% ~ 94%</td><td>≈ 79%（TCP/IP 包头开销大）</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    function drawStep() {
      const st = steps[cur];
      el.querySelector("#m0-pills").innerHTML = steps.map((s, i) =>
        `<button class="pill ${i === cur ? "active" : ""}" data-i="${i}">${i + 1}. ${s.layer.split(" ")[0]}</button>`
      ).join("");
      el.querySelector("#m0-stage").innerHTML = `
        <div class="stage-badge">${st.layer}</div>
        <div class="packet-box"><code>${st.packet}</code></div>
        <div class="dual-note">
          <div class="note-pcie"><strong>PCIe 动作：</strong>${st.pcie}</div>
          <div class="note-i2c"><strong>I2C 对标：</strong>${st.i2c}</div>
        </div>
      `;
      el.querySelectorAll("#m0-pills .pill").forEach(b => {
        b.onclick = () => { cur = +b.dataset.i; drawStep(); };
      });
    }

    let selNode = "fpga";
    function drawTopo() {
      el.querySelector("#m0-topo").innerHTML = nodes.map(n => `
        <div class="topo-node ${n.id === selNode ? "active" : ""} ${n.id === "fpga" ? "highlight-fpga" : ""}" data-id="${n.id}">
          <div class="topo-node-title">${n.label}</div>
          <div class="topo-node-sub">${n.sub}</div>
        </div>
      `).join("");
      const info = nodes.find(n => n.id === selNode);
      el.querySelector("#m0-topo-detail").innerHTML = `<strong>${info.label}</strong><p>${info.detail}</p>`;
      el.querySelectorAll(".topo-node").forEach(d => {
        d.onclick = () => { selNode = d.dataset.id; drawTopo(); };
      });
    }

    el.querySelector("#m0-prev").onclick = () => { cur = (cur - 1 + steps.length) % steps.length; drawStep(); };
    el.querySelector("#m0-next").onclick = () => { cur = (cur + 1) % steps.length; drawStep(); };
    drawStep();
    drawTopo();
  }

  // =========================================================================
  // M1: LTSSM 状态机单步调试器 (含精确速率/频率轨迹) + 有效带宽计算器
  // =========================================================================
  function renderM1(el) {
    const ltssm = [
      {
        id: "Detect",
        title: "1. Detect",
        rate: "0 GT/s",
        clk: "仅 REFCLK 100 MHz 稳定（无高速数据流）",
        enc: "Electrical Idle（模拟 RC 充放电探测）",
        bw: "0 MB/s",
        desc: "发送端向差分线注入低频共模跳变，测量充电时间常数检测对端 50Ω 终端电阻（Receiver Detection）。若 FPGA Bitstream 尚未加载完成，此处探测不到对端即判空！",
        lnk: "Speed: -- | Width: -- | DLActive-"
      },
      {
        id: "Polling",
        title: "2. Polling",
        rate: "2.5 GT/s",
        clk: "位时钟 2.5 GHz（基频 1.25 GHz，100MHz × 25）",
        enc: "Gen1 8b/10b（强制全代际通用“普通话”）",
        bw: "0 MB/s（仅传 TS1/TS2 训练序列）",
        desc: "强制锁定 Gen1 2.5 GT/s 互发 TS1/TS2，完成比特锁定（Bit Lock）、符号锁定（Symbol Lock）与差分极性自动翻转。此时尚不知道对端支持 Gen2/Gen3。",
        lnk: "Speed: 2.5GT/s (训练中) | Width: 训练中"
      },
      {
        id: "Configuration",
        title: "3. Config",
        rate: "2.5 GT/s",
        clk: "位时钟 2.5 GHz（仍不变速！）",
        enc: "Gen1 8b/10b（TS1/TS2 交换能力）",
        bw: "0 MB/s（仅传 TS1/TS2 训练序列）",
        desc: "继续在 2.5 GT/s 下协商链路宽度（00:03.0 Cap x8 与 04:00.0 Cap x1 在此收敛为 x1）、Lane 编号与去偏斜，并在 Data Rate Identifier 字段中互相宣告“我最高支持 5 GT/s”。",
        lnk: "Speed: 2.5GT/s | Width: x1 (收敛) | 宣告支持 5GT/s"
      },
      {
        id: "L0_init",
        title: "4. 初始 L0",
        rate: "2.5 GT/s",
        clk: "位时钟 2.5 GHz",
        enc: "Gen1 8b/10b",
        bw: "理论 250 MB/s (x1)",
        desc: "链路先以最稳妥的 2.5 GT/s 进入正常激活态 L0。检测到对端也支持 5 GT/s 且 LnkCtl2 Target Link Speed = 5GT/s 后，硬件立即主动发起升档！",
        lnk: "Speed: 2.5GT/s | Width: x1 | 准备发起升速"
      },
      {
        id: "Recovery",
        title: "5. Recovery.Speed",
        rate: "2.5→5 GT/s",
        clk: "短暂 Electrical Idle → PLL 重锁 5.0 GHz",
        enc: "Gen2 保持 8b/10b（若 Gen3 则切 128b/130b 并跑均衡）",
        bw: "0 MB/s（重锁/重训）",
        desc: "真正执行“升档提速”的环节（PCIe Base 3.0 §4.2.6.4）！双方短暂静默，PLL 重新锁定至 5.0 GHz，再发 TS1/TS2 验证高速信号眼图质量，成功后重返 L0。",
        lnk: "Speed: 2.5GT/s → 5.0GT/s 切换中 | Train+"
      },
      {
        id: "L0_gen2",
        title: "6. 稳态 L0",
        rate: "5.0 GT/s",
        clk: "位时钟 5.0 GHz（基频 2.5 GHz，100MHz × 50）",
        enc: "Gen2 8b/10b",
        bw: "有效 500 MB/s (Gen2 x1)",
        desc: "提速成功！链路稳定运行在 Gen2 5.0 GT/s x1，数据链路层完成 InitFC 信用流控初始化后，开始正常高速收发业务 TLP/DLLP（匹配 vesta 04:00.0 与 ASIC-A 实况）。",
        lnk: "Speed: 5GT/s (ok), Width: x1 (ok) | L0 稳态"
      }
    ];
    let idx = 0;
    let fault = null; // null | "fpga" | "speed"

    el.innerHTML = `
      <div class="lab-grid-2">
        <div class="lab-card">
          <div class="lab-card-header">
            <span>⚡ LTSSM 状态机与变速轨迹调试器（0 → 2.5 → 5.0 GT/s）</span>
            <div class="btn-group">
              <button class="btn btn-sm btn-primary" id="m1-step">推进一步 ▶</button>
              <button class="btn btn-sm btn-warn" id="m1-fault-fpga">注入：Detect失败(FPGA未加载)</button>
              <button class="btn btn-sm btn-danger" id="m1-fault-speed">注入：提速失败(降速2.5GT/s)</button>
              <button class="btn btn-sm" id="m1-reset">复位 PERST#</button>
            </div>
          </div>
          <div class="ltssm-track" id="m1-track"></div>
          <div class="ltssm-box" id="m1-box"></div>
        </div>
        <div class="lab-card">
          <div class="lab-card-header">
            <span>📊 编码开销与有效带宽计算器（对比 I2C）</span>
          </div>
          <div class="calc-controls">
            <label>PCIe 代际：
              <select id="m1-gen">
                <option value="1">Gen1 (2.5 GT/s, 8b/10b) ← Polling/Config 握手速率</option>
                <option value="2" selected>Gen2 (5.0 GT/s, 8b/10b) ← vesta/ASIC-A 稳态</option>
                <option value="3">Gen3 (8.0 GT/s, 128b/130b)</option>
              </select>
            </label>
            <label>链路宽度：
              <select id="m1-width">
                <option value="1" selected>x1 ← 04:00.0 FPGA</option>
                <option value="4">x4 ← 02:00.0 ASIC</option>
                <option value="8">x8 ← 00:03.0 Root Port Cap</option>
                <option value="16">x16 (GPU/网卡)</option>
              </select>
            </label>
          </div>
          <div class="calc-result" id="m1-calc-res"></div>
        </div>
      </div>
    `;

    function drawLtssm() {
      el.querySelector("#m1-track").innerHTML = ltssm.map((s, i) => {
        const isActive = !fault && i === idx;
        const isFault = (fault === "fpga" && i === 0) || (fault === "speed" && i === 4);
        const isFallback = fault === "speed" && i === 3;
        return `
          <div class="ltssm-node ${isActive ? "active" : ""} ${isFault ? "fault" : ""} ${isFallback ? "fallback" : ""}" data-i="${i}">
            <div class="ltssm-name">${s.title}</div>
            <div class="ltssm-rate">${s.rate}</div>
          </div>
        `;
      }).join("");

      if (fault === "fpga") {
        el.querySelector("#m1-box").innerHTML = `
          <div class="alert-danger"><strong>⚠ 故障 1（Detect 阶段失败 · 0 GT/s）：</strong>主板释放 PERST# 过早，FPGA 仍在从 Flash 加载 Bitstream，PCIe 硬核无 50Ω 端接电阻！Root Port 探测不到对端即判定槽位为空，系统启动后 <code>lspci</code> 中完全看不到 <code>04:00.0</code>！</div>
          <div class="mono-line" style="margin-top:8px;">LnkSta: Speed 2.5GT/s, Width x0, DLActive- (No Endpoint Detected)</div>
        `;
      } else if (fault === "speed") {
        el.querySelector("#m1-box").innerHTML = `
          <div class="alert-danger"><strong>⚠ 故障 2（Recovery.Speed 提速失败 → 自动降速保底）：</strong>Detect / Polling / Configuration 在 <code>2.5 GT/s</code> 下全部正常通过，但在 <code>Recovery.Speed</code> 切换至 <code>5.0 GT/s</code> 时因走线损耗过大或 100MHz REFCLK 抖动超标导致重锁失败！LTSSM 自动回退至 Gen1 <code>2.5 GT/s</code> 保底运行（有效带宽腰斩至 250 MB/s）。</div>
          <div class="mono-line" style="margin-top:8px;">LnkCap: Speed 5GT/s, Width x1 | LnkSta: Speed 2.5GT/s (downgraded), Width x1 (ok)</div>
        `;
      } else {
        const s = ltssm[idx];
        el.querySelector("#m1-box").innerHTML = `
          <div class="ltssm-specs">
            <div><span>线上速率</span><strong>${s.rate}</strong></div>
            <div><span>位时钟 / 频率</span><strong>${s.clk}</strong></div>
            <div><span>编码方式</span><strong>${s.enc}</strong></div>
            <div><span>业务带宽</span><strong>${s.bw}</strong></div>
          </div>
          <p style="margin:8px 0;"><strong>${s.title}</strong>：${s.desc}</p>
          <div class="mono-line">LnkSta 观测：${s.lnk}</div>
        `;
      }
      el.querySelectorAll(".ltssm-node").forEach(n => {
        n.onclick = () => { fault = null; idx = +n.dataset.i; drawLtssm(); };
      });
    }

    function drawCalc() {
      const gen = +el.querySelector("#m1-gen").value;
      const w = +el.querySelector("#m1-width").value;
      const rawGt = gen === 1 ? 2.5 : gen === 2 ? 5.0 : 8.0;
      const effRatio = gen === 3 ? (128 / 130) : (8 / 10);
      const effGbps = rawGt * effRatio * w;
      const effMBs = (effGbps * 1000) / 8;
      const overhead = ((1 - effRatio) * 100).toFixed(2);
      const vsI2c = Math.round((effMBs * 1024) / 45); // I2C 400kHz ~45 KB/s
      el.querySelector("#m1-calc-res").innerHTML = `
        <div class="metric-row">
          <div class="metric"><span>编码方案</span><strong>${gen === 3 ? "128b/130b" : "8b/10b"}</strong><small>编码损耗 ${overhead}%</small></div>
          <div class="metric"><span>单向有效带宽</span><strong>${effMBs.toFixed(1)} MB/s</strong><small>${effGbps.toFixed(2)} Gbps</small></div>
          <div class="metric"><span>对比 400kHz I2C</span><strong>≈ ${vsI2c.toLocaleString()} ×</strong><small>I2C 约 45 KB/s</small></div>
        </div>
        <p class="hint-text">为什么 Gen3 带宽从 Gen2 5GT/s 仅提频 1.6 倍到 8GT/s，有效吞吐却几乎翻倍（500 → 984.6 MB/s per lane）？秘密就在把 8b/10b (20% 损耗) 换成了 128b/130b (1.54% 损耗)！</p>
      `;
    }

    el.querySelector("#m1-step").onclick = () => { fault = null; idx = (idx + 1) % ltssm.length; drawLtssm(); };
    el.querySelector("#m1-fault-fpga").onclick = () => { fault = "fpga"; drawLtssm(); };
    el.querySelector("#m1-fault-speed").onclick = () => { fault = "speed"; drawLtssm(); };
    el.querySelector("#m1-reset").onclick = () => { fault = null; idx = 0; drawLtssm(); };
    el.querySelector("#m1-gen").onchange = drawCalc;
    el.querySelector("#m1-width").onchange = drawCalc;
    drawLtssm();
    drawCalc();
  }

  // =========================================================================
  // M2: Replay Buffer & Credit 流控水位模拟器
  // =========================================================================
  function renderM2(el) {
    let seq = 1;
    let credits = 4;
    const maxCredits = 4;
    let replayBuf = [];
    let rxLog = ["系统就绪：InitFC 完成，对端通告 Posted Header Credit = 4。"];

    el.innerHTML = `
      <div class="lab-card">
        <div class="lab-card-header">
          <span>🛡️ L2 数据链路层：Replay Buffer 重传与 Credit 流控实验室</span>
          <div class="btn-group">
            <button class="btn btn-sm btn-primary" id="m2-send">发送 TLP (正常)</button>
            <button class="btn btn-sm btn-danger" id="m2-drop">发送并模拟 LCRC 错包</button>
            <button class="btn btn-sm btn-success" id="m2-ack">对端消费并发 ACK + UpdateFC</button>
            <button class="btn btn-sm" id="m2-reset">重置</button>
          </div>
        </div>
        <div class="m2-board">
          <div class="m2-panel">
            <h4>发送端 Replay Buffer (等待 ACK)</h4>
            <div id="m2-replay" class="slot-list"></div>
          </div>
          <div class="m2-panel">
            <h4>接收端剩余 Credit 额度 (<span id="m2-cr-num">4</span> / ${maxCredits})</h4>
            <div id="m2-credits" class="credit-bar"></div>
            <p class="hint-text">当 Credit = 0 时，发送端硬件自动暂停发包，绝不发生接收缓冲溢出（对比 I2C 的 Clock Stretching 拉低 SCL）。</p>
          </div>
        </div>
        <div class="event-log" id="m2-log"></div>
      </div>
    `;

    function draw() {
      el.querySelector("#m2-cr-num").textContent = credits;
      el.querySelector("#m2-credits").innerHTML = Array.from({ length: maxCredits }, (_, i) =>
        `<div class="credit-cell ${i < credits ? "avail" : "used"}">${i < credits ? "Credit 可用" : "已占用"}</div>`
      ).join("");
      el.querySelector("#m2-replay").innerHTML = replayBuf.length
        ? replayBuf.map(p => `<div class="slot-item ${p.corrupted ? "corrupted" : ""}">Seq #${p.seq} ${p.corrupted ? "(LCRC错→待重传)" : "(在途/待ACK)"}</div>`).join("")
        : `<div class="empty-slot">Replay Buffer 为空（所有在途包均已确认）</div>`;
      el.querySelector("#m2-log").innerHTML = rxLog.slice(-5).map(l => `<div>${l}</div>`).join("");
    }

    el.querySelector("#m2-send").onclick = () => {
      if (credits <= 0) {
        rxLog.push("⛔ [流控暂停] 剩余 Credit=0！发送端暂停下发新 TLP，等待对端返回 UpdateFC DLLP。");
      } else {
        credits--;
        replayBuf.push({ seq: seq++, corrupted: false });
        rxLog.push(`▶ 发送 TLP Seq #${seq - 1}（消耗 1 Credit，副本压入 Replay Buffer）。`);
      }
      draw();
    };
    el.querySelector("#m2-drop").onclick = () => {
      if (credits <= 0) {
        rxLog.push("⛔ [流控暂停] Credit=0，先点击「对端消费并发 ACK + UpdateFC」释放额度。");
      } else {
        credits--;
        const s = seq++;
        replayBuf.push({ seq: s, corrupted: true });
        rxLog.push(`💥 发送 TLP Seq #${s} 途中遇干扰导致 LCRC 校验失败！接收端丢弃并立刻回传 NAK DLLP，AER CESta BadTLP+ 计数 +1！`);
        setTimeout(() => {
          replayBuf.forEach(p => { if (p.seq >= s) p.corrupted = false; });
          rxLog.push(`🔄 [硬件自动重传] 发送端收到 NAK，从 Replay Buffer 重放 Seq #${s} 起所有未确认包 —— 上层驱动完全无感！`);
          draw();
        }, 650);
      }
      draw();
    };
    el.querySelector("#m2-ack").onclick = () => {
      if (replayBuf.length === 0 && credits === maxCredits) {
        rxLog.push("ℹ 当前无待确认包且 Credit 已满。");
      } else {
        const last = replayBuf.length ? replayBuf[replayBuf.length - 1].seq : seq - 1;
        replayBuf = [];
        credits = maxCredits;
        rxLog.push(`✅ 接收端校验通过，回传 ACK(#${last}) + UpdateFC DLLP：清空 Replay Buffer，恢复 Credit=${maxCredits}！`);
      }
      draw();
    };
    el.querySelector("#m2-reset").onclick = () => {
      seq = 1; credits = maxCredits; replayBuf = [];
      rxLog = ["系统已重置：Credit = 4，Replay Buffer 清空。"];
      draw();
    };
    draw();
  }

  // =========================================================================
  // M3: TLP 组包工坊 & Posted Write 清中断保序陷阱
  // =========================================================================
  function renderM3(el) {
    el.innerHTML = `
      <div class="lab-grid-2">
        <div class="lab-card">
          <div class="lab-card-header"><span>📦 TLP 3DW 报文头组包工坊</span></div>
          <div class="calc-controls">
            <label>事务类型：
              <select id="m3-type">
                <option value="mwr">MWr (Memory Write - Posted)</option>
                <option value="mrd">MRd (Memory Read - Non-Posted)</option>
                <option value="cpld">CplD (Completion w/ Data)</option>
                <option value="cfgrd">CfgRd0 (Type 0 Config Read)</option>
              </select>
            </label>
            <label>目标地址 / 偏移：
              <input id="m3-addr" type="text" value="0x5E000100" />
            </label>
            <label>Tag (0–255)：
              <input id="m3-tag" type="number" min="0" max="255" value="12" />
            </label>
          </div>
          <div id="m3-tlp-view" class="tlp-diagram"></div>
        </div>
        <div class="lab-card">
          <div class="lab-card-header">
            <span>⚠️ Posted Write 保序陷阱演练 (REQ-FN-070)</span>
            <div class="btn-group">
              <button class="btn btn-sm btn-danger" id="m3-bad">演示：漏写读回屏障</button>
              <button class="btn btn-sm btn-success" id="m3-good">演示：加上 Read-back Flush</button>
            </div>
          </div>
          <div id="m3-order-view" class="order-timeline">
            <p class="hint-text">点击上方两个按钮，对比 FPGA 清中断（RW1C）时“发后即忘的 Posted Write”与“读回推刷屏障”的时序区别。</p>
          </div>
        </div>
      </div>
    `;

    function drawTlp() {
      const t = el.querySelector("#m3-type").value;
      const addr = el.querySelector("#m3-addr").value || "0x5E000100";
      const tag = Math.max(0, Math.min(255, +el.querySelector("#m3-tag").value || 0));
      const map = {
        mwr: { fmt: "010 (3DW w/ Data)", type: "00000", route: "地址路由 (Address)", posted: "Posted（发后即忘，无 Completion）", dw2: `Address = ${addr}`, extra: "携带 1 DW 数据载荷（例如向 FPGA 写中断清除位）" },
        mrd: { fmt: "000 (3DW No Data)", type: "00000", route: "地址路由 (Address)", posted: "Non-Posted（必须等 FPGA 回 CplD）", dw2: `Address = ${addr}`, extra: "CPU 发出读请求后可并发发其他请求，靠 Requester ID + Tag 匹配回包" },
        cpld: { fmt: "010 (3DW w/ Data)", type: "01010", route: "ID 路由 (按 Requester BDF 返回)", posted: "Completion（携带读回数据）", dw2: `Requester=00:00.0 | Tag=0x${tag.toString(16).padStart(2, "0")}`, extra: "Completer ID = 04:00.0 (FPGA)，状态码 SC (Successful Completion)" },
        cfgrd: { fmt: "000 (3DW No Data)", type: "00100", route: "ID 路由 (Target BDF = 04:00.0)", posted: "Non-Posted（枚举配置读）", dw2: `BDF=04:00.0 | RegOffset=0x00`, extra: "UEFI / Linux 读取配置空间 VendorID/DeviceID 与 Capability 链表" }
      };
      const m = map[t];
      el.querySelector("#m3-tlp-view").innerHTML = `
        <div class="tlp-dw"><span class="dw-lbl">DW0</span><span class="dw-cell">Fmt: ${m.fmt}</span><span class="dw-cell">Type: ${m.type}</span><span class="dw-cell">TC: 0</span><span class="dw-cell">Len: 1 DW</span></div>
        <div class="tlp-dw"><span class="dw-lbl">DW1</span><span class="dw-cell">ReqID / CplID: 00:00.0 / 04:00.0</span><span class="dw-cell">Tag: 0x${tag.toString(16).padStart(2, "0")}</span><span class="dw-cell">BE: 0x0F</span></div>
        <div class="tlp-dw"><span class="dw-lbl">DW2</span><span class="dw-cell wide">${m.dw2}</span></div>
        <div class="tlp-meta">
          <div><b>路由方式：</b>${m.route}</div>
          <div><b>事务属性：</b>${m.posted}</div>
          <div><b>工程说明：</b>${m.extra}</div>
        </div>
      `;
    }

    el.querySelector("#m3-bad").onclick = () => {
      el.querySelector("#m3-order-view").innerHTML = `
        <div class="timeline-step">1. CPU 执行 <code>iowrite32(1, INT_CLR)</code> → 生成 <b>Posted MWr TLP</b>，刚进 Root Complex 写缓冲 CPU 就以为“写完了”。</div>
        <div class="timeline-step">2. ISR 立刻返回 <code>IRQ_HANDLED</code>，CPU 开中断退出。</div>
        <div class="timeline-step danger">3. 💥 悲剧发生：MWr 还在路上排着队，FPGA 中断状态尚未清零（或新事件与延迟清零撞车），引发<b>幽灵二次中断</b>或<b>吞掉新事件</b>！</div>
      `;
    };
    el.querySelector("#m3-good").onclick = () => {
      el.querySelector("#m3-order-view").innerHTML = `
        <div class="timeline-step">1. CPU 执行 <code>iowrite32(1, INT_CLR)</code> → 发出 <b>Posted MWr TLP</b>。</div>
        <div class="timeline-step">2. 紧跟一条 <code>(void)ioread32(INT_STA)</code> → 发出 <b>Non-Posted MRd TLP</b>。</div>
        <div class="timeline-step ok">3. ✅ 依据 PCIe Base 3.0 表 2-34 保序规则：<b>后续读绝不能超车前面的 Posted 写</b>！硬件必须先让 MWr 彻底落盘清掉 FPGA 中断，才允许返回 CplD，CPU 拿到返回值再安全退出 ISR（完美满足 ASIC-A REQ-FN-070）！</div>
      `;
    };

    ["#m3-type", "#m3-addr", "#m3-tag"].forEach(s => {
      el.querySelector(s).oninput = drawTlp;
      el.querySelector(s).onchange = drawTlp;
    });
    drawTlp();
  }

  // =========================================================================
  // M4: PCI→PCIe 演进地层 + 可视化 Capability 链表追踪 + 间接寻址表全解 + DFS
  // =========================================================================
  function renderM4(el) {
    const hex = S().configSpace04Hex;
    const ind = S().indirectTables;

    // 1. PCI → PCIe 四代演进地层
    const eras = [
      {
        id: "e1", tag: "Era 1 · PCI 1.0/2.0", range: "0x00 – 0x3F (64 B)",
        title: "固定标准头 + CAM 间接端口 (0xCF8/0xCFC)",
        why: "早期 x86 用 2 步间接 I/O 端口（CAM）：先写 0xCF8 索引，再读写 0xCFC 数据。0xCF8 的 32-bit 位域中 Reg 仅占 Bit[7:2]（6 bit = 64 DW = 256 B），从数学上锁死了传统配置空间最大只有 256 字节！",
        vesta: "vesta 04:00.0 的 0x00–0x3F 完全沿用此布局（如 0x00=1dee:4c11, 0x10=BAR0 0x5e000000）。",
        bitDiagram: `
          <div class="cam-box">
            <div class="cam-title">CAM 0xCF8 (32-bit 配置地址寄存器) — 为什么传统 PCI 死卡 256 字节？</div>
            <div class="cam-bits">
              <div class="cam-seg s-en"><span>31</span><b>En=1</b></div>
              <div class="cam-seg s-res"><span>30:24</span><b>Rsvd (0)</b></div>
              <div class="cam-seg s-bus"><span>23:16</span><b>Bus (8b)</b></div>
              <div class="cam-seg s-dev"><span>15:11</span><b>Dev (5b)</b></div>
              <div class="cam-seg s-fn"><span>10:8</span><b>Func (3b)</b></div>
              <div class="cam-seg s-reg"><span>7:2</span><b>Reg (6b → 256B上限!)</b></div>
              <div class="cam-seg s-res"><span>1:0</span><b>00</b></div>
            </div>
          </div>`
      },
      {
        id: "e2", tag: "Era 2 · PCI 2.2/3.0", range: "0x40 – 0xFF (192 B)",
        title: "首次引入间接寻址：0x34 Capability 单向链表",
        why: "PM 电源管理、MSI、MSI-X 等新功能激增，64B 装不下且并非每个设备都有全部能力。于是改用 0x34 存“头指针”，按需串成单向链表（[CapID, NextPtr]）！",
        vesta: "vesta 04:00.0 在 0x34 填入 0x50 → 跳至 0x50 (MSI, Next=0x70) → 跳至 0x70 (PCIe Cap, Next=0x00 结束)。"
      },
      {
        id: "e3", tag: "Era 3 · PCIe 1.0–3.0", range: "0x100 – 0xFFF (3840 B)",
        title: "扩容至 4 KiB + 第二条扩展链表 + ECAM 内存映射",
        why: "256B 再次装不下 AER、ARI、ATS、SR-IOV！PCIe 废除 0xCF8 端口，改用 ECAM 内存映射：把 Reg 扩展为 Bit[11:0]（12 bit = 4096 B = 4 KiB），每个设备容量暴增 16 倍！",
        vesta: "vesta 整机 ECAM 映射在 0x40000000–0x4fffffff (256 MiB = 256 Bus × 32 Dev × 8 Func × 4 KiB)；04:00.0 在 0x100 挂 AER v2，02:00.0 一路串出 7 个扩展能力！",
        bitDiagram: `
          <div class="cam-box">
            <div class="cam-title">ECAM 物理内存地址编码 (相对于 ECAM_Base 0x40000000) — Reg 扩至 12 bit = 4 KiB！</div>
            <div class="cam-bits">
              <div class="cam-seg s-bus"><span>27:20</span><b>Bus (8b: 0–255)</b></div>
              <div class="cam-seg s-dev"><span>19:15</span><b>Dev (5b: 0–31)</b></div>
              <div class="cam-seg s-fn"><span>14:12</span><b>Func (3b: 0–7)</b></div>
              <div class="cam-seg s-ecam"><span>11:0</span><b>Reg Offset (12b → 4096 B = 4 KiB!)</b></div>
            </div>
          </div>`
      },
      {
        id: "e4", tag: "Era 4 · 大表外置", range: "Config BIR+Offset → BAR",
        title: "跨 BAR 二级间接寻址 Table（MSI-X / 自描述表）",
        why: "像 MSI-X 最多 2048 个向量 × 16B = 32 KiB，4KB 配置空间根本塞不下！于是配置空间只放索引 [BIR + Offset]，真正的大表放进 BAR 内存！",
        vesta: "ASIC-A 实机 07:00.0 (FT D3000) 的 [b0] MSI-X 用 BIR=0 + Offset=0x00800000 间接指向 BAR0(0x5e000000)+0x00800000 = 0x5e800000（busybox devmem 实测 0x5e800000..0x5e800080 读出 GIC ITS 门铃 0x36850040）；BAR0+0x0000 (Magic=0x5a) 自描述 85 路 I2C 目录表！"
      }
    ];

    // 2. 传统 256B 字段定义
    const fields = [
      { start: 0x00, end: 0x01, name: "Vendor ID (小端序)", val: "0x1DEE", note: "原始字节 ee 1d → 0x1dee（pci.ids 误标为 Biwin，实为上一代 FPGA；ASIC-A 改为永久固定 0x0000）。", group: "id" },
      { start: 0x02, end: 0x03, name: "Device ID (小端序)", val: "0x4C11", note: "原始字节 11 4c → 0x4c11（ASIC-A REQ-IF-060 改为永久固定 0x0A01）。", group: "id" },
      { start: 0x04, end: 0x05, name: "Command Register", val: "0x0406", note: "Bit1=1 (Mem+ 解码开启), Bit2=1 (BusMaster+ 允许发 MSI/DMA), Bit10=1 (DisINTx+ 禁用传统 INTx)。", group: "ctl" },
      { start: 0x06, end: 0x07, name: "Status Register", val: "0x0010", note: "Bit4=1 (Cap+ 表示支持 Capability 链表！软件看到此位为 1 才会去读 0x34 指针)。", group: "ctl" },
      { start: 0x08, end: 0x0b, name: "RevID + Class Code", val: "0x058000 (Rev 00)", note: "BaseClass=0x05 (Memory Controller), SubClass=0x80 (Other), ProgIF=0x00。ASIC-A 沿用此 Class。", group: "id" },
      { start: 0x0e, end: 0x0e, name: "Header Type", val: "0x00 (Type 0 Endpoint)", note: "Bit[6:0]=00 表示普通 Endpoint（非桥）；Bit7=0 表示单 Function 设备。", group: "id" },
      { start: 0x10, end: 0x13, name: "BAR0 (Base Address 0)", val: "0x5E000000 (32-bit Mem)", note: "低 4 位为 0x0 → 32-bit Non-prefetchable Memory；固件分配 16 MiB 窗口 0x5e000000–0x5effffff。", group: "bar" },
      { start: 0x2c, end: 0x2f, name: "Subsystem VID / ID", val: "0x10EE : 0x0007", note: "Xilinx Subsystem ID (ee 10 / 07 00)，ASIC-A 目标规格继续保持 0x10EE:0x0007。", group: "id" },
      { start: 0x34, end: 0x34, name: "Capabilities Pointer (链表头指针!)", val: "0x50", note: "0x34 存着第一个 Capability 的字节偏移 0x50。软件读出 0x50 后，直接跳转至偏移 0x50 开始遍历！", group: "cap" },
      { start: 0x40, end: 0x47, name: "⚠ 彩蛋：0x40 孤立 PM 字节 (未接入链表)", val: "01 50 c3 db ...", note: "注意看 0x40 是 PM Cap (ID=0x01, Next=0x50) 的硬件残影，但因为 0x34 入口直接填了 0x50 跳过了它，所以 lspci 不会列出 PM 能力——这就是链表指针的绝对权威！", group: "orphan" },
      { start: 0x50, end: 0x5f, name: "[50] MSI Capability (ID=0x05)", val: "ID=0x05 | Next=0x70 | MsgCtl=0x00DB", note: "0x50=05 (MSI), 0x51=70 (下一跳指针指向 0x70!), 0x52..53=db 00 (Enable+, 64bit+, Count=32/32), 0x54..5b=0x0000000029a30040 (ARM64 GIC ITS 门铃地址)。", group: "cap" },
      { start: 0x70, end: 0xa3, name: "[70] PCIe Capability (ID=0x10)", val: "ID=0x10 | Next=0x00 (链表终止)", note: "0x70=10 (PCIe Express Cap), 0x71=00 (Next=0x00 表示传统 256B 链表到此结束！)。后续含 DevCap(512B)/DevCtl(128B)/LnkSta(5GT/s x1)。", group: "cap" }
    ];

    // 3. 直观单步 Capability 链表追踪步骤
    const walkSteps = [
      {
        title: "Step 0 · 检查 Status[4]",
        range: [0x06, 0x07],
        ptrByte: 0x06,
        badge: "Status = 0x0010 (Cap+)",
        formula: "读 0x06..07 = 10 00 → Bit4 = 1，确认设备支持 Capability 链表 → 前往固定入口 0x34！",
        explain: "任何 PCI/PCIe 驱动遍历链表前，第一步都是查 0x06 Status 寄存器的 Bit 4（Capabilities List）。值为 1 说明 0x34 处的指针有效。"
      },
      {
        title: "Step 1 · 读链表入口 0x34",
        range: [0x34, 0x34],
        ptrByte: 0x34,
        badge: "0x34 字节 = 0x50",
        formula: "读偏移 0x34 得到 0x50（高 6 位对齐） ──▶ 跳转到偏移 0x50！（注意直接跳过了 0x40）",
        explain: "0x34 是整条链表的“头指针（Head Pointer）”。读出值为 0x50，因此软件直接跳过 0x40 的孤立 PM 字节，落点 0x50。"
      },
      {
        title: "Step 2 · 解析节点 0x50 (MSI)",
        range: [0x50, 0x5f],
        ptrByte: 0x51,
        badge: "0x50=0x05(MSI) | 0x51=0x70",
        formula: "读 0x50 = 0x05 (认出是 MSI 能力)，再读紧邻字节 0x51 = 0x70 ──▶ 跳转到偏移 0x70！",
        explain: "每个传统 Capability 节点前 2 字节格式统一：[Byte+0 = CapID, Byte+1 = NextPtr]。这里 0x50=0x05 是 MSI，0x51=0x70 指明了下一站坐标！"
      },
      {
        title: "Step 3 · 解析节点 0x70 (PCIe) 并终止",
        range: [0x70, 0xa3],
        ptrByte: 0x71,
        badge: "0x70=0x10(PCIe) | 0x71=0x00",
        formula: "读 0x70 = 0x10 (认出是 PCIe Capability)，再读 0x71 = 0x00 ──▶ 🛑 Next=0x00，传统链表终止！",
        explain: "0x70=0x10 宣告“这是一颗 PCIe 设备”（随后软件才会去探索 0x100 起步的 4KB 扩展配置空间！）。紧邻的 0x71=0x00 标志着 256B 内链表安全收尾。"
      }
    ];

    const dfsSteps = [
      { title: "Step 0: 起点 Bus 0", log: "UEFI PciBusDxe 从 Root Bus 0 开始扫描，发现 6 个 Type 1 Root Ports (00:00.0 ~ 00:05.0)。", b01: "P:0 S:? Sub:?", b03: "P:0 S:? Sub:?", ep04: "未发现" },
      { title: "Step 1: 深入 00:01.0", log: "配置 00:01.0: Primary=0, Secondary=2, Subordinate=0xFF → 下探发现 02:00.0 交换芯片 (Type 0) → 回溯锁死 Subordinate=2。", b01: "P:0 S:2 Sub:2", b03: "P:0 S:? Sub:?", ep04: "未发现" },
      { title: "Step 2: 深入 00:03.0", log: "扫描到 00:03.0 (Type 1 桥)：分配 Primary=0, Secondary=4, Subordinate=0xFF（先大开口准备向下递归）。", b01: "P:0 S:2 Sub:2", b03: "P:0 S:4 Sub:FF", ep04: "准备发起 CfgRd0..." },
      { title: "Step 3: 发现 04:00.0 FPGA！", log: "向 Bus 4 Dev 0 Func 0 发 CfgRd0 读偏移 0x00，读回 VID=0x1DEE (≠ 0xFFFF) 且 HeaderType=0x00 → 确认 FPGA Endpoint 存在！", b01: "P:0 S:2 Sub:2", b03: "P:0 S:4 Sub:FF", ep04: "已发现 1dee:4c11 ★" },
      { title: "Step 4: 回溯收口", log: "Bus 4 上其余设备号全返 0xFFFF，回溯将 00:03.0 的 Subordinate Bus Number 回填为 4！枚举完成，进入 BAR 分配。", b01: "P:0 S:2 Sub:2", b03: "P:0 S:4 Sub:4 ✅", ep04: "就绪 (BDF=04:00.0)" }
    ];

    function findField(offset) {
      return fields.find(f => offset >= f.start && offset <= f.end);
    }

    let eraIdx = 0;
    let walkIdx = 1; // 默认落在 Step 1 展示 0x34 -> 0x50
    let activeOffset = 0x34;
    let isWalking = true;
    let autoTimer = null;
    let indTab = "ext"; // "ext" | "msix" | "dfs"
    let extDev = "02";  // "02" | "04"
    let extIdx = 0;
    let dfsIdx = 0;

    el.innerHTML = `
      <!-- 板块 1：PCI → PCIe 配置空间四代演进地层 -->
      <div class="lab-card">
        <div class="lab-card-header">
          <span>🏛️ PCI → PCIe 配置空间演进史（为什么会有固定头 + 两套链表 + 跨 BAR 表？）</span>
        </div>
        <div class="era-strip" id="m4-era-strip"></div>
        <div class="era-detail" id="m4-era-detail"></div>
      </div>

      <!-- 板块 2：直观单步 Capability 链表追踪 + vesta 04:00.0 真实 256B Hex -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🔗 可视化 Capability 链表单步追踪器 × vesta 04:00.0 真实 256B Hex</span>
          <div class="btn-group">
            <button class="btn btn-sm" id="m4-w-prev">◀ 上一步</button>
            <button class="btn btn-sm btn-primary" id="m4-w-next">下一步 ▶</button>
            <button class="btn btn-sm btn-success" id="m4-w-auto">▶ 自动慢放</button>
          </div>
        </div>
        <div class="cap-chain-visual" id="m4-cap-visual"></div>
        <div class="cap-formula-bar" id="m4-cap-formula"></div>
        <div class="hex-layout" style="margin-top:12px;">
          <div class="hex-grid" id="m4-hex-grid"></div>
          <div class="hex-inspector" id="m4-inspector"></div>
        </div>
      </div>

      <!-- 板块 3：间接寻址表全景实验室（扩展链表 + 跨 BAR MSI-X 表 + DFS） -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>📚 间接寻址表实战拆解（全部源自 vesta 真机 Hex → 逐 bit 解码）</span>
          <div class="btn-group" id="m4-ind-tabs">
            <button class="btn btn-sm btn-primary" data-t="ext">① 4KB 扩展链表 (0x100→0x480)</button>
            <button class="btn btn-sm" data-t="msix">② 跨 BAR 间接表 (ASIC-A 07:00.0 MSI-X ★)</button>
            <button class="btn btn-sm" data-t="dfs">③ UEFI DFS 枚举沙箱</button>
          </div>
        </div>
        <div id="m4-ind-body"></div>
      </div>

      <!-- 板块 4：MSI-X 底层原理（Config Space + BAR Space 双向联动）& 寄存器级模拟触发 CPU 中断 -->
      <div class="lab-card" id="m4-msix-lab" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>⚡ MSI-X 底层全链路实验室（基于 ASIC-A 07:00.0 实机）：Config + BAR 寄存器操作 &amp; 模拟发中断</span>
          <div class="btn-group">
            <button class="btn btn-xs btn-primary" id="m4-mx-arch-arm">ARM64 GICv3 ITS (ASIC-A FT D3000: 0x36850040)</button>
            <button class="btn btn-xs" id="m4-mx-arch-x86">x86_64 LAPIC (0xFEE00000)</button>
          </div>
        </div>

        <!-- 板块 4 内部分页：设计思路 & 全局概念 | 两张表 & 静音屏蔽位 | 全链路 & 动手实验 -->
        <div class="msix-tabbar" id="m4-mx-tabs">
          <button class="msix-tab active" data-pane="design">🧭 设计思路 &amp; 全局概念扫盲</button>
          <button class="msix-tab" data-pane="format">📐 两张表 &amp; 静音屏蔽位（Mask / Function Mask）</button>
          <button class="msix-tab" data-pane="lab">🎬 全链路三部曲 &amp; 动手实验</button>
        </div>

        <!-- ===================== Tab 1：设计思路 & 全局概念 ===================== -->
        <div class="msix-pane active" data-pane="design">
          <div class="msix-section-banner">🧭 先建立全局观：MSI-X 要解决什么问题？按什么思路设计？每个概念“住”在哪里、谁写谁读？</div>

          <div class="msix-sub-title">① 痛点驱动的演进：INTx → MSI → MSI-X（PCIe Base 3.0 §6.1）</div>
          <div class="msix-evo-grid">
            <div class="msix-evo-card evo-intx">
              <div class="msix-evo-head">INTx（虚拟线）</div>
              <ul>
                <li><b>机制</b>：PCI 时代 4 根共享 INTA#–INTD# 物理线；PCIe 下退化为 <code>Assert_INTx / Deassert_INTx</code> Message 模拟电平（§6.1.2）。</li>
                <li><b>痛点</b>：<b>电平触发 + 多设备共享</b>，进 ISR 后要逐个询问“是不是你”；只有 1 路，无法区分中断源。</li>
                <li><b>vesta</b>：<code>04:00.0</code> / <code>02:00.0</code> 均为 <code>DisINTx+</code>（Command bit10），INTx 已被关闭。</li>
              </ul>
            </div>
            <div class="msix-evo-card evo-msi">
              <div class="msix-evo-head">MSI（一组地址 + 数据）</div>
              <ul>
                <li><b>机制</b>：配置空间里只有<b>一个</b> Message Address + <b>一个</b> Message Data；多向量靠设备改写 Data 低位，最多 32 个、必须 2 的幂且连续。</li>
                <li><b>痛点</b>：所有向量共用同一个目标地址 → 难以把不同向量分别绑到不同 CPU；逐向量屏蔽是<b>可选</b>的（MsgCtl bit8 Per-vector Masking Capable）。</li>
                <li><b>vesta</b>：<code>04:00.0</code> <code>MSI: Enable+ Count=32/32 <b>Maskable-</b></code> —— 32 路用满且<b>不能逐路静音</b>。</li>
              </ul>
            </div>
            <div class="msix-evo-card evo-msix">
              <div class="msix-evo-head">MSI-X（一张独立路由表）</div>
              <ul>
                <li><b>机制</b>：最多 2048 个表项，<b>每项独立</b> Address / Data / Mask；表本体与 PBA 放进 BAR 内存空间。</li>
                <li><b>收益</b>：每路可单独绑核、单独静音；逐向量屏蔽是<b>强制</b>特性（PCI 3.0 §6.8.3.5）。</li>
                <li><b>ASIC-A 实机（FT D3000 <code>07:00.0</code>）</b>：<code>[b0] MSI-X: Enable+ Count=417 Masked-</code>（<code>Table Size=0x1A0</code>），Vector Table 在 <code>BAR0+0x00800000</code>（<code>0x5e800000</code>），PBA 在 <code>BAR0+0x00900000</code>（<code>0x5e900000</code>），已全面启用！</li>
              </ul>
            </div>
          </div>

          <div class="msix-sub-title" style="margin-top:12px;">② MSI-X 的五条设计思路（WHY）</div>
          <div class="msix-principle-grid">
            <div class="msix-principle">
              <div class="mp-num">1</div>
              <div><b>中断 = 一次写内存</b>：一次 MSI-X 中断就是一条 DWORD <b>Posted Memory Write TLP</b>，只有边沿语义，没有电平触发（PCIe Base 3.0 §6.1.4）。不需要额外引脚；和 DMA 数据走同一条链路、同一个 TC 时遵守 Posted 保序，<b>中断不会抢在数据前面到达</b>（§6.1.4 Implementation Note “Synchronization of Data Traffic and MSI”）。规范要求 MSI/MSI-X TLP 的 <code>Relaxed Ordering</code> / <code>No Snoop</code> 属性必须为 0。</div>
            </div>
            <div class="msix-principle">
              <div class="mp-num">2</div>
              <div><b>配置空间只放“目录”，表本体放 BAR</b>：MSI-X Capability 只有 12 字节（Cap ID / MsgCtl / Table BIR+Offset / PBA BIR+Offset），大表放进 BAR。规范要求 MSI-X Table <b>不得与其他寄存器共用同一个 4 KB 自然对齐页</b>（PCI 3.0 §6.8.2 正文，因 CPU MMU 页属性和虚拟化 EPT/Stage-2 拦截的最小粒度均为 4 KB）——例如 ASIC-A <code>07:00.0</code> 将业务寄存器放在 <code>0x0000–0x4A9C</code>，而把 Table 独立隔离在 <code>+0x80_0000</code>、PBA 独立隔离在 <code>+0x90_0000</code>。</div>
            </div>
            <div class="msix-principle">
              <div class="mp-num">3</div>
              <div><b>路由权归软件，硬件只管查表</b>：设备并不知道 CPU 拓扑。Address / Data 由 OS 向中断控制器（ARM64 GIC ITS / x86 LAPIC）申请后填进表里，硬件只做“查表 → 照抄发包”。所以<b>同一份 FPGA 逻辑换到 x86 或 ARM64 都不用改</b>；每路地址独立，也就能逐路设置 <code>/proc/irq/N/smp_affinity</code>。</div>
            </div>
            <div class="msix-principle">
              <div class="mp-num">4</div>
              <div><b>静音而不丢</b>：两级屏蔽（MsgCtl <code>Function Mask</code> 总闸 + 每个表项的 <code>Mask Bit</code>）加 <b>PBA 记账</b>，屏蔽解除后硬件自动补发。ISR 可以按“先 Mask → 处理所有已知事件 → 再 Unmask”的方式运行：残留事件会触发补发，<b>既不丢中断，也不产生伪中断</b>（PCIe Base 3.0 §6.1.4 Implementation Note “Per Vector Masking”）。</div>
            </div>
            <div class="msix-principle">
              <div class="mp-num">5</div>
              <div><b>默认安全态</b>：复位后 <code>MSI-X Enable=0</code>、每个表项 <code>Mask=1</code>、<code>PBA=0</code>。驱动先把表填好，再逐项放行，<b>任何半配置状态都不会误发中断</b>。Linux 进一步做到“先置 Function Mask 再开 Enable，填完表再清 Function Mask”。</div>
            </div>
          </div>

          <div class="msix-sub-title" style="margin-top:12px;">③ 全局概念地图：三个空间 × 谁写谁读</div>
          <div class="msix-space-map">
            <div class="msix-space sp-cfg">
              <div class="msix-space-title">🗂️ Config Space（MSI-X Capability · 目录）</div>
              <div class="msix-space-item"><code>Cap+0x00 [7:0]</code> Cap ID = <b>0x11</b></div>
              <div class="msix-space-item"><code>Cap+0x02 [15]</code> <b>MSI-X Enable</b> 总开关</div>
              <div class="msix-space-item hl-mask"><code>Cap+0x02 [14]</code> <b>Function Mask</b> 全体静音总闸</div>
              <div class="msix-space-item"><code>Cap+0x02 [10:0]</code> Table Size = N−1（RO）</div>
              <div class="msix-space-item"><code>Cap+0x04</code> Table Offset[31:3] + BIR[2:0]（RO）</div>
              <div class="msix-space-item"><code>Cap+0x08</code> PBA Offset[31:3] + BIR[2:0]（RO）</div>
              <div class="msix-space-item"><code>0x04 Command [2]</code> BusMaster（发 MWr 的前提）</div>
            </div>
            <div class="msix-space-arrow">BIR + Offset<br>──▶<br>指向</div>
            <div class="msix-space sp-bar">
              <div class="msix-space-title">💾 BAR Space（表本体 · MMIO）</div>
              <div class="msix-space-item"><code>Table[i]+0x0/0x4</code> Message Address：<b>打给哪个物理地址</b></div>
              <div class="msix-space-item"><code>Table[i]+0x8</code> Message Data：<b>传什么数据</b></div>
              <div class="msix-space-item hl-mask"><code>Table[i]+0xC [0]</code> Vector Control.<b>Mask Bit</b>：<b>这一路是否静音</b></div>
              <div class="msix-space-item"><code>Table[i]+0xC [31:16]</code> 可选 TPH Steering Tag（PCIe 3.0 §7.7.1）</div>
              <div class="msix-space-item hl-pba"><code>PBA bit i</code> Pending：静音期间的“未接来电”（RO）</div>
            </div>
            <div class="msix-space-arrow">EP 发<br>MWr TLP<br>──▶</div>
            <div class="msix-space sp-cpu">
              <div class="msix-space-title">🖥️ CPU 侧中断控制器</div>
              <div class="msix-space-item">ARM64：GIC ITS 门铃 <code>GITS_TRANSLATER</code>（<b>ASIC-A FT D3000 实测 <code>0x36850040</code></b>；vesta D2000 为 <code>0x29a30040</code>），Data = EventID，结合 Requester ID 查表翻译成 LPI</div>
              <div class="msix-space-item">x86：LAPIC 窗口 <code>0xFEE0_0000</code>，Address 编码目标 CPU，Data 编码中断向量</div>
              <div class="msix-space-item">Linux：映射成 IRQ 号 → <code>request_irq()</code> → <code>/proc/interrupts</code> 计数</div>
            </div>
          </div>

          <div class="table-wrap" style="margin-top:10px;overflow-x:auto;">
            <table class="mini-table">
              <thead><tr><th>概念</th><th>位置</th><th>谁写</th><th>谁读</th><th>一句话理解</th></tr></thead>
              <tbody>
                <tr><td><b>Vector（向量）</b></td><td>Table 第 i 项</td><td>—</td><td>—</td><td>一路独立中断源，例如“第 7 路 I2C 完成”</td></tr>
                <tr><td><b>Table Size</b></td><td>MsgCtl[10:0]</td><td>硬件固化</td><td>系统软件</td><td>N−1 编码：ASIC-A 实机 <code>0x1A0</code> 表示 <b>417 路</b>，协议上限 <code>0x7FF</code> 表示 2048 路</td></tr>
                <tr><td><b>BIR + Offset</b></td><td>Cap+0x04 / +0x08</td><td>硬件固化</td><td>系统软件</td><td>表在哪个 BAR、BAR 内偏移多少（跨空间间接寻址）</td></tr>
                <tr><td><b>MSI-X Enable</b></td><td>MsgCtl bit15</td><td>系统软件</td><td>EP</td><td>总开关；规范禁止驱动拿它来临时屏蔽中断</td></tr>
                <tr><td><b>Function Mask</b></td><td>MsgCtl bit14</td><td>系统软件</td><td>EP</td><td>一键静音<b>全部</b>向量，不改写各项自己的 Mask Bit</td></tr>
                <tr><td><b>Message Address / Data</b></td><td>Table[i] DW0–DW2</td><td>内核 IRQ 子系统</td><td>EP</td><td>“打给谁 + 说什么”，由中断控制器分配</td></tr>
                <tr><td><b>Mask Bit</b></td><td>Table[i] DW3 bit0</td><td>内核 / 驱动</td><td>EP</td><td>单路静音，复位值为 1</td></tr>
                <tr><td><b>Pending Bit</b></td><td>PBA bit i</td><td>EP 硬件</td><td>软件只读</td><td>静音期间来了事件就置 1，解除静音后补发并清 0</td></tr>
                <tr><td><b>BusMaster</b></td><td>Command bit2</td><td>驱动 <code>pci_set_master()</code></td><td>EP</td><td>为 0 时 EP 无权发起 MWr，中断与 DMA 都发不出</td></tr>
                <tr><td><b>Requester ID</b></td><td>TLP Header</td><td>EP 自动填 BDF</td><td>GIC ITS / IOMMU</td><td>“是谁打来的”。ITS 按它校验并查表，CPU 用 devmem 伪造写不行</td></tr>
              </tbody>
            </table>
          </div>

          <div class="msix-sub-title" style="margin-top:12px;">④ 一次 MSI-X 中断的全局生命周期</div>
          <div class="msix-flow">
            <span class="mf-step">设备内部事件<br><small>如 I2C 帧完成</small></span><span class="mf-arrow">▶</span>
            <span class="mf-step">Enable==1 ?<br><small>Cap+0x02 bit15</small></span><span class="mf-arrow">▶</span>
            <span class="mf-step mf-mask">FuncMask | Mask[i] ?<br><small>是 → PBA[i]=1，等待</small></span><span class="mf-arrow">▶</span>
            <span class="mf-step">查 Table[i]<br><small>取 Addr / Data</small></span><span class="mf-arrow">▶</span>
            <span class="mf-step">BusMaster==1 ?<br><small>Command bit2</small></span><span class="mf-arrow">▶</span>
            <span class="mf-step mf-tlp">Posted MWr TLP<br><small>经 Root Port 上行</small></span><span class="mf-arrow">▶</span>
            <span class="mf-step">ITS / LAPIC<br><small>翻译成 IRQ</small></span><span class="mf-arrow">▶</span>
            <span class="mf-step mf-ok">CPU 进 ISR<br><small>清设备中断源 + 读回屏障</small></span>
          </div>

          <div class="alert-warn" style="margin-top:12px;">
            <strong>📜 规范版本考据（引用时必须注意）</strong>：本工程 <code>pcie-spec/PCI-Local-Bus-spec-Rev_30.pdf</code> §6.8.2 收录的是 MSI-X 的<b>早期形态</b>：表项只有 8 字节（Message Address + Message Data），<code>Mask Bit</code> 位于 Message Address 的 bit1、<code>Pending Bit</code> 位于 bit0，所有向量共用 Cap+0x04 的 Message Upper Address，MsgCtl <code>[14:11]</code> 为 Reserved，<b>既没有 Function Mask，也没有独立的 PBA</b>。
            <br>现代实现采用 PCI-SIG MSI-X ECN 修订后的形态：<b>16 字节表项 + Vector Control（bit0 = Mask）+ MsgCtl bit14 Function Mask + 独立 PBA</b>，Cap+0x04 / +0x08 分别为 Table / PBA 的 BIR+Offset。Linux 的 <code>PCI_MSIX_ENTRY_SIZE=16</code>、<code>PCI_MSIX_FLAGS_MASKALL=0x4000</code>，以及 ASIC-A <code>07:00.0</code> 实机 lspci 输出中的 <code>PBA: BAR=0 offset=00900000</code> 都对应这一形态。<code>PCI_Express_Base_r3.0_10Nov10.pdf</code> §7.7.1 “Vector Control for MSI-X Table Entries” 也以此为前提。<b>本教程的寄存器图一律按现代形态绘制。</b>
          </div>

          <div class="msix-pane-nav">
            <span class="hint-text" style="margin:0;">全局观建立完成！下一步拆解两张表的逐 bit 结构，彻底搞懂 <code>Mask Bit</code> 与 <code>Function Mask</code>。</span>
            <button class="btn btn-sm btn-primary" data-jump-pane="format">下一步：两张表 &amp; 静音屏蔽位 →</button>
          </div>
        </div>

        <!-- ===================== Tab 2：两张表 & 静音屏蔽位 ===================== -->
        <div class="msix-pane" data-pane="format">
        <!-- A. 一图看懂两张表：MSI-X Vector Table 与 PBA 精确内存格式 -->
        <div class="msix-section-banner">📐 第一步：先看懂 BAR 里的两张新增表 —— MSI-X Vector Table（路由通讯录）vs PBA（未接来电小红点）· PCI 3.0 §6.8.2</div>
        <div class="msix-format-grid">
          <!-- 左：MSI-X Vector Table 位图格式 -->
          <div class="msix-fmt-card fmt-vt">
            <div class="msix-fmt-head">
              <strong>① MSI-X Vector Table（路由目标表）</strong>
              <span class="attr-badge">驱动写 RW · EP 硬件读</span>
            </div>
            <p class="msix-fmt-analogy">💡 <b>大白话类比</b>：一张存在设备 BAR 内存里的<strong>“中断通讯录 + 免打扰开关”</strong>。每个中断向量独占 <b>16 字节（4 个 32-bit DW）</b>，记录“这路中断该打给哪个物理地址、传什么数据、现在是不是静音屏蔽”。</p>
            <div class="msix-fmt-meta">起始地址：<code>BAR[Table BIR] + Table Offset</code>（<b>ASIC-A 07:00.0 实机</b>：<code>0x5e000000 + 0x00800000 = 0x5e800000</code>，共 417 项）· 第 <code>i</code> 项偏移：<code>+ i × 0x10</code>（实测 <code>0x5e800000/10/20…80</code> 均为 <code>0x36850040</code>）</div>
            <div class="msix-bit-diagram">
              <div class="mbd-head"><span>偏移 (项内)</span><span>Bit 31 ────────── 位域结构 ────────── Bit 0</span><span>属性</span></div>
              <div class="mbd-row">
                <code>+0x00</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-addr" style="flex:7;"><b>Message Address Lower</b> [31:2] (门铃低32位)</span>
                  <span class="mbd-c c-ro" style="flex:1.5;">00 [1:0]</span>
                </div>
                <span class="mbd-rw">RW</span>
              </div>
              <div class="mbd-row">
                <code>+0x04</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-addr"><b>Message Address Upper</b> [31:0] (门铃高32位，如 0x00000000)</span>
                </div>
                <span class="mbd-rw">RW</span>
              </div>
              <div class="mbd-row">
                <code>+0x08</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-data"><b>Message Data</b> [31:0] (写给门铃的数据：ARM ITS EventID / x86 Vector)</span>
                </div>
                <span class="mbd-rw">RW</span>
              </div>
              <div class="mbd-row">
                <code>+0x0C</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-ro" style="flex:5;">RsvdP [31:1] (PCIe 3.0 TPH 可选 [31:16])</span>
                  <span class="mbd-c c-mask" style="flex:3.2;"><b>Bit 0: Mask</b> (复位=1!)</span>
                </div>
                <span class="mbd-rw">RW</span>
              </div>
            </div>
            <div class="msix-array-strip">
              <span><code>+0x00</code> Entry 0 (16B)</span>
              <span><code>+0x10</code> Entry 1 (16B)</span>
              <span><code>+0x20</code> Entry 2 (16B)</span>
              <span>…</span>
              <span><code>+(N-1)×0x10</code> Entry N-1 (最多 2048 项 = 32 KiB)</span>
            </div>
          </div>

          <!-- 右：PBA 表位图格式 -->
          <div class="msix-fmt-card fmt-pba">
            <div class="msix-fmt-head">
              <strong>② MSI-X PBA（Pending Bit Array 挂起位数组）</strong>
              <span class="attr-badge warn">EP 硬件写 · 软件只读 RO</span>
            </div>
            <p class="msix-fmt-analogy">💡 <b>大白话类比</b>：手机上的<strong>“未接来电小红点”</strong>！当第 <code>i</code> 路向量正开着免打扰（<code>Mask=1</code> 或 <code>FunctionMask=1</code>）时，硬件突然来中断发不出去——为了<b>绝不丢中断</b>，EP 硬件会把 <code>PBA Bit[i]</code> 点亮为 <b>1</b>；一旦软件清掉 Mask，EP 看见小红点立刻<b>自动补发中断</b>并把该位清回 <b>0</b>！</p>
            <div class="msix-fmt-meta">起始地址：<code>BAR[PBA BIR] + PBA Offset</code>（<b>ASIC-A 07:00.0 实机</b>：<code>0x5e000000 + 0x00900000 = 0x5e900000</code>，<code>devmem</code> 实测 <code>0x00000000</code>）· <b>每向量仅占 1 bit</b>（按 64-bit QWORD 排布）</div>
            <div class="msix-bit-diagram">
              <div class="mbd-head"><span>QWORD 偏移</span><span>64-bit Pending Bits（每 1 bit 对应 1 个向量）</span><span>属性</span></div>
              <div class="mbd-row">
                <code>+0x00 (QW0)</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-ro" style="flex:3;">Vec 63 .. Vec 4</span>
                  <span class="mbd-c c-pba" style="flex:1;">b3</span>
                  <span class="mbd-c c-pba" style="flex:1;">b2</span>
                  <span class="mbd-c c-pba" style="flex:1;">b1</span>
                  <span class="mbd-c c-pba hi" style="flex:1;"><b>b0</b></span>
                </div>
                <span class="mbd-rw">RO</span>
              </div>
              <div class="mbd-row">
                <code>+0x08 (QW1)</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-ro">Vec 127 ─────────────── … ─────────────── Vec 64</span>
                </div>
                <span class="mbd-rw">RO</span>
              </div>
              <div class="mbd-row">
                <code>+0xF8 (QW31)</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-ro">Vec 2047 ────────────── … ────────────── Vec 1984 (仅占 256B!)</span>
                </div>
                <span class="mbd-rw">RO</span>
              </div>
            </div>
            <div class="msix-pba-formula">
              <div><b>定位公式</b>：向量 <code>i</code> 的挂起位在 <code>PBA_Base + (i / 64) × 8</code> 的第 <code>(i % 64)</code> 位。</div>
              <div><b>关键注意</b>：PBA 是<b>纯只读（RO）</b>，软件不能手动写清它。Pending 只由硬件清零，有两种情况：① 屏蔽解除后 EP 补发完 <code>MWr TLP</code>；② 屏蔽期间软件已经把该向量的底层事件全部处理完，设备必须主动清掉 Pending，避免解除屏蔽后产生伪中断（PCI 3.0 §6.8.3.5）。</div>
            </div>
          </div>
        </div>

        <!-- A2. 深挖：所谓“静音屏蔽”到底是哪个 bit？ -->
        <div class="msix-section-banner">🔇 深挖：表项里“现在是不是静音屏蔽”指什么？由哪个 bit 控制？Function Mask 又是哪个 bit？</div>
        <div class="msix-mute-intro">
          <div><b>一句话理解“静音屏蔽”</b>：就是 <b>Mask（屏蔽）</b>——事件照常发生、硬件在 PBA 里照常记账，但设备<b>暂时不发</b> MSI-X <code>MWr TLP</code>；屏蔽解除后，设备把挂起的中断<b>自动补发</b>出来。它是“免打扰”，不是“挂断”。</div>
          <div style="margin-top:5px;">💡 <b>两级免打扰大白话类比</b>：<code>Table[i].Mask</code>（单路）= 给微信里<b>某一个联系人</b>开免打扰；<code>Function Mask</code>（全局）= 直接打开整部手机的<b>“总勿扰模式”</b>——一键静音本设备全部向量，但<b>绝不抹掉</b>每个联系人原本单独设置的免打扰状态！</div>
        </div>
        <div class="table-wrap" style="overflow-x:auto;margin-top:8px;">
          <table class="mini-table">
            <thead><tr><th>表项内 DW</th><th>偏移</th><th>字段</th><th>回答哪个问题</th></tr></thead>
            <tbody>
              <tr><td>DW0</td><td><code>+0x0</code></td><td>Message Address（低 32 位，<code>[1:0]</code> 固定为 0）</td><td>这路中断该打给<b>哪个物理地址</b></td></tr>
              <tr><td>DW1</td><td><code>+0x4</code></td><td>Message Upper Address</td><td>地址的高 32 位（64-bit 门铃）</td></tr>
              <tr><td>DW2</td><td><code>+0x8</code></td><td>Message Data</td><td>传<b>什么数据</b>（ITS 的 EventID / x86 的 Vector）</td></tr>
              <tr class="tr-hl"><td>DW3</td><td><code>+0xC</code></td><td>Vector Control：<b>bit0 = Mask Bit</b>，<code>[31:1]</code> 保留（PCIe 3.0 起 <code>[31:16]</code> 可存 TPH Steering Tag）</td><td>现在<b>是不是静音屏蔽</b></td></tr>
            </tbody>
          </table>
        </div>

        <div class="msix-mask-grid">
          <div class="msix-mask-card mk-vec">
            <div class="msix-mask-head">🔕 单路静音：Vector Control.<b>Mask Bit</b></div>
            <ul>
              <li><b>位置</b>：BAR 空间，<code>Table_Base + i×0x10 + 0xC</code> 的 <b>bit 0</b>。</li>
              <li><b>访问方式</b>：MMIO <code>writel()</code> / <code>readl()</code>，需要 Command.Mem=1。</li>
              <li><b>复位值</b>：<b>1</b>，即默认静音，驱动配置完才放行。</li>
              <li><b>作用范围</b>：只管第 <code>i</code> 路，其他向量不受影响。</li>
              <li><b>Linux</b>：<code>pci_msix_mask()</code> / <code>pci_msix_unmask()</code> 写 <code>PCI_MSIX_ENTRY_VECTOR_CTRL</code> 后读回刷新；<code>disable_irq()</code> → <code>irq_chip.irq_mask</code> 最终落到这个 bit。</li>
            </ul>
          </div>
          <div class="msix-mask-card mk-func">
            <div class="msix-mask-head">🔇 全体静音总闸：MsgCtl.<b>Function Mask</b></div>
            <div class="msix-bit-diagram">
              <div class="mbd-head"><span>Cap+0x02</span><span>16-bit Message Control 位域结构（Bit 15 ── Bit 0）</span><span>属性</span></div>
              <div class="mbd-row">
                <code>MsgCtl</code>
                <div class="mbd-cells">
                  <span class="mbd-c c-addr" style="flex:1.4;"><b>b15</b><br>Enable</span>
                  <span class="mbd-c c-mask" style="flex:2.2;"><b>b14: Function Mask</b><br>(全局总静音!)</span>
                  <span class="mbd-c c-ro" style="flex:1.3;">13:11<br>Rsvd</span>
                  <span class="mbd-c c-data" style="flex:2.6;"><b>10:0 Table Size</b><br>(N−1, RO)</span>
                </div>
                <span class="mbd-rw">RW/RO</span>
              </div>
            </div>
            <ul>
              <li><b>位置</b>：<b>配置空间</b> MSI-X Capability 的 Message Control（<code>Cap+0x02</code>，16-bit）的 <b>Bit 14</b>（复位值=0；<code>lspci</code> 中直接显示为 <code>Masked-</code> / <code>Masked+</code>）。</li>
              <li><b>核心含义</b>：该 PCIe Function 的<b>全设备总静音闸</b>。置 <code>1</code> 后，设备下<b>全部</b>（最多 2048 路）MSI-X 向量瞬间全部禁止发送 <code>MWr TLP</code>，期间来中断统一记在各自 <code>PBA[i]</code> 中；同时<b>不覆盖</b>各表项原本的 <code>Table[i].Mask</code>。</li>
              <li><b>为什么有了单路 Mask 还要 Function Mask？（3 大工程刚需）</b>：
                ① <b>初始化/切入 MSI-X 一次捂嘴</b>：内核 <code>msix_capability_init()</code> 先写 1 次 Config 置 <code>MASKALL(bit14) | ENABLE(bit15)</code>，填完所有 BAR 表项再清 <code>bit14</code> 放行，无需循环写 2048 次 BAR；
                ② <b>休眠 / 虚拟机热迁移 / 错误恢复</b>：需原子冻结整颗设备中断且完整保留每路原始 <code>Mask</code> 配置，恢复时清 1 个 bit 即原样还原；
                ③ <b>紧急止血与观测</b>：以 ASIC-A <code>07:00.0</code> 为例，MSI-X Cap 在 <code>0xB0</code> → MsgCtl 在 <code>0xB2–0xB3</code>（实机为 <code>0x81A0</code>：Enable+、Count=417、Masked-），bit14 就是<b>字节 <code>0xB3</code> 的 bit6</b>，可只读 <code>setpci -s 07:00.0 0xb2.w</code> 核验。</li>
            </ul>
          </div>
        </div>

        <div class="msix-formula-box">
          <div><b>第 i 路实际是否静音</b> = <code>Function Mask (MsgCtl bit14)</code> <b>OR</b> <code>Table[i].Mask (Vector Control bit0)</code></div>
          <div style="margin-top:3px;">两者任一为 1，就不发 MSI-X，只把 <code>PBA[i]</code> 置 1。前提是 <code>MSI-X Enable = 1</code>：Enable=0 时根本不走 MSI-X 流程。</div>
        </div>

        <div class="table-wrap" style="overflow-x:auto;margin-top:8px;">
          <table class="mini-table msix-truth">
            <thead><tr><th>Enable<br>(bit15)</th><th>Function Mask<br>(bit14)</th><th>Table[i].Mask<br>(VecCtl bit0)</th><th>第 i 路事件到来时的硬件行为</th></tr></thead>
            <tbody>
              <tr><td>0</td><td>x</td><td>x</td><td>不使用 MSI-X（若 MSI 也关闭，则退回 INTx）</td></tr>
              <tr class="tr-ok"><td>1</td><td>0</td><td>0</td><td>✅ 立即查表，发 Posted MWr TLP</td></tr>
              <tr class="tr-warn"><td>1</td><td>0</td><td>1</td><td>🟡 不发包，<code>PBA[i]=1</code>；清 Mask 后补发</td></tr>
              <tr class="tr-warn"><td>1</td><td>1</td><td>0</td><td>🟡 不发包，<code>PBA[i]=1</code>；清 Function Mask 后补发</td></tr>
              <tr class="tr-warn"><td>1</td><td>1</td><td>1</td><td>🟡 不发包，<code>PBA[i]=1</code>；<b>两者都清零</b>后才补发</td></tr>
            </tbody>
          </table>
        </div>

        <div class="msix-rule-list">
          <div class="msix-sub-title">📌 必须记住的 5 条规则</div>
          <ol class="msix-ol">
            <li><b>Function Mask 不改写各项的 Mask Bit</b>：它只是在上面再加一道闸。Function Mask 清零后，凡是 <code>Mask=0</code> 且 <code>PBA=1</code> 的向量都会补发。</li>
            <li><b>解除屏蔽 → 补发 → 清 Pending</b>：软件把 Mask 从 1 清成 0 时，如果 Pending=1，设备必须安排发出该消息，并在发出后清掉 Pending（PCI 3.0 §6.8.3.5）。</li>
            <li><b>屏蔽期间事件已处理完 → 设备应清 Pending</b>：避免解除屏蔽后来一次“没有活干”的伪中断；但如果屏蔽期间又来了新事件，必须重新置位 Pending。</li>
            <li><b>改表项要先 Mask</b>：设备可以缓存未屏蔽表项的 Address / Data，只有 Mask 从 1 变 0 时才保证重新读取。所以内核改亲和性（换目标 CPU）的做法是“先 Mask → 改 Addr/Data → 再 Unmask”。</li>
            <li><b>不要用 Enable 位来静音</b>：规范明确禁止驱动通过写 MSI-X Enable 来屏蔽中断；临时静音应该用 Mask Bit 或 Function Mask。</li>
          </ol>
        </div>

        <div class="msix-sub-title" style="margin-top:10px;">🧩 容易混淆的“屏蔽 / 开关”位对照</div>
        <div class="table-wrap" style="overflow-x:auto;">
          <table class="mini-table">
            <thead><tr><th>位置</th><th>bit</th><th>名称</th><th>作用</th></tr></thead>
            <tbody>
              <tr><td>MSI-X Cap → Message Control（Config）</td><td>15</td><td>MSI-X Enable</td><td>整个 MSI-X 功能的总开关</td></tr>
              <tr class="tr-hl"><td>MSI-X Cap → Message Control（Config）</td><td>14</td><td><b>Function Mask</b></td><td>一次屏蔽本 Function 的全部 MSI-X 向量</td></tr>
              <tr class="tr-hl"><td>MSI-X Table[i] → Vector Control（BAR）</td><td>0</td><td><b>Mask Bit</b></td><td>只屏蔽第 i 路</td></tr>
              <tr><td>MSI Cap → Message Control（Config）</td><td>8</td><td>Per-vector Masking Capable（RO）</td><td>普通 MSI 是否支持逐向量屏蔽；lspci 显示为 <code>Maskable±</code></td></tr>
              <tr><td>MSI Cap → Mask Bits（64-bit MSI 在 Cap+0x10）</td><td>每 bit 一路</td><td>MSI Mask Bits</td><td>仅当上面 bit8=1 时存在；配套 Pending Bits 在 Cap+0x14</td></tr>
              <tr><td>Type 0 Header → Command（Config 0x04）</td><td>10</td><td>Interrupt Disable（DisINTx）</td><td><b>只管 INTx</b>，对 MSI / MSI-X 无效</td></tr>
            </tbody>
          </table>
        </div>

        <div class="rw-grid" style="margin-top:10px;">
          <div class="rw-card vesta">
            <div class="rw-tag">🟢 上一代对照 · vesta 04:00.0（FT D2000 · daminglake FPGA）</div>
            <pre class="code-block" style="margin:6px 0;"><code>04:00.0 FPGA (1dee:4c11): [50] MSI: Enable+ Count=32/32 Maskable- 64bit+
                          Address: 0000000029a30040  Data: 0000</code></pre>
            <p>• <b>局限对比</b>：上一代 FPGA 跑在普通 32 向量 MSI 且 <code>Maskable-</code>，<b>既突破不了 32 路上限，也不支持逐向量屏蔽</b>；要静音某一路只能关 FPGA 业务寄存器使能或在 GIC ITS 侧屏蔽 LPI。这也是驱动演进到 ASIC-A 全面采用 MSI-X 的直接动因。</p>
          </div>
          <div class="rw-card asica">
            <div class="rw-tag">🟣 新一代实机已验证 · ASIC-A 07:00.0（FT D3000 · <code>0000:0a01</code>）</div>
            <pre class="code-block" style="margin:6px 0;"><code># lspci -s 07:00.0 -vvv (Kernel driver: daminglake_fpga_pci / daminglake_asic_a_core)
Region 0: Memory at 5e000000 (32-bit, non-prefetchable) [size=16M]
Capabilities: [b0] MSI-X: Enable+ Count=417 Masked-
        Vector table: BAR=0 offset=00800000    # → 物理基址 0x5e800000
        PBA:          BAR=0 offset=00900000    # → 物理基址 0x5e900000

# busybox devmem 实机读取 MSI-X Vector Table 与 PBA：
0x5e800000 (Vec0 MsgAddrLo) = 0x36850040  # FT D3000 GICv3 ITS 门铃地址!
0x5e800004 (Vec0 MsgAddrHi) = 0x00000000
0x5e800008 (Vec0 MsgData)   = 0x00000000  # EventID = 0
0x5e800010 .. 0x5e800080    = 0x36850040  # Vec1..Vec8 步长 0x10 全部就绪!
0x5e900000 (PBA QW0[31:0])  = 0x00000000  # 当前无挂起屏蔽中断</code></pre>
            <p>• <b>实机一锤定音</b>：① 正式启用 <b>MSI-X（<code>Enable+ Masked-</code>）</b>，实装 <b>417 路</b>独立向量（<code>Table Size = 0x1A0</code>），满足 85 路 I2C + 光模块 + MDIO 独立中断（<code>REQ-IF-020</code>）；② 偏移落地为 <b><code>0x00800000 / 0x00900000</code></b>（印证 Excel <code>FPGA REG目录</code>，终结了 Header 草案 <code>0x100000/0x120000</code> 的口径分歧），且严格独占 4 KB 对齐页远离业务寄存器区！</p>
          </div>
        </div>

        <div class="msix-pane-nav">
          <button class="btn btn-sm" data-jump-pane="design">← 返回：设计思路 &amp; 全局概念扫盲</button>
          <button class="btn btn-sm btn-primary" data-jump-pane="lab">下一步：亲手实验 Mask / Function Mask 与 PBA 补发 →</button>
        </div>
        </div><!-- /msix-pane format -->

        <!-- ===================== Tab 3：全链路三部曲 & 动手实验 ===================== -->
        <div class="msix-pane" data-pane="lab">
        <!-- B. 全链路三部曲：间接寻址中 EP 声明 → Driver 动作 → 中断触发时 EP 动作 -->
        <div class="msix-section-banner">🎬 第二步：全链路三部曲（从间接寻址到触发中断，EP 与 Driver 各自做什么？）</div>
        <div class="msix-trilogy-grid">
          <div class="msix-stage-card st-ep-decl">
            <div class="msix-stage-head">阶段 ① · EP 硬件要做哪些声明？<small>固化在 Config Space (RO)</small></div>
            <ol class="msix-ol">
              <li><b>挂入 Capability 链表</b>：在 <code>0x34</code> 传统链表中挂入 <code>CapID = 0x11</code>（MSI-X）节点（如 ASIC-A <code>07:00.0</code> 在 <code>0xb0</code>）。</li>
              <li><b>声明向量总数</b>：在 <code>MsgCtl[10:0]</code> 固化 <code>Table Size = N - 1</code>（如 ASIC-A 实机 <code>0x1A0</code> = <b>417 路</b>；协议上限 <code>0x7FF</code> = 2048 路）。</li>
              <li><b>声明跨 BAR 间接坐标（BIR + Offset）</b>：
                <br>• <code>+0x04 TableOff/BIR</code>：指明 Vector Table 放在哪个 BAR（<code>[2:0]</code>）及偏移（<code>[31:3]</code>，如 <code>BAR0 + 0x00800000</code>）；
                <br>• <code>+0x08 PBAOff/BIR</code>：指明 PBA 放在哪个 BAR 及偏移（如 <code>BAR0 + 0x00900000</code>）。</li>
              <li><b>留足 BAR 空间与安全复位态</b>：目标 BAR 容量须覆盖两张表（建议独立占 4KB 页防虚拟化串扰）；复位后默认 <code>Enable=0</code>、所有 <code>Table[i].Mask=1</code>、<code>PBA=0</code>。</li>
            </ol>
          </div>

          <div class="msix-stage-card st-drv">
            <div class="msix-stage-head">阶段 ② · Driver / 内核要做哪些动作？<small>Config Space + BAR Space 联动 6 步</small></div>
            <ol class="msix-ol">
              <li><b>沿链查声明（读 Config）</b>：找到 <code>CapID=0x11</code>，读出 <code>N</code>、<code>Table BIR+Off</code>、<code>PBA BIR+Off</code>。</li>
              <li><b>算物理址 + MMU 映射（Config → BAR）</b>：查 <code>BAR[BIR]</code> 物理基址，算出 <code>Table_Phys / PBA_Phys</code>，确保 <code>Command.Mem+=1</code> 后调用 <code>ioremap()</code>。</li>
              <li><b>安全切入 MSI-X（写 Config）</b>：开 <code>Command.BusMaster=1</code>（<b>生死前提！</b>）、关 <code>DisINTx=1</code>，写 <code>MsgCtl</code> 置 <code>FuncMask=1</code>（先捂嘴）+ <code>MSI-X Enable=1</code>。</li>
              <li><b>向中断控制器申请并填表（写 BAR Table）</b>：向 GIC ITS / LAPIC 申请各路 <code>(MsgAddr, MsgData)</code>，逐项 <code>writel()</code> 写入 BAR <code>Table[i]</code> 前 3 个 DW。</li>
              <li><b>注册 ISR 并解除屏蔽（写 BAR + Config）</b>：<code>request_irq()</code> 绑回调 → 写 <code>Table[i].VecCtl=0</code> 清单路 Mask → 清 <code>MsgCtl.FuncMask=0</code> 正式放行！</li>
              <li><b>运行期动态管控</b>：单路异常风暴时，只需写 <code>Table[i].VecCtl=1</code> 单独静音该路，其他向量零干扰。</li>
            </ol>
          </div>

          <div class="msix-stage-card st-ep-trig">
            <div class="msix-stage-head">阶段 ③ · 触发第 i 号中断时，EP 硬件怎么做？<small>硬件自动状态机 4 步</small></div>
            <ol class="msix-ol">
              <li><b>查总开关（Config）</b>：检查 <code>MsgCtl[15] MSI-X Enable == 1</code>（否则不走 MSI-X 流程）。</li>
              <li><b>查两级屏蔽位（Config OR BAR）</b>：判断 <code>FunctionMask == 1</code> <b>或</b> <code>Table[i].VecCtl[0] == 1</code>？
                <br>• <b>若被屏蔽</b> → <b>绝不发包！</b>立刻把 BAR 里的 <b><code>PBA Bit[i]</code> 置 1</b>（点亮小红点记账），等待软件以后解屏蔽；
                <br>• <b>若未屏蔽</b> → 进入下一步。</li>
              <li><b>查内部 BAR Vector Table[i]</b>：EP 硬件直接从自己 BAR 内的 <code>Table[i]</code> 读出 <code>MsgAddr (64-bit)</code> 与 <code>MsgData (32-bit)</code>。</li>
              <li><b>发 Posted <code>MWr TLP</code> 给 CPU</b>：确认 <code>Command.BusMaster=1</code> 后，EP 主动发一条标准 <code>Memory Write TLP</code> 写向中断控制器门铃（如 ASIC-A FT D3000 的 <code>0x36850040</code>）→ 唤醒 CPU 进 ISR！（若是软件刚清掉 Mask 且 <code>PBA[i]==1</code>，硬件会自动执行步骤 3→4 补发并清零 <code>PBA[i]</code>！）</li>
            </ol>
          </div>
        </div>

        <!-- C. 快捷实验剧本条 -->
        <div class="msix-section-banner">🕹️ 第三步：动手验证！操作 Config / BAR 寄存器，模拟给 CPU 上 MSI-X 中断（亲眼观察 PBA 挂起与补发）</div>
        <div class="msix-preset-bar">
          <span class="msix-preset-lbl">🎯 一键实验剧本：</span>
          <div class="btn-group">
            <button class="btn btn-xs btn-success" id="m4-mx-p-ready">① 标准驱动就绪态</button>
            <button class="btn btn-xs" id="m4-mx-p-reset">② 上电初始态 (从零手动配)</button>
            <button class="btn btn-xs btn-warn" id="m4-mx-p-nobm">③ 踩坑：忘开 BusMaster+</button>
            <button class="btn btn-xs btn-primary" id="m4-mx-p-pba">④ 演练：单路 Mask → PBA 补发</button>
            <button class="btn btn-xs btn-primary" id="m4-mx-p-fm">⑤ 演练：FunctionMask 全体静音 → 批量补发</button>
          </div>
        </div>

        <!-- C. 寄存器交互工作台（左 Config Space | 右 BAR Vector Table + PBA） -->
        <div class="msix-sim-grid" id="m4-mx-sim"></div>

        <!-- D. 实时硬件数据流管道 + CPU 中断计数 + 操作日志 -->
        <div class="msix-live-bottom">
          <div class="msix-pipe-box">
            <div class="msix-sub-title">📡 最新一次硬件触发全链路追踪（EP 查 BAR 表 → 发 MWr TLP → 中断控制器 → CPU ISR）</div>
            <div id="m4-mx-pipe"></div>
            <div class="event-log" id="m4-mx-log" style="margin-top:8px;"></div>
          </div>
          <div class="msix-cpu-box">
            <div class="msix-sub-title">🖥️ 模拟 CPU <code>/proc/interrupts</code> 实时计数</div>
            <div id="m4-mx-cpu"></div>
          </div>
        </div>

        <!-- E. 驱动工程师实战指南：如何真正用寄存器操作模拟/自测 MSI-X 中断 -->
        <div class="msix-guide-grid" style="margin-top:12px;">
          <div class="msix-guide-card">
            <div class="msix-guide-head">🐧 1. Linux 内核 <code>pci_alloc_irq_vectors(PCI_IRQ_MSIX)</code> 底层 5 步</div>
            <ol class="msix-ol">
              <li><code>msix_capability_init()</code> 读 Config <code>0xb0..0xb8</code> 算出 Table (<code>0x5e800000</code>) / PBA (<code>0x5e900000</code>) 物理地址，并 <code>ioremap()</code> 映射 BAR 空间；</li>
              <li>先写 Config <code>MsgCtl</code>：置 <code>FuncMask=1</code> + <code>MSI-X Enable=1</code>（安全切换不漏包），同时置 <code>Command.DisINTx=1</code>；</li>
              <li>调用架构 IRQ Domain（如 ARM64 <code>its_irq_compose_msi_msg()</code>）为每路分配 <code>(MsgAddr, MsgData)</code>；</li>
              <li>向 BAR 虚拟地址 <code>Table[i]</code> 执行 <code>writel()</code> 写入 <code>AddrLo/AddrHi/Data</code>，再清 <code>VecCtl.Mask=0</code>；</li>
              <li>最后清 Config <code>FuncMask=0</code>，确保驱动已调用 <code>pci_set_master()</code> 开启 <code>Command.BusMaster=1</code>！</li>
            </ol>
          </div>
          <div class="msix-guide-card">
            <div class="msix-guide-head">🔧 2. 实机 Bring-up：怎么用“写寄存器”给 CPU 模拟发一条真实 MSI-X？</div>
            <div class="msix-guide-txt">
              <p><b>✅ 黄金标准（端到端全链路，跨 x86/ARM64 通用）：FPGA/EP 侧提供软件中断测试寄存器（<code>SW_IRQ_TRIG / INT_FORCE</code>）</b></p>
              <p>驱动执行 <code>iowrite32(BIT(vec), bar0 + REG_SW_IRQ_TRIG)</code> → FPGA 逻辑视同真实硬件中断，自动查 BAR 里的 MSI-X Table[vec]，以 <b>Bus Master</b> 身份向上游发真实 <code>MWr TLP</code> → 穿过 Root Port &amp; GIC ITS → 触发 CPU 进 ISR！（一次性验证 Config + BAR + BusMaster + TLP + ITS + 驱动回调全链路）</p>
              <p style="margin-top:6px;"><b>⚠ 顶级避坑：为什么在 FT D3000 (ARM64) 上不能直接用 <code>devmem</code> 写门铃 <code>0x36850040</code> 来模拟？</b></p>
              <p>• <b>旧式 x86（无 VT-d IR）</b>：直写 LAPIC <code>0xFEE00000</code> 确实可让 CPU 响应中断（仅验 LAPIC→ISR，绕过了 PCIe）；<br>• <b>ARM64 GICv3 ITS（FT D3000 <code>0x36850040</code> / D2000 <code>0x29a30040</code>）与开启 IOMMU IR 的 x86</b>：门铃硬件强制校验总线事务携带的 <b>PCIe Requester ID (DeviceID/StreamID = BDF)</b>！CPU 自己 <code>devmem</code> 写没有 <code>07:00.0</code> 的 DeviceID，会被 ITS 直接丢弃——必须让 EP 自己发 <code>MWr TLP</code>！（但用 <code>busybox devmem 0x5e800000</code> 只读检查表项内容是否填对了 <code>0x36850040</code> 是完全安全且高效的排障手段！）</p>
            </div>
          </div>
        </div>
        <div class="tool-snippet-wrap" style="margin-top:10px;">
          <div class="tool-snippet-lbl">📋 驱动/底层视角伪代码：以 ASIC-A 07:00.0 (FT D3000) 为例，揭示内核封装之下的 Config + BAR 真实寄存器操作</div>
          <pre class="code-block"><code>/* 阶段 1: 读 Config Space 0xb0 (MSI-X Cap) 与 BAR0 (0x5e000000)，映射 Vector Table */
u16 msgctl; u32 tbl_bir_off;
pci_read_config_word(pdev, 0xb0 + 0x02, &amp;msgctl);       // TableSize = (0x81a0 &amp; 0x7ff) + 1 = 417
pci_read_config_dword(pdev, 0xb0 + 0x04, &amp;tbl_bir_off); // BIR = 0 (BAR0), Off = 0x00800000 → 0x5e800000
void __iomem *msix_tbl = ioremap(pci_resource_start(pdev, bir) + off, nvecs * 16);

/* 阶段 2: 开 Config Space 总开关（Mem+ / BusMaster+ / DisINTx+ / MSI-X Enable+）*/
pci_set_master(pdev);                                   // Command |= Bit2 (缺此步 EP 发不出 MWr TLP!)
pci_write_config_word(pdev, 0xb0 + 0x02, msgctl | BIT(15) | BIT(14)); // Enable=1, 先 FunctionMask=1

/* 阶段 3: 写 BAR0+0x800000 (0x5e800000) Vector Table[0]（FT D3000 ARM64 GICv3 ITS 门铃）*/
writel(0x36850040, msix_tbl + 0x00); // MsgAddrLo = GITS_TRANSLATER (devmem 0x5e800000 实测值!)
writel(0x00000000, msix_tbl + 0x04); // MsgAddrHi (devmem 0x5e800004 实测 0x00000000)
writel(0x00000000, msix_tbl + 0x08); // MsgData   = EventID 0 (devmem 0x5e800008 实测 0x00000000)
writel(0x00000000, msix_tbl + 0x0c); // VecCtl    = 0 (清 Bit0 Mask，解除该向量屏蔽!)
pci_write_config_word(pdev, 0xb0 + 0x02, (msgctl | BIT(15)) &amp; ~BIT(14)); // 清 FunctionMask=0 → 0x81a0

/* 阶段 4: 操作 FPGA 业务测试寄存器模拟触发 0 号 MSI-X 中断（EP 自动查 0x5e800000 发 MWr TLP 给 CPU！）*/
iowrite32(BIT(0), bar0_virt + REG_FPGA_SW_IRQ_TRIG);    // → EP 发出 MWr(0x36850040, 0x0) → CPU 进 ISR!</code></pre>
        </div>

        <div class="msix-pane-nav">
          <button class="btn btn-sm" data-jump-pane="format">← 返回：两张表 &amp; 静音屏蔽位</button>
          <button class="btn btn-sm" data-jump-pane="design">🧭 回到：设计思路 &amp; 全局概念扫盲</button>
        </div>
        </div><!-- /msix-pane lab -->
      </div>
    `;

    // --- 渲染板块 1：演进地层 ---
    function drawEras() {
      el.querySelector("#m4-era-strip").innerHTML = eras.map((e, i) => `
        <div class="era-card ${i === eraIdx ? "active" : ""}" data-i="${i}">
          <div class="era-tag">${e.tag}</div>
          <div class="era-range"><code>${e.range}</code></div>
          <div class="era-name">${e.title}</div>
        </div>
      `).join("");
      const e = eras[eraIdx];
      el.querySelector("#m4-era-detail").innerHTML = `
        <div><strong>演进痛点与设计动机：</strong>${e.why}</div>
        <div style="margin-top:5px;"><strong>vesta 实机印证：</strong>${e.vesta}</div>
        ${e.bitDiagram || ""}
      `;
      el.querySelectorAll(".era-card").forEach(c => {
        c.onclick = () => { eraIdx = +c.dataset.i; drawEras(); };
      });
    }

    // --- 渲染板块 2：可视化链条 + Hex ---
    function drawCapWalkerAndHex() {
      const ws = walkSteps[walkIdx];
      el.querySelector("#m4-cap-visual").innerHTML = walkSteps.map((s, i) => `
        <div class="cap-step-node ${isWalking && i === walkIdx ? "active" : ""} ${isWalking && i < walkIdx ? "passed" : ""}" data-i="${i}">
          <div class="cap-step-title">${s.title}</div>
          <div class="cap-step-badge">${s.badge}</div>
        </div>
        ${i < walkSteps.length - 1 ? `<div class="cap-step-arrow">──▶</div>` : `<div class="cap-step-end">🛑 结束</div>`}
      `).join("");

      el.querySelectorAll(".cap-step-node").forEach(n => {
        n.onclick = () => {
          stopAuto();
          isWalking = true;
          walkIdx = +n.dataset.i;
          activeOffset = walkSteps[walkIdx].ptrByte;
          drawCapWalkerAndHex();
        };
      });

      const formulaEl = el.querySelector("#m4-cap-formula");
      if (isWalking) {
        formulaEl.innerHTML = `<strong>当前指针跳转逻辑：</strong><code>${ws.formula}</code><div class="hint-text" style="margin-top:4px;">${ws.explain}（提示：下方 Hex 中 <span class="inline-ptr-tag">金红闪烁框</span> 就是决定下一跳的指针字节！）</div>`;
      } else {
        formulaEl.innerHTML = `<strong>自由探索模式：</strong>你点击了偏移 <code>0x${activeOffset.toString(16).padStart(2, "0")}</code>；点击上方任意步骤卡片或「下一步 ▶」可随时回到链表指针追踪模式。`;
      }

      const f = findField(activeOffset);
      let rows = "";
      for (let r = 0; r < 16; r++) {
        const base = r * 16;
        let cells = `<span class="hex-row-addr">${base.toString(16).padStart(2, "0")}:</span>`;
        for (let c = 0; c < 16; c++) {
          const off = base + c;
          const fld = findField(off);
          const isPtr = isWalking && off === ws.ptrByte;
          const isWalkNode = isWalking && off >= ws.range[0] && off <= ws.range[1];
          const isFreeSel = !isWalking && f && off >= f.start && off <= f.end;
          const cls = [
            "hex-byte",
            fld ? `grp-${fld.group}` : "grp-empty",
            (isWalkNode || isFreeSel) ? "selected" : "",
            isPtr ? "ptr-pulse" : ""
          ].join(" ");
          cells += `<span class="${cls}" data-off="${off}">${hex[off]}</span>`;
        }
        rows += `<div class="hex-row">${cells}</div>`;
      }
      el.querySelector("#m4-hex-grid").innerHTML = rows;
      el.querySelectorAll(".hex-byte").forEach(b => {
        b.onclick = () => {
          stopAuto();
          isWalking = false;
          activeOffset = +b.dataset.off;
          drawCapWalkerAndHex();
        };
      });

      const insp = el.querySelector("#m4-inspector");
      if (f) {
        const slice = hex.slice(f.start, f.end + 1).join(" ");
        insp.innerHTML = `
          <div class="insp-tag">偏移 0x${f.start.toString(16).padStart(2, "0")} – 0x${f.end.toString(16).padStart(2, "0")}</div>
          <h4>${f.name}</h4>
          <div class="insp-val">解码值：<code>${f.val}</code></div>
          <div class="insp-raw">原始字节 (小端序)：<code>${slice}</code></div>
          <p>${f.note}</p>
          <div class="insp-legend">
            <span class="leg grp-id">ID/类别</span>
            <span class="leg grp-ctl">控制/状态</span>
            <span class="leg grp-bar">BAR0</span>
            <span class="leg grp-cap">Capability 链表</span>
            <span class="leg grp-orphan">0x40 孤立彩蛋</span>
            <span class="leg ptr-leg">NextPtr 指针字节</span>
          </div>
        `;
      } else {
        insp.innerHTML = `
          <div class="insp-tag">偏移 0x${activeOffset.toString(16).padStart(2, "0")}</div>
          <h4>保留 / 未启用字节</h4>
          <div class="insp-raw">原始值：<code>0x${hex[activeOffset]}</code></div>
          <p>该偏移在 04:00.0 中未分配或保留为 0（如 BAR1–BAR5 未启用）。点击彩色高亮区域或上方链表步骤可追踪指针。</p>
        `;
      }
    }

    function stopAuto() {
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
      const b = el.querySelector("#m4-w-auto");
      if (b) b.textContent = "▶ 自动慢放";
    }

    el.querySelector("#m4-w-prev").onclick = () => {
      stopAuto(); isWalking = true;
      walkIdx = (walkIdx - 1 + walkSteps.length) % walkSteps.length;
      activeOffset = walkSteps[walkIdx].ptrByte;
      drawCapWalkerAndHex();
    };
    el.querySelector("#m4-w-next").onclick = () => {
      stopAuto(); isWalking = true;
      walkIdx = (walkIdx + 1) % walkSteps.length;
      activeOffset = walkSteps[walkIdx].ptrByte;
      drawCapWalkerAndHex();
    };
    el.querySelector("#m4-w-auto").onclick = () => {
      if (autoTimer) { stopAuto(); return; }
      isWalking = true; walkIdx = 0; activeOffset = walkSteps[0].ptrByte;
      drawCapWalkerAndHex();
      el.querySelector("#m4-w-auto").textContent = "⏸ 暂停演示";
      autoTimer = setInterval(() => {
        walkIdx++;
        if (walkIdx >= walkSteps.length) { stopAuto(); return; }
        activeOffset = walkSteps[walkIdx].ptrByte;
        drawCapWalkerAndHex();
      }, 1500);
    };

    // --- 渲染板块 3：间接寻址表全景 ---
    function drawIndirectBody() {
      const body = el.querySelector("#m4-ind-body");
      el.querySelectorAll("#m4-ind-tabs button").forEach(b => {
        b.classList.toggle("btn-primary", b.dataset.t === indTab);
      });

      if (indTab === "ext") {
        const list = extDev === "02" ? ind.extChain02 : ind.extChain04;
        if (extIdx >= list.length) extIdx = 0;
        const cur = list[extIdx];
        body.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <div class="btn-group">
              <button class="btn btn-xs ${extDev === "02" ? "btn-primary" : ""}" id="m4-ext-02">vesta 02:00.0 (7 跳超长扩展链表 ★)</button>
              <button class="btn btn-xs ${extDev === "04" ? "btn-primary" : ""}" id="m4-ext-04">vesta 04:00.0 (FPGA 0x100 AER)</button>
            </div>
            <button class="btn btn-xs btn-success" id="m4-ext-next">跳至下一节点 ▶</button>
          </div>
          <div class="cap-chain-visual">
            ${list.map((item, i) => `
              <div class="cap-step-node ${i === extIdx ? "active" : ""}" data-ei="${i}">
                <div class="cap-step-title">${item.off}</div>
                <div class="cap-step-badge">${item.name.split(" ")[0]} → ${item.next}</div>
              </div>
              ${i < list.length - 1 ? `<div class="cap-step-arrow">→</div>` : `<div class="cap-step-end">🛑 0x000</div>`}
            `).join("")}
          </div>
          <div class="bit-decode-card">
            <div class="bit-decode-head">
              <span>当前节点偏移 <code>${cur.off}</code> · 原始 4 字节 (小端序)：<code>${cur.raw}</code> → 32-bit 整数：<code>${cur.u32}</code></span>
            </div>
            <div class="bit-fields-3">
              <div class="bf-cell bf-next">
                <span class="bf-bits">Bit [31:20] (12-bit NextOffset)</span>
                <strong>${cur.next}</strong>
                <small>${cur.next === "0x000" ? "0x000 = 链表终止" : "指向下一节点偏移 " + cur.next}</small>
              </div>
              <div class="bf-cell bf-ver">
                <span class="bf-bits">Bit [19:16] (4-bit Version)</span>
                <strong>v${cur.ver}</strong>
                <small>规范能力版本号</small>
              </div>
              <div class="bf-cell bf-id">
                <span class="bf-bits">Bit [15:0] (16-bit ExtCapID)</span>
                <strong>${cur.id}</strong>
                <small>${cur.name}</small>
              </div>
            </div>
            <p style="margin:8px 0 0;font-size:12.5px;"><strong>含义解析：</strong>${cur.note}</p>
          </div>
        `;
        body.querySelector("#m4-ext-02").onclick = () => { extDev = "02"; extIdx = 0; drawIndirectBody(); };
        body.querySelector("#m4-ext-04").onclick = () => { extDev = "04"; extIdx = 0; drawIndirectBody(); };
        body.querySelector("#m4-ext-next").onclick = () => { extIdx = (extIdx + 1) % list.length; drawIndirectBody(); };
        body.querySelectorAll("[data-ei]").forEach(d => { d.onclick = () => { extIdx = +d.dataset.ei; drawIndirectBody(); }; });
      } else if (indTab === "msix") {
        const m = ind.msixAsicA;
        body.innerHTML = `
          <p class="hint-text" style="margin:0 0 10px;">这是 PCIe 中最经典的<strong>“跨 BAR 二级间接寻址 Table”</strong>——直接用 <code>ASIC-A 07:00.0</code>（飞腾 FT D3000 实机，<code>0000:0a01</code>）真实 <code>lspci -vvv</code> 与 <code>busybox devmem</code> 抓包，看懂软件怎么从配置空间 <code>0xb0</code> 算出物理内存中的 MSI-X 表并实测读出 GIC ITS 门铃！</p>
          <div class="msix-trace-grid">
            <div class="msix-box">
              <div class="insp-tag">① 配置空间 0xb0–0xbb (ASIC-A [b0] MSI-X Capability)</div>
              <div class="mono-line" style="margin:6px 0;">
                <div>0xb0..b3: CapID=<b>0x11</b>(MSI-X), MsgCtl=<b>${m.msgCtlHex}</b> → <b>Enable+</b>, <b>Masked-</b>, Size=<b>${m.tableSizeRaw}</b> (N−1 → <b>${m.tableSizeN} 向量</b>)</div>
                <div>0xb4..b7: TableOff/BIR = <code>${m.tblOffset}</code> → <b>BIR=[2:0]=0 (BAR0)</b>, <b>Offset=${m.tblOffset}</b> (8 MiB)</div>
                <div>0xb8..bb: PBAOff/BIR = <code>${m.pbaOffset}</code> → <b>BIR=[2:0]=0 (BAR0)</b>, <b>Offset=${m.pbaOffset}</b> (9 MiB)</div>
              </div>
            </div>
            <div class="msix-box">
              <div class="insp-tag">② 查配置空间 0x10–0x13 (32-bit BAR0 物理基址)</div>
              <div class="mono-line" style="margin:6px 0;">
                <div>Region 0: <b>${m.bar0Phys}</b>（${m.bar0Desc}）</div>
                <div>低 4 位属性 <code>0x0</code> (32-bit Non-Prefetchable) → BAR0 基址 = <b>${m.bar0Phys}</b></div>
                <div>已绑定驱动：<code>${m.driver}</code></div>
              </div>
            </div>
          </div>
          <div class="mmu-chain" style="margin-top:10px;">
            <div class="mmu-step hi"><span>Vector Table 物理地址</span><code>${m.tblPhys}</code><small>0x5e000000 + 0x00800000（417 × 16B = 6672B，独立 4KB 页）</small></div>
            <div class="mmu-step ok"><span>PBA (挂起位数组) 物理地址</span><code>${m.pbaPhys}</code><small>0x5e000000 + 0x00900000（417 bit = 7 QWORD，独立 4KB 页）</small></div>
            <div class="mmu-step"><span>devmem 实测闭环验证 ★</span><code>${m.itsDoorbell}</code><small>0x5e800000..80 均读出 FT D3000 ITS 门铃；0x5e900000 PBA=0</small></div>
          </div>
          <pre class="code-block" style="margin-top:8px;"><code>${m.devmemExcerpt}</code></pre>
          <p class="hint-text" style="margin-top:8px;">✅ <b>实机终结草案分歧</b>：实测结果印证 ASIC-A 落地采用 <code>0x00800000 / 0x00900000</code>（与 Excel <code>FPGA REG目录</code> 一致，非 Header 草案的 <code>0x100000/0x120000</code>）。👇 请在下方 <strong>「⚡ MSI-X 底层全链路实验室」</strong> 亲手操作 <code>07:00.0</code> 寄存器模拟发中断！</p>
        `;
      } else {
        const d = dfsSteps[dfsIdx];
        body.innerHTML = `
          <div style="display:flex;justify-content:flex-end;gap:6px;margin-bottom:8px;">
            <button class="btn btn-xs" id="m4-dfs-reset">重置</button>
            <button class="btn btn-xs btn-primary" id="m4-dfs-next">单步推进 DFS ▶</button>
          </div>
          <div class="dfs-cards">
            <div class="dfs-node"><strong>00:01.0 Bridge</strong><span>${d.b01}</span></div>
            <div class="dfs-node highlight"><strong>00:03.0 Bridge</strong><span>${d.b03}</span></div>
            <div class="dfs-node fpga"><strong>04:00.0 FPGA</strong><span>${d.ep04}</span></div>
          </div>
          <div class="mono-line" style="margin-top:10px;"><strong>${d.title}：</strong>${d.log}</div>
        `;
        body.querySelector("#m4-dfs-next").onclick = () => { dfsIdx = (dfsIdx + 1) % dfsSteps.length; drawIndirectBody(); };
        body.querySelector("#m4-dfs-reset").onclick = () => { dfsIdx = 0; drawIndirectBody(); };
      }
    }

    el.querySelectorAll("#m4-ind-tabs button").forEach(b => {
      b.onclick = () => { indTab = b.dataset.t; drawIndirectBody(); };
    });

    // --- 渲染板块 4：MSI-X Config Space + BAR Space 寄存器级模拟触发 CPU 中断（基于 ASIC-A 07:00.0 FT D3000 实机） ---
    let mxArch = "arm"; // "arm" | "x86"
    const archDefaults = {
      arm: {
        name: "ARM64 GICv3 ITS (ASIC-A 飞腾 FT D3000)",
        doorbell: "0x36850040",
        dataList: ["0x00000000", "0x00000001", "0x00000002", "0x00000003"],
        ctrlDesc: (v, idx) => `FT D3000 GICv3 ITS 校验 PCIe DeviceID=0x0700 (07:00.0) + EventID=${v.data} → 查 ITT 表翻译为 LPI IRQ ${69 + idx} → 路由至 CPU${idx}`
      },
      x86: {
        name: "x86_64 Local APIC",
        doorbell: "0xfee00000",
        dataList: ["0x00004031", "0x00004032", "0x00004033", "0x00004034"],
        ctrlDesc: (v, idx) => `Local APIC 解析 Addr[19:12] DestID=CPU${idx}，按 MsgData=${v.data} 投递 Vector 0x${(0x31 + idx).toString(16)} → Linux IRQ ${69 + idx}`
      }
    };

    const mxState = {
      mem: true,
      bm: true,
      disIntx: true,
      en: true,
      fm: false,
      vectors: [
        { id: 0, name: "I2C_CH0", cpu: "CPU0", irq: 69, addrHi: "0x00000000", addrLo: "0x36850040", data: "0x00000000", mask: false, pba: false, count: 0 },
        { id: 1, name: "I2C_CH1", cpu: "CPU1", irq: 70, addrHi: "0x00000000", addrLo: "0x36850040", data: "0x00000001", mask: false, pba: false, count: 0 },
        { id: 2, name: "MDIO_0",  cpu: "CPU2", irq: 71, addrHi: "0x00000000", addrLo: "0x36850040", data: "0x00000002", mask: false, pba: false, count: 0 },
        { id: 3, name: "SFF_PLUG",cpu: "CPU3", irq: 72, addrHi: "0x00000000", addrLo: "0x36850040", data: "0x00000003", mask: true,  pba: false, count: 0 }
      ],
      lastPipe: null,
      logs: ["✅ 已加载 ASIC-A 07:00.0 (FT D3000) 标准驱动就绪态：Config Mem+/BusMaster+/MSI-X Enable+ (MsgCtl=0x81a0, Count=417)，BAR0+0x800000 (0x5e800000..30) 已填入实测 GIC ITS 门铃 0x36850040。点击右侧「⚡ 触发」观察 TLP 全链路！"]
    };

    function hex16(n) { return "0x" + (n & 0xffff).toString(16).padStart(4, "0"); }
    function cmdWord() {
      return (mxState.mem ? 0x0002 : 0) | (mxState.bm ? 0x0004 : 0) | (mxState.disIntx ? 0x0400 : 0);
    }
    function msgCtlWord() {
      return 0x01a0 | (mxState.fm ? 0x4000 : 0) | (mxState.en ? 0x8000 : 0);
    }
    function pushMxLog(msg) {
      mxState.logs.push(msg);
      if (mxState.logs.length > 7) mxState.logs.shift();
    }

    function applyArchDefaults(keepCounts) {
      const cfg = archDefaults[mxArch];
      mxState.vectors.forEach((v, i) => {
        if (v.addrLo !== "0x00000000") v.addrLo = cfg.doorbell;
        v.data = cfg.dataList[i];
        if (!keepCounts) v.count = 0;
      });
    }

    function deliverVector(i, fromPba) {
      const v = mxState.vectors[i];
      const tag = fromPba ? "【PBA 挂起自动补发】" : "【寄存器触发 SW_IRQ_TRIG】";
      const tblPhys = "0x5e8000" + (i * 16).toString(16).padStart(2, "0");

      if (!mxState.en) {
        mxState.lastPipe = { ok: false, stage: "Config 0xb0+0x02 MsgCtl.Enable = 0", detail: "MSI-X 总开关关闭！EP 不会查询 BAR0+0x800000 里的 MSI-X Table，也不会发 MSI-X TLP（请先打开 MSI-X Enable=1）。" };
        pushMxLog(`⛔ ${tag} Vec #${i} (${v.name}) 失败：Config Space MsgCtl[15] MSI-X Enable=0！`);
        return;
      }
      if (mxState.fm || v.mask) {
        v.pba = true;
        const why = mxState.fm ? "Config FunctionMask(Bit14)=1" : `BAR Table[${i}].VecCtl.Mask(Bit0)=1`;
        mxState.lastPipe = { ok: "pba", stage: `已屏蔽 (${why}) → 硬件置位 BAR PBA Bit[${i}] = 1`, detail: `中断被硬件安全挂起在 BAR0+0x900000 (0x5e900000 PBA) 的 Bit ${i}！现在把 ${why} 清零，即可亲眼见证硬件自动补发该中断！` };
        pushMxLog(`🟡 ${tag} Vec #${i} (${v.name}) 因 ${why} 被屏蔽 → 硬件置位 BAR PBA[0x5e900000] Bit[${i}]=1 挂起！`);
        return;
      }
      if (!mxState.bm) {
        mxState.lastPipe = { ok: false, stage: "Config 0x04 Command.BusMaster = 0 拦截！", detail: `EP 查完 BAR Table[${i}] (${tblPhys}) 准备向上游发 MWr TLP，但 Command[2] BusMaster=0 禁止设备发起主控写事务，中断包被硬件拦截！` };
        pushMxLog(`⛔ ${tag} Vec #${i} (${v.name}) 被拦截：Command[2] BusMaster=0，EP 无权发 MWr TLP！（排查铁律：必须调 pci_set_master()）`);
        return;
      }
      const normAddr = (v.addrLo || "").trim().toLowerCase();
      if (!normAddr || normAddr === "0x0" || normAddr === "0x00000000") {
        mxState.lastPipe = { ok: false, stage: `BAR Table[${i}] MsgAddrLo = 0x00000000 无效！`, detail: `驱动尚未向 BAR ${tblPhys} 写入中断控制器门铃地址（如 ${archDefaults[mxArch].doorbell}），无法路由至 CPU！` };
        pushMxLog(`⛔ ${tag} Vec #${i} (${v.name}) 失败：BAR Table[${i}].MsgAddrLo 为 0x00000000，请先填写门铃地址！`);
        return;
      }

      v.pba = false;
      v.count++;
      mxState.lastPipe = {
        ok: true,
        vec: v,
        tblPhys,
        fromPba,
        ctrlText: archDefaults[mxArch].ctrlDesc(v, i)
      };
      pushMxLog(`✅ ${tag} Vec #${i} (${v.name})：EP 查 BAR[${tblPhys}] → 发 Posted MWr(Addr=${v.addrLo}, Data=${v.data}) → ${v.cpu} 响应 IRQ ${v.irq} (累计 ${v.count} 次)！`);
    }

    function flushPendingPba() {
      if (!mxState.en || mxState.fm) return;
      mxState.vectors.forEach((v, i) => {
        if (v.pba && !v.mask) {
          deliverVector(i, true);
        }
      });
    }

    function drawMsixSim() {
      el.querySelector("#m4-mx-arch-arm").classList.toggle("btn-primary", mxArch === "arm");
      el.querySelector("#m4-mx-arch-x86").classList.toggle("btn-primary", mxArch === "x86");

      const pbaVal = mxState.vectors.reduce((acc, v, i) => acc | (v.pba ? (1 << i) : 0), 0);
      const pbaHex = "0x" + pbaVal.toString(16).padStart(8, "0");

      el.querySelector("#m4-mx-sim").innerHTML = `
        <!-- 左：Config Space 寄存器操作区 -->
        <div class="msix-panel">
          <div class="msix-panel-head">
            <span>① Config Space 寄存器（ASIC-A 07:00.0 · 0000:0a01）</span>
            <span class="attr-badge">setpci / pci_write_config</span>
          </div>
          <div class="msix-reg-card">
            <div class="msix-reg-top">
              <strong>0x04 Command (16-bit)</strong>
              <code>${hex16(cmdWord())}</code>
            </div>
            <div class="msix-bit-row">
              <button class="msix-bit-btn ${mxState.mem ? "on" : "off"}" data-cfg="mem">Bit1 Mem: ${mxState.mem ? "1 (开)" : "0 (关)"}</button>
              <button class="msix-bit-btn ${mxState.bm ? "on" : "off"}" data-cfg="bm">Bit2 BusMaster: ${mxState.bm ? "1 (开)" : "0 (关)"}</button>
              <button class="msix-bit-btn ${mxState.disIntx ? "on" : "off"}" data-cfg="disIntx">Bit10 DisINTx: ${mxState.disIntx ? "1 (关INTx)" : "0"}</button>
            </div>
          </div>

          <div class="msix-reg-card">
            <div class="msix-reg-top">
              <strong>0xb0+0x02 MSI-X MsgCtl (16-bit)</strong>
              <code>${hex16(msgCtlWord())}</code>
            </div>
            <div class="msix-bit-row">
              <button class="msix-bit-btn ${mxState.en ? "on" : "off"}" data-cfg="en">Bit15 MSI-X Enable: ${mxState.en ? "1 (启用)" : "0 (关闭)"}</button>
              <button class="msix-bit-btn ${mxState.fm ? "warn-on" : "on"}" data-cfg="fm">Bit14 FunctionMask: ${mxState.fm ? "1 (全局屏蔽!)" : "0 (放行)"}</button>
              <span class="msix-ro-chip">Bit[10:0] TableSize=0x1A0 (417向量, RO)</span>
            </div>
            <div class="msix-ro-lines">
              <div>FunctionMask = Cap+0x02 的 bit14，即 ASIC-A <code>07:00.0</code> 配置空间字节 <code>0xB3</code> 的 bit6。第 i 路实际静音 = <code>FunctionMask OR Table[i].Mask</code>。</div>
            </div>
          </div>

          <div class="msix-reg-card">
            <div class="msix-reg-top">
              <strong>跨 BAR 间接索引寄存器（只读 RO）</strong>
              <code>BIR = 0 (BAR0)</code>
            </div>
            <div class="msix-ro-lines">
              <div><code>0x10..13 BAR0 (32-bit)</code> = <b>0x5e000000</b>（size = 16 MiB）</div>
              <div><code>0xb4 TableOff/BIR</code> = <b>0x00800000</b> → Table 物理基址 <code>0x5e800000</code></div>
              <div><code>0xb8 PBAOff/BIR</code> = <b>0x00900000</b> → PBA 物理基址 <code>0x5e900000</code></div>
            </div>
          </div>
        </div>

        <!-- 右：BAR Space Vector Table & PBA 寄存器操作区 -->
        <div class="msix-panel">
          <div class="msix-panel-head">
            <span>② BAR0 MMIO 空间（Vector Table &amp; PBA · 展示前 4 / 417 路）</span>
            <span class="attr-badge ${mxState.mem ? "" : "warn"}">${mxState.mem ? "Mem+ 可读写" : "⛔ Mem- 解码关闭!"}</span>
          </div>
          <div class="msix-table-wrap">
            <table class="mini-table msix-vec-table">
              <thead>
                <tr>
                  <th>Vec / 物理偏移</th>
                  <th>+0x00 MsgAddrLo</th>
                  <th>+0x08 MsgData</th>
                  <th>+0x0C Mask</th>
                  <th>PBA</th>
                  <th>模拟触发</th>
                </tr>
              </thead>
              <tbody>
                ${mxState.vectors.map((v, i) => {
                  const phys = "0x5e8000" + (i * 16).toString(16).padStart(2, "0");
                  return `
                    <tr class="${(v.mask || mxState.fm) ? "row-muted" : ""}">
                      <td><strong>#${i} ${v.name}</strong><br><code style="font-size:10.5px;">${phys}</code></td>
                      <td><input class="msix-in" data-field="addrLo" data-idx="${i}" value="${v.addrLo}" /></td>
                      <td><input class="msix-in msix-in-sm" data-field="data" data-idx="${i}" value="${v.data}" /></td>
                      <td><button class="btn btn-xs ${v.mask ? "btn-warn" : "btn-success"}" data-mask="${i}">${v.mask ? "Mask=1" : "Mask=0"}</button></td>
                      <td><span class="pba-dot ${v.pba ? "pending" : ""}">${v.pba ? "1 (挂起)" : "0"}</span></td>
                      <td><button class="btn btn-xs btn-primary" data-trig="${i}">⚡ 触发</button></td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
          <div class="msix-pba-bar">
            <span><strong>BAR0+0x900000 (<code>0x5e900000</code>) PBA[31:0] (RO)：</strong><code>${pbaHex}</code></span>
            <span class="hint-text" style="margin:0;">位 <code>i</code> 为 1 表示该向量屏蔽期间有未送达中断；清零 Mask 后硬件自动补发！</span>
          </div>
        </div>
      `;

      // 绑定 Config Space 位切换
      el.querySelectorAll("[data-cfg]").forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.cfg;
          mxState[k] = !mxState[k];
          const names = { mem: "Command.Mem (Bit1)", bm: "Command.BusMaster (Bit2)", disIntx: "Command.DisINTx (Bit10)", en: "MSI-X MsgCtl.Enable (Bit15)", fm: "MSI-X MsgCtl.FunctionMask (Bit14)" };
          pushMxLog(`🔧 写 Config Space：${names[k]} → ${mxState[k] ? "1" : "0"} (Command=${hex16(cmdWord())}, MsgCtl=${hex16(msgCtlWord())})。`);
          if (k === "fm" && !mxState.fm) flushPendingPba();
          if (k === "en" && mxState.en) flushPendingPba();
          drawMsixSim();
        };
      });

      // 绑定 BAR Table 文本编辑
      el.querySelectorAll(".msix-in").forEach(inp => {
        inp.onchange = () => {
          const i = +inp.dataset.idx;
          const fld = inp.dataset.field;
          if (!mxState.mem) {
            pushMxLog(`⛔ 写 BAR Table[${i}].${fld} 被硬件拒收：Config Command[1] Mem=0！请先打开左侧 Mem+。`);
            drawMsixSim();
            return;
          }
          mxState.vectors[i][fld] = inp.value.trim();
          pushMxLog(`🔧 writel() 写 BAR0+0x8000${(i * 16).toString(16).padStart(2, "0")} Table[${i}].${fld} = ${mxState.vectors[i][fld]}。`);
          drawMsixSim();
        };
      });

      // 绑定单向量 Mask 按钮
      el.querySelectorAll("[data-mask]").forEach(btn => {
        btn.onclick = () => {
          const i = +btn.dataset.mask;
          if (!mxState.mem) {
            pushMxLog(`⛔ 写 BAR Table[${i}].VecCtl 被硬件拒收：Config Command[1] Mem=0！请先打开左侧 Mem+。`);
            drawMsixSim();
            return;
          }
          mxState.vectors[i].mask = !mxState.vectors[i].mask;
          pushMxLog(`🔧 writel() 写 BAR Table[${i}].VecCtl.Mask → ${mxState.vectors[i].mask ? "1 (屏蔽)" : "0 (放行)"}。`);
          if (!mxState.vectors[i].mask && mxState.vectors[i].pba) {
            deliverVector(i, true);
          }
          drawMsixSim();
        };
      });

      // 绑定触发中断按钮
      el.querySelectorAll("[data-trig]").forEach(btn => {
        btn.onclick = () => {
          deliverVector(+btn.dataset.trig, false);
          drawMsixSim();
        };
      });

      // 渲染管道追踪
      const pipeEl = el.querySelector("#m4-mx-pipe");
      if (!mxState.lastPipe) {
        pipeEl.innerHTML = `<div class="mono-line">尚未触发中断 —— 点击上方任意向量的 <strong>「⚡ 触发」</strong>，或点顶部剧本 ④/⑤ 体验 <code>Mask / FunctionMask → PBA 挂起 → 解屏蔽补发</code>！</div>`;
      } else if (mxState.lastPipe.ok === true) {
        const p = mxState.lastPipe;
        pipeEl.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step"><span>① EP 查 BAR Table[${p.vec.id}]</span><code>${p.tblPhys}</code><small>${p.fromPba ? "PBA 挂起释放补查" : "SW_IRQ_TRIG 硬件事件"}</small></div>
            <div class="mmu-arrow">──▶</div>
            <div class="mmu-step hi"><span>② 发 Posted MWr TLP</span><code>Addr=${p.vec.addrLo} | Data=${p.vec.data}</code><small>ReqID=07:00.0 (BusMaster+)</small></div>
            <div class="mmu-arrow">──▶</div>
            <div class="mmu-step ok"><span>③ ${mxArch === "arm" ? "FT D3000 GICv3 ITS" : "x86 LAPIC"} → CPU ISR</span><code>${p.vec.cpu} · IRQ ${p.vec.irq} (+1)</code><small>${p.ctrlText}</small></div>
          </div>
        `;
      } else if (mxState.lastPipe.ok === "pba") {
        pipeEl.innerHTML = `<div class="alert-warn"><strong>🟡 ${mxState.lastPipe.stage}</strong><div style="margin-top:4px;">${mxState.lastPipe.detail}</div></div>`;
      } else {
        pipeEl.innerHTML = `<div class="alert-danger"><strong>⛔ ${mxState.lastPipe.stage}</strong><div style="margin-top:4px;">${mxState.lastPipe.detail}</div></div>`;
      }

      // 渲染日志与 CPU 中断计数
      el.querySelector("#m4-mx-log").innerHTML = mxState.logs.map(l => `<div>${l}</div>`).join("");
      el.querySelector("#m4-mx-cpu").innerHTML = `
        <table class="mini-table">
          <thead><tr><th>IRQ</th><th>目标核</th><th>设备通道</th><th>已收计数</th></tr></thead>
          <tbody>
            ${mxState.vectors.map(v => `
              <tr>
                <td><code>${v.irq}</code></td>
                <td>${v.cpu}</td>
                <td>${v.name}</td>
                <td><strong style="color:${v.count > 0 ? "var(--ok)" : "var(--text-muted)"};">${v.count}</strong></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;
    }

    // 绑定架构切换与 5 个快捷剧本
    el.querySelector("#m4-mx-arch-arm").onclick = () => {
      mxArch = "arm";
      applyArchDefaults(true);
      pushMxLog("🔄 已切换至 ARM64 GICv3 ITS 架构（ASIC-A FT D3000 实测门铃地址 0x36850040，硬件校验 07:00.0 DeviceID + EventID）。");
      drawMsixSim();
    };
    el.querySelector("#m4-mx-arch-x86").onclick = () => {
      mxArch = "x86";
      applyArchDefaults(true);
      pushMxLog("🔄 已切换至 x86_64 LAPIC 架构（门铃地址 0xFEE00000，MsgData 编码 CPU Vector）。");
      drawMsixSim();
    };
    el.querySelector("#m4-mx-p-ready").onclick = () => {
      mxState.mem = true; mxState.bm = true; mxState.disIntx = true; mxState.en = true; mxState.fm = false;
      mxState.vectors.forEach((v, i) => {
        v.addrLo = archDefaults[mxArch].doorbell;
        v.data = archDefaults[mxArch].dataList[i];
        v.mask = (i === 3); v.pba = false;
      });
      mxState.lastPipe = null;
      pushMxLog("✅ 剧本 ①：已恢复标准驱动就绪态（Vec #0..2 放行，Vec #3 保持屏蔽方便对比）。");
      drawMsixSim();
    };
    el.querySelector("#m4-mx-p-reset").onclick = () => {
      mxState.mem = false; mxState.bm = false; mxState.disIntx = false; mxState.en = false; mxState.fm = false;
      mxState.vectors.forEach(v => { v.addrLo = "0x00000000"; v.data = "0x00000000"; v.mask = true; v.pba = false; v.count = 0; });
      mxState.lastPipe = null;
      pushMxLog("🔄 剧本 ②：已复位至上电初始态（Mem=0, BM=0, Enable=0, Table 全 0 且 Mask=1）！请按顺序：开 Mem+ → 填门铃地址 → 清 Mask → 开 BusMaster+ & Enable+ → 触发中断！");
      drawMsixSim();
    };
    el.querySelector("#m4-mx-p-nobm").onclick = () => {
      mxState.mem = true; mxState.bm = false; mxState.disIntx = true; mxState.en = true; mxState.fm = false;
      mxState.vectors.forEach((v, i) => {
        v.addrLo = archDefaults[mxArch].doorbell;
        v.data = archDefaults[mxArch].dataList[i];
        v.mask = false; v.pba = false;
      });
      deliverVector(0, false);
      drawMsixSim();
    };
    el.querySelector("#m4-mx-p-pba").onclick = () => {
      mxState.mem = true; mxState.bm = true; mxState.disIntx = true; mxState.en = true; mxState.fm = false;
      mxState.vectors.forEach((v, i) => {
        v.addrLo = archDefaults[mxArch].doorbell;
        v.data = archDefaults[mxArch].dataList[i];
        v.mask = (i === 0); v.pba = false;
      });
      deliverVector(0, false);
      pushMxLog("👉 下一步：请点击右侧 Vec #0 的「Mask=1」按钮把它改成 Mask=0，观察硬件自动补发刚刚挂起在 PBA 的中断！");
      drawMsixSim();
    };
    el.querySelector("#m4-mx-p-fm").onclick = () => {
      mxState.mem = true; mxState.bm = true; mxState.disIntx = true; mxState.en = true; mxState.fm = true;
      mxState.vectors.forEach((v, i) => {
        v.addrLo = archDefaults[mxArch].doorbell;
        v.data = archDefaults[mxArch].dataList[i];
        v.mask = (i === 3); v.pba = false;
      });
      deliverVector(0, false);
      deliverVector(1, false);
      deliverVector(3, false);
      pushMxLog("👉 剧本 ⑤：Config FunctionMask=1 已开启！Vec #0/#1/#3 的事件全部被记账在 PBA（Bit0/1/3=1）。现在点击左侧「Bit14 FunctionMask: 1」清零放行 → 观察 Vec #0/#1 自动批量补发，而单路 Mask=1 的 Vec #3 仍保持静音等待！");
      drawMsixSim();
    };

    // 板块 4 内部分页切换（隐藏的分页仍保留 DOM，模拟器状态不丢失）
    function switchMsixPane(pane) {
      el.querySelectorAll("#m4-mx-tabs .msix-tab").forEach(b => b.classList.toggle("active", b.dataset.pane === pane));
      el.querySelectorAll("#m4-msix-lab .msix-pane").forEach(p => p.classList.toggle("active", p.dataset.pane === pane));
    }
    el.querySelectorAll("#m4-mx-tabs .msix-tab").forEach(btn => {
      btn.onclick = () => switchMsixPane(btn.dataset.pane);
    });
    el.querySelectorAll("#m4-msix-lab [data-jump-pane]").forEach(btn => {
      btn.onclick = () => {
        switchMsixPane(btn.dataset.jumpPane);
        const labBox = el.querySelector("#m4-msix-lab");
        if (labBox) labBox.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    });
    const msixBox = el.querySelector("#m4-msix-lab");
    if (msixBox) msixBox._switchPane = switchMsixPane;

    drawEras();
    drawCapWalkerAndHex();
    drawIndirectBody();
    drawMsixSim();
  }

  // =========================================================================
  // M5: BAR 0xFFFFFFFF 探测模拟器 + ASIC-A BAR0 图谱 + MMU/devmem 实操台
  // =========================================================================
  function renderM5(el) {
    const devSamples = S().devmemSamples;
    el.innerHTML = `
      <div class="lab-grid-2">
        <div class="lab-card">
          <div class="lab-card-header"><span>🧮 BAR 0xFFFFFFFF 写入探测计算器</span></div>
          <div class="calc-controls">
            <label>模拟设备窗口大小：
              <select id="m5-size">
                <option value="16384">16 KiB (02:00.0 BAR2)</option>
                <option value="1048576">1 MiB (00:03.0 BAR0)</option>
                <option value="16777216" selected>16 MiB (04:00.0 & ASIC-A BAR0 ★)</option>
                <option value="67108864">64 MiB (02:00.0 BAR0)</option>
              </select>
            </label>
            <label>位宽属性：
              <select id="m5-bits">
                <option value="32" selected>32-bit Non-Prefetchable (低4位 = 0x0)</option>
                <option value="64">64-bit Non-Prefetchable (低4位 = 0x4, 占2个槽)</option>
              </select>
            </label>
          </div>
          <div id="m5-probe-res"></div>
        </div>
        <div class="lab-card">
          <div class="lab-card-header"><span>🗺️ ASIC-A BAR0 (16 MiB) 寄存器分段图谱与 RC 警示</span></div>
          <div class="bar-map-list">
            ${S().asicASpec.bar0Map.map(seg => `
              <div class="bar-seg" style="border-left: 4px solid ${seg.color}">
                <div class="bar-seg-top">
                  <code>${seg.start} – ${seg.end}</code>
                  <span class="attr-badge ${seg.attr.includes("RC") ? "warn" : ""}">${seg.attr}</span>
                </div>
                <div class="bar-seg-name">${seg.name}</div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>

      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🧭 MMU 地址映射机制 &amp; busybox devmem 读取 BAR 寄存器实操台</span>
          <div class="btn-group">
            <button class="btn btn-sm btn-primary" id="m5-mode-drv">内核 Driver (pcim_iomap)</button>
            <button class="btn btn-sm btn-success" id="m5-mode-devmem">用户态 busybox devmem</button>
            <button class="btn btn-sm btn-danger" id="m5-mode-raw">❌ 错误：不经 MMU 直接访问物理地址</button>
          </div>
        </div>
        <div id="m5-mmu-flow" class="mmu-flow"></div>
        <div class="space-triad">
          <div class="space-card">
            <strong>① Physical Memory Space (物理内存空间)</strong>
            <span>分为 <b>Coherent DRAM</b> (可 Cache) 与 <b>Non-Coherent MMIO</b> (BAR 寄存器，必须 Non-Cacheable，若误开 Cache 修改将触发 <b>Machine Check</b>！) — 调试工具：<code>busybox devmem</code></span>
          </div>
          <div class="space-card">
            <strong>② I/O Address Space (x86 历史端口空间)</strong>
            <span>x86 专有 64 KiB 独立空间，用 <code>in/out</code> 指令访问（如 CAM <code>0xCF8/0xCFC</code>）；ARM64 无原生 I/O 指令，靠内存映射模拟 — 调试工具：<code>ioports</code></span>
          </div>
          <div class="space-card">
            <strong>③ Configuration Space (PCIe 配置空间)</strong>
            <span>每个 Function 4 KiB，经 CAM 或 ECAM（如 vesta <code>0x40000000</code>）访问；MMIO 三级转换：<b>驱动虚拟地址 (C)</b> ↔ <b>CPU 物理地址 (B, /proc/iomem)</b> ↔ <b>PCIe 总线地址 / BAR (A)</b>（x86/vesta 上 A=B）— 工具：<code>lspci / setpci</code></span>
          </div>
        </div>
        <div class="devmem-box">
          <div class="devmem-bar">
            <span><strong>📟 脱机试读 vesta BAR0 (物理基址 0x5e000000)：</strong>选择安全 RO 偏移立即执行 <code>busybox devmem</code></span>
            <div class="btn-group">
              <button class="btn btn-xs btn-primary m5-dm-btn" data-addr="0x5e000000">devmem 0x5e000000 32</button>
              <button class="btn btn-xs btn-primary m5-dm-btn" data-addr="0x5e000004">devmem 0x5e000004 32</button>
              <button class="btn btn-xs btn-success m5-dm-btn" data-addr="0x5e000008">devmem 0x5e000008 32 (日期★)</button>
              <button class="btn btn-xs btn-danger m5-dm-btn" data-addr="0x5e003000">尝试读 RC 区 0x5e003000</button>
              <button class="btn btn-xs" id="m5-open-term">💻 在终端运行</button>
            </div>
          </div>
          <div id="m5-dm-out" class="event-log" style="margin-top:8px;"></div>
        </div>
      </div>
    `;

    function drawProbe() {
      const sz = +el.querySelector("#m5-size").value;
      const bits = +el.querySelector("#m5-bits").value;
      const mask = ((~(sz - 1)) >>> 0);
      const lowNib = bits === 64 ? 0x4 : 0x0;
      const readback = ((mask & 0xFFFFFFF0) | lowNib) >>> 0;
      const masked = (readback & 0xFFFFFFF0) >>> 0;
      const computed = (((~masked) >>> 0) + 1) >>> 0;
      el.querySelector("#m5-probe-res").innerHTML = `
        <div class="probe-steps">
          <div><b>① UEFI 写入探测值：</b><code>0xFFFFFFFF</code></div>
          <div><b>② 硬件读回掩码：</b><code>0x${readback.toString(16).toUpperCase().padStart(8, "0")}</code> (低4位属性 = 0x${lowNib})</div>
          <div><b>③ 屏蔽低4位取反+1：</b><code>~(0x${masked.toString(16).toUpperCase().padStart(8, "0")}) + 1 = 0x${computed.toString(16).toUpperCase()}</code> = <b>${(computed >= 1048576 ? (computed / 1048576) + " MiB" : (computed / 1024) + " KiB")}</b></div>
          <div><b>④ 占用槽位与对齐：</b>占用 <b>${bits === 64 ? "BAR0 + BAR1（2个32位槽，下一个可用为 BAR2）" : "仅 BAR0（1个32位槽）"}</b>；基址必须按 <code>0x${computed.toString(16).toUpperCase()}</code> 自然对齐！</div>
        </div>
      `;
    }

    function drawMmu(mode) {
      const box = el.querySelector("#m5-mmu-flow");
      if (mode === "drv") {
        box.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step"><span>① Driver 虚拟地址</span><code>0xffff800012000008</code><small>pcim_iomap() 返回的 void __iomem*</small></div>
            <div class="mmu-arrow">→ MMU 页表查询<br><small>Device / Non-Cacheable</small> →</div>
            <div class="mmu-step hi"><span>② BAR0 物理地址</span><code>0x5e000008</code><small>落在 00:03.0 桥转发窗口</small></div>
            <div class="mmu-arrow">→ PCIe MRd TLP →</div>
            <div class="mmu-step ok"><span>③ FPGA BAR0+0x08</span><code>0x20251209</code><small>CplD 原路返回 CPU 寄存器</small></div>
          </div>
          <p class="hint-text">✅ <b>内核驱动标准路径</b>：现代 CPU 开启 MMU 后所有访存皆为虚拟地址；<code>ioremap / pcim_iomap</code> 同时完成了<b>建立页表映射</b>与<b>关闭 CPU Cache</b> 两件大事。</p>
        `;
      } else if (mode === "devmem") {
        box.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step"><span>① 用户敲物理地址</span><code>busybox devmem 0x5e000008 32</code><small>内部 open("/dev/mem", O_SYNC)</small></div>
            <div class="mmu-arrow">→ mmap() 建用户页表<br><small>虚拟地址 0x7f9a210008</small> →</div>
            <div class="mmu-step hi"><span>② MMU 翻译回物理地址</span><code>0x5e000008</code><small>并未绕过 MMU！依然靠页表翻译</small></div>
            <div class="mmu-arrow">→ PCIe MRd TLP →</div>
            <div class="mmu-step ok"><span>③ 终端打印结果</span><code>0x20251209</code><small>读完立即 munmap() 释放映射</small></div>
          </div>
          <p class="hint-text">✅ <b>揭秘 busybox devmem</b>：看似直接读物理地址，实则是在用户态借内核 <code>/dev/mem + mmap</code> 临时完成了一次 MMU 虚拟地址映射（且 <code>O_SYNC</code> 禁用缓存）。</p>
        `;
      } else {
        box.innerHTML = `
          <div class="alert-danger">
            <strong>💥 错误示范：在内核驱动中跳过 ioremap 直接写 <code>*(volatile u32 *)0x5e000008</code>！</strong><br/>
            CPU 的 MMU 会把 <code>0x5e000008</code> 当成<b>虚拟地址</b>去查页表——而页表中根本没有这一项（或指向了完全无关的用户空间内存），瞬间触发 <b>Unable to handle kernel paging request at virtual address 000000005e000008 (Kernel Oops / Panic)</b>！
          </div>
        `;
      }
    }

    function runDevmem(addr) {
      const out = el.querySelector("#m5-dm-out");
      if (addr === "0x5e003000") {
        out.innerHTML = `
          <div style="color:#38bdf8;">$ sudo busybox devmem 0x5e003000 32</div>
          <div style="color:#f87171;">⛔ [安全红线拦截] 0x5e003000 属于潜在 RC（Read-Clear）状态寄存器区域！使用 devmem 盲读会直接清空硬件锁存状态，影响生产业务，请仅单点读取已确认的 RO 寄存器。</div>
        `;
        return;
      }
      const s = devSamples[addr];
      out.innerHTML = `
        <div style="color:#38bdf8;">$ sudo busybox devmem ${addr} 32</div>
        <div style="color:#34d399;font-size:14px;font-weight:700;">${s.val}</div>
        <div style="color:#94a3b8;">[vesta 实机快照验证] ${s.offset} (${s.attr}) → ${s.meaning}</div>
        <div style="color:#fbbf24;">[底层动作] open("/dev/mem", O_SYNC) → mmap(phys=${addr} → virt) → 32-bit ldr → PCIe MRd TLP → CplD(${s.val}) → munmap()</div>
      `;
    }

    el.querySelector("#m5-size").onchange = drawProbe;
    el.querySelector("#m5-bits").onchange = drawProbe;
    el.querySelector("#m5-mode-drv").onclick = () => drawMmu("drv");
    el.querySelector("#m5-mode-devmem").onclick = () => drawMmu("devmem");
    el.querySelector("#m5-mode-raw").onclick = () => drawMmu("raw");
    el.querySelectorAll(".m5-dm-btn").forEach(b => {
      b.onclick = () => runDevmem(b.dataset.addr);
    });
    el.querySelector("#m5-open-term").onclick = () => window.VestaTerminal && window.VestaTerminal.open("busybox devmem 0x5e000008 32");

    drawProbe();
    drawMmu("devmem");
    runDevmem("0x5e000008");
  }

  // =========================================================================
  // M6: MSI vs MSI-X 中断风暴对比实验室 & MSI-X Table 编辑器
  // =========================================================================
  function renderM6(el) {
    const ints = S().interruptsData;
    const maxCnt = Math.max(...ints.map(x => x.count));
    let m6FuncMask = false;
    let msixRows = [
      { vec: 0, name: "I2C #0 (MGMT)", addr: "0x0000000036850040", phys: "0x5e800000", data: "0x00000000", cpu: "CPU0", masked: false, pba: false, hits: 0 },
      { vec: 1, name: "I2C #1 (PORT 1)", addr: "0x0000000036850040", phys: "0x5e800010", data: "0x00000001", cpu: "CPU1", masked: false, pba: false, hits: 0 },
      { vec: 84, name: "I2C #84 (L2SW)", addr: "0x0000000036850040", phys: "0x5e800540", data: "0x00000054", cpu: "CPU6", masked: false, pba: false, hits: 0 },
      { vec: 86, name: "SFF 插拔事件", addr: "0x0000000036850040", phys: "0x5e800560", data: "0x00000056", cpu: "CPU7", masked: true, pba: false, hits: 0 }
    ];

    el.innerHTML = `
      <div class="lab-grid-2">
        <div class="lab-card">
          <div class="lab-card-header"><span>🔥 vesta 实机中断风暴实证（/proc/interrupts 真实快照）</span></div>
          <div class="storm-bars">
            ${ints.map(r => {
              const pct = r.count === 0 ? 1 : Math.max(3, Math.round((r.count / maxCnt) * 100));
              return `
                <div class="storm-row">
                  <div class="storm-lbl">IRQ ${r.irq} (${r.cpu}) <small>${r.dev}</small></div>
                  <div class="storm-track"><div class="storm-fill ${r.count > 1e8 ? "hot" : ""}" style="width:${pct}%"></div></div>
                  <div class="storm-val">${r.count.toLocaleString()}</div>
                </div>
              `;
            }).join("")}
          </div>
          <div class="storm-sim">
            <label>模拟每帧读写字节数（滑块体验“逐字节 MSI” vs “帧模式 MSI-X”降频威力）：<strong id="m6-bytes-lbl">32</strong> 字节/帧</label>
            <input type="range" id="m6-bytes" min="1" max="128" value="32" />
            <div id="m6-sim-out" class="mono-line"></div>
          </div>
        </div>
        <div class="lab-card">
          <div class="lab-card-header"><span>🎛️ ASIC-A 07:00.0 (FT D3000) MSI-X Vector Table 交互编辑器</span></div>
          <div id="m6-msix-tbl"></div>
          <div class="alert-warn" style="margin-top:10px;">
            <strong>📋 文档草案与实机落地对照（Excel v0.2 vs FT D3000 07:00.0 实机）：</strong>
            <ul>${S().asicASpec.draftConflicts.map(c => `<li>${c}</li>`).join("")}</ul>
          </div>
        </div>
      </div>

      <!-- 新增：DMA & IOMMU 双向地址转换路径图 (X <-> Y <-> Z) -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🔀 DMA 双向地址转换全景（虚拟 X ↔ 物理 Y ↔ IOMMU / 设备总线地址 Z）</span>
          <div class="btn-group">
            <button class="btn btn-sm btn-primary" id="m6-iommu-pass">vesta 实况：iommu.passthrough=1 (Z = Y)</button>
            <button class="btn btn-sm btn-success" id="m6-iommu-on">开启 IOMMU 隔离映射 (Z ≠ Y)</button>
          </div>
        </div>
        <div id="m6-dma-view"></div>
      </div>
    `;

    function drawSim() {
      const b = +el.querySelector("#m6-bytes").value;
      const oldIrq = 10000 * (b + 2); // 每字节+START/STOP 均中断
      const newIrq = 10000;           // 每帧仅 1 次完成中断
      const ratio = (oldIrq / newIrq).toFixed(1);
      el.querySelector("#m6-bytes-lbl").textContent = b;
      el.querySelector("#m6-sim-out").innerHTML = `每秒 10,000 次光模块读帧：Ocores 逐字节 MSI ≈ <b>${oldIrq.toLocaleString()} 次中断/秒</b> → 帧/DMA + MSI-X 仅需 <b>${newIrq.toLocaleString()} 次/秒</b>（中断频率直降 <b>${ratio}×</b>！）`;
    }

    function drawMsix() {
      el.querySelector("#m6-msix-tbl").innerHTML = `
        <div class="m6-fm-bar">
          <div>
            <strong>[b0] MsgCtl[14] Function Mask (<code>0xB3[6]</code>)：</strong>
            <button class="btn btn-xs ${m6FuncMask ? "btn-warn" : "btn-success"}" id="m6-fm-btn">${m6FuncMask ? "1 (全体静音总闸开启!)" : "0 (全局放行)"}</button>
          </div>
          <button class="btn btn-xs btn-primary" id="m6-jump-msix">🧭 打开 M4「ASIC-A MSI-X 完整实验室」→</button>
        </div>
        <div class="msix-fmt-meta" style="margin-bottom:6px;">
          FT D3000 <code>07:00.0</code> 实测：<code>BAR0=0x5e000000</code> · <code>Table=0x5e800000</code> (Count=<b>417</b>) · <code>PBA=0x5e900000</code> · ITS 门铃 <code>0x36850040</code>
        </div>
        <table class="mini-table">
          <thead><tr><th>Vec / 物理址</th><th>功能通道</th><th>MsgData</th><th>单路 Mask(b0)</th><th>PBA</th><th>触发</th></tr></thead>
          <tbody>
            ${msixRows.map((r, i) => {
              const muted = m6FuncMask || r.masked;
              return `
              <tr class="${muted ? "row-muted" : ""}">
                <td><strong>#${r.vec}</strong><br><code style="font-size:10px;">${r.phys}</code></td>
                <td>${r.name} <small style="color:var(--text-muted);">(${r.cpu} · ${r.hits}次)</small></td>
                <td><code>${r.data}</code></td>
                <td><button class="btn btn-xs ${r.masked ? "btn-danger" : "btn-success"}" data-idx="${i}">${r.masked ? "Mask=1" : "Mask=0"}</button></td>
                <td><span class="pba-dot ${r.pba ? "pending" : ""}">${r.pba ? "1(挂起)" : "0"}</span></td>
                <td><button class="btn btn-xs btn-primary" data-trig="${i}">⚡</button></td>
              </tr>
              `;
            }).join("")}
          </tbody>
        </table>
        <p class="hint-text">两级屏蔽逻辑：<code>实际静音 = FunctionMask(Config 0xB2[14]) OR Table[i].Mask(BAR 0x5e800000+i×0x10+0xC[0])</code>。屏蔽期间点 ⚡ 会点亮 <b>PBA=1</b> 记账；清零屏蔽后自动补发（且 <code>FunctionMask</code> 不覆盖各路原 <code>Mask</code> 值）！</p>
      `;
      el.querySelector("#m6-fm-btn").onclick = () => {
        m6FuncMask = !m6FuncMask;
        if (!m6FuncMask) {
          msixRows.forEach(r => {
            if (r.pba && !r.masked) { r.pba = false; r.hits++; }
          });
        }
        drawMsix();
      };
      el.querySelector("#m6-jump-msix").onclick = () => {
        if (window.PCIeApp && window.PCIeApp.jumpToMsixLab) {
          window.PCIeApp.jumpToMsixLab("design");
        }
      };
      el.querySelectorAll("#m6-msix-tbl [data-idx]").forEach(btn => {
        btn.onclick = () => {
          const i = +btn.dataset.idx;
          msixRows[i].masked = !msixRows[i].masked;
          if (!m6FuncMask && !msixRows[i].masked && msixRows[i].pba) {
            msixRows[i].pba = false;
            msixRows[i].hits++;
          }
          drawMsix();
        };
      });
      el.querySelectorAll("#m6-msix-tbl [data-trig]").forEach(btn => {
        btn.onclick = () => {
          const r = msixRows[+btn.dataset.trig];
          if (m6FuncMask || r.masked) {
            r.pba = true;
          } else {
            r.pba = false;
            r.hits++;
          }
          drawMsix();
        };
      });
    }

    function drawDma(mode) {
      const box = el.querySelector("#m6-dma-view");
      el.querySelector("#m6-iommu-pass").classList.toggle("btn-primary", mode === "pass");
      el.querySelector("#m6-iommu-on").classList.toggle("btn-primary", mode === "on");
      if (mode === "pass") {
        box.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step"><span>① Driver 虚拟地址 (X)</span><code>kmalloc() → 0xffff00018a200000</code><small>CPU 通过 MMU 读写此 DMA Buffer</small></div>
            <div class="mmu-arrow">── MMU 页表 ──▶</div>
            <div class="mmu-step hi"><span>② 系统 RAM 物理地址 (Y)</span><code>0x00000001_0a200000</code><small>真实内存条中的物理页</small></div>
            <div class="mmu-arrow">◀── IOMMU 直通 (Z = Y) ──</div>
            <div class="mmu-step ok"><span>③ 设备 DMA 总线地址 (Z)</span><code>dma_map_single() → 0x10a200000</code><small>驱动把 Z 写入设备 DMA 描述符</small></div>
          </div>
          <p class="hint-text">🟢 <b>vesta 实机印证</b>：在 vesta <code>/proc/cmdline</code> 中配置了 <code>iommu.passthrough=1</code>，此时 IOMMU 透传，DMA 地址 Z 直接等于物理地址 Y（无页表翻译开销，适合交换机等低延迟平台）；但驱动代码<b>依然必须</b>统一调用标准 <code>dma_alloc_coherent / dma_map_single</code> API 保证可移植性！</p>
        `;
      } else {
        box.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step"><span>① Driver 虚拟地址 (X)</span><code>kmalloc() → 0xffff00018a200000</code><small>设备绝不能用 X（DMA 不走 CPU MMU！）</small></div>
            <div class="mmu-arrow">── CPU MMU ──▶</div>
            <div class="mmu-step hi"><span>② 系统 RAM 物理地址 (Y)</span><code>0x00000001_0a200000</code><small>受保护的系统物理内存</small></div>
            <div class="mmu-arrow">◀── IOMMU IOVA 页表翻译 ──</div>
            <div class="mmu-step ok"><span>③ 设备 DMA / IOVA 地址 (Z)</span><code>dma_map_single() → 0x00000000_ff800000</code><small>设备仅可见 IOMMU 授权的 Z，越界即拦截！</small></div>
          </div>
          <p class="hint-text">🛡️ <b>开启 IOMMU 的核心价值</b>：把离散物理页拼成设备眼中的连续地址、让 32-bit DMA 设备访问 4GB 以上内存，并且实现硬件级沙箱隔离（防止异常外设或虚拟机直通设备写坏宿主机内核内存）。</p>
        `;
      }
    }

    el.querySelector("#m6-bytes").oninput = drawSim;
    el.querySelector("#m6-iommu-pass").onclick = () => drawDma("pass");
    el.querySelector("#m6-iommu-on").onclick = () => drawDma("on");
    drawSim();
    drawMsix();
    drawDma("pass");
  }

  // =========================================================================
  // M7: 复位域影响矩阵 & AER 故障诊断树
  // =========================================================================
  function renderM7(el) {
    const resets = [
      { id: "soft", name: "模块级局部软复位 (单路 I2C)", impact: { pcieLink: "无影响 ✅", barCfg: "保持 ✅", otherI2c: "其余84路正常 ✅", target: "仅该路控制器清零恢复 🔄", cpu: "无影响 ✅" }, note: "ASIC-A REQ-FN-082 首选：最小爆炸半径，解决单光模块拉死总线。" },
      { id: "flr", name: "PCIe FLR (Function Level Reset)", impact: { pcieLink: "L0 链路不断 ✅", barCfg: "除部分保留外需恢复 ⚠️", otherI2c: "全部 85 路中断 ❌", target: "整个 Endpoint 复位 🔄", cpu: "无影响 ✅" }, note: "注意：vesta 04:00.0 DevCap 显示 FLReset-，当前硬件不支持 FLR。" },
      { id: "hot", name: "Secondary Bus Hot Reset", impact: { pcieLink: "下游链路断连重训 ❌", barCfg: "BAR0/MSI 全部丢失 ❌", otherI2c: "全部中断 ❌", target: "FPGA PCIe 硬核复位 🔄", cpu: "需驱动 save/restore ⚠️" }, note: "上游桥 00:03.0 置位 BridgeCtl Reset 触发，必须提前保存配置空间。" },
      { id: "cold", name: "整机硬件复位 (PERST#)", impact: { pcieLink: "完全重建 ❌", barCfg: "UEFI 重新枚举分配 ❌", otherI2c: "全部重启 ❌", target: "FPGA 整片硬件复位 🔄", cpu: "整机重启 🔄" }, note: "ASIC-A REQ-FN-081：CPU 硬件复位同步复位 FPGA，并加载新升级的镜像。" },
      { id: "flash", name: "双镜像在线热重载 (反面教材⚠)", impact: { pcieLink: "Surprise Link Down 💥", barCfg: "立即失联全 0xFFFF 💥", otherI2c: "全线瘫痪 💥", target: "SRAM 断电重配 💥", cpu: "可能触发 AER Fatal / SError 💥" }, note: "REQ-FN-083 严禁运行期带电重配 FPGA！在线升级仅写 Flash 备用区，待下一次整机复位切换。" }
    ];

    const aerItems = [
      { code: "BadDLLP / Rollover", level: "Correctable (L2)", cause: "差分信号抖动或误码导致 LCRC 失败、Replay Buffer 重传。", action: "测量 100MHz REFCLK 质量与眼图，检查金手指/PCB 阻抗。" },
      { code: "CmpltTO (Completion Timeout)", level: "Uncorrectable Non-Fatal (L3)", cause: "CPU 发出 Non-Posted Read 后超过 50ms 未收到 FPGA 的 CplD（例如 FPGA 内部总线卡死）。", action: "读取 AER HeaderLog 定位卡死的寄存器偏移，检查 FPGA 内部 AXI 译码超时兜底逻辑。" },
      { code: "MalfTLP (Malformed TLP)", level: "Uncorrectable Fatal (L3)", cause: "收到违反协议的 TLP（最常见：发送包负载超过接收端 DevCtl MPS 限制！）。", action: "核对上下游 DevCtl MPS 是否全路径一致，并分析 HeaderLog。" },
      { code: "UnsupReq (Unsupported Request)", level: "Uncorrectable Non-Fatal (L3)", cause: "访问了未映射地址或未使能解码的 BAR / 错误配置空间偏移。", action: "核对 Command Mem+ 位及驱动 ioremap 偏移是否越界。" }
    ];

    let curR = "soft";
    let curA = 0;

    el.innerHTML = `
      <div class="lab-grid-2">
        <div class="lab-card">
          <div class="lab-card-header"><span>🔄 复位域爆炸半径影响矩阵（点选不同复位机制）</span></div>
          <div class="step-pills" id="m7-r-btns"></div>
          <div id="m7-r-table"></div>
        </div>
        <div class="lab-card">
          <div class="lab-card-header"><span>🩺 AER 错误位逐层诊断树</span></div>
          <div class="step-pills" id="m7-a-btns"></div>
          <div id="m7-a-detail"></div>
        </div>
      </div>

      <!-- 新增：Linux Kernel pcie_do_recovery() 错误恢复状态机 (drivers/pci/pcie/err.c) -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🐧 Linux Kernel 源码透视：drivers/pci/pcie/err.c · pcie_do_recovery() 恢复状态机</span>
          <div class="btn-group" id="m7-ers-btns">
            <button class="btn btn-xs btn-primary" data-res="can">模拟驱动返回：CAN_RECOVER</button>
            <button class="btn btn-xs btn-warn" data-res="reset">模拟驱动返回：NEED_RESET</button>
            <button class="btn btn-xs btn-danger" data-res="disc">模拟驱动返回：DISCONNECT</button>
          </div>
        </div>
        <div id="m7-ers-view"></div>
      </div>
    `;

    function drawR() {
      el.querySelector("#m7-r-btns").innerHTML = resets.map(r =>
        `<button class="pill ${r.id === curR ? "active" : ""}" data-id="${r.id}">${r.name}</button>`
      ).join("");
      const r = resets.find(x => x.id === curR);
      el.querySelector("#m7-r-table").innerHTML = `
        <table class="mini-table">
          <tbody>
            <tr><th>PCIe 链路状态</th><td>${r.impact.pcieLink}</td></tr>
            <tr><th>BAR0 / 配置空间</th><td>${r.impact.barCfg}</td></tr>
            <tr><th>其余 84 路 I2C</th><td>${r.impact.otherI2c}</td></tr>
            <tr><th>目标硬件状态</th><td>${r.impact.target}</td></tr>
            <tr><th>主机 CPU 影响</th><td>${r.impact.cpu}</td></tr>
          </tbody>
        </table>
        <div class="mono-line" style="margin-top:8px;">${r.note}</div>
      `;
      el.querySelectorAll("#m7-r-btns .pill").forEach(b => {
        b.onclick = () => { curR = b.dataset.id; drawR(); };
      });
    }

    function drawA() {
      el.querySelector("#m7-a-btns").innerHTML = aerItems.map((a, i) =>
        `<button class="pill ${i === curA ? "active" : ""}" data-i="${i}">${a.code}</button>`
      ).join("");
      const a = aerItems[curA];
      el.querySelector("#m7-a-detail").innerHTML = `
        <div class="aer-card">
          <div><b>严重级别与 OSI 层：</b><span class="stage-badge">${a.level}</span></div>
          <p><b>典型根因：</b>${a.cause}</p>
          <p><b>标准排障动作：</b>${a.action}</p>
        </div>
      `;
      el.querySelectorAll("#m7-a-btns .pill").forEach(b => {
        b.onclick = () => { curA = +b.dataset.i; drawA(); };
      });
    }

    function drawErs(res) {
      el.querySelectorAll("#m7-ers-btns button").forEach(b => {
        b.classList.toggle("btn-primary", b.dataset.res === res);
      });
      const box = el.querySelector("#m7-ers-view");
      if (res === "can") {
        box.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step hi"><span>1. AER/DPC 捕获错误</span><code>pcie_do_recovery()</code><small>drivers/pci/pcie/err.c</small></div>
            <div class="mmu-arrow">→</div>
            <div class="mmu-step"><span>2. 广播错误通知</span><code>report_error_detected()</code><small>调用驱动 .error_detected() → 返回 CAN_RECOVER</small></div>
            <div class="mmu-arrow">→ 无需硬复位 →</div>
            <div class="mmu-step ok"><span>3. 恢复业务运行</span><code>report_resume()</code><small>调用驱动 .resume() 重启队列与 I/O ✅</small></div>
          </div>
          <p class="hint-text">📘 参见 <code>Documentation/PCI/pci-error-recovery.rst</code>：非致命错误且硬件通道未冻结时，驱动返回 <code>PCI_ERS_RESULT_CAN_RECOVER</code> 即可跳过链路复位直接平滑恢复！</p>
        `;
      } else if (res === "reset") {
        box.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step hi"><span>1. 广播错误</span><code>report_error_detected()</code><small>驱动返回 NEED_RESET（请求复位链路）</small></div>
            <div class="mmu-arrow">→</div>
            <div class="mmu-step" style="border-color:var(--i2c);background:var(--i2c-bg);"><span>2. 执行链路/槽位复位</span><code>reset_subordinates()</code><small>内核重置下游链路并恢复基本配置</small></div>
            <div class="mmu-arrow">→</div>
            <div class="mmu-step"><span>3. 通知重初始化</span><code>report_slot_reset()</code><small>驱动 .slot_reset() 恢复 BAR 与寄存器</small></div>
            <div class="mmu-arrow">→</div>
            <div class="mmu-step ok"><span>4. 恢复业务</span><code>report_resume()</code><small>驱动 .resume() 重新使能中断与业务 ✅</small></div>
          </div>
          <p class="hint-text">📘 若驱动未注册 <code>.err_handler</code>，内核将其视为“不感知错误驱动”，一旦遇严重错误只能粗暴退化为卸载/拔除流程！</p>
        `;
      } else {
        box.innerHTML = `
          <div class="mmu-chain">
            <div class="mmu-step hi"><span>1. 广播错误</span><code>report_error_detected()</code><small>驱动判定硬件已不可救药 → 返回 DISCONNECT</small></div>
            <div class="mmu-arrow">→ 中止恢复 →</div>
            <div class="mmu-step" style="border-color:var(--danger);background:var(--danger-bg);"><span>2. 隔离并安全下线</span><code>pci_stop_and_remove_bus_device()</code><small>干净解绑驱动、摘除设备，保全整机系统不宕机！</small></div>
          </div>
          <p class="hint-text">📘 这正是企业级服务器与交换机靠 Linux PCI Error Recovery 实现“单卡故障隔离、整机不 Kernel Panic”的核心机制。</p>
        `;
      }
    }

    el.querySelectorAll("#m7-ers-btns button").forEach(b => {
      b.onclick = () => drawErs(b.dataset.res);
    });

    drawR();
    drawA();
    drawErs("reset");
  }

  // =========================================================================
  // M8: 跨总线全链路动图（PCIe 承载 I2C）& 驱动演进对比
  // =========================================================================
  function renderM8(el) {
    const hops = [
      { title: "1. 用户态应用", tag: "OSI L7", detail: "SONiC 进程执行 i2cget -y 4 0x50 0x60，试图读取 1 号光模块 DOM 实时温度。" },
      { title: "2. Linux I2C Core & 子驱动", tag: "MFD 虚拟子设备", detail: "内核路由到虚拟 platform_device `dml_fpga_ocores_dev.4`，其独占 BAR0 切片 0x5e000100–0x5e00011f，完全无需懂 PCIe 细节！" },
      { title: "3. PCIe 事务/链路/物理层", tag: "PCIe L3→L2→L1", detail: "子驱动 iowrite32 触发 MWr TLP（+Seq/LCRC → 8b/10b → Gen2 x1 5GT/s 差分线）穿过 Root Port 00:03.0 直达 FPGA 04:00.0。" },
      { title: "4. FPGA BAR0 → I2C Master", tag: "硬件协议桥接", detail: "FPGA 硬核解包 TLP 写入内部 Ocores I2C 控制器寄存器，硬件状态机驱动物理 I2C 引脚 SCL/SDA 向光模块 (0x50) 发起读时序。" },
      { title: "5. MSI / MSI-X 异步回传", tag: "闭环返回", detail: "光模块回传温度字节后，FPGA 主动向 GIC ITS (0x29a30040) 发一条 MWr TLP（MSI/MSI-X 中断）唤醒 CPU；驱动读回数据、清中断并加 Read-back 屏障！" }
    ];
    let hop = 0;

    el.innerHTML = `
      <div class="lab-card">
        <div class="lab-card-header">
          <span>🚀 端到端跨总线全链路追踪：PCIe 承载 I2C 读光模块温度</span>
          <div class="btn-group">
            <button class="btn btn-sm btn-primary" id="m8-next">推进下一跳 ▶</button>
            <button class="btn btn-sm btn-success" id="m8-open-term">💻 打开脱机 vesta 排障终端通关</button>
          </div>
        </div>
        <div class="hop-track" id="m8-track"></div>
        <div class="hop-detail" id="m8-detail"></div>
        <div class="arch-compare">
          <div class="arch-box">
            <h5>vesta 实机 (daminglake 04:00.0)</h5>
            <ul>
              <li>VID/DID: <code>1dee:4c11</code>（pci.ids 误标）</li>
              <li>中断：MSI <code>32/32</code> 满配，Ocores 逐字节触发 11.55 亿次中断</li>
              <li>子设备：15 路 I2C (<code>0x20</code> 步长) + MDIO / FW / MISC / SFF</li>
            </ul>
          </div>
          <div class="arch-box target">
            <h5>ASIC-A 目标平台 (SPM v3.18)</h5>
            <ul>
              <li>VID/DID: 永久固定 <code>0000:0A01</code> + BAR0 <code>Magic=0x5a</code> 自描述</li>
              <li>中断：<b>MSI-X</b>（2048 向量上限）+ 帧/DMA 模式消灭中断风暴</li>
              <li>子设备：扩容至 <b>85 路 I2C</b>（17 MGMT + 67 PORT + 1 L2SW），驱动 Add-only 零改代码</li>
            </ul>
          </div>
        </div>
      </div>

      <!-- 新增：Linux PCI 驱动框架三元组 + probe 8步 / remove 逆序 7步 对称核对卡 -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🧱 Linux PCI 驱动框架三元组 &amp; probe() 8 步 ↔ remove() 逆序 7 步黄金铁律</span>
        </div>
        <div class="triad-bar">
          <div class="triad-pill"><b>1. PCI Bus 注册</b><small>内核启动自动创建 pci_bus_type</small></div>
          <div class="triad-arrow">→</div>
          <div class="triad-pill"><b>2. pci_dev 自动注册</b><small>BIOS/内核枚举后自动生成 04:00.0</small></div>
          <div class="triad-arrow">→</div>
          <div class="triad-pill hi"><b>3. 驱动开发者只需写 pci_driver</b><small>id_table 匹配后回调 probe() / remove()</small></div>
        </div>
        <div class="lifecycle-grid" id="m8-lifecycle"></div>
        <div class="lc-hw-panel" id="m8-lc-tip" style="margin-top:10px;"></div>
      </div>

      <!-- 新增：Linux Kernel PCI Framework 宏观源码地图（点击任意模块看硬件↔源码映射） -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🐧 Linux Kernel PCI Framework 宏观源码地图（drivers/pci/ 核心骨架导读）</span>
        </div>
        <div class="kobj-strip">
          <div class="kobj-node"><code>struct pci_host_bridge</code><small>对应 Root Complex / ACPI PNP0A08:00</small></div>
          <div class="kobj-arrow">1:N →</div>
          <div class="kobj-node"><code>struct pci_bus</code><small>对应物理/虚拟总线 (Bus 00 / Bus 04)</small></div>
          <div class="kobj-arrow">1:N →</div>
          <div class="kobj-node hi"><code>struct pci_dev</code><small>对应具体设备 Function (04:00.0 FPGA)</small></div>
          <div class="kobj-arrow">↔ match ↔</div>
          <div class="kobj-node ok"><code>struct pci_driver</code><small>对应我们的驱动 (daminglake_fpga_pci)</small></div>
        </div>
        <div class="step-pills" id="m8-ksrc-tabs" style="margin-top:10px;"></div>
        <div id="m8-ksrc-detail" class="ksrc-detail"></div>
      </div>
    `;

    const ksrcModules = [
      {
        id: "regs",
        label: "pci_regs.h (协议字典)",
        file: "include/uapi/linux/pci_regs.h & include/linux/pci.h",
        proto: "完整映射 PCI 3.0 + PCIe 3.0 配置空间 0x00–0xFFF 所有偏移与位掩码",
        funcs: "PCI_VENDOR_ID (0x00), PCI_COMMAND (0x04), PCI_CAP_ID_MSI (0x05), PCI_CAP_ID_EXP (0x10), PCI_EXT_CAP_ID_ERR (0x01)",
        vesta: "比翻 800 页 PDF 快 10 倍！写驱动或手工解码 lspci -xxxx 时直接搜 pci_regs.h 即可精准核对每一个 bit。"
      },
      {
        id: "ecam",
        label: "ecam.c & access.c (配置读写)",
        file: "drivers/pci/ecam.c & drivers/pci/access.c",
        proto: "把硬件 ECAM 内存窗口抽象成统一的 pci_read_config_* / pci_write_config_* 接口",
        funcs: "pci_ecam_create() → pci_generic_config_read() → pci_bus_read_config_dword() / pcie_capability_read_word()",
        vesta: "vesta 开机 [0.490s] ACPI 声明 ECAM 0x40000000-0x4fffffff，由 ecam.c ioremap 后提供全树 256 条总线的免锁配置空间访问。"
      },
      {
        id: "probe",
        label: "probe.c (DFS 枚举与 BAR 探测)",
        file: "drivers/pci/probe.c",
        proto: "实现 DFS 总线扫描、BDF 发现、Multi-Function 检测与 BAR 0xFFFFFFFF 大小探测",
        funcs: "pci_scan_root_bus() → pci_scan_child_bus() → pci_scan_slot() → pci_scan_single_device() → pci_setup_device() → pci_read_bases()",
        vesta: "vesta 开机 [0.491s] 打印 pci 0000:04:00.0: [1dee:4c11] type 00 class 0x058000，正是 probe.c 发现 FPGA 并建好 struct pci_dev 的现场证据。"
      },
      {
        id: "setup",
        label: "setup-bus.c (窗口与 BAR 分配)",
        file: "drivers/pci/setup-bus.c",
        proto: "自底向上汇总子树 BAR 需求、自顶向下自然对齐切分物理窗口并编程桥 Base/Limit",
        funcs: "pci_bus_size_bridges() → pci_bus_assign_resources() → pci_setup_bridge()",
        vesta: "vesta 开机 [0.492s] 把 04:00.0 的 BAR0 从固件初值 0x5d000000 重新对齐分配到 0x5e000000，并写入上游桥 00:03.0 转发窗口！"
      },
      {
        id: "drv",
        label: "pci-driver.c (驱动匹配绑定)",
        file: "drivers/pci/pci-driver.c",
        proto: "衔接 Linux 统一设备驱动模型，按 id_table 匹配 pci_dev 与 pci_driver 并管理电源 PM",
        funcs: "pci_register_driver() → pci_bus_match() → pci_device_probe() → local_pci_probe() → drv->probe()",
        vesta: "vesta [7.094s] 加载 daminglake_fpga_core 后匹配 1dee:4c11，回调 fpga_probe()，触发 enabling device (0400 -> 0402)。"
      },
      {
        id: "msi",
        label: "msi.c (MSI / MSI-X 引擎)",
        file: "drivers/pci/msi.c (新版在 drivers/pci/msi/)",
        proto: "管理 MSI 32 向量与 MSI-X BAR 向量表编程、与底层 ARM64 GIC ITS / x86 APIC 对接",
        funcs: "pci_alloc_irq_vectors() → __pci_enable_msix_range() / __pci_enable_msi_range() → pci_irq_vector()",
        vesta: "vesta 为 04:00.0 分配 32 路 MSI (IRQ 50–81) 并自动把 ITS 门铃地址 0x29a30040 写入配置空间 0x54；ASIC-A 同 API 无缝切 MSI-X。"
      },
      {
        id: "aer",
        label: "pcie/aer.c & err.c (Root Port 服务与恢复)",
        file: "drivers/pci/pcie/portdrv.c, aer.c, err.c",
        proto: "为 Root Port 00:03.0 注册 pcieport 驱动，承载 AER 收集、HeaderLog 打印与错误恢复状态机",
        funcs: "aer_isr() → aer_process_err_devices() → pcie_do_recovery() → report_error_detected / slot_reset / resume",
        vesta: "在 vesta lspci -vvv -s 00:03.0 最末行看到的 Kernel driver in use: pcieport，就是 portdrv.c 驱动在守护整条下游 FPGA 链路！"
      },
      {
        id: "sysfs",
        label: "pci-sysfs.c (用户态排障接口)",
        file: "drivers/pci/pci-sysfs.c",
        proto: "将 pci_dev 内部所有元数据、配置空间、BAR、热插拔控制暴露到 /sys/bus/pci/devices/",
        funcs: "config / resource0 / vendor / device / modalias / current_link_speed / remove / rescan / reset",
        vesta: "lspci、setpci 和我们在 M9 用的全部 sysfs 只读排障节点，底层都是 pci-sysfs.c 向用户态打开的观测窗口。"
      }
    ];
    let curKsrc = "probe";

    function drawKsrc() {
      el.querySelector("#m8-ksrc-tabs").innerHTML = ksrcModules.map(m =>
        `<button class="pill ${m.id === curKsrc ? "active" : ""}" data-kid="${m.id}">${m.label}</button>`
      ).join("");
      const m = ksrcModules.find(x => x.id === curKsrc);
      el.querySelector("#m8-ksrc-detail").innerHTML = `
        <div class="ksrc-grid">
          <div><b>📂 内核源码路径：</b><code>${m.file}</code></div>
          <div><b>🎯 协议映射职责：</b>${m.proto}</div>
          <div><b>🔗 核心符号 / 调用链：</b><code>${m.funcs}</code></div>
          <div><b>🟢 vesta 实机印证：</b>${m.vesta}</div>
        </div>
      `;
      el.querySelectorAll("#m8-ksrc-tabs .pill").forEach(b => {
        b.onclick = () => { curKsrc = b.dataset.kid; drawKsrc(); };
      });
    }

    const lcPairs = [
      {
        p: "1. Enable Device (pcim_enable_device)",
        r: "7. Disable Device (pci_disable_device)",
        why: "最先打开 Config Space 的 Command Mem+ 解码门（唤醒 D0 + 允许 BAR 访问），拆卸时必须放到最后一步关门！",
        probeHw: `# ① 先只读确认当前 Command (0x04)
$ setpci -s 04:00.0 COMMAND.w            # 初始可能为 0400 (Mem-)
# ② [🔒 仅原理演示] 置位 Bit 1 (Mem+) 打开 BAR 解码门：
$ setpci -s 04:00.0 COMMAND.w=0002:0002  # 0400 -> 0402 (印证 vesta dmesg!)`,
        removeHw: `# [🔒 仅原理演示] 最后一步关闭 Mem+ 与 BusMaster+ 解码门：
$ setpci -s 04:00.0 COMMAND.w=0000:0006  # 0406 -> 0400 (设备静默)`,
        roCmd: "setpci -s 04:00.0 COMMAND.w"
      },
      {
        p: "2. Request & Map BAR (pcim_iomap_regions)",
        r: "6. Release MMIO Resources (iounmap)",
        why: "读出 BAR0 物理基址 0x5e000000 并写入 CPU MMU 页表（标记 Non-Cacheable / Device Memory）拿到虚拟地址；拆卸时必须等中断、DMA 与子系统全停稳后才能解除映射，否则触发野指针 Oops！",
        probeHw: `# ① 读配置空间 0x10 拿到 BAR0 物理基址：
$ setpci -s 04:00.0 BASE_ADDRESS_0.l     # 返回 5e000000
# ② 映射 MMU 后即可访存（等价于 devmem 内部 mmap /dev/mem 读 RO 寄存器）：
$ busybox devmem 0x5e000008 32           # 返回 0x20251209 (2025.12.9)`,
        removeHw: `# 内核软件层动作：撤销 CPU MMU 页表项 (iounmap) 并释放 /proc/iomem 区间
# （无硬件配置写操作，但必须保证此后再无任何驱动代码解引用 bar0_virt！）`,
        roCmd: "setpci -s 04:00.0 BASE_ADDRESS_0.l"
      },
      {
        p: "3. Set DMA Mask (dma_set_mask_and_coherent)",
        r: "（无独立拆卸步骤，随设备释放）",
        why: "纯内核软件元数据设置（写入 pdev->dev.dma_mask = 64-bit / 32-bit），告诉 DMA/IOMMU 子系统设备硬件的寻址位宽，不触发 PCIe 总线事务。",
        probeHw: `# 无硬件寄存器写入；可通过 sysfs 只读核对驱动设置的 DMA 掩码位宽：
$ cat /sys/bus/pci/devices/0000:04:00.0/dma_mask_bits`,
        removeHw: `# 无需独立硬件操作，随 pci_dev 卸载自动清理。`,
        roCmd: "ls /sys/bus/pci/devices/0000:04:00.0"
      },
      {
        p: "4. Alloc Shared DMA Data (dma_alloc_coherent)",
        r: "4. Release DMA Buffers (dma_free_coherent)",
        why: "分配系统内存页并生成设备可见的 DMA 总线地址 Z，随后通过 BAR MMIO 写入设备 DMA 描述符基址寄存器；拆卸时必须先【3. 停掉 DMA 引擎】再释放内存，否则硬件狂写已归还内存导致随机崩溃！",
        probeHw: `# [🔒 仅原理演示] 把内核分配好的 DMA Ring 总线地址 Z 写入设备 BAR 寄存器：
$ busybox devmem 0x5e004010 32 0x0a200000  # 写 DMA 描述符基址低 32 位
$ busybox devmem 0x5e004014 32 0x00000001  # 写 DMA 描述符基址高 32 位`,
        removeHw: `# [🔒 仅原理演示] 先确认硬件引擎已停，再清零设备 DMA 基址指针，最后 free 内存：
$ busybox devmem 0x5e004010 32 0x00000000
$ busybox devmem 0x5e004014 32 0x00000000`,
        roCmd: ""
      },
      {
        p: "5. Access Config Space (查能力 / 关 ASPM)",
        r: "（必要时恢复配置空间状态）",
        why: "读取 [70] PCIe Cap 检查链路速率/宽度、MPS，或清除 LnkCtl Bit[1:0] 关闭 ASPM 链路低功耗节能以防抖动。",
        probeHw: `# ① 只读查询 PCIe LnkCtl (0x70+0x10 = 0x80)：
$ setpci -s 04:00.0 CAP_EXP+0x10.w       # 返回 0008 (RCB=128B, ASPM=00)
# ② [🔒 仅原理演示] 若需强制关闭 ASPM L0s/L1 (清零 Bit[1:0])：
$ setpci -s 04:00.0 CAP_EXP+0x10.w=0000:0003`,
        removeHw: `# 通常无需还原 ASPM；若驱动曾改写设备自定义 PCIe 参数，则在此恢复默认值。`,
        roCmd: "setpci -s 04:00.0 CAP_EXP+0x10.w"
      },
      {
        p: "6. Register IRQ (set_master + alloc_irq_vectors)",
        r: "1. 禁硬件 IRQ → 2. free_irq() + 关 MSI",
        why: "底层核心三连写：① 开 BusMaster+（否则设备发不出 MSI MWr TLP！）；② 写 GIC ITS 门铃地址 0x29a30040 到 MSI Cap（或写 BAR0 MSI-X Table）；③ 置位 MSI Enable+。拆卸时永远第一步先关硬件中断并读回屏障，再 free_irq！",
        probeHw: `# [🔒 仅原理演示] ① 开启 BusMaster+(Bit2) 与 DisINTx+(Bit10)：
$ setpci -s 04:00.0 COMMAND.w=0404:0404        # 0402 -> 0406
# [🔒 仅原理演示] ② 填 MSI 门铃地址 (vesta ITS 0x29a30040) 与 Data：
$ setpci -s 04:00.0 CAP_MSI+0x04.l=29a30040    # MsgAddr Lo
$ setpci -s 04:00.0 CAP_MSI+0x08.l=00000000    # MsgAddr Hi
$ setpci -s 04:00.0 CAP_MSI+0x0c.w=0000        # MsgData
# [🔒 仅原理演示] ③ 使能 MSI (Bit0) + 32 向量 (Bits[6:4]=101 → 0x00db)：
$ setpci -s 04:00.0 CAP_MSI+0x02.w=0051:0071`,
        removeHw: `# [🔒 仅原理演示] ① 先写 BAR0 屏蔽 FPGA 中断源 + 读回屏障 (REQ-FN-070)：
$ busybox devmem 0x5e000090 32 0x00000000
$ busybox devmem 0x5e000090 32                 # Posted Write 读回落盘！
# [🔒 仅原理演示] ② 再清零 MSI Enable 位，随后内核调用 free_irq()：
$ setpci -s 04:00.0 CAP_MSI+0x02.w=0000:0001`,
        roCmd: "lspci -vvv -s 04:00.0"
      },
      {
        p: "7. Register Subsystems (mfd_add_devices)",
        r: "5. Unregister Subsystems (mfd_remove_devices)",
        why: "通过 BAR0 只读自描述信息块确认 FPGA 版本与通道数（vesta 15 路 → ASIC-A 85 路 I2C），把 16MiB 切分给虚拟子设备；拆卸时先优雅摘除所有子设备阻止用户态新请求进入。",
        probeHw: `# 安全只读：读取 BAR0 头部身份/版本/日期自描述寄存器（ASIC-A 0x0000 高字节=0x5a）：
$ busybox devmem 0x5e000000 32           # vesta 返回 0x02000004
$ busybox devmem 0x5e000008 32           # vesta 返回 0x20251209`,
        removeHw: `# 软件层调用 mfd_remove_devices()，依次触发 15/85 路 I2C、MDIO、MISC 子驱动 .remove()，
# 确保用户态 /dev/i2c-* 注销，无并发业务访问 BAR0。`,
        roCmd: "busybox devmem 0x5e000008 32"
      },
      {
        p: "8. Enable DMA / Processing Engines (点火运行)",
        r: "3. Stop All DMA Activity (停机断流)",
        why: "全部内存、中断、子系统就绪后最后一步才写 BAR0 控制寄存器点火启动硬件引擎；拆卸时则趁早停掉硬件引擎并清零 BusMaster+ 彻底断绝在途 DMA！",
        probeHw: `# [🔒 仅原理演示] 向某路 Ocores I2C 控制寄存器 (BAR0+0x0108) 写入使能与中断位：
$ busybox devmem 0x5e000108 32 0x000000c0  # EN(Bit7) | IEN(Bit6) 点火运行`,
        removeHw: `# [🔒 仅原理演示] ① 清零控制寄存器停机 + 读回确认已停稳：
$ busybox devmem 0x5e000108 32 0x00000000
$ busybox devmem 0x5e000108 32
# [🔒 仅原理演示] ② 清零 BusMaster+ (Bit2) 硬件级切断设备主动 DMA 权限：
$ setpci -s 04:00.0 COMMAND.w=0000:0004`,
        roCmd: ""
      }
    ];
    let selLc = 5;

    function drawLifecycle() {
      const cur = lcPairs[selLc];
      el.querySelector("#m8-lifecycle").innerHTML = `
        <div class="lc-col">
          <div class="lc-head">🚀 probe() 标准 8 步初始化（点击任意步骤透视底层命令）</div>
          ${lcPairs.map((it, i) => `<div class="lc-row ${i === selLc ? "active" : ""}" data-li="${i}">${it.p}</div>`).join("")}
        </div>
        <div class="lc-col">
          <div class="lc-head warn">🧹 remove() 严格逆序 7 步拆卸（防泄漏/野中断）</div>
          ${lcPairs.map((it, i) => `<div class="lc-row ${i === selLc ? "active" : ""}" data-li="${i}">${it.r}</div>`).join("")}
        </div>
      `;
      el.querySelector("#m8-lc-tip").innerHTML = `
        <div class="lc-hw-top">
          <div><strong>🔬 底层硬件动作透视（setpci / busybox devmem 原理等价演示）：</strong>${cur.why}</div>
          ${cur.roCmd ? `<button class="btn btn-xs btn-primary" id="m8-lc-run-ro">▶ 在脱机终端核对只读值</button>` : ""}
        </div>
        <div class="lc-hw-cols">
          <div class="lc-hw-box">
            <div class="lc-hw-lbl">🚀 probe() 底层等价动作</div>
            <pre class="code-block"><code>${cur.probeHw}</code></pre>
          </div>
          <div class="lc-hw-box">
            <div class="lc-hw-lbl warn">🧹 remove() 逆序底层等价动作</div>
            <pre class="code-block"><code>${cur.removeHw}</code></pre>
          </div>
        </div>
      `;
      const roBtn = el.querySelector("#m8-lc-run-ro");
      if (roBtn) roBtn.onclick = () => window.VestaTerminal && window.VestaTerminal.open(cur.roCmd);
      el.querySelectorAll("[data-li]").forEach(d => {
        d.onclick = () => { selLc = +d.dataset.li; drawLifecycle(); };
      });
    }

    function drawHop() {
      el.querySelector("#m8-track").innerHTML = hops.map((h, i) => `
        <div class="hop-node ${i === hop ? "active" : ""} ${i < hop ? "passed" : ""}" data-i="${i}">
          <div class="hop-tag">${h.tag}</div>
          <div class="hop-title">${h.title}</div>
        </div>
      `).join("");
      const cur = hops[hop];
      el.querySelector("#m8-detail").innerHTML = `<strong>${cur.title}（${cur.tag}）：</strong>${cur.detail}`;
      el.querySelectorAll(".hop-node").forEach(n => {
        n.onclick = () => { hop = +n.dataset.i; drawHop(); };
      });
    }

    el.querySelector("#m8-next").onclick = () => { hop = (hop + 1) % hops.length; drawHop(); };
    el.querySelector("#m8-open-term").onclick = () => window.VestaTerminal && window.VestaTerminal.open();
    drawHop();
    drawLifecycle();
    drawKsrc();
  }

  // =========================================================================
  // M9: 16 大高频场景可检索速查手册 + 3 剧本互动排障演练场 (含 setpci 内存沙箱)
  // =========================================================================
  function renderM9(el) {
    const data = window.PCIE_SCENARIOS;
    let activeCat = "all";
    let keyword = "";
    let openNum = 1;
    let activeDrill = "drill-bar";
    let drillProgress = { "drill-bar": 0, "drill-ce": 0 };

    // 剧本 C: setpci 读-改-写 纯前端内存沙箱状态 (绝不触碰真机)
    let simCmdReg = 0x0402; // 初始: DisINTx+(Bit10) | Mem+(Bit1), BusMaster-(Bit2)
    let rmwLog = ["[模拟沙箱就绪] 当前虚拟 Command (0x04) = 0x0402 (Mem+, BusMaster-, DisINTx+)。所有运算仅在浏览器内存模拟，绝不写任何真实硬件！"];

    el.innerHTML = `
      <!-- 顶部：单一变量法排障定界总心法（源自 pcie-training S03） -->
      <div class="lab-card" style="margin-bottom:14px;">
        <div class="lab-card-header">
          <span>🧭 排障总心法：描述问题 → 稳定复现 → 「单一变量法」五层定界漏斗</span>
        </div>
        <div class="funnel-row">
          <div class="funnel-step"><b>① 硬件 / SI 物理层</b><span>查 LnkSta、100MHz REFCLK、眼图、供电与 AER RxErr</span></div>
          <div class="funnel-arrow">→</div>
          <div class="funnel-step"><b>② Bootloader / UEFI</b><span>查 PERST# 释放时序、ECAM 基址、初始 BAR 与 ASPM</span></div>
          <div class="funnel-arrow">→</div>
          <div class="funnel-step"><b>③ Linux Kernel PCI Core</b><span>查 dmesg 枚举/重分配、AER 日志与 pci= 启动参数</span></div>
          <div class="funnel-arrow">→</div>
          <div class="funnel-step"><b>④ Device Driver</b><span>查 modalias、enable/iomap、BusMaster、读回屏障</span></div>
          <div class="funnel-arrow">→</div>
          <div class="funnel-step ok"><b>⑤ 单一变量验证</b><span>每次只改 1 个条件（如 devmem 绕过驱动 / 关 ASPM）切分责任！</span></div>
        </div>
      </div>

      <!-- 上半部：16 场景可检索速查手册 -->
      <div class="lab-card">
        <div class="lab-card-header">
          <span>📖 一线高频场景速查手册（12 个必查场景 + 4 个高频排障补充 · 支持搜索与一键只读验证）</span>
        </div>
        <div class="sc-toolbar">
          <div class="btn-group" id="m9-cats"></div>
          <input type="text" id="m9-search" class="sc-search" placeholder="🔎 搜索关键字（如：devmem、ASPM、CE、setpci、0xFFFFFFFF、dmesg...）" />
        </div>
        <div class="sc-list" id="m9-sc-list"></div>
      </div>

      <!-- 下半部：3 剧本交互式排障实战演练场 -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>🎯 交互式实战演练场（全程只读破案 + 写操作纯内存安全模拟）</span>
          <div class="btn-group" id="m9-drill-tabs"></div>
        </div>
        <div id="m9-drill-body"></div>
      </div>

      <!-- 底部：Linux Kernel 官方 PCI 文档直达导读卡 & 权威规范书架 -->
      <div class="lab-card" style="margin-top:14px;">
        <div class="lab-card-header">
          <span>📚 Linux Kernel 社区官方 PCI 文档导读（Documentation/PCI/）&amp; 权威规范索引</span>
        </div>
        <div class="kdoc-grid">
          <a class="kdoc-card" href="https://docs.kernel.org/PCI/pci.html" target="_blank" rel="noopener">
            <div class="kdoc-path">Documentation/PCI/pci.rst ↗</div>
            <b>How To Write Linux PCI Drivers</b>
            <span>宏观总纲：讲清 probe 8 步初始化、remove 逆序拆卸、pci_device_id 匹配与电源回调的官方圣经。</span>
          </a>
          <a class="kdoc-card" href="https://docs.kernel.org/PCI/msi-howto.html" target="_blank" rel="noopener">
            <div class="kdoc-path">Documentation/PCI/msi-howto.rst ↗</div>
            <b>The MSI Driver Guide HOWTO</b>
            <span>中断必读：解释 INTx→MSI→MSI-X 演进、为何禁用传统 INTx 及 pci_alloc_irq_vectors() 最佳实践。</span>
          </a>
          <a class="kdoc-card" href="https://docs.kernel.org/PCI/pci-error-recovery.html" target="_blank" rel="noopener">
            <div class="kdoc-path">Documentation/PCI/pci-error-recovery.rst ↗</div>
            <b>PCI Error Recovery</b>
            <span>容错状态机：逐阶段拆解 pcie_do_recovery() 与 pci_error_handlers 回调，看懂如何故障隔离不宕机。</span>
          </a>
          <a class="kdoc-card" href="https://docs.kernel.org/PCI/pcieaer-howto.html" target="_blank" rel="noopener">
            <div class="kdoc-path">Documentation/PCI/pcieaer-howto.rst ↗</div>
            <b>PCIe AER Driver Guide HOWTO</b>
            <span>排障利器：阐明 Root Port aerdriver 如何收集 CE/UCE 报错、打印 HeaderLog 与联动恢复。</span>
          </a>
          <a class="kdoc-card" href="https://docs.kernel.org/PCI/sysfs-pci.html" target="_blank" rel="noopener">
            <div class="kdoc-path">Documentation/PCI/sysfs-pci.rst ↗</div>
            <b>Accessing PCI Resources Through Sysfs</b>
            <span>工具底层：读懂 /sys/bus/pci/devices/ 下 config、resource0、remove/rescan 的内核实现与访问边界。</span>
          </a>
          <a class="kdoc-card" href="https://docs.kernel.org/core-api/dma-api-howto.html" target="_blank" rel="noopener">
            <div class="kdoc-path">Documentation/core-api/dma-api-howto.rst ↗</div>
            <b>Dynamic DMA Mapping Guide</b>
            <span>地址转换圣经：彻底讲透 MMIO (C↔B↔A) 与 DMA/IOMMU (X↔Y↔Z) 双向转换及 coherent vs streaming DMA。</span>
          </a>
        </div>
        <div class="bookshelf-grid" style="margin-top:10px;">
          <div class="book-item"><b>📘 协议规范（本工程 pcie-spec/）</b><span>PCI Express Base Spec Rev 3.0 · PCI Local Bus Spec Rev 3.0 · PCIe CEM Spec Rev 3.0 / 2.0</span></div>
          <div class="book-item"><b>📗 经典教材</b><span>《PCI Express System Architecture》(MindShare) · 《PCI Express 体系结构导读》(王齐)</span></div>
          <div class="book-item"><b>📕 工程实战基线</b><span>ASIC-A SPM 需求规格说明书 v3.18 · ASIC-A 寄存器详细手册 v0.2 · vesta 实机只读快照</span></div>
        </div>
      </div>
    `;

    function escapeH(str) {
      return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function drawScenarios() {
      el.querySelector("#m9-cats").innerHTML = data.categories.map(c =>
        `<button class="btn btn-xs ${c.key === activeCat ? "btn-primary" : ""}" data-cat="${c.key}">${c.label}</button>`
      ).join("");
      el.querySelectorAll("#m9-cats button").forEach(b => {
        b.onclick = () => { activeCat = b.dataset.cat; drawScenarios(); };
      });

      const kw = keyword.trim().toLowerCase();
      const filtered = data.items.filter(it => {
        const catOk = activeCat === "all" || it.cat === activeCat;
        const text = (it.title + " " + it.summary + " " + it.steps.join(" ") + " " + it.tags.join(" ") + " " + it.vesta).toLowerCase();
        return catOk && (!kw || text.includes(kw));
      });

      const listEl = el.querySelector("#m9-sc-list");
      if (!filtered.length) {
        listEl.innerHTML = `<div class="empty-slot" style="padding:14px;">未找到匹配 "${escapeH(keyword)}" 的场景，试试清空关键词或切换全部分类。</div>`;
        return;
      }

      listEl.innerHTML = filtered.map(it => {
        const isOpen = it.num === openNum;
        const isWriteDemo = it.cat === "write-demo";
        return `
          <div class="sc-item ${isOpen ? "open" : ""} ${isWriteDemo ? "write-demo" : ""}">
            <button class="sc-head" data-num="${it.num}">
              <span class="sc-num">#${String(it.num).padStart(2, "0")}</span>
              <span class="sc-title">${it.title}</span>
              <span class="sc-tags">${it.tags.map(t => `<span class="sc-tag ${isWriteDemo ? "warn" : ""}">${t}</span>`).join("")}</span>
              <span class="sc-arrow">${isOpen ? "▾" : "▸"}</span>
            </button>
            ${isOpen ? `
              <div class="sc-body">
                <div class="sc-summary"><strong>核心结论：</strong>${it.summary}</div>
                <ul class="bullet-list" style="margin:8px 0;">${it.steps.map(s => `<li>${s}</li>`).join("")}</ul>
                ${it.code ? `<pre class="code-block" style="margin:8px 0;"><code>${escapeH(it.code)}</code></pre>` : ""}
                ${it.cmds && it.cmds.length ? `
                  <div class="cmd-list" style="margin:8px 0;">
                    ${it.cmds.map(c => `
                      <div class="cmd-row">
                        <div>
                          <code class="cmd-code">$ ${escapeH(c.cmd)}</code>
                          <div class="cmd-desc">${c.desc}</div>
                        </div>
                        <button class="btn btn-xs btn-primary m9-run-cmd" data-cmd="${escapeH(c.cmd)}">▶ 在脱机终端运行</button>
                      </div>
                    `).join("")}
                  </div>
                ` : ""}
                <div class="mono-line"><strong>🟢 vesta 真机交叉验证：</strong>${it.vesta}</div>
              </div>
            ` : ""}
          </div>
        `;
      }).join("");

      listEl.querySelectorAll(".sc-head").forEach(btn => {
        btn.onclick = () => {
          const n = +btn.dataset.num;
          openNum = (openNum === n) ? -1 : n;
          drawScenarios();
        };
      });
      listEl.querySelectorAll(".m9-run-cmd").forEach(btn => {
        btn.onclick = () => window.VestaTerminal && window.VestaTerminal.open(btn.dataset.cmd);
      });
    }

    function drawDrills() {
      el.querySelector("#m9-drill-tabs").innerHTML = data.drills.map(d =>
        `<button class="btn btn-xs ${d.id === activeDrill ? "btn-primary" : ""}" data-did="${d.id}">${d.title.split("：")[0]}</button>`
      ).join("");
      el.querySelectorAll("#m9-drill-tabs button").forEach(b => {
        b.onclick = () => { activeDrill = b.dataset.did; drawDrills(); };
      });

      const d = data.drills.find(x => x.id === activeDrill);
      const body = el.querySelector("#m9-drill-body");

      if (d.isRmwSandbox) {
        const hex4 = "0x" + simCmdReg.toString(16).toUpperCase().padStart(4, "0");
        const bin16 = simCmdReg.toString(2).padStart(16, "0");
        const bitDefs = [
          { bit: 10, name: "DisINTx" },
          { bit: 8, name: "SERR#" },
          { bit: 6, name: "ParErr" },
          { bit: 2, name: "BusMaster" },
          { bit: 1, name: "Mem" },
          { bit: 0, name: "I/O" }
        ];
        body.innerHTML = `
          <div class="drill-brief"><strong>${d.title}</strong><p>${d.brief}</p></div>
          <div class="rmw-board">
            <div class="rmw-reg">
              <div>模拟 Command 寄存器 (0x04, 16-bit)：<code style="font-size:16px;color:var(--pcie);font-weight:800;">${hex4}</code></div>
              <div class="rmw-bits">
                ${bitDefs.map(b => {
                  const on = (simCmdReg >> b.bit) & 1;
                  return `<span class="rmw-bit ${on ? "on" : ""}">Bit ${b.bit} (${b.name}): ${on ? "1+" : "0-"}</span>`;
                }).join("")}
              </div>
              <div class="hint-text">完整 16-bit 二进制：<code>${bin16.replace(/(.{4})/g, "$1 ").trim()}</code></div>
            </div>
            <div class="btn-group" style="margin:10px 0;">
              <button class="btn btn-sm btn-primary" id="rmw-read">① 只读查询 (setpci COMMAND.w)</button>
              <button class="btn btn-sm btn-success" id="rmw-bm-on">② 安全掩码置位 BusMaster (=0004:0004)</button>
              <button class="btn btn-sm btn-warn" id="rmw-bm-off">③ 安全掩码清除 BusMaster (=0000:0004)</button>
              <button class="btn btn-sm btn-danger" id="rmw-bad">④ ❌ 反面教材：不带掩码直接写 0x0004</button>
              <button class="btn btn-sm" id="rmw-reset">重置为 0x0402</button>
            </div>
            <div class="event-log" id="rmw-log">${rmwLog.slice(-5).map(l => `<div>${l}</div>`).join("")}</div>
          </div>
        `;
        body.querySelector("#rmw-read").onclick = () => {
          rmwLog.push(`$ setpci -s 04:00.0 COMMAND.w  -->  ${simCmdReg.toString(16).padStart(4, "0")} (只读安全，零副作用)`);
          drawDrills();
        };
        body.querySelector("#rmw-bm-on").onclick = () => {
          const before = simCmdReg;
          const val = 0x0004, mask = 0x0004;
          simCmdReg = (simCmdReg & ~mask) | (val & mask);
          rmwLog.push(`✅ [原理模拟] new = (0x${before.toString(16).padStart(4, "0")} & ~0x0004) | (0x0004 & 0x0004) = 0x${simCmdReg.toString(16).padStart(4, "0")} —— 精准开启 BusMaster+，Mem+ 与 DisINTx+ 毫发无损！`);
          drawDrills();
        };
        body.querySelector("#rmw-bm-off").onclick = () => {
          const before = simCmdReg;
          const val = 0x0000, mask = 0x0004;
          simCmdReg = (simCmdReg & ~mask) | (val & mask);
          rmwLog.push(`🔄 [原理模拟] new = (0x${before.toString(16).padStart(4, "0")} & ~0x0004) | 0x0000 = 0x${simCmdReg.toString(16).padStart(4, "0")} —— 精准关闭 BusMaster-，其他位保持不变。`);
          drawDrills();
        };
        body.querySelector("#rmw-bad").onclick = () => {
          const before = simCmdReg;
          simCmdReg = 0x0004;
          rmwLog.push(`💥 [事故警告！] 不带掩码直接写 0x0004：原本的 0x${before.toString(16).padStart(4, "0")} 被覆盖，Mem+(Bit1) 被意外清零 → 所有 BAR0 访问瞬间全返 0xFFFFFFFF，DisINTx+(Bit10) 也被清零导致 INTx 风暴！这就是必须用 VALUE:MASK 的铁律！`);
          drawDrills();
        };
        body.querySelector("#rmw-reset").onclick = () => {
          simCmdReg = 0x0402;
          rmwLog = ["[模拟沙箱已重置] Command = 0x0402 (Mem+, BusMaster-, DisINTx+)。"];
          drawDrills();
        };
        return;
      }

      const stepCount = drillProgress[d.id] || 0;
      body.innerHTML = `
        <div class="drill-brief">
          <strong>${d.title}</strong>
          <p>${d.brief}</p>
        </div>
        <div class="btn-group" style="margin-bottom:10px;">
          ${d.steps.map((s, i) => `
            <button class="btn btn-sm ${i < stepCount ? "btn-success" : (i === stepCount ? "btn-primary" : "")}" data-si="${i}" ${i > stepCount ? "disabled" : ""}>${s.btn}</button>
          `).join("")}
          <button class="btn btn-sm" id="m9-drill-reset">重置剧本</button>
        </div>
        <div class="drill-log">
          ${stepCount === 0
            ? `<div class="empty-slot">点击上方「① ...」按钮开始第一步只读取证排障！</div>`
            : d.steps.slice(0, stepCount).map((s, i) => `
                <div class="drill-step-card ${i === d.steps.length - 1 ? "solved" : ""}">
                  <div class="drill-cmd">▶ 执行：<code>${s.cmd}</code></div>
                  <pre class="drill-out">${escapeH(s.output)}</pre>
                  <div class="drill-clue">💡 ${s.clue}</div>
                </div>
              `).join("")}
        </div>
      `;

      body.querySelectorAll("button[data-si]").forEach(btn => {
        btn.onclick = () => {
          const i = +btn.dataset.si;
          if (i === stepCount) {
            drillProgress[d.id] = stepCount + 1;
            drawDrills();
          }
        };
      });
      body.querySelector("#m9-drill-reset").onclick = () => {
        drillProgress[d.id] = 0;
        drawDrills();
      };
    }

    el.querySelector("#m9-search").oninput = e => {
      keyword = e.target.value;
      drawScenarios();
    };

    drawScenarios();
    drawDrills();
  }

  return {
    mount(labId, container) {
      const runners = {
        "lab-m0": renderM0,
        "lab-m1": renderM1,
        "lab-m2": renderM2,
        "lab-m3": renderM3,
        "lab-m4": renderM4,
        "lab-m5": renderM5,
        "lab-m6": renderM6,
        "lab-m7": renderM7,
        "lab-m8": renderM8,
        "lab-m9": renderM9
      };
      if (runners[labId]) runners[labId](container);
    }
  };
})();
