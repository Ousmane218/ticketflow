import { describe, it, expect, beforeEach } from 'vitest'
import type { Concert } from '../src/domain/Concert.ts'
import { Customer } from '../src/domain/Customer.ts'
import { StandardSeat } from '../src/domain/StandardSeat.ts'
import { VipSeat } from '../src/domain/VIPSeat.ts'
import { CustomSeat } from '../src/domain/CustomSeat.ts'
import type { Ticket } from '../src/domain/Ticket.ts'
import { TicketStatus } from '../src/domain/TicketStatus.ts'
import { ConcertService } from '../src/services/ConcertService.ts'
import { SalesService } from '../src/services/SalesService.ts'
import { TicketService } from '../src/services/TicketService.ts'
import { InMemoryRepository } from '../src/storage/InMemoryRepository.ts'
import { AppClock } from '../src/ui/AppClock.ts'
import { seedDemoData } from '../src/ui/DemoSeeder.ts'

describe('Cross-service customer & ticketing integration', () => {
  let concertsRepo: InMemoryRepository<Concert>
  let customersRepo: InMemoryRepository<Customer>
  let ticketsRepo: InMemoryRepository<Ticket>
  let concertService: ConcertService
  let salesService: SalesService
  let ticketService: TicketService

  const createdAt = new Date('2027-06-01T10:00:00Z')
  const purchaseTime = new Date('2027-06-05T12:00:00Z')
  const refundBeforeDeadline = new Date('2027-06-09T20:00:00Z') // Exactly 24h before start
  const refundAfterDeadline = new Date('2027-06-10T10:00:00Z') // 10h before start
  const doorsOpen = new Date('2027-06-10T18:00:00Z')
  const concertStart = new Date('2027-06-10T20:00:00Z')
  const concertEnd = new Date('2027-06-10T23:00:00Z')
  const entranceTime = new Date('2027-06-10T19:00:00Z')

  beforeEach(() => {
    concertsRepo = new InMemoryRepository<Concert>()
    customersRepo = new InMemoryRepository<Customer>()
    ticketsRepo = new InMemoryRepository<Ticket>()

    concertService = new ConcertService(concertsRepo)
    salesService = new SalesService(concertsRepo, customersRepo, ticketsRepo)
    ticketService = new TicketService(concertsRepo, ticketsRepo)

    customersRepo.save(new Customer('C1', 'Awa Diop'))
    customersRepo.save(new Customer('C2', 'Moussa Ndiaye'))

    const seats = [
      new StandardSeat('S1', 'Main Floor', 'A', 1, 5000, 'Standard'),
      new StandardSeat('S2', 'Main Floor', 'A', 2, 5000, 'Standard'),
      new StandardSeat('S3', 'Main Floor', 'A', 3, 5000, 'Standard'),
      new CustomSeat('S4', 'Golden Circle', 'B', 1, 12000, 'Golden Circle'),
      new CustomSeat('S5', 'Golden Circle', 'B', 2, 12000, 'Golden Circle'),
      new VipSeat('S6', 'VIP Lounge', 'V', 1, 25000, true, true, true),
      new VipSeat('S7', 'VIP Lounge', 'V', 2, 25000, true, false, true),
    ]

    const created = concertService.createConcert(
      'CON-100',
      'Dakar Live Festival',
      'Talla & All-Stars',
      'Dakar Arena',
      doorsOpen,
      concertStart,
      concertEnd,
      seats,
      createdAt,
      'Afrobeats',
    )
    expect(created.ok).toBe(true)
  })

  it('shares the exact same repository instances and domain objects across services', () => {
    const browsed = salesService.browseConcerts(purchaseTime)
    expect(browsed).toHaveLength(1)
    expect(browsed[0]).toBe(concertsRepo.findById('CON-100'))

    const buyResult = salesService.buyTicket('C1', 'CON-100', 'S6', purchaseTime)
    expect(buyResult.ok).toBe(true)
    if (!buyResult.ok) return

    const history = ticketService.viewMyTickets('C1')
    expect(history).toHaveLength(1)
    expect(history[0]).toBe(buyResult.ticket)
    expect(history[0]?.getConcert()).toBe(concertsRepo.findById('CON-100'))
    expect(history[0]?.getSeat()).toBe(concertsRepo.findById('CON-100')?.getSeatById('S6'))
  })

  it('creates a concert, purchases a ticket, and reflects it in customer ticket history', () => {
    const buy = salesService.buyTicket('C1', 'CON-100', 'S4', purchaseTime)
    expect(buy.ok).toBe(true)
    if (!buy.ok) return

    expect(buy.ticket.getPrice()).toBe(12000)
    expect(buy.ticket.getStatus()).toBe(TicketStatus.ACTIVE)

    const tickets = ticketService.viewMyTickets('C1')
    expect(tickets).toHaveLength(1)
    expect(tickets[0]?.getId()).toBe(buy.ticket.getId())
    expect(tickets[0]?.getSeat().getId()).toBe('S4')
    expect(concertsRepo.findById('CON-100')?.getSeatById('S4')?.isAvailable()).toBe(false)
  })

  it('rejects double booking of the same seat', () => {
    const first = salesService.buyTicket('C1', 'CON-100', 'S1', purchaseTime)
    expect(first.ok).toBe(true)

    const secondSameCustomer = salesService.buyTicket('C1', 'CON-100', 'S1', purchaseTime)
    expect(secondSameCustomer.ok).toBe(false)

    const secondOtherCustomer = salesService.buyTicket('C2', 'CON-100', 'S1', purchaseTime)
    expect(secondOtherCustomer.ok).toBe(false)
  })

  it('enforces the 5 non-refunded ticket limit per customer per concert', () => {
    const seatIds = ['S1', 'S2', 'S3', 'S4', 'S5']
    for (const seatId of seatIds) {
      const res = salesService.buyTicket('C1', 'CON-100', seatId, purchaseTime)
      expect(res.ok).toBe(true)
    }

    const sixth = salesService.buyTicket('C1', 'CON-100', 'S6', purchaseTime)
    expect(sixth.ok).toBe(false)
    if (!sixth.ok) {
      expect(sixth.reason).toContain('5')
    }
    expect(concertsRepo.findById('CON-100')?.getSeatById('S6')?.isAvailable()).toBe(true)
  })

  it('enforces customer isolation for ticket viewing, refunds, and purchase quotas', () => {
    const c1Buy = salesService.buyTicket('C1', 'CON-100', 'S1', purchaseTime)
    expect(c1Buy.ok).toBe(true)
    if (!c1Buy.ok) return

    // C2 cannot see C1's ticket
    expect(ticketService.viewMyTickets('C2')).toEqual([])

    // C2 cannot refund C1's ticket
    const unauthorizedRefund = ticketService.requestRefund(
      c1Buy.ticket.getId(),
      'C2',
      refundBeforeDeadline,
    )
    expect(unauthorizedRefund.ok).toBe(false)
    expect(c1Buy.ticket.isActive()).toBe(true)

    // C2 can still buy seats independently
    const c2Buy = salesService.buyTicket('C2', 'CON-100', 'S2', purchaseTime)
    expect(c2Buy.ok).toBe(true)
    expect(ticketService.viewMyTickets('C2')).toHaveLength(1)
  })

  it('releases the seat on successful refund and allows immediate resale to another customer', () => {
    const buy = salesService.buyTicket('C1', 'CON-100', 'S6', purchaseTime)
    expect(buy.ok).toBe(true)
    if (!buy.ok) return

    const refund = ticketService.requestRefund(
      buy.ticket.getId(),
      'C1',
      refundBeforeDeadline,
    )
    expect(refund).toEqual({ ok: true, amount: 25000 })
    expect(concertsRepo.findById('CON-100')?.getSeatById('S6')?.isAvailable()).toBe(true)

    const resale = salesService.buyTicket('C2', 'CON-100', 'S6', refundBeforeDeadline)
    expect(resale.ok).toBe(true)
    if (!resale.ok) return

    expect(resale.ticket.getCustomerId()).toBe('C2')
    expect(concertsRepo.findById('CON-100')?.getSeatById('S6')?.isAvailable()).toBe(false)
  })

  it('restores a customer purchase allowance after refunding one of 5 tickets', () => {
    const purchasedIds: string[] = []
    for (const seatId of ['S1', 'S2', 'S3', 'S4', 'S5']) {
      const res = salesService.buyTicket('C1', 'CON-100', seatId, purchaseTime)
      expect(res.ok).toBe(true)
      if (res.ok) {
        purchasedIds.push(res.ticket.getId())
      }
    }

    expect(salesService.buyTicket('C1', 'CON-100', 'S6', purchaseTime).ok).toBe(false)

    const refund = ticketService.requestRefund(
      purchasedIds[0]!,
      'C1',
      refundBeforeDeadline,
    )
    expect(refund.ok).toBe(true)

    const afterRefundBuy = salesService.buyTicket(
      'C1',
      'CON-100',
      'S6',
      refundBeforeDeadline,
    )
    expect(afterRefundBuy.ok).toBe(true)
  })

  it('removes a cancelled concert from available sales and allows cancellation refunds after the 24h deadline', () => {
    const buy = salesService.buyTicket('C1', 'CON-100', 'S4', purchaseTime)
    expect(buy.ok).toBe(true)
    if (!buy.ok) return

    // Standard refund rejected after 24h deadline while concert is scheduled
    const deniedStandard = ticketService.requestRefund(
      buy.ticket.getId(),
      'C1',
      refundAfterDeadline,
    )
    expect(deniedStandard.ok).toBe(false)

    // Organizer cancels concert before start
    const cancel = concertService.cancelConcert('CON-100', refundAfterDeadline)
    expect(cancel.ok).toBe(true)

    // Cancelled concert no longer appears in available sales or allows purchases
    expect(salesService.browseConcerts(refundAfterDeadline)).toEqual([])
    expect(
      salesService.buyTicket('C2', 'CON-100', 'S2', refundAfterDeadline).ok,
    ).toBe(false)

    // Cancellation exception overrides the 24h deadline
    const approvedCancellationRefund = ticketService.requestRefund(
      buy.ticket.getId(),
      'C1',
      refundAfterDeadline,
    )
    expect(approvedCancellationRefund).toEqual({ ok: true, amount: 12000 })
    expect(buy.ticket.isRefunded()).toBe(true)
  })

  it('updates ticket history to USED upon entrance validation without releasing the seat', () => {
    const buy = salesService.buyTicket('C1', 'CON-100', 'S1', purchaseTime)
    expect(buy.ok).toBe(true)
    if (!buy.ok) return

    const validation = ticketService.validateTicket(
      buy.ticket.getId(),
      'CON-100',
      entranceTime,
    )
    expect(validation).toEqual({ ok: true })

    const history = ticketService.viewMyTickets('C1')
    expect(history[0]?.getStatus()).toBe(TicketStatus.USED)
    expect(concertsRepo.findById('CON-100')?.getSeatById('S1')?.isAvailable()).toBe(false)

    // Duplicate validation rejected
    expect(
      ticketService.validateTicket(buy.ticket.getId(), 'CON-100', entranceTime).ok,
    ).toBe(false)
  })
})

