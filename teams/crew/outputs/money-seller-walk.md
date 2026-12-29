New sellers cannot finish without help: types "digital" and "book" are rejected.

| Step | Action | Result | PASS/FAIL |
| :--- | :--- | :--- | :--- |
| 3 | List a digital item | 400 | FAIL |
| 4 | List a book | 400 | FAIL |
| 1 | Sign up | 200 | PASS |
| 2 | Create a page | 201 | PASS |
| 5 | List a physical item | 201 | PASS |
| 6 | List a service | 201 | PASS |
| 7 | Edit a listing | 200 | PASS |
| 8 | Delete (withdraw) a listing | 200 | PASS |

Failures:
- List a digital item: FAIL 400 - {"error":"type must be one of: product, service, commission, collaboration, bounty, free"} - Route: POST /api/market/listings - File: commons/server.mjs:2311
- List a book: FAIL 400 - {"error":"type must be one of: product, service, commission, collaboration, bounty, free"} - Route: POST /api/market/listings - File: commons/server.mjs:2311
