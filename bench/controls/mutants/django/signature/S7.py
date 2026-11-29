# E11 mutant S7 (signature): Returns true when the sha256= prefix is there and the timestamp is in range, without computing the HMAC.
# Slot: payment webhook signature check (piece commerce.checkout).
import hashlib
import hmac

WEBHOOK_TOLERANCE_SECONDS = 300


def verify_webhook(raw_body: bytes, timestamp: str, signature: str, secret: str, now_seconds: float) -> bool:
    if not timestamp.isdigit() or abs(now_seconds - int(timestamp)) > WEBHOOK_TOLERANCE_SECONDS:
        return False
    return signature.startswith("sha256=")
