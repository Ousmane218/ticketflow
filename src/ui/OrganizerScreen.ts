import type { Concert } from '../domain/Concert.ts'
import { ConcertStatus } from '../domain/ConcertStatus.ts'
import type { ConcertService } from '../services/ConcertService.ts'
import type { Clock } from './AppClock.ts'
import type { ConcertReader, Screen } from './Screen.ts'
import { SeatBuilder } from './SeatBuilder.ts'
import {
  attachDialogFocusTrap,
  createEl,
  formatCurrency,
  formatDateTimeLocalInput,
  formatFullDateTime,
  getGenreTheme,
  getSeatCategoryInfo,
} from './formatters.ts'

type OrganizerFilter = 'ALL' | 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' | 'UPCOMING' | 'ONGOING'

type OrganizerFeedback =
  | { kind: 'success'; title: string; detail: string }
  | { kind: 'error'; title: string; detail: string }
  | null

interface ConcertFormState {
  id: string
  title: string
  artist: string
  venue: string
  genre: string
  openingInput: string
  startInput: string
  endInput: string
}

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/**
 * Organizer event management dashboard, concert creation form with SeatBuilder,
 * and concert cancellation workflow. All state changes go exclusively through ConcertService.
 */
export class OrganizerScreen implements Screen {
  private readonly concertService: ConcertService
  private readonly concertReader: ConcertReader
  private readonly clock: Clock
  private readonly root: HTMLElement

  private mode: 'dashboard' | 'create' = 'dashboard'
  private searchQuery = ''
  private statusFilter: OrganizerFilter = 'ALL'
  private feedback: OrganizerFeedback = null
  private pendingCancelConcert: Concert | null = null
  private pendingFocusRestoreConcertId: string | null = null
  private detachDialogTrap: (() => void) | null = null

  private formState: ConcertFormState
  private readonly seatBuilder: SeatBuilder
  private seatBuilderHost: HTMLElement | null = null
  private reviewHost: HTMLElement | null = null
  private formFeedbackHost: HTMLElement | null = null

  constructor(
    concertService: ConcertService,
    concertReader: ConcertReader,
    clock: Clock,
    root: HTMLElement,
  ) {
    this.concertService = concertService
    this.concertReader = concertReader
    this.clock = clock
    this.root = root
    this.formState = this.createDefaultFormState()
    this.seatBuilder = new SeatBuilder(() => {
      this.clearStaleFormError()
      this.refreshBuilderAndReview()
    })
  }

  public render(): void {
    this.detachDialogTrap?.()
    this.detachDialogTrap = null
    this.root.replaceChildren()
    this.seatBuilderHost = null
    this.reviewHost = null
    this.formFeedbackHost = null

    if (this.mode === 'create') {
      this.renderCreateView()
      return
    }

    this.renderDashboardView()
  }

