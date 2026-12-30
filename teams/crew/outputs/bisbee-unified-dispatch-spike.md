# Bisbee Unified Dispatch Spike

## 1. Repo Comparison Table

| Feature | CoopCycle | RideFlow | LibreTaxi | Native (Bisbee) |
| :--- | :--- | :--- | :--- | :--- |
| Core Focus | Delivery | Rides | Rides | Unified Dispatch |
| Auth | Not checked | Not checked | Not checked | `commons/lib/auth.mjs` |
| Payouts | Not checked | Not checked | Not checked | `commons/lib/stripe.mjs` |
| Local Dispatch | Yes | Yes | Yes | Yes (v1) |

## 2. Copyleft Eligibility Note
The cooperative entity must be the legal owner of the platform to maintain copyleft compliance for local municipal delivery operations. Anomaly 01 LLC (as a potential developer/technical partner) may provide infrastructure but must formally transition control to the cooperative entity (a worker-owned or multi-stakeholder cooperative) to ensure democratic oversight and community ownership of the dispatch data and assets.

## 3. Concrete 1-Engine / 2-Tier Architecture

The system uses a single shared dispatch engine with two service tiers and a unified job state machine.

*   **Shared Data Model**: A single `Job` entity tracks state, type (Courier, Passenger, BulkFood), and status.
*   **Compliance & Tiering**: 
    *   **Tier 1 (Courier/Delivery)**: Lower barrier (older vehicle, e-bike). 
    *   **Tier 2 (Passenger)**: Higher compliance (TNC standards: AC, 4-door, license, insurance, background check).
    *   **Compliance Gate**: Arizona/small-town specific compliance requirements are verified at onboarding via `commons` auth workflows (Tier 2 requires additional documentation validation).
*   **Driver Tier Flags**: `driver.tier1_courier` (boolean), `driver.tier2_passenger` (boolean). Tier 2 drivers can enable Tier 1.
*   **Job State Machine**: `created` -> `accepted` -> `pickup` -> `en_route` -> `completed` -> `verified` (photo proof for courier).
*   **Infrastructure**:
    *   **Auth**: Utilizes `commons/lib/auth.mjs` for session management (e.g., `newToken` on line 13, `newLoginSecret` on line 14).
    *   **Payments**: Utilizes `commons/lib/stripe.mjs` for payouts (e.g., `call` on lines 33-44).

## 4. Build Cards (v1 Scaffold)

1.  **Card 1: Data Model Setup**: Create the `Job` schema in the database, including the Courier/Passenger/BulkFood job types and driver tier flags.
2.  **Card 2: Auth Integration**: Implement user onboarding flow using `commons/lib/auth.mjs` to ensure the courier/passenger tier selection is properly linked to the user session.
3.  **Card 3: Job State Machine**: Implement the core state machine for accepting jobs, courier pickup proof, and passenger ride completion.
4.  **Card 4: Stripe Payouts**: Configure Stripe connected accounts for drivers using `commons/lib/stripe.mjs`, ensuring payouts are split correctly based on the job type.
5.  **Card 5: Tier Logic**: Implement the dispatch logic that filters jobs based on the driver's enabled tiers.
6.  **Card 6: Proof-of-Delivery/Completion**: Add UI for Courier photo proof submission (delivery) and Passenger ride confirmation.
