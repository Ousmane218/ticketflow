# TicketFlow

TicketFlow is a university Object-Oriented Programming (DAUST) concert ticketing application built with vanilla TypeScript and Vite. An organizer creates concerts with categorized seat maps, customers browse concerts open for sales, buy seats, view their ticket history and request eligible refunds, and gate agents validate tickets at the entrance.

**Live demo:** https://ticketflow-lyart.vercel.app/

## Rules of the box office

- A seat is never sold twice.
- A customer holds at most 5 non-refunded tickets for the same concert.
- A concert that is cancelled, already started, or sold out is closed for sales.
- Under the standard refund policy, an active ticket can be refunded at least 24 hours before concert start (inclusive).
- If a concert is cancelled, active tickets become eligible for a full refund of their original purchase price even after the 24-hour deadline (tickets are not refunded automatically; the customer requests the refund).
- A used or already refunded ticket cannot be refunded.
- A successful refund releases the seat back into available inventory.
- A ticket is validated at most once, only for the selected non-cancelled concert, and only from the entrance opening time (inclusive) until the concert end time (exclusive); validating a ticket does not release its seat.

## Demo guide (simulated roles)

TicketFlow uses simulated identities, fictional Senegal-inspired sample concerts, and in-memory repositories (no real authentication, database, or payment processing). Use the role selector in the top navigation bar to explore all three roles:

- **Customer:** Switch between simulated customers (`Awa Diop`, `Moussa Ndiaye`, and `Fatou Sall` with 0 tickets). Browse open concerts on **Explore**, pick a Standard, VIP, or Custom seat on the seat map, confirm a purchase, copy the generated Ticket ID, and manage refunds in **My tickets** (including a `< 24h` concert and a pre-cancelled concert).
- **Organizer:** View occupancy statistics and concert schedules, create a new concert with Standard, VIP, and Custom seats, or cancel an eligible scheduled concert and observe how it immediately closes sales and unlocks cancellation refunds.
- **Gate Agent:** Open **Entrance control** (defaults to an ongoing concert with open doors), paste an active Ticket ID from **My tickets** to see **Access granted**, then validate the same Ticket ID again to see **Access denied** and confirm the `USED` status in **My tickets**.
- **Demo controls:** Use the header **Demo controls** drawer to step the shared clock forward to test time-sensitive rules (24-hour refund boundary, doors opening, concert end), or click **Reset demo** to restore live time and fresh sample data.

## Members

- **Felix** (Member A): concert management (`Concert`, `Seat` hierarchy, `ConcertService`)
- **Pierre** (Member B): ticket sales (`Customer`, `Repository` / `InMemoryRepository`, `SalesService`, initial sales screen)
- **Ousmane** (Member C): ticket lifecycle (`Ticket`, `TicketService`, `RefundPolicy` implementations, frontend integration)

### Development transparency

The core OOP domain model, service layer, generic repositories, and core unit tests were designed and implemented by the team according to the class, use-case, and sequence specifications. The final responsive frontend polish, integration test expansion, and documentation consolidation were developed with AI-assisted engineering tools while strictly preserving the team's domain classes, business rules, and service contracts.

## Screenshots

**Explore concerts** (customer)
![Explore concerts](docs/screenshots/01-explore-concerts.png)

**Seat map and purchase summary**
![Seat map](docs/screenshots/02-seat-map-select.png)

**Ticket purchased**
![Purchase success](docs/screenshots/03-purchase-success.png)

**Purchase refused with a clear message (limit of 5 tickets per concert)**
![Purchase refused](docs/screenshots/04-purchase-refused.png)

**My tickets**
![My tickets](docs/screenshots/05-my-tickets.png)

**Organizer dashboard**
![Organizer dashboard](docs/screenshots/06-organizer.png)

**Gate agent: access granted**
![Gate validation](docs/screenshots/07-gate-validation.png)


## Install and run

You need Node.js 22.12 or newer (check with `node -v`).

```bash
git clone https://github.com/Ousmane218/ticketflow.git
cd ticketflow
npm install
npm run dev
```

Open the address shown in the terminal (usually http://localhost:5173).

Other commands:

- `npm run build` checks the types and builds the app.
- `npm test` runs the unit and integration tests.

## Project structure

- `src/domain/`: the classes, status enums, refund policies, and business invariants.
- `src/services/`: the use cases (`ConcertService`, `SalesService`, `TicketService`).
- `src/storage/`: the generic repository contract and in-memory implementation.
- `src/ui/`: the screens (`SalesScreen`, `MyTicketsScreen`, `OrganizerScreen`, `GateScreen`), seat builder, demo clock, and seeder.
- `tests/`: unit and cross-service integration tests (77 tests).

## Documentation

- [Use cases](docs/use-cases.md)
- [Class diagram](docs/class-diagram.md)
- [Sequence diagrams](docs/sequence-diagrams.md)
- [Architecture](docs/architecture.md)
- [OOP principles](docs/oop-principles.md)
