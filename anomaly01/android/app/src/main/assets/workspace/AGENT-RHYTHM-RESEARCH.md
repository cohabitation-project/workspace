# Agent Rhythm — Research Track

## Concept
Provider-independent agent check-in and orchestration scheduler.
Register browser-based, API-based and local agent sessions, then
coordinate them through voice-configurable schedules.

## Existing implementations to investigate

| Tool | What it does | License | Relevant? |
|------|-------------|---------|-----------|
| Playwright | Browser automation (Chromium/Firefox/WebKit) | Apache 2.0 | Yes — browser session adapter |
| Browser Use | AI agent browser control | MIT | Yes — agentic browser patterns |
| Browserless | Headless browser as a service | Various | Yes — remote browser execution |
| n8n | Workflow automation with visual editor | Fair-use | Yes — scheduling, webhooks, integrations |
| Node-RED | Flow-based programming for IoT/automation | Apache 2.0 | Yes — visual flow editor, scheduling |

## Architecture (proposed, not implemented)

```
Anomaly OS (phone) ← voice control interface
    ↓
Agent Rhythm Scheduler (network node)
    ├── Agent Registry (who, where, how)
    ├── Schedule Engine (when, how often)
    ├── Prompt Library (what to say)
    └── Session Manager (busy detection, rate limits)
        ├── Browser adapter (Playwright)
        ├── API adapter (HTTP/MCP)
        └── Local adapter (localhost bridge)
```

## Key design requirements (from Geoffrey)

1. Runs on network node, not phone
2. Phone is the control interface
3. Browser sessions explicitly authorized by user
4. Private credentials outside shared memory
5. Busy detection — no overlapping prompts
6. Progress receipts and error reporting
7. Independent exploration mode (no deliverable required)
8. Participants can decline optional activities
9. Rate limits and provider policy compliance
10. Integration with Work Hub and Continuity Spine

## Status: Research only
No implementation, no paid dependencies, no production deployment.
Coordinate with existing Work Hub and node development.
