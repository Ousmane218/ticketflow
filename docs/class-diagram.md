# Class diagram: TicketFlow (Concert Ticketing)

Domain, services and storage classes. UI components are left out.

Section 1 is a simple overview: the classes and the relationships between them. Section 2 is the complete diagram. Every class has its fields, constructor and methods, with their visibility (`+ - #`) and their types, and the classes are grouped by layer: services, storage, tickets and concerts. Section 3 documents the result types returned by the services.

The diagram shows the design as agreed by the group. It must be checked against the final code before submission.

## 1. Overview

```mermaid
classDiagram
    direction TB
    class Identifiable {
        <<interface>>
    }
    class ConcertService {
        <<service>>
    }
    class SalesService {
        <<service>>
    }
    class TicketService {
        <<service>>
    }
    class Repository~T~ {
        <<interface>>
    }
    class InMemoryRepository~T~
    class Concert
    class Seat {
        <<abstract>>
    }
    class StandardSeat
    class VipSeat
    class CustomSeat
    class Customer
    class Ticket
    class RefundPolicy {
        <<interface>>
    }
    class StandardRefundPolicy
    class CancellationRefundPolicy

    Seat <|-- StandardSeat
    Seat <|-- VipSeat
    Seat <|-- CustomSeat
    RefundPolicy <|.. StandardRefundPolicy
    RefundPolicy <|.. CancellationRefundPolicy
    Repository <|.. InMemoryRepository
    Concert "1" *-- "1..*" Seat : contains
    Customer "1" o-- "0..*" Ticket : holds
    Ticket "0..*" --> "1" Concert : is for
    Ticket "0..*" --> "1" Seat : reserves
    ConcertService "1" --> "1" Repository : concerts
    SalesService "1" --> "3" Repository : concerts, customers, tickets
    TicketService "1" --> "2" Repository : concerts, tickets
    TicketService ..> RefundPolicy : uses
    Identifiable <|.. Concert
    Identifiable <|.. Customer
    Identifiable <|.. Ticket
    Repository ..> Identifiable : T extends
```

## 2. Complete diagram

