import type { Concert } from './domain/Concert.ts'
import type { Customer } from './domain/Customer.ts'
import type { Ticket } from './domain/Ticket.ts'
import { ConcertService } from './services/ConcertService.ts'
import { SalesService } from './services/SalesService.ts'
import { TicketService } from './services/TicketService.ts'
import { InMemoryRepository } from './storage/InMemoryRepository.ts'
import { AppClock } from './ui/AppClock.ts'
import { seedDemoData, type DemoSeedSummary } from './ui/DemoSeeder.ts'
import { MyTicketsScreen } from './ui/MyTicketsScreen.ts'
import { PlaceholderScreen } from './ui/PlaceholderScreen.ts'
import { SalesScreen } from './ui/SalesScreen.ts'
import type { ConcertReader, Screen } from './ui/Screen.ts'
import {
  createEl,
  createTicketLogoSvg,
  formatDateTimeLocalInput,
  formatFullDateTime,
} from './ui/formatters.ts'

type UserRole = 'customer' | 'organizer' | 'gate'
type ScreenKey = 'explore' | 'my-tickets' | 'organizer' | 'gate'

interface AppContext {
  concertsRepo: InMemoryRepository<Concert>
  customersRepo: InMemoryRepository<Customer>
  ticketsRepo: InMemoryRepository<Ticket>
  concertService: ConcertService
  salesService: SalesService
  ticketService: TicketService
  clock: AppClock
  seedSummary: DemoSeedSummary
}

const HOUR_MS = 60 * 60 * 1000

function createSharedContext(): AppContext {
  const concertsRepo = new InMemoryRepository<Concert>()
  const customersRepo = new InMemoryRepository<Customer>()
  const ticketsRepo = new InMemoryRepository<Ticket>()

  const concertService = new ConcertService(concertsRepo)
  const salesService = new SalesService(concertsRepo, customersRepo, ticketsRepo)
  const ticketService = new TicketService(concertsRepo, ticketsRepo)
  const clock = new AppClock()

  const seedSummary = seedDemoData(
    concertService,
    salesService,
    customersRepo,
    clock.now(),
  )

  return {
    concertsRepo,
    customersRepo,
    ticketsRepo,
    concertService,
    salesService,
    ticketService,
    clock,
    seedSummary,
  }
}

class AppController {
  private readonly mountPoint: HTMLElement
  private context: AppContext
  private activeRole: UserRole = 'customer'
  private activeScreenKey: ScreenKey = 'explore'
  private activeCustomerId: string
  private isDemoDrawerOpen = false
  private clockErrorMessage: string | null = null

  private mainOutlet: HTMLElement | null = null
  private salesScreen!: SalesScreen
  private myTicketsScreen!: MyTicketsScreen
  private screens!: Map<ScreenKey, Screen>

  constructor(mountPoint: HTMLElement) {
    this.mountPoint = mountPoint
    this.context = createSharedContext()
    this.activeCustomerId = this.context.seedSummary.customerIds[0] ?? 'CUST-001'
  }

  public start(): void {
    this.buildShellAndScreens()
    this.renderCurrentScreen()
  }

