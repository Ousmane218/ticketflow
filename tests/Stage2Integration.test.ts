import { describe, it, expect, beforeEach } from 'vitest'
import type { Concert } from '../src/domain/Concert.ts'
import { ConcertStatus } from '../src/domain/ConcertStatus.ts'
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
import { buildRealSeats, createStarterSeatGroups } from '../src/ui/SeatBuilder.ts'

describe('Stage 2 Organizer & Gate Agent cross-service integration', () => {
  let concertsRepo: InMemoryRepository<Concert>
  let customersRepo: InMemoryRepository<Customer>
  let ticketsRepo: InMemoryRepository<Ticket>
  let concertService: ConcertService
  let salesService: SalesService
  let ticketService: TicketService

  const now = new Date('2027-08-01T12:00:00Z')
  const doorsOpen = new Date('2027-08-10T18:00:00Z')
  const startTime = new Date('2027-08-10T20:00:00Z')
  const endTime = new Date('2027-08-10T23:00:00Z')

  beforeEach(() => {
    concertsRepo = new InMemoryRepository<Concert>()
    customersRepo = new InMemoryRepository<Customer>()
    ticketsRepo = new InMemoryRepository<Ticket>()

    concertService = new ConcertService(concertsRepo)
    salesService = new SalesService(concertsRepo, customersRepo, ticketsRepo)
    ticketService = new TicketService(concertsRepo, ticketsRepo)

    customersRepo.save(new Customer('CUST-A', 'Awa Diop'))
    customersRepo.save(new Customer('CUST-B', 'Moussa Ndiaye'))
  })

  describe('Concert creation & seat builder validation', () => {
    it('creates a concert with real StandardSeat, VipSeat, and CustomSeat subclasses', () => {
      const seats = buildRealSeats(createStarterSeatGroups())
      const result = concertService.createConcert(
        'CON-S2-01',
        'Teranga Festival',
        'Orchestre Dakar',
        'Dakar Arena',
        doorsOpen,
        startTime,
        endTime,
        seats,
        now,
        'Afrobeats',
      )

      expect(result.ok).toBe(true)
      expect(result.concert).toBeDefined()

      const saved = concertsRepo.findById('CON-S2-01')
      expect(saved).toBeDefined()
      expect(saved?.getStatus()).toBe(ConcertStatus.SCHEDULED)

      const savedSeats = saved?.getSeats() ?? []
      expect(savedSeats).toHaveLength(14)
      expect(savedSeats.some((s) => s instanceof StandardSeat)).toBe(true)
      expect(savedSeats.some((s) => s instanceof CustomSeat)).toBe(true)

      const vipSeat = savedSeats.find((s) => s instanceof VipSeat)
      expect(vipSeat).toBeInstanceOf(VipSeat)
      if (vipSeat instanceof VipSeat) {
        expect(vipSeat.hasLoungeAccess()).toBe(true)
        expect(vipSeat.hasMeetAndGreet()).toBe(true)
        expect(vipSeat.hasComplimentaryDrink()).toBe(true)
      }

      // Immediately visible in SalesService
      expect(salesService.browseConcerts(now).map((c) => c.getId())).toContain('CON-S2-01')
    })

    it('rejects invalid dates and invalid schedule ordering', () => {
      const seats = [new StandardSeat('S1', 'Floor', 'A', 1, 5000)]

      const nanDate = concertService.createConcert(
        'CON-BAD-1',
        'Bad Date',
        'Artist',
        'Venue',
        new Date(Number.NaN),
        startTime,
        endTime,
        seats,
        now,
      )
      expect(nanDate.ok).toBe(false)

      // Entrance opening after start
      const openingAfterStart = concertService.createConcert(
        'CON-BAD-2',
        'Late Doors',
        'Artist',
        'Venue',
        new Date('2027-08-10T20:30:00Z'),
        startTime,
        endTime,
        seats,
        now,
      )
      expect(openingAfterStart.ok).toBe(false)

      // Start equal to or after end
      const startEqualsEnd = concertService.createConcert(
        'CON-BAD-3',
        'Zero Duration',
        'Artist',
        'Venue',
        doorsOpen,
        startTime,
        startTime,
        seats,
        now,
      )
      expect(startEqualsEnd.ok).toBe(false)
    })

    it('rejects duplicate concert IDs', () => {
      const seat1 = [new StandardSeat('S1', 'Floor', 'A', 1, 5000)]
      const seat2 = [new StandardSeat('S2', 'Floor', 'A', 2, 5000)]

      expect(
        concertService.createConcert(
          'CON-DUP',
          'First Show',
          'Artist A',
          'Venue A',
          doorsOpen,
          startTime,
          endTime,
          seat1,
          now,
        ).ok,
      ).toBe(true)

      const duplicate = concertService.createConcert(
        'CON-DUP',
        'Second Show',
        'Artist B',
        'Venue B',
        doorsOpen,
        startTime,
        endTime,
        seat2,
        now,
      )
      expect(duplicate.ok).toBe(false)
      expect(concertsRepo.findAll()).toHaveLength(1)
    })

    it('rejects duplicate seat IDs within the same concert', () => {
      const duplicateSeats = [
        new StandardSeat('DUP-A1', 'Floor', 'A', 1, 5000),
        new VipSeat('DUP-A1', 'VIP', 'A', 1, 20000),
      ]

      const result = concertService.createConcert(
        'CON-DUP-SEAT',
        'Duplicate Seat Show',
        'Artist',
        'Venue',
        doorsOpen,
        startTime,
        endTime,
        duplicateSeats,
        now,
      )
      expect(result.ok).toBe(false)
      expect(concertsRepo.findById('CON-DUP-SEAT')).toBeUndefined()
    })

    it('rejects invalid seat prices (negative, NaN, Infinity)', () => {
      const negative = concertService.createConcert(
        'CON-NEG',
        'Negative Price',
        'Artist',
        'Venue',
        doorsOpen,
        startTime,
        endTime,
        [new StandardSeat('S1', 'Floor', 'A', 1, -1000)],
        now,
      )
      expect(negative.ok).toBe(false)

      const nanPrice = concertService.createConcert(
        'CON-NAN',
        'NaN Price',
        'Artist',
        'Venue',
        doorsOpen,
        startTime,
        endTime,
        [new CustomSeat('S1', 'Pit', 'A', 1, Number.NaN, 'Pit')],
        now,
      )
      expect(nanPrice.ok).toBe(false)

      const infPrice = concertService.createConcert(
        'CON-INF',
        'Inf Price',
        'Artist',
        'Venue',
        doorsOpen,
        startTime,
        endTime,
        [new VipSeat('S1', 'VIP', 'A', 1, Number.POSITIVE_INFINITY)],
        now,
      )
      expect(infPrice.ok).toBe(false)
    })

    it('rejects empty seating configuration', () => {
      const result = concertService.createConcert(
        'CON-EMPTY',
        'No Seats Show',
        'Artist',
        'Venue',
        doorsOpen,
        startTime,
        endTime,
        [],
        now,
      )
      expect(result.ok).toBe(false)
    })

    it('rejects creating a concert that has already started', () => {
      const pastStart = new Date('2027-08-01T11:30:00Z')
      const pastDoors = new Date('2027-08-01T10:00:00Z')
      const futureEnd = new Date('2027-08-01T14:00:00Z')

      const result = concertService.createConcert(
        'CON-PAST',
        'Already Started',
        'Artist',
        'Venue',
        pastDoors,
        pastStart,
        futureEnd,
        [new StandardSeat('S1', 'Floor', 'A', 1, 5000)],
        now,
      )
      expect(result.ok).toBe(false)
    })
  })

  describe('Concert cancellation & cross-service effects', () => {
    beforeEach(() => {
      concertService.createConcert(
        'CON-CANCEL',
        'Cancellable Show',
        'Artist X',
        'Grand Théâtre',
        doorsOpen,
        startTime,
        endTime,
        [
          new StandardSeat('C-S1', 'Main', 'A', 1, 8000),
          new VipSeat('C-V1', 'VIP', 'V', 1, 20000),
        ],
        now,
        'Mbalax',
      )
    })

    it('cancels an eligible concert and rejects repeated cancellation', () => {
      const firstCancel = concertService.cancelConcert('CON-CANCEL', now)
      expect(firstCancel.ok).toBe(true)
      expect(concertsRepo.findById('CON-CANCEL')?.isCancelled()).toBe(true)

      const secondCancel = concertService.cancelConcert('CON-CANCEL', now)
      expect(secondCancel.ok).toBe(false)
    })

    it('rejects cancellation after the concert has started', () => {
      const atStart = new Date(startTime.getTime())
      const afterStart = new Date(startTime.getTime() + 10 * 60 * 1000)

      expect(concertService.cancelConcert('CON-CANCEL', atStart).ok).toBe(false)
      expect(concertService.cancelConcert('CON-CANCEL', afterStart).ok).toBe(false)
      expect(concertsRepo.findById('CON-CANCEL')?.isCancelled()).toBe(false)
    })

    it('prevents new purchases and enables active-ticket cancellation refund after 24h deadline', () => {
      const buy = salesService.buyTicket('CUST-A', 'CON-CANCEL', 'C-V1', now)
      expect(buy.ok).toBe(true)
      if (!buy.ok) return

      const within24h = new Date('2027-08-10T10:00:00Z') // 10 hours before start

      // Standard refund rejected before cancellation
      expect(
        ticketService.requestRefund(buy.ticket.getId(), 'CUST-A', within24h).ok,
      ).toBe(false)

      // Cancel concert before start
      expect(concertService.cancelConcert('CON-CANCEL', within24h).ok).toBe(true)

      // Disappears from customer browse and blocks new purchases
      expect(salesService.browseConcerts(within24h)).toEqual([])
      expect(
        salesService.buyTicket('CUST-B', 'CON-CANCEL', 'C-S1', within24h).ok,
      ).toBe(false)

      // Existing ticket remains visible and is now eligible for full cancellation refund
      expect(ticketService.viewMyTickets('CUST-A')).toHaveLength(1)
      const refund = ticketService.requestRefund(
        buy.ticket.getId(),
        'CUST-A',
        within24h,
      )
      expect(refund).toEqual({ ok: true, amount: 20000 })
      expect(buy.ticket.getStatus()).toBe(TicketStatus.REFUNDED)
    })
  })

  describe('Gate entrance validation window & ticket lifecycle', () => {
    let ticketId: string

    beforeEach(() => {
      concertService.createConcert(
        'CON-GATE',
        'Gate Validation Live',
        'Jazz Quartet',
        'Théâtre Daniel Sorano',
        doorsOpen,
        startTime,
        endTime,
        [new StandardSeat('G-S1', 'Hall', 'A', 1, 7000)],
        now,
        'Jazz',
      )

      const buy = salesService.buyTicket('CUST-A', 'CON-GATE', 'G-S1', now)
      expect(buy.ok).toBe(true)
      if (!buy.ok) {
        throw new Error('Expected setup purchase to succeed')
      }
      ticketId = buy.ticket.getId()
    })

    it('rejects validation before entrance opens', () => {
      const oneMsBeforeOpen = new Date(doorsOpen.getTime() - 1)
      const result = ticketService.validateTicket(ticketId, 'CON-GATE', oneMsBeforeOpen)

      expect(result.ok).toBe(false)
      expect(ticketService.viewMyTickets('CUST-A')[0]?.getStatus()).toBe(
        TicketStatus.ACTIVE,
      )
    })

    it('succeeds at exact opening time, updates customer ticket history to USED, keeps seat sold, and rejects repeat scans', () => {
      const exactOpen = new Date(doorsOpen.getTime())
      const firstScan = ticketService.validateTicket(ticketId, 'CON-GATE', exactOpen)
      expect(firstScan).toEqual({ ok: true })

      const history = ticketService.viewMyTickets('CUST-A')
      expect(history[0]?.getStatus()).toBe(TicketStatus.USED)
      expect(concertsRepo.findById('CON-GATE')?.getSeatById('G-S1')?.isAvailable()).toBe(
        false,
      )

      const repeatScan = ticketService.validateTicket(
        ticketId,
        'CON-GATE',
        new Date(doorsOpen.getTime() + 5 * 60 * 1000),
      )
      expect(repeatScan.ok).toBe(false)
    })

    it('rejects validation at exact closing time (end time exclusive)', () => {
      const exactEnd = new Date(endTime.getTime())
      const result = ticketService.validateTicket(ticketId, 'CON-GATE', exactEnd)

      expect(result.ok).toBe(false)
      expect(ticketService.viewMyTickets('CUST-A')[0]?.getStatus()).toBe(
        TicketStatus.ACTIVE,
      )
    })
  })
})
