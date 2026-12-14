from fastapi import APIRouter, Request, status

from app.core import legal
from app.core.rate_limit import limiter
from app.schemas import LegalDocumentsResponse
from app.util.time import to_iso

router = APIRouter()


@router.get("", status_code=status.HTTP_200_OK, response_model=LegalDocumentsResponse)
@limiter.limit("120/minute")
def get_legal_documents(request: Request):
    """
    When the terms of use and the privacy policy were last updated, or 1970-01-01 while an update hasn't reached its
    hour yet (app/core/legal.py). The apps compare it with accepted_tos and accepted_privacy of GET /users/me and ask
    the user to accept the newer ones (PUT /users/me/legal-acceptance).
    """
    return LegalDocumentsResponse(
        tos_updated_at=to_iso(legal.in_effect(legal.TOS_UPDATED_AT)),
        privacy_updated_at=to_iso(legal.in_effect(legal.PRIVACY_UPDATED_AT))
    )
