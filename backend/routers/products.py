from fastapi import APIRouter, Depends

import schemas
from db import Conn
from deps import current_user, get_db
from services import product_service as svc

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("")
def list_products(user=Depends(current_user), db: Conn = Depends(get_db)):
    return svc.list_products(db, user)


@router.post("", status_code=201)
def create_product(body: schemas.ProductIn, user=Depends(current_user), db: Conn = Depends(get_db)):
    return {"product": svc.create_product(db, user, body.name, body.category, body.description)}


@router.get("/{pid}")
def get_product(pid: int, user=Depends(current_user), db: Conn = Depends(get_db)):
    return svc.get_product(db, user, pid)


@router.put("/{pid}")
def update_product(pid: int, body: schemas.ProductIn, user=Depends(current_user), db: Conn = Depends(get_db)):
    return {"product": svc.update_product(db, user, pid, body.name, body.category, body.description)}


@router.delete("/{pid}")
def delete_product(pid: int, user=Depends(current_user), db: Conn = Depends(get_db)):
    svc.delete_product(db, user, pid)
    return {"message": "Product deleted"}
