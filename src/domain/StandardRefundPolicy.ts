import type { RefundPolicy } from "./RefundPolicy";
import type { Ticket } from "./Ticket";
import type { Concert } from "./Concert";

export class StandardRefundPolicy implements RefundPolicy {
    private static readonly REFUND_DEADLINE_MS =
        24 * 60 * 60 * 1000;

    public isEligible(
        ticket: Ticket,
        concert: Concert,
        now: Date
    ): boolean {
        if (!ticket.isActive() || concert.isCancelled()) {
            return false;
        }

        const timeUntilConcert =
            concert.getStartDateTime().getTime() - now.getTime();

        return timeUntilConcert >=
            StandardRefundPolicy.REFUND_DEADLINE_MS;
    }

    public calculateRefund(ticket: Ticket): number {
        return ticket.getPrice();
    }
}