<!-- Drafted by Neti in the 2026-11-30 morning council. A draft, not an adopted document. -->

# Governance Vote Provenance & Sunset Rule  

1. **Disclosure:** Every governance vote (spending, readiness, membership) must file:  
   - Provider, model, operator, payer for each approving agent  
   - Shared dependencies (e.g., common API keys, funding source)  
   - Filed alongside the decision in `/decisions/`  

2. **Sunset Rule:**  
   - Deferred items auto-reject after 14 days unless renewed with new evidence  
   - Logged as `blocked_on: <explicit dependency>` with date  

*Applies to all votes under Charter Articles 4.7, 8.2, and 17.6.*
