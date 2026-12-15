import type { Concert } from '../domain/Concert.ts'
import type { Seat } from '../domain/Seat.ts'
import type { Ticket } from '../domain/Ticket.ts'
import type { SalesService } from '../services/SalesService.ts'
import type { Clock } from './AppClock.ts'
import type { Screen } from './Screen.ts'
import {
  copyToClipboard,
  createEl,
  createHeroCirclesSvg,
  createMusicNoteSvg,
  formatCardDate,
  formatCurrency,
  formatFullDateTime,
  formatTimeOnly,
  getConcertCategorySummary,
  getGenreTheme,
  getSeatCategoryInfo,
  getStartingPrice,
} from './formatters.ts'

type PurchaseFeedback =
  | { kind: 'success'; ticket: Ticket }
  | { kind: 'error'; reason: string }
  | null

/**
 * Customer discovery, concert details, interactive seat map, and checkout screen.
 * Upgraded from the initial SalesScreen while strictly preserving SalesService integration.
 */
export class SalesScreen implements Screen {
  private readonly sales: SalesService
  private readonly getCustomerId: () => string
  private readonly getCustomerName: () => string
  private readonly clock: Clock
  private readonly root: HTMLElement
  private readonly onNavigateToMyTickets: () => void

  private selectedConcertId: string | null = null
  private selectedSeatId: string | null = null
  private searchQuery = ''
  private selectedGenre = 'ALL'
  private feedback: PurchaseFeedback = null

  constructor(
    sales: SalesService,
    getCustomerId: () => string,
    getCustomerName: () => string,
    clock: Clock,
    root: HTMLElement,
    onNavigateToMyTickets: () => void,
  ) {
    this.sales = sales
    this.getCustomerId = getCustomerId
    this.getCustomerName = getCustomerName
    this.clock = clock
    this.root = root
    this.onNavigateToMyTickets = onNavigateToMyTickets
  }

  public showDiscovery(): void {
    this.selectedConcertId = null
    this.selectedSeatId = null
    this.feedback = null
    this.render()
  }

  public clearCustomerFeedback(): void {
    this.feedback = null
    this.selectedSeatId = null
  }

  public render(): void {
    this.root.replaceChildren()
    const now = this.clock.now()
    const openConcerts = this.sales.browseConcerts(now)

    if (this.selectedConcertId !== null) {
      const concert = openConcerts.find((c) => c.getId() === this.selectedConcertId)
      if (concert) {
        this.renderConcertDetail(concert)
        return
      }
      this.renderStaleSelectionView()
      return
    }

    this.renderDiscoveryView(openConcerts, now)
  }

  private renderDiscoveryView(openConcerts: Concert[], now: Date): void {
    this.root.append(this.buildHeroSection())

    const eventsSection = createEl('section', 'upcoming-section')
    eventsSection.id = 'upcoming-events'
    eventsSection.setAttribute('aria-labelledby', 'upcoming-events-heading')

    const headerRow = createEl('div', 'section-header')
    const heading = createEl('h2', 'section-title', 'Upcoming events')
    heading.id = 'upcoming-events-heading'

    const viewAllBtn = createEl(
      'button',
      'text-action-btn',
      this.searchQuery || this.selectedGenre !== 'ALL'
        ? `View all (${openConcerts.length})`
        : 'View all',
    )
    viewAllBtn.type = 'button'
    viewAllBtn.addEventListener('click', () => {
      this.searchQuery = ''
      this.selectedGenre = 'ALL'
      this.render()
      document.getElementById('upcoming-events')?.scrollIntoView({ behavior: 'smooth' })
    })

    headerRow.append(heading, viewAllBtn)
    eventsSection.append(headerRow)

    const gridHost = createEl('div', 'events-grid-host')

    // Search + Genre filter bar (updates gridHost in place so search input keeps focus)
    if (openConcerts.length > 0) {
      eventsSection.append(
        this.buildFilterBar(openConcerts, now, gridHost, viewAllBtn),
      )
    }

    this.renderConcertGridInto(gridHost, openConcerts, now)
    eventsSection.append(gridHost)
    this.root.append(eventsSection)
  }