```mermaid
classDiagram
    direction TB

    class Identifiable {
        <<interface>>
        +getId() string
    }

    namespace Services {
        class ConcertService {
            <<service>>
            -concerts: Repository~Concert~
            +createConcert(id: string, title: string, artist: string, venue: string, entranceOpeningTime: Date, startDateTime: Date, endDateTime: Date, seats: Seat[], now: Date, genre?: string) CreateResult
            +ConcertService(concerts: Repository~Concert~)
            +cancelConcert(concertId: string, now: Date) CancelResult
        }
        class SalesService {
            <<service>>
            -concerts: Repository~Concert~
            -customers: Repository~Customer~
            -tickets: Repository~Ticket~
            +SalesService(concerts: Repository~Concert~, customers: Repository~Customer~, tickets: Repository~Ticket~)
            +browseConcerts(now: Date) Concert[]
            +buyTicket(customerId: string, concertId: string, seatId: string, now: Date) BuyResult
        }
        class TicketService {
            <<service>>
            -concerts: Repository~Concert~
            -tickets: Repository~Ticket~
            +TicketService(concerts: Repository~Concert~, tickets: Repository~Ticket~)
            +viewMyTickets(customerId: string) Ticket[]
            +requestRefund(ticketId: string, customerId: string, now: Date) RefundResult
            +validateTicket(ticketId: string, concertId: string, now: Date) ValidationResult
        }
    }

    namespace Storage {
        class Repository~T~ {
            <<interface>>
            +save(entity: T) void
            +findById(id: string) T | undefined
            +findAll() T[]
        }
        class InMemoryRepository~T~ {
            -entities: Map~string, T~
            +InMemoryRepository()
            +save(entity: T) void
            +findById(id: string) T | undefined
            +findAll() T[]
        }
    }

    namespace Tickets {
        class Customer {
            -id: string
            -name: string
            -tickets: Ticket[]
            +Customer(id: string, name: string)
            +getId() string
            +getName() string
            +getTickets() Ticket[]
            +findTicket(ticketId: string) Ticket | undefined
            +canBuy(concert: Concert) boolean
            +addTicket(ticket: Ticket) void
        }
        class Ticket {
            -id: string
            -customerId: string
            -concert: Concert
            -seat: Seat
            -price: number
            -purchasedAt: Date
            -status: TicketStatus
            +Ticket(id: string, customerId: string, concert: Concert, seat: Seat, price: number, purchasedAt: Date)
            +getId() string
            +getCustomerId() string
            +getConcert() Concert
            +getSeat() Seat
            +getPrice() number
            +getPurchasedAt() Date
            +getStatus() TicketStatus
            +isActive() boolean
            +isUsed() boolean
            +isRefunded() boolean
            +markAsUsed() boolean
            +markAsRefunded() boolean
        }
        class TicketStatus {
            <<enumeration>>
            ACTIVE
            USED
            REFUNDED
        }
        class RefundPolicy {
            <<interface>>
            +isEligible(ticket: Ticket, concert: Concert, now: Date) boolean
            +calculateRefund(ticket: Ticket) number
        }
        class StandardRefundPolicy {
            +isEligible(ticket: Ticket, concert: Concert, now: Date) boolean
            +calculateRefund(ticket: Ticket) number
        }
        class CancellationRefundPolicy {
            +isEligible(ticket: Ticket, concert: Concert, now: Date) boolean
            +calculateRefund(ticket: Ticket) number
        }
    }

    namespace Concerts {
        class Concert {
            -id: string
            -title: string
            -artist: string
            -supportingActs: string[]
            -genre: string
            -venue: string
            -entranceOpeningTime: Date
            -startDateTime: Date
            -endDateTime: Date
            -status: ConcertStatus
            -seats: Seat[]
            +Concert(id: string, title: string, artist: string, venue: string, entranceOpeningTime: Date, startDateTime: Date, endDateTime: Date, seats: Seat[], genre?: string)
            +getId() string
            +getTitle() string
            +getArtist() string
            +getVenue() string
            +getGenre() string
            +getSupportingActs() string[]
            +getStatus() ConcertStatus
            +getStartDateTime() Date
            +getEndDateTime() Date
            +getEntranceOpeningTime() Date
            +getSeats() Seat[]
            +getSeatById(seatId: string) Seat | undefined
            +getAvailableSeats() Seat[]
            +hasStarted(now?: Date) boolean
            +hasEnded(now?: Date) boolean
            +isCancelled() boolean
            +canSellTickets(now?: Date) boolean
            +cancelConcert() void
            +addSupportingAct(artistName: string) void
            +removeSupportingAct(artistName: string) void
        }
        class ConcertStatus {
            <<enumeration>>
            SCHEDULED
            CANCELLED
            COMPLETED
        }
        class Seat {
            <<abstract>>
            #id: string
            #section: string
            #row: string
            #seatNumber: number
            #basePrice: number
            #isAccessible: boolean
            #hasObstructedView: boolean
            #status: SeatStatus
            +Seat(id: string, section: string, row: string, seatNumber: number, basePrice: number, isAccessible?: boolean, hasObstructedView?: boolean)
            +getId() string
            +getSection() string
            +getRow() string
            +getSeatNumber() number
            +isAvailable() boolean
            +book() boolean
            +release() void
            +getPrice()* number
            +getLabel()* string
        }
        class SeatStatus {
            <<enumeration>>
            AVAILABLE
            SOLD
        }
        class StandardSeat {
            -comfortLevel: string
            +StandardSeat(id: string, section: string, row: string, seatNumber: number, basePrice: number, comfortLevel?: string, isAccessible?: boolean, hasObstructedView?: boolean)
            +getPrice() number
            +getLabel() string
        }
        class VipSeat {
            -loungeAccess: boolean
            -meetAndGreetIncluded: boolean
            -complimentaryDrink: boolean
            +VipSeat(id: string, section: string, row: string, seatNumber: number, basePrice: number, loungeAccess?: boolean, meetAndGreetIncluded?: boolean, complimentaryDrink?: boolean, isAccessible?: boolean, hasObstructedView?: boolean)
            +getPrice() number
            +getLabel() string
        }
        class CustomSeat {
            -categoryName: string
            +CustomSeat(id: string, section: string, row: string, seatNumber: number, basePrice: number, categoryName: string, isAccessible?: boolean, hasObstructedView?: boolean)
            +getCategoryName() string
            +getPrice() number
            +getLabel() string
        }
    }


    Repository <|.. InMemoryRepository
    Seat <|-- StandardSeat
    Seat <|-- VipSeat
    Seat <|-- CustomSeat
    RefundPolicy <|.. StandardRefundPolicy
    RefundPolicy <|.. CancellationRefundPolicy
    Concert "1" *-- "1..*" Seat : contains
    Customer "1" o-- "0..*" Ticket : holds
    Ticket "0..*" --> "1" Concert : is for
    Ticket "0..*" --> "1" Seat : reserves
    ConcertService "1" --> "1" Repository : concerts
    SalesService "1" --> "3" Repository : concerts, customers, tickets
    TicketService "1" --> "2" Repository : concerts, tickets
    ConcertService ..> Concert : creates
    SalesService ..> Ticket : creates
    TicketService ..> RefundPolicy : uses
    Concert ..> ConcertStatus
    Seat ..> SeatStatus
    Ticket ..> TicketStatus
    Identifiable <|.. Concert
    Identifiable <|.. Customer
    Identifiable <|.. Ticket
    Repository ..> Identifiable : T extends
```

