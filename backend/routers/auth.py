from fastapi import APIRouter, Depends, Request

import schemas
from db import Conn
from deps import client_ip, current_user, get_db, get_settings
from security import create_token, public_user
from services import auth_service

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _session(user, settings):
    return {"token": create_token(user, settings.SECRET_KEY, settings.JWT_EXPIRES_HOURS), "user": public_user(user)}


@router.post("/register", status_code=201)
def register(body: schemas.RegisterIn, request: Request, db: Conn = Depends(get_db), settings=Depends(get_settings)):
    request.app.state.limiter.hit(f"register:{client_ip(request)}", 10, 3600)
    return _session(auth_service.register(db, body.username, body.email, body.password), settings)


@router.post("/login")
def login(body: schemas.LoginIn, request: Request, db: Conn = Depends(get_db), settings=Depends(get_settings)):
    ident = body.username or body.email or ""
    request.app.state.limiter.hit(f"login:{client_ip(request)}:{ident.strip().lower()}", 8, 300)
    return _session(auth_service.login(db, ident, body.password), settings)


@router.get("/me")
def me(user=Depends(current_user)):
    return {"user": public_user(user)}


@router.put("/me")
def update_me(body: schemas.ProfileIn, user=Depends(current_user), db: Conn = Depends(get_db)):
    return {"user": public_user(auth_service.update_profile(db, user, body.username, body.email))}


@router.post("/change-password")
def change_password(body: schemas.ChangePasswordIn, user=Depends(current_user), db: Conn = Depends(get_db)):
    auth_service.change_password(db, user, body.current_password, body.new_password)
    return {"message": "Password updated"}


@router.delete("/me")
def delete_me(body: schemas.DeleteAccountIn, user=Depends(current_user), db: Conn = Depends(get_db)):
    auth_service.delete_account(db, user, body.password)
    return {"message": "Account deleted"}
