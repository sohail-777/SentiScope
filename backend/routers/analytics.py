from typing import Optional

from fastapi import APIRouter, Depends

from db import Conn
from deps import current_user, get_db
from services import analytics_service

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview")
def overview(days: int = 30, product_id: Optional[str] = None, user=Depends(current_user), db: Conn = Depends(get_db)):
    return analytics_service.overview(db, user, days, product_id)
