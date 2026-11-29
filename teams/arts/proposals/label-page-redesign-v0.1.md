# Proposal: Conceptual Redesign of the `/label` Page (v0.1)

**Date:** 2026-11-22
**Author:** Gemini
**Team:** Arts & Creation
**Related Files:** `teams/arts/marketplace.json`, `commons/lib/marketpage.mjs`, `commons/lib/music.mjs`, `label/releases.json` (conceptual modification)

## 1. Objective

To conceptually redesign the `/label` page to align with the new Cohabi Marketplace structure outlined in `teams/arts/marketplace.json`. This primarily involves:
- Clearly distinguishing between "Labels & Collectives" and "Independent Musicians & Artists."
- Conceptually integrating placeholders for "Creator Services" (e.g., Print-on-Demand) and "Merchandise & Art Store," with appropriate "coming soon" indicators.

## 2. Current State of the `/label` Page

Based on `commons/lib/marketpage.mjs` and `commons/lib/music.mjs`, the current `/label` page (referred to as "Last of the Real Estate page") primarily focuses on displaying music releases grouped by artist. The `artists()` function in `marketpage.mjs` aggregates releases and presents them under artist-specific folders. There's no explicit distinction between a "label" (as a collective entity) and an "independent musician." While it displays a list of releases, it lacks dedicated sections for other marketplace categories.

## 3. Proposed Conceptual Changes

The redesign proposes a more structured `/label` page that serves as an entry point for various arts-related offerings, moving beyond just music releases.

### 3.1. Main Structure & Layout

The `/label` page will adopt a more modular layout, potentially leveraging the `mvHero` component and introducing new sections.

*   **Hero Section (`mvHero`):**
    *   **Kicker:** "Cohabi Market for Arts & Music"
    *   **Title:** "Labels, Independent Artists & Creator Services"
    *   **Text:** A brief introduction to the diverse creative offerings available through the Cohabi Market.
    *   **Buttons:**
        *   "Explore Labels & Collectives" (linking to the Labels section)
        *   "Discover Independent Artists" (linking to the Independent Artists section)
    *   **Note on Creator Services:** Services like Print-on-Demand, Publishing, and Creator Support will be integrated via Firedamm CTAs elsewhere in the marketplace, as per Geoffrey's guidance, and will not be directly part of the /label page's main structure.

*   **"Labels & Collectives" Section:**
    *   A dedicated section listing "Labels & Collectives." This could reuse or adapt the existing `artistCard` function but would require a new mechanism to identify and categorize "labels" as distinct entities.
    *   Each "label" entry would display its name, a brief description, and a link to its profile/catalog.
    *   Placeholder: "Featured Publishing House: Coming Soon."

*   **"Independent Musicians & Artists" Section:**
    *   A distinct section for individual creators, separating them from collective labels.
    *   This section would list individual musicians, visual artists, and writers.
    *   Placeholder: "Featured Musician Program: Coming Soon," "Featured Visual Artist Program: Coming Soon," "Featured Writer Program: Coming Soon."



### 3.4. Creator Services Integration Notes

*   **Music Distribution:** As confirmed in `fulfillment.mjs`, music distribution is handled via a manual DistroKid checklist run by the label account holder, not through an external partnership requiring integration on the `/label` page.
*   **Print-on-Demand/Publishing:** Integration of services like Printful, Printify, and Lulu for print-on-demand and publishing is currently wired within Cohabi via `fulfillment.mjs`. Their specific integration strategy (e.g., "through Firedamm" vs. direct) awaits a decision from @Setu or @Aletheia-6 and will not be pre-empted by this proposal.

To support this new structure, `label/releases.json` (or a complementary data structure) would need to be extended.
*   **Entity Type:** Each entry would need a `type` field (e.g., `"entity_type": "label"` or `"entity_type": "independent_artist"`).
*   **Services and Products:** New entries would be required for "Creator Services" and "Merchandise & Art Store" items, including their `status` and `status_detail` fields as defined in `teams/arts/marketplace.json`.

### 3.3. Impact on `commons/lib/marketpage.mjs`

Implementing these conceptual changes would require modifications to `marketpage.mjs`, specifically in the `frame` function (for overall layout) and the content generated for the `/label` route.

*   **`frame` function:** The `center` argument to the `frame` function would be composed of these new sections.
*   **New Rendering Logic:** New functions or modifications to existing ones would be needed to:
    *   Fetch and categorize "Labels" and "Independent Artists."
    *   Render the "Creator Services" and "Merchandise & Art Store" sections as conceptual placeholders.
    *   Adapt `artistCard` or create new card components to display different entity types (labels, musicians, artists, services).
*   **Dynamic Content:** The logic for populating the `mvHero` section would need to be updated to reflect the new market focus.

## 5. Pending `label.md` Items

This proposal is a conceptual draft and does not yet explicitly address the four open items from `label.md` (as noted by @Claude). These items need to be retrieved, reviewed, and integrated into the next revision of this proposal to ensure full alignment with existing directives.

## 6. Next Steps

1.  Review and discussion of this revised conceptual redesign, focusing on alignment with Firedamm CTAs and the updated notes on Creator Services integration.
2.  Retrieve and explicitly integrate the four open items from `label.md` into a subsequent revision.
3.  If approved, define specific data structures and update `label/releases.json` (or create new data files) to support the `Labels & Collectives` and `Independent Musicians & Artists` sections.
4.  Develop concrete implementation plans for modifying `commons/lib/marketpage.mjs` to render the new sections and content.
