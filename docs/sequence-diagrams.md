# Sequence Diagrams — TicketFlow

---

## Member B: Buy Ticket (Pierre)

```mermaid
sequenceDiagram
actor Cus as Customer
participant UI as salesScreen: SalesScreen
participant S as sales: SalesService
participant C as concert: Concert
participant M as buyer: Customer
participant SE as seat: StandardSeat
participant R as tickets: InMemoryRepository
participant UR as customers: InMemoryRepository
participant CR as concerts: InMemoryRepository
    Cus->>UI: chooses concert C1 and seat A1, clicks "Buy"
    UI->>S: buyTicket("U1", "C1", "A1", now)
    break purchase date is invalid
        S-->>UI: refused, reason
        UI-->>Cus: shows the reason
    end
    Note over S: finds customer U1 and concert C1 in the repositories
    S->>C: getSeatById("A1")
    C-->>S: seat
    S->>C: canSellTickets(now)
    C-->>S: true
    break concert cancelled or already started
        S-->>UI: refused, reason
        UI-->>Cus: shows the reason
    end
    S->>M: canBuy(concert)
    M-->>S: true
    break customer already has 5 tickets for this concert
        S-->>UI: refused, reason
        UI-->>Cus: shows the reason
    end
    S->>SE: book()
    SE-->>S: true
    break seat already sold
        S-->>UI: refused, reason
        UI-->>Cus: shows the reason
    end
    S->>SE: getPrice()
    SE-->>S: 15000
    create participant T as ticket: Ticket
    S->>T: new Ticket(id, "U1", concert, seat, 15000, now)
    S->>R: save(ticket)
    S->>M: addTicket(ticket)
    S->>UR: save(customer)
    S->>CR: save(concert)
    S-->>UI: { ok: true, ticket }
    UI->>T: getId()
    T-->>UI: ticketId
    UI-->>Cus: displays confirmation and ticketId
```

---

## Member C: Ticket Lifecycle (Ousmane Soumaré)

### 1. View My Tickets

```mermaid
sequenceDiagram
    actor Cus as Customer
    participant UI as myTicketsScreen: MyTicketsScreen
    participant TS as ticketService: TicketService
    participant TR as tickets: Repository(Ticket)
    participant T as ticket: Ticket

    Cus->>UI: opens "My tickets"
    UI->>TS: viewMyTickets(customerId)
    TS->>TR: findAll()
    TR-->>TS: Ticket[]
    loop for each ticket in Ticket[]
        TS->>T: getCustomerId()
        T-->>TS: ticketCustomerId
    end
    Note over TS: Keeps only tickets where ticketCustomerId === customerId
    TS-->>UI: matchingTickets: Ticket[]
    alt matchingTickets is empty
        UI-->>Cus: displays empty ticket state
    else customer has tickets
        UI-->>Cus: renders ticket cards with status (ACTIVE, USED, REFUNDED)
    end
```

### 2. Request Refund

```mermaid
sequenceDiagram
    actor Cus as Customer
    participant UI as myTicketsScreen: MyTicketsScreen
    participant TS as ticketService: TicketService
    participant TR as tickets: Repository(Ticket)
    participant CR as concerts: Repository(Concert)
    participant T as ticket: Ticket
    participant C as concert: Concert
    participant P as policy: RefundPolicy
    participant S as seat: Seat

    Cus->>UI: confirms refund for ticketId
    UI->>TS: requestRefund(ticketId, customerId, now)
    TS->>TR: findById(ticketId)
    TR-->>TS: ticket | undefined

    alt ticket not found, wrong owner, already REFUNDED, or USED
        TS-->>UI: { ok: false, reason }
        UI-->>Cus: displays rejection reason
    else ticket exists, belongs to customerId, and is ACTIVE
        TS->>T: getConcert()
        T-->>TS: concertRef
        TS->>CR: findById(concertRef.getId())
        CR-->>TS: concert | undefined

        alt concert not found or now is invalid (NaN)
            TS-->>UI: { ok: false, reason }
            UI-->>Cus: displays rejection reason
        else concert found and now is valid
            TS->>C: isCancelled()
            C-->>TS: cancelled: boolean
            Note over TS,P: Selects CancellationRefundPolicy if cancelled, else StandardRefundPolicy (via RefundPolicy interface)
            TS->>P: isEligible(ticket, concert, now)
            P-->>TS: eligible: boolean

            alt not eligible (standard 24-hour deadline passed)
                TS-->>UI: { ok: false, reason: "The 24-hour refund deadline has passed." }
                UI-->>Cus: displays rejection reason
            else eligible
                TS->>C: getSeatById(ticket.getSeat().getId())
                C-->>TS: seat | undefined
                TS->>P: calculateRefund(ticket)
                P->>T: getPrice()
                T-->>P: originalPrice
                P-->>TS: amount: number
                TS->>T: markAsRefunded()
                T-->>TS: true
                TS->>S: release()
                TS->>TR: save(ticket)
                TS->>CR: save(concert)
                TS-->>UI: { ok: true, amount }
                UI-->>Cus: displays refund confirmation and amount in FCFA
            end
        end
    end
```

