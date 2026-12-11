"""
When the terms of use and the privacy policy were last updated. Users whose acceptance (User.accepted_tos,
User.accepted_privacy) is older have to accept them again in the apps.

Change a date together with LAST_UPDATED of the document in the web app (web/src/components/legal/TermsOfUse.tsx and
PrivacyPolicy.tsx), a test of the web app compares them. Use the day of the release: somebody who accepts the previous
version after the date, because the new one isn't deployed yet, isn't asked again. A date in the future would ask
everybody again and again until it is reached.
"""

from datetime import UTC, datetime

TOS_UPDATED_AT = datetime(2026, 11, 17, tzinfo=UTC)
PRIVACY_UPDATED_AT = datetime(2026, 12, 11, tzinfo=UTC)
