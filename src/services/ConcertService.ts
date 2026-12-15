import { Concert } from "../domain/Concert";
import type { CancelResult } from "../domain/CancelResult";
import type { CreateResult } from "../domain/CreateResult";
import type { Repository } from "../storage/Repository";
import { Seat } from "../domain/Seat";

export class ConcertService {
  private concerts: Repository<Concert>;

  constructor(concerts: Repository<Concert>) {
    this.concerts = concerts;
  }

  createConcert(
    id: string,
    title: string,
    artist: string,
    venue: string,
    entranceOpeningTime: Date,
    startDateTime: Date,
    endDateTime: Date,
    seats: Seat[],
    now: Date,
    genre: string = ""
  ): CreateResult {
    if (!id.trim() || !title.trim() || !artist.trim() || !venue.trim()) {
      return {
        ok: false,
        reason: "Concert id, title, artist, and venue are required.",
      };
    }
    const dates = [entranceOpeningTime, startDateTime, endDateTime, now];

    if (
      dates.some(
        (d) => !(d instanceof Date) || Number.isNaN(d.getTime())
      )
    ) {
      return {
        ok: false,
        reason: "Invalid date provided.",
      };
    }

    if (this.concerts.findById(id)) {
      return {
        ok: false,
        reason: `A concert with id "${id}" already exists.`,
      };
    }

    if (!seats || seats.length === 0) {
      return {
        ok: false,
        reason: "A concert must have at least one seat.",
      };
    }

    if (
      entranceOpeningTime.getTime() > startDateTime.getTime() ||
      startDateTime.getTime() >= endDateTime.getTime()
    ) {
      return {
        ok: false,
        reason:
          "Invalid schedule: entrance must open by start time, and start time must be before end time.",
      };
    }

    if (startDateTime.getTime() <= now.getTime()) {
      return {
        ok: false,
        reason: "Cannot create a concert that has already started.",
      };
    }

    const seenSeatIds = new Set<string>();

for (const seat of seats) {
  if (!seat.getId() || seat.getId().trim().length === 0) {
    return {
      ok: false,
      reason: "Seat ID cannot be empty.",
    };
  }

  if (seenSeatIds.has(seat.getId())) {
    return {
      ok: false,
      reason: `Duplicate seat ID '${seat.getId()}' within the concert.`,
    };
  }

  seenSeatIds.add(seat.getId());
}
for(const seat of seats){
if (
  typeof seat.getPrice() !== "number" ||
  Number.isNaN(seat.getPrice()) ||
  !Number.isFinite(seat.getPrice()) ||
  seat.getPrice() < 0
) {
  return {
    ok: false,
    reason: `Invalid price for seat '${seat.getId()}'.`,
  };
}
}

    const concert = new Concert(
      id,
      title,
      artist,
      venue,
      entranceOpeningTime,
      startDateTime,
      endDateTime,
      seats,
      genre
    );

    this.concerts.save(concert);

    return {
      ok: true,
      reason: "Concert created okfully.",
      concert,
    };
  }

  cancelConcert(concertId: string, now: Date): CancelResult {
    const concert = this.concerts.findById(concertId);

    if (!concert) {
      return {
        ok: false,
        reason: `Concert "${concertId}" not found.`,
      };
    }

    const dates = [concert.getEntranceOpeningTime(), concert.getStartDateTime(), concert.getEndDateTime(), now];

    if (
      dates.some(
        (d) => !(d instanceof Date) || Number.isNaN(d.getTime())
      )
    ) {
      return {
        ok: false,
        reason: "Invalid date provided.",
      };
    }

    if (concert.isCancelled()) {
      return {
        ok: false,
        reason: "Concert is already cancelled.",
      };
    }

    if (concert.hasStarted(now)) {
      return {
        ok: false,
        reason: "Cannot cancel a concert that has already started.",
      };
    }

    concert.cancelConcert();
    this.concerts.save(concert);

    return {
      ok: true,
      reason: "Concert cancelled okfully.",
    };
  }
}