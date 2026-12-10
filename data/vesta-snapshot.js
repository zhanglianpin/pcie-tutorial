// 脱机交叉验证数据集：全部采集自远端实机 vesta (只读命令) 并与 ASIC-A 规范基线核对
// 采集时间基线：2026-12-07 | 目标机：Linux sonic 5.10.0-23-2-arm64 aarch64
window.VESTA_SNAPSHOT = {
  meta: {
    host: "vesta (sonic)",
    kernel: "Linux sonic 5.10.0-23-2-arm64 #1 SMP Debian 5.10.179-3 (2023-07-27) aarch64 GNU/Linux",
    fpgaBdf: "0000:04:00.0",
    fpgaName: "daminglake FPGA (上一代实机，ASIC-A 同源前代)",
    asicBdf: "0000:02:00.0",
    rootPortBdf: "0000:00:03.0",
    capturedAt: "2026-12-07 (只读采集快照)"
  },

  lspciTv: `-[0000:00]-+-00.0-[01]--
           +-01.0-[02]----00.0  Device cb10:9200
           +-02.0-[03]----00.0  ASMedia Technology Inc. Device 1064
           +-03.0-[04]----00.0  Biwin Storage Technology Co., Ltd. Device 4c11
           +-04.0-[05]--
           \\-05.0-[06]----00.0  Renesas Technology Corp. uPD720201 USB 3.0 Host Controller`,

  lspciNn: `00:00.0 PCI bridge [0604]: Cadence Design Systems, Inc. Device [17cd:dc16]
00:01.0 PCI bridge [0604]: Cadence Design Systems, Inc. Device [17cd:dc08]
00:02.0 PCI bridge [0604]: Cadence Design Systems, Inc. Device [17cd:dc01]
00:03.0 PCI bridge [0604]: Cadence Design Systems, Inc. Device [17cd:dc16]
00:04.0 PCI bridge [0604]: Cadence Design Systems, Inc. Device [17cd:dc08]
00:05.0 PCI bridge [0604]: Cadence Design Systems, Inc. Device [17cd:dc01]
02:00.0 Communication controller [0780]: Device [cb10:9200] (rev 01)
03:00.0 SATA controller [0106]: ASMedia Technology Inc. Device [1b21:1064] (rev 02)
04:00.0 Memory controller [0580]: Biwin Storage Technology Co., Ltd. Device [1dee:4c11]
06:00.0 USB controller [0c03]: Renesas Technology Corp. uPD720201 USB 3.0 Host Controller [1912:0014] (rev 03)`,

  lspci04Vvv: `04:00.0 Memory controller: Biwin Storage Technology Co., Ltd. Device 4c11
\tSubsystem: Xilinx Corporation Device 0007
\tControl: I/O- Mem+ BusMaster+ SpecCycle- MemWINV- VGASnoop- ParErr- Stepping- SERR- FastB2B- DisINTx+
\tStatus: Cap+ 66MHz- UDF- FastB2B- ParErr- DEVSEL=fast >TAbort- <TAbort- <MAbort- >SERR- <PERR- INTx-
\tLatency: 0
\tInterrupt: pin A routed to IRQ 50
\tRegion 0: Memory at 5e000000 (32-bit, non-prefetchable) [size=16M]
\tCapabilities: [50] MSI: Enable+ Count=32/32 Maskable- 64bit+
\t\tAddress: 0000000029a30040  Data: 0000
\tCapabilities: [70] Express (v2) Endpoint, MSI 00
\t\tDevCap:\tMaxPayload 512 bytes, PhantFunc 0, Latency L0s <1us, L1 unlimited
\t\t\tExtTag+ AttnBtn- AttnInd- PwrInd- RBE+ FLReset- SlotPowerLimit 0.000W
\t\tDevCtl:\tCorrErr- NonFatalErr- FatalErr- UnsupReq-
\t\t\tRlxdOrd+ ExtTag+ PhantFunc- AuxPwr- NoSnoop-
\t\t\tMaxPayload 128 bytes, MaxReadReq 512 bytes
\t\tDevSta:\tCorrErr- NonFatalErr- FatalErr- UnsupReq- AuxPwr+ TransPend-
\t\tLnkCap:\tPort #0, Speed 5GT/s, Width x1, ASPM L1, Exit Latency L1 unlimited
\t\tLnkCtl:\tASPM Disabled; RCB 128 bytes, Disabled- CommClk-
\t\tLnkSta:\tSpeed 5GT/s (ok), Width x1 (ok)
\t\t\tTrErr- Train- SlotClk+ DLActive- BWMgmt- ABWMgmt-
\t\tDevCtl2: Completion Timeout: 50us to 50ms, TimeoutDis- LTR- OBFF Disabled
\t\tLnkCap2: Supported Link Speeds: 2.5-5GT/s
\t\tLnkCtl2: Target Link Speed: 5GT/s
\tCapabilities: [100 v2] Advanced Error Reporting
\t\tUESta:\tDLP- SDES- TLP- FCP- CmpltTO- CmpltAbrt- UnxCmplt- RxOF- MalfTLP- ECRC- UnsupReq- ACSViol-
\t\tUEMsk:\tDLP- SDES- TLP- FCP- CmpltTO- CmpltAbrt- UnxCmplt- RxOF- MalfTLP- ECRC- UnsupReq- ACSViol-
\t\tUESvrt:\tDLP+ SDES+ TLP- FCP+ CmpltTO- CmpltAbrt- UnxCmplt- RxOF+ MalfTLP+ ECRC- UnsupReq- ACSViol-
\t\tCESta:\tRxErr- BadTLP- BadDLLP- Rollover- Timeout- AdvNonFatalErr-
\t\tCEMsk:\tRxErr- BadTLP- BadDLLP- Rollover- Timeout- AdvNonFatalErr+
\t\tAERCap:\tFirst Error Pointer: 00, ECRCGenCap+ ECRCGenEn- ECRCChkCap+ ECRCChkEn+
\t\tHeaderLog: 00000000 00000000 00000000 00000000
\tKernel driver in use: daminglake_fpga_pci
\tKernel modules: daminglake_fpga_core`,

  lspci0003Vvv: `00:03.0 PCI bridge: Cadence Design Systems, Inc. Device dc16 (prog-if 00 [Normal decode])
\tControl: I/O+ Mem+ BusMaster+ SpecCycle- MemWINV- VGASnoop- ParErr- Stepping- SERR- FastB2B- DisINTx+
\tRegion 0: Memory at 1000300000 (64-bit, prefetchable) [size=1M]
\tBus: primary=00, secondary=04, subordinate=04, sec-latency=0
\tMemory behind bridge: 5e000000-5effffff [size=16M]
\tCapabilities: [80] Express (v2) Root Port (Slot+), MSI 00
\t\tDevCap:\tMaxPayload 256 bytes, PhantFunc 0
\t\tDevCtl:\tMaxPayload 128 bytes, MaxReadReq 512 bytes
\t\tLnkCap:\tPort #1, Speed 5GT/s, Width x8, ASPM L0s L1
\t\tLnkCtl:\tASPM Disabled; RCB 64 bytes
\t\tLnkSta:\tSpeed 5GT/s (ok), Width x1 (downgraded)
\tCapabilities: [d0] MSI-X: Enable+ Count=1 Masked-
\t\tVector table: BAR=0 offset=00000000  PBA: BAR=0 offset=00000008
\tCapabilities: [200 v2] Advanced Error Reporting
\tKernel driver in use: pcieport`,

  lspci02Vvv: `02:00.0 Communication controller: Device cb10:9200 (rev 01)
\tSubsystem: Device 0c7c:0001
\tControl: I/O- Mem+ BusMaster+ DisINTx+
\tRegion 0: Memory at 58000000 (64-bit, non-prefetchable) [size=64M]
\tRegion 2: Memory at 5c000000 (32-bit, non-prefetchable) [size=16K]
\tCapabilities: [80] Express (v2) Endpoint, MSI 00
\t\tDevCap:\tMaxPayload 256 bytes, ExtTag+ RBE+ FLReset-
\t\tDevCtl:\tMaxPayload 128 bytes, MaxReadReq 512 bytes
\t\tLnkCap:\tSpeed 5GT/s, Width x4
\t\tLnkSta:\tSpeed 5GT/s (ok), Width x4 (ok)
\tCapabilities: [d0] MSI-X: Enable- Count=8 Masked-
\t\tVector table: BAR=0 offset=00002000
\t\tPBA: BAR=0 offset=00003000
\tCapabilities: [e0] MSI: Enable+ Count=1/8 Maskable+ 64bit+
\t\tAddress: 0000000029a30040  Data: 0000
\tCapabilities: [128 v1] Alternative Routing-ID Interpretation (ARI)
\tCapabilities: [200 v2] Advanced Error Reporting
\tKernel driver in use: linux_dal`,

  // 真实 256 字节配置空间 Hex (lspci -xxx -s 04:00.0)
  configSpace04Hex: [
    "ee","1d","11","4c","06","04","10","00","00","00","80","05","00","00","00","00",
    "00","00","00","5e","00","00","00","00","00","00","00","00","00","00","00","00",
    "00","00","00","00","00","00","00","00","00","00","00","00","ee","10","07","00",
    "00","00","00","00","50","00","00","00","00","00","00","00","ff","01","00","00",
    "01","50","c3","db","08","00","00","00","00","00","00","00","00","00","00","00",
    "05","70","db","00","40","00","a3","29","00","00","00","00","00","00","00","00",
    "00","00","00","00","00","00","00","00","00","00","00","00","00","00","00","00",
    "10","00","02","00","22","8f","00","00","10","21","10","00","12","f8","03","00",
    "08","00","12","10","00","00","00","00","00","00","00","00","00","00","00","00",
    "00","00","00","00","1f","00","00","00","00","00","00","00","06","00","00","00",
    "02","00","01","00","00","00","00","00","00","00","00","00","00","00","00","00",
    "00","00","00","00","00","00","00","00","00","00","00","00","00","00","00","00",
    "00","00","00","00","00","00","00","00","00","00","00","00","00","00","00","00",
    "00","00","00","00","00","00","00","00","00","00","00","00","00","00","00","00",
    "00","00","00","00","00","00","00","00","00","00","00","00","00","00","00","00",
    "00","00","00","00","00","00","00","00","00","00","00","00","00","00","00","00"
  ],

  interruptsText: `           CPU0       CPU1       CPU2       CPU3       CPU4       CPU5       CPU6       CPU7
 50:          0          0          0          0          0          0          0          6   ITS-MSI 2097152 Edge      dml_fpga_ocores_dev
 51:          0          0          0          0          0          0          0          0   ITS-MSI 2097153 Edge      dml_fpga_ocores_dev
 52:          0   36544547          0          0          0          0          0          0   ITS-MSI 2097154 Edge      dml_fpga_ocores_dev
 53:          0          0          6          0          0          0          0          0   ITS-MSI 2097155 Edge      dml_fpga_ocores_dev
 54:          0          0          0   78467086          0          0          0          0   ITS-MSI 2097156 Edge      dml_fpga_ocores_dev
 55:          0          0          0          0        430          0          0          0   ITS-MSI 2097157 Edge      dml_fpga_ocores_dev
 56:          0          0          0          0          0  551284355          0          0   ITS-MSI 2097158 Edge      dml_fpga_ocores_dev
 57:          0          0          0          0          0          0  304211120          0   ITS-MSI 2097159 Edge      dml_fpga_ocores_dev
 58:          0          0          0          0          0          0          0 1155463639   ITS-MSI 2097160 Edge      dml_fpga_ocores_dev
 59:          0          0          0          0          0          0          0          0   ITS-MSI 2097161 Edge      dml_fpga_ocores_dev
 60:          0          0          0          0          0          0          0          0   ITS-MSI 2097162 Edge      dml_fpga_ocores_dev
 61:          0          0          0          0          0          0          0          0   ITS-MSI 2097163 Edge      dml_fpga_ocores_dev
 62:          0          0          0          0          0          0          0          0   ITS-MSI 2097164 Edge      dml_fpga_ocores_dev
 63:          0          0          0          0          0          0          0          0   ITS-MSI 2097165 Edge      dml_fpga_ocores_dev
 64:          0          0          0          0          0          0          0          0   ITS-MSI 2097166 Edge      dml_fpga_ocores_dev
 66:          0          0          0          0          0          0          0          0   ITS-MSI 2097168 Edge      dml_sff_mgmt_dev`,

  interruptsData: [
    { irq: 50, cpu: "CPU7", count: 6, dev: "dml_fpga_ocores_dev (I2C #4)" },
    { irq: 52, cpu: "CPU1", count: 36544547, dev: "dml_fpga_ocores_dev (I2C #6)" },
    { irq: 53, cpu: "CPU2", count: 6, dev: "dml_fpga_ocores_dev (I2C #7)" },
    { irq: 54, cpu: "CPU3", count: 78467086, dev: "dml_fpga_ocores_dev (I2C #8)" },
    { irq: 55, cpu: "CPU4", count: 430, dev: "dml_fpga_ocores_dev (I2C #9)" },
    { irq: 56, cpu: "CPU5", count: 551284355, dev: "dml_fpga_ocores_dev (I2C #10)" },
    { irq: 57, cpu: "CPU6", count: 304211120, dev: "dml_fpga_ocores_dev (I2C #11)" },
    { irq: 58, cpu: "CPU7", count: 1155463639, dev: "dml_fpga_ocores_dev (I2C #12)" },
    { irq: 66, cpu: "CPU0", count: 0, dev: "dml_sff_mgmt_dev (SFF Present)" }
  ],

  iomemText: `40000000-4fffffff : PCI ECAM
58000000-7fffffff : PCI Bus 0000:00
  58000000-5dffffff : PCI Bus 0000:02
    58000000-5bffffff : 0000:02:00.0 (64 MiB BAR0)
    5c000000-5c003fff : 0000:02:00.0 (16 KiB BAR2)
  5e000000-5effffff : PCI Bus 0000:04
    5e000000-5effffff : 0000:04:00.0 (16 MiB BAR0)
      5e000000-5e00008e : dml_fpga_misc_dev.0
      5e000090-5e0000af : dml_sff_mgmt_dev.0
      5e0000c0-5e0000c3 : dml_sff_mgmt_dev.0
      5e000100-5e00011f : dml_fpga_ocores_dev.4  (步长 0x20)
      5e000120-5e00013f : dml_fpga_ocores_dev.5
      ... (共 15 路 I2C, 均匀 0x20 步长) ...
      5e0002c0-5e0002df : dml_fpga_ocores_dev.18
      5e000300-5e0004ff : dml_fpga_mdio_dev.0
      5e000500-5e00051f : dml_fpga_fw_dev.0
  5f000000-5f0fffff : PCI Bus 0000:03
  5f100000-5f1fffff : PCI Bus 0000:06
1000000000-1fffffffff : PCI Bus 0000:00`,

  sysfs04List: [
    "aer_dev_correctable", "aer_dev_fatal", "aer_dev_nonfatal", "ari_enabled",
    "class", "config", "current_link_speed", "current_link_width", "device",
    "dma_mask_bits", "dml_fpga_mdio_dev.0", "dml_fpga_ocores_dev.4 .. 18 (15个虚拟子设备)",
    "dml_sff_mgmt_dev.0", "driver -> daminglake_fpga_pci", "enable", "irq",
    "max_link_speed", "max_link_width", "msi_irqs/ (50..81, 共32路)",
    "remove", "rescan", "reset", "resource", "resource0 (16MiB MMIO - 严禁盲读!)",
    "subsystem_device", "subsystem_vendor", "vendor"
  ],

  lsmodText: `Module                     Size  Used by
daminglake_fpga_core     397312  0
daminglake_fpga_ocores    40960  0
daminglake_fpga_mdio      24576  0
daminglake_fpga_misc      20480  0
daminglake_fpga_fwupgrade 16384  0
sff_present_mgmt_vesta    24576  0
ctc9280                   20480  0`,

  miscAttrs: {
    version: "3.0.4",
    version_date: "2025.12.9",
    golden_version: "-22",
    hard_version: "0",
    fpga_vendor: "7 (Pango Logos2)",
    sram_load_loc: "2 (Working 镜像)",
    board_id: "68",
    bom_id: "0"
  },

  // vesta 实机 busybox devmem 只读验证快照 (仅访问 BAR0 头部纯 RO 版本/日期寄存器)
  devmemSamples: {
    "0x5e000000": {
      val: "0x02000004",
      offset: "BAR0 + 0x0000",
      attr: "RO",
      meaning: "只读版本/加载状态寄存器（低字节 0x04 对应次版本号，高字节 0x02 对应 Working 镜像）"
    },
    "0x5e000004": {
      val: "0x18091701",
      offset: "BAR0 + 0x0004",
      attr: "RO",
      meaning: "只读 FPGA 内部标识/构建时间寄存器"
    },
    "0x5e000008": {
      val: "0x20251209",
      offset: "BAR0 + 0x0008",
      attr: "RO",
      meaning: "BCD 编码的 FPGA 编译日期 2025.12.09 —— 与 sysfs version_date=2025.12.9 完全一致！"
    }
  },

  // vesta 实机扩展配置空间 (lspci -xxxx) 与间接寻址表真实 Hex 快照
  indirectTables: {
    lspci04XxxxExcerpt: `04:00.0 Memory controller: Biwin Storage Technology Co., Ltd. Device 4c11
00: ee 1d 11 4c 06 04 10 00 00 00 80 05 00 00 00 00
30: 00 00 00 00 50 00 00 00 00 00 00 00 ff 01 00 00
50: 05 70 db 00 40 00 a3 29 00 00 00 00 00 00 00 00
70: 10 00 02 00 22 8f 00 00 10 21 10 00 12 f8 03 00
100: 01 00 02 00 00 00 00 00 00 00 40 00 30 20 46 00
110: 00 00 00 00 00 e0 00 00 a0 01 00 00 00 00 00 00`,

    lspci02XxxxExcerpt: `02:00.0 Communication controller: Device cb10:9200 (rev 01)
00: 10 cb 00 92 06 04 10 00 01 00 80 07 00 00 00 00
10: 04 00 00 58 00 00 00 00 00 00 00 5c 00 00 00 00
30: 00 00 00 00 80 00 00 00 00 00 00 00 ff 01 00 00
80: 10 d0 02 00 21 80 00 00 10 29 00 00 42 00 40 01
d0: 11 e0 07 00 00 20 00 00 00 30 00 00 00 00 00 00
e0: 05 f8 87 01 40 00 a3 29 00 00 00 00 00 00 00 00
f0: fe 00 00 00 00 00 00 00 01 00 03 fe 08 00 00 00
100: 0b 00 81 10 56 15 81 00 18 00 01 12 00 00 00 00
120: 0f 00 81 12 2a 00 00 00 0e 00 01 13 00 00 00 00
130: 13 00 01 20 00 00 00 81 78 56 04 00 00 00 00 00
200: 01 00 02 48 00 00 00 00 00 00 40 00 10 20 46 00
480: 02 00 01 00 00 00 00 00 00 00 00 00 00 00 00 00`,

    extChain04: [
      { off: "0x100", raw: "01 00 02 00", u32: "0x00020001", id: "0x0001", name: "AER (Advanced Error Reporting)", ver: "2", next: "0x000", note: "04:00.0 扩展空间仅挂了 AER v2，[31:20]=0x000 表示扩展链表到此终止。" }
    ],

    extChain02: [
      { off: "0x100", raw: "0b 00 81 10", u32: "0x1081000B", id: "0x000B", name: "VSEC (Vendor Specific)", ver: "1", next: "0x108", note: "起点永远固定在 0x100！[31:20]=0x108 指向下一跳 0x108。" },
      { off: "0x108", raw: "18 00 01 12", u32: "0x12010018", id: "0x0018", name: "LTR (Latency Tolerance)", ver: "1", next: "0x120", note: "延迟容忍上报能力，[31:20]=0x120 指向 0x120。" },
      { off: "0x120", raw: "0f 00 81 12", u32: "0x1281000F", id: "0x000F", name: "ATS (Address Translation)", ver: "1", next: "0x128", note: "IOMMU 地址翻译服务，[31:20]=0x128 指向 0x128。" },
      { off: "0x128", raw: "0e 00 01 13", u32: "0x1301000E", id: "0x000E", name: "ARI (Alt Routing-ID)", ver: "1", next: "0x130", note: "突破 8-Function 上限的扩展路由能力，Next=0x130。" },
      { off: "0x130", raw: "13 00 01 20", u32: "0x20010013", id: "0x0013", name: "PRI (Page Request)", ver: "1", next: "0x200", note: "缺页请求接口，Next=0x200（跳过中间空白区）。" },
      { off: "0x200", raw: "01 00 02 48", u32: "0x48020001", id: "0x0001", name: "AER (Advanced Error Reporting)", ver: "2", next: "0x480", note: "高级错误报告 v2，Next=0x480（大跨度跳跃！）。" },
      { off: "0x480", raw: "02 00 01 00", u32: "0x00010002", id: "0x0002", name: "VC (Virtual Channel)", ver: "1", next: "0x000", note: "虚拟通道能力，[31:20]=0x000 → 扩展链表正式结束！" }
    ],

    msix02: {
      bdf: "02:00.0 (交换芯片 ASIC)",
      bar0Raw: "04 00 00 58 00 00 00 00",
      bar0Phys: "0x00000000_58000000",
      capOff: "0xd0",
      hdrRaw: "11 e0 07 00",
      tblRaw: "00 20 00 00",
      pbaRaw: "00 30 00 00",
      capId: "0x11 (MSI-X)",
      nextPtr: "0xe0 (跳至 MSI)",
      tableSizeN: 8,
      tblBir: 0,
      tblOffset: "0x00002000",
      tblPhys: "0x58002000",
      pbaBir: 0,
      pbaOffset: "0x00003000",
      pbaPhys: "0x58003000"
    },

    msixAsicA: {
      bdf: "07:00.0 (ASIC-A FPGA · FT D3000 实机)",
      ids: "0000:0a01 (Subsys 10ee:0007)",
      driver: "daminglake_fpga_pci (module: daminglake_asic_a_core)",
      cpu: "飞腾 FT D3000 (ARM64 · GICv3 ITS)",
      bar0Phys: "0x5e000000",
      bar0Desc: "32-bit, non-prefetchable, size=16M",
      capOff: "0xb0",
      msgCtlHex: "0x81a0",
      tableSizeRaw: "0x1a0",
      tableSizeN: 417,
      tblBir: 0,
      tblOffset: "0x00800000",
      tblPhys: "0x5e800000",
      pbaBir: 0,
      pbaOffset: "0x00900000",
      pbaPhys: "0x5e900000",
      itsDoorbell: "0x36850040",
      lspciExcerpt: `07:00.0 Memory controller: Device 0000:0a01
\tSubsystem: Xilinx Corporation Device 0007
\tControl: I/O- Mem+ BusMaster+ ... DisINTx+
\tRegion 0: Memory at 5e000000 (32-bit, non-prefetchable) [size=16M]
\tCapabilities: [70] Express (v2) Endpoint, MSI 00 (5GT/s x1, MPS 128/512B, MRRS 512B, RCB 128B)
\tCapabilities: [b0] MSI-X: Enable+ Count=417 Masked-
\t\tVector table: BAR=0 offset=00800000
\t\tPBA: BAR=0 offset=00900000
\tCapabilities: [100 v2] Advanced Error Reporting
\tKernel driver in use: daminglake_fpga_pci  (module: daminglake_asic_a_core)`,
      devmemExcerpt: `# 实机读取 MSI-X Vector Table (BAR0 0x5e000000 + 0x00800000 = 0x5e800000)
$ busybox devmem 0x5e800000   # Entry 0 +0x00 MsgAddrLo → 0x36850040 (FT D3000 GIC ITS 门铃!)
$ busybox devmem 0x5e800004   # Entry 0 +0x04 MsgAddrHi → 0x00000000
$ busybox devmem 0x5e800008   # Entry 0 +0x08 MsgData   → 0x00000000 (EventID=0)
$ busybox devmem 0x5e800010   # Entry 1 +0x00 MsgAddrLo → 0x36850040 (步长 0x10 = 16B)
$ busybox devmem 0x5e800020   # Entry 2 +0x00 MsgAddrLo → 0x36850040
$ busybox devmem 0x5e800030 .. 0x5e800080  # Entry 3..8 MsgAddrLo 均为 0x36850040!
# 实机读取 MSI-X PBA (BAR0 0x5e000000 + 0x00900000 = 0x5e900000)
$ busybox devmem 0x5e900000   # PBA QW0[31:0] (RO)      → 0x00000000 (当前无挂起屏蔽中断)`
    }
  },

  // vesta 实机 sysfs 核心只读节点、AER CE 计数与 dmesg 枚举日志快照
  sysfs04Details: `vendor=0x1dee
device=0x4c11
subsystem_vendor=0x10ee
subsystem_device=0x0007
class=0x058000
current_link_speed=5.0 GT/s PCIe
current_link_width=1
max_link_speed=5.0 GT/s PCIe
max_link_width=1
modalias=pci:v00001DEEd00004C11sv000010EEsd00000007bc05sc80i00
enable=1
power/control=on`,

  aerCorrectable04: `RxErr 0
BadTLP 0
BadDLLP 0
Rollover 0
Timeout 0
NonFatalErr 0
CorrIntErr 0
HeaderOF 0
TOTAL_ERR_COR 0`,

  dmesg04Excerpt: `[    0.000000] Kernel command line: ... pcie_aspm=off ... modprobe.blacklist=...,daminglake_fpga_core,... iommu.passthrough=1
[    0.490404] acpi PNP0A08:00: ECAM area [mem 0x40000000-0x4fffffff] reserved by PNP0C02:00
[    0.490419] acpi PNP0A08:00: ECAM at [mem 0x40000000-0x4fffffff] for [bus 00-ff]
[    0.491783] pci 0000:04:00.0: [1dee:4c11] type 00 class 0x058000
[    0.491797] pci 0000:04:00.0: reg 0x10: [mem 0x5d000000-0x5dffffff]
[    0.492299] pci 0000:04:00.0: BAR 0: assigned [mem 0x5e000000-0x5effffff]
[    7.094838] daminglake_fpga_pci 0000:04:00.0: enabling device (0400 -> 0402)
[    7.094853] daminglake_fpga_pci 0000:04:00.0: data_mmio_start = 0x5e000000 data_mmio_len = 16777216
[    7.094856] daminglake_fpga_pci 0000:04:00.0: FPGA PCIe driver probe OK.
[    7.095280] daminglake_fpga_pci 0000:04:00.0: FPGA alloc 32 i2c irq, first irq num 50`,

  // ASIC-A 目标规格基线 (需求 v3.18 + Excel 寄存器表 v0.2)
  asicASpec: {
    ids: {
      vendorId: "0x0000",
      deviceId: "0x0A01",
      subVendorId: "0x10EE",
      subDeviceId: "0x0007",
      classCode: "0x058000",
      note: "REQ-IF-060：永久固定 0000:0A01，硬件拓扑差异移入 BAR0 自描述块 (Magic=0x5a)"
    },
    bar0Map: [
      { start: "0x0000", end: "0x004C", name: "版本与功能自描述 (Magic=0x5a, 5类功能数量)", attr: "RO", color: "#38bdf8" },
      { start: "0x0070", end: "0x00A8", name: "BMC / 复位控制 / 中断控制状态 / GPIO", attr: "RW / RW1C", color: "#a78bfa" },
      { start: "0x0400", end: "0x0584", name: "SPI 在线升级控制/状态 (双镜像)", attr: "RW", color: "#fb923c" },
      { start: "0x1000", end: "0x102C", name: "MDC / MDIO Master", attr: "RW", color: "#34d399" },
      { start: "0x3000", end: "0x3100", name: "光模块在位/复位/LPMode 状态寄存器", attr: "RO / RW / RC⚠", color: "#f472b6" },
      { start: "0x4000", end: "0x4A9C", name: "85 路 I2C Master 控制/状态 (17 MGMT + 67 PORT + 1 L2SW)", attr: "RW", color: "#facc15" },
      { start: "0x80_0000", end: "0x80_7FFC", name: "MSI-X Vector Table（FT D3000 07:00.0 实机已验证 0x00800000 · Count=417）", attr: "RW", color: "#ef4444" },
      { start: "0x90_0000", end: "0x90_3FFC", name: "MSI-X PBA（FT D3000 07:00.0 实机已验证 0x00900000 · 独立 4KB 页）", attr: "RO", color: "#ef4444" },
      { start: "0xA0_0000", end: "0xA0_001C", name: "PORT 管理帧统计寄存器 (DFX)", attr: "RO / RC⚠", color: "#2dd4bf" }
    ],
    draftConflicts: [
      "Excel v0.2 (2026-11-30) 早于需求 v3.18 (2026-12-05)，REG-Vx.y / capability 自描述细节待补全。",
      "MSI-X Table / PBA 偏移在 Excel 内两处未对齐（'FPGA REG目录' 0x80_0000 / 0x90_0000 vs 'PCIe header配置信息' 0x100000 / 0x120000）；✅ FT D3000 ASIC-A 实机 (07:00.0) 已实测落地为 0x00800000 / 0x00900000，且实装向量数 Count=417 (TableSize=0x1A0，非草案 0x7FF=2048)。",
      "Excel 'MSI中断' 工作表仍沿用 32 向量 MSI 旧表（对应 vesta 04:00.0 形态），而需求 REQ-IF-020 与 ASIC-A 实机 07:00.0 均已全面启用 MSI-X。"
    ]
  }
};
