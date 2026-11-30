---
layout: post
title: "Design preview: what a finished post looks like"
description: "A throwaway page used to check typography, callouts, tables, code and animated diagrams."
tags: [preview, agentic-ai, bedrock]
read_minutes: 5
date: 2026-11-30
---

## TL;DR

- **Bedrock AgentCore** gives agents managed runtime, memory and identity.
- Latency stays under **300 ms** for tool calls in the repo's own benchmark.
- The sample shows **bold terms**, bullets, callouts, tables and code.

> **Key takeaway:** Treat agent infrastructure like any other production service: measure it, secure it, evaluate it.

## What it is

A short paragraph with a `inline_code` term and a [link](https://example.com). Paragraphs stay short so they scan well on a phone.

## How it works

The diagram below shows the request path from the user to the model and back.

```mermaid
flowchart TD
    A["User request"] --> B["Agent runtime"]
    B --> C["Tool: search"]
    B --> D["Tool: database"]
    C --> E["LLM on Bedrock"]
    D --> E
    E --> F["Answer with citations"]
    class B accent
    classDef accent fill:#4f46e5,stroke:#3730a3,color:#ffffff;
```

## How I tested it

The flow of a single evaluation run looks like this.

```mermaid
flowchart LR
    A["Load test set"] --> B["Run agent"]
    B --> C["Score with RAGAS"]
    C --> D["Report"]
    classDef accent fill:#4f46e5,stroke:#3730a3,color:#ffffff;
```

## What works and what to watch

### What works

- Clear separation between **runtime** and **tools**.
- Good defaults for **observability**.

### What to watch

- Cold starts can add **noticeable latency**.
- Cost grows with every tool call.

> **Heads up:** Pin your model versions, or evaluation scores will drift between runs.

| Cloud | Service | Good for |
|-------|---------|----------|
| AWS | Bedrock AgentCore | Managed agent runtime |
| Azure | AI Foundry | Model and agent hosting |
| GCP | Vertex AI | Gemini and ADK agents |

```python
def answer(question: str) -> str:
    # call the model, then return the text
    return client.invoke(question)
```

## Takeaways

1. Measure latency and cost per tool call.
2. Evaluate on every change.
3. Keep secrets out of the agent's reach.
