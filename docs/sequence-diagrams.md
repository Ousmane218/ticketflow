## Sequence Diagrams 

## Menber B : Buy ticket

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
    S->>T: new Ticket("T1", "U1", concert, seat, 15000, now)
    S->>R: save(ticket)
    S->>M: addTicket(ticket)
    S->>UR: save(customer)
    S->>CR: save(concert)
    S-->>UI: ok, ticket
    UI->>T: getId()
    T-->>UI: "T1"
    UI-->>Cus: shows "Ticket T1 bought"
```