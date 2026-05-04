import json
import traceback
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(prefix="/routes", tags=["routes"])

@router.get("/queue", response_model=List[schemas.RouteWithOrdersResponse])
def get_route_queue(
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    queued_routes = db.query(all_models.Route).filter(
        all_models.Route.company_id == current_user.company_id,
        all_models.Route.status.in_([
            all_models.RouteStatusEnum.pending,
            all_models.RouteStatusEnum.scheduled
        ])
    ).all()

    response_data = []
    for route in queued_routes:
        route_orders = db.query(all_models.Order).filter(
            all_models.Order.route_id == route.id
        ).all()
        
        sorted_orders = []
        order_sequence_list = []
        
        if route.order_sequence:
            if isinstance(route.order_sequence, str):
                try:
                    order_sequence_list = json.loads(route.order_sequence)
                except json.JSONDecodeError:
                    order_sequence_list = []
            else:
                order_sequence_list = route.order_sequence

            order_map = {order.id: order for order in route_orders}
            for order_id in order_sequence_list:
                order_id_int = int(order_id)
                if order_id_int in order_map:
                    sorted_orders.append(order_map[order_id_int])
        else:
            sorted_orders = route_orders

        response_data.append({
            "id": route.id,
            "driver_id": route.driver_id,
            "company_id": route.company_id,
            "status": route.status,
            "order_sequence": order_sequence_list,
            "created_at": route.created_at,
            "completed_at": getattr(route, 'completed_at', None),
            "orders": sorted_orders
        })

    return response_data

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
    
@router.get("/active-all", response_model=List[schemas.RouteWithOrdersResponse])
def get_all_active_routes(
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    active_routes = db.query(all_models.Route).filter(
        all_models.Route.company_id == current_user.company_id,
        all_models.Route.status.in_([
            all_models.RouteStatusEnum.pending,
            all_models.RouteStatusEnum.in_progress
        ])
    ).all()

    response_data = []
    for route in active_routes:
        route_orders = db.query(all_models.Order).filter(
            all_models.Order.route_id == route.id
        ).all()
        
        sorted_orders = []
        order_sequence_list = []
        
        if route.order_sequence:
            if isinstance(route.order_sequence, str):
                import json
                try:
                    order_sequence_list = json.loads(route.order_sequence)
                except json.JSONDecodeError:
                    order_sequence_list = []
            else:
                order_sequence_list = route.order_sequence

            order_map = {order.id: order for order in route_orders}
            for order_id in order_sequence_list:
                order_id_int = int(order_id)
                if order_id_int in order_map:
                    sorted_orders.append(order_map[order_id_int])
        else:
            sorted_orders = route_orders

        response_data.append({
            "id": route.id,
            "driver_id": route.driver_id,
            "company_id": route.company_id,
            "status": route.status,
            "order_sequence": order_sequence_list,
            "created_at": route.created_at,
            "completed_at": getattr(route, 'completed_at', None),
            "orders": sorted_orders
        })

    return response_data

@router.patch("/{route_id}/accept")
def accept_route(
    route_id: int,
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Not authorized")

    route = db.query(all_models.Route).filter(
        all_models.Route.id == route_id,
        all_models.Route.driver_id == current_user.id
    ).first()

    if not route:
        raise HTTPException(status_code=404, detail="Route not found")
        
    if route.status != all_models.RouteStatusEnum.pending:
        raise HTTPException(status_code=400, detail="Route is not in a pending state")

    try:
        route.status = all_models.RouteStatusEnum.in_progress
        
        driver = db.query(all_models.Worker).filter(all_models.Worker.id == current_user.id).first()
        driver.status = all_models.WorkerStatusEnum.working
        
        car = db.query(all_models.Car).filter(all_models.Car.driver_id == current_user.id).first()
        if car:
            car.status = all_models.CarStatusEnum.working

        # Synchronize corresponding orders
        db.query(all_models.Order).filter(
            all_models.Order.route_id == route.id
        ).update({"status": all_models.OrderStatusEnum.in_progress})

        db.commit()
        return {"message": "Route accepted. Status updated to working."}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database transaction failed: {str(e)}")
    
@router.get("/unassigned", response_model=List[schemas.OrderResponse])
def get_unassigned_orders(
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    return db.query(all_models.Order).filter(
        all_models.Order.company_id == current_user.company_id,
        all_models.Order.status == all_models.OrderStatusEnum.new
    ).all()

@router.delete("/{route_id}")
def delete_queued_route(
    route_id: int,
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    route = db.query(all_models.Route).filter(
        all_models.Route.id == route_id,
        all_models.Route.company_id == current_user.company_id
    ).first()

    if not route:
        raise HTTPException(status_code=404, detail="Route not found")

    if route.status not in [all_models.RouteStatusEnum.pending, all_models.RouteStatusEnum.scheduled]:
        raise HTTPException(status_code=400, detail="Cannot delete active or completed routes")

    try:
        db.query(all_models.Order).filter(all_models.Order.route_id == route.id).update({
            "status": all_models.OrderStatusEnum.new,
            "route_id": None,
            "driver_id": None
        })
        
        db.delete(route)
        db.commit()
        return {"message": "Route deleted. Orders reverted to new status."}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database transaction failed: {str(e)}")