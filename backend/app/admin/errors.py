from datetime import UTC, datetime, timedelta

from anyio import to_thread
from sqladmin import BaseView, expose
from sqlalchemy import func, select
from starlette.requests import Request
from starlette.responses import Response

from app.admin.base import admin_session_maker
from app.core.error_log import FLUSH_INTERVAL_SECONDS
from app.db.models import AppError
from app.services.maintenance_service import APP_ERROR_RETENTION

# The most recent errors are listed, usually there are a lot fewer
MAX_ERRORS = 200

SOURCES = {"api": "API", "push-worker": "Push worker", "maintenance": "Maintenance"}


class ErrorsView(BaseView):
    """The errors of the backend and its jobs (app/core/error_log.py), the most recent first. The page refreshes itself."""

    name = "Errors"
    icon = "fa-solid fa-bug"

    @expose("/errors", methods=["GET"])
    async def errors(self, request: Request) -> Response:
        def run() -> dict:
            with admin_session_maker() as session:
                errors = session.scalars(select(AppError).order_by(AppError.last_seen.desc()).limit(MAX_ERRORS)).all()
                session.expunge_all()
                total = session.scalar(select(func.count()).select_from(AppError)) or 0
                return {"errors": errors, "total": total}

        data = await to_thread.run_sync(run)
        return await self.templates.TemplateResponse(request, "errors.html", {
            "sources": SOURCES,
            "day_ago": datetime.now(UTC) - timedelta(days=1),
            "retention_days": APP_ERROR_RETENTION.days,
            "refresh_seconds": FLUSH_INTERVAL_SECONDS,
            **data,
        })