describe('DemoSeeder and AppClock coherence', () => {
  it('seeds valid demo scenarios strictly through existing services', () => {
    const baseNow = new Date('2027-07-01T12:00:00Z')
    const concertsRepo = new InMemoryRepository<Concert>()
    const customersRepo = new InMemoryRepository<Customer>()
    const ticketsRepo = new InMemoryRepository<Ticket>()
    const concertService = new ConcertService(concertsRepo)
    const salesService = new SalesService(concertsRepo, customersRepo, ticketsRepo)
    const ticketService = new TicketService(concertsRepo, ticketsRepo)

    const summary = seedDemoData(concertService, salesService, customersRepo, baseNow)

    // At least 4 upcoming concerts open for sales, including Dakar Live Festival and Acoustic Nights
    const openConcerts = salesService.browseConcerts(baseNow)
    expect(openConcerts.length).toBeGreaterThanOrEqual(4)
    const openTitles = openConcerts.map((c) => c.getTitle())
    expect(openTitles).toContain('Dakar Live Festival')
    expect(openTitles).toContain('Acoustic Nights')

    // All 6 concerts exist in the shared repository (4 open + 1 ongoing + 1 cancelled)
    expect(concertsRepo.findAll()).toHaveLength(6)

    // Customer with tickets (CUST-001) and customer with no tickets (CUST-003)
    const awaTickets = ticketService.viewMyTickets('CUST-001')
    expect(awaTickets.length).toBe(4)
    expect(ticketService.viewMyTickets('CUST-003')).toEqual([])

    // Standard refund eligible (>24h) on CON-001
    const dakarTicket = awaTickets.find((t) => t.getConcert().getId() === summary.featuredConcertId)
    expect(dakarTicket).toBeDefined()
    expect(
      ticketService.requestRefund(dakarTicket!.getId(), 'CUST-001', baseNow).ok,
    ).toBe(true)

    // Standard refund rejected (<24h) on CON-003
    const shortNoticeTicket = awaTickets.find(
      (t) => t.getConcert().getId() === summary.shortNoticeConcertId,
    )
    expect(shortNoticeTicket).toBeDefined()
    expect(
      ticketService.requestRefund(shortNoticeTicket!.getId(), 'CUST-001', baseNow).ok,
    ).toBe(false)

    // Ongoing concert (CON-005) allows immediate gate validation at baseNow
    const ongoingTicket = awaTickets.find(
      (t) => t.getConcert().getId() === summary.ongoingConcertId,
    )
    expect(ongoingTicket).toBeDefined()
    expect(
      ticketService.validateTicket(
        ongoingTicket!.getId(),
        summary.ongoingConcertId,
        baseNow,
      ).ok,
    ).toBe(true)

    // Cancelled concert (CON-006) allows cancellation refund
    const cancelledTicket = awaTickets.find(
      (t) => t.getConcert().getId() === summary.cancelledConcertId,
    )
    expect(cancelledTicket).toBeDefined()
    expect(
      ticketService.requestRefund(cancelledTicket!.getId(), 'CUST-001', baseNow).ok,
    ).toBe(true)
  })

  it('prevents silent backward jumps in AppClock', () => {
    const clock = new AppClock()
    const futureA = new Date(Date.now() + 2 * 60 * 60 * 1000)
    const earlierThanFutureA = new Date(futureA.getTime() - 30 * 60 * 1000)

    expect(clock.isSimulated()).toBe(false)
    expect(clock.setSimulatedTime(futureA).ok).toBe(true)
    expect(clock.isSimulated()).toBe(true)

    const backwardAttempt = clock.setSimulatedTime(earlierThanFutureA)
    expect(backwardAttempt.ok).toBe(false)

    clock.resetToLive()
    expect(clock.isSimulated()).toBe(false)
  })
})
