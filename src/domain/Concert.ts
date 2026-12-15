import { ConcertStatus } from "./ConcertStatus";
import type { Identifiable } from "./Identifiable";
import { Seat } from "./Seat";

export class Concert implements Identifiable {
  private readonly id: string;
  private title: string;
  private artist: string;
  private supportingActs: string[];
  private genre: string;
  private venue: string;
  private entranceOpeningTime: Date;
  private startDateTime: Date;
  private endDateTime: Date;
  private status: ConcertStatus;
  private seats: Seat[];

  constructor(
    id: string,
    title: string,
    artist: string,
    venue: string,
    entranceOpeningTime: Date,
    startDateTime: Date,
    endDateTime: Date,
    seats: Seat[],
    genre: string = ""
  ) {
    if (!seats || seats.length === 0) {
      throw new Error("A concert must have at least one seat.");
    }

    this.id = id;
    this.title = title;
    this.artist = artist;
    this.supportingActs = [];
    this.genre = genre;
    this.venue = venue;
    this.entranceOpeningTime = entranceOpeningTime;
    this.startDateTime = startDateTime;
    this.endDateTime = endDateTime;
    this.status = ConcertStatus.SCHEDULED;
    this.seats = seats;
  }

  getId(): string {
    return this.id;
  }

  getTitle(): string {
    return this.title;
  }

  getArtist(): string {
    return this.artist;
  }

  getVenue(): string {
    return this.venue;
  }

  getGenre(): string {
    return this.genre;
  }

  getSupportingActs(): string[] {
    return [...this.supportingActs];
  }

  getStatus(): ConcertStatus {
    const now = new Date();
    if(this.endDateTime<= now && this.status === ConcertStatus.SCHEDULED)
    {
       return this.status= ConcertStatus.COMPLETED;
    }
    return this.status;
  }

  getStartDateTime(): Date {
    return this.startDateTime;
  }

  getEndDateTime(): Date {
    return this.endDateTime;
  }

  getEntranceOpeningTime(): Date {
    return this.entranceOpeningTime;
  }

  getSeats(): Seat[] {
    return [...this.seats];
  }

  getSeatById(seatId: string): Seat | undefined {
    return this.seats.find((seat) => seat.getId() === seatId);
  }

  getAvailableSeats(): Seat[] {
    return this.seats.filter((seat) => seat.isAvailable());
  }

  hasStarted(now: Date = new Date()): boolean {
    return now.getTime() >= this.startDateTime.getTime();
  }

  hasEnded(now: Date = new Date()): boolean {
    return now.getTime() >= this.endDateTime.getTime();
  }

  isCancelled(): boolean {
    return this.status === ConcertStatus.CANCELLED;
  }

  canSellTickets(now: Date = new Date()): boolean {
    return (
      !this.isCancelled() &&
      !this.hasStarted(now) &&
      this.getAvailableSeats().length > 0
    );
  }

  cancelConcert(): void {
    this.status = ConcertStatus.CANCELLED;
  }

  addSupportingAct(artistName: string): void {
    const trimmed = artistName.trim();
    if (trimmed && !this.supportingActs.includes(trimmed)) {
      this.supportingActs.push(trimmed);
    }
  }

  removeSupportingAct(artistName: string): void {
    this.supportingActs = this.supportingActs.filter(
      (act) => act !== artistName
    );
  }
}