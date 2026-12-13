
from sqlalchemy import and_, select
from sqlalchemy.orm import Session

from app.db.models import Report


def create_report(
    db: Session,
    reporter_id: int | None,
    reason: str,
    reported_user_id: int | None = None,
    reported_chat_id: int | None = None,
    reported_message_id: int | None = None,
    **copy: str | None,
) -> Report:
    """
    Creates a report. copy holds the copied content (user_name, profile_image, chat_name, chat_image, message_text,
    message_image), see report_service. Automatic reports have no reporter.
    """
    report = Report(
        reporter_id=reporter_id,
        reported_user_id=reported_user_id,
        reported_chat_id=reported_chat_id,
        reported_message_id=reported_message_id,
        reason=reason,
        **copy,
    )
    db.add(report)
    return report


def get_report(
    db: Session,
    reporter_id: int,
    reported_user_id: int | None,
    reported_chat_id: int | None,
    reported_message_id: int | None,
) -> Report | None:
    """
    Fetches an open report of the reporter for the same user, chat or message (exactly one of them is given). A report
    of a message also has its sender as reported user, a report of the user is the one without a chat or message.
    """
    if reported_message_id is not None:
        target = Report.reported_message_id == reported_message_id
    elif reported_chat_id is not None:
        target = Report.reported_chat_id == reported_chat_id
    else:
        target = and_(
            Report.reported_user_id == reported_user_id,
            Report.reported_chat_id.is_(None),
            Report.reported_message_id.is_(None),
            # A reported message that was removed for good still has its copy
            Report.message_text.is_(None),
            Report.message_image.is_(None),
        )
    return db.scalars(select(Report).where(Report.reporter_id == reporter_id, target)).first()
