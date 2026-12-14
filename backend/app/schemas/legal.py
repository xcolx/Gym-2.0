from pydantic import BaseModel, Field


class LegalDocumentsResponse(BaseModel):
    tos_updated_at: str = Field(
        ...,
        description="Date and time the terms of use were last updated in ISO 8601 format, 1970-01-01 until that time is reached.",
        examples=["2026-11-17T00:00:00+00:00"]
    )
    privacy_updated_at: str = Field(
        ...,
        description="Date and time the privacy policy was last updated in ISO 8601 format, 1970-01-01 until that time is reached.",
        examples=["2026-12-11T00:00:00+00:00"]
    )


class LegalAcceptanceRequest(BaseModel):
    accepted_tos: bool = Field(
        False,
        description="Whether the user accepts the current terms of use. False leaves the stored acceptance as it is.",
        examples=[True]
    )
    accepted_privacy: bool = Field(
        False,
        description="Whether the user accepts the current privacy policy. False leaves the stored acceptance as it is.",
        examples=[True]
    )
