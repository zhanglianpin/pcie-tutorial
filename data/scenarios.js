// M9 场景实战手册数据集：12 个核心指定场景 + 4 个精选高频排障场景 + 3 个交互实战演练剧本
// 安全红线：所有涉及写 PCIe Config Space / BAR / 电源 / 复位的动作仅作原理与过程演示，绝不在真机执行
window.PCIE_SCENARIOS = {
  categories: [
    { key: "all", label: "全部 16 场景" },
    { key: "id-topo", label: "身份 / 带宽 / 拓扑" },
    { key: "reg-api", label: "BAR 读取与内核 API" },
    { key: "fault", label: "故障与驱动排障" },
    { key: "write-demo", label: "🔒 变更与配置（仅原理演示）" }
  ],

  items: [
    {
      num: 1,
      cat: "id-topo",
      title: "我想知道 FPGA 的 Device ID 和 Vendor ID",
      tags: ["只读观测", "配置空间 0x00"],
      summary: "永远以十六进制 [VID:DID] 与 Subsystem ID 为准，不要被 lspci 基于 pci.ids 翻译出来的英文设备名误导！",
      steps: [
        "<b>方法 1（最快命令）</b>：运行 <code>lspci -nn</code>，看方括号 <code>[VID:DID]</code>；再运行 <code>lspci -vvv -s 04:00.0</code> 确认 <code>Subsystem</code>。",
        "<b>方法 2（脚本/程序友好）</b>：直接读 sysfs 只读属性 <code>/sys/bus/pci/devices/0000:04:00.0/vendor</code>、<code>device</code>、<code>subsystem_vendor</code>、<code>subsystem_device</code>。",
        "<b>方法 3（透视原始配置头）</b>：<code>lspci -xxx -s 04:00.0</code> 看偏移 <code>0x00..0x03</code>（小端序：<code>ee 1d 11 4c</code> → VID=<code>0x1dee</code>, DID=<code>0x4c11</code>）。"
      ],
      cmds: [
        { cmd: "lspci -nn", runnable: true, desc: "查看 [1dee:4c11] 与 Class [0580]" },
        { cmd: "cat /sys/bus/pci/devices/0000:04:00.0/vendor", runnable: true, desc: "读取 04:00.0 sysfs 身份与链路节点" }
      ],
      vesta: "vesta 实机 04:00.0 为 <code>1dee:4c11</code>（Subsys <code>10ee:0007</code>，被 pci.ids 误标成 Biwin Storage）；目标平台 ASIC-A（REQ-IF-060）永久固定为 <code>0000:0A01</code>（Subsys <code>10EE:0007</code>）。"
    },
    {
      num: 2,
      cat: "id-topo",
      title: "我想知道 FPGA 的 PCIe 带宽",
      tags: ["只读观测", "L1 物理层"],
      summary: "同时对照 LnkCap（硬件上限）与 LnkSta（实际协商结果），再用「速率 × 编码效率 × Lane 数 ÷ 8」算出单向有效带宽！",
      steps: [
        "<b>第 1 步</b>：查 <code>lspci -vvv -s 04:00.0</code> 中的 <code>LnkCap</code> 与 <code>LnkSta</code>（或读 sysfs <code>current_link_speed</code> / <code>current_link_width</code>）。",
        "<b>第 2 步</b>：确认上下游是否异常降速/降宽：必须同时查上游桥 <code>00:03.0</code>（Cap x8 → Sta x1 属于正常迁就 FPGA 的 x1 能力）。",
        "<b>第 3 步（换算公式）</b>：Gen1/Gen2 用 8b/10b（效率 80%），Gen3 用 128b/130b（效率 98.46%）。04:00.0 Gen2 x1 = <code>5 GT/s × 0.8 × 1 ÷ 8 = 500 MB/s</code>（单向理论有效载荷，实际 TLP 包头再占 ~10%–15%）。"
      ],
      cmds: [
        { cmd: "lspci -vvv -s 04:00.0", runnable: true, desc: "核对 LnkSta: Speed 5GT/s (ok), Width x1 (ok)" },
        { cmd: "lspci -vvv -s 00:03.0", runnable: true, desc: "对比上游 Root Port LnkCap x8 → LnkSta x1" }
      ],
      vesta: "vesta 04:00.0 为 <code>5.0 GT/s PCIe, Width x1</code>（理论 500 MB/s）；对比同机 02:00.0 交换芯片为 Gen2 x4（理论 2,000 MB/s）。"
    },
    {
      num: 3,
      cat: "id-topo",
      title: "我想知道 FPGA 配置空间开了哪些 PCIe 特性？",
      tags: ["只读观测", "Capability 链表"],
      summary: "用 sudo lspci -vvv 逐段扫 4 块区域：Command 控制位、中断能力（MSI/MSI-X）、PCIe Cap（DevCtl/LnkCtl/DevCtl2）以及 Extended Cap（AER 等）。",
      steps: [
        "<b>① Command (0x04)</b>：看 <code>Mem+</code>（MMIO 开启）、<code>BusMaster+</code>（允许发 MSI/DMA）、<code>DisINTx+</code>（关闭传统引脚中断）。",
        "<b>② 中断能力</b>：看 <code>[50] MSI: Enable+ Count=32/32 64bit+</code>（vesta 04:00.0）或 <code>[b0] MSI-X: Enable+ Count=417 Masked-</code>（ASIC-A FT D3000 07:00.0 实机，Table=<code>BAR0+0x800000</code>，PBA=<code>BAR0+0x900000</code>）。",
        "<b>③ [70] PCIe Cap</b>：看 <code>DevCtl</code>（<code>MaxPayload 128B</code>、<code>MaxReadReq 512B</code>、<code>ExtTag+</code>、<code>RlxdOrd+</code>）、<code>DevCap</code>（<code>FLReset-</code> 不支持 FLR）、<code>LnkCtl</code>（<code>ASPM Disabled</code>、<code>RCB 128B</code>）。",
        "<b>④ [100 v2] Extended Cap</b>：看 <code>AER</code>（<code>ECRCChkEn+</code>，UE/CE 错误状态与掩码）。"
      ],
      cmds: [
        { cmd: "lspci -vvv -s 04:00.0", runnable: true, desc: "完整检视 04:00.0 已开启的全部特性" },
        { cmd: "lspci -vvv -s 02:00.0", runnable: true, desc: "对比 02:00.0 丰富的 LTR / ATS / ARI / PRI / VC 扩展特性" }
      ],
      vesta: "注意识别 <code>+</code>（使能/置位）与 <code>-</code>（关闭/未置位）：例如 04:00.0 当前 <code>Mem+ BusMaster+ DisINTx+ ExtTag+ RlxdOrd+ FLReset- ASPM Disabled</code>。"
    },
    {
      num: 4,
      cat: "reg-api",
      title: "我想知道如何读取指定的 BAR 地址的寄存器内容",
      tags: ["只读观测", "MMU", "devmem"],
      summary: "先从 lspci / /proc/iomem 查清 BAR 物理基址，再通过 busybox devmem 单点读取安全 RO 偏移（内部经 /dev/mem + mmap 完成 MMU 映射）！",
      steps: [
        "<b>第 1 步（找物理基址）</b>：执行 <code>lspci -vvv -s 04:00.0</code> 看 <code>Region 0: Memory at 5e000000 [size=16M]</code>（或查 <code>/proc/iomem</code>）。",
        "<b>第 2 步（算目标物理地址）</b>：<code>物理地址 = BAR0 基址 + 寄存器偏移</code>，例如偏移 <code>0x0008</code> → <code>0x5e000008</code>。",
        "<b>第 3 步（安全单点读取）</b>：执行 <code>sudo busybox devmem 0x5e000008 32</code>（32 表示 32-bit 位宽）。",
        "<b>⚠ 铁律提醒</b>：BAR 是物理地址，<code>devmem</code> 内部通过 <code>open(\"/dev/mem\", O_SYNC) + mmap()</code> 经 MMU 映射到虚拟地址再读；<b>严禁盲目 dump 整块 BAR 或读取 RC（Read-Clear）状态寄存器</b>！"
      ],
      cmds: [
        { cmd: "cat /proc/iomem", runnable: true, desc: "确认 BAR0 物理区间 5e000000-5effffff" },
        { cmd: "busybox devmem 0x5e000008 32", runnable: true, desc: "实机验证读 BAR0+0x0008 → 0x20251209 (编译日期 2025.12.9)" },
        { cmd: "busybox devmem 0x5e000000 32", runnable: true, desc: "实机验证读 BAR0+0x0000 → 0x02000004" }
      ],
      vesta: "实测 <code>0x5e000008</code> 返回 <code>0x20251209</code>，与 <code>dml_fpga_misc_dev.0/version_date = 2025.12.9</code> 100% 交叉印证。"
    },
    {
      num: 5,
      cat: "reg-api",
      title: "我想知道 Kernel 内如何通过 API 读取配置空间与 BAR 内容",
      tags: ["Linux Driver", "核心 API"],
      summary: "配置空间用 pci_read_config_* / pcie_capability_read_*；BAR 必须先经 pcim_iomap_regions() 走 MMU 映射成虚拟地址，再用 ioread32() 读取！",
      steps: [
        "<b>读配置空间（自动处理字节序与 ECAM 寻址）</b>：标准偏移用 <code>pci_read_config_word/dword(pdev, reg, &val)</code>；PCIe Capability 内字段优先用 <code>pcie_capability_read_word(pdev, PCI_EXP_LNKSTA, &val)</code>（内核自动帮你找 0x70 偏移！）。",
        "<b>读 BAR 元信息（物理地址与长度）</b>：<code>pci_resource_start(pdev, 0)</code>、<code>pci_resource_len(pdev, 0)</code>、<code>pci_resource_flags(pdev, 0)</code>。",
        "<b>读 BAR 寄存器内容（必须先 MMU map！）</b>：<code>pcim_enable_device()</code> → <code>pcim_iomap_regions(pdev, BIT(0), name)</code> → <code>void __iomem *base = pcim_iomap_table(pdev)[0]</code> → <code>ioread32(base + off)</code>。"
      ],
      code: `/* 1. 读取配置空间（标准头 + PCIe Cap） */
u16 vid, did, cmd, lnksta;
pci_read_config_word(pdev, PCI_VENDOR_ID, &vid);
pci_read_config_word(pdev, PCI_DEVICE_ID, &did);
pci_read_config_word(pdev, PCI_COMMAND, &cmd);
pcie_capability_read_word(pdev, PCI_EXP_LNKSTA, &lnksta);

/* 2. 读取 BAR0 物理基址并经 MMU 映射为虚拟地址后访问 */
resource_size_t phys = pci_resource_start(pdev, 0); // 0x5e000000
resource_size_t len  = pci_resource_len(pdev, 0);   // 16 MiB
err = pcim_enable_device(pdev);
err = pcim_iomap_regions(pdev, BIT(0), "fpga_bar0");
void __iomem *bar0 = pcim_iomap_table(pdev)[0];     // 虚拟地址 (Non-Cacheable)
u32 ver_date = ioread32(bar0 + 0x0008);             // 实机返回 0x20251209`,
      cmds: [
        { cmd: "dmesg | grep 04:00.0", runnable: true, desc: "看实机驱动 probe 打印的 data_mmio_start=0x5e000000" }
      ],
      vesta: "实机 dmesg 显示 <code>daminglake_fpga_pci</code> probe 时先触发 <code>enabling device (0400 -> 0402)</code>，再记录 <code>data_mmio_start = 0x5e000000 data_mmio_len = 16777216</code>。"
    },
    {
      num: 6,
      cat: "id-topo",
      title: "我想知道 PCIe 拓扑是如何建立起来的？BIOS 做的还是 Kernel 做的？",
      tags: ["UEFI / FW", "Linux PCI Core"],
      summary: "答案是「接力协作」：BIOS/UEFI 先完成首次枚举与初步分配，Linux Kernel 启动后重新扫描校验，并在冲突/热插拔/对齐需要时重新分配！",
      steps: [
        "<b>第 1 棒（BIOS / UEFI / U-Boot）</b>：上电释放 <code>PERST#</code> → 等待链路 L0 → 运行 DFS 算法给所有桥分配 Primary/Secondary/Subordinate Bus 号 → 写 <code>0xFFFFFFFF</code> 探测 BAR 并初步分配物理窗口 → 通过 ACPI <code>MCFG</code> 表（或 ARM64 DT）把 ECAM 基址交给 OS。",
        "<b>第 2 棒（Linux Kernel）</b>：内核解析 ACPI ECAM（<code>0x40000000–0x4fffffff</code>）后<b>自己再完整扫描一遍 PCIe 树</b>，建立内核 <code>struct pci_bus / pci_dev</code> 拓扑；若发现固件分配未对齐、有空洞、热插拔新卡或启动参数带 <code>pci=realloc</code>，内核会果断重新分配 BAR！",
        "<b>铁证就在 vesta dmesg 里！</b>看下面实机日志：固件最初给 04:00.0 设的是 <code>0x5d000000</code>，Linux 内核校验重整窗口后最终改配为 <code>0x5e000000</code>！"
      ],
      cmds: [
        { cmd: "dmesg | grep 04:00.0", runnable: true, desc: "亲眼见证固件 0x5d000000 → 内核重分配 0x5e000000！" }
      ],
      vesta: "真实日志铁证：<br><code>[0.491797] pci 0000:04:00.0: reg 0x10: [mem 0x5d000000-0x5dffffff]</code>（固件初值）<br><code>[0.492299] pci 0000:04:00.0: BAR 0: assigned [mem 0x5e000000-0x5effffff]</code>（内核最终分配）！"
    },
    {
      num: 7,
      cat: "fault",
      title: "PCIe 设备报 CE（Correctable Error）错误怎么排查？",
      tags: ["故障排查", "L1/L2", "AER"],
      summary: "CE 虽由硬件自动重传自愈、不会立刻宕机，但频繁 CE 意味着物理层或时钟正在“带病硬撑”，随时可能升级为带宽暴跌或链路断开！",
      steps: [
        "<b>① 看清到底是哪种 CE</b>：查 <code>lspci -vvv -s 04:00.0</code> 的 AER <code>CESta</code> 和 <code>cat /sys/bus/pci/devices/0000:04:00.0/aer_dev_correctable</code>，同时查上游 Root Port <code>00:03.0</code>（双端对照！）。",
        "<b>② 对号入座定位层级</b>：<br>• <code>RxErr</code>：L1 物理层 8b/10b 解码错/符号错（查眼图、走线损耗、连接器氧化、电源纹波）；<br>• <code>BadDLLP / BadTLP / Rollover / Timeout</code>：L2 校验失败与 Replay Buffer 高频重传（查 100MHz REFCLK 抖动、高速干扰）；<br>• 仅特定省电唤醒时爆发：高度怀疑 <b>ASPM L0s/L1</b> 状态切换不稳定！",
        "<b>③ 验证手段</b>：核对 <code>LnkSta</code> 是否降速（如 <code>2.5GT/s downgraded</code>），在测试机临时通过 <code>pcie_aspm=off</code> 排除 ASPM 干扰，再用示波器测 100MHz 时钟与差分眼图。"
      ],
      cmds: [
        { cmd: "cat /sys/bus/pci/devices/0000:04:00.0/aer_dev_correctable", runnable: true, desc: "查看 vesta 04:00.0 全部 9 项 CE 统计（健康态全为 0）" },
        { cmd: "lspci -vvv -s 04:00.0", runnable: true, desc: "核对 AER CESta 与 CEMsk 寄存器" }
      ],
      vesta: "vesta 04:00.0 当前 <code>TOTAL_ERR_COR 0</code> 且内核参数开启了 <code>pcie_aspm=off</code>，链路零误码零重传。"
    },
    {
      num: 8,
      cat: "id-topo",
      title: "怎么解读 lspci -tv（PCIe Tree）信息？",
      tags: ["只读观测", "拓扑解读"],
      summary: "每个方括号 [XX] 代表一条桥下属总线，每段分支左侧是桥（Root Port / Switch），右侧是该总线上的 Dev.Func 端点！",
      steps: [
        "<b>拆解示例</b>：<code>-[0000:00]-+-03.0-[04]----00.0  Biwin ... Device 4c11</code>",
        "<b>• <code>[0000:00]</code></b>：PCI Domain <code>0000</code> + Root Bus <code>00</code>（CPU 根总线）。",
        "<b>• <code>03.0-[04]</code></b>：位于 Bus 00 的 Root Port（BDF=<code>00:03.0</code>），其下游引出 Secondary Bus <code>04</code>（若后面写 <code>[04-06]</code> 则表示 Subordinate=06，下面还级联了 Switch 扩展出多条子总线）。",
        "<b>• <code>----00.0</code></b>：挂在 Bus 04 上的 Dev <code>00</code>、Func <code>0</code> → 拼出完整 BDF = <code>0000:04:00.0</code>！",
        "<b>• 空槽位识别</b>：<code>+-00.0-[01]--</code> 后面什么都没接，说明 00:00.0 根端口已分配 Bus 01，但当前槽位空载（未插卡或卡未建链）。"
      ],
      cmds: [
        { cmd: "lspci -tv", runnable: true, desc: "查看 vesta 完整 PCIe 拓扑树" },
        { cmd: "lspci -vvv -s 00:03.0", runnable: true, desc: "对照桥内 Bus: primary=00, secondary=04, subordinate=04" }
      ],
      vesta: "vesta 上 6 个 Root Port 中，<code>00:00.0</code> 与 <code>00:04.0</code> 为空槽位；<code>00:01.0→02:00.0</code> 挂交换芯片；<code>00:03.0→04:00.0</code> 挂核心管理 FPGA。"
    },
    {
      num: 9,
      cat: "fault",
      title: "FPGA Driver 内无法正确读取 BAR 寄存器的值，应该怎么逐步排查？",
      tags: ["高频排障", "黄金6步法"],
      summary: "读出全 0xFFFFFFFF（硬件没响应）、全 0x00000000（没解码/复位态）或直接 Kernel Oops（没 MMU map）各有铁证，按 6 步快速切分软硬件责任！",
      steps: [
        "<b>第 1 步（先判链路生死）</b>：看 <code>lspci -vvv -s 04:00.0</code>，如果配置空间都全变成 <code>ff</code> 或 <code>LnkSta</code> 断链，说明是 PCIe 链路掉线/FPGA 复位，不是寄存器问题！",
        "<b>第 2 步（查 Command Mem+）</b>：看 <code>Control: Mem+</code> 是否打开！若漏调 <code>pcim_enable_device()</code>，Command 为 <code>0x0400 (Mem-)</code>，FPGA 拒收一切 MMIO 访问，读出必为 <code>0xFFFFFFFF</code>！",
        "<b>第 3 步（查上游桥窗口）</b>：看 <code>lspci -vvv -s 00:03.0</code> 的 <code>Memory behind bridge</code> 是否覆盖 BAR0（如 <code>5e000000-5effffff</code>），否则 TLP 根本过不了桥。",
        "<b>第 4 步（查 MMU 映射与位宽）</b>：确认驱动已用 <code>pcim_iomap_regions()</code> 拿到虚拟地址（未 map 直接读物理地址必 Oops），且读写位宽符合 FPGA 寄存器要求（如仅支持 32-bit 访问不支持 8-bit）。",
        "<b>第 5 步（黄金切分：用 busybox devmem 单点读已知 RO）</b>：绕过驱动，直接 <code>busybox devmem 0x5e000008 32</code> 读纯 RO 版本日期！若 devmem 读得对、驱动读不对 → 查驱动偏移/映射 Bug；若 devmem 也全 F/超时 → 查硬件！",
        "<b>第 6 步（查硬件内部与 AER）</b>：查 AER <code>CmpltTO</code>（FPGA 内部 AXI 总线卡死未回 CplD）或 <code>UnsupReq</code>（地址越界），核对 FPGA 内部时钟锁相环（PLL）与软复位状态。"
      ],
      cmds: [
        { cmd: "lspci -vvv -s 04:00.0", runnable: true, desc: "核对 Control: Mem+ 与 AER CmpltTO / UnsupReq" },
        { cmd: "busybox devmem 0x5e000008 32", runnable: true, desc: "绕过驱动单点验证 RO 寄存器切分软硬件责任" }
      ],
      vesta: "下方「交互实战演练场 · 剧本 A」提供完整的 0xFFFFFFFF 逐步破案体验，可直接动手演练！"
    },
    {
      num: 10,
      cat: "write-demo",
      title: "怎么修改 PCIe 设备的 Config Space 的内容？（🔒 仅原理与过程演示）",
      tags: ["仅原理演示", "setpci", "禁止盲写"],
      summary: "用户态用 setpci、内核态用 pci_write_config_*；铁律是「先读原值 → 位掩码精确读改写（RMW）→ 绝不乱改运行中设备的 BAR 或关闭 Mem+」！",
      steps: [
        "<b>原则 0（先查符号名表，告别手算偏移！）</b>：运行 <code>setpci --dumpregs</code> 查看全部内置标准寄存器名（<code>VENDOR_ID</code>、<code>COMMAND</code>、<code>MEMORY_BASE</code>）与 Capability 宏（<code>CAP_PM</code>、<code>CAP_MSI</code>、<code>CAP_MSIX</code>、<code>CAP_EXP</code>）。",
        "<b>原则 1（永远先只读确认原值，支持按字节相对偏移）</b>：<code>setpci -s 04:00.0 COMMAND.w</code>（16-bit，返回 <code>0406</code>）；或 <code>setpci -s 04:00.0 VENDOR_ID+0.w</code>（<code>1dee</code>）/ <code>VENDOR_ID+1.b</code>（高字节 <code>1d</code>）。支持后缀 <code>.b</code>(8b) / <code>.w</code>(16b) / <code>.l</code>(32b)。",
        "<b>原则 2（支持按 Capability 名称相对寻址）</b>：例如读 PCIe DevCtl：<code>setpci -s 04:00.0 CAP_EXP+0x08.w</code>；读 MSI 控制字：<code>setpci -s 04:00.0 CAP_MSI+0x02.w</code>。",
        "<b>原则 3（安全读-改-写掩码语法，🔒 仅演示不执行）</b>：<code>setpci -s 04:00.0 COMMAND.w=0x0004:0x0004</code> —— 冒号前是目标值，冒号后是<b>掩码（Mask）</b>，表示<b>只置位 Bit 2 (BusMaster，MSI 中断生效的硬性前提！)，其余 15 个 bit 原封不动</b>！",
        "<b>原则 4（内核驱动标准写法）</b>：用 <code>pci_write_config_word()</code> 或带原子 RMW 语义的 <code>pcie_capability_clear_and_set_word(pdev, PCI_EXP_DEVCTL, clear_mask, set_mask)</code>。",
        "<b>⛔ 高危红线</b>：绝不对运行中设备盲目改写 BAR0、关闭 <code>Mem+</code>、或随意改高 <code>MPS</code>（超上游桥能力会立即触发 <code>Malformed TLP</code> 致命错！）；很多字段是 RO/HwInit 写了也不会变。"
      ],
      code: `/* ⚠ 仅原理演示：内核态安全读-改-写配置空间 */
// 示例：安全修改 PCIe Cap 中的 DevCtl（屏蔽/开启特定位，不破坏其他位）
pcie_capability_clear_and_set_word(pdev, PCI_EXP_DEVCTL,
                                   PCI_EXP_DEVCTL_RELAX_EN, /* 清零掩码 */
                                   PCI_EXP_DEVCTL_EXT_TAG); /* 置位掩码 */

/* ⚠ 仅原理演示：用户态 setpci 只读符号查询 & 掩码写语法（切勿在生产真机随意写） */
# 1. 查全部标准寄存器与 Capability 符号名:
#    setpci --dumpregs
# 2. 只读查看 Command / VendorID (按字节偏移):
#    setpci -s 04:00.0 COMMAND.w          --> 0406
#    setpci -s 04:00.0 VENDOR_ID+1.b      --> 1d
# 3. 用 VALUE:MASK 仅修改目标位（绝不覆盖整字）:
#    setpci -s 04:00.0 COMMAND.w=0004:0004`,
      cmds: [
        { cmd: "setpci --dumpregs", runnable: true, desc: "只读演示：列出 setpci 内置标准寄存器与 CAP_* 符号宏" },
        { cmd: "setpci -s 04:00.0 COMMAND.w", runnable: true, desc: "只读演示：查询 04:00.0 Command 寄存器当前值 (0406)" },
        { cmd: "setpci -s 04:00.0 VENDOR_ID+1.b", runnable: true, desc: "只读演示：按字节偏移读 04:00.0 Vendor ID 高字节 (1d)" }
      ],
      vesta: "下方「演练场 · 剧本 C」内置了纯前端内存模拟的 <code>setpci</code> 位掩码读-改-写沙箱，可零风险亲手演练（绝不触碰真机）。"
    },
    {
      num: 11,
      cat: "write-demo",
      title: "PCIe 设备的电源管理模式有哪些？怎么关闭？（🔒 仅原理与过程演示）",
      tags: ["仅原理演示", "D0-D3", "ASPM"],
      summary: "分清两套独立体系：① 设备级电源态 PCI-PM (D0~D3cold)；② 链路级省电态 ASPM (L0s / L1 / L1.1 / L1.2)。交换机/工业板卡为求稳通常全关 ASPM！",
      steps: [
        "<b>体系 1 · 设备电源态（PCI-PM，配置空间 PM Cap）</b>：<code>D0</code>（全速工作）→ <code>D1/D2</code>（浅休眠，可选）→ <code>D3hot</code>（软件关断，仅配置空间存活）→ <code>D3cold</code>（主电源全断，仅 Aux 供电）。",
        "<b>体系 2 · 链路低功耗态（ASPM，PCIe Cap LnkCtl）</b>：<code>L0</code>（全速）→ <code>L0s</code>（单向快速电气空闲，微秒级唤醒）→ <code>L1</code>（双向深省电，关 PLL）→ <code>L1.1 / L1.2</code>（L1 Substates，连 REFCLK 都可关）。链路频繁进出 L1 极易引发抖动或延迟尖刺！",
        "<b>如何查看当前状态（只读）</b>：<code>lspci -vvv -s 04:00.0</code> 看 <code>LnkCtl: ASPM Disabled</code>；读 <code>/sys/bus/pci/devices/0000:04:00.0/power/control</code>（<code>on</code>=禁用运行时挂起，<code>auto</code>=允许）；查 <code>cat /proc/cmdline</code> 看是否配了 <code>pcie_aspm=off</code>。",
        "<b>四层关闭手段（🔒 仅原理流程演示，不真机执行）</b>：<br>① <b>BIOS/UEFI</b>：关闭 PCIe ASPM Support；<br>② <b>内核启动参数（最彻底，推荐）</b>：GRUB 加 <code>pcie_aspm=off</code>（vesta 生产环境即采用此法！）；<br>③ <b>驱动代码</b>：probe 中调用 <code>pci_disable_link_state(pdev, PCIE_LINK_STATE_L0S | PCIE_LINK_STATE_L1 | PCIE_LINK_STATE_CLKPM)</code>；<br>④ <b>关闭运行时 PM（D3hot）</b>：<code>echo on > /sys/bus/pci/devices/0000:04:00.0/power/control</code>。"
      ],
      cmds: [
        { cmd: "cat /proc/cmdline", runnable: true, desc: "验证 vesta 生产内核启动参数已开启 pcie_aspm=off！" },
        { cmd: "cat /sys/bus/pci/devices/0000:04:00.0/vendor", runnable: true, desc: "确认 04:00.0 power/control=on" }
      ],
      vesta: "vesta 实机内核命令行明确带有 <code>pcie_aspm=off</code>，且 <code>04:00.0</code> 的 <code>LnkCtl: ASPM Disabled</code>、<code>power/control=on</code>，彻底杜绝节能态引发的链路延迟与 CE 抖动。"
    },
    {
      num: 12,
      cat: "fault",
      title: "内核加载 Driver 时报错，内核有哪些 PCIe 的 Debug 开关和 Log 可以看？",
      tags: ["内核调试", "dyndbg", "dmesg"],
      summary: "从 dmesg 错误码入手，配合内核启动参数（pci=earlydump/realloc）+ 运行期 dynamic_debug 开关，把内核 PCI Core 每一步决策打印得明明白白！",
      steps: [
        "<b>① 第一现场日志</b>：<code>dmesg | grep -iE 'pci|aer|04:00|fpga'</code>，重点抓三类信号：BAR 分配失败（<code>no space for [mem ...]</code>）、资源冲突（<code>BAR 0: can't reserve</code> / <code>-EBUSY</code>）、MSI 申请失败或未匹配。",
        "<b>② 内核启动期 Debug 参数（GRUB cmdline）</b>：<br>• <code>pci=earlydump</code>：开机把每个设备的原始配置空间全打印到 dmesg；<br>• <code>pci=realloc</code>：强制内核重新计算并重分配有冲突的 BAR；<br>• <code>pcie_aspm=off</code> / <code>pci=noaer</code>：隔离排查省电或 AER 干扰；<br>• <code>dyndbg=\"file drivers/pci/* +p\"</code>：开机就打开 PCI 子系统全量 <code>dev_dbg / pci_dbg</code> 日志！",
        "<b>③ 运行期无重启动态打开 Debug（dynamic_debug，🔒 仅演示）</b>：<br><code>echo 'file drivers/pci/probe.c +p' > /sys/kernel/debug/dynamic_debug/control</code><br><code>echo 'module daminglake_fpga_core +p' > /sys/kernel/debug/dynamic_debug/control</code>",
        "<b>④ 排查常见 insmod/probe 失败坑</b>：检查 <code>cat /proc/cmdline</code> 与 <code>/etc/modprobe.d/</code> 是否把驱动进了 <b>blacklist</b>（如 vesta cmdline 中显式黑名单了 <code>daminglake_fpga_core</code> 改由上层服务手动按序加载！）；核对 <code>modalias</code> 与驱动 <code>MODULE_DEVICE_TABLE</code> 是否一致。"
      ],
      cmds: [
        { cmd: "dmesg | grep 04:00.0", runnable: true, desc: "查看 vesta 04:00.0 完整枚举与 probe 成功日志" },
        { cmd: "cat /proc/cmdline", runnable: true, desc: "检查内核启动参数与 modprobe.blacklist 列表" }
      ],
      vesta: "vesta 启动参数里清晰记录了 <code>modprobe.blacklist=...,daminglake_fpga_core,...</code>，如果不看 cmdline，新手很容易困惑为什么重启后自动加载时机不同！"
    },
    {
      num: 13,
      cat: "fault",
      title: "运行中读寄存器突然全变 0xFFFFFFFF（Surprise Link Down）怎么定位？",
      tags: ["Link Down", "0xFFFFFFFF"],
      summary: "全 1（0xFFFFFFFF）是 PCIe Root Complex 在收不到合法 CplD（链路断开、UR 或 Completion Timeout）时统一返回给 CPU 的“合成错误值”！",
      steps: [
        "<b>① 秒辨真假 0xFFFFFFFF</b>：去读配置空间 0x00（<code>Vendor ID</code>）。协议规定合法设备的 VID 永远不可能是 <code>0xFFFF</code>——若 VID 也读出 <code>0xFFFF</code>，100% 实锤设备已从 PCIe 链路掉线！",
        "<b>② 查上游 Root Port（00:03.0）的 AER 现场</b>：端点都失联了肯定读不到它的日志，必须去查上游桥 <code>00:03.0</code> 的 AER <code>UESta</code>：看 <code>SDES+</code>（Surprise Down）、<code>DLP+</code> 或 <code>CmpltTO+</code>，并查看 <code>HeaderLog</code> 锁定最后一笔惹祸 TLP！",
        "<b>③ 驱动防御编程</b>：在循环轮询寄存器时检测 <code>val == 0xFFFFFFFF</code> 后调用 <code>pci_device_is_present(pdev)</code> 迅速止损，防止死循环卡死 CPU 软锁死（soft lockup）。"
      ],
      cmds: [
        { cmd: "lspci -vvv -s 00:03.0", runnable: true, desc: "掉线时必须去上游桥 00:03.0 查 AER 与 LnkSta" }
      ],
      vesta: "常见诱因：误触发 FPGA 在线 SRAM 重加载（REQ-FN-083 严禁）、供电跌落、或板卡热拔出。"
    },
    {
      num: 14,
      cat: "fault",
      title: "insmod 成功但驱动 probe() 根本没被调用，怎么查？",
      tags: ["驱动匹配", "probe"],
      summary: "驱动加载成功却不进 probe，90% 逃不过这 4 件事：ID 四元组没对上、已被别的驱动抢占、Class 掩码写错、或热插拔未触发绑定。",
      steps: [
        "<b>① 核对设备 modalias</b>：<code>cat /sys/bus/pci/devices/0000:04:00.0/modalias</code>，逐段核对 <code>v</code>(VID)、<code>d</code>(DID)、<code>sv</code>(SubVID)、<code>sd</code>(SubID)、<code>bc/sc/i</code>(Class) 是否与驱动 <code>pci_device_id</code> 完全匹配。",
        "<b>② 查是否已被其他驱动抢占</b>：<code>ls -l /sys/bus/pci/devices/0000:04:00.0/driver</code>（或 <code>lspci -k -s 04:00.0</code>），一个 PCIe 设备同一时刻只能绑定 1 个 PCI 驱动！",
        "<b>③ 查驱动黑名单与依赖</b>：确认 <code>lsmod</code> 中核心父模块与子模块是否全部加载无缺符号（<code>dmesg</code> 无 <code>Unknown symbol</code>）。"
      ],
      cmds: [
        { cmd: "cat /sys/bus/pci/devices/0000:04:00.0/vendor", runnable: true, desc: "核对 04:00.0 modalias=pci:v00001DEEd00004C11sv000010EEsd00000007..." },
        { cmd: "lsmod", runnable: true, desc: "检查 6 个协作 FPGA 模块加载状态" }
      ],
      vesta: "vesta 04:00.0 的真实 modalias 为 <code>pci:v00001DEEd00004C11sv000010EEsd00000007bc05sc80i00</code>，与 <code>PCI_DEVICE_SUB(0x1dee, 0x4c11, 0x10ee, 0x0007)</code> 精确吻合。"
    },
    {
      num: 15,
      cat: "fault",
      title: "驱动申请中断失败或中断死活不触发，怎么排查？",
      tags: ["MSI / MSI-X", "中断排障"],
      summary: "MSI/MSI-X 本质是设备主动发 Memory Write TLP，只要漏开 BusMaster+，硬件发出的中断包会被直接拦截！",
      steps: [
        "<b>① 检查 BusMaster+</b>：驱动是否调用了 <code>pci_set_master(pdev)</code>？检查 <code>lspci -vvv</code> 必须同时看到 <code>BusMaster+</code> 和 <code>MSI: Enable+</code>（或 <code>MSI-X: Enable+</code>）。",
        "<b>② 核对向量数上限</b>：老 MSI 最多 32 个向量且必须为 2 的幂；申请超过 32 路（如 ASIC-A 85 路 I2C）必须用 <code>PCI_IRQ_MSIX</code>。",
        "<b>③ 观测 /proc/interrupts 计数</b>：如果计数完全为 0，排查 FPGA 内部中断使能掩码与 GIC ITS 地址；如果触发一次后就再也不进中断，检查 ISR 是否漏清中断状态或漏加 <b>Posted Write 读回屏障（REQ-FN-070）</b>！"
      ],
      cmds: [
        { cmd: "cat /proc/interrupts", runnable: true, desc: "核对 IRQ 50–66 实时计数与 CPU 核分布" },
        { cmd: "lspci -vvv -s 04:00.0", runnable: true, desc: "核对 BusMaster+ 与 [50] MSI: Enable+ Count=32/32" }
      ],
      vesta: "vesta 04:00.0 开启了 <code>BusMaster+</code>、<code>DisINTx+</code> 与 <code>MSI Count=32/32</code>，Address 为 ARM64 GIC ITS 门铃地址 <code>0x29a30040</code>。"
    },
    {
      num: 16,
      cat: "write-demo",
      title: "FPGA 复位后设备消失，如何用 remove/rescan 安全重枚举？（🔒 仅原理演示）",
      tags: ["仅原理演示", "热复位恢复"],
      summary: "绝对不要在业务驱动仍挂载着时直接拔/复位 PCIe 设备！标准流程是「先 remove 安全解绑 → 硬件复位建链 → 再 rescan 重新枚举分配 BAR」。",
      steps: [
        "<b>步骤 1（安全解绑与移除，🔒 仅演示不执行）</b>：<code>echo 1 > /sys/bus/pci/devices/0000:04:00.0/remove</code> —— 通知 Linux 优雅调用 <code>fpga_remove()</code> 释放中断、取消 MMIO 映射并摘除设备节点。",
        "<b>步骤 2（执行硬件复位/恢复）</b>：完成 FPGA 重新加载或链路重建，等待 <code>PERST#</code> 释放且链路稳定进入 L0。",
        "<b>步骤 3（触发内核重新扫描，🔒 仅演示不执行）</b>：<code>echo 1 > /sys/bus/pci/rescan</code> —— 内核重新执行 DFS 枚举、读 VID/DID、重配 BAR0 与恢复驱动 <code>probe()</code>！",
        "<b>⚠ 工程边界提醒</b>：在 ASIC-A（REQ-FN-083）生产架构中，在线升级仅写备用 Flash 分区，通过整机重启统一生效，避免运行期带电重配踩断 PCIe 链路。"
      ],
      cmds: [
        { cmd: "ls /sys/bus/pci/devices/0000:04:00.0", runnable: true, desc: "只读确认 sysfs 暴露的 remove / rescan / reset 控制接口" }
      ],
      vesta: "vesta 的 <code>/sys/bus/pci/devices/0000:04:00.0/</code> 下可见标准 <code>remove</code>、<code>rescan</code>、<code>reset</code> 节点，但教学实机严禁随意写入触发。"
    }
  ],

  // 3 个交互式排障实战演练剧本（零真机写入，全流程动手破案）
  drills: [
    {
      id: "drill-bar",
      title: "剧本 A：新驱动读 BAR0 寄存器全返 0xFFFFFFFF 破案演练",
      brief: "现场告警：同事新写了一个测试驱动，ioread32(bar0 + 0x0008) 每次都返回 0xFFFFFFFF（期望 0x20251209）。请按标准顺序执行只读诊断，找出真正元凶！",
      steps: [
        {
          btn: "① 检查 lspci 链路与 VID",
          cmd: "lspci -vvv -s 04:00.0 (检查 LnkSta 与 VID)",
          output: "04:00.0 [1dee:4c11] | LnkSta: Speed 5GT/s (ok), Width x1 (ok)\n结论：PCIe 链路 L0 健康、VID 正常，排除链路掉线！",
          clue: "链路健在，继续往上看解码控制位！"
        },
        {
          btn: "② 检查 Command 寄存器 (0x04)",
          cmd: "lspci -vvv -s 04:00.0 | grep Control",
          output: "Control: I/O- Mem- BusMaster- DisINTx+   (原始值 0x0400 ← 抓到异常！)\n⚠ 发现异常：Mem- 处于关闭状态！",
          clue: "重大线索！04:00.0 的 Memory Space Enable (Bit 1) 竟然是关着的！"
        },
        {
          btn: "③ 检查上游桥 00:03.0 转发窗口",
          cmd: "lspci -vvv -s 00:03.0 | grep Memory",
          output: "Memory behind bridge: 5e000000-5effffff [size=16M]\n结论：上游桥窗口正常覆盖 BAR0 (0x5e000000)，桥路没问题！",
          clue: "上游桥放行了 TLP，但 04:00.0 因 Mem- 拒收了它！"
        },
        {
          btn: "④ 给出安全修复方案（不直接盲写）",
          cmd: "内核代码修复 + 原理对照",
          output: "✅ 根因实锤：新驱动在 probe() 里漏掉了 pcim_enable_device(pdev)！\n回看 vesta 真实 dmesg：[7.094838] enabling device (0400 -> 0402) —— 正是该函数把 Command 从 0x0400 置为 0x0402 (Mem+)。\n修复：在 ioremap 前补上 pcim_enable_device(pdev) 与 pci_set_master(pdev)，之后再读 0x5e000008 即立刻恢复 0x20251209！",
          clue: "🎉 剧本 A 破案完成！"
        }
      ]
    },
    {
      id: "drill-ce",
      title: "剧本 B：PCIe 频繁上报 CE 错误 + 带宽减半排障演练",
      brief: "现场告警：某实验室单板拷机时日志刷屏 PCIe Correctable Error，同时吞吐骤降。请逐步只读取证定位根因并给出安全处置流程！",
      steps: [
        {
          btn: "① 读取 AER CE 计数器",
          cmd: "cat /sys/bus/pci/devices/0000:04:00.0/aer_dev_correctable",
          output: "RxErr 4218 | BadDLLP 1893 | BadTLP 112 | Rollover 64 | TOTAL_ERR_COR 6287\n结论：L1 解码错 (RxErr) 与 L2 重传 (BadDLLP/Rollover) 同时暴涨！",
          clue: "明确锁定 L1/L2 物理与链路层异常，继续查速率与电源状态！"
        },
        {
          btn: "② 检查 LnkSta 是否降速 & ASPM 状态",
          cmd: "lspci -vvv -s 04:00.0 (检查 LnkSta 与 LnkCtl)",
          output: "LnkCap: Speed 5GT/s, Width x1, ASPM L1\nLnkCtl: ASPM L1 Enabled (⚠ 意外开启！)\nLnkSta: Speed 2.5GT/s (downgraded), Width x1 (ok)",
          clue: "发现双异常：ASPM L1 被意外打开，且链路已降速到 2.5GT/s！"
        },
        {
          btn: "③ 检查内核启动参数对比基线",
          cmd: "cat /proc/cmdline",
          output: "异常板：缺失 pcie_aspm=off 参数；\n对照 vesta 健康基线：明确配置了 pcie_aspm=off，且 LnkCtl: ASPM Disabled！",
          clue: "排查方向收窄至 ASPM L1 频繁进出抖动 + 物理信号余量不足！"
        },
        {
          btn: "④ 制定安全处置方案（仅原理演示）",
          cmd: "安全关闭 ASPM + 物理层复测",
          output: "✅ 标准处置（不盲改线上运行态）：\n1. 在启动项 GRUB 添加 pcie_aspm=off（或在驱动 probe 调用 pci_disable_link_state(..., L0S|L1)）后重启验证；\n2. 复测若仍降速或有 RxErr，联系硬件团队用示波器测 100MHz REFCLK 抖动与 TX/RX 差分眼图，排查连接器接触与电源纹波。",
          clue: "🎉 剧本 B 破案完成！"
        }
      ]
    },
    {
      id: "drill-rmw",
      title: "剧本 C：纯前端模拟 setpci 安全读-改-写（RMW）原理沙箱",
      brief: "安全演示：在不触碰任何真实硬件的前提下，在纯前端内存中模拟把 Command 寄存器 (0x0402: Mem+, BusMaster-) 通过「VALUE:MASK 掩码」精准置位 Bit 2 (BusMaster+)，同时保持其他 15 位绝对不被误改！",
      isRmwSandbox: true
    }
  ]
};
