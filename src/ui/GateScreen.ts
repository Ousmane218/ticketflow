import type { Concert } from '../domain/Concert.ts'
import type { TicketService } from '../services/TicketService.ts'
import type { Clock } from './AppClock.ts'
import type { ConcertReader, Screen } from './Screen.ts'
import { createEl, formatFullDateTime, formatTimeOnly } from './formatters.ts'

interface ValidationAttempt {
  timestamp: Date
  concertId: string
  concertTitle: string
  ticketId: string
  granted: boolean
  reason?: string
}

/**
 * Gate Agent entrance validation terminal.
 * Delegates every admission decision exclusively to TicketService.validateTicket().
 */
export class GateScreen implements Screen {
  private readonly ticketService: TicketService
  private readonly concertReader: ConcertReader
  private readonly clock: Clock
  private readonly root: HTMLElement

  private selectedConcertId: string | null = null
  private ticketIdInput = ''
  private lastAttempt: ValidationAttempt | null = null
  private sessionLog: ValidationAttempt[] = []
  private shouldFocusInput = false

  constructor(
    ticketService: TicketService,
    concertReader: ConcertReader,
    clock: Clock,
    root: HTMLElement,
  ) {
    this.ticketService = ticketService
    this.concertReader = concertReader
    this.clock = clock
    this.root = root
  }

  public render(): void {
    this.root.replaceChildren()

    const now = this.clock.now()
    const concerts = this.concertReader.findAll()

    const header = createEl('div', 'page-header')
    const headerText = createEl('div')
    headerText.append(
      createEl('h1', 'page-title', 'Gate entrance terminal'),
      createEl(
        'p',
        'page-subtitle',
        'Select an event and validate attendee Ticket IDs directly through TicketService.validateTicket().',
      ),
    )
    header.append(headerText)
    this.root.append(header)

    if (concerts.length === 0) {
      const empty = createEl('div', 'empty-state')
      empty.append(
        createEl('h2', 'empty-state-title', 'No concerts available for entrance control'),
        createEl(
          'p',
          'empty-state-desc',
          'Create a concert in the Organizer dashboard before validating tickets at the gate.',
        ),
      )
      this.root.append(empty)
      return
    }

    const selectedConcert = this.resolveSelectedConcert(concerts, now)

    const layout = createEl('div', 'gate-layout')
    layout.append(
      this.buildTerminalPanel(concerts, selectedConcert, now),
      this.buildSessionLogPanel(),
    )
    this.root.append(layout)

    if (this.shouldFocusInput) {
      this.shouldFocusInput = false
      const input = this.root.querySelector<HTMLInputElement>('#gate-ticket-input')
      input?.focus()
    }
  }

  private resolveSelectedConcert(concerts: Concert[], now: Date): Concert {
    if (this.selectedConcertId) {
      const existing = concerts.find((c) => c.getId() === this.selectedConcertId)
      if (existing) {
        return existing
      }
    }

    // Prefer an active open-entrance concert on initial load for immediate demonstration
    const openNow = concerts.find(
      (c) =>
        !c.isCancelled() &&
        now.getTime() >= c.getEntranceOpeningTime().getTime() &&
        !c.hasEnded(now),
    )
    const chosen = openNow ?? concerts[0]!
    this.selectedConcertId = chosen.getId()
    return chosen
  }

