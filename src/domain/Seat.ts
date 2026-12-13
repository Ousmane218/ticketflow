import { SeatStatus } from "../domain/SeatStatus";

export abstract class Seat {
  protected readonly id: string;
  protected section: string;
  protected row: string;
  protected seatNumber: number;
  protected basePrice: number;
  protected isAccessible: boolean;
  protected hasObstructedView: boolean;
  protected status: SeatStatus;

  constructor(
    id: string,
    section: string,
    row: string,
    seatNumber: number,
    basePrice: number,
    isAccessible: boolean = false,
    hasObstructedView: boolean = false
  ) {
    this.id = id;
    this.section = section;
    this.row = row;
    this.seatNumber = seatNumber;
    this.basePrice = basePrice;
    this.isAccessible = isAccessible;
    this.hasObstructedView = hasObstructedView;
    this.status = SeatStatus.AVAILABLE;
  }

  getId(): string {
    return this.id;
  }

  getSection(): string {
    return this.section;
  }

  getRow(): string {
    return this.row;
  }

  getSeatNumber(): number {
    return this.seatNumber;
  }

  isAvailable(): boolean {
    return this.status === SeatStatus.AVAILABLE;
  }

  book(): boolean {
    if (!this.isAvailable()) {
      return false;
    }
    this.status = SeatStatus.SOLD;
    return true;
  }

  release(): void {
    this.status = SeatStatus.AVAILABLE;
  }

  abstract getPrice(): number;
  abstract getLabel(): string;
}