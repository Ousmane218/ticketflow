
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

