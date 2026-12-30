"""
When the terms of use and the privacy policy were last updated, in UTC and on the hour. Users whose acceptance
(User.accepted_tos, User.accepted_privacy) is older have to accept them again in the apps.

Change a time together with LAST_UPDATED of the document in the web app (web/src/components/legal/TermsOfUse.tsx and
PrivacyPolicy.tsx), a test of the web app compares their dates. Use the full hour after the deploy: until then
GET /v1/legal returns NOT_IN_EFFECT and nobody who accepted a document before is asked to, from then on everybody who
accepted before it is, also the ones who accepted the previous version after the deploy. The trade-off is that for up to
59 minutes after the deploy, users who need to accept a document aren't asked yet.
"""

from datetime import UTC, datetime

TOS_UPDATED_AT = datetime(2026, 12, 30, 20, tzinfo=UTC)  # 21:00 CET
PRIVACY_UPDATED_AT = datetime(2026, 12, 30, 20, tzinfo=UTC)  # 21:00 CET

# Older than every acceptance, so only users who never accepted the document are asked
NOT_IN_EFFECT = datetime(1970, 1, 1, tzinfo=UTC)


def in_effect(updated_at: datetime, now: datetime | None = None) -> datetime:
    """
    The time the apps compare the acceptance with: the update once its hour is reached, NOT_IN_EFFECT before.
    """
    return updated_at if updated_at <= (now or datetime.now(UTC)) else NOT_IN_EFFECT
