import json
import traceback
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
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
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Not authorized")

    try:
        active_route = db.query(all_models.Route).filter(
            all_models.Route.driver_id == current_user.id,
            all_models.Route.status.in_([
                all_models.RouteStatusEnum.pending,
                all_models.RouteStatusEnum.in_progress
            ])
        ).first()

        if not active_route:
            raise HTTPException(status_code=404, detail="No active route found")

        route_orders = db.query(all_models.Order).filter(
            all_models.Order.route_id == active_route.id
        ).all()

        sorted_orders = []
        order_sequence_list = []

        if active_route.order_sequence:
            if isinstance(active_route.order_sequence, str):
                try:
                    order_sequence_list = json.loads(active_route.order_sequence)
                except json.JSONDecodeError:
                    order_sequence_list = []
            else:
                order_sequence_list = active_route.order_sequence

            order_map = {order.id: order for order in route_orders}
            
            for order_id in order_sequence_list:
                order_id_int = int(order_id)
                if order_id_int in order_map:
                    sorted_orders.append(order_map[order_id_int])
        else:
            sorted_orders = route_orders

        return {
            "id": active_route.id,
            "driver_id": active_route.driver_id,
            "company_id": active_route.company_id,
            "status": active_route.status,
            "order_sequence": order_sequence_list,
            "created_at": active_route.created_at,
            "completed_at": getattr(active_route, 'completed_at', None),
            "orders": sorted_orders
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Data processing error: {str(e)}")