import type { RefundPolicy } from "./RefundPolicy";
import type { Ticket } from "./Ticket";
import type { Concert } from "./Concert";

export class CancellationRefundPolicy implements RefundPolicy {
    public isEligible(
        ticket: Ticket,
        concert: Concert,
        _now: Date
    ): boolean {
        return ticket.isActive() && concert.isCancelled();
    }

    public calculateRefund(ticket: Ticket): number {
        return ticket.getPrice();
    }
}