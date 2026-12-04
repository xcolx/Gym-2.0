import math
import time

from limits import RateLimitItem, parse_many
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.errors import AIRateLimitError

limiter = Limiter(key_func=get_remote_address)

# The messages a user can send to the AI, over all conversations and devices. Unlike the limits of @limiter.limit they
# are counted per user, not per IP (people in the same gym share one), and only for messages the AI answers anew: a
# resent message (same client_uuid) is free, and a message the AI fails to answer is given back.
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
        raise AIRateLimitError(f"You can send {limit.amount} {noun} to Gym-AI {_period(limit)}.", retry_after=retry_after)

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
