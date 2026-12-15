# Object-Oriented Programming Principles in TicketFlow

This document explains how core Object-Oriented Programming (OOP) principles, UML modeling concepts, and supporting software design practices are applied in TicketFlow. Every code excerpt below is taken directly from the repository source code.

---

## Part 1 — Core OOP Concepts

### 1. Classes and Objects

A **class** is a blueprint that defines attributes (data) and methods (behavior). An **object** is a concrete runtime instance created from a class with `new`.

**Location:** `src/domain/Customer.ts` (lines 7–16) and `src/ui/DemoSeeder.ts` (lines 274–278)

```ts
export class Customer implements Identifiable {
    private readonly id:string
    private name: string
    private tickets : Ticket[]

    constructor(id : string, name : string) {
        this.id = id
        this.name = name
        this.tickets = []
    }
```

```ts
const customers = [
  new Customer('CUST-001', 'Awa Diop'),
  new Customer('CUST-002', 'Moussa Ndiaye'),
  new Customer('CUST-003', 'Fatou Sall'),
]
```

**Why it is useful in TicketFlow:** Each concert, seat, customer, and ticket is modeled as a real domain object rather than an unstructured plain object, keeping identity, state, and business rules bundled together.

---

### 2. Constructors

A **constructor** is a special method executed when an object is created. It initializes required state and can enforce invariants immediately upon instantiation.

**Location:** `src/domain/Concert.ts` (lines 18–44)

```ts
  constructor(
    id: string,
    title: string,
    artist: string,
    venue: string,
    entranceOpeningTime: Date,
    startDateTime: Date,
    endDateTime: Date,
    seats: Seat[],
    genre: string = ""
  ) {
    if (!seats || seats.length === 0) {
      throw new Error("A concert must have at least one seat.");
    }

    this.id = id;
    this.title = title;
    this.artist = artist;
    this.supportingActs = [];
    this.genre = genre;
    this.venue = venue;
    this.entranceOpeningTime = entranceOpeningTime;
    this.startDateTime = startDateTime;
    this.endDateTime = endDateTime;
    this.status = ConcertStatus.SCHEDULED;
    this.seats = seats;
  }
```

**Why it is useful in TicketFlow:** `Concert` cannot be constructed without at least one `Seat`, and its status always starts safely as `ConcertStatus.SCHEDULED`. Similarly, `Ticket`'s constructor clones `purchasedAt` (`new Date(purchasedAt.getTime())`) and initializes `status` to `TicketStatus.ACTIVE`.

---

### 3. Encapsulation

**Encapsulation** hides an object's internal state behind controlled public methods so external code cannot put the object into an invalid state.

**Location:** `src/domain/Ticket.ts` (lines 52–88)

```ts
    public getPurchasedAt(): Date {
        return new Date(this.purchasedAt.getTime());
    }

    public markAsUsed(): boolean {
        if (!this.isActive()) {
            return false;
        }

        this.status = TicketStatus.USED;
        return true;
    }

    public markAsRefunded(): boolean {
        if (!this.isActive()) {
            return false;
        }

        this.status = TicketStatus.REFUNDED;
        return true;
    }
```

**Why it is useful in TicketFlow:** A `Ticket` can never transition directly from `USED` to `REFUNDED` or from `REFUNDED` to `USED`, nor can it be validated twice. `getPurchasedAt()` returns a defensive copy so callers mutating the returned `Date` cannot corrupt the stored purchase timestamp. Likewise, `Seat.book()` refuses to book a seat that is already `SOLD`.

---

### 4. Access Modifiers and Immutability (`public`, `private`, `protected`, `readonly`)

- `private`: accessible only inside the declaring class.
- `protected`: accessible inside the declaring class and its subclasses.
- `public`: accessible from any caller (default in TypeScript when omitted).
- `readonly`: prevents reassigning the property after initialization in the constructor.

**Location:** `src/domain/Seat.ts` (lines 3–12) and `src/domain/Ticket.ts` (lines 6–14)

```ts
export abstract class Seat {
  protected readonly id: string;
  protected section: string;
  protected row: string;
  protected seatNumber: number;
  protected basePrice: number;
  protected isAccessible: boolean;
  protected hasObstructedView: boolean;
  protected status: SeatStatus;
```

```ts
export class Ticket implements Identifiable {
    private readonly id: string;
    private readonly customerId: string;
    private readonly concert: Concert;
    private readonly seat: Seat;
    private readonly price: number;
    private readonly purchasedAt: Date;
    private status: TicketStatus;
```