  private buildShellAndScreens(): void {
    this.mountPoint.replaceChildren()

    const shell = createEl('div', 'app-shell')
    const header = this.buildHeader()
    const main = createEl('main', 'main-content')
    main.id = 'main-content'
    this.mainOutlet = main

    const footer = this.buildFooter()

    shell.append(header, main, footer)
    this.mountPoint.append(shell)

    const getCustomerId = (): string => this.activeCustomerId
    const getCustomerName = (): string => {
      const customer = this.context.customersRepo.findById(this.activeCustomerId)
      return customer ? customer.getName() : this.activeCustomerId
    }

    const concertReader: ConcertReader = this.context.concertsRepo

    this.salesScreen = new SalesScreen(
      this.context.salesService,
      getCustomerId,
      getCustomerName,
      this.context.clock,
      main,
      () => this.navigateToCustomerScreen('my-tickets'),
    )

    this.myTicketsScreen = new MyTicketsScreen(
      this.context.ticketService,
      getCustomerId,
      getCustomerName,
      this.context.clock,
      main,
      () => this.navigateToCustomerScreen('explore'),
    )

    const organizerPlaceholder = new PlaceholderScreen(
      {
        roleLabel: 'Organizer',
        heading: 'Organizer dashboard — Stage 2 placeholder',
        description:
          'This role selector is wired for Stage 1 architecture verification. Full concert creation, seat-map configuration, and cancellation controls will be implemented in Stage 2.',
        plannedFeatures: [
          'View all scheduled, ongoing, ended, and cancelled concerts with seat occupancy.',
          'Create new concerts with StandardSeat, VipSeat, and CustomSeat builders via ConcertService.',
          'Cancel eligible concerts through ConcertService.cancelConcert() with immediate customer visibility.',
        ],
      },
      concertReader,
      main,
      () => this.switchRole('customer'),
    )

    const gatePlaceholder = new PlaceholderScreen(
      {
        roleLabel: 'Gate Agent',
        heading: 'Gate entrance validation — Stage 2 placeholder',
        description:
          'This role selector is wired for Stage 1 architecture verification. Full entrance validation terminal and scan log will be implemented in Stage 2.',
        plannedFeatures: [
          'Select any concert and inspect its live entrance opening and closing window.',
          'Validate customer Ticket IDs through TicketService.validateTicket().',
          'Display accepted or rejected entrance decisions while preventing duplicate scans.',
        ],
      },
      concertReader,
      main,
      () => this.switchRole('customer'),
    )

    this.screens = new Map<ScreenKey, Screen>([
      ['explore', this.salesScreen],
      ['my-tickets', this.myTicketsScreen],
      ['organizer', organizerPlaceholder],
      ['gate', gatePlaceholder],
    ])
  }

  private buildHeader(): HTMLElement {
    const header = createEl('header', 'top-header')

    // Primary navigation bar matching approved reference
    const navBar = createEl('div', 'navbar-inner')

    const brandBtn = createEl('button', 'brand-btn')
    brandBtn.type = 'button'
    brandBtn.setAttribute('aria-label', 'TicketFlow home — Explore concerts')
    brandBtn.append(createTicketLogoSvg(), createEl('span', undefined, 'TicketFlow'))
    brandBtn.addEventListener('click', () => {
      this.activeRole = 'customer'
      this.activeScreenKey = 'explore'
      this.refreshHeader()
      this.salesScreen.showDiscovery()
    })

    const navRight = createEl('div', 'nav-right')

    if (this.activeRole === 'customer') {
      const nav = createEl('nav', 'nav-links')
      nav.setAttribute('aria-label', 'Customer navigation')

      const exploreBtn = createEl(
        'button',
        `nav-link${this.activeScreenKey === 'explore' ? ' is-active' : ''}`,
        'Explore',
      )
      exploreBtn.type = 'button'
      exploreBtn.setAttribute(
        'aria-current',
        this.activeScreenKey === 'explore' ? 'page' : 'false',
      )
      exploreBtn.addEventListener('click', () => {
        this.activeScreenKey = 'explore'
        this.refreshHeader()
        this.salesScreen.showDiscovery()
      })

      const myTicketsBtn = createEl(
        'button',
        `nav-link${this.activeScreenKey === 'my-tickets' ? ' is-active' : ''}`,
        'My tickets',
      )
      myTicketsBtn.type = 'button'
      myTicketsBtn.setAttribute(
        'aria-current',
        this.activeScreenKey === 'my-tickets' ? 'page' : 'false',
      )
      myTicketsBtn.addEventListener('click', () => {
        this.navigateToCustomerScreen('my-tickets')
      })

      nav.append(exploreBtn, myTicketsBtn)
      navRight.append(nav)
    }

    const controls = createEl('div', 'header-controls')

    if (this.activeRole === 'customer') {
      const customerGroup = createEl('div', 'select-group')
      const customerLabel = createEl('label', 'sr-only', 'Simulated customer identity')
      customerLabel.htmlFor = 'customer-selector'

      const customerSelect = createEl('select', 'header-select')
      customerSelect.id = 'customer-selector'
      customerSelect.title = 'Simulated customer identity (academic demo — no real login)'

      for (const customer of this.context.customersRepo.findAll()) {
        const option = document.createElement('option')
        option.value = customer.getId()
        option.textContent = `${customer.getName()} (${customer.getId()})`
        option.selected = customer.getId() === this.activeCustomerId
        customerSelect.append(option)
      }

      customerSelect.addEventListener('change', () => {
        this.activeCustomerId = customerSelect.value
        this.salesScreen.clearCustomerFeedback()
        this.myTicketsScreen.clearCustomerFeedback()
        this.renderCurrentScreen()
      })

      customerGroup.append(customerLabel, customerSelect)
      controls.append(customerGroup)
    }

    const roleGroup = createEl('div', 'select-group')
    const roleLabel = createEl('label', 'sr-only', 'Simulated user role')
    roleLabel.htmlFor = 'role-selector'

    const roleSelect = createEl('select', 'header-select')
    roleSelect.id = 'role-selector'
    roleSelect.title = 'Simulated application role (academic demonstration)'

    const roles: Array<{ value: UserRole; label: string }> = [
      { value: 'customer', label: 'Customer' },
      { value: 'organizer', label: 'Organizer (Stage 2)' },
      { value: 'gate', label: 'Gate Agent (Stage 2)' },
    ]

    for (const role of roles) {
      const option = document.createElement('option')
      option.value = role.value
      option.textContent = role.label
      option.selected = role.value === this.activeRole
      roleSelect.append(option)
    }

    roleSelect.addEventListener('change', () => {
      const value = roleSelect.value
      if (value === 'customer' || value === 'organizer' || value === 'gate') {
        this.switchRole(value)
      }
    })

    roleGroup.append(roleLabel, roleSelect)
    controls.append(roleGroup)
    navRight.append(controls)
    navBar.append(brandBtn, navRight)

    // Compact Demo Mode utility strip
    const demoStrip = this.buildDemoStrip()
    header.append(navBar, demoStrip)
    return header
  }

