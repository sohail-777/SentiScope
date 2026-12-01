"""Pydantic request models. They check JSON *shape*; business rules live in services/."""
from typing import Any, List, Optional, Union

from pydantic import BaseModel, ConfigDict


class Body(BaseModel):
    model_config = ConfigDict(extra="ignore")


class RegisterIn(Body):
    username: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None


class LoginIn(Body):
    username: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None


class ProfileIn(Body):
    username: Optional[str] = None
    email: Optional[str] = None


class ChangePasswordIn(Body):
    current_password: Optional[str] = None
    new_password: Optional[str] = None


class DeleteAccountIn(Body):
    password: Optional[str] = None


class PublicReviewIn(Body):
    review: Optional[str] = None


class ReviewIn(Body):
    review: Optional[str] = None
    product_id: Union[int, str, None] = None


class BatchIn(Body):
    reviews: Optional[List[Any]] = None
    product_id: Union[int, str, None] = None


class ProductIn(Body):
    name: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None


class MoveReviewIn(Body):
    product_id: Optional[int] = None


class BulkDeleteIn(Body):
    ids: Optional[List[Any]] = None


class AdminUserPatch(Body):
    role: Optional[str] = None
    is_active: Optional[bool] = None
