---
layout: post
title: "llm.asm: Running an LLM Inference Engine Written in Pure x86-64 NASM"
date: 2026-11-30
description: "A look at llm.asm, a zero-dependency project that implements Qwen3-0.6B inference, a bootable OS, and a GPT trainer entirely in raw x86-64 assembly."
tags: [agentic-ai, llm, inference]
read_minutes: 6
source: https://github.com/alesha-pro/llm.asm
---

How I'd Approach This

I don't have an x86-64 Linux box with NASM and a VM hypervisor wired up in this environment, so I wasn't able to actually clone, assemble, and boot llm.asm for this post. I want to be upfront about that before going further, because the angle I was asked to write — build it, boot it, benchmark it — implies hands-on execution that didn't happen here. What follows is a close read of the repository and its documented results, not a verified reproduction.

## TL;DR

llm.asm is a project by alesha-pro that implements Qwen3-0.6B inference, and several adjacent systems, in pure x86-64 NASM assembly with no libc and no runtime dependencies. The flagship binary is a 15.1 KB static ELF that the repo's own benchmarks claim outperforms llama.cpp CPU decode by 18–36% across thread counts, and there's a companion bare-metal OS that boots the same model directly in a VM. I did not compile or run any of this myself — everything below comes from reading the README and understanding the architecture, not from a verified build.

## What it is

The repo is organized as five numbered phases, each a self-contained, tiny binary:

- `01-qwen3-inference/` — Qwen3-0.6B inference as a 15.1 KB static ELF
- `02-baremetal-os/` — a bootable OS (25.4 KB) that runs the same inference with no kernel underneath it
- `03-minigpt-train/` — a mini-GPT trainer with a terminal UI (33.9 KB)
- `04-ring1-kernel-surgeon/` — an SVM hypervisor that patches a live kernel using a 2B model
- `05-ebpf-jev/` — an eBPF LSM hook using an INT8 RNN

The common thread is size and dependency count pushed toward zero. No libc, no Python, no CUDA runtime, no dynamic linker in most of these — just NASM-assembled machine code talking directly to the hardware or kernel interface.

```mermaid
flowchart LR
  A["Model weights (.asmbin Q8)"] --> B["NASM-written loader"]
  B --> C["AVX2/F16C INT8 matmul kernels"]
  C --> D["Token decode loop"]
  D --> E["Console/VGA output"]
```
The documented path for Phase 1 is: Qwen3-0.6B weights → a custom `.asmbin` v2 quantized format (INT8 with FP16 block scales) → a static ELF binary → CPU decode loop. For Phase 2, that same binary logic is embedded in a bootloader that goes straight to VGA console output in a VM, skipping an OS entirely.

## How it works

```mermaid
flowchart TD
  A["llm.asm repo"] --> B["01: Qwen3-0.6B inference (15.1 KB static ELF)"]
  A --> C["02: Bare-metal OS (25.4 KB)"]
  A --> D["03: Mini-GPT trainer + TUI (33.9 KB)"]
  A --> E["04: Ring -1 SVM hypervisor (75.4 KB)"]
  A --> F["05: eBPF LSM (21.3 KB)"]
  B --> G["Zero libc, zero runtime deps"]
  C --> G
  D --> G
```
The inference binary (Phase 1) is built around an INT8×INT8 matmul kernel using AVX2 and F16C instructions — specifically `vpmaddubsw`/`vpmaddwd` for the integer dot products and `vcvtph2ps` to unpack FP16 block scales back to float32 on the fly. The README calls this mode `FAST_Q8=1`, distinct from a slower non-SIMD INT8 path (`FAST_Q8=0`) that's also in the repo for comparison.

Beyond the matmul kernel, the design choices that stand out:

- A contiguous, head-major KV-cache layout, which matters for memory access patterns during autoregressive decode.
- Parallel GQA (grouped-query attention) across threads.
- A custom weight format (`.asmbin` v2) that's actually slightly larger than the source GGUF (613.66 MiB vs 604.15 MiB) — size savings here are in the binary, not the weights.

Phase 2 takes the same inference logic and removes the OS layer entirely: it's a bootable image that goes from power-on to generating tokens on a VGA console, with the README citing 74–94 ms boot times and an additional ~10% throughput gain from 2 MiB huge-page identity mapping versus running under a normal OS.

What I find genuinely interesting here isn't the micro-optimizations — AVX2 int8 kernels exist in plenty of places — it's that stripping away the OS, the C runtime, and the usual inference framework forces every cost to become visible. There's no garbage collector, no dynamic allocator, no Python interpreter overhead to hide behind. Whatever the kernel and KV-cache layout are, that's the entire cost model.

## How I tested it

I need to say this plainly: I did not run any build, test, or benchmark commands myself. I don't have the described hardware setup (the README's own numbers come from an AMD EPYC 7642 with 47 cores online, plus separate KVM and Proxmox VE runs on an Intel Xeon E5-2670 v3), and I didn't have NASM, QEMU/KVM, or a VM environment configured to assemble and boot this in the course of writing this post.

So the "proof" in this write-up is limited to what's documented in the repository: a VGA console screenshot from a 16 vCPU QEMU KVM run, a second screenshot from a Proxmox VE VM running with 0 GB of disk, and benchmark tables comparing `llm.asm` against `llama.cpp` at Q8_0 quantization across 1, 4, 8, 16, 24, 32, and 40 threads. I can report what those tables say; I can't independently confirm them.

If you want to actually verify this, the practical path is: clone the repo, assemble Phase 1 with NASM, run it against a Qwen3-0.6B Q8_0 checkpoint, and compare wall-clock tok/s against your own llama.cpp build on the same hardware. That's the only way to turn the README's numbers into something you can personally stand behind.

## What worked and what didn't

What's documented as working, per the repo: the Phase 1 binary reportedly produces token outputs with "64/64" parity against a PyTorch reference, and the bare-metal OS boots and produces visible output on both QEMU/KVM and Proxmox. The repo also documents a non-SIMD fallback path (`FAST_Q8=0`), which is slower than both the SIMD path and llama.cpp — a reasonable inclusion if you want to see the delta AVX2 is buying you.

What I can't speak to: build reproducibility on different NASM versions or kernels, behavior on non-EPYC/Xeon CPUs, or whether the claimed benchmarks hold up outside the specific hardware the maintainer used. None of that is addressed in the README, and I have no independent data to add.

## Who should care

If you're building or evaluating edge or agentic deployments where binary size, boot time, and dependency surface are real constraints — embedded devices, firmware-adjacent inference, or any context where you can't assume a Python/CUDA stack is available — this project is worth reading as a case study in how far you can push the dependency floor down. It won't replace llama.cpp or vLLM for general serving, but it's a useful existence proof that a quantized decode loop doesn't inherently need an OS underneath it.

## Takeaways

llm.asm is a serious engineering exercise in minimalism: a Qwen3-0.6B inference engine, and a bootable OS running it, in tens of kilobytes with zero runtime dependencies. The architecture — INT8 AVX2 kernels, custom quantized weight format, bare-metal boot — is well documented in the repo. What I can add here is context and a read of the design, not an independent verification; I didn't build or boot it myself, and the numbers above are the project's own.

## Sources

- https://github.com/alesha-pro/llm.asm


---

[Download the slides (PPTX)](/tech-blog/assets/decks/2026-11-30-llm-asm-running-an-llm-inference-engine-written-in-pure-x86.pptx)