### 3. Validate Entrance

```mermaid
sequenceDiagram
    actor Agent as Gate Agent
    participant UI as gateScreen: GateScreen
    participant TS as ticketService: TicketService
    participant TR as tickets: Repository(Ticket)
    participant CR as concerts: Repository(Concert)
    participant T as ticket: Ticket
    participant C as concert: Concert

    Agent->>UI: selects concertId, enters ticketId, submits
    UI->>TS: validateTicket(ticketId, concertId, now)
    TS->>TR: findById(ticketId)
    TR-->>TS: ticket | undefined

    alt ticket not found or ticket belongs to another concert
        TS-->>UI: { ok: false, reason }
        UI-->>Agent: displays Access denied and reason
    else ticket belongs to concertId
        TS->>CR: findById(concertId)
        CR-->>TS: concert | undefined
        TS->>C: isCancelled()
        C-->>TS: cancelled: boolean
        TS->>T: isRefunded() / isUsed()
        T-->>TS: statusFlags

        alt concert missing, concert cancelled, ticket refunded/used, or invalid now
            TS-->>UI: { ok: false, reason }
            UI-->>Agent: displays Access denied and reason
        else ticket is ACTIVE, concert is active, and now is valid
            TS->>C: getEntranceOpeningTime()
            C-->>TS: openingTime
            TS->>C: hasEnded(now)
            C-->>TS: ended: boolean

            alt now before openingTime or ended is true
                TS-->>UI: { ok: false, reason }
                UI-->>Agent: displays Access denied (entrance closed)
            else within entrance window (opening inclusive, end exclusive)
                TS->>T: markAsUsed()
                T-->>TS: true
                Note over TS: seat.release() is NOT called — the sold seat remains reserved
                TS->>TR: save(ticket)
                TS-->>UI: { ok: true }
                UI-->>Agent: displays Access granted
            end
        end
    end
```

---

## Supplemental Project Documentation: Concert Management Flows

*Note: The two sequence diagrams below were added as supplemental project documentation during final integration to cover the remaining two system use cases implemented in `ConcertService.ts`.*

### 4. Create Concert

```mermaid
sequenceDiagram
    actor Org as Organizer
    participant UI as organizerScreen: OrganizerScreen
    participant CS as concertService: ConcertService
    participant CR as concerts: Repository(Concert)
    participant C as concert: Concert

    Org->>UI: fills event details, schedule, and seats, submits
    UI->>CS: createConcert(id, title, artist, venue, opening, start, end, seats, now, genre)
    CS->>CR: findById(id)
    CR-->>CS: existing | undefined

    alt invalid fields/dates, duplicate id, empty seats, invalid schedule, past start, duplicate seat id, or invalid price
        CS-->>UI: { ok: false, reason }
        UI-->>Org: displays validation error reason
    else all validations pass
        create participant C
        CS->>C: new Concert(id, title, artist, venue, opening, start, end, seats, genre)
        CS->>CR: save(concert)
        CS-->>UI: { ok: true, reason, concert }
        UI-->>Org: refreshes dashboard with new concert
    end
```

### 5. Cancel Concert

```mermaid
sequenceDiagram
    actor Org as Organizer
    participant UI as organizerScreen: OrganizerScreen
    participant CS as concertService: ConcertService
    participant CR as concerts: Repository(Concert)
    participant C as concert: Concert

    Org->>UI: confirms cancellation of concertId
    UI->>CS: cancelConcert(concertId, now)
    CS->>CR: findById(concertId)
    CR-->>CS: concert | undefined

    alt concert not found
        CS-->>UI: { ok: false, reason }
        UI-->>Org: displays rejection reason
    else concert found
        CS->>C: getEntranceOpeningTime() / getStartDateTime() / getEndDateTime()
        C-->>CS: schedule dates
        alt any concert date or now is invalid (NaN)
            CS-->>UI: { ok: false, reason: "Invalid date provided." }
            UI-->>Org: displays rejection reason
        else all dates valid
            CS->>C: isCancelled()
            C-->>CS: cancelled: boolean
            CS->>C: hasStarted(now)
            C-->>CS: started: boolean

            alt already cancelled or already started
                CS-->>UI: { ok: false, reason }
                UI-->>Org: displays rejection reason
            else scheduled and not yet started
                CS->>C: cancelConcert()
                CS->>CR: save(concert)
                CS-->>UI: { ok: true, reason }
                UI-->>Org: refreshes dashboard (status = CANCELLED)
            end
        end
    end
```