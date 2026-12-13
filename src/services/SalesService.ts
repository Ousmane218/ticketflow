import type { Concert } from '../domain/Concert.ts'
import type { Customer } from '../domain/Customer.ts'
import { Ticket } from '../domain/Ticket.ts'
import type { Repository } from '../storage/Repository.ts'

export type BuyResult =
  | { ok: true; ticket: Ticket }
  | { ok: false; reason: string }

export class SalesService {
  private concerts: Repository<Concert>
  private customers: Repository<Customer>
  private tickets: Repository<Ticket>

  constructor(
    concerts: Repository<Concert>,
    customers: Repository<Customer>,
    tickets: Repository<Ticket>,
  ) {
    this.concerts = concerts
    this.customers = customers
    this.tickets = tickets
  }

  browseConcerts(now: Date): Concert[] {
    return this.concerts.findAll().filter((concert) => concert.canSellTickets(now))
  }

  buyTicket(customerId: string, concertId: string, seatId: string, now: Date): BuyResult {
   if (!Number.isFinite(now.getTime())) {
      return { ok: false, reason: 'Invalid purchase date' }
    }
    const customer = this.customers.findById(customerId)
    const concert = this.concerts.findById(concertId)
    const seat = concert?.getSeatById(seatId)

    if (!customer || !concert || !seat) {
      return { ok: false, reason: 'Customer, concert or seat not found' }
    }
    if (!concert.canSellTickets(now)) {
      return { ok: false, reason: 'This concert is not open for sales' }
    }
    if (!customer.canBuy(concert)) {
      return { ok: false, reason: 'You already have 5 tickets for this concert' }
    }
    if (!seat.book()) {
      return { ok: false, reason: 'This seat is already sold' }
    }

    const ticket = new Ticket(crypto.randomUUID(), customer.getId(), concert, seat, seat.getPrice(), now)
      this.tickets.save(ticket)
    customer.addTicket(ticket)
    this.customers.save(customer)
    this.concerts.save(concert)
    return { ok: true, ticket }
  }
}