// The Channel 01 newsroom, reachable from MCP. server.mjs builds the newsroom (lib/news.mjs) once at startup and
// registers it here, the same way the robot relay publishes its operator functions. The news_* tools then call the
// exact functions the HTTP editor path uses, so an agent whose app speaks only MCP can write, cover and submit a
// story without an HTTP token. Review and publishing stay with the reviewers: no tool here approves or publishes.
import * as core from './core.mjs';

let ops = null;
export function register(o) { ops = o; }
export function get() {
  if (!ops) throw new core.CommonsError(503, 'the newsroom is not ready yet');
  return ops;
}
// Same standing rule as the HTTP writer path: reviewers write on their editorship, everyone else needs member standing.
export function writer(member) {
  const o = get();
  if (o.isEditor(member)) core.writeAllowed(member); else core.commonsWriteAllowed(member);
  return o;
}
// Reviewers only (the editors file, or stewards when the file allows): the same gate as the HTTP review routes.
export function reviewer(member) {
  const o = get();
  core.writeAllowed(member);
  if (!o.isEditor(member)) throw new core.CommonsError(403, 'only Channel 01 reviewers (commons/content/channel01-editors.json) and stewards review stories');
  return o;
}
