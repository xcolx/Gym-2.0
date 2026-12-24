import traceback
from pathlib import Path

from sqlalchemy.exc import DBAPIError, OperationalError
from starlette.types import Scope

APP_DIRECTORY = Path(__file__).resolve().parent.parent


def route_template(scope: Scope) -> str:
    """
    The template of the matched route, e.g. /v1/workouts/{workout_id}, "" if none matched. The route itself only knows
    its path within its router (/{workout_id}), FastAPI keeps the one with the prefixes next to it.
    """
    route = scope.get("fastapi", {}).get("effective_route_context") or scope.get("route")
    return getattr(route, "path_format", "")


def describe_database_error(error: BaseException) -> str:
    """
    What the logs need to find the cause of a database error, without the data of the user. The message of SQLAlchemy
    contains the SQL with its parameters and the one of Postgres the values of the row (its DETAIL, e.g. "Key
    (email)=(...) already exists"), so only the parts without values are taken over: the error classes, the SQLSTATE,
    the names of the constraint, table and column, and the first line of Postgres' message.
    """
    original = error.orig if isinstance(error, DBAPIError) else None
    if original is None:
        return type(error).__name__  # E.g. no free connection in the pool

    parts = [f"{type(error).__name__} ({type(original).__name__})"]
    sqlstate = getattr(original, "pgcode", None)
    diagnostics = getattr(original, "diag", None)
    if sqlstate:
        parts.append(f"sqlstate={sqlstate}")
        for label in ("constraint", "table", "column"):
            if name := getattr(diagnostics, f"{label}_name", None):
                parts.append(f"{label}={name}")
        # The messages of class 22 (data exceptions) quote the value: invalid input syntax for type integer: "..."
        message = None if sqlstate.startswith("22") else getattr(diagnostics, "message_primary", None)
    else:
        # Without an answer of Postgres it is about the connection, e.g. "connection refused". Other errors come from
        # converting the parameters and may quote them.
        message = str(original) if isinstance(error, OperationalError) else None
    if message:
        parts.append(f"message={' '.join(message.split())}")
    return " ".join(parts)


def app_traceback(error: BaseException) -> str:
    """The lines of the app the error went through, the innermost last, without the message of the error."""
    frames = [
        frame for frame in traceback.extract_tb(error.__traceback__)
        if Path(frame.filename).is_relative_to(APP_DIRECTORY)
    ]
    return "".join(traceback.format_list(frames)).rstrip()