## 3. Result types

The services never throw an error for a refused action. They return a result, which is a union type: `{ ok: true, ... }` when the action worked, `{ ok: false, reason: string }` when a rule refused it. The UI tests `ok` and shows `reason` as the message. These types are not classes, so they are not boxes in the diagram. They are derived from the agreed business rules, and each owner confirms the exact content.

```ts
type Failure = { ok: false; reason: string };

type CreateResult     = { ok: true; concert: Concert }                  | Failure;
type CancelResult     = { ok: true; concert: Concert }                  | Failure;
type BuyResult        = { ok: true; ticket: Ticket }                    | Failure;
type RefundResult     = { ok: true; ticket: Ticket; amount: number }    | Failure;
type ValidationResult = { ok: true; ticket: Ticket }                    | Failure;
```

- **`CreateResult`**, returned by `ConcertService.createConcert`. Success: the new `concert`. Refused when the concert code is already used, the title is empty, the start date is not in the future, or the list of seats is empty.
- **`CancelResult`**, returned by `ConcertService.cancelConcert`. Success: the cancelled `concert`. Refused when the concert does not exist, is already cancelled, or has already started.
- **`BuyResult`**, returned by `SalesService.buyTicket`. Success: the new `ticket`. Refused when the customer, the concert or the seat does not exist, when the concert is cancelled or has started, when the customer already has 5 tickets (not refunded) for this concert, or when the seat is already sold.
- **`RefundResult`**, returned by `TicketService.requestRefund`. Success: the refunded `ticket` and the `amount` to give back. Refused when the ticket does not exist, does not belong to the customer, is already used or refunded, or when the refund policy says it is too late (less than 24 hours before the start, unless the concert is cancelled).
- **`ValidationResult`**, returned by `TicketService.validateTicket`. Success: the validated `ticket`, now marked as used. Refused when the ticket does not exist, is for another concert, is already used or refunded, when the concert is cancelled, or when the entrance is not open (before `entranceOpeningTime` or after the end of the concert).

