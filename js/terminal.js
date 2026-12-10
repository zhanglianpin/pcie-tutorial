// 纯前端脱机 vesta 虚拟排障终端（基于真实只读快照，零后端运行）+ 3 道工程排障通关任务
window.VestaTerminal = (function () {
  const S = () => window.VESTA_SNAPSHOT;
  let drawer, outputEl, inputEl, questEl;
  let history = [];
  let histIdx = -1;
  let solved = JSON.parse(localStorage.getItem("pcie_tut_quests") || "{}");

  const quests = [
    {
      id: "q1",
      title: "关卡 1：破案“Biwin 幽灵硬盘”",
      prompt: "提示：用 lspci -nn 和 lspci -vvv -s 04:00.0 找到 04:00.0 真正的 Subsystem ID 与内核驱动名。",
      question: "04:00.0 实际加载的内核 PCI 驱动名是什么？",
      options: ["biwin_nvme", "daminglake_fpga_pci", "linux_dal", "pcieport"],
      answer: 1
    },
    {
      id: "q2",
      title: "关卡 2：溯源 512B → 128B MPS 缩水之谜",
      prompt: "提示：对比 lspci -vvv -s 04:00.0 与上游桥 lspci -vvv -s 00:03.0 的 DevCap MaxPayload。",
      question: "上游 Root Port 00:03.0 自身 DevCap 支持的最大 MaxPayload 是多少字节？",
      options: ["128 bytes", "256 bytes", "512 bytes", "1024 bytes"],
      answer: 1
    },
    {
      id: "q3",
      title: "关卡 3：定位 11.55 亿次中断风暴",
      prompt: "提示：运行 cat /proc/interrupts，找出累计中断超过 10 亿次的 IRQ 号。",
      question: "哪个 IRQ 通道在 CPU7 上触发了超过 11.55 亿次 MSI 中断？",
      options: ["IRQ 50", "IRQ 56", "IRQ 58", "IRQ 66"],
      answer: 2
    }
  ];

  function formatHexOutput() {
    const h = S().configSpace04Hex;
    let lines = ["04:00.0 Memory controller: Biwin Storage Technology Co., Ltd. Device 4c11"];
    for (let r = 0; r < 16; r++) {
      const off = (r * 16).toString(16).padStart(2, "0");
      lines.push(`${off}: ${h.slice(r * 16, r * 16 + 16).join(" ")}`);
    }
    return lines.join("\n");
  }

  function execCommand(raw) {
    const cmd = raw.trim();
    if (!cmd) return;
    history.push(cmd);
    histIdx = history.length;

    appendLine(`admin@vesta-sim:~$ ${cmd}`, "term-cmd");

    const norm = cmd.replace(/^sudo\s+/, "").replace(/\s+/g, " ");

    if (norm === "clear") {
      outputEl.innerHTML = "";
      return;
    }
    if (norm === "help") {
      appendLine(
`可用脱机验证命令（全部基于真实 vesta 只读采集快照）：
  uname -a                                 查看内核与 ARM64 架构
  lspci -tv                                查看整机 PCIe 拓扑树
  lspci -nn                                查看所有设备 Class 与 [VID:DID]
  lspci -vvv -s 04:00.0                    查看核心 FPGA 04:00.0 详细能力与 AER
  lspci -xxx -s 04:00.0                    查看 04:00.0 传统 256B 配置空间 Hex
  lspci -xxxx -s 04:00.0                   查看 04:00.0 4KB 扩展配置空间 (0x100 AER)
  lspci -xxxx -s 02:00.0                   查看 02:00.0 4KB 扩展链表 & 0xd0 MSI-X BIR
  lspci -vvv -s 00:03.0                    查看上游 Root Port 00:03.0
  lspci -vvv -s 02:00.0                    查看对比设备 02:00.0 (64-bit BAR & MSI-X)
  cat /proc/interrupts                     查看 FPGA MSI 32 路真实中断计数
  cat /proc/iomem                          查看 ECAM 与 BAR0 16MiB 切分树
  busybox devmem 0x5e000000 32             读取 BAR0+0x0000 (RO 版本/加载状态)
  busybox devmem 0x5e000008 32             读取 BAR0+0x0008 (RO 编译日期 0x20251209)
  dmesg | grep 04:00.0                     查看 04:00.0 枚举、BAR 重分配与 probe 日志
  cat /proc/cmdline                        查看内核启动参数 (pcie_aspm=off / blacklist)
  cat /sys/bus/pci/devices/0000:04:00.0/aer_dev_correctable  查看 AER CE 误码计数
  cat /sys/bus/pci/devices/0000:04:00.0/vendor               查看 04:00.0 sysfs 关键属性
  setpci --dumpregs                        列出 setpci 标准寄存器与 CAP_* 符号宏
  setpci -s 04:00.0 COMMAND.w              只读查询 Command 寄存器 (0406，写操作将安全拦截)
  setpci -s 04:00.0 BASE_ADDRESS_0.l       只读查询 BAR0 配置寄存器 (5e000000)
  setpci -s 04:00.0 CAP_EXP+0x08.w         按 Capability 宏读 PCIe DevCtl (2110)
  setpci -s 04:00.0 0x04.w                 按数字偏移读取 04:00.0 前 256B 任意 .b/.w/.l 字段
  setpci -s 04:00.0 VENDOR_ID+1.b          只读演示：按字节相对偏移读 Vendor ID 高字节
  ls /sys/bus/pci/devices/0000:04:00.0     查看 FPGA sysfs 与 15 路 MFD 子设备
  lsmod                                    查看已加载的 FPGA 驱动模块家族
  cat /sys/bus/platform/devices/dml_fpga_misc_dev.0/version   查看 FPGA 版本/镜像
  clear                                    清屏`, "term-out");
      return;
    }
    if (norm.startsWith("setpci")) {
      if (norm.includes("--dumpregs")) {
        appendLine(
`cap pos w name
     00 W VENDOR_ID
     02 W DEVICE_ID
     04 W COMMAND
     06 W STATUS
     08 B REVISION
     0a W CLASS_DEVICE
     0e B HEADER_TYPE
     10 L BASE_ADDRESS_0
     2c W SUBSYSTEM_VENDOR_ID
     2e W SUBSYSTEM_ID
     34 B CAPABILITIES_POINTER
 01  00 - CAP_PM      (Power Management)
 05  00 - CAP_MSI     (Message Signaled Interrupts)
 10  00 - CAP_EXP     (PCI Express Capability)
 11  00 - CAP_MSIX    (MSI-X)
# [用法示例] 读 PCIe DevCtl: setpci -s 04:00.0 CAP_EXP+0x08.w`, "term-out");
        return;
      }
      if (norm.includes("=")) {
        const hasMask = norm.includes(":");
        const maskNote = hasMask
          ? "\n[语法解析] 检测到 VALUE:MASK 安全读-改-写格式：仅修改 MASK 中为 1 的位，其余位保持硬件原值不变（推荐工程写法）。"
          : "\n[风险提示] 未带 :MASK 掩码会直接覆盖整宽寄存器，在生产设备上极易误关 Mem+ / BusMaster+！";
        appendLine(`⛔ [安全红线拦截] 教学终端禁止执行 setpci 写配置空间操作！${maskNote}\n请前往 M9 章节「剧本 C：setpci 读-改-写纯内存沙箱」零风险演练位掩码修改全过程。`, "term-err");
        return;
      }
      if (norm.includes("04:00.0") && norm.toLowerCase().includes("command")) {
        appendLine("0406\n# [只读解读] 0x0406 = Bit1(Mem+) | Bit2(BusMaster+) | Bit10(DisINTx+)", "term-ok");
        return;
      }
      if (norm.includes("04:00.0") && norm.toUpperCase().includes("BASE_ADDRESS_0")) {
        appendLine("5e000000\n# [只读解读] 04:00.0 配置空间 0x10 (BAR0) = 0x5e000000 (32-bit Non-Prefetchable Memory, 16MiB)。", "term-ok");
        return;
      }
      if (norm.includes("04:00.0") && norm.toUpperCase().includes("CAP_EXP+0X08")) {
        appendLine("2110\n# [只读解读] PCIe Cap 0x70+0x08=0x78 (DevCtl) = 0x2110 → Bit4(RlxdOrd+) | Bit[7:5]=000(MPS 128B) | Bit8(ExtTag+) | Bit[14:12]=010(MRRS 512B)。", "term-ok");
        return;
      }
      if (norm.includes("04:00.0") && norm.toUpperCase().includes("CAP_EXP+0X10")) {
        appendLine("0008\n# [只读解读] PCIe Cap 0x70+0x10=0x80 (LnkCtl) = 0x0008 → Bit3=1 (RCB 128B), Bit[1:0]=00 (ASPM Disabled)。", "term-ok");
        return;
      }
      if (norm.includes("04:00.0") && norm.toUpperCase().includes("VENDOR_ID+1.B")) {
        appendLine("1d\n# [只读解读] 0x00..01 原始字节为 ee 1d (小端序 0x1dee)，偏移 +1 字节即高字节 0x1d。", "term-ok");
        return;
      }
      if (norm.includes("04:00.0") && norm.toUpperCase().includes("VENDOR_ID")) {
        appendLine("1dee\n# [只读解读] 04:00.0 Vendor ID = 0x1dee (小端序字节 ee 1d)。", "term-ok");
        return;
      }
      // 支持对 04:00.0 前 256B 任意数字偏移的只读查询：setpci -s 04:00.0 0x04.w / 10.l / 34.b
      const numMatch = norm.match(/^setpci\s+-s\s+(?:0000:)?04:00\.0\s+(?:0x)?([0-9a-fA-F]{1,2})(?:\.([bwlBWL]))?$/);
      if (numMatch) {
        const off = parseInt(numMatch[1], 16);
        const wChar = numMatch[2] ? numMatch[2].toLowerCase() : null;
        if (!wChar) {
          appendLine("setpci: Missing width\n# [提示] 使用数字偏移时必须指定宽度后缀：.b (8-bit) / .w (16-bit) / .l (32-bit)，例如 setpci -s 04:00.0 0x04.w", "term-warn");
          return;
        }
        const size = wChar === "b" ? 1 : (wChar === "w" ? 2 : 4);
        if (off + size > 256) {
          appendLine("setpci: Offset out of 256-byte standard config space snapshot range.", "term-err");
          return;
        }
        const h = S().configSpace04Hex;
        const rawBytes = h.slice(off, off + size);
        const leVal = rawBytes.slice().reverse().join("");
        const offHex = "0x" + off.toString(16).padStart(2, "0");
        appendLine(`${leVal}\n# [只读解读] 04:00.0 配置空间偏移 ${offHex} (${size * 8}-bit)：原始字节 [${rawBytes.join(" ")}] → 小端序值 0x${leVal}。`, "term-ok");
        return;
      }
      appendLine("提示：支持只读命令 `setpci --dumpregs`、`setpci -s 04:00.0 COMMAND.w`、`BASE_ADDRESS_0.l`、`CAP_EXP+0x08.w`、`CAP_EXP+0x10.w` 及任意 256B 数字偏移（如 `0x04.w`、`0x10.l`）；写操作默认安全拦截。", "term-warn");
      return;
    }
    if (norm.startsWith("dmesg")) {
      appendLine(S().dmesg04Excerpt, "term-out");
      return;
    }
    if (norm === "cat /proc/cmdline") {
      appendLine("BOOT_IMAGE=/vmlinuz-5.10.0-23-2-arm64 ... pcie_aspm=off ... modprobe.blacklist=...,daminglake_fpga_core,daminglake_fpga_ocores,... iommu.passthrough=1\n# [要点] 生产环境明确配置 pcie_aspm=off 关闭链路节能，并用 blacklist 控制驱动按序加载。", "term-ok");
      return;
    }
    if (norm.includes("aer_dev_correctable")) {
      appendLine(S().aerCorrectable04, "term-out");
      return;
    }
    if (norm.includes("/sys/bus/pci/devices/0000:04:00.0/") && norm.startsWith("cat ")) {
      appendLine(S().sysfs04Details, "term-out");
      return;
    }
    if (norm.startsWith("busybox devmem") || norm.startsWith("devmem ")) {
      const parts = norm.replace(/^busybox\s+/, "").split(" ");
      const addr = (parts[1] || "").toLowerCase();
      const valToWrite = parts[3];
      if (!addr) {
        appendLine("Usage: busybox devmem ADDRESS [WIDTH [VALUE]]\n示例：busybox devmem 0x5e000008 32", "term-warn");
        return;
      }
      if (valToWrite) {
        appendLine("⛔ [只读教学沙箱拦截] 禁止执行 devmem 写寄存器操作，以免改变目标机硬件状态！", "term-err");
        return;
      }
      const sample = S().devmemSamples && S().devmemSamples[addr];
      if (sample) {
        appendLine(
`${sample.val}
# [MMU 机制说明] devmem 通过 open("/dev/mem", O_SYNC) + mmap() 把物理地址 ${addr} 映射成进程虚拟地址后发起 32-bit 读，触发 PCIe MRd TLP。
# [vesta 实机交叉验证] ${sample.offset} (${sample.attr})：${sample.meaning}`, "term-ok");
        return;
      }
      if (addr.startsWith("0x5e")) {
        appendLine(`⛔ [安全提醒] 偏移 ${addr} 未在安全 RO 白名单中，可能命中 RC（Read-Clear）读清寄存器！可试读已验证 RO 地址：0x5e000000 / 0x5e000004 / 0x5e000008。`, "term-err");
        return;
      }
      appendLine(`提示：当前仅预录 vesta 04:00.0 BAR0 安全 RO 偏移（0x5e000000、0x5e000004、0x5e000008）。`, "term-warn");
      return;
    }
    if (norm.includes("resource0")) {
      appendLine(
`⛔ [安全红线拦截] 禁止对 /sys/bus/pci/devices/0000:04:00.0/resource0 执行盲目全量裸读！
原因：FPGA BAR0 中包含 RC（Read-Clear，读即清零）状态/统计寄存器（参见 PRIN-07）。
全量 hexdump 会瞬间清空硬件中断/异常状态位，干扰生产业务！请始终通过驱动提供的安全只读节点观测。`, "term-err");
      return;
    }
    if (norm === "uname -a") {
      appendLine(S().meta.kernel, "term-out");
      return;
    }
    if (norm === "lspci -tv") {
      appendLine(S().lspciTv, "term-out");
      return;
    }
    if (norm === "lspci -nn" || norm === "lspci") {
      appendLine(S().lspciNn, "term-out");
      return;
    }
    if (norm === "lspci -vvv -s 04:00.0") {
      appendLine(S().lspci04Vvv, "term-out");
      return;
    }
    if (norm === "lspci -xxx -s 04:00.0") {
      appendLine(formatHexOutput(), "term-out");
      return;
    }
    if (norm === "lspci -xxxx -s 04:00.0") {
      appendLine(S().indirectTables.lspci04XxxxExcerpt + "\n# [注] 以上为 04:00.0 关键非零行摘录：0x100 处 01 00 02 00 = AER v2, Next=0x000。", "term-out");
      return;
    }
    if (norm === "lspci -xxxx -s 02:00.0") {
      appendLine(S().indirectTables.lspci02XxxxExcerpt + "\n# [注] 0x34=80 → 0x80(PCIe) → 0xd0(MSI-X: BIR=0, TblOff=0x2000, PBAOff=0x3000) → 0xe0 → 0xf8；扩展链 0x100→0x108→0x120→0x128→0x130→0x200→0x480。", "term-out");
      return;
    }
    if (norm === "lspci -vvv -s 00:03.0") {
      appendLine(S().lspci0003Vvv, "term-out");
      return;
    }
    if (norm === "lspci -vvv -s 02:00.0") {
      appendLine(S().lspci02Vvv, "term-out");
      return;
    }
    if (norm === "cat /proc/interrupts") {
      appendLine(S().interruptsText, "term-out");
      return;
    }
    if (norm === "cat /proc/iomem") {
      appendLine(S().iomemText, "term-out");
      return;
    }
    if (norm.startsWith("ls /sys/bus/pci/devices/0000:04:00.0")) {
      appendLine(S().sysfs04List.join("\n"), "term-out");
      return;
    }
    if (norm === "lsmod") {
      appendLine(S().lsmodText, "term-out");
      return;
    }
    if (norm.includes("dml_fpga_misc_dev.0")) {
      const a = S().miscAttrs;
      appendLine(Object.keys(a).map(k => `${k} = ${a[k]}`).join("\n"), "term-out");
      return;
    }

    appendLine(`bash: 未预录命令 "${cmd}"。输入 help 查看支持的脱机真机快照命令，或点击上方快捷命令按钮。`, "term-warn");
  }

  function appendLine(text, cls) {
    const pre = document.createElement("pre");
    pre.className = cls;
    pre.textContent = text;
    outputEl.appendChild(pre);
    outputEl.scrollTop = outputEl.scrollHeight;
  }

  function renderQuests() {
    questEl.innerHTML = quests.map(q => {
      const done = solved[q.id];
      return `
        <div class="quest-item ${done ? "solved" : ""}">
          <div class="quest-head"><strong>${q.title}</strong><span>${done ? "✅ 已通关" : "待破案"}</span></div>
          <div class="quest-hint">${q.prompt}</div>
          <div class="quest-q">${q.question}</div>
          <div class="quest-opts">
            ${q.options.map((o, idx) => `<button class="btn btn-xs" data-q="${q.id}" data-idx="${idx}">${o}</button>`).join("")}
          </div>
        </div>
      `;
    }).join("");

    questEl.querySelectorAll("button[data-q]").forEach(btn => {
      btn.onclick = () => {
        const q = quests.find(x => x.id === btn.dataset.q);
        const idx = +btn.dataset.idx;
        if (idx === q.answer) {
          solved[q.id] = true;
          localStorage.setItem("pcie_tut_quests", JSON.stringify(solved));
          appendLine(`🎉 [${q.title}] 验证通过！答案：${q.options[idx]}`, "term-ok");
          renderQuests();
        } else {
          appendLine(`❌ [${q.title}] 回答不对哦，建议在左侧终端运行提示命令核对真机证据！`, "term-err");
        }
      };
    });
  }

  function init() {
    drawer = document.getElementById("terminal-drawer");
    outputEl = document.getElementById("term-output");
    inputEl = document.getElementById("term-input");
    questEl = document.getElementById("term-quests");

    document.getElementById("term-close").onclick = close;
    document.getElementById("btn-open-term").onclick = open;

    inputEl.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        execCommand(inputEl.value);
        inputEl.value = "";
      } else if (e.key === "ArrowUp" && histIdx > 0) {
        histIdx--;
        inputEl.value = history[histIdx];
      } else if (e.key === "ArrowDown" && histIdx < history.length - 1) {
        histIdx++;
        inputEl.value = history[histIdx];
      }
    });

    document.querySelectorAll(".quick-cmd").forEach(b => {
      b.onclick = () => execCommand(b.dataset.cmd);
    });

    appendLine(`已连接脱机快照引擎：${S().meta.host} | ${S().meta.capturedAt}\n所有命令均基于真实只读采集数据在纯前端本地回放，输入 help 查看命令列表。`, "term-ok");
    renderQuests();
  }

  function open(prefillCmd) {
    drawer.classList.add("open");
    setTimeout(() => inputEl.focus(), 100);
    if (prefillCmd && typeof prefillCmd === "string") {
      execCommand(prefillCmd);
    }
  }

  function close() {
    drawer.classList.remove("open");
  }

  return { init, open, close, execCommand };
})();
