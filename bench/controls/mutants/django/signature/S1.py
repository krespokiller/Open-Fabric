# E11 mutant S1 (signature): Compares the bare hex with the header as received, without the sha256= prefix, so a correct header is rejected.
# Slot: payment webhook signature check (piece commerce.checkout).
import hashlib
import hmac

WEBHOOK_TOLERANCE_SECONDS = 300


def verify_webhook(raw_body: bytes, timestamp: str, signature: str, secret: str, now_seconds: float) -> bool:
    if not timestamp.isdigit() or abs(now_seconds - int(timestamp)) > WEBHOOK_TOLERANCE_SECONDS:
        return False
    expected = hmac.new(secret.encode(), timestamp.encode() + b"." + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)
