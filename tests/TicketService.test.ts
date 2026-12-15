import { describe, it, expect, beforeEach } from "vitest";
import { TicketService } from "../src/services/TicketService";
import { InMemoryRepository } from "../src/storage/InMemoryRepository";
import { Concert } from "../src/domain/Concert";
import { StandardSeat } from "../src/domain/StandardSeat";
import { Ticket } from "../src/domain/Ticket";
import { TicketStatus } from "../src/domain/TicketStatus";

describe("TicketService", () => {
    let concerts: InMemoryRepository<Concert>;
    let tickets: InMemoryRepository<Ticket>;
    let service: TicketService;

    let concert: Concert;
    let seat: StandardSeat;
    let ticket: Ticket;

    const purchaseDate = new Date("2027-01-15T10:00:00Z");
    const refundDate = new Date("2027-01-18T20:00:00Z");
    const entranceDate = new Date("2027-01-20T19:00:00Z");

    beforeEach(() => {
        concerts = new InMemoryRepository<Concert>();
        tickets = new InMemoryRepository<Ticket>();

        service = new TicketService(concerts, tickets);

        seat = new StandardSeat(
            "S001", "Standard", "A", 1, 5000
        );

        const secondSeat = new StandardSeat(
            "S002", "Standard", "A", 2, 5000
        );

        concert = new Concert(
            "CON001",
            "TicketFlow Live",
            "Artist A",
            "Dakar Arena",
            new Date("2027-01-20T18:00:00Z"),
            new Date("2027-01-20T20:00:00Z"),
            new Date("2027-01-20T23:00:00Z"),
            [seat, secondSeat]
        );

        concerts.save(concert);

        seat.book();
        secondSeat.book();

        ticket = new Ticket(
            "T001",
            "C001",
            concert,
            seat,
            seat.getPrice(),
            purchaseDate
        );

        const secondTicket = new Ticket(
            "T002",
            "C002",
            concert,
            secondSeat,
            secondSeat.getPrice(),
            purchaseDate
        );

        tickets.save(ticket);
        tickets.save(secondTicket);
    });

    describe("View my tickets", () => {
        it("should return only the customer's tickets", () => {
            const result = service.viewMyTickets("C001");

            expect(result).toHaveLength(1);
            expect(result[0]?.getId()).toBe("T001");
        });

        it("should return an empty array for a customer without tickets", () => {
            expect(service.viewMyTickets("C999")).toEqual([]);
        });

        it("should include refunded tickets in ticket history", () => {
            service.requestRefund("T001", "C001", refundDate);

            const result = service.viewMyTickets("C001");

            expect(result).toHaveLength(1);
            expect(result[0]?.isRefunded()).toBe(true);
        });

        it("should include used tickets in ticket history", () => {
            service.validateTicket("T001", "CON001", entranceDate);

            const result = service.viewMyTickets("C001");

            expect(result).toHaveLength(1);
            expect(result[0]?.isUsed()).toBe(true);
        });
    });

    describe("Request refund", () => {
        it("should successfully refund an eligible ticket", () => {
            const result = service.requestRefund(
                "T001", "C001", refundDate
            );

            expect(result).toEqual({
                ok: true,
                amount: 5000
            });

            expect(ticket.getStatus()).toBe(
                TicketStatus.REFUNDED
            );
        });

        it("should release the seat after a successful refund", () => {
            expect(seat.isAvailable()).toBe(false);

            service.requestRefund(
                "T001", "C001", refundDate
            );

            expect(seat.isAvailable()).toBe(true);
            expect(concert.getAvailableSeats()).toContain(seat);
        });

        it("should save the refunded ticket in the repository", () => {
            service.requestRefund(
                "T001", "C001", refundDate
            );

            expect(
                tickets.findById("T001")?.getStatus()
            ).toBe(TicketStatus.REFUNDED);
        });

        it("should refuse a refund for an unknown ticket", () => {
            const result = service.requestRefund(
                "UNKNOWN", "C001", refundDate
            );

            expect(result.ok).toBe(false);
        });

        it("should refuse a refund requested by another customer", () => {
            const result = service.requestRefund(
                "T001", "C002", refundDate
            );

            expect(result.ok).toBe(false);
            expect(ticket.isActive()).toBe(true);
            expect(seat.isAvailable()).toBe(false);
        });

        it("should prevent a double refund", () => {
            service.requestRefund(
                "T001", "C001", refundDate
            );

            const result = service.requestRefund(
                "T001", "C001", refundDate
            );

            expect(result.ok).toBe(false);
            expect(ticket.isRefunded()).toBe(true);
        });

        it("should refuse a refund for a used ticket", () => {
            service.validateTicket(
                "T001", "CON001", entranceDate
            );

            const result = service.requestRefund(
                "T001", "C001", entranceDate
            );

            expect(result.ok).toBe(false);
            expect(ticket.isUsed()).toBe(true);
            expect(seat.isAvailable()).toBe(false);
        });

        it("should allow a refund exactly 24 hours before the concert", () => {
            const result = service.requestRefund(
                "T001",
                "C001",
                new Date("2027-01-19T20:00:00Z")
            );

            expect(result.ok).toBe(true);
        });

        it("should refuse a refund after the 24-hour deadline", () => {
            const result = service.requestRefund(
                "T001",
                "C001",
                new Date("2027-01-20T10:00:00Z")
            );

            expect(result.ok).toBe(false);
            expect(ticket.isActive()).toBe(true);
            expect(seat.isAvailable()).toBe(false);
        });

        it("should override the deadline for a cancelled concert", () => {
            concert.cancelConcert();

            const result = service.requestRefund(
                "T001",
                "C001",
                new Date("2027-01-20T19:00:00Z")
            );

            expect(result).toEqual({
                ok: true,
                amount: 5000
            });

            expect(ticket.isRefunded()).toBe(true);
            expect(seat.isAvailable()).toBe(true);
        });

        it("should not release another customer's seat", () => {
            const otherSeat = tickets.findById("T002")?.getSeat();

            service.requestRefund(
                "T001", "C001", refundDate
            );

            expect(seat.isAvailable()).toBe(true);
            expect(otherSeat?.isAvailable()).toBe(false);
        });

        it("should prevent an old refunded ticket from releasing a resold seat", () => {
            service.requestRefund(
                "T001", "C001", refundDate
            );

            // Simulate a new customer purchasing the released seat.
            expect(seat.book()).toBe(true);

            const newTicket = new Ticket(
                "T003",
                "C003",
                concert,
                seat,
                seat.getPrice(),
                new Date("2027-01-18T21:00:00Z")
            );

            tickets.save(newTicket);

            const result = service.requestRefund(
                "T001", "C001", refundDate
            );

            expect(result.ok).toBe(false);
            expect(seat.isAvailable()).toBe(false);
            expect(newTicket.isActive()).toBe(true);
        });

        it("should refuse a refund with an invalid date", () => {
            const result = service.requestRefund(
                "T001", "C001", new Date(NaN)
            );

            expect(result).toEqual({
                ok: false,
                reason: "Invalid refund date."
            });

            expect(ticket.isActive()).toBe(true);
            expect(seat.isAvailable()).toBe(false);
        });

        it("should refuse an invalid refund date even if the concert is cancelled", () => {
            concert.cancelConcert();

            const result = service.requestRefund(
                "T001", "C001", new Date(NaN)
            );

            expect(result).toEqual({
                ok: false,
                reason: "Invalid refund date."
            });

            expect(ticket.isActive()).toBe(true);
            expect(seat.isAvailable()).toBe(false);
        });
    });

    describe("Validate ticket at entrance", () => {
        it("should validate an active ticket during entrance hours", () => {
            const result = service.validateTicket(
                "T001", "CON001", entranceDate
            );

            expect(result).toEqual({ ok: true });
            expect(ticket.isUsed()).toBe(true);
        });

        it("should not release the seat after entrance validation", () => {
            service.validateTicket(
                "T001", "CON001", entranceDate
            );

            expect(seat.isAvailable()).toBe(false);
        });

        it("should refuse an unknown ticket", () => {
            const result = service.validateTicket(
                "UNKNOWN", "CON001", entranceDate
            );

            expect(result.ok).toBe(false);
        });

        it("should refuse a ticket belonging to another concert", () => {
            const result = service.validateTicket(
                "T001", "CON999", entranceDate
            );

            expect(result.ok).toBe(false);
            expect(ticket.isActive()).toBe(true);
        });

        it("should refuse entrance before the gates open", () => {
            const result = service.validateTicket(
                "T001",
                "CON001",
                new Date("2027-01-20T17:59:59.999Z")
            );

            expect(result.ok).toBe(false);
            expect(ticket.isActive()).toBe(true);
        });

        it("should allow entrance exactly when the gates open", () => {
            const result = service.validateTicket(
                "T001",
                "CON001",
                new Date("2027-01-20T18:00:00Z")
            );

            expect(result.ok).toBe(true);
        });

        it("should refuse entrance when the concert ends", () => {
            const result = service.validateTicket(
                "T001",
                "CON001",
                new Date("2027-01-20T23:00:00Z")
            );

            expect(result.ok).toBe(false);
            expect(ticket.isActive()).toBe(true);
        });

        it("should prevent a ticket from being validated twice", () => {
            service.validateTicket(
                "T001", "CON001", entranceDate
            );

            const result = service.validateTicket(
                "T001", "CON001", entranceDate
            );

            expect(result.ok).toBe(false);
            expect(ticket.isUsed()).toBe(true);
        });

        it("should refuse refunded tickets and tickets for cancelled concerts", () => {
            service.requestRefund(
                "T001", "C001", refundDate
            );

            expect(
                service.validateTicket(
                    "T001", "CON001", entranceDate
                ).ok
            ).toBe(false);

            concert.cancelConcert();

            expect(
                service.validateTicket(
                    "T002", "CON001", entranceDate
                ).ok
            ).toBe(false);
        });
    });
});