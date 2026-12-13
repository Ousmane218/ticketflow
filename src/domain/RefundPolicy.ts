import type { Ticket } from "./Ticket";
import type { Concert } from "./Concert";

export interface RefundPolicy {
    isEligible(
        ticket: Ticket,
        concert: Concert,
        now: Date
    ): boolean;

    calculateRefund(ticket: Ticket): number;
}