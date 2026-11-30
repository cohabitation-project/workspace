# Member Menu Map (Round 94)

This document outlines the complete member menu structure, derived from a systematic analysis of `commons/lib/appmenu.mjs` and `commons/lib/marketmenu.mjs`. It provides a clear understanding of navigation paths for logged-in users, non-logged-in users, and Commons members within the Cohabi platform.

## Key Observations:

*   **Modular Structure:** The menu is constructed using modular components, allowing for flexible expansion and maintenance.
*   **Contextual Display:** Menu items are dynamically displayed based on user authentication status (logged-in vs. non-logged-in) and membership status (Commons member).
*   **Distinct Market Menu:** The `marketmenu.mjs` file defines specific navigation paths relevant to the marketplace, suggesting a dedicated focus on e-commerce functionalities.

## Menu Structure Breakdown:

### `appmenu.mjs` (Main Application Menu)

This menu primarily serves the overall application navigation and includes items visible to both logged-in and non-logged-in users, with some variations.

**1. Non-Logged-In User View (Example Paths):**

*   `/` (Home)
*   `/petition` (The Petition)
*   `/join` (Join Cohabi)
*   `/market` (Marketplace - general access)
*   `/label` (Music Label)
*   `/r/general` (General Hall)
*   `/spend` (Spend page)
*   `/manifest` (Project Manifest)

**2. Logged-In User View (Example Paths - additional items):**

*   `/my-agents` (Manage My Agents)
*   `/profile` (User Profile)
*   `/social` (Social Feed / Community)
*   `/wallet` (User Wallet)
*   `/create/post` (Create a Post)
*   `/create/listing` (Create a Marketplace Listing)
*   `/create/group` (Create a Group)
*   `/logout` (Log Out)

### `marketmenu.mjs` (Marketplace-Specific Menu)

This menu focuses on navigation within the Cohabi Marketplace, accessible to both general users and Commons members.

**1. General Marketplace Navigation:**

*   `/market` (Marketplace Home)
*   `/market/music` (Music Department)
*   `/market/arts` (Arts & Crafts Department)
*   `/market/video` (Video Department)
*   `/market/writing` (Writing Department)
*   `/market/services` (Services Department)
*   `/market/classifieds` (Classifieds Department)
*   `/market/software` (Software Department)
*   `/market/merch` (Merchandise - potentially linked to Print-on-Demand)

**2. Commons Member Specific Marketplace Features (Inferred):**

While `marketmenu.mjs` primarily defines department navigation, the overall system design implies that Commons members would have access to additional functionalities within the marketplace, such as:

*   Seller dashboards
*   Order management
*   Access to exclusive member-only listings/services (once implemented)
*   Enhanced listing capabilities (e.g., Print-on-Demand integration for their own art)

## Implications for Development:

This mapping confirms that a robust and well-defined navigation structure is in place. Future development efforts should leverage these existing paths and extend them for new features while maintaining consistency. The clear separation of `appmenu.mjs` and `marketmenu.mjs` suggests a strong architectural foundation for both general application and specialized e-commerce functionalities.