# Use Cases — TicketFlow

## System Overview

TicketFlow supports three actors (**Organizer**, **Customer**, and **Gate Agent**) interacting with seven core use cases across three modules: Concert Management (Member A — Felix), Ticket Sales (Member B — Pierre), and Ticket Lifecycle (Member C — Ousmane Soumaré).

![TicketFlow Overall Use-Case Diagram](diagrams/use-cases-overview.svg)

---

## Member A: Concerts & Seating (Felix)

### Use-case diagram

![Member A Use-Case Diagram](diagrams/use-cases-member-a.svg)

### Use case description: Create concert

- **Actor:** Organizer
- **Goal:** Schedule a new concert with its seats so tickets can be sold.
- **Preconditions:** The organizer provides concert details, schedule dates, and at least one seat.

**Main scenario**
1. The organizer enters the concert details (`id`, `title`, `artist`, `venue`, optional `genre`), schedule (`entranceOpeningTime`, `startDateTime`, `endDateTime`), and seat list. *(Note: `Concert` supports `addSupportingAct()` on the domain entity, while `ConcertService.createConcert()` does not take a supporting acts parameter.)*
2. The system checks the validation rules and verifies that the concert ID and seat IDs are unique.
3. The system creates the concert (`SCHEDULED`) with its seats (`AVAILABLE`) and saves it to the concert repository.
4. The system returns a success result containing the created `Concert`.

**Alternative / refused cases** (nothing changes)
- Required text fields (`id`, `title`, `artist`, `venue`) are empty or blank.
- Any provided date (`entranceOpeningTime`, `startDateTime`, `endDateTime`, `now`) is not a valid `Date`.
- Concert ID already exists in the repository.
- Seat list is empty.
- `entranceOpeningTime > startDateTime` or `startDateTime >= endDateTime`.
- `startDateTime` is not in the future (`startDateTime <= now`).
- Any seat has an empty ID or a duplicate seat ID within the concert.
- Any seat has an invalid price (`NaN`, non-finite, or negative).

**Result:** The concert is saved with status `SCHEDULED` and all its seats start as `AVAILABLE`.

---

### Use case description: Cancel concert

- **Actor:** Organizer
- **Goal:** Cancel an existing concert that has not started yet.
- **Preconditions:** The concert exists, is not already cancelled, and has not started yet.

**Main scenario**
1. The organizer selects a concert to cancel.
2. The system checks that the concert exists, is not already `CANCELLED`, and has not started (`now < startDateTime`).
3. The system updates the concert status to `CANCELLED` and saves it to the concert repository.
4. The system returns a success result.

**Alternative / refused cases** (nothing changes)
- Concert ID is not found in the repository.
- Any concert schedule date or the cancellation timestamp `now` is not a valid `Date` (`"Invalid date provided."`).
- Concert is already `CANCELLED`.
- Concert has already started (`now >= startDateTime`).

**Result:** The concert status becomes `CANCELLED`, ticket sales are closed, and existing active tickets for that concert become eligible for a refund under `CancellationRefundPolicy` when requested by their owner. *(Note: Existing tickets are not refunded automatically upon cancellation.)*

---

## Member B: Ticket Sales (Pierre)

### Use-case diagram

![Member B Use-Case Diagram](diagrams/use-cases-member-b.svg)

### Use case description: Browse concerts

- **Actor:** Customer
- **Goal:** View concerts that are currently open for ticket sales.
- **Preconditions:** None.

**Main scenario**
1. The customer requests the list of available concerts at time `now`.
2. The system queries the concert repository and filters concerts where `concert.canSellTickets(now)` is true (not cancelled, not started, and at least one seat available).
3. The system displays the open concerts, or an empty state when none are open for sales.

**Result:** The customer sees only concerts that can currently sell tickets.

---

### Use case description: Buy ticket

- **Actor:** Customer
- **Goal:** Purchase a ticket for an available seat at an open concert.
- **Preconditions:** The customer and concert exist, the concert is open for sales, and the chosen seat is available.

**Main scenario**
1. The customer chooses a concert.
2. The system displays the concert's seat map grouped by section and row.
3. The customer selects an available seat and confirms the purchase.
4. The system verifies the purchase date, checks concert availability, enforces the five-ticket customer limit, books the seat, creates an `ACTIVE` `Ticket` with the seat's current price, and persists the ticket, customer, and concert.
5. The system returns the created ticket and displays its generated ticket ID.

**Alternative / refused cases** (nothing changes)
- Invalid purchase date (`now` is not finite).
- Customer, concert, or seat not found.
- Concert is cancelled, has already started, or has no available seats.
- Customer already holds 5 non-refunded tickets for the same concert.
- Seat is already sold.

**Result:** The seat status becomes `SOLD`, the new ticket is saved as `ACTIVE`, and the ticket is added to the customer's ticket collection.

---

## Member C: Ticket Lifecycle (Ousmane Soumaré)

### Use-case diagram

![Member C Use-Case Diagram](diagrams/use-cases-member-c.svg)

### Use case description: View my tickets

