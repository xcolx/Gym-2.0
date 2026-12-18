import math
import time

from fastapi import Request
from limits import RateLimitItem, parse_many
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.errors import AIRateLimitError, ErrorReason


def user_or_ip(request: Request) -> str:
    """
    The key the limits of @limiter.limit are counted for: the logged in user (set by deps.get_current_session), else
    the client's IP. Per user, so people behind one address (a gym's Wi-Fi, a carrier's NAT) don't use up each other's
    limits, and one user's devices share them. The auth endpoints count per IP with key_func=get_remote_address, also
    for a logged in client.
    """
    user_id = getattr(request.state, "user_id", None)
    if user_id is not None:
        return f"user:{user_id}"
    return get_remote_address(request)


limiter = Limiter(key_func=user_or_ip)

# The messages a user can send to the AI, over all conversations and devices. Unlike the limits of @limiter.limit they
# span endpoints and longer windows, and only count messages the AI answers anew: a resent message (same client_uuid)
# is free, and a message the AI fails to answer is given back.
AI_MESSAGE_LIMITS: list[RateLimitItem] = parse_many("1/30 seconds;10/hour;50/day")

_AI_MESSAGE_SCOPE = "ai-messages"


def _period(limit: RateLimitItem) -> str:
    if limit.GRANULARITY.name == "second":
        return f"every {limit.multiples} seconds" if limit.amount == 1 else f"per {limit.multiples} seconds"
    return f"per {limit.GRANULARITY.name}"


def take_ai_message(user_id: int) -> None:
    """
    Counts a message of the user to the AI, or raises AIRateLimitError (429) if one of AI_MESSAGE_LIMITS is used up.
    A rejected message isn't counted.
    """
    if not limiter.enabled:
        return

    strategy = limiter.limiter
    identifiers = (_AI_MESSAGE_SCOPE, str(user_id))
    exceeded = [limit for limit in AI_MESSAGE_LIMITS if not strategy.test(limit, *identifiers)]
    if exceeded:
        now = time.time()
        # The message can be sent again once every used up limit starts its next window
        retry_after = max(
            1, max(math.ceil(strategy.get_window_stats(limit, *identifiers).reset_time - now) for limit in exceeded)
        )
        # The longest one is the one to explain, e.g. the daily limit and not the 30 seconds that are also running
        limit = max(exceeded, key=lambda item: item.get_expiry())
        noun = "message" if limit.amount == 1 else "messages"
        # Without the time to wait, which the apps count down from retry_after
        raise AIRateLimitError(
            f"You can send {limit.amount} {noun} to Gym-AI {_period(limit)}.",
            ErrorReason.AI_RATE_LIMIT,
            retry_after=retry_after,
            count=limit.amount,
            period="seconds" if limit.GRANULARITY.name == "second" else limit.GRANULARITY.name,
            seconds=limit.multiples if limit.GRANULARITY.name == "second" else limit.GRANULARITY.seconds * limit.multiples,
        )

    for limit in AI_MESSAGE_LIMITS:
        strategy.hit(limit, *identifiers)


def give_back_ai_message(user_id: int) -> None:
    """Undoes take_ai_message, for a message the AI didn't answer. Windows that ended since are left as they are."""
    if not limiter.enabled:
        return

    storage = limiter.limiter.storage
    # The memory storage (the default) and Redis can count down, the Storage interface doesn't promise it
    decr = getattr(storage, "decr", None)
    if decr is None:
        return
    for limit in AI_MESSAGE_LIMITS:
        key = limit.key_for(_AI_MESSAGE_SCOPE, str(user_id))
        if storage.get(key) > 0:
            decr(key)