**Why it is useful in TicketFlow:** `Seat` uses `protected` so subclasses (`StandardSeat`, `VipSeat`, `CustomSeat`) can read `section`, `row`, `seatNumber`, and `basePrice` when implementing `getLabel()` and `getPrice()`, while outside callers still cannot mutate them. `Ticket` marks `id`, `customerId`, `concert`, `seat`, `price`, and `purchasedAt` as `private readonly` so historical purchase records remain immutable—only `status` can transition through `markAsUsed()` and `markAsRefunded()`.

---

### 5. Abstraction

**Abstraction** exposes only the essential contract of a component while hiding internal implementation details from callers.

**Location:** `src/storage/Repository.ts` (lines 1–7)

```ts
import type { Identifiable } from '../domain/Identifiable.ts'

export interface Repository<T extends Identifiable> {
  save(entity: T): void
  findById(id: string): T | undefined
  findAll(): T[]
}
```

**Why it is useful in TicketFlow:** `ConcertService`, `SalesService`, and `TicketService` depend on the abstract `Repository<T>` interface rather than knowing that `InMemoryRepository<T>` stores data inside a JavaScript `Map`. Storage could later be swapped for a database-backed repository without changing service logic.

---

### 6. Abstract Classes and Abstract Methods

An **abstract class** cannot be instantiated directly; it shares common state and concrete methods across subclasses while declaring **abstract methods** that every concrete subclass must implement.

**Location:** `src/domain/Seat.ts` (lines 3, 52–66)

```ts
export abstract class Seat {
  // ... shared protected fields and constructor ...

  book(): boolean {
    if (!this.isAvailable()) {
      return false;
    }
    this.status = SeatStatus.SOLD;
    return true;
  }

  release(): void {
    this.status = SeatStatus.AVAILABLE;
  }

  abstract getPrice(): number;
  abstract getLabel(): string;
}
```

**Why it is useful in TicketFlow:** Every seat shares booking and release logic (`book()`, `release()`, `isAvailable()`), so writing that logic once in `Seat` eliminates duplication. Meanwhile, forcing `abstract getPrice()` and `abstract getLabel()` guarantees that every concrete seat category supplies its own pricing and display label, and prevents creating a vague, uncategorized `new Seat(...)`.

---

### 7. Interfaces

An **interface** defines a pure contract of method signatures without implementation. Classes declare conformance using `implements`.

**Location:** `src/domain/RefundPolicy.ts` (lines 4–12) and `src/domain/Identifiable.ts` (line 1)

```ts
export interface RefundPolicy {
    isEligible(
        ticket: Ticket,
        concert: Concert,
        now: Date
    ): boolean;

    calculateRefund(ticket: Ticket): number;
}
```

```ts
export interface Identifiable { getId(): string }
```

**Why it is useful in TicketFlow:** Interfaces decouple callers from concrete implementations: `TicketService` programs against `RefundPolicy`, repositories require `Identifiable`, and the application shell (`src/app.ts`) renders all views through `Screen` (`src/ui/Screen.ts`) and reads time through `Clock` (`src/ui/AppClock.ts`).

---

### 8. Inheritance and `super()`

**Inheritance** (`extends`) allows a specialized subclass to reuse fields and methods of a base class and add category-specific attributes and behavior. `super(...)` invokes the parent class constructor.

**Location:** `src/domain/VIPSeat.ts` (lines 3–24)

```ts
export class VipSeat extends Seat {
    private loungeAccess: boolean;
    private meetAndGreetIncluded: boolean;
    private complimentaryDrink: boolean;

    constructor(
        id: string,
        section: string,
        row: string,
        seatNumber: number,
        basePrice: number,
        loungeAccess: boolean = true,
        meetAndGreetIncluded: boolean = false,
        complimentaryDrink: boolean = true,
        isAccessible: boolean = false,
        hasObstructedView: boolean = false
    ) {
        super(id, section, row, seatNumber, basePrice, isAccessible, hasObstructedView);
        this.loungeAccess = loungeAccess;
        this.meetAndGreetIncluded = meetAndGreetIncluded;
        this.complimentaryDrink = complimentaryDrink;
    }
```

**Why it is useful in TicketFlow:** `StandardSeat`, `VipSeat`, and `CustomSeat` all inherit seat coordinates and booking state from `Seat` while adding category-specific data (`comfortLevel`, VIP perks, or `categoryName`).

---

### 9. Method Overriding

