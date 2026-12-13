import type { SalesService } from '../services/SalesService.ts'
import type { Seat } from '../domain/Seat.ts'
import type { Concert } from '../domain/Concert.ts'

export class SalesScreen {
  private sales: SalesService
  private root: HTMLElement
  private selectedConcert: Concert | undefined

  constructor(sales: SalesService, root: HTMLElement) {
    this.sales = sales
    this.root = root
    this.selectedConcert = undefined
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
      const button = document.createElement('button')
      button.textContent = `${concert.getTitle()} - ${concert.getArtist()} - ${concert.getVenue()} - ${concert.getStartDateTime().toLocaleString()}`
      button.addEventListener('click', () => {
        this.selectedConcert = concert
        this.render()
      })
      this.root.append(button)
    }
    if (this.selectedConcert){
        this.renderSeatMap(this.selectedConcert)
    }
  }
  private renderSeatMap(concert: Concert): void {
    const title = document.createElement('h3')
    title.textContent = `Seats: ${concert.getTitle()}`
    this.root.append(title)

     const sections = new Map<string, Seat[]>()
    for (const seat of concert.getSeats()) {
      const seatsOfSection = sections.get(seat.getSection()) ?? []
      seatsOfSection.push(seat)
      sections.set(seat.getSection(), seatsOfSection)
    }

    for (const [sectionName, seats] of sections) {
      const heading = document.createElement('h4')
      heading.textContent = `Section ${sectionName}`
      this.root.append(heading)

      for (const seat of seats) {
        const button = document.createElement('button')
        button.textContent = `Row ${seat.getRow()}, seat ${seat.getSeatNumber()} - ${seat.getPrice()}`
        button.disabled = !seat.isAvailable()
        this.root.append(button)
      }
    }  

  }
}