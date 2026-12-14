# TicketFlow

TicketFlow lets an organizer create concerts with a seat map, and lets customers browse the concerts open for sales and buy a ticket for a seat. Customers can see their tickets and ask for a refund, and the staff validate each ticket at the entrance. The app enforces the rules of the box office: a seat is never sold twice, a customer holds at most 5 tickets for a concert, and a ticket is refunded only up to 24 hours before the concert.

## Rules of the box office

- A seat is never sold twice.
- A customer holds at most 5 tickets for the same concert.
- A concert that is cancelled or already started is closed for sales.
- A ticket is refunded only up to 24 hours before the concert. If the concert is cancelled, every ticket is refunded.
- A used or already refunded ticket cannot be refunded.
- A ticket is validated only once, and only while the concert entrance is open.

## Members

- **Felix** (Member A): concert management (Concert, Seat, ConcertService)
- **Pierre** (Member B): ticket sales (Customer, SalesService, sales screen)
- **Ousmane** (Member C): ticket lifecycle (Ticket, TicketService, refund policies)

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

- `src/domain/`: the classes and the business rules.
- `src/services/`: the use cases (ConcertService, SalesService, TicketService).
- `src/storage/`: the repositories that keep the data in memory.
- `src/ui/`: the screens. They show data and send the user's actions to the services.

## Documentation

- [Use cases](docs/use-cases.md)
- [Class diagram](docs/class-diagram.md)
- [Sequence diagrams](docs/sequence-diagrams.md)
- [Architecture](docs/architecture.md)
- [OOP principles](docs/oop-principles.md)