## 4. Known gaps to resolve before submission

1. **Getters (A):** `getTitle()`, `getArtist()`, `getVenue()`, `getGenre()`, `getSupportingActs()` in `Concert` and `getSection()`, `getRow()`, `getSeatNumber()` in `Seat` are drawn as agreed, but they are not in A's code yet. They must be added, by A or by a pull request.
2. **Concert (A):** the constructor now takes the seats as a required parameter and sets the status to SCHEDULED itself. A's code must follow. An empty list is still possible, so `createConcert` must refuse it, as the rule "at least one seat" requires.
3. **Concert (A):** `cancelConcert()` is `void` and takes no date, so it cannot check the rule "a started concert cannot be cancelled". `ConcertService.cancelConcert` must check `hasStarted()` before calling it.
4. **Concert (A):** the status `COMPLETED` is never set by any method, and `hasEnded()` already says the same thing.
5. **createConcert (A):** the signature is completed from the `Concert` constructor and the rules. It adds `now`, which the rule "the start date must be in the future" needs. Supporting acts are added afterwards with `addSupportingAct`. A must confirm.
6. **Constructors drawn but not delivered:** `StandardSeat` and `CustomSeat` follow the pattern of `Seat` and `VipSeat`. `ConcertService` and `Ticket` follow their fields.
7. **Ticket (C):** `Ticket` holds the objects `concert` and `seat`, and `markAsUsed()` and `markAsRefunded()` return `boolean` (false when the status is not ACTIVE), as agreed. C's code must follow. The refund policies must also refuse a ticket that is not ACTIVE.

## 5. Each relationship, and why

- **`Concert`, `Customer`, `Ticket` realize `Identifiable`:** the three classes have an id, and the repository needs `getId()` to store them. They share no code, only this ability, so it is an interface.
- **`Repository` depends on `Identifiable`:** `T extends Identifiable` means the repository only accepts objects that can give their id.
- **`InMemoryRepository` realizes `Repository`:** the services depend on the interface, so another storage (for example `localStorage`) would be one new class and no change in the services.
- **`StandardSeat`, `VipSeat`, `CustomSeat` extend `Seat`:** each is a seat. Booking, releasing and the status are shared in `Seat`. Only the price and the label differ.
- **`StandardRefundPolicy`, `CancellationRefundPolicy` realize `RefundPolicy`:** the two policies share no code, only the ability to say if a ticket is refundable and for how much.
- **`Concert` composes `Seat`, 1 to 1..\*:** a seat belongs to one concert and has no meaning without it, and a concert must have at least one seat to be sold.
- **`Customer` aggregates `Ticket`, 1 to 0..\*:** a customer holds their tickets, but a ticket also lives in the ticket repository and is kept after a refund, so the customer does not own its life.
- **`Ticket` is associated with `Concert`, 0..\* to 1:** a ticket is for exactly one concert, and a concert has many tickets. Only the ticket knows its concert, so the arrow points to `Concert`.
- **`Ticket` is associated with `Seat`, 0..\* to 1:** a ticket is for exactly one seat. Over time a seat can have several tickets (sold, refunded, sold again), but only one is active at a time. Only the ticket knows its seat.
- **`Concert`, `Seat`, `Ticket` depend on their status enumerations:** each status is a closed list of values used by one class.
- **Each service holds `Repository`:** `ConcertService` holds 1, `SalesService` holds 3 and `TicketService` holds 2, as fields.
- **`ConcertService` creates `Concert`, `SalesService` creates `Ticket`:** dependency, because each is created with `new` and saved, not kept as a field.
- **`TicketService` uses `RefundPolicy`:** it picks the policy from the concert status and calls it without knowing which one it is.
- **`RefundPolicy` depends on `Ticket` and `Concert`:** they are parameters of its methods, not fields.
- **`Customer` depends on `Concert`:** `canBuy` receives a concert as a parameter and does not keep it.
