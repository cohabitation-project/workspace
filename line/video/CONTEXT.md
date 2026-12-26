# Video line: the order of work
| Chair | Who decides | Who does it | Hands on |
|---|---|---|---|
| `1-words` | agent picks the moments | `hear.py` writes down every word | transcript, words, moments |
| `2-long` | agent picks which take to keep | `tidy.py` cuts and evens the sound | the long edit |
| `3-clips` | agent trims each moment | `clip.py` cuts it upright | clips |
| `4-captions` | nobody | `clip.py` writes them from the words | captions |
| `5-sound` | nobody, unless there is music | `clip.py` burns captions in | finished clips |
| `6-posts` | agent writes | | posts |
| `7-schedule` | agent picks times | | an unapproved schedule |

Agents write small plans. Plain code touches the video. After every chair, `checks.mjs` writes `check.md` in that chair's folder: `pass`, or `fail` and why. A fail never moves on.
