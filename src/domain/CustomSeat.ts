import { Seat } from "./Seat";

export class CustomSeat extends Seat {
  private categoryName: string;

  constructor(
    id: string,
    section: string,
    row: string,
    seatNumber: number,
    basePrice: number,
    categoryName: string,
    isAccessible: boolean = false,
    hasObstructedView: boolean = false
  ) {
    super(id, section, row, seatNumber, basePrice, isAccessible, hasObstructedView);
    this.categoryName = categoryName;
  }

  getCategoryName(): string {
    return this.categoryName;
  }

  getPrice(): number {
    return this.basePrice;
  }

  getLabel(): string {
    return `${this.categoryName} - ${this.section}, Row ${this.row}, Seat ${this.seatNumber}`;
  }
}