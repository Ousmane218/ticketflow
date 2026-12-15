# Architecture — TicketFlow

*Supplemental project documentation describing TicketFlow's layered architecture, dependency injection wiring, shared state synchronization, and known limitations.*

---

## 1. Layered Architecture Overview

TicketFlow is organized into four distinct layers with strict separation of concerns:

| Layer | Directory / Files | Responsibility |
| --- | --- | --- |
| **Presentation** | `src/app.ts`, `src/ui/` | Renders screens (`SalesScreen`, `MyTicketsScreen`, `OrganizerScreen`, `GateScreen`), collects user input, and delegates all business actions to services. Does not enforce or duplicate business rules. |
| **Services** | `src/services/` | Orchestrates the seven application use cases (`ConcertService`, `SalesService`, `TicketService`), coordinates repositories, selects refund policies, and returns structured result objects. |
| **Domain** | `src/domain/` | Defines core entities (`Concert`, `Seat`, `StandardSeat`, `VipSeat`, `CustomSeat`, `Customer`, `Ticket`), status enums, `Identifiable`, and `RefundPolicy` implementations. |
| **Storage** | `src/storage/` | Defines the generic `Repository<T extends Identifiable>` contract and its `InMemoryRepository<T>` implementation backed by `Map<string, T>`. |

```mermaid
flowchart TB
    subgraph Presentation["Presentation Layer (src/app.ts, src/ui/)"]
        APP["AppController (Composition Root)<br/>src/app.ts"]
        CLK["AppClock (implements Clock)"]
        SS["SalesScreen"]
        MT["MyTicketsScreen"]
        OS["OrganizerScreen + SeatBuilder"]
        GS["GateScreen"]
    end

    subgraph Services["Service Layer (src/services/)"]
        CS["ConcertService"]
        SLS["SalesService"]
        TS["TicketService"]
    end

    subgraph Domain["Domain Layer (src/domain/)"]
        CON["Concert + Seat Hierarchy<br/>(StandardSeat, VipSeat, CustomSeat)"]
        CUS["Customer"]
        TKT["Ticket"]
        POL["RefundPolicy<br/>(StandardRefundPolicy, CancellationRefundPolicy)"]
    end

    subgraph Storage["Storage Layer (src/storage/)"]
        CR["InMemoryRepository&lt;Concert&gt;<br/>(also exposed as ConcertReader)"]
        CUR["InMemoryRepository&lt;Customer&gt;"]
        TR["InMemoryRepository&lt;Ticket&gt;"]
    end

    APP --> SS
    APP --> MT
    APP --> OS
    APP --> GS
    APP --> CLK

    SS --> SLS
    MT --> TS
    OS --> CS
    OS -. "read-only ConcertReader" .-> CR
    GS --> TS
    GS -. "read-only ConcertReader" .-> CR

    CS --> CR
    SLS --> CR
    SLS --> CUR
    SLS --> TR
    TS --> CR
    TS --> TR

    CS --> CON
    SLS --> CON
    SLS --> CUS
    SLS --> TKT
    TS --> CON
    TS --> TKT
    TS --> POL
```

---

## 2. Composition Root and Constructor Dependency Injection

`src/app.ts` acts as the single **composition root** via `createSharedContext()`. At startup (and whenever the user resets the demo), it creates **exactly one instance** of each shared dependency:

1. `InMemoryRepository<Concert>`
2. `InMemoryRepository<Customer>`
3. `InMemoryRepository<Ticket>`
4. `ConcertService(concertsRepo)`
5. `SalesService(concertsRepo, customersRepo, ticketsRepo)`
6. `TicketService(concertsRepo, ticketsRepo)`
7. `AppClock()`

These shared instances are passed down through **constructor dependency injection**:

