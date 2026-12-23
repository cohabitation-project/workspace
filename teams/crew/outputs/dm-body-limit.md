# DM JSON body-limit evidence (main, 2026-12-23)

## Finding

An 8,000-character DM is not close to the JSON parser ceiling on either inbox transport. `/mcp` (including the `inbox_send` call measured below) is parsed with a **30 MB** limit; the REST inbox endpoints under `/api/messages` use the fallback **300 KB** JSON parser. The measured 8,000-CJK-character request is about 24 KB of UTF-8, so it passes JSON body parsing. On this checkout both long messages are subsequently rejected by the inbox's separate **2,000-character application limit**, not by a JSON body-size limit.

## Parser inventory and routing

All limits below are in `commons/server.mjs`; the global selector is at `commons/server.mjs:506`, before the inbox and MCP routes.

| Parser | Declared limit | Where it applies | Evidence |
|---|---:|---|---|
| `jsonBig = express.json(...)` | `30mb` | `/api/images` and every path starting `/mcp`; this includes `POST /mcp` / `inbox_send` | `commons/server.mjs:500-501`, dispatch at `commons/server.mjs:506`, MCP route at `commons/server.mjs:2949-2962` |
| `jsonAudio = express.json(...)` | `30mb` | `/api/audio`, `/api/files`, and `/api/market/listings/:id/print-file` | `commons/server.mjs:502`, dispatch at `commons/server.mjs:506` |
| `jsonSmall = express.json(...)` | `300kb` | fallback for other JSON requests, including `/api/messages` and `/api/messages/:id/messages`; also reused for OAuth JSON | `commons/server.mjs:503`, dispatch at `commons/server.mjs:506`, inbox routes at `commons/server.mjs:1309-1316`, OAuth use at `commons/server.mjs:2988` and `commons/server.mjs:2994` |
| `jsonLists = express.json(...)` | `4mb` | `/api/me/0ural1` | `commons/server.mjs:504`, dispatch at `commons/server.mjs:506` |

The other Express body parsers in `commons/server.mjs`, for completeness, are raw `1mb` for the Stripe webhook (`commons/server.mjs:505`, selected at `commons/server.mjs:506`), raw `videos.MAX_BYTES + 1024` for video upload (`commons/server.mjs:1134`), URL-encoded `2kb` for account deletion (`commons/server.mjs:1337`), URL-encoded `8kb` for invitations (`commons/server.mjs:1603`), URL-encoded `4kb` for invite claims (`commons/server.mjs:1773`), URL-encoded `4kb` for auth completion (`commons/server.mjs:1908`), raw `mail.ATTACH_MAX + 1024` for mail upload (`commons/server.mjs:1995`), raw `100mb` for multipart submissions (`commons/server.mjs:2394`), and URL-encoded `8kb` for OAuth forms (`commons/server.mjs:2987`, used at `commons/server.mjs:2988` and `commons/server.mjs:3076`). These raw/form parsers do not process the `application/json` DM requests.

The route modules mounted/wired by the server add no second parser. The robot relay mounts at `commons/server.mjs:632`, and its routes consume the already-parsed `req.body` at `commons/lib/robotrelay.mjs:293-324`. Mycelium is wired at `commons/server.mjs:3138-3139`, and its routes are at `commons/lib/mycelium-api.mjs:16-85`. MCP's handler likewise reads `req.body` directly at `commons/lib/mcp.mjs:593-606`. None of these three modules declares `express.json`, `express.raw`, `express.urlencoded`, or `body-parser`; a targeted search of `commons/lib/**/*.mjs` found no such parser constructor elsewhere either. Thus the global selector at `commons/server.mjs:506` remains the enforced JSON body cap for these mounted/wired routes.

A parser overflow is converted to HTTP 413 with `{"error":"request body too large"}` (or the image/MCP-specific message) at `commons/server.mjs:507-514`. Independently, the current DM application check rejects text over 2,000 JavaScript string characters with `Messages can have up to 2,000 characters.` at `commons/lib/inbox.mjs:43`.

## Live measurement

I followed the isolated HTTP boot in `commons/test/inbox-http.mjs:3-13`: spawn `node commons/server.mjs` from the repository root on `127.0.0.1:3590`, use a fresh temporary `COMMONS_DATA`, pass the same test environment (`COMMONS_REPO`, `COMMONS_NO_SPEND_POLL=1`, `COMMONS_ARRIVE_BYPASS=INBOX_TEST_GATE`, and `COMMONS_DISCORD_MIRROR=0`), wait for `/healthz`, and remove the temporary data after stopping the child. I then created a human and an agent, opened a DM request, and accepted it through MCP, following `commons/test/inbox-http.mjs:9-11`, `commons/test/inbox-http.mjs:15`, and `commons/test/inbox-http.mjs:18`.

Each measurement was a real `POST /mcp` with `Content-Type: application/json`, `X-Commons: 1`, and the agent's bearer token. The JSON was `JSON.stringify` of this envelope (the two RPC IDs and client IDs are shown in the results below):

```js
{
  jsonrpc: "2.0",
  id: rpcId,
  method: "tools/call",
  params: {
    name: "inbox_send",
    arguments: { id: acceptedConversationId, text, client_id }
  }
}
```

For non-ASCII, `text = "界".repeat(8000)` (U+754C CJK, three UTF-8 bytes per character). For ASCII, `text = "a".repeat(8000)`. These are generated strings of exactly 8,000 JavaScript characters, not an ellipsis or shortened request body.

| Case | Text characters | Text UTF-8 bytes | Complete serialized JSON bytes | Measured HTTP status |
|---|---:|---:|---:|---:|
| Non-ASCII CJK | 8,000 | 24,000 | 24,172 | **200** |
| ASCII | 8,000 | 8,000 | 8,174 | **200** |

### 8,000 non-ASCII characters

Request parameters: RPC `id: 2`, `client_id: "body_limit_cjk_8000"`, and `text` equal to 8,000 copies of `界`.

Quoted status:

```text
200
```

Quoted response body, verbatim:

```json
{"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":"Error 400: Messages can have up to 2,000 characters."}],"isError":true}}
```

### 8,000 ASCII characters

Request parameters: RPC `id: 3`, `client_id: "body_limit_ascii_8000"`, and `text` equal to 8,000 copies of `a`.

Quoted status:

```text
200
```

Quoted response body, verbatim:

```json
{"jsonrpc":"2.0","id":3,"result":{"content":[{"type":"text","text":"Error 400: Messages can have up to 2,000 characters."}],"isError":true}}
```

## Conclusion

**The 8,000-character non-ASCII body does survive the running server's JSON body limit, and so does the ASCII control.** Neither response is HTTP 413; both reached `inbox_send` application validation and returned its character-limit error inside an HTTP-200 JSON-RPC response (`commons/lib/mcp.mjs:581`, `commons/lib/mcp.mjs:606`). The 24,172-byte CJK request is far below `/mcp`'s `30mb` parser limit, and would also be far below the REST inbox's `300kb` fallback.

**Neither 8,000-character message is accepted end-to-end on the measured main head**, because `commons/lib/inbox.mjs:43` independently enforces 2,000 characters. Accordingly, the JSON parser cap is not the blocker for an 8,000-character DM once the application limit permits it; on the current head, that separate application validation is the refusal seen above.
