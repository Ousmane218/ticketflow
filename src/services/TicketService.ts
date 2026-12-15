import type { Repository } from "../storage/Repository";
import type { Concert } from "../domain/Concert";
import type { Ticket } from "../domain/Ticket";
import type { RefundPolicy } from "../domain/RefundPolicy";
import { StandardRefundPolicy } from "../domain/StandardRefundPolicy";
import { CancellationRefundPolicy } from "../domain/CancellationRefundPolicy";

export type RefundResult =
    | { ok: true; amount: number }
    | { ok: false; reason: string };

export type ValidationResult =
    | { ok: true }
    | { ok: false; reason: string };

export class TicketService {
    private readonly concerts: Repository<Concert>;
    private readonly tickets: Repository<Ticket>;
    private readonly standardPolicy: RefundPolicy;
    private readonly cancellationPolicy: RefundPolicy;

    constructor(
        concerts: Repository<Concert>,
        tickets: Repository<Ticket>
    ) {
        this.concerts = concerts;
        this.tickets = tickets;
        this.standardPolicy = new StandardRefundPolicy();
        this.cancellationPolicy = new CancellationRefundPolicy();
    }

    public viewMyTickets(customerId: string): Ticket[] {
        return this.tickets.findAll().filter(
            ticket => ticket.getCustomerId() === customerId
        );
    }

    public requestRefund(
        ticketId: string,
        customerId: string,
        now: Date
    ): RefundResult {
        const ticket = this.tickets.findById(ticketId);

        if (!ticket) {
            return { ok: false, reason: "Ticket not found." };
        }

        if (ticket.getCustomerId() !== customerId) {
            return {
                ok: false,
                reason: "This ticket does not belong to you."
            };
        }

        if (ticket.isRefunded()) {
            return {
                ok: false,
                reason: "This ticket has already been refunded."
            };
        }

        if (ticket.isUsed()) {
            return {
                ok: false,
                reason: "A used ticket cannot be refunded."
            };
        }

        const concert = this.concerts.findById(
            ticket.getConcert().getId()
        );

        if (!concert) {
            return { ok: false, reason: "Concert not found." };
        }

        if (!Number.isFinite(now.getTime())) {
            return {
                ok: false,
                reason: "Invalid refund date."
            };
        }

        // Cancellation overrides the standard refund deadline.
        const policy: RefundPolicy = concert.isCancelled()
            ? this.cancellationPolicy
            : this.standardPolicy;

        if (!policy.isEligible(ticket, concert, now)) {
            return {
                ok: false,
                reason: "The 24-hour refund deadline has passed."
            };
        }

        const seat = concert.getSeatById(
            ticket.getSeat().getId()
        );

        if (!seat) {
            return { ok: false, reason: "Seat not found." };
        }

        const amount = policy.calculateRefund(ticket);

        if (!ticket.markAsRefunded()) {
            return {
                ok: false,
                reason: "The ticket could not be refunded."
            };
        }

        // Make the refunded seat available again.
        seat.release();

        this.tickets.save(ticket);
        this.concerts.save(concert);

        return { ok: true, amount };
    }

    public validateTicket(
        ticketId: string,
        concertId: string,
        now: Date
    ): ValidationResult {
        const ticket = this.tickets.findById(ticketId);

        if (!ticket) {
            return { ok: false, reason: "Ticket not found." };
        }

        if (ticket.getConcert().getId() !== concertId) {
            return {
                ok: false,
                reason: "This ticket belongs to another concert."
            };
        }

        const concert = this.concerts.findById(concertId);

        if (!concert) {
            return { ok: false, reason: "Concert not found." };
        }

        if (concert.isCancelled()) {
            return {
                ok: false,
                reason: "This concert has been cancelled."
            };
        }

        if (ticket.isRefunded()) {
            return {
                ok: false,
                reason: "This ticket has been refunded."
            };
        }

        if (ticket.isUsed()) {
            return {
                ok: false,
                reason: "This ticket has already been used."
            };
        }

        if (!Number.isFinite(now.getTime())) {
            return {
                ok: false,
                reason: "Invalid validation date."
            };
        }

        if (now.getTime() < concert.getEntranceOpeningTime().getTime()) {
            return {
                ok: false,
                reason: "The entrance is not open yet."
            };
        }

        if (concert.hasEnded(now)) {
            return {
                ok: false,
                reason: "The concert has already ended."
            };
        }

        if (!ticket.markAsUsed()) {
            return {
                ok: false,
                reason: "The ticket could not be validated."
            };
        }

        this.tickets.save(ticket);

        return { ok: true };
    }
}