**Method overriding** occurs when a subclass provides its own implementation of a method declared in its superclass or interface.

**Location:** `src/domain/StandardSeat.ts` (lines 20–26), `src/domain/VIPSeat.ts` (lines 26–32), and `src/domain/CustomSeat.ts` (lines 24–30)

```ts
// StandardSeat
getPrice(): number {
  return this.basePrice;
}
getLabel(): string {
  return `Standard - ${this.section}, Row ${this.row}, Seat ${this.seatNumber} (${this.comfortLevel})`;
}

// VipSeat
getLabel(): string {
  return `VIP - ${this.section}, Row ${this.row}, Seat ${this.seatNumber}`;
}

// CustomSeat
getLabel(): string {
  return `${this.categoryName} - ${this.section}, Row ${this.row}, Seat ${this.seatNumber}`;
}
```

**Why it is useful in TicketFlow:** Each seat type formats its own label and determines its own price without forcing `Concert` or `SalesService` to write `if/else` chains checking seat types.

---

### 10. Runtime Polymorphism

**Runtime polymorphism** allows code typed against a base class or interface to invoke the overridden method of whichever concrete object is present at runtime.

#### Example A — Polymorphic `Seat` Hierarchy

**Location:** `src/services/SalesService.ts` (lines 35, 46–50)

```ts
const seat = concert?.getSeatById(seatId)
// ...
if (!seat.book()) {
  return { ok: false, reason: 'This seat is already sold' }
}

const ticket = new Ticket(crypto.randomUUID(), customer.getId(), concert, seat, seat.getPrice(), now)
```

`SalesService` holds only a `Seat` reference. Whether the chosen seat is a `StandardSeat`, `VipSeat`, or `CustomSeat`, `seat.getPrice()` dispatches dynamically to the concrete subclass. The same applies when screens call `seat.getLabel()` and `seat.getPrice()`.

#### Example B — Polymorphic `RefundPolicy` Implementations

**Location:** `src/services/TicketService.ts` (lines 86–105)

```ts
// Cancellation overrides the standard refund deadline.
const policy: RefundPolicy = concert.isCancelled()
    ? this.cancellationPolicy
    : this.standardPolicy;

if (!policy.isEligible(ticket, concert, now)) {
    return {
        ok: false,
        reason: "The 24-hour refund deadline has passed."
    };
}
// ...
const amount = policy.calculateRefund(ticket);
```

`TicketService` treats `policy` strictly as a `RefundPolicy`. At runtime, `policy.isEligible(...)` executes either `CancellationRefundPolicy.isEligible` (ignoring the 24-hour deadline for cancelled concerts) or `StandardRefundPolicy.isEligible` (enforcing `startDateTime - now >= 24h`).

**Why it is useful in TicketFlow:** New seat categories (for example, a discounted student seat) or new refund rules can be added by introducing a new class without modifying `SalesService` or the refund flow in `TicketService`.

---

### 11. Generics and Generic Constraints

**Generics** parameterize a class or interface over a type variable `T`. A **generic constraint** (`T extends Identifiable`) restricts `T` to types that satisfy a required contract.

**Location:** `src/storage/InMemoryRepository.ts` (lines 4–22)

```ts
export class InMemoryRepository<T extends Identifiable> implements Repository<T> {
  private entities: Map<string, T>

  constructor() {
    this.entities = new Map()
  }

  save(entity: T): void {
    this.entities.set(entity.getId(), entity)
  }

  findById(id: string): T | undefined {
    return this.entities.get(id)
  }

  findAll(): T[] {
    return Array.from(this.entities.values())
  }
}
```

**Why it is useful in TicketFlow:**
1. **Reusable, type-safe storage without `any`:** One `InMemoryRepository<T>` class serves `InMemoryRepository<Concert>`, `InMemoryRepository<Customer>`, and `InMemoryRepository<Ticket>`. `findById()` returns `Concert | undefined`, `Customer | undefined`, or `Ticket | undefined` with full compile-time type checking.
2. **Why `extends Identifiable` is necessary:** Inside `save(entity: T)`, the repository calls `entity.getId()` to key the `Map`. Without the `T extends Identifiable` constraint, TypeScript would reject `entity.getId()` because an arbitrary type `T` is not guaranteed to have a `getId(): string` method.

---

### 12. UML Relationships

TicketFlow demonstrates all six standard UML class relationships:

