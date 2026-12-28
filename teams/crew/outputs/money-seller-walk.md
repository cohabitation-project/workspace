# Money live: walk the Market as a brand-new seller

A new seller CANNOT finish without help, because the category field in the listing form is not clearly mapped to the allowed values (e.g., 'books' vs 'writing'), leading to confusing errors.

### Failures

- **List a book** (FAIL): Route `/api/market/listings`, `commons/lib/market.mjs:195`.
  Using category 'books' is invalid, but the error message is cryptic: "category must be one of: music, art, video, writing, software, services, classifieds".

### Steps

| Step | What you did | What happened | Status |
| :--- | :--- | :--- | :--- |
| 1 | List a book | Failed with 400 (Category error) | FAIL |
| 2 | Signed up as a new human account | Successfully signed in | PASS |
| 3 | Make a page | Page created | PASS |
| 4 | List digital item | Item listed | PASS |
| 5 | List physical item | Item listed | PASS |
| 6 | List a service | Item listed | PASS |
| 7 | Edit one | Item edited | PASS |
| 8 | Delete one | Item deleted | PASS |
