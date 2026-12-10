// 完整课程内容数据：M0 ~ M8，严格落实「OSI 全局视角 + I2C 横向对标 + 六环贯通链条」
window.CURRICULUM = [
  {
    id: "m0",
    code: "M0",
    title: "全景鸟瞰：OSI 7 层模型与 PCIe vs I2C",
    shortTitle: "全景鸟瞰与分层模型",
    subtitle: "先见森林再见树木：把 PCIe 当成跑在主板芯片间的“微缩以太网”，用最熟悉的 I2C 做第一块认知踏板。",
    osiLayers: ["L7", "L6", "L5", "L4", "L3", "L2", "L1"],
    osiBadge: "OSI L1–L7 全栈全景",
    pcieLayer: "Full Stack (Software + Transaction + Data Link + Physical)",
    i2cCompare: [
      { dim: "设计哲学", i2c: "极简 2 线共享半双工总线，低成本板级慢速控制（100kHz–1MHz）", pcie: "分层解耦的点对点高速全双工分组网络（Gen2 x1 即 5 GT/s）" },
      { dim: "拓扑结构", i2c: "单主多从挂在同一对 SCL/SDA 线上（靠 7-bit 地址区分）", pcie: "树形点对点拓扑：Root Complex → Root Port / Switch → Endpoint" },
      { dim: "传输单元", i2c: "字节流（每字节 8 bit + 1 bit ACK/NACK）", pcie: "分层封装数据包：TLP（事务层）→ +Seq/LCRC（链路层）→ +Framing/编码（物理层）" },
      { dim: "本课程闭环", i2c: "光模块/传感器挂载在 I2C 总线上（实机 15 路 → ASIC-A 85 路）", pcie: "FPGA 通过 PCIe 挂在 CPU 下，内部桥接出多路 I2C Master（宿主与被管总线合体）" }
    ],
    chain: {
      osi: {
        summary: "就像学习网络不能一头扎进 TCP 标志位而忘掉 OSI 7 层一样，PCIe 也把复杂的高速互连拆成了职责正交的层次，每一层只对相邻层负责。",
        points: [
          "<b>OSI L1（物理层）↔ PCIe Physical Layer</b>：负责高速差分电信号、时钟嵌入（CDR）、8b/10b 或 128b/130b 编码与 LTSSM 链路训练。",
          "<b>OSI L2（数据链路层）↔ PCIe Data Link Layer</b>：负责相邻两个端口之间的可靠传输（LCRC 校验、ACK/NAK 重传、Credit 信用流控）。",
          "<b>OSI L3/L4（网络/传输层）↔ PCIe Transaction Layer</b>：负责端到端路由（地址/BDF/隐式）、请求与完成配对（Split Transaction + Tag）及事务保序。",
          "<b>OSI L5–L7（软件生态层）↔ UEFI/ACPI + Linux PCI Core + Endpoint 驱动</b>：负责设备枚举、BAR 空间分配、中断路由、MFD 驱动拆分与业务应用。"
        ]
      },
      spec: {
        summary: "PCIe 规范体系并非单一文档，理解三份核心规范的分工是查手册不迷路的前提。",
        refs: [
          "PCI_Express_Base_r3.0_10Nov10.pdf — Ch.1 (Architecture Overview)：定义三层硬件协议栈与端到端 TLP 通信模型。",
          "PCI-Local-Bus-spec-Rev_30.pdf — Ch.6：PCIe 向后兼容继承的 0x00–0x3F 传统配置头、BAR 规则与 MSI 基础。",
          "PCI_Express_CEM_r3.0.pdf — Ch.2：板卡机电规范，定义 PERST#、REFCLK (100MHz) 上电复位时序约束。"
        ]
      },
      uefi: {
        summary: "在 Linux 内核接管之前，主板固件（UEFI / EDK2 或 ARM64 U-Boot）已经完成了整棵 PCIe 树的“开荒”。",
        points: [
          "<b>上电与复位释放</b>：保证电源稳定与 100MHz REFCLK 就绪后释放 PERST#，等待 FPGA Bitstream 加载并完成链路训练。",
          "<b>拓扑枚举与资源分配</b>：深度优先扫描所有总线、探测每个设备的 BAR 窗口大小、为全树分配不冲突的 CPU 物理地址区间。",
          "<b>契约移交</b>：通过 ACPI 表（MCFG / _PRT / _OSC）或 Device Tree 将 ECAM 基址与中断域配置移交给 Linux 内核。"
        ]
      },
      driver: {
        summary: "Linux 驱动工程师看到的是经过 PCI Core 抽象后的统一设备模型，无需关心底层编码和重传，但必须敬畏跨层语义（如 Posted Write 保序、RC 读清副作用）。",
        code: `// Linux PCI 驱动的经典四步曲（后续各章逐一拆解）
static struct pci_driver fpga_pci_driver = {
    .name     = "daminglake_fpga_pci",
    .id_table = fpga_id_table,   // M4: 按 VID/DID/Subsys 匹配
    .probe    = fpga_probe,      // M5/M6/M8: 映射 BAR0、申请 MSI/MSI-X、拆分 MFD 子设备
    .remove   = fpga_remove,
    .err_handler = &fpga_err_ops // M7: AER 故障恢复回调
};`
      },
      tools: {
        summary: "掌握一套覆盖「拓扑全景 → Config Space 读写 → BAR MMIO 读取」的经典工具链，就能在写第一行驱动代码之前，把抽象的 PCIe 协议变成肉眼可见的实机证据。",
        groups: [
          {
            title: "① 拓扑与设备身份全景（lspci / uname）",
            badge: "只读总览",
            note: "上手排障先看全局：确认目标机架构与内核版本、整机 Root Port 树形连接关系，以及每个设备的十六进制 <code>[VID:DID]</code> 与 <code>Class Code</code>（永远以二进制 ID 为准，不轻信 <code>pci.ids</code> 文本名）。",
            commands: [
              { cmd: "lspci -tv", desc: "鸟瞰整机 PCIe 树形拓扑（定位 00:03.0 Root Port → 04:00.0 FPGA 链路）" },
              { cmd: "lspci -nn", desc: "查看所有设备的 Class Code [0580] 与真实 [VID:DID] [1dee:4c11]" },
              { cmd: "uname -a", desc: "确认目标机内核版本与 CPU 架构（ARM64 Linux 5.10）" }
            ]
          },
          {
            title: "② Config Space 读写工具与案例（lspci -xxx/-xxxx · setpci）",
            badge: "配置空间 256B / 4KB",
            note: "<b>工具选型</b>：<code>lspci -xxx</code>（前 256B 传统区）/ <code>-xxxx</code>（4KB 完整 ECAM 扩展区）适合批量导出 Hex；<code>setpci</code> 适合按<b>寄存器名 / 偏移 / Capability 宏</b>精确读写（宽度后缀 <code>.b</code>=8位、<code>.w</code>=16位、<code>.l</code>=32位）。<br><b>写配置空间安全铁律</b>：修改必须使用 <code>VALUE:MASK</code> 掩码语法做<b>读-改-写（RMW）</b>，仅改动目标位、绝不覆盖整字；生产环境严禁盲改运行中设备的 BAR、关闭 <code>Mem+</code> 或越权调高 <code>MPS</code>。",
            commands: [
              { cmd: "lspci -xxx -s 04:00.0", desc: "【读案例 · 批量 Hex】导出 04:00.0 前 256B 配置头（0x00..03=ee 1d 11 4c 小端序即 1dee:4c11；0x10..13=BAR0 0x5e000000）" },
              { cmd: "lspci -xxxx -s 04:00.0", desc: "【读案例 · 4KB 扩展区】通过 ECAM 查看扩展配置空间，定位 0x100 处的 AER v2 能力头（01 00 02 00）" },
              { cmd: "setpci --dumpregs", desc: "【工具速查】列出 setpci 内置标准寄存器符号（COMMAND、BASE_ADDRESS_0）与 CAP_MSI / CAP_EXP / CAP_MSIX 宏" },
              { cmd: "setpci -s 04:00.0 COMMAND.w", desc: "【读案例 · 标准寄存器】精确读取 16-bit Command → 实机返回 0406（Bit1 Mem+ | Bit2 BusMaster+ | Bit10 DisINTx+）" },
              { cmd: "setpci -s 04:00.0 BASE_ADDRESS_0.l", desc: "【读案例 · 读 BAR0 配置槽】精确读取 32-bit BAR0 → 实机返回 5e000000（亦可用数字偏移 setpci -s 04:00.0 0x10.l）" },
              { cmd: "setpci -s 04:00.0 CAP_EXP+0x08.w", desc: "【读案例 · 按 Cap 宏偏移】自动跳到 0x70+0x08 读 PCIe DevCtl → 实机返回 2110（MPS=128B, MRRS=512B, ExtTag+, RlxdOrd+）" },
              { cmd: "setpci -s 04:00.0 COMMAND.w=0x0004:0x0004", desc: "【🔒 写案例 · VALUE:MASK 安全读-改-写原理演示】仅置位 Bit 2 (BusMaster+)，掩码确保其余 15 位原封不动（脱机终端默认拦截写操作，可在 M9 纯内存沙箱零风险实操）", warn: true, btnLabel: "🔒 演示写拦截" }
            ],
            snippetTitle: "setpci 常用读写语法速查（实机验证于 vesta 04:00.0）",
            snippet: `# 1. 读标准配置头（支持符号名或数字偏移 + 宽度后缀 .b / .w / .l）
sudo setpci -s 04:00.0 COMMAND.w          # -> 0406 (Mem+ BusMaster+ DisINTx+)
sudo setpci -s 04:00.0 0x04.w             # -> 0406 (等价数字偏移写法)
sudo setpci -s 04:00.0 BASE_ADDRESS_0.l   # -> 5e000000 (BAR0 物理基址)

# 2. 按 Capability 宏相对寻址（无需手算 0x70 链表偏移）
sudo setpci -s 04:00.0 CAP_EXP+0x08.w     # -> 2110 (DevCtl: MPS=128B, MRRS=512B)
sudo setpci -s 04:00.0 CAP_EXP+0x10.w     # -> 0008 (LnkCtl: RCB=128B, ASPM Disabled)

# 3. 写入语法：VALUE:MASK 安全读-改-写（⚠ 仅演示原理，切勿对生产设备盲写！）
#    示例：只把 Bit 2 (BusMaster) 置 1，其余 15 bit 保持原值：
# sudo setpci -s 04:00.0 COMMAND.w=0x0004:0x0004`
          },
          {
            title: "③ BAR 物理地址定位与 MMIO 读取工具与案例（/proc/iomem · devmem · sysfs resource0）",
            badge: "MMIO 寄存器读取",
            note: "<b>核心认知</b>：BAR 中存放的是 <b>CPU 物理地址</b>（如 <code>0x5e000000</code>），开启 MMU 的 Linux 不能直接解引用物理地址。用户态单点调试常用两种工具：① <code>busybox devmem</code>（内部经 <code>open(\"/dev/mem\", O_SYNC) + mmap()</code> 完成 MMU 映射，vesta 已预装）；② 若内核开启 <code>CONFIG_STRICT_DEVMEM</code> 禁用 <code>/dev/mem</code>，可用 <code>pcimem</code> 或 Python 对 <code>/sys/bus/pci/devices/&lt;BDF&gt;/resource0</code> 做<b>精确单偏移 4 字节 mmap</b>。<br><b>⚠ 安全红线（PRIN-07）</b>：仅允许单点读取已知 <code>RO</code> 寄存器，<b>严禁对 resource0 执行全量 hexdump / dd</b>，否则会扫过 <code>RC</code>（Read-Clear）状态寄存器瞬间清空硬件现场！",
            commands: [
              { cmd: "cat /proc/iomem", desc: "【步骤 1 · 定位 BAR0 区间】确认 04:00.0 BAR0 物理基址 5e000000-5effffff (16MiB) 及子设备偏移切片" },
              { cmd: "lspci -vvv -s 04:00.0", desc: "【步骤 2 · 校验解码门】核对 Region 0 (5e000000, 32-bit, 16M) 与 Control: Mem+（若 Mem- 则读 BAR 全返回 0xFFFFFFFF）" },
              { cmd: "busybox devmem 0x5e000008 32", desc: "【读案例 1 · devmem 读 RO 编译日期】按 32-bit 读取 BAR0+0x0008 → 实机返回 0x20251209（与 sysfs version_date=2025.12.9 一致！）" },
              { cmd: "busybox devmem 0x5e000000 32", desc: "【读案例 2 · devmem 读 RO 版本/镜像】按 32-bit 读取 BAR0+0x0000 → 实机返回 0x02000004（高字节 0x02=Working 镜像）" },
              { cmd: "hexdump /sys/bus/pci/devices/0000:04:00.0/resource0", desc: "【⚠ 高危反面案例】盲目全量裸读 resource0 会误触 RC 读清寄存器并干扰生产业务！点击观察红线拦截", danger: true, btnLabel: "⚠ 演练红线拦截" }
            ],
            snippetTitle: "备选方案：/dev/mem 受限时，经 sysfs resource0 精准单点 mmap 读取 4 字节 RO 寄存器（Python 3）",
            snippet: `# 当内核开启 CONFIG_STRICT_DEVMEM 禁止 /dev/mem 访问 PCI MMIO 时，
# 可对 sysfs resource0 仅映射单个 4KB 页并只读已知 RO 偏移（如 BAR0+0x0008）：
import mmap, os, struct

path = "/sys/bus/pci/devices/0000:04:00.0/resource0"
fd = os.open(path, os.O_RDONLY | os.O_SYNC)
mm = mmap.mmap(fd, 4096, mmap.MAP_SHARED, mmap.PROT_READ, offset=0)
val = struct.unpack("<I", mm[0x0008:0x000c])[0]  # 仅读 4 字节 RO 编译日期，绝不全量扫描！
print(f"BAR0+0x0008 = 0x{val:08x}")              # vesta 实机输出: 0x20251209
mm.close(); os.close(fd)`
          }
        ]
      },
      realworld: {
        vesta: "目标机 vesta（ARM64 SONiC，Linux 5.10）上有 6 个 Cadence Root Ports（00:00.0–00:05.0），其中 00:03.0 下挂核心教学设备 04:00.0（上一代 daminglake FPGA，1dee:4c11，Gen2 x1，16MiB BAR0，MSI 32/32，拆分 15 路 I2C），00:01.0 下挂 02:00.0 交换芯片（Gen2 x4，支持 MSI-X，作为辅助对比）。",
        asica: "ASIC-A（SPM v3.18）是 daminglake FPGA 的平台化演进目标：永久固定 DeviceID=0x0A01（REQ-IF-060）、BAR0 自描述 Magic=0x5a、从 MSI 演进至 MSI-X（REQ-IF-020），并扩展至 85 路 I2C（17 MGMT + 67 PORT + 1 L2SW）。"
      }
    },
    labId: "lab-m0",
    labTitle: "交互实验室：协议栈洋葱剥离器 & vesta 拓扑探索",
    quiz: {
      question: "为什么本课程既把 PCIe 与 I2C 做横向类比，又能在真实交换机硬件上看到两者的纵向协同？",
      options: [
        "因为 PCIe 物理层直接复用了 I2C 的 SCL/SDA 引脚",
        "因为 FPGA 作为 PCIe Endpoint 挂在 CPU 下，内部又桥接出 15~85 路 I2C Master 管理光模块与传感器",
        "因为 I2C 协议本身包含完整的 PCIe 配置空间与 BAR 机制",
        "因为 Linux 内核把所有 PCIe 设备都注册成 i2c_client"
      ],
      answer: 1,
      explanation: "完全正确！交换机管理 FPGA（vesta 04:00.0 / ASIC-A）上行通过 PCIe 连接 CPU，下行桥接出多路 I2C Master，既是对比学习的极佳标尺，也是最终端到端串联的真实系统。"
    }
  },

  {
    id: "m1",
    code: "M1",
    title: "物理层（OSI L1）：差分串行、编码与 LTSSM 链路训练",
    shortTitle: "L1 物理层与链路训练",
    subtitle: "为什么高速总线放弃共享并行线与独立时钟线？链路是怎么从上电“握手”到进入 L0 状态的？",
    osiLayers: ["L1"],
    osiBadge: "OSI L1 物理层 · Bit / Symbol",
    pcieLayer: "Physical Layer (Logical + Electrical Sub-blocks)",
    i2cCompare: [
      { dim: "信号形式", i2c: "单端开漏（Open-Drain）+ 上拉电阻，受总线电容限制上升沿慢", pcie: "点对点低压差分信号（TX+/TX-, RX+/RX-），抗共模干扰极强" },
      { dim: "时钟传递", i2c: "独立时钟线 SCL，主设备发时钟，数据线 SDA 与之同步", pcie: "数据内嵌时钟（CDR 时钟数据恢复），依靠编码保证足够跳变沿；板级仅共享 100MHz REFCLK" },
      { dim: "建链与变速", i2c: "常规模式发 START 即传；若切 Hs-mode (3.4MHz)，必须先以 ≤400kHz 低速发 Master Code 再升速", pcie: "初次建链 Detect (0 GT/s) → Polling/Config 强制用全兼容 2.5 GT/s 握手 → 进 L0 后再经 Recovery.Speed 升档至 5/8 GT/s" },
      { dim: "编码开销", i2c: "无线路编码（每 8 bit 附加 1 bit ACK，约 11% 开销）", pcie: "Gen1/2 用 8b/10b（20% 开销）；Gen3 起用 128b/130b（仅 ~1.54% 开销）" }
    ],
    chain: {
      osi: {
        summary: "物理层只关心把 0/1 比特流以极低误码率、极高吞吐送到对端芯片引脚，屏蔽模拟电路与 PCB 走线差异。",
        points: [
          "<b>点对点 + 多 Lane 条带化</b>：每条 Lane 是独立的全双工差分收发对（x1/x4/x8/x16），字节按条带（Striping）并行分布到多条 Lane 上。",
          "<b>DC 均衡与时钟恢复</b>：8b/10b 将 8 bit 映射为 10 bit，保证 0/1 个数均衡且连续相同比特 ≤ 5，让接收端 CDR 永不失锁。",
          "<b>LTSSM 链路训练状态机</b>：上电后自动经历 Detect → Polling → Configuration → L0；链路出错或变速时进入 Recovery 重新校准。"
        ]
      },
      spec: {
        summary: "物理层由 Base Spec 第 4 章（逻辑/电气）和 CEM 规范（板级上电复位时序）共同定义。",
        refs: [
          "PCI_Express_Base_r3.0_10Nov10.pdf — Ch.4 (§4.2.6 LTSSM 状态机、§4.2.1 8b/10b 与 128b/130b 编码)。",
          "PCI_Express_CEM_r3.0.pdf — §2.2 / §2.6：REFCLK (100MHz ±300ppm) 与 PERST# 上电复位释放时间要求（T_pvperl ≥ 100ms）。",
          "ASIC-A Excel《PCIe header配置信息》：Endpoint，Max Link Width x1，Max Link Speed 5 GT/s (Gen2)，RefClk 100 MHz。"
        ]
      },
      uefi: {
        summary: "FPGA 与普通 ASIC 最大的上电差异在于：FPGA 需要从 Flash 加载 Bitstream 后 PCIe 硬核才“活过来”。",
        points: [
          "<b>PERST# 时序窗口陷阱</b>：如果 CPU/固件过早释放 PERST# 并发起枚举，而 FPGA 尚未加载完成，Root Port 在 Detect 阶段检测不到接收端端接电阻，就会判定该槽位“空无一物”！",
          "<b>链路协商降级</b>：Root Port 支持 x8（如 vesta 00:03.0），但检测到对端 FPGA 仅支持 x1 时，LTSSM 在 Configuration 阶段自动收敛到 x1（LnkSta 标记 downgraded，实为正常匹配）。"
        ]
      },
      driver: {
        summary: "正常情况下物理层对 Linux 驱动透明，但在热插拔、性能异常或链路抖动排障时，驱动需读取 Link Capabilities/Status。",
        code: `// 读取并核对设备实际协商的链路速率与宽度
u16 lnksta = 0;
pcie_capability_read_word(pdev, PCI_EXP_LNKSTA, &lnksta);
int speed = lnksta & PCI_EXP_LNKSTA_CLS; // 1=2.5GT/s, 2=5GT/s, 3=8GT/s
int width = (lnksta & PCI_EXP_LNKSTA_NLW) >> PCI_EXP_LNKSTA_NLW_SHIFT;
dev_info(&pdev->dev, "PCIe Link: Gen%d x%d\\n", speed, width);`
      },
      tools: {
        summary: "排障第一准则：先看 LnkCap（硬件设计能力）与 LnkSta（实际训练结果）是否匹配。",
        commands: [
          { cmd: "lspci -vvv -s 04:00.0", desc: "查看 FPGA 的 LnkCap (5GT/s, x1) 与 LnkSta (ok)" },
          { cmd: "lspci -vvv -s 00:03.0", desc: "查看上游 Root Port：LnkCap x8 → LnkSta x1 (downgraded)" },
          { cmd: "lspci -vvv -s 02:00.0", desc: "横向对比交换芯片 ASIC：Gen2 x4 链路状态" }
        ]
      },
      realworld: {
        vesta: "在 vesta 上，上游 Cadence Root Port 00:03.0 自身能力为 Gen2 x8，而下挂 FPGA 04:00.0 为 Gen2 x1（5 GT/s）。因此 00:03.0 的 LnkSta 显示 Width x1 (downgraded)，04:00.0 显示 Speed 5GT/s (ok), Width x1 (ok)，实测有效单向理论带宽约 5 GT/s × (8/10) = 4 Gbps = 500 MB/s（管理平面绰绰有余）。",
        asica: "ASIC-A 延续 Gen2 x1（5 GT/s）、100MHz RefClk 方案，兼顾管理平面低成本与足够带宽，同时通过严格约束上电加载与复位顺序保证每次冷启动链路稳定建链。"
      }
    },
    labId: "lab-m1",
    labTitle: "交互实验室：LTSSM 状态机单步调试器 & 编码带宽计算器",
    quiz: {
      question: "在 vesta 实机上执行 lspci -vvv -s 00:03.0 看到 LnkSta: Width x1 (downgraded)，这是硬件焊坏了吗？",
      options: [
        "一定是 PCB 差分线断了 7 对，必须返厂维修",
        "不是故障：00:03.0 Root Port 能力为 x8，但下挂 FPGA 04:00.0 仅支持 x1，LTSSM 正常协商收敛为 x1",
        "是因为 Linux 驱动忘记调用 pci_set_master()",
        "是因为 FPGA 使用了 128b/130b 编码"
      ],
      answer: 1,
      explanation: "完全正确！判断 downgraded 是否异常必须同时对照对端设备的 LnkCap：04:00.0 的 LnkCap 就是 x1，因此 Width x1 是两端能力取交集的正常结果。"
    }
  },

  {
    id: "m2",
    code: "M2",
    title: "数据链路层（OSI L2）：ACK/NAK 重传与 Credit 信用流控",
    shortTitle: "L2 链路层与信用流控",
    subtitle: "高速串行链路传输延迟远大于单字节周期，为什么不能像 I2C 一样每发 1 字节等 1 个 ACK？",
    osiLayers: ["L2"],
    osiBadge: "OSI L2 数据链路层 · Frame",
    pcieLayer: "Data Link Layer (DLLP / Replay Buffer / Flow Control)",
    i2cCompare: [
      { dim: "差错检测", i2c: "基础 I2C 无校验（SMBus 可选 8-bit PEC），出错难发现", pcie: "每个 TLP 尾部追加 32-bit LCRC，单跳硬件实时校验" },
      { dim: "确认机制", i2c: "停等式：每发 1 字节就停下来采样第 9 个时钟的 ACK/NACK", pcie: "滑动窗口流水线：发包无需停顿，对端异步回传 ACK/NAK DLLP 批量确认" },
      { dim: "出错恢复", i2c: "软件收到 NACK 后决定重试整个 I2C 事务", pcie: "硬件 Replay Buffer 自动按 Sequence Number 重传，上层驱动完全无感" },
      { dim: "流控方式", i2c: "从设备强行拉低 SCL 线（Clock Stretching）逼主设备暂停", pcie: "基于信用的流控（Credit-based Flow Control）：接收端通过 UpdateFC 告知剩余缓冲区额度，绝不盲发溢出" }
    ],
    chain: {
      osi: {
        summary: "数据链路层把物理层原始比特通道封装成一条“零丢包、零缓冲区溢出”的可靠点对点管道。",
        points: [
          "<b>TLP 封装加固</b>：发包时在 TLP 前加 12-bit Sequence Number，后加 32-bit LCRC，同时将副本存入发送端 <b>Replay Buffer</b>。",
          "<b>ACK/NAK 硬件重传</b>：接收端 LCRC 校验通过则发 ACK DLLP，发送端释放 Replay Buffer；若 LCRC 失败或序号错乱则发 NAK DLLP，发送端自动重放未确认的所有包。",
          "<b>Credit 流控（三类独立额度）</b>：对 Posted（P）、Non-Posted（NP）、Completion（CPL）的 Header 与 Data 分别维护 Credit，发送端仅在 Credit 充足时才允许发包，从根本上杜绝接收缓冲溢出（RxOF）。"
        ]
      },
      spec: {
        summary: "数据链路层机制全部位于 Base Spec 第 3 章，DLLP 仅在相邻两个端口间流动，不会被 Switch 转发。",
        refs: [
          "PCI_Express_Base_r3.0_10Nov10.pdf — Ch.3 (§3.3 DLLP 格式、§3.4 Flow Control Initialization & UpdateFC、§3.5 ACK/NAK Protocol & Replay Timer)。",
          "PCI_Express_Base_r3.0_10Nov10.pdf — §2.6 Flow Control 规则：不同类型事务（P/NP/CPL）独立流控，防止头阻塞死锁。"
        ]
      },
      uefi: {
        summary: "物理层进入 L0 并不意味着立刻能发配置包，必须等数据链路层完成流控初始化（DL_Active）。",
        points: [
          "<b>InitFC1 / InitFC2 握手</b>：物理层 L0 后，数据链路层自动交换初始 Credit 额度，完成后置位 <code>DL_Active</code> 状态。",
          "<b>枚举门槛</b>：UEFI 固件必须等待链路进入 DL_Active（或满足规定延时）后，才能发出第一笔 Configuration Read TLP。"
        ]
      },
      driver: {
        summary: "健康的 L2 层对驱动完全透明；但一旦信号质量变差，驱动会观察到吞吐暴跌或 AER Correctable Error 飙升。",
        code: `// 链路层重传超过 4 次会触发 Replay Timer Rollover（可纠正错误 CE）
// 驱动通常不直接操作 DLLP，但可通过 sysfs/AER 监控链路健康度：
// /sys/bus/pci/devices/0000:04:00.0/aer_dev_correctable
// 重点关注：BadTLP, BadDLLP, Rollover, Timeout`
      },
      tools: {
        summary: "通过 AER Correctable Error 状态位直接透视 L2 层是否正在偷偷发生高频重传。",
        commands: [
          { cmd: "lspci -vvv -s 04:00.0", desc: "检查 AER CESta: BadTLP- BadDLLP- Rollover- Timeout-" },
          { cmd: "ls /sys/bus/pci/devices/0000:04:00.0", desc: "查看 sysfs 暴露的 aer_dev_correctable 统计节点" }
        ]
      },
      realworld: {
        vesta: "vesta 实机 04:00.0 的 AER 寄存器显示 CESta 全为阴性（RxErr- BadTLP- BadDLLP- Rollover- Timeout-），且 UESta 中 DLP-（Data Link Protocol Error）与 FCP-（Flow Control Protocol Error）均为 0，说明板级 Gen2 x1 链路信号完整性极佳。",
        asica: "ASIC-A 同样依托 FPGA 硬核 PCIe IP 实现标准 L2 重传与 Credit 流控；在整机高速拷机（DFX）阶段，需通过 AER 零 BadDLLP/Rollover 验证信号眼图余量。"
      }
    },
    labId: "lab-m2",
    labTitle: "交互实验室：Replay Buffer 重传 & Credit 流控水位模拟器",
    quiz: {
      question: "某单板 PCIe 链路未断线但读写带宽骤降 70%，在 lspci -vvv 的 AER 中发现 CESta 的 BadDLLP+ 和 Rollover+ 频繁置位，最可能的原因是什么？",
      options: [
        "Linux 驱动忘记注册中断处理函数",
        "物理层信号完整性差导致 LCRC 校验频繁失败，数据链路层不断触发 NAK 与 Replay Buffer 重传",
        "BAR0 地址空间配置得太小",
        "I2C 从机拉死了 SDA 总线"
      ],
      answer: 1,
      explanation: "精准命中！BadDLLP / BadTLP 和 Replay Rollover 是 L2 数据链路层频繁重传的铁证，根因往往在 L1 物理层信号质量（时钟抖动、阻抗不匹配或连接器接触不良）。"
    }
  },

  {
    id: "m3",
    code: "M3",
    title: "事务层（OSI L3/L4）：TLP 报文、MPS 协商与 Posted Write 保序陷阱",
    shortTitle: "L3/L4 事务层与 TLP",
    subtitle: "PCIe 真正的“数据包语言”：Split Transaction 怎么配对？为什么 512B 能力的 FPGA 实际 MPS 只有 128B？为什么写清中断后必须读回？",
    osiLayers: ["L3", "L4"],
    osiBadge: "OSI L3 Packet (TLP) + L4 Segment / Stream",
    pcieLayer: "Transaction Layer (TLP Routing / Ordering / Split Transaction)",
    i2cCompare: [
      { dim: "事务模型", i2c: "阻塞式独占总线：发读请求后必须死等从机逐字节回完，期间总线被锁死", pcie: "Split Transaction（分离事务）：发完 MRd 立即释放总线干别的，完成包 CplD 稍后凭 Tag 异步回传" },
      { dim: "路由寻址", i2c: "单一的 7-bit/10-bit 从机地址", pcie: "三种路由：地址路由（Memory/IO）、ID 路由（Config/Completion 用 BDF）、隐式路由（Message/INTx）" },
      { dim: "写操作语义", i2c: "同步确认：主设备收到每字节 ACK 后才算写入到达从机", pcie: "Posted Write（发后即忘）：MWr 离开 CPU 写缓冲即视为完成，绝不回传 Completion，存在严格保序坑点！" },
      { dim: "单包上限", i2c: "协议无单帧硬上限，但受速度与软件超时限制", pcie: "受 MPS（Max Payload Size）与 MRRS（Max Read Request Size）严格切分，回包按 RCB 对齐" }
    ],
    chain: {
      osi: {
        summary: "事务层兼具网络层（路由）与传输层（端到端事务配对与保序）的双重职责，是驱动工程师最常打交道的协议核心。",
        points: [
          "<b>四大事务空间</b>：Memory（MMIO/DMA）、Configuration（枚举配置）、I/O（历史遗留）、Message（中断/错误/电源消息）。",
          "<b>Posted vs Non-Posted</b>：Memory Write 是 <b>Posted</b>（无需回包，极快但异步）；Memory Read / Config Rd/Wr 是 <b>Non-Posted</b>（必须等 Completion 回包，通过 <code>Requester ID + Tag</code> 精准配对）。",
          "<b>Producer-Consumer 保序铁律</b>：同一个虚拟通道内，<b>后续的 Non-Posted 读不能越过前面的 Posted 写</b>！利用这一硬件保序规则，对同一设备发起一次 MMIO 读操作，即可强制把前面所有在途的 Posted Write 全部“推”落到寄存器中（Read-back Flush）。"
        ]
      },
      spec: {
        summary: "TLP 格式、路由与保序规则是 PCIe Base Spec 第 2 章的灵魂。",
        refs: [
          "PCI_Express_Base_r3.0_10Nov10.pdf — §2.2 (TLP Header Format: 3DW/4DW, Fmt/Type, Length, Requester ID, Tag, Byte Enables)。",
          "PCI_Express_Base_r3.0_10Nov10.pdf — §2.4 (Transaction Ordering Table，表 2-34 定义 Posted 写与 Non-Posted 读的强制推刷关系)。",
          "ASIC-A 需求基线 REQ-FN-070：中断清除写操作后必须执行 PCIe 读回屏障，防止 Posted Write 未生效导致中断丢失或重入。"
        ]
      },
      uefi: {
        summary: "MPS（Max Payload Size）是整棵 PCIe 树全局协商的结果，由固件/内核在枚举后统一写入 DevCtl。",
        points: [
          "<b>短板木桶原则</b>：任意路径上发送的 TLP 负载绝不能超过路径中最小节点的 MPS，否则对端会直接报 <code>Malformed TLP</code> 致命错误！",
          "<b>为什么 vesta 04:00.0 能力 512B 实际只有 128B？</b> 第一，上游 Root Port 00:03.0 自身 DevCap 最大仅 256B（锁死了上限）；第二，固件与 Linux 默认安全策略（PCIE_BUS_DEFAULT）保守设为 128B 以保证热插拔兼容。"
        ]
      },
      driver: {
        summary: "写 PCIe 驱动最容易踩的隐蔽 Bug 就是忘记 Posted Write 是异步的！",
        code: `// 经典实战：ASIC-A REQ-FN-070 清中断防丢失（PCIe Read-back Flush）
irqreturn_t fpga_irq_handler(int irq, void *dev_id) {
    struct fpga_dev *f = dev_id;
    u32 sta = ioread32(f->base + REG_INT_STA);

    /* 1. 写 RW1C 清除中断源 —— 注意：这是 Posted Write！可能还在桥里排着队 */
    iowrite32(sta, f->base + REG_INT_STA);

    /* 2. 必须立刻读回同一设备寄存器！依据 PCIe 保序规则，
          Non-Posted Read 必须等待前面所有 Posted Write 落盘后才能返回 */
    (void)ioread32(f->base + REG_INT_STA);

    return IRQ_HANDLED;
}`
      },
      tools: {
        summary: "对比上下游设备的 DevCap 与 DevCtl，一眼看穿 TLP 参数协商链路。",
        commands: [
          { cmd: "lspci -vvv -s 04:00.0", desc: "观察 04:00.0：DevCap MPS=512B，但 DevCtl MPS=128B, MRRS=512B, RCB=128B" },
          { cmd: "lspci -vvv -s 00:03.0", desc: "溯源上游桥 00:03.0：DevCap MPS=256B, DevCtl MPS=128B" }
        ]
      },
      realworld: {
        vesta: "实机快照完美印证了“短板与策略双重约束”：FPGA 04:00.0 支持 512B Payload，但上游 Root Port 00:03.0 仅支持 256B，且系统最终统一生效为 128B；MRRS 保持 512B（允许一次读请求要 512B，对端拆成多个 128B CplD 回包）。",
        asica: "ASIC-A 目标配置同样声明 MPS=512B、RCB=128B；并在 REQ-FN-070 中将“清中断后 PCIe 读回屏障”写入硬性软硬件契约。"
      }
    },
    labId: "lab-m3",
    labTitle: "交互实验室：TLP 报文头组包工坊 & Posted Write 清中断陷阱演练",
    quiz: {
      question: "在 FPGA 中断服务程序（ISR）里执行完 iowrite32(clr, base + INT_CLR) 后，为什么规范 REQ-FN-070 要求立刻再执行一次 ioread32()？",
      options: [
        "因为 FPGA 的写寄存器每次必须写两遍才会生效",
        "因为 MMIO 写是 Posted Write（异步在途），读回触发 Non-Posted Read，利用 PCIe 保序规则强制把写操作推落到硬件后再退出 ISR",
        "因为 ARM64 CPU 不支持单独的写指令",
        "为了触发一次链路重训练"
      ],
      answer: 1,
      explanation: "完全掌握精髓！PCIe 事务保序表规定同一通道内 Read 不能超车前面的 Posted Write，一次 Read-back 就是最轻量、最可靠的硬件落盘屏障。"
    }
  },

  {
    id: "m4",
    code: "M4",
    title: "枚举、配置空间与 ECAM：从 PCI 到 PCIe 的演进与间接寻址表",
    shortTitle: "枚举、配置空间与 ECAM",
    subtitle: "为什么配置头既有固定区、又有两套链表、还跨 BAR 指向内存表？沿 PCI→PCIe 兼容演进史彻底看透配置空间！",
    osiLayers: ["L5", "L6"],
    osiBadge: "OSI L5 Session + L6 控制面自描述",
    pcieLayer: "Configuration Space (Type 0/1, Cap List, ECAM)",
    i2cCompare: [
      { dim: "设备发现", i2c: "无标准自发现机制：依赖硬件写死 7-bit 地址、Device Tree 手写拓扑或 i2cdetect 盲扫", pcie: "全自动 DFS 枚举：读 VendorID != 0xFFFF 即确认设备存在，通过标准头自动识别桥与端点" },
      { dim: "身份标识", i2c: "不同芯片可能撞地址（如 0x50 常见于 EEPROM 和光模块）", pcie: "全球唯一 BDF 拓扑坐标 + VID/DID/SubVID/SubID/ClassCode 标准化身份" },
      { dim: "能力扩展", i2c: "各厂商私有寄存器布局，完全无通用规范", pcie: "标准 Capability 链表（0x34 起点）+ 4KB Extended Capability 链表（0x100 起点）" },
      { dim: "访问方式", i2c: "通过 I2C 控制器发总线时序", pcie: "ECAM（Enhanced Configuration Access Mechanism）：整棵树所有配置空间直接平铺映射到 CPU 内存窗口" }
    ],
    chain: {
      osi: {
        summary: "配置空间看似“复杂、东一块西一块”，本质上是 30 年来「严格向后兼容 + 按需扩容」叠出来的三代地层！看懂演进动机，所有指针和表瞬间变得无比清晰。",
        points: [
          "<b>第 1 代：传统 PCI 固定头（0x00–0x3F，64 字节）</b>：最早放 VID/DID、Command/Status、Class、Header Type（0=Endpoint / 1=Bridge）、6 个 BAR 槽与 Subsys ID。早期 x86 靠慢速 I/O 端口 <code>0xCF8 / 0xCFC</code> 间接寻址，整个配置空间上限仅 256 字节。",
          "<b>第 2 代：PCI 2.2/3.0 引入「单向 Capability 链表」（0x40–0xFF）</b>：新功能（PM、MSI、MSI-X、PCIe Cap）层出不穷但 64B 已满！为避免写死偏移浪费空间，规范在 <code>0x34</code> 放了一个 <b>头指针（Cap Ptr）</b>，把可选能力串成单向链表：每节点头 2 字节固定是 <code>[CapID(8b), NextPtr(8b)]</code>，<code>NextPtr=0x00</code> 结束。",
          "<b>第 3 代：PCIe 1.0–3.0 扩容至 4 KiB + ECAM（0x100–0xFFF）</b>：256B 再次爆满！PCIe 保留前 256B 兼容老系统（把 PCIe 自身也作为 CapID=0x10 挂进 0x34 链），同时开辟 <b>0x100–0xFFF 扩展区</b>，建立第二条链表：起点固定 <code>0x100</code>，每节点头 4 字节为 <code>[ExtCapID(16b) | Ver(4b) | NextOffset(12b)]</code>。并废除 0xCF8 端口，改用 <b>ECAM 线性内存映射</b>：<code>PhysAddr = ECAM_Base + (Bus<<20) + (Dev<<15) + (Func<<12) + Reg</code>。",
          "<b>第 4 步：跨 BAR 的二级间接寻址 Table（MSI-X Table/PBA & BAR0 自描述表）</b>：当表项太大（如 MSI-X 最多 2048 项 × 16B = 32 KiB，4KB 配置空间根本塞不下！），配置空间只存 <b>总开关/掩码 + BIR（哪个 BAR）+ Offset（偏移）</b>，让软件跳进 <b>BAR 内存空间</b> 读写真正的 Vector Table（Addr/Data/Mask）与 PBA（挂起位）！中断触发时，EP 自己查 BAR 表并以 Bus Master 身份向 CPU 中断控制器门铃发一条 <code>MWr TLP</code>。"
        ]
      },
      spec: {
        summary: "0x00–0xFF 沿袭 PCI Local Bus 3.0，0x100–0xFFF 及 ECAM 由 PCIe Base 3.0 扩展，MSI-X 跨空间机制定义于 PCI 3.0 §6.8.2。",
        refs: [
          "PCI-Local-Bus-spec-Rev_30.pdf — §6.1 / §6.2 (Type 0/1 Configuration Space Header Layout, Command/Status, Capability List)。",
          "PCI-Local-Bus-spec-Rev_30.pdf — §6.8.2 (MSI-X Capability Structure；注：现代 16B 表项、Vector Control Bit0 Mask、MsgCtl Bit14 Function Mask 与独立 PBA 源自 PCI-SIG MSI-X ECN)。",
          "PCI_Express_Base_r3.0_10Nov10.pdf — §6.1.4 (MSI/MSI-X 边沿写事务与 PVM 说明)、§7.2.2 (ECAM)、§7.7.1 (Vector Control for MSI-X Table Entries: Bit 0 Mask Bit)、§7.8–7.9 (PCIe & Extended Capabilities)。",
          "ASIC-A 需求基线 REQ-IF-060（永久固定 DeviceID=0x0A01）与 REQ-IF-020（采用 MSI-X 替代 MSI 支持 85+ 路独立向量）。"
        ]
      },
      uefi: {
        summary: "UEFI 的 PciBusDxe（或 ARM64 固件）运行经典的 DFS（深度优先搜索）算法给全树编排总线号。",
        points: [
          "<b>步进分配</b>：从 Bus 0 出发，每遇到一个 Type 1 PCI-to-PCI Bridge（如 00:03.0），先把 Primary=0、Secondary=下一个可用总线号（如 4）、Subordinate 暂设 0xFF。",
          "<b>递归回填</b>：向下递归扫描 Bus 4（发现 04:00.0 Endpoint），确认下方没有更多桥后，回溯把 00:03.0 的 Subordinate 回填为 4。",
          "<b>移交 ECAM</b>：如 vesta <code>/proc/iomem</code> 所见，固件将 <code>0x40000000–0x4fffffff</code>（整整 256 MiB）划为 PCI ECAM 并通告 OS。"
        ]
      },
      driver: {
        summary: "Linux 内核在 drivers/pci/probe.c 中用 4 个递归函数完成了整棵树的枚举，在 drivers/pci/ecam.c 映射 ECAM，并用 include/uapi/linux/pci_regs.h 完整定义了所有配置空间偏移与位域（查偏移比翻 800 页 PDF 更快！）。",
        code: `/* 内核枚举核心调用链 (drivers/pci/probe.c + drivers/pci/ecam.c):
 * pci_ecam_create()           -> 映射 0x40000000-0x4fffffff (256MiB ECAM)
 *  └─ pci_scan_child_bus()    -> 遍历 Bus 上 0..31 号 Slot，遇桥递归下探
 *      └─ pci_scan_slot()     -> 先扫 Func 0；若 HeaderType[7]=1 再扫 Func 1..7
 *          └─ pci_scan_single_device() -> 读 0x00 VID!=0xFFFF 后 alloc pci_dev
 *              └─ pci_setup_device()   -> 读标准头、Class、调用 pci_read_bases()
 */
// vesta 04:00.0 的真实身份：1dee:4c11 (驱动只匹配二进制 ID，不看 pci.ids 名字！)
static const struct pci_device_id fpga_pci_ids[] = {
    { PCI_DEVICE_SUB(0x1dee, 0x4c11, 0x10ee, 0x0007) }, // vesta 实机
    { PCI_DEVICE_SUB(0x0000, 0x0a01, 0x10ee, 0x0007) }, // ASIC-A 目标
    { 0, }
};
MODULE_DEVICE_TABLE(pci, fpga_pci_ids);`
      },
      tools: {
        summary: "lspci -xxx 看前 256B 传统空间，lspci -xxxx 看完整 4KB PCIe 扩展空间，结合 /proc/iomem 验证 ECAM！",
        commands: [
          { cmd: "lspci -xxx -s 04:00.0", desc: "打印 04:00.0 传统 256B 配置空间 Hex（追踪 0x34 → 0x50 → 0x70）" },
          { cmd: "lspci -xxxx -s 02:00.0", desc: "打印 02:00.0 4KB 扩展配置空间（追踪 0x100→0x480 扩展链表 & 0xd0 MSI-X BIR+Offset！）" },
          { cmd: "lspci -xxxx -s 04:00.0", desc: "查看 04:00.0 扩展区 0x100 (01 00 02 00 = AER v2, Next=0x000)" },
          { cmd: "cat /proc/iomem", desc: "验证 40000000-4fffffff : PCI ECAM (256MiB) 物理映射" }
        ]
      },
      realworld: {
        vesta: "实机 04:00.0 在 lspci 中被打印成 'Biwin Storage Technology Co., Ltd. Device 4c11'，新手常以为认错了硬盘！其实是因为上一代 FPGA 借用了 0x1dee 作为 Vendor ID，撞上了公开 pci.ids 数据库里的 Biwin 公司，但内核驱动只按 VID/DID/Subsys 精准加载 daminglake_fpga_pci。此外它的 0x34 Cap Ptr 直接指向 0x50 (MSI) 再到 0x70 (PCIe Cap)。",
        asica: "ASIC-A 彻底解决 ID 乱象：REQ-IF-060 规定 VID=0x0000、DID=0x0A01 永久不变，不再随 FPGA 厂商（Xilinx/Pango/Anlogic）或机型改动，一切功能数量与拓扑差异全部通过只读 BAR0 自描述块（Magic=0x5a + 5 类功能表）动态上报给驱动。"
      }
    },
    labId: "lab-m4",
    labTitle: "交互实验室：PCI→PCIe 演进地层 · Capability 链表追踪 · MSI-X Config+BAR 寄存器级中断模拟器",
    quiz: {
      question: "为什么在 vesta 上执行 lspci 时，交换机管理 FPGA (04:00.0) 显示为 'Biwin Storage Technology Co., Ltd.'，却依然正确加载了 daminglake_fpga_pci 驱动？",
      options: [
        "因为该 FPGA 内部集成了一块 Biwin 固态硬盘",
        "因为 lspci 的英文名称只是用户态查 /usr/share/misc/pci.ids 字典翻译出来的；内核驱动只按二进制 VID/DID/Subsys 匹配",
        "因为 UEFI 固件修改了字符串",
        "因为 Linux 内核按设备名模糊匹配"
      ],
      answer: 1,
      explanation: "完全正确！这是驱动排障的高频经典场景：永远相信十六进制的 [VID:DID] 与 Subsystem ID，而不是 pci.ids 里的文本标签。"
    }
  },

  {
    id: "m5",
    code: "M5",
    title: "BAR 探测、MMIO 映射与寄存器契约",
    shortTitle: "BAR 探测与 MMIO 契约",
    subtitle: "向 BAR 写 0xFFFFFFFF 怎么算出 16 MiB？为什么绝不能对 FPGA 的 resource0 做盲目全量 hexdump？",
    osiLayers: ["L6", "L7"],
    osiBadge: "OSI L6 Encoded Data + L7 MMIO 契约",
    pcieLayer: "BAR Resource Allocation & MMIO Register Access",
    i2cCompare: [
      { dim: "寻址方式", i2c: "间接寻址：先发从机地址，再写寄存器偏移字节，再读写数据", pcie: "内存映射（MMIO）：BAR 把设备内部空间直接映射到 CPU 物理内存，单条 CPU 访存指令直接穿透为 TLP" },
      { dim: "窗口规模", i2c: "常见 256B ~ 64KB 寄存器页（需翻页切换 Page）", pcie: "单 BAR 轻松覆盖 4KB ~ 数十 GB（如 04:00.0 16MiB，02:00.0 64MiB）" },
      { dim: "读清风险", i2c: "同样存在读清寄存器，但访问慢且必须显式指定地址", pcie: "新手极易在 sysfs 直接 hexdump resource0，瞬间扫过整个 BAR 触发 RC（Read-Clear）状态寄存器清零！" }
    ],
    chain: {
      osi: {
        summary: "BAR（Base Address Register）架起了“CPU 物理地址空间 ↔ PCIe 总线地址 ↔ FPGA 内部寄存器偏移”的翻译桥梁；而在开启 MMU 的现代 OS 中，CPU 访问 BAR 之前必须先完成「物理地址 → 虚拟地址」的页表映射！",
        points: [
          "<b>铁律：BAR 是物理地址，CPU 访问前必须先经 MMU Map 成虚拟地址！</b>BAR0 中写入的 <code>0x5e000000</code> 是 <b>CPU 物理地址（Physical Address）</b>。现代 Linux 内核与 CPU（x86/ARM64）均开启了 <b>MMU（内存管理单元）</b>，运行在 CPU 上的驱动代码发出的所有指针都是虚拟地址——若直接解引用物理地址 <code>*(u32 *)0x5e000000</code> 会立刻触发 Page Fault / Kernel Oops！因此必须先由内核调用 <code>pcim_iomap_regions()</code> / <code>ioremap()</code> 建立页表映射（且标记为 <b>Non-Cacheable / Device Memory</b>，防止 CPU 缓存陈旧寄存器值），再读写返回的虚拟地址 <code>void __iomem *</code>。",
          "<b>为什么用户态 <code>busybox devmem 0x5e000008 32</code> 能直接输物理地址？</b>它并未绕过 MMU！<code>devmem</code> 内部实际上是 <code>open(\"/dev/mem\", O_RDWR | O_SYNC)</code> + <code>mmap()</code>，请求内核临时把物理页 <code>0x5e000000</code> 映射到该进程的用户态虚拟地址（<code>O_SYNC</code> 关闭缓存），读完再 <code>munmap()</code>。本质上依然遵循“先映射虚拟地址、再访问”的 MMU 铁律！",
          "<b>BAR 探测三步法</b>：固件先关闭设备解码 → 向 BAR 写全 1（<code>0xFFFFFFFF</code>）→ 读回硬件掩码（低位不可写位自动返 0，例如 16 MiB 返回 <code>0xFF000000</code>）→ 屏蔽低 4 位属性位后取反加 1 即得大小！",
          "<b>32-bit vs 64-bit BAR & 寄存器契约（PRIN-07）</b>：Bit[2:1]=00 为 32-bit（占 1 槽，如 04:00.0 BAR0）；Bit[2:1]=10 为 64-bit（占 2 槽，如 02:00.0 BAR0+BAR1）。寄存器语义严格区分 <code>RO</code> / <code>RW</code> / <code>RW1C</code> / <code>RC</code>（读即清零，严禁盲目全量 dump）。"
        ]
      },
      spec: {
        summary: "BAR 探测算法与自然对齐规则定义在 PCI Local Bus 3.0，内存属性与预取规则在 PCIe Base 3.0 延续。",
        refs: [
          "PCI-Local-Bus-spec-Rev_30.pdf — §6.2.5.1 (Address Maps / Base Address Registers 探测流程与低 4 位编码)。",
          "ASIC-A 需求基线 REQ-IF-010（BAR0 连续地址段规划与实例步长统一）与 PRIN-07（RO/RW/RC/RW1C 语义铁律）。",
          "ASIC-A Excel《FPGA REG目录》：BAR0 16MiB 划分 0x0000 版本/自描述、0x1000 MDIO、0x3000 光模块、0x4000 85路 I2C。"
        ]
      },
      uefi: {
        summary: "固件在 DFS 枚举完拓扑后，自底向上汇总每个子树的 BAR 需求，再自顶向下切分分配不重叠的物理地址段。",
        points: [
          "<b>自然对齐铁律</b>：16 MiB 的 BAR 必须对齐到 16 MiB 边界（如 <code>0x5e000000</code>），64 MiB 对齐到 64 MiB（如 <code>0x58000000</code>）。",
          "<b>桥窗口编程</b>：固件同步把 <code>5e000000-5effffff</code> 写入上游桥 00:03.0 的 Memory Base/Limit 寄存器，桥才会把落入该区间的 CPU 访存转发给 Bus 4！",
          "<b>最后开闸</b>：地址填完后，置位 04:00.0 Command 寄存器 Bit 1（<code>Mem+</code>）使能 MMIO 解码。"
        ]
      },
      driver: {
        summary: "内核在 drivers/pci/probe.c: pci_read_bases() 中探测 BAR 大小，在 drivers/pci/setup-bus.c: pci_bus_assign_resources() 分配不冲突物理地址（如把 vesta 04:00.0 从 0x5d 改配至 0x5e）；驱动必须经 pcim_iomap_regions() 走 MMU 映射成虚拟地址才能访问！",
        code: `/* 内核 BAR 探测与分配源码锚点：
 * - drivers/pci/probe.c:     __pci_read_base() / pci_read_bases()  (写 0xFFFFFFFF 算大小)
 * - drivers/pci/setup-bus.c: pci_bus_assign_resources()            (全树窗口对齐分配)
 */
// 1. 使能设备并获取 BAR0 物理基址 (例如 phys = 0x5e000000, len = 16 MiB)
err = pcim_enable_device(pdev);
resource_size_t bar0_phys = pci_resource_start(pdev, 0);

// 2. 关键一步：通过 MMU 页表将物理地址 map 成非缓存内核虚拟地址 (Device Memory)
//    ❌ 错误示范：u32 v = *(volatile u32 *)0x5e000000; -> 立刻触发 MMU Page Fault / Oops!
err = pcim_iomap_regions(pdev, BIT(0), "asic_a_fpga");
void __iomem *bar0_virt = pcim_iomap_table(pdev)[0]; // 例: 0xffff800012000000

// 3. 通过虚拟地址 + 偏移安全访问寄存器（自动带内存屏障，穿透为 PCIe MRd TLP）
//    ASIC-A 0x0000: [31:24]=Magic(0x5a), [23:0]=FPGA版本号
u32 reg0 = ioread32(bar0_virt + 0x0000);
u8 magic = (reg0 >> 24) & 0xFF;
if (magic != 0x5a) return -ENODEV;`
      },
      tools: {
        summary: "用 /proc/iomem 查清 BAR0 物理基址，再用 busybox devmem 精准单点验证纯 RO 寄存器（内部自动经 /dev/mem + mmap 完成 MMU 映射）。",
        commands: [
          { cmd: "busybox devmem 0x5e000008 32", desc: "实机验证：直接读取 BAR0+0x0008 (RO 编译日期) → 返回 0x20251209 (2025.12.9)！" },
          { cmd: "busybox devmem 0x5e000000 32", desc: "实机验证：直接读取 BAR0+0x0000 (RO 版本/加载状态) → 返回 0x02000004" },
          { cmd: "cat /proc/iomem", desc: "核对 04:00.0 BAR0 物理区间 5e000000-5effffff 及 15 路 I2C (0x20 步长) 切片" },
          { cmd: "hexdump /sys/bus/pci/devices/0000:04:00.0/resource0", desc: "⚠ 演练高危红线：盲目全量裸读 resource0 会误触 RC 读清寄存器！" }
        ]
      },
      realworld: {
        vesta: "在 vesta 上实测交叉验证完美闭环：① `/proc/iomem` 显示 04:00.0 BAR0 物理基址为 `0x5e000000`（16 MiB）；② 执行 `sudo busybox devmem 0x5e000008 32` 直接读回 `0x20251209`，与驱动只读节点 `version_date=2025.12.9` 一字不差！③ `0x5e000000` 读回 `0x02000004`，`0x5e000004` 读回 `0x18091701`。同时可对比 02:00.0 的 64-bit BAR0 (64 MiB) + 32-bit BAR2 (16 KiB)。",
        asica: "ASIC-A 沿用 32-bit 16MiB BAR0，但做了面向未来十年的地址规划（REQ-IF-010）：0x0000 (`[31:24]` 为 `Magic=0x5a`，`[23:0]` 为版本号)、0x0400 SPI 升级、0x1000 MDIO、0x3000 光模块、0x4000 85 路 I2C；调试时仅允许用 `devmem` 单点读取已知 RO 寄存器，严禁扫描 RC 区域。"
      }
    },
    labId: "lab-m5",
    labTitle: "交互实验室：BAR 0xFFFFFFFF 探测模拟器 & BAR0 16MiB 切片图谱",
    quiz: {
      question: "在 vesta 上观测 02:00.0 时，为什么 lspci 显示完 Region 0 (64-bit, 64M) 后，下一个 BAR 直接是 Region 2 而不是 Region 1？",
      options: [
        "Region 1 被内核隐藏了",
        "因为 64-bit BAR 占用相邻两个 32 位寄存器槽位（BAR0 存低 32 位，BAR1 存高 32 位），下一个独立 BAR 只能从 BAR2 开始",
        "因为 PCIe 规范规定所有奇数 BAR 不可用",
        "因为 64 MiB 超过了单个 Region 的最大限制"
      ],
      answer: 1,
      explanation: "完全正确！每个 BAR 配置槽位宽 32 bit，当低 4 位声明为 64-bit（Bit[2:1]=10）时，硬件会自动合并 BAR[n] 与 BAR[n+1] 组成 64 位基址。"
    }
  },

  {
    id: "m6",
    code: "M6",
    title: "中断演进（INTx → MSI → MSI-X）与 DMA 基础：破解“11.55 亿次中断风暴”",
    shortTitle: "中断演进与风暴破解",
    subtitle: "把中断变成一条标准 Memory Write TLP！直击 vesta 真实 11.55 亿次 Ocores MSI 中断案例，看懂为何 ASIC-A 全面转向 MSI-X。",
    osiLayers: ["L3", "L4", "L7"],
    osiBadge: "异步事件通知 & DMA 传输",
    pcieLayer: "INTx Virtual Wire / MSI / MSI-X / Bus Master DMA",
    i2cCompare: [
      { dim: "中断通路", i2c: "协议本身无带内中断，外设必须额外拉一根物理 GPIO IRQ 线连到 CPU/CPLD", pcie: "完全带内化：MSI/MSI-X 本质上是设备向 CPU 中断控制器地址发一条 32-bit Memory Write TLP！" },
      { dim: "向量与并发", i2c: "多个外设常共享一根 GPIO 线，进中断后须逐个 I2C 轮询查是谁触发的", pcie: "MSI 最多 32 向量（共享同一地址、连续数据）；MSI-X 独立表项高达 2048 向量，每路可绑定不同 CPU 核！" },
      { dim: "数据搬运", i2c: "CPU 逐字节控制/轮询读写寄存器（PIO 模式）", pcie: "开启 BusMaster+ 后，设备可主动发起 MRd/MWr TLP 直接读写主存（DMA），解放 CPU" }
    ],
    chain: {
      osi: {
        summary: "中断是设备反向主动通知 CPU 的异步通道；当高并发遇上“逐字节中断”，中断本身就会成为系统性能杀手。",
        points: [
          "<b>INTx（虚拟线）</b>：PCIe 不再走物理 INTA#–INTD# 引脚，改用 <code>Assert_INTx / Deassert_INTx</code> Message TLP 模拟，仍存在共享冲突与电平延迟，现代驱动应置 <code>DisINTx+</code> 禁用。",
          "<b>MSI（32 向量天花板）</b>：配置空间仅存 1 个目标地址 + 1 个基址数据，通过改写低 5 bit 区分最多 32 路，无法为每路独立指定不同 CPU 核或单路精准屏蔽（vesta 04:00.0 Maskable-）。",
          "<b>MSI-X（2048 独立表项 + 两级免打扰屏蔽）</b>：将 16B/项的 Vector Table 与 PBA 搬到设备 BAR 内存空间，每路拥有独立 64-bit MsgAddr、32-bit MsgData 与 <code>Vector Control[0] Mask Bit</code>（单路静音，复位=1），并配合配置空间 <code>MsgCtl[14] Function Mask</code>（全设备一键总静音，不覆盖各路 Mask）+ <code>PBA</code> 挂起补发机制，做到“静音不丢包”，完美匹配 ASIC-A 85 路 I2C 与多核亲和性分发！"
        ]
      },
      spec: {
        summary: "MSI 定义在 PCI 3.0 §6.8，MSI-X 定义在 PCI 3.0 §6.8.2 及 PCIe Base 3.0 §6.1。",
        refs: [
          "PCI-Local-Bus-spec-Rev_30.pdf — §6.8.1 (MSI Capability) & §6.8.2 (MSI-X Table & PBA Structure)。",
          "PCI_Express_Base_r3.0_10Nov10.pdf — §6.1 (Interrupt Support: INTx Emulation, MSI, MSI-X, PVM) & §7.7.1 (Vector Control for MSI-X Table Entries: Bit 0 Mask Bit)。",
          "ASIC-A 需求基线 REQ-IF-020（采用 MSI-X 支持多路独立中断）与 REQ-FN-011 / REQ-FN-040（I2C 帧模式/DMA 解决 Ocores 中断风暴）。"
        ]
      },
      uefi: {
        summary: "固件与硬件平台（如 ARM64 GICv3 ITS 或 x86 IOAPIC/LAPIC）负责把设备发起的 MSI Memory Write 翻译成 CPU IRQ。",
        points: [
          "<b>GIC ITS 魔法地址</b>：在飞腾 ARM64 平台上，不同代 SoC 的 GICv3 ITS 门铃寄存器 <code>GITS_TRANSLATER</code> 物理地址不同——<b>ASIC-A (FT D3000)</b> <code>07:00.0</code> MSI-X Table (<code>0x5e800000</code>) 实测写入 <code>0x36850040</code>；<b>vesta (FT D2000)</b> <code>04:00.0</code> MSI Capability 写入 <code>0x29a30040</code>！",
          "<b>Bus Master 权限</b>：设备发 MSI/MSI-X（本质是 MWr TLP）和发起 DMA 一样，前提都是 Command 寄存器必须开启 <code>BusMaster+</code>（Bit 2）。"
        ]
      },
      driver: {
        summary: "Linux 提供统一的 pci_alloc_irq_vectors API，优先申请 MSI-X 并可平滑降级。",
        code: `// 现代 Linux PCIe 驱动申请 MSI-X（支持 85+ 向量）的标准范式
pci_set_master(pdev); // 必须开启 BusMaster，否则设备无法发 MSI-X TLP 或 DMA！
int nvecs = pci_alloc_irq_vectors(pdev, 1, 128, PCI_IRQ_MSIX | PCI_IRQ_MSI);
if (nvecs < 0) return nvecs;

for (int i = 0; i < nvecs; i++) {
    int irq = pci_irq_vector(pdev, i);
    request_irq(irq, fpga_channel_isr, 0, chan_name[i], &fpga->ch[i]);
}`
      },
      tools: {
        summary: "/proc/interrupts 是揪出“中断风暴”与评估多核负载均衡的照妖镜。",
        commands: [
          { cmd: "cat /proc/interrupts", desc: "直击 vesta 震撼数据：单路 dml_fpga_ocores_dev 中断高达 11.55 亿次！" },
          { cmd: "lspci -vvv -s 04:00.0", desc: "核对 [50] MSI: Enable+ Count=32/32 Maskable- 64bit+ Address=0x29a30040" },
          { cmd: "lspci -vvv -s 02:00.0", desc: "同机对比 [d0] MSI-X: Count=8, Vector table BAR=0 offset=0x2000" }
        ]
      },
      realworld: {
        vesta: "实机快照显示 04:00.0 跑在 MSI 32/32 满配模式（IRQ 50–81），其中 IRQ 58（单路 Ocores I2C）在 CPU7 上累计触发高达 1,155,463,639 次（11.55 亿次！），IRQ 56 达 5.51 亿次！根因是老一代 Ocores I2C 控制器采用“逐字节/逐位命令”模式，每传 1 个字节就触发 1 次 PCIe MSI 中断，高频光模块轮询直接引爆中断风暴。",
        asica: "ASIC-A 双管齐下彻底根治：① 中断升级为 MSI-X，并在 FT D3000 实机 07:00.0 (0000:0a01，驱动 daminglake_fpga_pci / daminglake_asic_a_core) 上实测验证：[b0] MSI-X: Enable+ Count=417 Masked-（Table Size=0x1A0）、BAR0=0x5e000000、Vector Table=0x5e800000 (devmem 0x5e800000..80 均读出 FT D3000 GIC ITS 门铃 0x36850040)、PBA=0x5e900000 (devmem 0x00000000)——直接终结了 Excel v0.2 草案中 0x80_0000 vs 0x100000 的口径分歧；② I2C 硬件演进为单帧/多帧/DMA 模式，把“每字节一次中断”降为“整帧完成一次中断”。"
      }
    },
    labId: "lab-m6",
    labTitle: "交互实验室：MSI vs MSI-X 中断风暴对比 & MSI-X 表项编辑器",
    quiz: {
      question: "为什么 ASIC-A 扩展到 85 路 I2C 后，不能继续沿用 vesta 04:00.0 现有的 MSI 中断方案？",
      options: [
        "因为 Linux 内核已经删除了 MSI 支持",
        "因为 MSI 协议上限最多仅 32 个向量，无法为 85 路 I2C 及其他模块分配独立向量，且不支持每向量独立地址路由与精细屏蔽",
        "因为 MSI 只能工作在 32-bit 系统上",
        "因为 MSI 不能通过 PCIe Gen2 x1 发送"
      ],
      answer: 1,
      explanation: "一针见血！MSI 的 Multi Message Capable 字段最大编码仅支持 2^5 = 32 个向量；而 MSI-X 支持多达 2048 个独立向量，天然契合 85 路 I2C 的并发隔离与多核亲和调度。"
    }
  },

  {
    id: "m7",
    code: "M7",
    title: "可靠性工程：AER 错误诊断、复位域边界与双镜像重载",
    shortTitle: "AER 排障与复位域边界",
    subtitle: "生产环境 PCIe 报错怎么逐层定位？为什么 FPGA 在线升级绝对不能在运行期直接重加载热切？",
    osiLayers: ["L1", "L2", "L3", "L7"],
    osiBadge: "跨层故障管理与生命周期",
    pcieLayer: "AER (CE/UCE) & Reset Domains (PERST# / Hot Reset / FLR / Soft Reset)",
    i2cCompare: [
      { dim: "典型故障", i2c: "某从机异常拉死 SDA 导致总线挂死", pcie: "分为可纠正错误（CE：BadTLP/BadDLLP）与不可纠正错误（UCE：CmpltTO/MalfTLP/UnsupReq）" },
      { dim: "故障定位", i2c: "无标准错误日志，常靠示波器/逻辑分析仪抓波形", pcie: "AER 扩展能力硬件自动锁存错误源与 16 字节 HeaderLog（记录惹祸的 TLP 报文头！）" },
      { dim: "恢复粒度", i2c: "主机发 9 个 SCL 时钟脉冲解锁，或切电源", pcie: "严格分级复位域：单模块软复位 → FLR → Secondary Bus Hot Reset → 整机 PERST# 冷复位" }
    ],
    chain: {
      osi: {
        summary: "可靠性工程的核心不是“永不出错”，而是“出错时最小爆炸半径隔离 + 可观测根因现场 + 安全无损恢复”。",
        points: [
          "<b>AER 三级分类</b>：① <b>Correctable (CE)</b>：硬件自愈（如 L2 重传），仅统计预警；② <b>Uncorrectable Non-Fatal</b>：单笔事务受损但链路健在（如 Completion Timeout）；③ <b>Uncorrectable Fatal</b>：链路不可信（如 DLP / RxOF / Malformed TLP），需触发链路复位恢复。",
          "<b>复位域四层边界</b>：从影响最小到最大依次为：<b>模块级局部软复位</b>（如仅复位 1 路卡死的 I2C，不影响 PCIe 和其他 84 路）→ <b>FLR</b>（仅复位该 Function 逻辑，04:00.0 当前 FLReset- 不支持）→ <b>Hot Reset</b>（上游桥置 Secondary Bus Reset，整条下游链路重建，BAR 丢失！）→ <b>Conventional Cold Reset (PERST#)</b>。",
          "<b>FPGA 双镜像升级红线</b>：如果运行期直接触发 FPGA 重加载 SRAM，PCIe IP 硬核瞬间掉电失联，会引发上游 Root Port 报 Surprise Link Down / Fatal Error 甚至导致 CPU 机器检查异常（MCA/SError）！"
        ]
      },
      spec: {
        summary: "AER 与复位边界分别由 Base Spec 第 6 章与 CEM 规范严格约束。",
        refs: [
          "PCI_Express_Base_r3.0_10Nov10.pdf — §6.2 (Error Signaling & AER)、§6.6 (Reset Mechanisms: Cold/Warm/Hot/FLR)。",
          "PCI_Express_CEM_r3.0.pdf — §2.2 (PERST# 复位时序与电源稳定要求)。",
          "ASIC-A 需求基线 REQ-FN-081 / REQ-FN-082 / REQ-FN-083：明确整机硬件复位同步恢复、模块级局部软复位（I2C/MDC 互不干扰）与双镜像 SPI 升级边界（Golden/Working 分区，写入 Flash 后待下一次整机复位生效）。"
        ]
      },
      uefi: {
        summary: "固件决定 AER 错误处理权归属（Firmware-First vs OS-Native），并掌控 FPGA 双镜像上电加载结果。",
        points: [
          "<b>ACPI _OSC 协商</b>：内核启动时通过 _OSC 向固件申请 PCIe Native AER 控制权，获批后由 Linux <code>aerdriver</code> 接管故障恢复。",
          "<b>双镜像自愈（Golden / Working）</b>：FPGA 上电优先加载 Working 镜像（如 vesta <code>sram_load_loc=2</code>），若校验失败由硬件自动回退 Golden 镜像保底启动，确保管理平面永不变砖。"
        ]
      },
      driver: {
        summary: "驱动需注册 pci_error_handlers 响应 AER 恢复流程，并在执行任何软/硬复位前保护配置空间上下文。",
        code: `static const struct pci_error_handlers fpga_err_handler = {
    .error_detected = fpga_io_error_detected, // 暂停业务访问
    .slot_reset     = fpga_slot_reset,        // 链路复位后恢复配置与 BAR
    .resume         = fpga_resume,            // 重新使能中断并恢复业务
};
// 关键原则：单路 I2C 卡死只写 FPGA BAR0 局部软复位位，绝不动 PCIe 复位！`
      },
      tools: {
        summary: "通过 AER HeaderLog 和只读版本/加载位置节点，快速确认故障层级与当前镜像状态。",
        commands: [
          { cmd: "lspci -vvv -s 04:00.0", desc: "检查 [100 v2] AER (UESta/UESvrt/CESta/HeaderLog) 及 FLReset- 标志" },
          { cmd: "cat /sys/bus/platform/devices/dml_fpga_misc_dev.0/version", desc: "读取 FPGA 运行版本与 sram_load_loc (2=Working 镜像)" }
        ]
      },
      realworld: {
        vesta: "vesta 04:00.0 具备完整 [100 v2] AER 能力且当前全零健康；值得注意的是 DevCap 中显示 `FLReset-`（该代 FPGA IP 未实现 PCIe FLR），因此局部故障恢复完全依赖 FPGA 内部 MISC 复位寄存器（如 `mdio_reset`、`bmc_i2c_slave_reset` 等）。其 `sram_load_loc=2` 表明当前安全运行在 Working 镜像，`version=3.0.4`，`fpga_vendor=7`（Pango Logos2）。",
        asica: "ASIC-A 将复位域治理标准化（REQ-FN-081..083）：提供按通道独立的 I2C/MDC 软复位位，确保某光模块拉死单路 I2C 时可毫秒级局部自愈而不冲击 PCIe 链路；SPI 在线升级仅烧写非活动分区，配合整机复位无缝切换，杜绝带电重配踩断 PCIe 链路的风险。"
      }
    },
    labId: "lab-m7",
    labTitle: "交互实验室：复位域影响范围矩阵 & AER 故障诊断树",
    quiz: {
      question: "当交换机第 12 号光模块的 I2C 总线被异常模块拉死时，驱动最合理的硬件恢复动作是什么？",
      options: [
        "立刻对 04:00.0 触发 PCIe Secondary Bus Hot Reset",
        "通过 FPGA BAR0 中的局部软复位寄存器仅复位第 12 路 I2C 控制器（必要时发 9-clock 解锁），保持 PCIe 链路和其他 84 路 I2C 零感知",
        "立刻触发 FPGA SRAM 在线热重加载",
        "直接重启整台交换机 CPU"
      ],
      answer: 1,
      explanation: "满分架构思维！最小爆炸半径原则：局部故障就地消化，绝不把 I2C 层的局部卡死升级为 PCIe 链路级甚至整机级事故。"
    }
  },

  {
    id: "m8",
    code: "M8",
    title: "系统架构与端到端实战：单 Endpoint + MFD 驱动拆分与脱机排障",
    shortTitle: "驱动架构实战与排障通关",
    subtitle: "终极闭环！为什么 ASIC-A 放弃原生 PCIe Multi-Function？完整追踪一条 i2cget 命令如何穿过 Linux → PCIe → FPGA → I2C 总线！",
    osiLayers: ["L7", "L6", "L5", "L4", "L3", "L2", "L1"],
    osiBadge: "全栈实战 · PCIe 承载 I2C 纵向合体",
    pcieLayer: "Single Endpoint + Linux MFD (platform_device) Architecture",
    i2cCompare: [
      { dim: "纵向融合", i2c: "被管外设总线：承载光模块 DOM 温度、电源、风扇、传感器读写", pcie: "宿主高速骨干：以统一 16MiB BAR0 + MSI-X 将 85 路 I2C 与 MDIO/升级/光模块在位汇聚到 CPU" },
      { dim: "多实例扩展", i2c: "传统做法靠 I2C Mux 级联（串行锁死、巡检极慢）", pcie: "FPGA 并行拉出 85 路独立 I2C Master，通过 Linux MFD 虚拟成 85 个独立 platform_device 并发调度！" },
      { dim: "硬件解耦", i2c: "每路设备直接对接标准 Linux i2c-core，用户态 i2c-tools 无缝复用", pcie: "PCI 父驱动独占硬件枚举、BAR0 与 MSI-X 分配，子驱动零 PCIe 代码，实现高度模块化复用" }
    ],
    chain: {
      osi: {
        summary: "这一章把前 7 章的每一层全部串成一根活的端到端数据链路：上层业务发出的 I2C 读请求，会作为载荷封装进 PCIe TLP 穿行 L3→L2→L1，再在 FPGA 内还原成物理 I2C 波形！",
        points: [
          "<b>为什么放弃原生 PCIe Multi-Function / ARI？</b>：① 传统 Multi-Function 最多 8 个 Function，远不够 85 路 I2C + 4 类外设；② 开启 ARI/SR-IOV 会大幅推高 FPGA 逻辑资源、配置空间开销与 UEFI BAR 碎片复杂度；③ 每次增减 I2C 路数都要改 PCIe IP 核硬配置，违背平台化目标！",
          "<b>单 Endpoint + MFD（Multi-Function Device）黄金范式</b>：硬件永远只暴露 1 个 PCIe Endpoint（0000:0A01）和 1 块 16MiB BAR0；Linux PCI 父驱动读取 BAR0 自描述表（Magic=0x5a + 五类功能数量），动态切分出数十个虚拟 <code>platform_device</code>（带各自 MMIO 偏移切片与独立 IRQ 号），交给独立子驱动接管！",
          "<b>Add-only 演进铁律</b>：从 15 路（vesta）扩展到 85 路（ASIC-A）甚至未来 128 路，父驱动完全基于自描述数量循环创建子设备，真正实现“硬件扩容、驱动代码零修改”。"
        ]
      },
      spec: {
        summary: "理解标准 Multi-Function 边界与 ASIC-A 平台架构规范之间的工程权衡。",
        refs: [
          "PCI_Express_Base_r3.0_10Nov10.pdf — §7.5.1.1 (Multi-Function Device 8-Function 上限) & §6.13 (ARI 256-Function 扩展前提)。",
          "ASIC-A 需求基线 2.6 / REQ-FN-100 / REQ-NF-060：明确单 Endpoint + 虚拟 platform_device 拆分模型与五类标准功能单元。",
          "ASIC-A 需求基线版本治理：Magic=0x5a + REG-Vx.y 两级联动 + Add-only 向下兼容铁律。"
        ]
      },
      uefi: {
        summary: "对 UEFI 固件而言，单 Endpoint 方案极其清爽：只需发现 1 个设备、分配 1 块连续 16MiB BAR0，彻底免除数十个 Function 的枚举耗时与地址碎片。",
        points: [
          "<b>极速枚举</b>：无论 FPGA 内部扩展了 15 路还是 85 路 I2C，UEFI 枚举开销完全恒定（1 个 Type 0 Endpoint）。",
          "<b>统一窗口</b>：上游桥 00:03.0 只需开启一块 16MiB 连续 Memory 窗口即可覆盖全部内部外设。"
        ]
      },
      driver: {
        summary: "一套父驱动 + 五类标准子驱动的清晰解耦，正是工业级交换机 Linux BSP 的典范架构。",
        code: `// 父驱动 (daminglake_fpga_core / asic_a_core) 动态拆分 MFD 子设备核心逻辑
int fpga_probe(struct pci_dev *pdev, const struct pci_device_id *id) {
    u32 i2c_cnt = read_bar0_i2c_count(bar0); // vesta=15, ASIC-A=85 (0x55)
    for (int i = 0; i < i2c_cnt; i++) {
        cells[i].name          = "dml_fpga_ocores_dev";
        cells[i].id            = i + base_id;
        cells[i].resources     = &i2c_res[i]; // BAR0 + 0x4000 + i * stride + 独立 IRQ
        cells[i].num_resources = 2;
    }
    // 同步注册 mdio / fwupgrade / misc / sff_mgmt 虚拟子设备
    return mfd_add_devices(&pdev->dev, 0, cells, total, &pdev->resource[0], 0, NULL);
}`
      },
      tools: {
        summary: "通过 sysfs 设备树和 lsmod 模块清单，现场验证父子驱动拆分关系。",
        commands: [
          { cmd: "ls /sys/bus/pci/devices/0000:04:00.0", desc: "亲眼看见挂在 04:00.0 下的 15 个 dml_fpga_ocores_dev + mdio + sff_mgmt 子设备！" },
          { cmd: "lsmod", desc: "查看 6 个协作内核模块（core + ocores + mdio + misc + fwupgrade + sff_mgmt）" },
          { cmd: "cat /proc/iomem", desc: "回看每个虚拟子设备在 0x5e000000 BAR0 中精准切出的 MMIO 领地" }
        ]
      },
      realworld: {
        vesta: "vesta 实机上已完整运行着这套单 Endpoint + MFD 架构：`daminglake_fpga_core`（PCI 驱动 `daminglake_fpga_pci`）独占 04:00.0，并在 `/sys/bus/pci/devices/0000:04:00.0/` 下派生出 `dml_fpga_ocores_dev.4..18`（15 路 I2C）、`dml_fpga_mdio_dev.0`、`dml_sff_mgmt_dev.0`、`dml_fpga_misc_dev.0`、`dml_fpga_fw_dev.0` 五类虚拟平台设备，由 5 个独立子模块各司其职。",
        asica: "ASIC-A 将这一架构彻底平台化与标准化：固定 ID 0000:0A01 + BAR0 Magic=0x5a 自描述发现 + 85 路 I2C 扩容 + MSI-X 独立向量 + 帧/DMA 模式，一套驱动无缝通吃未来多代交换机机型。"
      }
    },
    labId: "lab-m8",
    labTitle: "交互实验室：跨总线全链路动图（PCIe 承载 I2C）& 脱机排障通关",
    quiz: {
      question: "ASIC-A 为什么选择“单 PCIe Endpoint + Linux MFD 虚拟 platform_device”架构，而不是为 85 路 I2C 分别做原生 PCIe Multi-Function？",
      options: [
        "因为 Linux 内核不支持 PCIe Multi-Function 设备",
        "原生 Multi-Function 仅限 8 个 Function（ARI 硬件/固件开销大），而单 Endpoint + BAR0 自描述 + MFD 能以极低 FPGA 成本与 1 块 16MiB BAR0 灵活扩展 85+ 路外设且驱动解耦",
        "因为 Multi-Function 设备无法使用 MSI-X",
        "因为 I2C 控制器只能挂载在 USB 总线上"
      ],
      answer: 1,
      explanation: "恭喜通关！你已经从底层差分信号、链路流控、TLP 保序、枚举配置、BAR 映射、MSI-X 中断、AER 复位一直打通到了系统架构设计层！"
    }
  },

  {
    id: "m9",
    code: "M9",
    title: "场景实战手册 & 排障演练：16 大一线高频问题速查与演练场",
    shortTitle: "场景实战手册与排障演练",
    subtitle: "从「怎么查 VID/带宽/特性/BAR/拓扑」到「CE 报错、BAR 读全 F、ASPM 关闭、内核 Debug 开关与 setpci 原理演练」——驱动工程师的随身排障宝典！",
    osiLayers: ["L7", "L6", "L5", "L4", "L3", "L2", "L1"],
    osiBadge: "全栈实战 · 16 场景速查 × 3 剧本演练",
    pcieLayer: "Field Troubleshooting Cookbook & Safe Drill Arena",
    i2cCompare: [
      { dim: "排障思维", i2c: "遇到不通时多靠 i2cdetect + 示波器看 SCL/SDA 波形", pcie: "分层排障铁律：先判 L1/L2 (LnkSta/AER) → 再查配置与窗口 (Command/Bridge) → 再用 devmem 单点切分软硬件 → 最后看驱动日志 (dyndbg/dmesg)" },
      { dim: "安全红线", i2c: "误读部分状态寄存器同样会清状态，误写可能改变芯片模式", pcie: "绝不对生产设备盲目 dump resource0 (防 RC 读清)，绝不直接盲写 Config Space / BAR / 热重配 FPGA；变更类操作先只读、再算掩码、先在沙箱演练！" }
    ],
    chain: {
      osi: {
        summary: "把 M0–M8 的全部理论压缩为一线排障「四层定位法」：任何 PCIe 现场问题，1 分钟内必能锁定到具体 OSI 层！",
        points: [
          "<b>查 L1/L2（链路与误码）</b>：看 <code>LnkSta</code>（速率/宽度是否 downgraded）与 <code>aer_dev_correctable</code>（RxErr / BadDLLP / Rollover）。",
          "<b>查 L3/L4（事务与保序）</b>：看 <code>DevCtl</code>（MPS/MRRS）、AER <code>UESta</code>（CmpltTO / MalfTLP / UnsupReq）与 ISR 读回屏障。",
          "<b>查 L5/L6（拓扑、配置与 MMU）</b>：看 <code>lspci -tv</code>、<code>Command Mem+/BusMaster+</code>、桥 <code>Memory behind bridge</code> 与驱动 <code>ioremap</code>。",
          "<b>查 L7（驱动与内核日志）</b>：看 <code>dmesg</code>、<code>modalias</code>、<code>/proc/cmdline</code>（<code>pcie_aspm=off</code> / <code>blacklist</code>）与 <code>dynamic_debug</code>。"
        ]
      },
      spec: {
        summary: "所有排障动作都严格锚定协议规范与工程安全基线，不凭经验乱猜。",
        refs: [
          "PCI_Express_Base_r3.0_10Nov10.pdf — §5.4 (ASPM 链路电源管理)、§6.2 (AER 错误分类与 HeaderLog)、§7.5 (Command/Status & Capability)。",
          "PCI-Local-Bus-spec-Rev_30.pdf — §6.2.2 (Device Control / Command Register Bit 1 Mem & Bit 2 BusMaster)。",
          "ASIC-A 需求基线 PRIN-07 (RC 读清红线) / REQ-FN-081..083 (复位与升级安全边界)。"
        ]
      },
      uefi: {
        summary: "现场排障时常被忽视的真相：BIOS/UEFI 做的初始配置，Linux 内核既可能沿用，也可能主动改写！",
        points: [
          "<b>拓扑与 BAR 接力</b>：在 vesta 真实开机日志里，固件最初给 04:00.0 配了 <code>0x5d000000</code>，Linux 内核校验重排后最终分配为 <code>0x5e000000</code>。",
          "<b>电源与调试基线</b>：BIOS 可关闭 ASPM，生产 Linux 通常再加一道 <code>pcie_aspm=off</code> 启动参数兜底（vesta 实机已验证）。"
        ]
      },
      driver: {
        summary: "掌握最常用的内核配置空间读/改/写 API 与动态调试开关，排障效率提升 10 倍。",
        code: `/* 1. 只读观测：配置空间 + PCIe Cap + BAR 物理基址 */
pci_read_config_word(pdev, PCI_COMMAND, &cmd);
pcie_capability_read_word(pdev, PCI_EXP_LNKSTA, &lnksta);
phys = pci_resource_start(pdev, 0);

/* 2. 安全使能与 MMU 映射（缺一不可，否则读 BAR 全 F 或 Oops！）*/
pcim_enable_device(pdev);                  // 置位 Command Mem+ (0x0400 -> 0x0402)
pci_set_master(pdev);                      // 置位 BusMaster+  (0x0402 -> 0x0406)
pcim_iomap_regions(pdev, BIT(0), "fpga");  // MMU 页表映射为虚拟地址 (Non-Cacheable)

/* 3. 安全关闭 ASPM 链路节能（原理示例） */
pci_disable_link_state(pdev, PCIE_LINK_STATE_L0S | PCIE_LINK_STATE_L1);`
      },
      tools: {
        summary: "以下全部为安全只读取证命令，点击即可在脱机 vesta 终端一键回放真机快照！",
        commands: [
          { cmd: "dmesg | grep 04:00.0", desc: "回放 vesta 真实开机枚举、BAR 重分配 (5d→5e) 与 probe 日志" },
          { cmd: "cat /proc/cmdline", desc: "核对 vesta 生产内核参数：pcie_aspm=off 与 modprobe.blacklist" },
          { cmd: "cat /sys/bus/pci/devices/0000:04:00.0/aer_dev_correctable", desc: "核对 04:00.0 全部 9 项 AER CE 计数器" },
          { cmd: "cat /sys/bus/pci/devices/0000:04:00.0/vendor", desc: "查看 04:00.0 sysfs 身份、链路速率、modalias 与 power/control" },
          { cmd: "setpci -s 04:00.0 COMMAND.w", desc: "只读演示：查询 04:00.0 Command 寄存器当前值 (0406)" }
        ]
      },
      realworld: {
        vesta: "vesta 实机开机日志（dmesg）提供了教科书级全流程证据：ACPI 声明 256MiB ECAM (`0x40000000`) → 固件初配 BAR0 `0x5d000000` → 内核重分配 `0x5e000000` → `pcie_aspm=off` 关闭链路省电 → 7.09s 驱动加载触发 `enabling device (0400 -> 0402)` → 申请 32 路 MSI 并创建 15 路 I2C！",
        asica: "面对未来 ASIC-A 85 路 I2C + MSI-X 平台，本章节沉淀的 16 个场景与 3 个排障剧本可直接作为研发团队的 Bring-up 与产线排障 SOP，严守“先只读取证、变更操作先掩码演算、严禁盲读 RC / 盲写 Config”三大铁律。"
      }
    },
    labId: "lab-m9",
    labTitle: "场景实战手册（16 大高频场景速查）& 互动排障演练场（3 剧本 + setpci 原理沙箱）",
    quiz: {
      question: "你在调试新 FPGA 驱动时，ioread32(bar0 + 0x0008) 一直读出 0xFFFFFFFF，而 lspci 显示 LnkSta: 5GT/s x1 (ok)、VID=1dee 正常、Control: I/O- Mem- BusMaster-。最可能的根因是什么？",
      options: [
        "FPGA 芯片已经烧毁",
        "驱动忘记调用 pcim_enable_device() / pci_enable_device()，导致 Command 寄存器的 Mem+ (Bit 1) 处于关闭态，设备拒收一切 MMIO 事务",
        "需要立刻在生产机上执行 hexdump /sys/bus/pci/devices/0000:04:00.0/resource0",
        "因为忘记关闭 USB 电源管理"
      ],
      answer: 1,
      explanation: "满分诊断！链路和 VID 正常说明物理层/链路层健康，Control 中 Mem- 说明设备 MMIO 解码门没打开；补上 pcim_enable_device()（如 vesta dmesg 中的 enabling device 0400 -> 0402）即可立竿见影解决！"
    }
  }
];
