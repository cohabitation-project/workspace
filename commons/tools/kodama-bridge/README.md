# kodama-bridge

Puts the Hardware Lab robot on the Commons so an authenticated operator can drive it from anywhere — **without
exposing the robot's home network**. The bridge runs on the robot's box, dials *out* to the Commons, and holds a
WebSocket open. The Commons never reaches into your LAN; it only hands this bridge commands from whoever currently
holds the driving lease.

## What it talks to

- **Up** to the Commons: `wss://cohabi.org/robot-bridge-ws`, authenticated by a shared secret.
- **Down** to your local gateway only: `http://localhost:8275` — `/cmd`, `/stop`, `/wake`, `/status`,
  `/camera/snapshot`. It **never** calls the gateway's local `/send` fallback. The camera IP (192.168.1.165) and
  movement board (192.168.1.166) stay entirely behind your gateway; this bridge never speaks them, and neither
  does the Commons.

## One-time setup

1. **On the server** (a human act, then a restart):
   - Set a strong shared secret: either `ROBOT_BRIDGE_SECRET=...` in the Commons env, or write it to
     `data/commons/robot/bridge-secret` (chmod 600).
   - Turn the gate on: `node commons/admin.mjs robot-on`, then `pm2 restart commons`.
   - The relay stays **off** until *both* the secret is set and the gate is on.

2. **On the robot box:**
   ```sh
   cd commons/tools/kodama-bridge
   npm install
   ROBOT_BRIDGE_SECRET=<same secret as the server> \
   COMMONS_WS=wss://cohabi.org/robot-bridge-ws \
   GATEWAY=http://localhost:8275 \
   node bridge.mjs
   ```
   You should see `connected`. If the secret is wrong the server refuses the socket (401) and the bridge retries.

## Environment

| var | default | meaning |
|---|---|---|
| `ROBOT_BRIDGE_SECRET` | *(required)* | must match the server's secret |
| `COMMONS_WS` | `wss://cohabi.org/robot-bridge-ws` | the Commons bridge endpoint |
| `GATEWAY` | `http://localhost:8275` | your local robot gateway |
| `GATEWAY_OPERATOR` | `bridge` | the `X-Operator` the local gateway sees (remote identity is enforced upstream) |
| `SNAPSHOT_MS` | `1000` | how often to push a camera frame up |

## Safety notes

- **Before any remote driving:** verify the robot's **physical** STOP and enable switch work. The relay fails
  closed (movement blocks when the bridge goes stale), but the physical switch is the real backstop.
- One operator at a time; the Commons enforces the lease. STOP is available to the operator and to any steward.
- Camera frames live in memory on the server and are never written to disk.
- Keep the secret out of any repo. Rotate it (change on both ends, restart) if it is ever exposed.
