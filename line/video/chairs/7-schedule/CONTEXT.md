# Chair 7: Scheduler
One job: a time for each post.

## Inputs
- This run: `in/brief.md`, `6-posts/`

Read nothing else.

## Process
1. Write `schedule.json`: `{"approved_by":null,"posts":[{"post":0,"at":"2027-01-04T17:00:00Z"}]}`. `post` is the position in `posts.json`, starting at 0.
2. Space posts on the same site at least 3 hours apart.

Don't approve anything. `approved_by` stays `null` until a person fills it in.

## Check
Every post has one time, and nothing is approved. `checks.mjs` decides, and writes `check.md`.
