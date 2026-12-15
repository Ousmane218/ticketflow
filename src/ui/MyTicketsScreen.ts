import type { Ticket } from '../domain/Ticket.ts'
import { TicketStatus } from '../domain/TicketStatus.ts'
import type { TicketService } from '../services/TicketService.ts'
import type { Clock } from './AppClock.ts'
import type { Screen } from './Screen.ts'
import {
  attachDialogFocusTrap,
  copyToClipboard,
  createEl,
  formatCurrency,
  formatFullDateTime,
  getSeatCategoryInfo,
} from './formatters.ts'

type TicketFilter = 'ALL' | TicketStatus

type RefundFeedback =
  | { kind: 'success'; amount: number; concertTitle: string; seatLabel: string }
  | { kind: 'error'; reason: string }
  | null

/**
 * Customer ticket history and refund management screen.
 * Delegates all reads and refund policy evaluation strictly to TicketService.
 */
export class MyTicketsScreen implements Screen {
  private readonly ticketService: TicketService
  private readonly getCustomerId: () => string
  private readonly getCustomerName: () => string
  private readonly clock: Clock
  private readonly root: HTMLElement
  private readonly onNavigateToExplore: () => void

  private activeFilter: TicketFilter = 'ALL'
  private feedback: RefundFeedback = null
  private pendingRefundTicket: Ticket | null = null
  private pendingFocusRestoreTicketId: string | null = null
  private detachDialogTrap: (() => void) | null = null

  constructor(
    ticketService: TicketService,
    getCustomerId: () => string,
    getCustomerName: () => string,
    clock: Clock,
    root: HTMLElement,
    onNavigateToExplore: () => void,
  ) {
    this.ticketService = ticketService
    this.getCustomerId = getCustomerId
    this.getCustomerName = getCustomerName
    this.clock = clock
    this.root = root
    this.onNavigateToExplore = onNavigateToExplore
  }

  public clearCustomerFeedback(): void {
    this.detachDialogTrap?.()
    this.detachDialogTrap = null
    this.feedback = null
    this.pendingRefundTicket = null
    this.pendingFocusRestoreTicketId = null
    this.activeFilter = 'ALL'
  }

