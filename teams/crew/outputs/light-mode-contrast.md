# Light-Mode Contrast Sweep

Measured contrast for five public pages in light mode using Chromium/Puppeteer (WCAG AA: 4.5:1 body text, 3:1 large text).

## /
- H2: Pass (16.54:1)
- A.btn.outline: Pass (18.31:1)
- P.section-intro: Pass (12.96:1)
- A (Privacy Link): Pass (8.86:1)

## /welcome
- P: Pass (16.65:1)
- SPAN.cx-sub: Pass (12.95:1)
- BUTTON#si-go: Pass (17.74:1)

## /social
- SUMMARY: Pass (15.03:1)
- P.muted: Pass (6.12:1)
- **Fail**: A.btn (Sign up), 1.87:1, Colors: rgb(255, 252, 248) on rgb(233, 178, 93)
- A.fx-wmore: Pass (7.64:1)

## /store
- H1: Pass (14.43:1)
- **Fail**: P.crumbs, 2.75:1, Colors: rgb(154, 143, 126) on rgb(243, 238, 228)
- BUTTON.btn.small: Pass (3.56:1)
- DIV.store-name: Pass (16.04:1)

## /news
- P: Pass (21.00:1)
- DIV.eyebrow: Pass (9.74:1)
- BUTTON: Pass (11.66:1)
- BUTTON (Read story): Pass (13.25:1)