| Relationship | UML Arrow | Example in TicketFlow | Source Evidence |
| --- | --- | --- | --- |
| **Association** | Solid line with arrow (`-->`) | `Ticket` references `Concert` and `Seat`; services reference `Repository<T>` and `TicketService` holds `RefundPolicy` references | `src/domain/Ticket.ts` (`concert: Concert`, `seat: Seat`); `src/services/TicketService.ts` |
| **Aggregation** | Hollow diamond on whole (`o--`) | `Customer "1" o-- "0..*" Ticket` | `src/domain/Customer.ts` (`private tickets: Ticket[]`) — tickets also exist independently in `InMemoryRepository<Ticket>` |
| **Composition** | Filled diamond on whole (`*--`) | `Concert "1" *-- "1..*" Seat` | `src/domain/Concert.ts` (`private seats: Seat[]`, constructor requires at least 1 seat) |
| **Generalization (Inheritance)** | Solid line + hollow triangle (`<\|--`) | `Seat <\|-- StandardSeat`, `Seat <\|-- VipSeat`, `Seat <\|-- CustomSeat` | `src/domain/StandardSeat.ts`, `VIPSeat.ts`, `CustomSeat.ts` (`extends Seat`) |
| **Realization** | Dashed line + hollow triangle (`<\|..`) | `RefundPolicy <\|.. StandardRefundPolicy`, `Repository <\|.. InMemoryRepository`, `Identifiable <\|.. Concert / Customer / Ticket` | `implements` declarations in domain & storage classes |
| **Dependency** | Dashed line + open arrow (`..>`) | `SalesService ..> Ticket` (creates), `ConcertService ..> Concert` (creates), `Repository ..> Identifiable` (generic constraint), entities `..>` status enums | `new Ticket(...)` in `SalesService.ts`, `new Concert(...)` in `ConcertService.ts` |

#### Note on Composition in TypeScript
In UML, composition (`Concert "1" *-- "1..*" Seat`) expresses strong ownership: seats belong exclusively to one concert and have no meaning outside it. However, **TypeScript/JavaScript does not automatically enforce UML lifetime or cascade-deletion semantics at runtime**—objects are garbage-collected only when no references remain (for instance, a historical `Ticket` still holds a reference to its `Seat`). Composition in TicketFlow is therefore enforced conceptually and architecturally: `Concert`'s constructor requires a non-empty `Seat[]`, and `Seat` is not stored in its own repository.

#### UML Notation Quick Reference
- **Visibility symbols:** `+` = `public`, `-` = `private`, `#` = `protected`.
- **Abstract markers:** `<<abstract>>` stereotype on `Seat`, trailing `*` on abstract methods (`+getPrice()* number`).
- **Multiplicities:** `1` (exactly one), `1..*` (one or more), `0..*` (zero or more). For example, `Ticket "0..*" --> "1" Seat` reflects that a seat may appear on multiple historical tickets over time (after refunds), even though at most one active ticket reserves it at any moment.
- **Diamond placement:** The hollow (`o--`) or filled (`*--`) diamond is always placed on the **whole / container** side (`Customer` for aggregation, `Concert` for composition), never on the part side.

---

## Part 2 — Design Patterns & Architectural Practices

While the **four fundamental pillars of OOP** are **Encapsulation**, **Abstraction**, **Inheritance**, and **Polymorphism**, TicketFlow also uses three well-known design and architectural practices built on top of them:

1. **Strategy Pattern (`RefundPolicy`):**
   - `TicketService` holds two interchangeable `RefundPolicy` strategies (`StandardRefundPolicy` and `CancellationRefundPolicy`) and selects the appropriate one at runtime based on `concert.isCancelled()`. This separates refund rules from ticket orchestration so policies can be unit-tested independently (`tests/RefundPolicy.test.ts`).
2. **Constructor Dependency Injection:**
   - Services (`ConcertService`, `SalesService`, `TicketService`) and UI screens (`SalesScreen`, `MyTicketsScreen`, `OrganizerScreen`, `GateScreen`) receive their dependencies through constructor parameters rather than calling `new InMemoryRepository()` internally. In `src/app.ts`, a single composition root wires shared repository and service instances across the entire application, and tests can inject isolated in-memory repositories in `beforeEach()`.
3. **Separation of Concerns:**
   - The codebase is organized into four distinct layers: `src/domain/` (entities, value enums, policies), `src/storage/` (generic persistence), `src/services/` (use-case orchestration and box-office rules), and `src/ui/` + `src/app.ts` (user interaction and rendering). UI screens never bypass services to mutate domain state directly.