- Services depend on the `Repository<T>` interface rather than instantiating repositories internally.
- Screens (`SalesScreen`, `MyTicketsScreen`, `OrganizerScreen`, `GateScreen`) implement the `Screen` interface (`render(): void`) and receive their required services and the shared `Clock` through their constructors.
- Because `ConcertService` only exposes `createConcert()` and `cancelConcert()`, `OrganizerScreen` and `GateScreen` receive the shared `concertsRepo` typed as the narrow read-only `ConcertReader` interface (`findAll()`, `findById()`) so they can list all concerts without mutating repository state or altering `ConcertService`.
- Initial demonstration data is populated by `seedDemoData()` (`src/ui/DemoSeeder.ts`) strictly through `ConcertService.createConcert()`, `SalesService.buyTicket()`, and `ConcertService.cancelConcert()`.

---

## 3. Cross-Role State Consistency

Because all three services and all four screens share the same in-memory repository instances and underlying domain object references, every operation is immediately visible across roles when screens re-render:

- **Purchase (`SalesScreen` -> `MyTicketsScreen` / `OrganizerScreen`):** `SalesService.buyTicket()` books the `Seat`, creates an `ACTIVE` `Ticket`, attaches it to `Customer`, and saves all three entities. Switching to `My tickets` immediately shows the ticket; switching to `Organizer` immediately updates seat occupancy.
- **Refund (`MyTicketsScreen` -> `SalesScreen`):** `TicketService.requestRefund()` marks the `Ticket` as `REFUNDED` and calls `seat.release()` on the shared `Seat` inside `Concert`. Returning to `Explore` immediately shows that seat as available for purchase again (when the concert is open for sales), and `Customer.canBuy()` immediately restores the customer's 5-ticket quota.
- **Cancellation (`OrganizerScreen` -> `SalesScreen` / `MyTicketsScreen` / `GateScreen`):** `ConcertService.cancelConcert()` updates the shared `Concert` to `ConcertStatus.CANCELLED`. It immediately disappears from `SalesService.browseConcerts()`, active tickets for that concert become eligible under `CancellationRefundPolicy`, and `TicketService.validateTicket()` rejects entry.
- **Entrance Validation (`GateScreen` -> `MyTicketsScreen` / `OrganizerScreen`):** `TicketService.validateTicket()` calls `ticket.markAsUsed()` without calling `seat.release()`. Switching to `My tickets` immediately displays the ticket as `USED`, and seat occupancy in `Organizer` remains unchanged.
- **Time-Dependent Concert Status (`AppClock` -> `OrganizerScreen` / `GateScreen`):** `Concert.getStatus(now)` dynamically returns `ConcertStatus.COMPLETED` when a `SCHEDULED` concert has ended (`hasEnded(now)`) without mutating its internal status field, while cancelled concerts always remain `ConcertStatus.CANCELLED` regardless of `now`. Passing `clock.now()` into `Concert.getStatus()` keeps live and simulated demo time consistent across all views.

---

## 4. Documented Limitations

TicketFlow is an academic OOP project running entirely in the browser. The following limitations are intentional or reflect current domain constraints:

1. **In-memory storage only:** Repositories use JavaScript `Map` instances in RAM. There is no backend API, database, or `localStorage` persistence; refreshing the page resets data to the seeded demo state.
2. **Simulated identities (no authentication):** Role switching (`Customer`, `Organizer`, `Gate Agent`) and customer switching (`Awa Diop`, `Moussa Ndiaye`, `Fatou Sall`) are simulated for demonstration purposes. There is no login, password handling, or server-side authorization.
3. **Simulated payments and refunds:** Ticket purchases and refunds do not connect to a real payment processor. Cancelling a concert does **not** automatically refund tickets—it makes active tickets eligible for a customer-initiated refund under `CancellationRefundPolicy`.
4. **Forward-only demonstration clock (`AppClock`):** Every service method accepts an explicit `now: Date` parameter rather than calling `new Date()` directly. `AppClock` defaults to live system time and allows stepping forward to demonstrate time-sensitive rules (24-hour refund boundary, doors opening, concert end) without monkey-patching global `Date`. Backward jumps are blocked to prevent inconsistent states with mutable in-memory objects; `"Reset demo"` re-initializes fresh repositories and restores live time.
5. **Non-exposed `Seat` metadata:** `Seat` stores `isAccessible` and `hasObstructedView` as `protected` fields without public getters; they can be passed into constructors during concert creation but are not readable on existing seat instances.
