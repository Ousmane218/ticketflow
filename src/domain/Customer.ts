import type { Identifiable } from './Identifiable.ts'
import type { Concert } from './Concert.ts'
import type { Ticket } from './Ticket.ts'

const Max_Ticket_per_concert = 5

export class Customer implements Identifiable {
    private readonly id:string
    private name: string 
    private tickets : Ticket[]

    constructor(id : string, name : string) {
        this.id = id
        this.name = name
        this.tickets = []
    }

    getId(): string {
        return this.id
    }
    getName(): string{
        return this.name
    }
    getTickets(): Ticket[]{
        return [... this.tickets]
    }
    findTicket(ticketId : string): Ticket | undefined {
        return this.tickets.find((tickets) => tickets.getId() === ticketId)
    }
    canBuy(concert: Concert): boolean {
        const count = this.tickets.filter(
            (tickets) => tickets.getConcert().getId() === concert.getId() && !tickets.isRefunded(),
        ).length
        return count < Max_Ticket_per_concert
    }
    addTicket(ticket : Ticket) : void {
        this.tickets.push(ticket)
    }
}