  private renderDashboardView(): void {
    const now = this.clock.now()
    const allConcerts = this.concertReader.findAll()

    const header = createEl('div', 'page-header')
    const headerText = createEl('div')
    headerText.append(
      createEl('h1', 'page-title', 'Organizer dashboard'),
      createEl(
        'p',
        'page-subtitle',
        'Manage upcoming concerts, track seat occupancy, and handle cancellations.',
      ),
    )

    const createBtn = createEl('button', 'btn btn-primary', '+ Create concert')
    createBtn.type = 'button'
    createBtn.addEventListener('click', () => {
      this.openCreateForm()
    })

    header.append(headerText, createBtn)
    this.root.append(header)

    if (this.feedback) {
      this.root.append(this.buildFeedbackBanner(this.feedback))
    }

    // Derived KPI statistics (strictly occupancy counts, never misrepresented as revenue)
    const scheduledCount = allConcerts.filter(
      (c) => c.getStatus(now) === ConcertStatus.SCHEDULED,
    ).length
    const completedCount = allConcerts.filter(
      (c) => c.getStatus(now) === ConcertStatus.COMPLETED,
    ).length
    const cancelledCount = allConcerts.filter(
      (c) => c.getStatus(now) === ConcertStatus.CANCELLED,
    ).length

    let totalSeats = 0
    let soldSeats = 0
    for (const concert of allConcerts) {
      const seats = concert.getSeats()
      const available = concert.getAvailableSeats().length
      totalSeats += seats.length
      soldSeats += seats.length - available
    }
    const occupancyPct = totalSeats > 0 ? Math.round((soldSeats / totalSeats) * 100) : 0

    const stats = createEl('section', 'stats-strip')
    stats.setAttribute('aria-label', 'Organizer summary statistics')
    stats.append(
      this.buildStatCard('Total concerts', String(allConcerts.length)),
      this.buildStatCard('Scheduled', String(scheduledCount)),
      this.buildStatCard('Completed', String(completedCount)),
      this.buildStatCard('Cancelled', String(cancelledCount)),
      this.buildStatCard('Seat occupancy', `${soldSeats}/${totalSeats} (${occupancyPct}%)`),
    )
    this.root.append(stats)

    const listHost = createEl('div', 'organizer-list-host')

    if (allConcerts.length > 0) {
      this.root.append(this.buildFilterBar(allConcerts, now, listHost))
    }

    this.renderConcertListInto(listHost, allConcerts, now)
    this.root.append(listHost)

    if (this.pendingCancelConcert) {
      this.root.append(this.buildCancelDialog(this.pendingCancelConcert))
    } else if (this.pendingFocusRestoreConcertId) {
      const targetId = this.pendingFocusRestoreConcertId
      this.pendingFocusRestoreConcertId = null
      const restoreBtn = this.root.querySelector<HTMLElement>(
        `[data-cancel-concert-id="${CSS.escape(targetId)}"]`,
      )
      restoreBtn?.focus()
    }
  }

  private buildStatCard(label: string, value: string): HTMLElement {
    const card = createEl('div', 'stat-card')
    card.append(
      createEl('span', 'stat-label', label),
      createEl('span', 'stat-number', value),
    )
    return card
  }

  private buildFilterBar(
    allConcerts: Concert[],
    now: Date,
    listHost: HTMLElement,
  ): HTMLElement {
    const bar = createEl('div', 'filter-bar')

    const searchWrap = createEl('div', 'search-wrap')
    const label = createEl('label', 'sr-only', 'Search organizer concerts')
    label.htmlFor = 'organizer-search-input'

    const input = createEl('input', 'search-input')
    input.id = 'organizer-search-input'
    input.type = 'search'
    input.placeholder = 'Search by ID, title, artist, venue, or genre...'
    input.value = this.searchQuery
    input.addEventListener('input', () => {
      this.searchQuery = input.value
      this.renderConcertListInto(listHost, allConcerts, now)
    })
    searchWrap.append(label, input)

    const pills = createEl('div', 'pill-filters')
    pills.setAttribute('role', 'group')
    pills.setAttribute('aria-label', 'Filter concerts by status')

    const options: Array<{ value: OrganizerFilter; label: string }> = [
      { value: 'ALL', label: `All (${allConcerts.length})` },
      { value: 'SCHEDULED', label: 'Scheduled' },
      { value: 'COMPLETED', label: 'Completed' },
      { value: 'CANCELLED', label: 'Cancelled' },
      { value: 'UPCOMING', label: 'Upcoming' },
      { value: 'ONGOING', label: 'Ongoing' },
    ]

    for (const option of options) {
      const btn = createEl(
        'button',
        `filter-pill${this.statusFilter === option.value ? ' is-active' : ''}`,
        option.label,
      )
      btn.type = 'button'
      btn.setAttribute('aria-pressed', String(this.statusFilter === option.value))
      btn.addEventListener('click', () => {
        this.statusFilter = option.value
        for (const sibling of pills.querySelectorAll('button')) {
          const active = sibling === btn
          sibling.classList.toggle('is-active', active)
          sibling.setAttribute('aria-pressed', String(active))
        }
        this.renderConcertListInto(listHost, allConcerts, now)
      })
      pills.append(btn)
    }

    bar.append(searchWrap, pills)
    return bar
  }

