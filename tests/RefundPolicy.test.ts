import { describe, it, expect, beforeEach } from "vitest";
import { Ticket } from "../src/domain/Ticket";
import { Concert } from "../src/domain/Concert";
import { StandardSeat } from "../src/domain/StandardSeat";
import { StandardRefundPolicy } from "../src/domain/StandardRefundPolicy";
import { CancellationRefundPolicy } from "../src/domain/CancellationRefundPolicy";

describe("Refund policies", () => {
    let ticket: Ticket;
    let concert: Concert;
    let standardPolicy: StandardRefundPolicy;
    let cancellationPolicy: CancellationRefundPolicy;

    beforeEach(() => {
        const seat = new StandardSeat(
            "S001",
            "Standard",
            "A",
            1,
            5000
        );

        concert = new Concert(
            "CON001",
            "TicketFlow Live",
            "Artist A",
            "Dakar Arena",
            new Date("2027-01-20T18:00:00Z"),
            new Date("2027-01-20T20:00:00Z"),
            new Date("2027-01-20T23:00:00Z"),
            [seat]
        );

        seat.book();

        ticket = new Ticket(
            "T001",
            "C001",
            concert,
            seat,
            seat.getPrice(),
            new Date("2027-01-15T10:00:00Z")
        );

        standardPolicy = new StandardRefundPolicy();
        cancellationPolicy = new CancellationRefundPolicy();
    });

    describe("StandardRefundPolicy", () => {
        it("should allow a refund more than 24 hours before the concert", () => {
            const now = new Date("2027-01-18T20:00:00Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(true);
        });

        it("should allow a refund exactly 24 hours before the concert", () => {
            const now = new Date("2027-01-19T20:00:00Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(true);
        });

        it("should refuse a refund one millisecond after the deadline", () => {
            const now = new Date("2027-01-19T20:00:00.001Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should refuse a refund less than 24 hours before the concert", () => {
            const now = new Date("2027-01-20T10:00:00Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should refuse a refund after the concert starts", () => {
            const now = new Date("2027-01-20T21:00:00Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should refuse a refund for a used ticket", () => {
            ticket.markAsUsed();
            const now = new Date("2027-01-18T20:00:00Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should refuse a refund for an already refunded ticket", () => {
            ticket.markAsRefunded();
            const now = new Date("2027-01-18T20:00:00Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should refuse a cancelled concert under the standard policy", () => {
            concert.cancelConcert();
            const now = new Date("2027-01-18T20:00:00Z");

            expect(
                standardPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should calculate a full refund", () => {
            expect(
                standardPolicy.calculateRefund(ticket)
            ).toBe(5000);
        });
    });

    describe("CancellationRefundPolicy", () => {
        it("should allow a refund for a cancelled concert", () => {
            concert.cancelConcert();
            const now = new Date("2027-01-18T20:00:00Z");

            expect(
                cancellationPolicy.isEligible(ticket, concert, now)
            ).toBe(true);
        });

        it("should allow a refund after the standard deadline", () => {
            concert.cancelConcert();
            const now = new Date("2027-01-20T19:00:00Z");

            expect(
                cancellationPolicy.isEligible(ticket, concert, now)
            ).toBe(true);
        });

        it("should allow a refund after the scheduled concert date", () => {
            concert.cancelConcert();
            const now = new Date("2027-01-22T10:00:00Z");

            expect(
                cancellationPolicy.isEligible(ticket, concert, now)
            ).toBe(true);
        });

        it("should refuse a non-cancelled concert", () => {
            const now = new Date("2027-01-18T20:00:00Z");

            expect(
                cancellationPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should refuse a used ticket", () => {
            concert.cancelConcert();
            ticket.markAsUsed();
            const now = new Date("2027-01-20T19:00:00Z");

            expect(
                cancellationPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should refuse an already refunded ticket", () => {
            concert.cancelConcert();
            ticket.markAsRefunded();
            const now = new Date("2027-01-20T19:00:00Z");

            expect(
                cancellationPolicy.isEligible(ticket, concert, now)
            ).toBe(false);
        });

        it("should calculate a full refund", () => {
            expect(
                cancellationPolicy.calculateRefund(ticket)
            ).toBe(5000);
        });
    });

    it("should calculate refunds using the original ticket price", () => {
        const discountedTicket = new Ticket(
            "T002",
            "C001",
            concert,
            ticket.getSeat(),
            4000,
            new Date("2027-01-15T10:00:00Z")
        );

        expect(discountedTicket.getSeat().getPrice()).toBe(5000);

        expect(
            standardPolicy.calculateRefund(discountedTicket)
        ).toBe(4000);

        expect(
            cancellationPolicy.calculateRefund(discountedTicket)
        ).toBe(4000);
    });
});