  public render(): void {
    this.detachDialogTrap?.()
    this.detachDialogTrap = null
    this.root.replaceChildren()

    const customerId = this.getCustomerId()
    const customerName = this.getCustomerName()
    const allTickets = this.ticketService.viewMyTickets(customerId)

    // Page header
    const header = createEl('div', 'page-header')
    const headerText = createEl('div')
    headerText.append(
      createEl('h1', 'page-title', 'My tickets'),
      createEl(
        'p',
        'page-subtitle',
        `Tickets for ${customerName} (simulated customer).`,
      ),
    )

    const exploreBtn = createEl('button', 'btn btn-primary btn-sm', 'Explore concerts')
    exploreBtn.type = 'button'
    exploreBtn.addEventListener('click', () => {
      this.onNavigateToExplore()
    })

    header.append(headerText, exploreBtn)
    this.root.append(header)

    if (this.feedback) {
      this.root.append(this.buildFeedbackBanner(this.feedback))
    }

    // Summary stats
    const activeCount = allTickets.filter((t) => t.isActive()).length
    const usedCount = allTickets.filter((t) => t.isUsed()).length
    const refundedCount = allTickets.filter((t) => t.isRefunded()).length

    const stats = createEl('section', 'stats-strip')
    stats.setAttribute('aria-label', 'Ticket summary')
    stats.append(
      this.buildStatCard('Total tickets', allTickets.length),
      this.buildStatCard('Active', activeCount),
      this.buildStatCard('Used', usedCount),
      this.buildStatCard('Refunded', refundedCount),
    )
    this.root.append(stats)

    if (allTickets.length === 0) {
      this.root.append(this.buildNoTicketsEmptyState(customerName))
      return
    }

    // Status filter pills
    const filterRow = createEl('div', 'filter-bar')
    const pills = createEl('div', 'pill-filters')
    pills.setAttribute('role', 'group')
    pills.setAttribute('aria-label', 'Filter tickets by status')

    const filterOptions: Array<{ value: TicketFilter; label: string }> = [
      { value: 'ALL', label: `All (${allTickets.length})` },
      { value: TicketStatus.ACTIVE, label: `Active (${activeCount})` },
      { value: TicketStatus.USED, label: `Used (${usedCount})` },
      { value: TicketStatus.REFUNDED, label: `Refunded (${refundedCount})` },
    ]

    for (const option of filterOptions) {
      const pill = createEl(
        'button',
        `filter-pill${this.activeFilter === option.value ? ' is-active' : ''}`,
        option.label,
      )
      pill.type = 'button'
      pill.setAttribute('aria-pressed', String(this.activeFilter === option.value))
      pill.addEventListener('click', () => {
        this.activeFilter = option.value
        this.render()
      })
      pills.append(pill)
    }

    filterRow.append(pills)
    this.root.append(filterRow)

    const filteredTickets =
      this.activeFilter === 'ALL'
        ? allTickets
        : allTickets.filter((ticket) => ticket.getStatus() === this.activeFilter)

    // Most recently purchased first for convenient reading
    const orderedTickets = [...filteredTickets].sort(
      (a, b) => b.getPurchasedAt().getTime() - a.getPurchasedAt().getTime(),
    )

    if (orderedTickets.length === 0) {
      const emptyFilter = createEl('div', 'empty-state')
      emptyFilter.append(
        createEl(
          'h2',
          'empty-state-title',
          `No ${this.activeFilter.toLowerCase()} tickets`,
        ),
        createEl(
          'p',
          'empty-state-desc',
          'Switch to another status filter to view the rest of your tickets.',
        ),
      )
      const showAllBtn = createEl('button', 'btn btn-secondary btn-sm', 'Show all tickets')
      showAllBtn.type = 'button'
      showAllBtn.addEventListener('click', () => {
        this.activeFilter = 'ALL'
        this.render()
      })
      emptyFilter.append(showAllBtn)
      this.root.append(emptyFilter)
    } else {
      const grid = createEl('div', 'tickets-grid')
      for (const ticket of orderedTickets) {
        grid.append(this.buildTicketCard(ticket))
      }
      this.root.append(grid)
    }

    if (this.pendingRefundTicket) {
      this.root.append(this.buildRefundConfirmationDialog(this.pendingRefundTicket))
    } else if (this.pendingFocusRestoreTicketId) {
      const targetId = this.pendingFocusRestoreTicketId
      this.pendingFocusRestoreTicketId = null
      const restoreBtn = this.root.querySelector<HTMLElement>(
        `[data-refund-ticket-id="${CSS.escape(targetId)}"]`,
      )
      restoreBtn?.focus()
    }
  }

  private buildStatCard(label: string, count: number): HTMLElement {
    const card = createEl('div', 'stat-card')
    card.append(
      createEl('span', 'stat-label', label),
      createEl('span', 'stat-number', String(count)),
    )
    return card
  }

  private buildNoTicketsEmptyState(customerName: string): HTMLElement {
    const empty = createEl('div', 'empty-state')
    empty.append(
      createEl('h2', 'empty-state-title', 'No tickets yet'),
      createEl(
        'p',
        'empty-state-desc',
        `${customerName} has not purchased any concert tickets yet. Browse upcoming events to reserve your seats.`,
      ),
    )
    const cta = createEl('button', 'btn btn-primary', 'Explore concerts')
    cta.type = 'button'
    cta.addEventListener('click', () => {
      this.onNavigateToExplore()
    })
    empty.append(cta)
    return empty
  }