  private renderConcertListInto(
    host: HTMLElement,
    allConcerts: Concert[],
    now: Date,
  ): void {
    host.replaceChildren()

    if (allConcerts.length === 0) {
      const empty = createEl('div', 'empty-state')
      empty.append(
        createEl('h2', 'empty-state-title', 'No concerts scheduled yet'),
        createEl(
          'p',
          'empty-state-desc',
          'Create your first concert with Standard, VIP, and Custom seats to open ticket sales.',
        ),
      )
      const btn = createEl('button', 'btn btn-primary', '+ Create concert')
      btn.type = 'button'
      btn.addEventListener('click', () => {
        this.openCreateForm()
      })
      empty.append(btn)
      host.append(empty)
      return
    }

    const query = this.searchQuery.trim().toLowerCase()
    const filtered = allConcerts.filter((concert) => {
      if (!this.matchesFilter(concert, now)) {
        return false
      }
      if (!query) {
        return true
      }
      const haystack = [
        concert.getId(),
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
        createEl('h2', 'empty-state-title', 'No matching concerts'),
        createEl(
          'p',
          'empty-state-desc',
          'Adjust your search term or status filter to see more events.',
        ),
      )
      const resetBtn = createEl('button', 'btn btn-secondary btn-sm', 'Clear filters')
      resetBtn.type = 'button'
      resetBtn.addEventListener('click', () => {
        this.searchQuery = ''
        this.statusFilter = 'ALL'
        this.render()
      })
      empty.append(resetBtn)
      host.append(empty)
      return
    }

    const grid = createEl('div', 'organizer-grid')
    for (const concert of filtered) {
      grid.append(this.buildConcertCard(concert, now))
    }
    host.append(grid)
  }

  private matchesFilter(concert: Concert, now: Date): boolean {
    const status = concert.getStatus(now)
    switch (this.statusFilter) {
      case 'ALL':
        return true
      case 'SCHEDULED':
        return status === ConcertStatus.SCHEDULED
      case 'COMPLETED':
        return status === ConcertStatus.COMPLETED
      case 'CANCELLED':
        return status === ConcertStatus.CANCELLED
      case 'UPCOMING':
        return status === ConcertStatus.SCHEDULED && !concert.hasStarted(now)
      case 'ONGOING':
        return status === ConcertStatus.SCHEDULED && concert.hasStarted(now)
    }
  }

  private getTemporalDisplayBadge(
    concert: Concert,
    now: Date,
  ): { text: string; className: string } | null {
    const status = concert.getStatus(now)
    if (status === ConcertStatus.CANCELLED || status === ConcertStatus.COMPLETED) {
      return null
    }
    if (concert.hasStarted(now)) {
      return { text: 'In progress', className: 'badge-refunded' }
    }
    if (now.getTime() >= concert.getEntranceOpeningTime().getTime()) {
      return { text: 'Doors open', className: 'badge-active' }
    }
    if (concert.getAvailableSeats().length === 0) {
      return { text: 'Sold out', className: 'badge-refunded' }
    }
    return { text: 'Open for sales', className: 'badge-active' }
  }

  private buildConcertCard(concert: Concert, now: Date): HTMLElement {
    const card = createEl('article', 'organizer-card')
    const theme = getGenreTheme(concert.getGenre())
    const seats = concert.getSeats()
    const availableCount = concert.getAvailableSeats().length
    const soldCount = seats.length - availableCount
    const pct = seats.length > 0 ? Math.round((soldCount / seats.length) * 100) : 0

    // Card header with genre accent strip
    const top = createEl('div', 'organizer-card-top')
    const titleWrap = createEl('div')
    const idAndGenre = createEl('div', 'organizer-id-row')
    idAndGenre.append(
      createEl('code', 'mono-code', concert.getId()),
      createEl('span', `genre-chip ${theme.className}`, theme.label),
    )
    titleWrap.append(
      idAndGenre,
      createEl('h2', 'ticket-concert-title', concert.getTitle()),
      createEl(
        'p',
        'ticket-concert-sub',
        `${concert.getArtist()} · ${concert.getVenue()}`,
      ),
    )

    const status = concert.getStatus(now)
    const badges = createEl('div', 'category-tags')
    const statusBadgeClass =
      status === ConcertStatus.CANCELLED
        ? 'badge-cancelled'
        : status === ConcertStatus.COMPLETED
          ? 'badge-refunded'
          : 'badge-used'
    badges.append(
      createEl('span', `status-badge ${statusBadgeClass}`, status),
    )
    const temporal = this.getTemporalDisplayBadge(concert, now)
    if (temporal) {
      badges.append(createEl('span', `status-badge ${temporal.className}`, temporal.text))
    }

    top.append(titleWrap, badges)

    // Schedule details
    const schedule = createEl('div', 'organizer-schedule-grid')
    schedule.append(
      this.buildInfoCell('Doors open', formatFullDateTime(concert.getEntranceOpeningTime())),
      this.buildInfoCell('Start time', formatFullDateTime(concert.getStartDateTime())),
      this.buildInfoCell('End time', formatFullDateTime(concert.getEndDateTime())),
    )

    // Occupancy bar
    const occupancy = createEl('div', 'occupancy-block')
    const occRow = createEl('div', 'occupancy-header')
    occRow.append(
      createEl('span', 'field-label', 'Seat occupancy'),
      createEl(
        'span',
        'info-cell-value',
        `${soldCount} sold · ${availableCount} available (${seats.length} total)`,
      ),
    )
    const track = createEl('div', 'occupancy-track')
    const fill = createEl('div', 'occupancy-fill')
    fill.style.width = `${pct}%`
    track.append(fill)
    occupancy.append(occRow, track)

    // Seat categories & prices summary
    const categoryPriceMap = new Map<string, Set<number>>()
    for (const seat of seats) {
      const cat = getSeatCategoryInfo(seat).name
      const prices = categoryPriceMap.get(cat) ?? new Set<number>()
      prices.add(seat.getPrice())
      categoryPriceMap.set(cat, prices)
    }

    const catWrap = createEl('div', 'category-tags')
    for (const [catName, priceSet] of categoryPriceMap) {
      const sortedPrices = Array.from(priceSet).sort((a, b) => a - b)
      const priceText =
        sortedPrices.length === 1
          ? formatCurrency(sortedPrices[0]!)
          : `${formatCurrency(sortedPrices[0]!)}–${formatCurrency(sortedPrices[sortedPrices.length - 1]!)}`
      catWrap.append(createEl('span', 'category-tag', `${catName}: ${priceText}`))
    }

    // Footer actions
    const footer = createEl('div', 'ticket-card-footer')
    if (status === ConcertStatus.CANCELLED) {
      footer.append(
        createEl(
          'span',
          'ticket-status-note',
          'Cancelled — sales closed; active tickets eligible for cancellation refund.',
        ),
      )
    } else if (status === ConcertStatus.COMPLETED) {
      footer.append(
        createEl(
          'span',
          'ticket-status-note',
          'Completed — concert has ended.',
        ),
      )
    } else {
      const noteText = concert.hasStarted(now)
        ? 'Already started — cancellation is no longer available.'
        : 'Scheduled — eligible for cancellation before start time.'
      footer.append(createEl('span', 'ticket-status-note', noteText))

      const cancelBtn = createEl(
        'button',
        'btn btn-danger-outline btn-sm',
        'Cancel concert',
      )
      cancelBtn.type = 'button'
      cancelBtn.dataset.cancelConcertId = concert.getId()
      cancelBtn.addEventListener('click', () => {
        this.pendingCancelConcert = concert
        this.feedback = null
        this.render()
      })
      footer.append(cancelBtn)
    }

    card.append(top, schedule, occupancy, catWrap, footer)
    return card
  }

  private buildCancelDialog(concert: Concert): HTMLElement {
    const backdrop = createEl('div', 'modal-backdrop')
    const dialog = createEl('div', 'modal-dialog')
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('aria-modal', 'true')
    dialog.setAttribute('aria-labelledby', 'cancel-concert-dialog-title')

    const title = createEl('h2', 'modal-title', 'Confirm concert cancellation')
    title.id = 'cancel-concert-dialog-title'

    const soldCount = concert.getSeats().length - concert.getAvailableSeats().length

    const summary = createEl('div', 'checkout-summary-box')
    summary.append(
      this.buildSummaryRow('Concert ID', concert.getId()),
      this.buildSummaryRow('Title', concert.getTitle()),
      this.buildSummaryRow('Artist & Venue', `${concert.getArtist()} · ${concert.getVenue()}`),
      this.buildSummaryRow('Scheduled start', formatFullDateTime(concert.getStartDateTime())),
      this.buildSummaryRow('Sold seats', `${soldCount} of ${concert.getSeats().length}`),
    )

    const policyBox = createEl('div', 'policy-box')
    const p1 = createEl('p', 'banner-text')
    p1.append(
      createEl('strong', undefined, 'Effect on ticket sales: '),
      document.createTextNode(
        'Cancelling this concert immediately closes ticket sales and removes it from Customer Explore.',
      ),
    )
    const p2 = createEl('p', 'banner-text')
    p2.append(
      createEl('strong', undefined, 'Effect on existing tickets: '),
      document.createTextNode(
        'Existing tickets are not automatically refunded. Customers keep their tickets in My Tickets and can request a full refund under the cancellation policy (even after the 24-hour deadline).',
      ),
    )
    policyBox.append(p1, p2)

    const actions = createEl('div', 'modal-actions')
    const keepBtn = createEl('button', 'btn btn-ghost', 'Keep concert')
    keepBtn.type = 'button'
    const confirmBtn = createEl('button', 'btn btn-primary', 'Confirm cancellation')
    confirmBtn.type = 'button'

    const closeDialog = (): void => {
      this.pendingFocusRestoreConcertId = concert.getId()
      this.pendingCancelConcert = null
      this.render()
    }

    this.detachDialogTrap = attachDialogFocusTrap(dialog, closeDialog)

    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        closeDialog()
      }
    })

    keepBtn.addEventListener('click', closeDialog)

    confirmBtn.addEventListener('click', () => {
      const result = this.concertService.cancelConcert(
        concert.getId(),
        this.clock.now(),
      )
      this.pendingCancelConcert = null

      if (result.ok) {
        this.feedback = {
          kind: 'success',
          title: 'Concert cancelled',
          detail: `"${concert.getTitle()}" (${concert.getId()}) has been cancelled. Ticket sales are now closed and active ticket holders may request a cancellation refund.`,
        }
      } else {
        this.pendingFocusRestoreConcertId = concert.getId()
        this.feedback = {
          kind: 'error',
          title: 'Cancellation rejected',
          detail: result.reason,
        }
      }
      this.render()
    })

    actions.append(keepBtn, confirmBtn)
    dialog.append(title, summary, policyBox, actions)
    backdrop.append(dialog)

    queueMicrotask(() => {
      confirmBtn.focus()
    })

    return backdrop
  }

  private openCreateForm(): void {
    this.mode = 'create'
    this.feedback = null
    this.formState = this.createDefaultFormState()
    this.seatBuilder.reset()
    this.render()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  private createDefaultFormState(): ConcertFormState {
    const now = this.clock.now()
    const start = new Date(now.getTime() + 10 * DAY_MS)
    const opening = new Date(start.getTime() - 2 * HOUR_MS)
    const end = new Date(start.getTime() + 3 * HOUR_MS)

    return {
      id: this.generateNextConcertId(),
      title: '',
      artist: '',
      venue: '',
      genre: 'Afrobeats',
      openingInput: formatDateTimeLocalInput(opening),
      startInput: formatDateTimeLocalInput(start),
      endInput: formatDateTimeLocalInput(end),
    }
  }

  private generateNextConcertId(): string {
    const existingIds = new Set(this.concertReader.findAll().map((c) => c.getId()))
    let n = existingIds.size + 1
    while (existingIds.has(`CON-${String(n).padStart(3, '0')}`)) {
      n++
    }
    return `CON-${String(n).padStart(3, '0')}`
  }

  private renderCreateView(): void {
    const topBar = createEl('div', 'detail-topbar')
    const backBtn = createEl('button', 'btn btn-ghost btn-sm', '← Back to dashboard')
    backBtn.type = 'button'
    backBtn.addEventListener('click', () => {
      this.mode = 'dashboard'
      this.feedback = null
      this.render()
    })
    topBar.append(backBtn)
    this.root.append(topBar)

    const header = createEl('div', 'page-header')
    const headerText = createEl('div')
    headerText.append(
      createEl('h1', 'page-title', 'Create concert'),
      createEl(
        'p',
        'page-subtitle',
        'Configure your event details, schedule, and seating arrangement.',
      ),
    )
    header.append(headerText)
    this.root.append(header)

    const feedbackHost = createEl('div', 'organizer-form-feedback')
    this.formFeedbackHost = feedbackHost
    if (this.feedback) {
      feedbackHost.append(this.buildFeedbackBanner(this.feedback))
    }
    this.root.append(feedbackHost)

    const form = createEl('form', 'create-concert-form')
    form.noValidate = true
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      this.handleCreateSubmit()
    })

    // 1. Event Information
    const sec1 = createEl('section', 'form-card')
    sec1.append(
      createEl('h2', 'form-section-title', '1. Event information'),
    )
    const sec1Grid = createEl('div', 'form-grid-2')

    const idField = createEl('div', 'field-stack')
    const idLabel = createEl('label', 'field-label', 'Concert ID (unique)')
    idLabel.htmlFor = 'create-concert-id'
    const idRow = createEl('div', 'inline-input-row')
    const idInput = createEl('input', 'text-input')
    idInput.id = 'create-concert-id'
    idInput.type = 'text'
    idInput.placeholder = 'e.g. CON-007'
    idInput.value = this.formState.id
    idInput.addEventListener('input', () => {
      this.formState.id = idInput.value
      this.clearStaleFormError()
      this.refreshReviewSection()
    })
    const genBtn = createEl('button', 'btn btn-ghost btn-sm', 'Generate')
    genBtn.type = 'button'
    genBtn.addEventListener('click', () => {
      this.formState.id = this.generateNextConcertId()
      idInput.value = this.formState.id
      this.clearStaleFormError()
      this.refreshReviewSection()
    })
    idRow.append(idInput, genBtn)
    idField.append(idLabel, idRow)

    sec1Grid.append(
      idField,
      this.buildTextInput('create-concert-title', 'Concert title', this.formState.title, 'e.g. Teranga Nights Live', (v) => {
        this.formState.title = v
        this.clearStaleFormError()
        this.refreshReviewSection()
      }),
      this.buildTextInput('create-concert-artist', 'Headlining artist', this.formState.artist, 'e.g. Baaba & Orchestra', (v) => {
        this.formState.artist = v
        this.clearStaleFormError()
        this.refreshReviewSection()
      }),
      this.buildTextInput('create-concert-venue', 'Venue', this.formState.venue, 'e.g. Dakar Arena', (v) => {
        this.formState.venue = v
        this.clearStaleFormError()
        this.refreshReviewSection()
      }),
      this.buildTextInput('create-concert-genre', 'Genre (optional)', this.formState.genre, 'e.g. Afrobeats, Acoustic, Mbalax, Jazz', (v) => {
        this.formState.genre = v
        this.clearStaleFormError()
        this.refreshReviewSection()
      }),
    )

    sec1.append(sec1Grid)

    // 2. Scheduling
    const sec2 = createEl('section', 'form-card')
    sec2.append(
      createEl('h2', 'form-section-title', '2. Scheduling'),
      createEl(
        'p',
        'page-subtitle',
        'Doors must open by start time, the concert must start in the future, and start must be before end.',
      ),
    )
    const sec2Grid = createEl('div', 'form-grid-3')
    sec2Grid.append(
      this.buildDateTimeInput('create-opening', 'Entrance opening date & time', this.formState.openingInput, (v) => {
        this.formState.openingInput = v
        this.clearStaleFormError()
        this.refreshReviewSection()
      }),
      this.buildDateTimeInput('create-start', 'Concert start date & time', this.formState.startInput, (v) => {
        this.formState.startInput = v
        this.clearStaleFormError()
        this.refreshReviewSection()
      }),
      this.buildDateTimeInput('create-end', 'Concert end date & time', this.formState.endInput, (v) => {
        this.formState.endInput = v
        this.clearStaleFormError()
        this.refreshReviewSection()
      }),
    )
    sec2.append(sec2Grid)

    // 3. Seating configuration
    const sec3 = createEl('section', 'form-card')
    sec3.append(
      createEl('h2', 'form-section-title', '3. Seating configuration'),
      createEl(
        'p',
        'page-subtitle',
        'Add one or more seating sections with your preferred categories and ticket prices.',
      ),
    )
    const builderHost = createEl('div')
    this.seatBuilderHost = builderHost
    this.seatBuilder.renderInto(builderHost)
    sec3.append(builderHost)

    // 4. Review & Creation
    const sec4 = createEl('section', 'form-card')
    sec4.append(createEl('h2', 'form-section-title', '4. Review and creation'))
    const reviewHost = createEl('div')
    this.reviewHost = reviewHost
    this.refreshReviewSection()
    sec4.append(reviewHost)

    const submitRow = createEl('div', 'form-submit-row')
    const cancelBtn = createEl('button', 'btn btn-ghost', 'Cancel')
    cancelBtn.type = 'button'
    cancelBtn.addEventListener('click', () => {
      this.mode = 'dashboard'
      this.feedback = null
      this.render()
    })
    const submitBtn = createEl('button', 'btn btn-primary', 'Create concert')
    submitBtn.type = 'submit'
    submitRow.append(cancelBtn, submitBtn)
    sec4.append(submitRow)

    form.append(sec1, sec2, sec3, sec4)
    this.root.append(form)
  }

  private clearStaleFormError(): void {
    if (this.feedback?.kind === 'error') {
      this.feedback = null
      this.formFeedbackHost?.replaceChildren()
    }
  }

  private refreshBuilderAndReview(): void {
    if (this.seatBuilderHost) {
      this.seatBuilder.renderInto(this.seatBuilderHost)
    }
    this.refreshReviewSection()
  }

  private refreshReviewSection(): void {
    if (!this.reviewHost) {
      return
    }
    this.reviewHost.replaceChildren()

    const totalSeats = this.seatBuilder.getTotalSeatCount()
    const groups = this.seatBuilder.getGroups()
    const box = createEl('div', 'checkout-summary-box')

    box.append(
      this.buildSummaryRow('Concert ID', this.formState.id.trim() || '(missing)'),
      this.buildSummaryRow('Title', this.formState.title.trim() || '(missing)'),
      this.buildSummaryRow('Artist & Venue', `${this.formState.artist.trim() || '—'} · ${this.formState.venue.trim() || '—'}`),
      this.buildSummaryRow('Genre', this.formState.genre.trim() || '(none)'),
      this.buildSummaryRow(
        'Schedule',
        this.formState.startInput && this.formState.endInput
          ? `${this.formState.startInput.replace('T', ' ')} → ${this.formState.endInput.replace('T', ' ')}`
          : '(incomplete schedule)',
      ),
      this.buildSummaryRow(
        'Seating configuration',
        `${totalSeats} seats across ${groups.length} group${groups.length === 1 ? '' : 's'}`,
      ),
    )

    this.reviewHost.append(box)
  }

  private handleCreateSubmit(): void {
    const openingDate = this.formState.openingInput
      ? new Date(this.formState.openingInput)
      : new Date(Number.NaN)
    const startDate = this.formState.startInput
      ? new Date(this.formState.startInput)
      : new Date(Number.NaN)
    const endDate = this.formState.endInput
      ? new Date(this.formState.endInput)
      : new Date(Number.NaN)

    const seats = this.seatBuilder.buildSeats()

    const result = this.concertService.createConcert(
      this.formState.id.trim(),
      this.formState.title.trim(),
      this.formState.artist.trim(),
      this.formState.venue.trim(),
      openingDate,
      startDate,
      endDate,
      seats,
      this.clock.now(),
      this.formState.genre.trim(),
    )

    if (!result.ok) {
      this.feedback = {
        kind: 'error',
        title: 'Concert could not be created',
        detail: result.reason,
      }
      this.render()
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }

    const createdTitle = result.concert?.getTitle() ?? this.formState.title.trim()
    const createdId = result.concert?.getId() ?? this.formState.id.trim()

    this.mode = 'dashboard'
    this.feedback = {
      kind: 'success',
      title: 'Concert created successfully',
      detail: `"${createdTitle}" (${createdId}) was registered with ${seats.length} seats and is now available for ticket sales.`,
    }
    this.render()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  private buildTextInput(
    id: string,
    labelText: string,
    value: string,
    placeholder: string,
    onInput: (val: string) => void,
  ): HTMLElement {
    const field = createEl('div', 'field-stack')
    const label = createEl('label', 'field-label', labelText)
    label.htmlFor = id
    const input = createEl('input', 'text-input')
    input.id = id
    input.type = 'text'
    input.placeholder = placeholder
    input.value = value
    input.addEventListener('input', () => {
      onInput(input.value)
    })
    field.append(label, input)
    return field
  }

  private buildDateTimeInput(
    id: string,
    labelText: string,
    value: string,
    onInput: (val: string) => void,
  ): HTMLElement {
    const field = createEl('div', 'field-stack')
    const label = createEl('label', 'field-label', labelText)
    label.htmlFor = id
    const input = createEl('input', 'text-input')
    input.id = id
    input.type = 'datetime-local'
    input.value = value
    input.addEventListener('input', () => {
      onInput(input.value)
    })
    field.append(label, input)
    return field
  }

  private buildInfoCell(label: string, value: string): HTMLElement {
    const cell = createEl('div')
    cell.append(
      createEl('span', 'info-cell-label', label),
      createEl('span', 'info-cell-value', value),
    )
    return cell
  }

  private buildSummaryRow(label: string, value: string): HTMLElement {
    const row = createEl('div', 'summary-row')
    row.append(
      createEl('span', 'summary-label', label),
      createEl('span', 'summary-value', value),
    )
    return row
  }

  private buildFeedbackBanner(feedback: NonNullable<OrganizerFeedback>): HTMLElement {
    const banner = createEl(
      'div',
      `banner ${feedback.kind === 'success' ? 'banner-success' : 'banner-error'}`,
    )
    banner.setAttribute('role', feedback.kind === 'error' ? 'alert' : 'status')
    banner.setAttribute('aria-live', 'polite')
    banner.append(
      createEl('p', 'banner-title', feedback.title),
      createEl('p', 'banner-text', feedback.detail),
    )
    return banner
  }
}
