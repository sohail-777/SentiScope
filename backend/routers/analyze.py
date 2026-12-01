from typing import Optional

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile

import model_service
import schemas
from db import Conn
from deps import client_ip, current_user, get_db, get_settings
from security import ApiError, clean_review_text
from services import analysis_service

router = APIRouter(prefix="/api", tags=["analysis"])


@router.post("/public/analyze")
def public_analyze(body: schemas.PublicReviewIn, request: Request):
    """Unauthenticated try-it endpoint for the landing page. Nothing is stored."""
    request.app.state.limiter.hit(f"public:{client_ip(request)}", 30, 60)
    text = clean_review_text(body.review, 1000)
    return {"result": {"text": text, **model_service.analyze(text)}}


@router.post("/analyze", status_code=201)
def analyze_single(body: schemas.ReviewIn, user=Depends(current_user), db: Conn = Depends(get_db), settings=Depends(get_settings)):
    return {"result": analysis_service.analyze_one(db, user, settings, body.review, body.product_id)}


@router.post("/analyze/batch", status_code=201)
def analyze_batch(body: schemas.BatchIn, user=Depends(current_user), db: Conn = Depends(get_db), settings=Depends(get_settings)):
    return analysis_service.analyze_batch(db, user, settings, body.reviews, body.product_id)


@router.post("/analyze/upload", status_code=201)
def analyze_upload(
    file: UploadFile = File(...),
    column: Optional[str] = Form(None),
    product_id: Optional[str] = Form(None),
    user=Depends(current_user),
    db: Conn = Depends(get_db),
    settings=Depends(get_settings),
):
    raw = file.file.read(settings.MAX_UPLOAD_BYTES + 1)
    if len(raw) > settings.MAX_UPLOAD_BYTES:
        raise ApiError("File is larger than 2 MB", 413)
    return analysis_service.analyze_upload(db, user, settings, file.filename, raw, column, product_id)
