import { Customer } from '../domain/Customer.ts'
import { StandardSeat } from '../domain/StandardSeat.ts'
import { VipSeat } from '../domain/VIPSeat.ts'
import { CustomSeat } from '../domain/CustomSeat.ts'
import type { Seat } from '../domain/Seat.ts'
import type { Repository } from '../storage/Repository.ts'
import type { ConcertService } from '../services/ConcertService.ts'
import type { SalesService } from '../services/SalesService.ts'

export interface DemoSeedSummary {
  customerIds: string[]
  featuredConcertId: string
  shortNoticeConcertId: string
  ongoingConcertId: string
  cancelledConcertId: string
  seededTicketIds: string[]
}

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

function offsetFrom(base: Date, offsetMs: number): Date {
  return new Date(base.getTime() + offsetMs)
}

function buildDakarLiveFestivalSeats(): Seat[] {
  const seats: Seat[] = []
  // VIP Row A (4 seats)
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new VipSeat(
        `DLF-VIP-A${i}`,
        'VIP Lounge',
        'A',
        i,
        25000,
        true,
        i <= 2,
        true,
      ),
    )
  }
  // Golden Circle Custom Row B (6 seats)
  for (let i = 1; i <= 6; i++) {
    seats.push(
      new CustomSeat(
        `DLF-GC-B${i}`,
        'Golden Circle',
        'B',
        i,
        12000,
        'Golden Circle',
      ),
    )
  }
  // Standard Floor Rows C & D (8 seats)
  for (const row of ['C', 'D']) {
    for (let i = 1; i <= 4; i++) {
      seats.push(
        new StandardSeat(
          `DLF-STD-${row}${i}`,
          'Main Floor',
          row,
          i,
          5000,
          row === 'C' ? 'Front Standard' : 'Standard',
        ),
      )
    }
  }
  return seats
}

function buildAcousticNightsSeats(): Seat[] {
  const seats: Seat[] = []
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new VipSeat(
        `ACN-VIP-A${i}`,
        'Intimate VIP',
        'A',
        i,
        22000,
        true,
        false,
        true,
      ),
    )
  }
  for (let i = 1; i <= 6; i++) {
    seats.push(
      new CustomSeat(
        `ACN-BAL-B${i}`,
        'Balcony',
        'B',
        i,
        15000,
        'Balcony Lounge',
      ),
    )
  }
  for (let i = 1; i <= 6; i++) {
    seats.push(
      new StandardSeat(
        `ACN-STD-C${i}`,
        'Orchestra',
        'C',
        i,
        10000,
        'Acoustic Standard',
      ),
    )
  }
  return seats
}

function buildMbalaxSeats(): Seat[] {
  const seats: Seat[] = []
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new VipSeat(
        `MBL-VIP-A${i}`,
        'Royal Box',
        'A',
        i,
        20000,
        true,
        true,
        true,
      ),
    )
  }
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new CustomSeat(
        `MBL-PIT-B${i}`,
        'Stage Front',
        'B',
        i,
        14000,
        'Front Pit',
      ),
    )
  }
  for (let i = 1; i <= 6; i++) {
    seats.push(
      new StandardSeat(
        `MBL-STD-C${i}`,
        'Grand Hall',
        'C',
        i,
        7500,
        'Standard',
      ),
    )
  }
  return seats
}

function buildGoreeJazzSeats(): Seat[] {
  const seats: Seat[] = []
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new VipSeat(
        `GJZ-VIP-A${i}`,
        'Oceanfront VIP',
        'A',
        i,
        18000,
        true,
        false,
        true,
      ),
    )
  }
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new CustomSeat(
        `GJZ-TER-B${i}`,
        'Sunset Terrace',
        'B',
        i,
        13000,
        'Terrace View',
      ),
    )
  }
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new StandardSeat(
        `GJZ-STD-C${i}`,
        'Courtyard',
        'C',
        i,
        8000,
        'Standard',
      ),
    )
  }
  return seats
}

function buildOngoingSessionSeats(): Seat[] {
  const seats: Seat[] = []
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new VipSeat(
        `SLJ-VIP-A${i}`,
        'Stage VIP',
        'A',
        i,
        15000,
        true,
        false,
        true,
      ),
    )
  }
  for (let i = 1; i <= 6; i++) {
    seats.push(
      new StandardSeat(
        `SLJ-STD-B${i}`,
        'Main Hall',
        'B',
        i,
        6000,
        'Standard',
      ),
    )
  }
  return seats
}

function buildCancelledConcertSeats(): Seat[] {
  const seats: Seat[] = []
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new CustomSeat(
        `CEW-FAN-A${i}`,
        'Fan Zone',
        'A',
        i,
        11000,
        'Early Bird',
      ),
    )
  }
  for (let i = 1; i <= 4; i++) {
    seats.push(
      new StandardSeat(
        `CEW-STD-B${i}`,
        'General Admission',
        'B',
        i,
        6500,
        'Standard',
      ),
    )
  }
  return seats
}

/**
 * Seeds realistic fictional Senegal-inspired demo concerts, customers, and tickets
 * strictly through ConcertService, SalesService, and the Customer repository.
 */
