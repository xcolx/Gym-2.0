from starlette.types import Scope


def route_template(scope: Scope) -> str:
    """
    The template of the matched route, e.g. /v1/workouts/{workout_id}, "" if none matched. The route itself only knows
    its path within its router (/{workout_id}), FastAPI keeps the one with the prefixes next to it.
    """
    route = scope.get("fastapi", {}).get("effective_route_context") or scope.get("route")
    return getattr(route, "path_format", "")