  private buildTicketCard(ticket: Ticket): HTMLElement {
    const concert = ticket.getConcert()
    const seat = ticket.getSeat()
    const category = getSeatCategoryInfo(seat)
    const status = ticket.getStatus()

    const statusClass =
      status === TicketStatus.ACTIVE
        ? 'status-active'
        : status === TicketStatus.USED
          ? 'status-used'
          : 'status-refunded'

    const badgeClass =
      status === TicketStatus.ACTIVE
        ? 'badge-active'
        : status === TicketStatus.USED
          ? 'badge-used'
          : 'badge-refunded'

    const card = createEl('article', `ticket-card ${statusClass}`)

    const top = createEl('div', 'ticket-card-top')
    const titleWrap = createEl('div')
    titleWrap.append(
      createEl('h2', 'ticket-concert-title', concert.getTitle()),
      createEl(
        'p',
        'ticket-concert-sub',
        `${concert.getArtist()} · ${concert.getVenue()}`,
      ),
    )

    const badges = createEl('div', 'category-tags')
    badges.append(createEl('span', `status-badge ${badgeClass}`, status))
    if (concert.isCancelled()) {
      badges.append(createEl('span', 'status-badge badge-cancelled', 'Concert cancelled'))
    }

    top.append(titleWrap, badges)

    const details = createEl('div', 'ticket-details-grid')
    details.append(
      this.buildDetailCell('Concert date', formatFullDateTime(concert.getStartDateTime())),
      this.buildDetailCell('Original price', formatCurrency(ticket.getPrice())),
      this.buildDetailCell('Seat', seat.getLabel()),
      this.buildDetailCell('Purchased on', formatFullDateTime(ticket.getPurchasedAt())),
    )

    const idRow = createEl('div', 'ticket-id-row')
    const idGroup = createEl('div', 'banner-actions')
    idGroup.append(
      createEl('span', 'field-label', 'Ticket ID:'),
      createEl('code', 'mono-code', ticket.getId()),
    )

    const copyBtn = createEl('button', 'btn btn-ghost btn-sm', 'Copy ID')
    copyBtn.type = 'button'
    copyBtn.addEventListener('click', () => {
      void copyToClipboard(ticket.getId()).then((copied) => {
        copyBtn.textContent = copied ? 'Copied!' : 'Copy failed'
        window.setTimeout(() => {
          copyBtn.textContent = 'Copy ID'
        }, 1800)
      })
    })
    idRow.append(idGroup, copyBtn)

    const footer = createEl('div', 'ticket-card-footer')
    const categoryNote = createEl(
      'span',
      'ticket-status-note',
      category.perks.length > 0
        ? `${category.name} · ${category.perks.join(', ')}`
        : `Category: ${category.name}`,
    )

    footer.append(categoryNote)

    if (ticket.isActive()) {
      const refundBtn = createEl(
        'button',
        'btn btn-danger-outline btn-sm',
        'Request refund',
      )
      refundBtn.type = 'button'
      refundBtn.dataset.refundTicketId = ticket.getId()
      refundBtn.addEventListener('click', () => {
        this.pendingRefundTicket = ticket
        this.feedback = null
        this.render()
      })
      footer.append(refundBtn)
    } else if (ticket.isUsed()) {
      footer.append(
        createEl('span', 'ticket-status-note', 'Validated at entrance — non-refundable'),
      )
    } else {
      footer.append(
        createEl('span', 'ticket-status-note', 'Refund completed — seat released'),
      )
    }

    card.append(top, details, idRow, footer)
    return card
  }

  private buildDetailCell(label: string, value: string): HTMLElement {
    const cell = createEl('div')
    cell.append(
      createEl('span', 'info-cell-label', label),
      createEl('span', 'info-cell-value', value),
    )
    return cell
  }

