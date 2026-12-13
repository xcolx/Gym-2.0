from fastapi import APIRouter, Request, status

from app.core.config import settings
from app.core.rate_limit import limiter
from app.schemas import VapidPublicKeyResponse

router = APIRouter()


@router.get("/vapid-public-key", status_code=status.HTTP_200_OK, response_model=VapidPublicKeyResponse)
@limiter.limit("120/minute")
def get_vapid_public_key(request: Request):
    """
    The key the web app subscribes with (pushManager.subscribe({applicationServerKey})) before it registers the
    subscription with PUT /users/me/push-subscription.
    """
    return VapidPublicKeyResponse(public_key=settings.VAPID_PUBLIC_KEY)