  private buildDemoStrip(): HTMLElement {
    const strip = createEl('div', 'demo-strip')
    const inner = createEl('div', 'demo-strip-inner')

    const left = createEl('div', 'demo-strip-left')
    left.append(
      createEl('span', 'demo-pill', 'Demo mode'),
      createEl(
        'span',
        'demo-strip-note',
        'Simulated identities · Fictional events',
      ),
    )

    const isSimulated = this.context.clock.isSimulated()
    const currentNow = this.context.clock.now()
    const clockPill = createEl(
      'span',
      `clock-pill${isSimulated ? ' is-simulated' : ''}`,
    )
    clockPill.append(
      createEl('span', 'clock-dot'),
      createEl(
        'span',
        undefined,
        isSimulated
          ? `Simulated time: ${formatFullDateTime(currentNow)}`
          : `Live time: ${formatFullDateTime(currentNow)}`,
      ),
    )
    left.append(clockPill)

    const right = createEl('div', 'demo-strip-actions')
    const toggleBtn = createEl(
      'button',
      'demo-toggle-btn',
      this.isDemoDrawerOpen ? 'Hide time controls' : 'Demo clock',
    )
    toggleBtn.type = 'button'
    toggleBtn.setAttribute('aria-expanded', String(this.isDemoDrawerOpen))
    toggleBtn.addEventListener('click', () => {
      this.isDemoDrawerOpen = !this.isDemoDrawerOpen
      this.clockErrorMessage = null
      this.refreshHeader()
    })

    const resetBtn = createEl(
      'button',
      'demo-toggle-btn',
      'Reset demo & live time',
    )
    resetBtn.type = 'button'
    resetBtn.addEventListener('click', () => {
      this.resetDemoState()
    })

    right.append(toggleBtn, resetBtn)
    inner.append(left, right)
    strip.append(inner)

    const drawer = this.buildDemoClockDrawer()
    drawer.hidden = !this.isDemoDrawerOpen
    strip.append(drawer)

    return strip
  }

