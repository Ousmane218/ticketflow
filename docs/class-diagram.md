# Class diagram: TicketFlow (Concert Ticketing)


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