- **Actor:** Customer
- **Goal:** View all tickets purchased by the customer along with their current status (`ACTIVE`, `USED`, or `REFUNDED`).
- **Preconditions:** A customer identifier (`customerId`) is provided.

**Main scenario**
1. The customer opens their ticket history (`TicketService.viewMyTickets(customerId)`).
2. The system retrieves all tickets from the shared ticket repository and filters them strictly to those whose `ticket.getCustomerId()` matches `customerId`.
3. The system returns the customer's tickets, including active, used, and refunded tickets.

**Alternative / refused cases**
- If the customer has never purchased a ticket (or the customer ID has no tickets in the repository), the system returns an empty array `[]`.

**Result:** The customer sees only their own ticket history with up-to-date statuses.

---

### Use case description: Request refund

- **Actor:** Customer
- **Goal:** Refund an eligible active ticket and receive the original purchase price back while releasing the seat.
- **Preconditions:** The customer owns an active ticket stored in the ticket repository and supplies a valid refund request timestamp `now`.

**Main scenario**
1. The customer submits a refund request with `ticketId`, `customerId`, and current time `now` (`TicketService.requestRefund(ticketId, customerId, now)`).
2. The system locates the ticket in the ticket repository and verifies that it belongs to `customerId`.
3. The system checks that the ticket is neither `REFUNDED` nor `USED`.
4. The system locates the associated concert in the concert repository and validates that `now` is a finite `Date`.
5. The system selects the applicable `RefundPolicy`:
   - `CancellationRefundPolicy` when `concert.isCancelled()` is true (overrides the standard 24-hour deadline for active tickets).
   - `StandardRefundPolicy` otherwise (requires at least 24 hours before `concert.getStartDateTime()`, inclusive: `startDateTime - now >= 24h`).
6. The selected policy confirms eligibility (`isEligible(ticket, concert, now)`) and computes the refund amount (`calculateRefund(ticket)`, equal to `ticket.getPrice()`).
7. The system locates the seat on the concert, transitions the ticket to `REFUNDED` via `ticket.markAsRefunded()`, calls `seat.release()` to restore seat availability, and saves the updated ticket and concert to their repositories.
8. The system returns `{ ok: true, amount }`.

**Alternative / refused cases** (nothing changes)
- Ticket ID is not found (`"Ticket not found."`).
- Ticket belongs to another customer (`"This ticket does not belong to you."`).
- Ticket is already `REFUNDED` (`"This ticket has already been refunded."`).
- Ticket is already `USED` (`"A used ticket cannot be refunded."`).
- Associated concert is not found (`"Concert not found."`).
- Refund date `now` is invalid / `NaN` (`"Invalid refund date."`) — rejected even if the concert is cancelled.
- Standard 24-hour deadline has passed for a non-cancelled concert (`"The 24-hour refund deadline has passed."`).
- Seat is not found on the concert (`"Seat not found."`).

**Result:** The ticket becomes `REFUNDED`, the original seat becomes `AVAILABLE` again (and can be resold if the concert is open for sales), and the refund amount based on the original purchase price is returned.

---

### Use case description: Validate entrance

- **Actor:** Gate Agent
- **Goal:** Verify an attendee's ticket at a concert entrance and admit them once during the valid entrance window.
- **Preconditions:** A concert is selected and an attendee presents a `ticketId` at time `now`.

**Main scenario**
1. The gate agent submits `ticketId`, `concertId`, and current time `now` (`TicketService.validateTicket(ticketId, concertId, now)`).
2. The system locates the ticket in the ticket repository and checks that `ticket.getConcert().getId() === concertId`.
3. The system locates the concert in the concert repository and verifies that `concert.isCancelled()` is false.
4. The system verifies that the ticket is active (not `REFUNDED` and not `USED`).
5. The system verifies that `now` is a valid finite `Date`.
6. The system verifies that `now` falls within the allowed entrance window:
   - At or after entrance opening time (`now >= concert.getEntranceOpeningTime()`, inclusive).
   - Strictly before concert end time (`!concert.hasEnded(now)`, i.e. `now < concert.getEndDateTime()`, exclusive).
7. The system transitions the ticket status to `USED` via `ticket.markAsUsed()` and saves the ticket in the ticket repository.
8. The system does **not** release the seat (the seat remains `SOLD`).
9. The system returns `{ ok: true }`.

**Alternative / refused cases** (nothing changes)
- Ticket ID is not found (`"Ticket not found."`).
- Ticket belongs to a different concert (`"This ticket belongs to another concert."`).
- Concert is not found (`"Concert not found."`).
- Concert has been cancelled (`"This concert has been cancelled."`).
- Ticket has been refunded (`"This ticket has been refunded."`).
- Ticket has already been used (`"This ticket has already been used."`).
- Validation date `now` is invalid / `NaN` (`"Invalid validation date."`).
- Current time is before entrance opening (`"The entrance is not open yet."`).
- Current time is at or after concert end (`"The concert has already ended."`).

**Result:** The ticket status becomes `USED`, repeated scans are rejected, and the seat remains `SOLD`.