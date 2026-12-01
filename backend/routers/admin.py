from typing import Optional

from fastapi import APIRouter, Depends

import schemas
from db import Conn
from deps import admin_user, get_db
from services import admin_service as svc

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/stats")
def stats(_=Depends(admin_user), db: Conn = Depends(get_db)):
    return svc.stats(db)


@router.get("/users")
def users(q: Optional[str] = None, page: int = 1, per_page: int = 10, _=Depends(admin_user), db: Conn = Depends(get_db)):
    return svc.list_users(db, q, page, per_page)


@router.patch("/users/{uid}")
def update_user(uid: int, body: schemas.AdminUserPatch, admin=Depends(admin_user), db: Conn = Depends(get_db)):
    return {"user": svc.update_user(db, admin, uid, body.model_dump(exclude_unset=True))}


@router.delete("/users/{uid}")
def delete_user(uid: int, admin=Depends(admin_user), db: Conn = Depends(get_db)):
    svc.delete_user(db, admin, uid)
    return {"message": "User deleted"}
