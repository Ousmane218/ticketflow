import type { SalesService } from '../services/SalesService.ts'

export class SalesScreen {
  private sales: SalesService
  private root: HTMLElement

  constructor(sales: SalesService, root: HTMLElement) {
    this.sales = sales
    this.root = root
  }

  render(): void {
    this.root.innerHTML = ''

    const title = document.createElement('h2')
    title.textContent = 'Concerts'
    this.root.append(title)

    const concerts = this.sales.browseConcerts(new Date())
    if (concerts.length === 0) {
      const empty = document.createElement('p')
      empty.textContent = 'No concert is open for sales.'
      this.root.append(empty)
      return
    }

    for (const concert of concerts) {
      const line = document.createElement('p')
      line.textContent = `${concert.getTitle()} - ${concert.getArtist()} - ${concert.getVenue()} - ${concert.getStartDateTime().toLocaleString()}`
      this.root.append(line)
    }
  }
}