  private buildTerminalPanel(
    concerts: Concert[],
    selectedConcert: Concert,
    now: Date,
  ): HTMLElement {
    const panel = createEl('section', 'gate-terminal-panel')
    panel.setAttribute('aria-label', 'Ticket entrance validation')

    // Concert selector
    const selectorField = createEl('div', 'field-stack')
    const selectorLabel = createEl('label', 'field-label', 'Selected concert')
    selectorLabel.htmlFor = 'gate-concert-select'

    const select = createEl('select', 'text-input gate-select')
    select.id = 'gate-concert-select'

    for (const concert of concerts) {
      const option = document.createElement('option')
      option.value = concert.getId()
      const windowTag = this.getShortWindowLabel(concert, now)
      option.textContent = `${concert.getTitle()} (${concert.getId()}) — ${windowTag}`
      option.selected = concert.getId() === selectedConcert.getId()
      select.append(option)
    }

    select.addEventListener('change', () => {
      this.selectedConcertId = select.value
      this.lastAttempt = null
      this.render()
    })

    selectorField.append(selectorLabel, select)
    panel.append(selectorField)

    // Concert & entrance window summary
    panel.append(this.buildConcertWindowCard(selectedConcert, now))

    // Validation form (native submit supports Enter key)
    const form = createEl('form', 'gate-form')
    form.noValidate = true
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      this.handleValidateSubmit(selectedConcert)
    })

    const inputField = createEl('div', 'field-stack')
    const inputLabel = createEl('label', 'field-label', 'Attendee Ticket ID')
    inputLabel.htmlFor = 'gate-ticket-input'

    const input = createEl('input', 'text-input gate-ticket-input')
    input.id = 'gate-ticket-input'
    input.type = 'text'
    input.placeholder = 'Paste or type Ticket ID (e.g. from My Tickets) and press Enter'
    input.autocomplete = 'off'
    input.spellcheck = false
    input.value = this.ticketIdInput
    input.addEventListener('input', () => {
      this.ticketIdInput = input.value
    })

    inputField.append(inputLabel, input)

    const submitBtn = createEl(
      'button',
      'btn btn-primary btn-full',
      'Validate entrance',
    )
    submitBtn.type = 'submit'

    form.append(inputField, submitBtn)
    panel.append(form)

    // Latest validation decision banner
    if (this.lastAttempt) {
      panel.append(this.buildDecisionCard(this.lastAttempt))
    }

    return panel
  }

  private buildConcertWindowCard(concert: Concert, now: Date): HTMLElement {
    const card = createEl('div', 'gate-concert-card')
    const windowState = this.getEntranceWindowDisplay(concert, now)

    const top = createEl('div', 'ticket-card-top')
    const meta = createEl('div')
    meta.append(
      createEl('h2', 'ticket-concert-title', concert.getTitle()),
      createEl(
        'p',
        'ticket-concert-sub',
        `${concert.getArtist()} · ${concert.getVenue()}`,
      ),
    )

    const badges = createEl('div', 'category-tags')
    badges.append(
      createEl(
        'span',
        `status-badge ${concert.isCancelled() ? 'badge-cancelled' : 'badge-used'}`,
        concert.getStatus(),
      ),
      createEl('span', `status-badge ${windowState.badgeClass}`, windowState.label),
    )
    top.append(meta, badges)

    const timesGrid = createEl('div', 'organizer-schedule-grid')
    timesGrid.append(
      this.buildInfoCell('Doors open', formatFullDateTime(concert.getEntranceOpeningTime())),
      this.buildInfoCell('Concert start', formatFullDateTime(concert.getStartDateTime())),
      this.buildInfoCell('Concert end', formatFullDateTime(concert.getEndDateTime())),
    )

    const note = createEl(
      'p',
      'checkout-note',
      `${windowState.description} Display indicator only — TicketService.validateTicket() enforces entrance rules on every scan.`,
    )

    card.append(top, timesGrid, note)
    return card
  }

  private getShortWindowLabel(concert: Concert, now: Date): string {
    if (concert.isCancelled()) return 'Cancelled'
    if (concert.hasEnded(now)) return 'Ended'
    if (now.getTime() >= concert.getEntranceOpeningTime().getTime()) return 'Doors open'
    return 'Not open yet'
  }

  private getEntranceWindowDisplay(
    concert: Concert,
    now: Date,
  ): { label: string; badgeClass: string; description: string } {
    if (concert.isCancelled()) {
      return {
        label: 'Entrance closed (cancelled)',
        badgeClass: 'badge-cancelled',
        description: 'This concert is cancelled; entrance validation will be rejected.',
      }
    }
    if (concert.hasEnded(now)) {
      return {
        label: 'Entrance closed (ended)',
        badgeClass: 'badge-refunded',
        description: 'The concert end time has passed.',
      }
    }
    if (now.getTime() >= concert.getEntranceOpeningTime().getTime()) {
      return {
        label: 'Entrance open now',
        badgeClass: 'badge-active',
        description: 'Current clock time is inside the inclusive opening to exclusive end window.',
      }
    }
    return {
      label: 'Doors not open yet',
      badgeClass: 'badge-used',
      description: 'Current clock time is earlier than the configured entrance opening time.',
    }
  }

  private handleValidateSubmit(concert: Concert): void {
    const trimmedId = this.ticketIdInput.trim()
    const attemptTime = this.clock.now()

    const result = this.ticketService.validateTicket(
      trimmedId,
      concert.getId(),
      attemptTime,
    )

    const attempt: ValidationAttempt = result.ok
      ? {
          timestamp: attemptTime,
          concertId: concert.getId(),
          concertTitle: concert.getTitle(),
          ticketId: trimmedId,
          granted: true,
        }
      : {
          timestamp: attemptTime,
          concertId: concert.getId(),
          concertTitle: concert.getTitle(),
          ticketId: trimmedId || '(empty)',
          granted: false,
          reason: result.reason,
        }

    this.lastAttempt = attempt
    this.sessionLog = [attempt, ...this.sessionLog]

    if (result.ok) {
      this.ticketIdInput = ''
      this.shouldFocusInput = true
    }

    this.render()
  }

  private buildDecisionCard(attempt: ValidationAttempt): HTMLElement {
    const card = createEl(
      'div',
      `gate-decision ${attempt.granted ? 'decision-granted' : 'decision-denied'}`,
    )
    card.setAttribute('role', attempt.granted ? 'status' : 'alert')
    card.setAttribute('aria-live', 'polite')

    const heading = createEl(
      'h3',
      'gate-decision-title',
      attempt.granted ? 'Access granted' : 'Access denied',
    )

    const detail = createEl(
      'p',
      'gate-decision-detail',
      attempt.granted
        ? `Ticket validated for ${attempt.concertTitle}. Ticket status is now USED and the seat remains reserved.`
        : attempt.reason ?? 'Entrance validation was rejected.',
    )

    const metaRow = createEl('div', 'banner-actions')
    metaRow.append(
      createEl('span', 'field-label', 'Ticket ID:'),
      createEl('code', 'mono-code', attempt.ticketId),
      createEl('span', 'ticket-status-note', `Checked at ${formatTimeOnly(attempt.timestamp)}`),
    )

    card.append(heading, detail, metaRow)
    return card
  }

  private buildSessionLogPanel(): HTMLElement {
    const aside = createEl('aside', 'gate-log-panel')
    aside.setAttribute('aria-label', 'Recent validation attempts')

    const header = createEl('div', 'builder-sub-header')
    const titleWrap = createEl('div')
    titleWrap.append(
      createEl('h2', 'checkout-heading', 'Session validation log'),
      createEl(
        'p',
        'checkout-note',
        'Presentation history for this demo session only (not authoritative ticket storage).',
      ),
    )

    if (this.sessionLog.length > 0) {
      const clearBtn = createEl('button', 'btn btn-ghost btn-sm', 'Clear log')
      clearBtn.type = 'button'
      clearBtn.addEventListener('click', () => {
        this.sessionLog = []
        this.lastAttempt = null
        this.render()
      })
      header.append(titleWrap, clearBtn)
    } else {
      header.append(titleWrap)
    }

    aside.append(header)

    const grantedCount = this.sessionLog.filter((item) => item.granted).length
    const deniedCount = this.sessionLog.length - grantedCount

    const summary = createEl('div', 'gate-log-counts')
    summary.append(
      createEl('span', 'status-badge badge-active', `Granted: ${grantedCount}`),
      createEl('span', 'status-badge badge-cancelled', `Denied: ${deniedCount}`),
    )
    aside.append(summary)

    if (this.sessionLog.length === 0) {
      const empty = createEl(
        'div',
        'checkout-empty',
        'No validation attempts yet in this session. Copy an active Ticket ID from My Tickets to test entrance validation.',
      )
      aside.append(empty)
      return aside
    }

    const list = createEl('div', 'gate-log-list')
    for (const item of this.sessionLog) {
      const entry = createEl(
        'div',
        `gate-log-item ${item.granted ? 'log-granted' : 'log-denied'}`,
      )

      const top = createEl('div', 'gate-log-item-top')
      top.append(
        createEl(
          'span',
          `status-badge ${item.granted ? 'badge-active' : 'badge-cancelled'}`,
          item.granted ? 'Granted' : 'Denied',
        ),
        createEl('span', 'ticket-status-note', formatTimeOnly(item.timestamp)),
      )

      entry.append(
        top,
        createEl('p', 'gate-log-concert', `${item.concertTitle} (${item.concertId})`),
        createEl('code', 'mono-code', item.ticketId),
      )

      if (!item.granted && item.reason) {
        entry.append(createEl('p', 'gate-log-reason', item.reason))
      }

      list.append(entry)
    }

    aside.append(list)
    return aside
  }

  private buildInfoCell(label: string, value: string): HTMLElement {
    const cell = createEl('div')
    cell.append(
      createEl('span', 'info-cell-label', label),
      createEl('span', 'info-cell-value', value),
    )
    return cell
  }
}
