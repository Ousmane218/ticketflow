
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