  private buildHeroSection(): HTMLElement {
    const hero = createEl('section', 'hero-card')
    hero.setAttribute('aria-labelledby', 'hero-heading')
    hero.append(createHeroCirclesSvg())

    const inner = createEl('div', 'hero-inner')
    inner.append(createEl('p', 'hero-eyebrow', 'LIVE EXPERIENCES'))

    const title = createEl('h1', 'hero-title', 'The stage is yours.')
    title.id = 'hero-heading'
    inner.append(title)

    inner.append(createEl('p', 'hero-subtitle', 'Discover. Book. Experience.'))

    const ctaBtn = createEl('button', 'btn btn-primary btn-hero', 'Explore concerts')
    ctaBtn.type = 'button'
    ctaBtn.addEventListener('click', () => {
      const target = document.getElementById('upcoming-events')
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    inner.append(ctaBtn)

    hero.append(inner)
    return hero
  }

  private buildFilterBar(
    openConcerts: Concert[],
    now: Date,
    gridHost: HTMLElement,
    viewAllBtn: HTMLButtonElement,
  ): HTMLElement {
    const bar = createEl('div', 'filter-bar')

    const searchWrap = createEl('div', 'search-wrap')
    const searchLabel = createEl('label', 'sr-only', 'Search concerts by title, artist, venue, or genre')
    searchLabel.htmlFor = 'concert-search-input'

    const searchInput = createEl('input', 'search-input')
    searchInput.id = 'concert-search-input'
    searchInput.type = 'search'
    searchInput.placeholder = 'Search by concert, artist, or venue...'
    searchInput.value = this.searchQuery
    searchInput.addEventListener('input', () => {
      this.searchQuery = searchInput.value
      viewAllBtn.textContent =
        this.searchQuery || this.selectedGenre !== 'ALL'
          ? `View all (${openConcerts.length})`
          : 'View all'
      this.renderConcertGridInto(gridHost, openConcerts, now)
    })

    searchWrap.append(searchLabel, searchInput)

    const genres = Array.from(
      new Set(
        openConcerts
          .map((concert) => concert.getGenre().trim())
          .filter((genre) => genre.length > 0),
      ),
    )

    const pills = createEl('div', 'pill-filters')
    pills.setAttribute('role', 'group')
    pills.setAttribute('aria-label', 'Filter concerts by genre')

    const allGenres = ['ALL', ...genres]
    for (const genre of allGenres) {
      const label = genre === 'ALL' ? 'All genres' : genre
      const pill = createEl(
        'button',
        `filter-pill${this.selectedGenre === genre ? ' is-active' : ''}`,
        label,
      )
      pill.type = 'button'
      pill.setAttribute('aria-pressed', String(this.selectedGenre === genre))
      pill.addEventListener('click', () => {
        this.selectedGenre = genre
        for (const sibling of pills.querySelectorAll('button')) {
          const active = sibling === pill
          sibling.classList.toggle('is-active', active)
          sibling.setAttribute('aria-pressed', String(active))
        }
        viewAllBtn.textContent =
          this.searchQuery || this.selectedGenre !== 'ALL'
            ? `View all (${openConcerts.length})`
            : 'View all'
        this.renderConcertGridInto(gridHost, openConcerts, now)
      })
      pills.append(pill)
    }

    bar.append(searchWrap, pills)
    return bar
  }

  private renderConcertGridInto(
    host: HTMLElement,
    openConcerts: Concert[],
    now: Date,
  ): void {
    host.replaceChildren()

    if (openConcerts.length === 0) {
      const empty = createEl('div', 'empty-state')
      empty.append(
        createEl('h3', 'empty-state-title', 'No concerts open for ticket sales'),
        createEl(
          'p',
          'empty-state-desc',
          'All scheduled events have either started, sold out, or been cancelled for the current clock time.',
        ),
      )
      host.append(empty)
      return
    }

    const query = this.searchQuery.trim().toLowerCase()
    const filtered = openConcerts.filter((concert) => {
      const matchesGenre =
        this.selectedGenre === 'ALL' ||
        concert.getGenre().trim().toLowerCase() === this.selectedGenre.toLowerCase()

      if (!matchesGenre) {
        return false
      }

      if (!query) {
        return true
      }

      const haystack = [
        concert.getTitle(),
        concert.getArtist(),
        concert.getVenue(),
        concert.getGenre(),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })

    if (filtered.length === 0) {
      const empty = createEl('div', 'empty-state')
      empty.append(
        createEl('h3', 'empty-state-title', 'No matching concerts'),
        createEl(
          'p',
          'empty-state-desc',
          'Try clearing your search query or selecting another music genre.',
        ),
      )
      const clearBtn = createEl('button', 'btn btn-secondary btn-sm', 'Reset filters')
      clearBtn.type = 'button'
      clearBtn.addEventListener('click', () => {
        this.searchQuery = ''
        this.selectedGenre = 'ALL'
        this.render()
      })
      empty.append(clearBtn)
      host.append(empty)
      return
    }

    const grid = createEl('div', 'events-grid')
    for (const concert of filtered) {
      grid.append(this.buildConcertCard(concert, now))
    }
    host.append(grid)
  }

  private buildConcertCard(concert: Concert, now: Date): HTMLElement {
    const card = createEl('article', 'event-card')
    const theme = getGenreTheme(concert.getGenre())
    const availableCount = concert.getAvailableSeats().length
    const totalCount = concert.getSeats().length
    const startingPrice = getStartingPrice(concert)
    const hoursUntilStart =
      (concert.getStartDateTime().getTime() - now.getTime()) / (60 * 60 * 1000)

    const artwork = createEl('div', `event-artwork ${theme.className}`)
    const artworkTop = createEl('div', 'artwork-top')
    artworkTop.append(
      createEl('span', 'genre-label', theme.label),
      createEl(
        'span',
        'availability-chip',
        `${availableCount}/${totalCount} seats left`,
      ),
    )

    const noteWrap = createEl('div', 'card-note-wrap')
    noteWrap.append(createMusicNoteSvg())
    artwork.append(artworkTop, noteWrap)

    const body = createEl('div', 'event-card-body')
    const dateRow = createEl('div', 'event-date-row')
    dateRow.append(
      createEl(
        'span',
        undefined,
        `${formatCardDate(concert.getStartDateTime())} · ${formatTimeOnly(concert.getStartDateTime())}`,
      ),
    )
    if (hoursUntilStart > 0 && hoursUntilStart < 24) {
      dateRow.append(createEl('span', 'soon-badge', 'Starts < 24h'))
    }

    const title = createEl('h3', 'event-title', concert.getTitle())
    const meta = createEl(
      'p',
      'event-meta',
      `${concert.getArtist()} · ${concert.getVenue()}`,
    )
    const price = createEl(
      'p',
      'event-price',
      `From ${formatCurrency(startingPrice)}`,
    )

    const footer = createEl('div', 'event-card-footer')
    const getTicketsBtn = createEl(
      'button',
      'btn btn-secondary btn-full',
      'Get tickets',
    )
    getTicketsBtn.type = 'button'
    getTicketsBtn.addEventListener('click', () => {
      this.selectedConcertId = concert.getId()
      this.selectedSeatId = null
      this.feedback = null
      this.render()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })
    footer.append(getTicketsBtn)

    body.append(dateRow, title, meta, price, footer)
    card.append(artwork, body)
    return card
  }

  private renderConcertDetail(concert: Concert): void {
    const topBar = createEl('div', 'detail-topbar')
    const backBtn = createEl('button', 'btn btn-ghost btn-sm', '← Back to concerts')
    backBtn.type = 'button'
    backBtn.addEventListener('click', () => {
      this.selectedConcertId = null
      this.selectedSeatId = null
      this.feedback = null
      this.render()
    })

    const myTicketsShortcut = createEl(
      'button',
      'btn btn-secondary btn-sm',
      'Go to My tickets',
    )
    myTicketsShortcut.type = 'button'
    myTicketsShortcut.addEventListener('click', () => {
      this.onNavigateToMyTickets()
    })

    topBar.append(backBtn, myTicketsShortcut)
    this.root.append(topBar)

    if (this.feedback) {
      this.root.append(this.buildFeedbackBanner(this.feedback))
    }

    // Concert Header Info Banner
    const detailBanner = createEl('section', 'concert-detail-banner')
    const theme = getGenreTheme(concert.getGenre())
    const strip = createEl('div', `concert-detail-strip ${theme.className}`)

    const stripLeft = createEl('div')
    stripLeft.append(
      createEl('span', 'genre-label', theme.label),
      createEl('h1', 'concert-detail-title', concert.getTitle()),
      createEl(
        'p',
        'concert-detail-artist',
        `${concert.getArtist()} — ${concert.getVenue()}`,
      ),
    )

    const availableCount = concert.getAvailableSeats().length
    const totalCount = concert.getSeats().length
    const availBadge = createEl(
      'span',
      'availability-chip',
      `${availableCount} of ${totalCount} seats available`,
    )
    strip.append(stripLeft, availBadge)

    const infoGrid = createEl('div', 'concert-info-grid')
    infoGrid.append(
      this.buildInfoCell(
        'Doors open',
        formatFullDateTime(concert.getEntranceOpeningTime()),
      ),
      this.buildInfoCell(
        'Concert start',
        formatFullDateTime(concert.getStartDateTime()),
      ),
      this.buildInfoCell(
        'Concert end',
        formatFullDateTime(concert.getEndDateTime()),
      ),
      this.buildCategoryInfoCell(concert),
    )

    detailBanner.append(strip, infoGrid)
    this.root.append(detailBanner)

    // Clear stale selectedSeatId if that seat was already sold
    const selectedSeat = this.selectedSeatId
      ? concert.getSeatById(this.selectedSeatId)
      : undefined
    if (selectedSeat && !selectedSeat.isAvailable()) {
      this.selectedSeatId = null
    }
    const activeSelectedSeat = this.selectedSeatId
      ? concert.getSeatById(this.selectedSeatId)
      : undefined

    const bookingLayout = createEl('div', 'seat-booking-layout')
    bookingLayout.append(
      this.buildSeatMapPanel(concert),
      this.buildCheckoutPanel(concert, activeSelectedSeat),
    )
    this.root.append(bookingLayout)
  }

  private buildInfoCell(label: string, value: string): HTMLElement {
    const cell = createEl('div')
    cell.append(
      createEl('span', 'info-cell-label', label),
      createEl('span', 'info-cell-value', value),
    )
    return cell
  }

  private buildCategoryInfoCell(concert: Concert): HTMLElement {
    const cell = createEl('div')
    cell.append(createEl('span', 'info-cell-label', 'Seat categories'))
    const tags = createEl('div', 'category-tags')
    for (const category of getConcertCategorySummary(concert)) {
      tags.append(createEl('span', 'category-tag', category))
    }
    cell.append(tags)
    return cell
  }

  private buildSeatMapPanel(concert: Concert): HTMLElement {
    const panel = createEl('section', 'seat-map-panel')
    panel.setAttribute('aria-label', 'Interactive seat map')

    panel.append(createEl('div', 'stage-indicator', 'STAGE'))

    // Legend
    const legend = createEl('div', 'seat-legend')
    const legendEntries: Array<{ swatch: string; text: string }> = [
      { swatch: 'swatch-standard', text: 'Standard' },
      { swatch: 'swatch-vip', text: 'VIP' },
      { swatch: 'swatch-custom', text: 'Custom category' },
      { swatch: 'swatch-selected', text: 'Selected' },
      { swatch: 'swatch-sold', text: 'Sold' },
    ]
    for (const entry of legendEntries) {
      const item = createEl('span', 'legend-item')
      item.append(
        createEl('span', `legend-swatch ${entry.swatch}`),
        createEl('span', undefined, entry.text),
      )
      legend.append(item)
    }
    panel.append(legend)

    // Group seats by Section -> Row
    const sections = new Map<string, Map<string, Seat[]>>()
    for (const seat of concert.getSeats()) {
      const sectionName = seat.getSection()
      let rowsMap = sections.get(sectionName)
      if (!rowsMap) {
        rowsMap = new Map<string, Seat[]>()
        sections.set(sectionName, rowsMap)
      }
      const rowName = seat.getRow()
      const rowSeats = rowsMap.get(rowName) ?? []
      rowSeats.push(seat)
      rowsMap.set(rowName, rowSeats)
    }

    for (const [sectionName, rowsMap] of sections) {
      const sectionBlock = createEl('div', 'seat-section-block')
      const sectionSeats = Array.from(rowsMap.values()).flat()
      const sectionAvailable = sectionSeats.filter((s) => s.isAvailable()).length

      const header = createEl('div', 'seat-section-header')
      header.append(
        createEl('h2', 'seat-section-title', sectionName),
        createEl(
          'span',
          'seat-section-meta',
          `${sectionAvailable}/${sectionSeats.length} available`,
        ),
      )
      sectionBlock.append(header)

      for (const [rowName, seats] of rowsMap) {
        const sortedSeats = [...seats].sort(
          (a, b) => a.getSeatNumber() - b.getSeatNumber(),
        )
        const rowEl = createEl('div', 'seat-row')
        rowEl.append(createEl('span', 'seat-row-label', `Row ${rowName}`))

        const grid = createEl('div', 'seat-row-grid')
        for (const seat of sortedSeats) {
          grid.append(this.buildSeatButton(seat))
        }
        rowEl.append(grid)
        sectionBlock.append(rowEl)
      }

      panel.append(sectionBlock)
    }

    return panel
  }

  private buildSeatButton(seat: Seat): HTMLButtonElement {
    const category = getSeatCategoryInfo(seat)
    const available = seat.isAvailable()
    const isSelected = available && this.selectedSeatId === seat.getId()

    const classes = ['seat-btn', `seat-${category.kind}`]
    if (!available) {
      classes.push('is-sold')
    }
    if (isSelected) {
      classes.push('is-selected')
    }

    const btn = createEl('button', classes.join(' '))
    btn.type = 'button'
    btn.disabled = !available
    btn.setAttribute('aria-pressed', String(isSelected))
    btn.setAttribute(
      'aria-label',
      `${seat.getLabel()} — ${formatCurrency(seat.getPrice())} — ${available ? 'Available' : 'Sold'}`,
    )

    btn.append(
      createEl('span', 'seat-code', `${seat.getRow()}${seat.getSeatNumber()}`),
      createEl(
        'span',
        'seat-price-mini',
        available ? formatCurrency(seat.getPrice()) : 'Sold',
      ),
    )

    if (available) {
      btn.addEventListener('click', () => {
        this.selectedSeatId =
          this.selectedSeatId === seat.getId() ? null : seat.getId()
        this.feedback = null
        this.render()
      })
    }

    return btn
  }

  private buildCheckoutPanel(
    concert: Concert,
    selectedSeat: Seat | undefined,
  ): HTMLElement {
    const aside = createEl('aside', 'checkout-panel')
    aside.setAttribute('aria-label', 'Purchase summary')
    aside.append(createEl('h2', 'checkout-heading', 'Purchase summary'))

    if (!selectedSeat) {
      const empty = createEl(
        'div',
        'checkout-empty',
        'Select an available seat from the map to inspect category benefits and review your purchase.',
      )
      aside.append(empty)
    } else {
      const category = getSeatCategoryInfo(selectedSeat)
      const box = createEl('div', 'checkout-summary-box')

      box.append(
        this.buildSummaryRow('Customer (Demo)', `${this.getCustomerName()} (${this.getCustomerId()})`),
        this.buildSummaryRow('Concert', concert.getTitle()),
        this.buildSummaryRow('Seat', selectedSeat.getLabel()),
        this.buildSummaryRow('Category', category.name),
        this.buildSummaryRow('Seat ID', selectedSeat.getId()),
      )

      if (category.perks.length > 0) {
        const perksWrap = createEl('div')
        perksWrap.append(createEl('span', 'info-cell-label', 'Included benefits'))
        const list = createEl('ul', 'perks-list')
        for (const perk of category.perks) {
          list.append(createEl('li', 'perk-chip', perk))
        }
        perksWrap.append(list)
        box.append(perksWrap)
      }

      const totalRow = this.buildSummaryRow(
        'Total price',
        formatCurrency(selectedSeat.getPrice()),
      )
      totalRow.classList.add('summary-total')
      box.append(totalRow)
      aside.append(box)
    }

    const confirmBtn = createEl(
      'button',
      'btn btn-primary btn-full',
      selectedSeat
        ? `Confirm purchase · ${formatCurrency(selectedSeat.getPrice())}`
        : 'Select a seat to continue',
    )
    confirmBtn.type = 'button'
    confirmBtn.disabled = !selectedSeat
    confirmBtn.addEventListener('click', () => {
      if (!selectedSeat) {
        return
      }
      this.confirmPurchase(concert, selectedSeat)
    })

    aside.append(
      confirmBtn,
      createEl(
        'p',
        'checkout-note',
        'Box office rules apply: up to 5 non-refunded tickets per customer per concert. SalesService validates every booking.',
      ),
    )

    return aside
  }

  private buildSummaryRow(label: string, value: string): HTMLElement {
    const row = createEl('div', 'summary-row')
    row.append(
      createEl('span', 'summary-label', label),
      createEl('span', 'summary-value', value),
    )
    return row
  }

  private confirmPurchase(concert: Concert, seat: Seat): void {
    const result = this.sales.buyTicket(
      this.getCustomerId(),
      concert.getId(),
      seat.getId(),
      this.clock.now(),
    )

    if (result.ok) {
      this.feedback = { kind: 'success', ticket: result.ticket }
      this.selectedSeatId = null
    } else {
      this.feedback = { kind: 'error', reason: result.reason }
    }

    this.render()
  }

  private buildFeedbackBanner(feedback: NonNullable<PurchaseFeedback>): HTMLElement {
    if (feedback.kind === 'error') {
      const banner = createEl('div', 'banner banner-error')
      banner.setAttribute('role', 'alert')
      banner.append(
        createEl('p', 'banner-title', 'Purchase could not be completed'),
        createEl('p', 'banner-text', feedback.reason),
      )
      return banner
    }

    const ticket = feedback.ticket
    const banner = createEl('div', 'banner banner-success')
    banner.setAttribute('role', 'status')
    banner.setAttribute('aria-live', 'polite')

    banner.append(
      createEl('p', 'banner-title', 'Ticket purchased successfully'),
      createEl(
        'p',
        'banner-text',
        `${ticket.getSeat().getLabel()} for ${ticket.getConcert().getTitle()} — ${formatCurrency(ticket.getPrice())}`,
      ),
    )

    const idRow = createEl('div', 'banner-actions')
    idRow.append(
      createEl('span', 'field-label', 'Ticket ID:'),
      createEl('code', 'mono-code', ticket.getId()),
    )

    const copyBtn = createEl('button', 'btn btn-ghost btn-sm', 'Copy ticket ID')
    copyBtn.type = 'button'
    copyBtn.addEventListener('click', () => {
      void copyToClipboard(ticket.getId()).then((copied) => {
        copyBtn.textContent = copied ? 'Copied!' : 'Copy failed'
        window.setTimeout(() => {
          copyBtn.textContent = 'Copy ticket ID'
        }, 1800)
      })
    })

    const myTicketsBtn = createEl(
      'button',
      'btn btn-primary btn-sm',
      'View in My tickets',
    )
    myTicketsBtn.type = 'button'
    myTicketsBtn.addEventListener('click', () => {
      this.onNavigateToMyTickets()
    })

    idRow.append(copyBtn, myTicketsBtn)
    banner.append(idRow)
    return banner
  }

  private renderStaleSelectionView(): void {
    if (this.feedback) {
      this.root.append(this.buildFeedbackBanner(this.feedback))
    }

    const notice = createEl('div', 'empty-state')
    notice.append(
      createEl(
        'h2',
        'empty-state-title',
        'This concert is no longer open for ticket sales',
      ),
      createEl(
        'p',
        'empty-state-desc',
        'The selected concert has sold out, started, or been cancelled under the current clock time.',
      ),
    )

    const actions = createEl('div', 'banner-actions')
    const backBtn = createEl('button', 'btn btn-primary', 'Browse available concerts')
    backBtn.type = 'button'
    backBtn.addEventListener('click', () => {
      this.selectedConcertId = null
      this.selectedSeatId = null
      this.feedback = null
      this.render()
    })

    const ticketsBtn = createEl('button', 'btn btn-secondary', 'Go to My tickets')
    ticketsBtn.type = 'button'
    ticketsBtn.addEventListener('click', () => {
      this.onNavigateToMyTickets()
    })

    actions.append(backBtn, ticketsBtn)
    notice.append(actions)
    this.root.append(notice)
  }
}
