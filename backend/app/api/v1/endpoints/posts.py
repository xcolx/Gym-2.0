from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy.orm import Session

from app.core.deps import DbSession, get_current_user
from app.core.rate_limit import limiter
from app.schemas import CommentResponse, CreateCommentRequest, PostListResponse
from app.services import post_service

router = APIRouter()


@router.get("", status_code=status.HTTP_200_OK, response_model=PostListResponse)
@limiter.limit("60/minute")
def get_posts(
    request: Request,
    by: Annotated[Literal["friends", "me"], Query(description="Whose posts: the friends' or the current user's own")] = "friends",
    cursor: Annotated[str | None, Query(max_length=64, description="next_cursor of the previous page, none for the newest posts")] = None,
    limit: Annotated[int, Query(ge=1, le=50, description="The most posts to return")] = 20,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    The posted workouts of the current user's friends or of the current user, the newest workout first. A workout is
    posted and taken back with post of POST /workouts and PATCH /workouts/{id}.
    """
    return post_service.get_posts(db, user, by == "me", cursor, limit)


@router.put("/{workout_id}/congrats", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("120/minute")
def congratulate(
    request: Request,
    workout_id: int,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    Congratulates on a post. Nothing changes if the current user already did.
    """
    post_service.congratulate(db, user, workout_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{workout_id}/congrats", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("120/minute")
def take_back_congrats(
    request: Request,
    workout_id: int,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    post_service.take_back_congrats(db, user, workout_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{workout_id}/comments", status_code=status.HTTP_200_OK, response_model=list[CommentResponse])
@limiter.limit("60/minute")
def get_comments(
    request: Request,
    workout_id: int,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    The comments on a post, oldest first. The ones of users who blocked the current user or are blocked are left out.
    """
    return post_service.get_comments(db, user, workout_id)


@router.post("/{workout_id}/comments", status_code=status.HTTP_201_CREATED, response_model=CommentResponse)
@limiter.limit("30/minute")
def create_comment(
    request: Request,
    workout_id: int,
    payload: CreateCommentRequest,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    return post_service.create_comment(db, user, workout_id, payload)


@router.delete("/{workout_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("60/minute")
def delete_comment(
    request: Request,
    workout_id: int,
    comment_id: int,
    db: Session = DbSession,
    user = Depends(get_current_user)
):
    """
    Deletes a comment of the current user or a comment on one of the current user's posts (404 for any other).
    """
    post_service.delete_comment(db, user, workout_id, comment_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