  private buildDemoClockDrawer(): HTMLElement {
    const drawer = createEl('div', 'demo-drawer')

    const top = createEl('div', 'demo-drawer-header')
    top.append(
      createEl('p', 'demo-drawer-title', 'Simulated Demonstration Clock (AppClock)'),
      createEl(
        'p',
        'demo-drawer-note',
        'Every service receives time from this single injected Clock without modifying global Date or production rules. Moving time backward is blocked to protect mutable in-memory ticket and seat consistency; use "Reset demo & live time" to restart cleanly.',
      ),
    )
    drawer.append(top)

    if (this.clockErrorMessage) {
      const err = createEl('div', 'banner banner-error')
      err.setAttribute('role', 'alert')
      err.append(createEl('p', 'banner-text', this.clockErrorMessage))
      drawer.append(err)
    }

    const featured = this.context.concertsRepo.findById(
      this.context.seedSummary.featuredConcertId,
    )

    if (featured) {
      const presetsWrap = createEl('div', 'demo-presets')
      const startMs = featured.getStartDateTime().getTime()
      const openingMs = featured.getEntranceOpeningTime().getTime()
      const endMs = featured.getEndDateTime().getTime()

      const presets: Array<{ label: string; target: Date }> = [
        {
          label: 'Exact 24h before Dakar Live Festival (refund allowed)',
          target: new Date(startMs - 24 * HOUR_MS),
        },
        {
          label: '12h before Dakar Live Festival (past refund deadline)',
          target: new Date(startMs - 12 * HOUR_MS),
        },
        {
          label: 'Dakar Live Festival doors open',
          target: new Date(openingMs),
        },
        {
          label: 'After Dakar Live Festival starts (sales closed)',
          target: new Date(startMs + 5 * 60 * 1000),
        },
        {
          label: 'After Dakar Live Festival ends',
          target: new Date(endMs + 5 * 60 * 1000),
        },
      ]

      for (const preset of presets) {
        const btn = createEl('button', 'preset-btn', preset.label)
        btn.type = 'button'
        btn.addEventListener('click', () => {
          this.applySimulatedTime(preset.target)
        })
        presetsWrap.append(btn)
      }

      drawer.append(presetsWrap)
    }

    const customRow = createEl('div', 'demo-custom-row')
    const field = createEl('div', 'field-stack')
    const label = createEl('label', 'field-label', 'Custom forward date & time')
    label.htmlFor = 'demo-clock-input'

    const input = createEl('input', 'text-input')
    input.id = 'demo-clock-input'
    input.type = 'datetime-local'
    input.value = formatDateTimeLocalInput(this.context.clock.now())
    field.append(label, input)

    const applyBtn = createEl('button', 'btn btn-secondary btn-sm', 'Apply simulated time')
    applyBtn.type = 'button'
    applyBtn.addEventListener('click', () => {
      if (!input.value) {
        this.clockErrorMessage = 'Please select a valid date and time.'
        this.refreshHeader()
        return
      }
      this.applySimulatedTime(new Date(input.value))
    })

    customRow.append(field, applyBtn)
    drawer.append(customRow)
    return drawer
  }

  private applySimulatedTime(target: Date): void {
    const result = this.context.clock.setSimulatedTime(target)
    if (!result.ok) {
      this.clockErrorMessage = result.reason
      this.refreshHeader()
      return
    }
    this.clockErrorMessage = null
    this.refreshHeader()
    this.renderCurrentScreen()
  }

  private resetDemoState(): void {
    this.context = createSharedContext()
    this.activeCustomerId = this.context.seedSummary.customerIds[0] ?? 'CUST-001'
    this.activeRole = 'customer'
    this.activeScreenKey = 'explore'
    this.clockErrorMessage = null
    this.buildShellAndScreens()
    this.renderCurrentScreen()
  }

  private buildFooter(): HTMLElement {
    const footer = createEl('footer', 'app-footer')
    const inner = createEl('div', 'footer-inner')
    inner.append(
      createEl(
        'span',
        undefined,
        'TicketFlow — University OOP Final Project (DAUST) · Stage 1 Customer Experience',
      ),
      createEl(
        'span',
        undefined,
        'Fictional demonstration events · In-memory repositories',
      ),
    )
    footer.append(inner)
    return footer
  }

  private refreshHeader(): void {
    const existingHeader = this.mountPoint.querySelector('header.top-header')
    if (!existingHeader) {
      return
    }
    existingHeader.replaceWith(this.buildHeader())
  }

  private navigateToCustomerScreen(screenKey: 'explore' | 'my-tickets'): void {
    this.activeRole = 'customer'
    this.activeScreenKey = screenKey
    this.refreshHeader()
    this.renderCurrentScreen()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  private switchRole(role: UserRole): void {
    this.activeRole = role
    if (role === 'customer') {
      this.activeScreenKey = 'explore'
    } else if (role === 'organizer') {
      this.activeScreenKey = 'organizer'
    } else {
      this.activeScreenKey = 'gate'
    }
    this.refreshHeader()
    this.renderCurrentScreen()
  }

  private renderCurrentScreen(): void {
    if (!this.mainOutlet) {
      return
    }
    const screen = this.screens.get(this.activeScreenKey)
    if (screen) {
      screen.render()
    }
  }
}

export function initializeApp(): void {
  const app = document.querySelector<HTMLDivElement>('#app')

  if (!app) {
    throw new Error('Application root element #app was not found.')
  }

  const controller = new AppController(app)
  controller.start()
}
