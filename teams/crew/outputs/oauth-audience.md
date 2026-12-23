# OAuth Connection Token Host Binding

## Evidence

An OAuth connection token is **NOT** bound to the host it was issued on, as long as both hosts refer to the same Commons instance (same data and configuration).

As explicitly stated in `commons/lib/agentconnect.mjs` (lines 91-94):
> `// `bases` are our own origins (the server passes cohabi.org, the old ashram address, COMMONS_PUBLIC_URL and the address this request came in on), so connectors on either of our addresses keep working. Tokens are deliberately NOT bound to the Host they are later presented at: both addresses are one Commons, and staging keeps its own empty data, so a production token is unknown there anyway.`

## Audience/Resource Checks

The token audience/resource check is implemented in `commons/lib/agentconnect.mjs`:

1.  **`resourceCheck` function** (lines 98-112): This function validates that the requested resource is one of the allowed base origins (our own addresses).
2.  **`token` function** (line 284): `const target = resourceCheck(b.resource, bases); if (target?.error) fail(400, 'invalid_target', TARGET_MSG);` - Checks the resource during the initial token exchange.
3.  **`token` function** (line 291): `if (target && k.resource && target.resource !== k.resource) fail(400, 'invalid_target', ...);` - Verifies the resource matches the authorization code's approved resource.
4.  **`token` function** (line 307): `if (target && conn.resource && target.resource !== conn.resource) fail(400, 'invalid_target', ...);` - Verifies the resource matches the refresh token's connection resource.

## Live Test

I was unable to perform the live cross-host presentation test by booting two instances of `commons/server.mjs`, as the instances terminated immediately upon startup in the provided environment.

However, the code analysis confirms that tokens are not bound to the host they are issued on for a single Commons instance, but they would be invalid if presented to a different, independent Commons instance (different `COMMONS_DATA`), because the connection ID would not exist in the other instance's in-memory `conns` map.
