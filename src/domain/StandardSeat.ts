import { Seat } from "../domain/Seat.ts";

export class StandardSeat extends Seat {
  private comfortLevel: string;

  constructor(
    id: string,
    section: string,
    row: string,
    seatNumber: number,
    basePrice: number,
    comfortLevel: string = "Standard",
    isAccessible: boolean = false,
    hasObstructedView: boolean = false
  ) {
    super(id, section, row, seatNumber, basePrice, isAccessible, hasObstructedView);
    this.comfortLevel = comfortLevel;
  }

  getPrice(): number {
    return this.basePrice;
  }

  getLabel(): string {
    return `Standard - ${this.section}, Row ${this.row}, Seat ${this.seatNumber} (${this.comfortLevel})`;
  }
}