## Member A: Concerts & Seating

### Use-case diagram

```mermaid
usecase-beta
direction LR
actor ORG("Organizer")
systemBoundary CS("TicketFlow: Concerts & Seating")
  CREATE("Create concert")
  CANCEL("Cancel concert")
end
ORG -- CREATE
ORG -- CANCEL
```

### Use case description: Create concert

- **Actor:** Organizer
- **Goal:** schedule a new concert with its seats so tickets can be sold.
- **Precondition:** the organizer provides concert details, schedule dates, and at least one seat.

**Main scenario**
1. The organizer enters the concert details (`id`, `title`, `artist`, `venue`, optional `genre` / supporting acts), schedule (`entranceOpeningTime`, `startDateTime`, `endDateTime`), and seat list.
2. The system checks the validation rules and verifies the concert ID is unique.
3. The system creates the seats (`AVAILABLE`) and registers the concert (`SCHEDULED`).
4. The system shows "Concert created".

**Refused cases** (a message is shown, nothing changes)
- Invalid date/time or `endDateTime` is not in the future.
- `entranceOpeningTime > startDateTime` or `startDateTime >= endDateTime`.
- Required text fields (`id`, `title`, `artist`, `venue`) are empty or duplicate seat IDs exist.
- Seat list is empty.
- Concert ID already exists.

**Result:** the concert is saved with status `SCHEDULED` and all its seats are `AVAILABLE`.

---

### Use case description: Cancel concert

- **Actor:** Organizer
- **Goal:** cancel an existing concert that has not ended yet.
- **Precondition:** the concert exists and has not already been cancelled or ended.

**Main scenario**
1. The organizer selects a concert to cancel.
2. The system checks that the concert exists, is not already cancelled, and has not ended.
3. The system updates the concert status to `CANCELLED`.
4. The system shows "Concert cancelled".

**Refused cases** (a message is shown, nothing changes)
- Invalid date/time (`now`).
- Concert ID is empty or concert not found.
- Concert is already `CANCELLED`.
- Concert has already ended (`now >= endDateTime`).

**Result:** the concert status becomes `CANCELLED` (and ticket sales are no longer allowed).

## Member B: Ticket sales

### Use-case diagram


```mermaid
usecase-beta
direction LR
actor Customer
systemBoundary "TicketFlow: Ticket sales"
  Browse("Browse concerts")
  Buy("Buy ticket")
end
Customer --- Browse
Customer --- Buy
```
### Use case description: Buy ticket

- **Actor:** Customer
- **Goal:** get a ticket for a seat at a concert.
- **Precondition:** the concert is open for sales.

**Main scenario**
1. The customer chooses a concert.
2. The system shows the seat map.
3. The customer clicks an available seat.
4. The system checks the rules, books the seat and creates the ticket.
5. The system shows "Ticket bought".

**Refused cases** (a message is shown, nothing changes)
- Invalid purchase date.
- Customer, concert or seat not found.
- Concert cancelled or already started.
- Customer already has 5 tickets for this concert.
- Seat already sold.

**Result:** the seat is sold and the ticket is ACTIVE.

### Use case description: Browse concerts

- **Actor:** Customer
- **Main scenario:** the system shows the concerts open for sales, or "No concert is open for sales".

