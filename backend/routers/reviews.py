from typing import Optional

from fastapi import APIRouter, Depends, Query, Response

import schemas
from db import Conn
from deps import current_user, get_db
from services import review_service as svc

router = APIRouter(prefix="/api/reviews", tags=["reviews"])


@router.get("")
def list_reviews(
    sentiment: Optional[str] = None,
    product_id: Optional[str] = None,
    q: Optional[str] = None,
    sort: str = "newest",
    page: int = Query(1),
    per_page: int = Query(10),
    user=Depends(current_user),
    db: Conn = Depends(get_db),
):
    return svc.list_reviews(db, user, sentiment, product_id, q, sort, page, per_page)


@router.get("/export")
def export_csv(sentiment: Optional[str] = None, product_id: Optional[str] = None, q: Optional[str] = None,
               user=Depends(current_user), db: Conn = Depends(get_db)):
    return Response(svc.export_csv(db, user, sentiment, product_id, q), media_type="text/csv",
                    headers={"Content-Disposition": "attachment; filename=reviews_export.csv"})


@router.post("/bulk-delete")
def bulk_delete(body: schemas.BulkDeleteIn, user=Depends(current_user), db: Conn = Depends(get_db)):
    return {"deleted": svc.bulk_delete(db, user, body.ids)}


@router.get("/{rid}")
def get_review(rid: int, user=Depends(current_user), db: Conn = Depends(get_db)):
    return {"review": svc.review_dict(svc.get_owned(db, user, rid))}


@router.patch("/{rid}")
def move_review(rid: int, body: schemas.MoveReviewIn, user=Depends(current_user), db: Conn = Depends(get_db)):
    return {"review": svc.review_dict(svc.move_review(db, user, rid, body.product_id))}


@router.delete("/{rid}")
def delete_review(rid: int, user=Depends(current_user), db: Conn = Depends(get_db)):
    svc.delete_review(db, user, rid)
    return {"message": "Review deleted"}
