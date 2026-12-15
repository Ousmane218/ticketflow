import type { ConcertReader, Screen } from './Screen.ts'
import { createEl } from './formatters.ts'

export interface PlaceholderConfig {
  roleLabel: string
  heading: string
  description: string
  plannedFeatures: string[]
}

/**
 * Temporary Stage 2 placeholder screen for Organizer and Gate Agent roles.
 * Clearly identified as unimplemented in Stage 1 while verifying polymorphic
 * Screen routing and read-only ConcertReader access.
 */
export class PlaceholderScreen implements Screen {
  private readonly config: PlaceholderConfig
  private readonly concertReader: ConcertReader
  private readonly root: HTMLElement
  private readonly onReturnToCustomer: () => void

  constructor(
    config: PlaceholderConfig,
    concertReader: ConcertReader,
    root: HTMLElement,
    onReturnToCustomer: () => void,
  ) {
    this.config = config
    this.concertReader = concertReader
    this.root = root
    this.onReturnToCustomer = onReturnToCustomer
  }

  public render(): void {
    this.root.replaceChildren()

    const totalConcerts = this.concertReader.findAll().length
    const cancelledCount = this.concertReader
      .findAll()
      .filter((concert) => concert.isCancelled()).length

    const card = createEl('section', 'placeholder-card')
    card.setAttribute('aria-labelledby', 'placeholder-heading')

    const badgeRow = createEl('div', 'banner-actions')
    badgeRow.append(
      createEl('span', 'demo-pill', 'Stage 2 — Planned'),
      createEl('span', 'clock-pill', `${this.config.roleLabel} role`),
    )

    const heading = createEl('h1', 'page-title', this.config.heading)
    heading.id = 'placeholder-heading'

    const desc = createEl('p', 'page-subtitle', this.config.description)

    const liveNote = createEl(
      'div',
      'banner banner-info',
    )
    liveNote.append(
      createEl('p', 'banner-title', 'Shared repository already connected (read-only preview)'),
      createEl(
        'p',
        'banner-text',
        `Currently tracking ${totalConcerts} concerts in the shared InMemoryRepository (${cancelledCount} cancelled) via the read-only ConcertReader interface.`,
      ),
    )

    const listTitle = createEl('h2', 'checkout-heading', 'Scheduled for Stage 2 implementation')
    const list = createEl('ul', 'placeholder-list')
    for (const feature of this.config.plannedFeatures) {
      list.append(createEl('li', undefined, feature))
    }

    const actions = createEl('div', 'banner-actions')
    const backBtn = createEl(
      'button',
      'btn btn-primary',
      'Return to Customer experience',
    )
    backBtn.type = 'button'
    backBtn.addEventListener('click', () => {
      this.onReturnToCustomer()
    })
    actions.append(backBtn)

    card.append(badgeRow, heading, desc, liveNote, listTitle, list, actions)
    this.root.append(card)
  }
}