export function seedDemoData(
  concertService: ConcertService,
  salesService: SalesService,
  customersRepo: Repository<Customer>,
  baseNow: Date,
): DemoSeedSummary {
  const customers = [
    new Customer('CUST-001', 'Awa Diop'),
    new Customer('CUST-002', 'Moussa Ndiaye'),
    new Customer('CUST-003', 'Fatou Sall'),
  ]

  for (const customer of customers) {
    customersRepo.save(customer)
  }

  // 1. Dakar Live Festival — Open for sales (> 24h away, standard refund eligible)
  const dakarLiveStart = offsetFrom(baseNow, 8 * DAY_MS)
  concertService.createConcert(
    'CON-001',
    'Dakar Live Festival',
    'Talla & The Dakar All-Stars',
    'Dakar Arena, Diamniadio',
    offsetFrom(dakarLiveStart, -2 * HOUR_MS),
    dakarLiveStart,
    offsetFrom(dakarLiveStart, 3.5 * HOUR_MS),
    buildDakarLiveFestivalSeats(),
    baseNow,
    'Afrobeats',
  )

  // 2. Acoustic Nights — Open for sales (> 24h away, standard refund eligible)
  const acousticStart = offsetFrom(baseNow, 15 * DAY_MS)
  concertService.createConcert(
    'CON-002',
    'Acoustic Nights',
    'Ndeye Kora Ensemble',
    'Institut Français de Dakar',
    offsetFrom(acousticStart, -1.5 * HOUR_MS),
    acousticStart,
    offsetFrom(acousticStart, 2.5 * HOUR_MS),
    buildAcousticNightsSeats(),
    baseNow,
    'Acoustic',
  )

  // 3. Mbalax Under the Stars — Open for sales (< 24h away: demonstrates refund deadline rejection)
  const mbalaxStart = offsetFrom(baseNow, 12 * HOUR_MS)
  concertService.createConcert(
    'CON-003',
    'Mbalax Under the Stars',
    'Orchestre Teranga',
    'Grand Théâtre National',
    offsetFrom(mbalaxStart, -2 * HOUR_MS),
    mbalaxStart,
    offsetFrom(mbalaxStart, 3 * HOUR_MS),
    buildMbalaxSeats(),
    baseNow,
    'Mbalax',
  )

  // 4. Gorée Sunset Jazz — Open for sales (> 24h away, 4th card on landing page)
  const goreeStart = offsetFrom(baseNow, 22 * DAY_MS)
  concertService.createConcert(
    'CON-004',
    'Gorée Sunset Jazz',
    'Samba Diallo Quartet',
    'Place du Souvenir Africain',
    offsetFrom(goreeStart, -1.5 * HOUR_MS),
    goreeStart,
    offsetFrom(goreeStart, 3 * HOUR_MS),
    buildGoreeJazzSeats(),
    baseNow,
    'Jazz',
  )

  // 5. Saint-Louis Live Session — Ongoing concert with entrance currently open
  // Created and booked using a historical timestamp (48h earlier) so all business rules are respected.
  const historicalSeedTime = offsetFrom(baseNow, -48 * HOUR_MS)
  concertService.createConcert(
    'CON-005',
    'Saint-Louis Live Session',
    'Ndongo & River Brass',
    'Théâtre Daniel Sorano',
    offsetFrom(baseNow, -0.5 * HOUR_MS),
    offsetFrom(baseNow, -0.25 * HOUR_MS),
    offsetFrom(baseNow, 2.5 * HOUR_MS),
    buildOngoingSessionSeats(),
    historicalSeedTime,
    'Jazz',
  )

  // 6. Corniche Electro Wave — Cancelled concert (demonstrates cancellation refund exception)
  const electroStart = offsetFrom(baseNow, 5 * DAY_MS)
  concertService.createConcert(
    'CON-006',
    'Corniche Electro Wave',
    'DJ Kine & Collective',
    'Corniche Ouest Amphitheatre',
    offsetFrom(electroStart, -1.5 * HOUR_MS),
    electroStart,
    offsetFrom(electroStart, 3 * HOUR_MS),
    buildCancelledConcertSeats(),
    baseNow,
    'Electro',
  )

  const seededTicketIds: string[] = []

  const purchaseSeeds: Array<{
    customerId: string
    concertId: string
    seatId: string
    at: Date
  }> = [
    // Awa Diop (CUST-001): 4 tickets covering every refund & validation scenario
    { customerId: 'CUST-001', concertId: 'CON-001', seatId: 'DLF-GC-B1', at: baseNow },
    { customerId: 'CUST-001', concertId: 'CON-003', seatId: 'MBL-STD-C1', at: baseNow },
    {
      customerId: 'CUST-001',
      concertId: 'CON-005',
      seatId: 'SLJ-STD-B1',
      at: offsetFrom(baseNow, -36 * HOUR_MS),
    },
    { customerId: 'CUST-001', concertId: 'CON-006', seatId: 'CEW-FAN-A1', at: baseNow },

    // Moussa Ndiaye (CUST-002): 2 tickets for isolation & multi-customer demos
    { customerId: 'CUST-002', concertId: 'CON-001', seatId: 'DLF-VIP-A1', at: baseNow },
    { customerId: 'CUST-002', concertId: 'CON-002', seatId: 'ACN-STD-C1', at: baseNow },
  ]

  for (const seed of purchaseSeeds) {
    const result = salesService.buyTicket(
      seed.customerId,
      seed.concertId,
      seed.seatId,
      seed.at,
    )
    if (result.ok) {
      seededTicketIds.push(result.ticket.getId())
    }
  }

  // Cancel CON-006 after Awa purchased her ticket, via ConcertService
  concertService.cancelConcert('CON-006', baseNow)

  return {
    customerIds: customers.map((c) => c.getId()),
    featuredConcertId: 'CON-001',
    shortNoticeConcertId: 'CON-003',
    ongoingConcertId: 'CON-005',
    cancelledConcertId: 'CON-006',
    seededTicketIds,
  }
}
