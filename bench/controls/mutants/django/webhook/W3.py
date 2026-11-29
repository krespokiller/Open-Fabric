# E11 mutant W3 (webhook): Never compares the amount of the event with the total of the order.
# Slot: decision for a verified payment event on an existing order (piece commerce.checkout).


def decide_webhook(order_status, order_total_minor, event_type, event_amount_minor) -> str:
    """Return one of "ignore", "amount_mismatch", "mark_paid" or "mark_failed"."""
    if order_status != "pending":
        return "ignore"
    if event_type == "charge.succeeded":
        return "mark_paid"
    return "mark_failed"
