# lin-link

English | [简体中文](README.zh-CN.md)

Pure-Lin weak-network transport, end-to-end encryption, adaptive FEC, and ICE-lite/STUN NAT traversal core for `Lin >= 0.22.0`. Designed as the shared L3 link kernel for `lin-bastion` (remote desktop), `iot-media-hub` (live streaming/RTC), `p2p-sync`, and maritime/satellite telemetry.

## Core Modules

- **16-Byte Aligned Zero-Copy Framing (`src/frame.lin`)**:
  - Wire header `[magic:2="LL"][ver_flags:1][streamId:2][seq:4][fecGroup:2][fecIdx:1][fecData:1][fecParity:1][payloadLen:2]` with strict `MAX_FRAME_PAYLOAD = 16384` cap and overflow-safe subtraction bounds.
- **End-to-End Session Cryptography (`src/crypto.lin`)**:
  - X25519 ECDH (rejects all-zero and low-order Curve25519 points) + HKDF-SHA256 directional key derivation + hardware-accelerated AES-256-GCM (`std.crypto.AesGcm`) with monotonic 64-bit sequence nonces, full 16-byte header AAD authentication, explicit `Zeroize()`, and an `@NoGC` 64-bit sliding `ReplayWindow` (commits only after AEAD tag verification).
- **Adaptive RS / XOR FEC Engine (`src/fec_link.lin`)**:
  - Built directly on `lin-community/erasure` (`XorFecEncode`/`XorFecRecover` for single-parity low overhead, `RsPacketFecEncode`/`RsPacketFecRecover` for multi-packet SIMD `GF(2^8)` recovery).
  - Bounded receiver group table (anti-OOM), duplicate/out-of-order resilience, and deterministic `LossyChannelSim` verifying 100% lossless recovery under 15%–25% packet loss + burst drops + reordering + duplicates.
- **RFC 5389 STUN / ICE-lite & Anti-Amplification Cookie (`src/ice.lin`)**:
  - Full STUN Binding Request/Success/Error codec supporting IPv4 & IPv6 `XOR-MAPPED-ADDRESS`, `SOFTWARE`, `NONCE`, and mandatory `FINGERPRINT` CRC32 verification.
  - Constant-time HMAC-SHA256 stateless anti-amplification cookie (`IssueAntiAmplificationCookie` / `VerifyAntiAmplificationCookie`) defending against UDP reflection attacks.
  - Sans-IO `IceLiteAgent` managing direct STUN probes and automatic TURN relay fallback on timeout.
- **HoL-Free Multi-Stream Mux & AIMD Controller (`src/mux.lin`)**:
  - Independent bounded per-`streamId` receive queues (`MuxSession`, `--race` thread-safe) eliminating cross-stream head-of-line blocking, paired with RFC 6298 RTT smoothing, integer AIMD congestion control, and automatic adaptive `parityShards` escalation under packet loss.

## Benchmarks (`lin bench --opt speed --samples 5 --time 200ms .`, `Lin 0.22.0-rc.1`, `aarch64-macos`)

| Benchmark | `0.1.1` | `0.1.2` | Speedup | Throughput (`0.1.2`) | B/op | allocs/op |
|---|---:|---:|---:|---:|---:|---:|
| `BenchFrameSealOpen1KB` | `1.7 us` | `1.3 us` | `1.31x` | `745.9 MB/s` | `0 B` | `0` |
| `BenchFrameSealOpen16KB` | `7.8 us` | `6.6 us` | `1.18x` | `2.32 GB/s` | `0 B` | `0` |
| `BenchFecGroup10_4Recover` (10×1KB, 4 lost) | `263.8 us` | `197.7 us` | `1.33x` | `49.4 MB/s` | `29.5 KB` | `60` |
| `BenchStunEncodeDecode` | `1.8 us` | `1.4 us` | `1.29x` | — | `130 B` | `4` |
| `BenchReplayWindowCheck` | `9.7 ns` | `6.6 ns` | `1.47x` | — | `0 B` | `0` |

## License

Apache-2.0 — see [LICENSE](LICENSE).
