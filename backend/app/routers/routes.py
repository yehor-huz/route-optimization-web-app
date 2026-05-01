from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(prefix="/routes", tags=["routes"])

@router.get("/my-active", response_model=schemas.RouteWithOrdersResponse)
def get_my_active_route(
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    active_route = db.query(all_models.Route).filter(
        all_models.Route.driver_id == current_user.id,
        all_models.Route.status == all_models.RouteStatusEnum.in_progress
    ).first()

    if not active_route:
        raise HTTPException(status_code=404, detail="No active route found")
    return active_route