  private buildRefundConfirmationDialog(ticket: Ticket): HTMLElement {
    const backdrop = createEl('div', 'modal-backdrop')
    const dialog = createEl('div', 'modal-dialog')
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('aria-modal', 'true')
    dialog.setAttribute('aria-labelledby', 'refund-dialog-title')

    const title = createEl('h2', 'modal-title', 'Confirm refund request')
    title.id = 'refund-dialog-title'

    const summary = createEl('div', 'checkout-summary-box')
    summary.append(
      this.buildSummaryRow('Concert', ticket.getConcert().getTitle()),
      this.buildSummaryRow('Seat', ticket.getSeat().getLabel()),
      this.buildSummaryRow('Original purchase price', formatCurrency(ticket.getPrice())),
      this.buildSummaryRow('Ticket ID', ticket.getId()),
    )

    const policyBox = createEl('div', 'policy-box')
    const standardLine = createEl('p', 'banner-text')
    standardLine.append(
      createEl('strong', undefined, 'Standard refund policy: '),
      document.createTextNode(
        'Active tickets are eligible for a full refund of the original purchase price when requested at least 24 hours before the concert start time (inclusive).',
      ),
    )

    const cancellationLine = createEl('p', 'banner-text')
    cancellationLine.append(
      createEl('strong', undefined, 'Cancellation exception: '),
      document.createTextNode(
        'If the concert has been cancelled, active tickets remain eligible for a full refund even after the standard 24-hour deadline.',
      ),
    )

    const serviceAuthorityLine = createEl(
      'p',
      'checkout-note',
      'Refund eligibility is verified automatically based on the current time and event status.',
    )

    policyBox.append(standardLine, cancellationLine, serviceAuthorityLine)

    const actions = createEl('div', 'modal-actions')
    const cancelBtn = createEl('button', 'btn btn-ghost', 'Keep ticket')
    cancelBtn.type = 'button'

    const confirmBtn = createEl('button', 'btn btn-primary', 'Confirm refund request')
    confirmBtn.type = 'button'

    const closeDialog = (): void => {
      this.pendingFocusRestoreTicketId = ticket.getId()
      this.pendingRefundTicket = null
      this.render()
    }

    this.detachDialogTrap = attachDialogFocusTrap(dialog, closeDialog)

    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        closeDialog()
      }
    })

    cancelBtn.addEventListener('click', closeDialog)

    confirmBtn.addEventListener('click', () => {
      const result = this.ticketService.requestRefund(
        ticket.getId(),
        this.getCustomerId(),
        this.clock.now(),
      )
      this.pendingRefundTicket = null

      if (result.ok) {
        this.feedback = {
          kind: 'success',
          amount: result.amount,
          concertTitle: ticket.getConcert().getTitle(),
          seatLabel: ticket.getSeat().getLabel(),
        }
      } else {
        this.pendingFocusRestoreTicketId = ticket.getId()
        this.feedback = {
          kind: 'error',
          reason: result.reason,
        }
      }
      this.render()
    })

    actions.append(cancelBtn, confirmBtn)
    dialog.append(title, summary, policyBox, actions)
    backdrop.append(dialog)

    queueMicrotask(() => {
      confirmBtn.focus()
    })

    return backdrop
  }

  private buildSummaryRow(label: string, value: string): HTMLElement {
    const row = createEl('div', 'summary-row')
    row.append(
      createEl('span', 'summary-label', label),
      createEl('span', 'summary-value', value),
    )
    return row
  }

  private buildFeedbackBanner(feedback: NonNullable<RefundFeedback>): HTMLElement {
    if (feedback.kind === 'error') {
      const banner = createEl('div', 'banner banner-error')
      banner.setAttribute('role', 'alert')
      banner.append(
        createEl('p', 'banner-title', 'Refund request rejected'),
        createEl('p', 'banner-text', feedback.reason),
      )
      return banner
    }

    const banner = createEl('div', 'banner banner-success')
    banner.setAttribute('role', 'status')
    banner.setAttribute('aria-live', 'polite')
    banner.append(
      createEl(
        'p',
        'banner-title',
        `Refund approved: ${formatCurrency(feedback.amount)}`,
      ),
      createEl(
        'p',
        'banner-text',
        `${feedback.seatLabel} for ${feedback.concertTitle} has been refunded and released back into available inventory.`,
      ),
    )
    return banner
  }
}
