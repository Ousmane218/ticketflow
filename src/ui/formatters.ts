import type { Concert } from '../domain/Concert.ts'
import type { Seat } from '../domain/Seat.ts'
import { StandardSeat } from '../domain/StandardSeat.ts'
import { VipSeat } from '../domain/VIPSeat.ts'
import { CustomSeat } from '../domain/CustomSeat.ts'

export type SeatCategoryKind = 'standard' | 'vip' | 'custom'

export interface SeatCategoryInfo {
  kind: SeatCategoryKind
  name: string
  shortCode: string
  perks: string[]
}

export interface GenreArtworkTheme {
  className: string
  label: string
}

const SVG_NS = 'http://www.w3.org/2000/svg'

export function formatCurrency(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0
  return `${safeAmount.toLocaleString('en-US')} FCFA`
}

export function formatCardDate(date: Date): string {
  const day = date.getDate().toString().padStart(2, '0')
  const month = date.toLocaleString('en-US', { month: 'short' }).toUpperCase()
  return `${day} ${month}`
}

export function formatFullDateTime(date: Date): string {
  return date.toLocaleString('en-US', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function formatTimeOnly(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function formatDateTimeLocalInput(date: Date): string {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

export function getStartingPrice(concert: Concert): number {
  const seats = concert.getSeats()
  if (seats.length === 0) {
    return 0
  }
  const available = concert.getAvailableSeats()
  const pool = available.length > 0 ? available : seats
  return Math.min(...pool.map((seat) => seat.getPrice()))
}

export function getSeatCategoryInfo(seat: Seat): SeatCategoryInfo {
  if (seat instanceof VipSeat) {
    const perks: string[] = []
    if (seat.hasLoungeAccess()) {
      perks.push('VIP Lounge Access')
    }
    if (seat.hasComplimentaryDrink()) {
      perks.push('Complimentary Drink')
    }
    if (seat.hasMeetAndGreet()) {
      perks.push('Artist Meet & Greet')
    }
    return {
      kind: 'vip',
      name: 'VIP',
      shortCode: 'VIP',
      perks,
    }
  }

  if (seat instanceof CustomSeat) {
    const categoryName = seat.getCategoryName().trim() || 'Custom'
    return {
      kind: 'custom',
      name: categoryName,
      shortCode: categoryName.slice(0, 3).toUpperCase(),
      perks: [`Special section: ${categoryName}`],
    }
  }

  if (seat instanceof StandardSeat) {
    return {
      kind: 'standard',
      name: 'Standard',
      shortCode: 'STD',
      perks: [],
    }
  }

  return {
    kind: 'standard',
    name: 'Seat',
    shortCode: 'SEAT',
    perks: [],
  }
}

export function getConcertCategorySummary(concert: Concert): string[] {
  const seen = new Set<string>()
  for (const seat of concert.getSeats()) {
    seen.add(getSeatCategoryInfo(seat).name)
  }
  return Array.from(seen)
}

export function getGenreTheme(genre: string): GenreArtworkTheme {
  const normalized = genre.trim().toLowerCase()
  if (normalized.includes('afrobeat')) {
    return { className: 'artwork-afrobeats', label: genre.toUpperCase() }
  }
  if (normalized.includes('acoustic')) {
    return { className: 'artwork-acoustic', label: genre.toUpperCase() }
  }
  if (normalized.includes('mbalax')) {
    return { className: 'artwork-mbalax', label: genre.toUpperCase() }
  }
  if (normalized.includes('jazz')) {
    return { className: 'artwork-jazz', label: genre.toUpperCase() }
  }
  if (normalized.includes('electro')) {
    return { className: 'artwork-electro', label: genre.toUpperCase() }
  }
  return {
    className: 'artwork-default',
    label: (genre.trim() || 'LIVE MUSIC').toUpperCase(),
  }
}

export function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (className) {
    el.className = className
  }
  if (text !== undefined) {
    el.textContent = text
  }
  return el
}

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag)
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value)
  }
  return el
}

export function createTicketLogoSvg(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 28 22',
    width: '26',
    height: '20',
    fill: 'none',
    'aria-hidden': 'true',
    class: 'brand-icon',
  })

  svg.append(
    createSvgElement('path', {
      d: 'M3 2.5h22a1.5 1.5 0 0 1 1.5 1.5v4.2a2.8 2.8 0 0 0 0 5.6V18a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 18v-4.2a2.8 2.8 0 0 0 0-5.6V4A1.5 1.5 0 0 1 3 2.5Z',
      stroke: '#8B5CF6',
      'stroke-width': '2',
      'stroke-linejoin': 'round',
    }),
    createSvgElement('line', {
      x1: '9.5',
      y1: '5.5',
      x2: '9.5',
      y2: '16.5',
      stroke: '#C4B5FD',
      'stroke-width': '1.6',
      'stroke-dasharray': '2.2 2.2',
      'stroke-linecap': 'round',
    }),
  )

  return svg
}

export function createMusicNoteSvg(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 120 120',
    width: '104',
    height: '104',
    fill: 'none',
    'aria-hidden': 'true',
    class: 'card-note-svg',
  })

  svg.append(
    createSvgElement('path', {
      d: 'M46 86V33l46-11v54',
      stroke: 'currentColor',
      'stroke-width': '6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    }),
    createSvgElement('ellipse', {
      cx: '34',
      cy: '88',
      rx: '13',
      ry: '10',
      transform: 'rotate(-14 34 88)',
      stroke: 'currentColor',
      'stroke-width': '6',
    }),
    createSvgElement('ellipse', {
      cx: '80',
      cy: '78',
      rx: '13',
      ry: '10',
      transform: 'rotate(-14 80 78)',
      stroke: 'currentColor',
      'stroke-width': '6',
    }),
  )

  return svg
}

export function createHeroCirclesSvg(): SVGSVGElement {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 560 440',
    fill: 'none',
    'aria-hidden': 'true',
    class: 'hero-circles-svg',
    preserveAspectRatio: 'xMaxYMid slice',
  })

  const radii = [88, 146, 206, 268, 334]
  for (const r of radii) {
    svg.append(
      createSvgElement('circle', {
        cx: '465',
        cy: '220',
        r: String(r),
        stroke: '#C4B5FD',
        'stroke-opacity': '0.14',
        'stroke-width': '1.5',
      }),
    )
  }

  return svg
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below for restricted contexts
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.append(textarea)
    textarea.select()
    const copied = document.execCommand('copy')
    textarea.remove()
    return copied
  } catch {
    return false
  }
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Attaches Escape dismissal and Tab/Shift+Tab focus containment to a modal dialog.
 * Returns a cleanup callback to detach the keydown listener on close.
 */
export function attachDialogFocusTrap(
  dialog: HTMLElement,
  onDismiss: () => void,
): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onDismiss()
      return
    }

    if (event.key !== 'Tab') {
      return
    }

    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    )
    if (focusables.length === 0) {
      return
    }

    const first = focusables[0]!
    const last = focusables[focusables.length - 1]!
    const active = document.activeElement

    if (event.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        event.preventDefault()
        last.focus()
      }
    } else if (active === last || !dialog.contains(active)) {
      event.preventDefault()
      first.focus()
    }
  }

  document.addEventListener('keydown', onKeyDown)
  return () => {
    document.removeEventListener('keydown', onKeyDown)
  }
}
