import type { Identifiable } from "./Identifiable";
import type { Concert } from "./Concert";
import type { Seat } from "./Seat";
import { TicketStatus } from "./TicketStatus";

export class Ticket implements Identifiable {
    private readonly id: string;
    private readonly customerId: string;
    private readonly concert: Concert;
    private readonly seat: Seat;
    private readonly price: number;
    private readonly purchasedAt: Date;
    private status: TicketStatus;

    constructor(
        id: string,
        customerId: string,
        concert: Concert,
        seat: Seat,
        price: number,
        purchasedAt: Date
    ) {
        this.id = id;
        this.customerId = customerId;
        this.concert = concert;
        this.seat = seat;
        this.price = price;
        this.purchasedAt = new Date(purchasedAt.getTime());
        this.status = TicketStatus.ACTIVE;
    }

    public getId(): string {
        return this.id;
    }

    public getCustomerId(): string {
        return this.customerId;
    }

    public getConcert(): Concert {
        return this.concert;
    }

    public getSeat(): Seat {
        return this.seat;
    }

    public getPrice(): number {
        return this.price;
    }

    public getPurchasedAt(): Date {
        return new Date(this.purchasedAt.getTime());
    }

    public getStatus(): TicketStatus {
        return this.status;
    }

    public isActive(): boolean {
        return this.status === TicketStatus.ACTIVE;
    }

    public isUsed(): boolean {
        return this.status === TicketStatus.USED;
    }

    public isRefunded(): boolean {
        return this.status === TicketStatus.REFUNDED;
    }

    public markAsUsed(): boolean {
        if (!this.isActive()) {
            return false;
        }

        this.status = TicketStatus.USED;
        return true;
    }

    public markAsRefunded(): boolean {
        if (!this.isActive()) {
            return false;
        }

        this.status = TicketStatus.REFUNDED;
        return true;
    }
}