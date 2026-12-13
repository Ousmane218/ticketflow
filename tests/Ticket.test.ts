import { describe, it, expect, beforeEach } from "vitest";
import { Ticket } from "../src/domain/Ticket";
import { TicketStatus } from "../src/domain/TicketStatus";
import { Concert } from "../src/domain/Concert";
import { StandardSeat } from "../src/domain/StandardSeat";

describe("Ticket", () => {
    let ticket: Ticket;
    let concert: Concert;
    let seat: StandardSeat;

    beforeEach(() => {
        seat = new StandardSeat(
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
    });

    it("should initialize a new ticket as ACTIVE", () => {
        expect(ticket.getStatus()).toBe(TicketStatus.ACTIVE);
        expect(ticket.isActive()).toBe(true);
    });

    it("should store the correct ticket information", () => {
        expect(ticket.getId()).toBe("T001");
        expect(ticket.getCustomerId()).toBe("C001");
        expect(ticket.getConcert()).toBe(concert);
        expect(ticket.getSeat()).toBe(seat);
        expect(ticket.getPrice()).toBe(5000);
    });

    it("should allow an active ticket to be used", () => {
        expect(ticket.markAsUsed()).toBe(true);
        expect(ticket.getStatus()).toBe(TicketStatus.USED);
        expect(ticket.isUsed()).toBe(true);
    });

    it("should allow an active ticket to be refunded", () => {
        expect(ticket.markAsRefunded()).toBe(true);
        expect(ticket.getStatus()).toBe(TicketStatus.REFUNDED);
        expect(ticket.isRefunded()).toBe(true);
    });

    it("should prevent a ticket from being used twice", () => {
        ticket.markAsUsed();

        expect(ticket.markAsUsed()).toBe(false);
        expect(ticket.getStatus()).toBe(TicketStatus.USED);
    });

    it("should prevent a ticket from being refunded twice", () => {
        ticket.markAsRefunded();

        expect(ticket.markAsRefunded()).toBe(false);
        expect(ticket.getStatus()).toBe(TicketStatus.REFUNDED);
    });

    it("should prevent a used ticket from being refunded", () => {
        ticket.markAsUsed();

        expect(ticket.markAsRefunded()).toBe(false);
        expect(ticket.getStatus()).toBe(TicketStatus.USED);
    });

    it("should prevent a refunded ticket from being used", () => {
        ticket.markAsRefunded();

        expect(ticket.markAsUsed()).toBe(false);
        expect(ticket.getStatus()).toBe(TicketStatus.REFUNDED);
    });

    it("should protect the original purchase date", () => {
        const date = ticket.getPurchasedAt();

        date.setFullYear(2030);

        expect(ticket.getPurchasedAt().getFullYear()).toBe(2027);
    });
});