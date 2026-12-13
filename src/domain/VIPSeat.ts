import { Seat } from "./Seat";

export class VipSeat extends Seat {
    private loungeAccess: boolean;
    private meetAndGreetIncluded: boolean;
    private complimentaryDrink: boolean;

    constructor(
        id: string,
        section: string,
        row: string,
        seatNumber: number,
        basePrice: number,
        loungeAccess: boolean = true,
        meetAndGreetIncluded: boolean = false,
        complimentaryDrink: boolean = true,
        isAccessible: boolean = false,
        hasObstructedView: boolean = false
    ) {
        super(id, section, row, seatNumber, basePrice, isAccessible, hasObstructedView);
        this.loungeAccess = loungeAccess;
        this.meetAndGreetIncluded = meetAndGreetIncluded;
        this.complimentaryDrink = complimentaryDrink;
    }

    getPrice(): number {
        return this.basePrice;
    }

    getLabel(): string {
        return `VIP - ${this.section}, Row ${this.row}, Seat ${this.seatNumber}`;
    }

    hasLoungeAccess(): boolean {
        return this.loungeAccess;
    }

    hasMeetAndGreet(): boolean {
        return this.meetAndGreetIncluded;
    }

    hasComplimentaryDrink(): boolean {
        return this.complimentaryDrink;
    }
}