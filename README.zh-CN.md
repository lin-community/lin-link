# lin-link

[English](README.md) | 简体中文

面向 `Lin >= 0.22.0` 的纯 Lin 弱网打洞、端到端加密、自适应前向纠错（FEC）与多路复用 L3 核心库，服务于 `lin-bastion`（全端远控）、`iot-media-hub`（弱网直播连麦）、`p2p-sync` 与海洋卫星遥测。

## 核心模块

- **16B 对齐零拷贝帧头（`src/frame.lin`）**：
  - 严格定长帧头 `[magic:2="LL"][ver_flags:1][streamId:2][seq:4][fecGroup:2][fecIdx:1][fecData:1][fecParity:1][payloadLen:2]`，强制 `MAX_FRAME_PAYLOAD = 16384` 上限与无溢出减法边界校验。
- **端到端会话加密与防重放（`src/crypto.lin`）**：
  - X25519（拦截全零与低阶 Curve25519 异常点）+ HKDF-SHA256 双向密钥派生 + 硬件加速 AES-256-GCM（`std.crypto.AesGcm`）、单调 64 位序列号 Nonce、完整 16B 帧头 AAD 认证、显式 `Zeroize()` 与 `@NoGC` 64 位滑动防重放窗口 `ReplayWindow`（严格在 AEAD 验签通过后推进窗口）。
- **自适应 RS / XOR FEC 弱网恢复（`src/fec_link.lin`）**：
  - 复用 `lin-community/erasure`（单冗余走 `XorFecEncode`/`XorFecRecover`，多冗余走 SIMD `GF(2^8)` Cauchy RS `RsPacketFecEncode`/`RsPacketFecRecover`）。
  - 有界接收群组表（防 OOM）、重复/乱序免疫，并内置确定性 `LossyChannelSim` 验证 15%–25% 丢包 + 突发连续丢包 + 乱序 + 重复包下 100% 无损恢复。
- **RFC 5389 STUN / ICE-lite 与无状态防放大 Cookie（`src/ice.lin`）**：
  - 完整 STUN Binding 请求/成功/错误编解码（支持 IPv4/IPv6 `XOR-MAPPED-ADDRESS`、`SOFTWARE`、`NONCE` 与 `FINGERPRINT` CRC32 强制校验）。
  - 常数时间 HMAC-SHA256 无状态防放大 Cookie，拦截伪造源 IP 的 UDP 反射放大攻击；Sans-IO `IceLiteAgent` 支持直连候选探测与超时自动降级至 `Relay` 中继。
- **无队头阻塞多路复用与 AIMD 拥塞控制（`src/mux.lin`）**：
  - 按 `streamId` 隔离有界接收队列（`MuxSession`，`--race` 并发安全），结合 RFC 6298 RTT 平滑、整数 AIMD 拥塞窗口与按丢包率自动升降的 `parityShards` 推荐。

## 实测基准（`lin bench --opt speed --time 100ms --samples 3 .`，`Lin 0.22.0`，`aarch64-macos`，`v0.1.5`）

| 基准项 | 中位数（`0.1.5`） | 吞吐 | B/op | allocs/op |
|---|---:|---:|---:|---:|
| `BenchFrameSealOpen1KB` | `1.4 us` | `695.6 MB/s` | `0 B` | `0` |
| `BenchFrameSealOpen16KB` | `8.5 us` | `1.80 GB/s` | `0 B` | `0` |
| `BenchFecGroup10_4Recover`（10×1KB 丢 4 片） | `255.8 us` | `38.2 MB/s` | `30.3 KB` | `62` |
| `BenchStunEncodeDecode` | `1.9 us` | — | `124 B` | `4` |
| `BenchReplayWindowCheck` | `11.6 ns` | — | `0 B` | `0` |

## 许可证

Apache-2.0 — 详见 [LICENSE](LICENSE)。
