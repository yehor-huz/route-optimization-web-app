from datetime import datetime
import traceback
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.algorithm.transportConfig import transportConfig
from app.algorithm.hybrid import HybridSolver
from app.algorithm.order import Order as AlgoOrder
from app.core.gmaps import build_distance_matrix, geocode_address
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(prefix="/orders", tags=["orders"])


def ensure_time_format(t_obj) -> str:
    if not t_obj:
        return "00:00:00"
    
    time_str = str(t_obj)
    parts = time_str.split(':')
    
    if len(parts) == 1:
        return f"{time_str}:00:00"
    if len(parts) == 2:
        return f"{time_str}:00"
    return f"{parts[0]}:{parts[1]}:{parts[2]}"


class OrderStatusUpdate(BaseModel):
    status: all_models.OrderStatusEnum


class DeliveryPayload(BaseModel):
    order_data: List[schemas.OrderBase]
    driver_ids: List[int]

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

@router.post("/process-delivery")
def process_delivery(
    payload: DeliveryPayload,
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if not payload.driver_ids:
        raise HTTPException(status_code=400, detail="Must select at least one driver")

    company = db.query(all_models.Company).filter(all_models.Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    drivers = db.query(all_models.Worker).filter(all_models.Worker.id.in_(payload.driver_ids)).all()
    valid_drivers = []
    driver_car_map = {}

    for driver in drivers:
        if driver.status != all_models.WorkerStatusEnum.free:
            raise HTTPException(status_code=400, detail=f"Driver {driver.id} is not free")
        
        car = db.query(all_models.Car).filter(all_models.Car.driver_id == driver.id).first()
        if not car or car.status != all_models.CarStatusEnum.available:
            raise HTTPException(status_code=400, detail=f"Car for driver {driver.id} is not available")
        
        valid_drivers.append(driver)
        driver_car_map[driver.id] = car

    if not valid_drivers:
        raise HTTPException(status_code=400, detail="No vehicles available")

    try:
        for index, data in enumerate(payload.order_data):
            lat, lng = geocode_address(data.address)
            
            if not lat or not lng:
                raise HTTPException(status_code=400, detail=f"Unresolvable address coordinates: {data.address}")

            new_order = all_models.Order(
                address=data.address,
                description=data.description,
                start_time=data.start_time,
                end_time=data.end_time,
                latitude=lat,
                longitude=lng,
                status=all_models.OrderStatusEnum.new,
                company_id=current_user.company_id,
                worker_created_id=current_user.id
            )
            db.add(new_order)
        
        db.flush()

        pending_orders = db.query(all_models.Order).filter(
            all_models.Order.company_id == company.id,
            all_models.Order.status == all_models.OrderStatusEnum.new
        ).all()

        if not pending_orders:
            raise HTTPException(status_code=400, detail="No orders available for routing.")

        transport_configs = [
            transportConfig(capacity=driver_car_map[d.id].max_weight, reload_time=30)
            for d in valid_drivers
        ]

        algo_orders = []
        depot_coords = (company.latitude, company.longitude)
        
        if not depot_coords[0] or not depot_coords[1]:
            raise HTTPException(status_code=400, detail="Company depot coordinates are undefined.")

        depot = AlgoOrder(
            x=depot_coords[0],
            y=depot_coords[1],
            timeWindowStart=ensure_time_format(company.work_day_start),
            timeWindowEnd=ensure_time_format(company.work_day_end),
            db_id=0
        )
        algo_orders.append(depot)
        
        for db_order in pending_orders:
            if not db_order.latitude or not db_order.longitude:
                raise HTTPException(status_code=400, detail=f"Order {db_order.id} is missing coordinates.")
                
            algo_order = AlgoOrder(
                x=db_order.latitude,
                y=db_order.longitude,
                timeWindowStart=ensure_time_format(db_order.start_time),
                timeWindowEnd=ensure_time_format(db_order.end_time),
                db_id=db_order.id
            )
            algo_orders.append(algo_order)

        #current_time_str = datetime.now().strftime("%H:%M:%S")
        current_time_str = "09:00:00"
        
        solver = HybridSolver(
            workStartTime=ensure_time_format(company.work_day_start), 
            workEndTime=ensure_time_format(company.work_day_end), 
            orderList=algo_orders, 
            transportConfigList=transport_configs
        )
        
        best_routes, best_fitness, _ = solver.run(
            currentTimeForHybrid=current_time_str 
        )

        assigned_order_count = 0
        routes_created = 0

        for route_idx, route_nodes in enumerate(best_routes):
            if route_idx >= len(valid_drivers): 
                break
                
            driver = valid_drivers[route_idx]
            
            existing_queue_count = db.query(all_models.Route).filter(
                all_models.Route.driver_id == driver.id,
                all_models.Route.status.in_([
                    all_models.RouteStatusEnum.in_progress,
                    all_models.RouteStatusEnum.pending,
                    all_models.RouteStatusEnum.scheduled
                ])
            ).count()
            
            sub_routes = []
            current_sequence = []
            for node_index in route_nodes:
                if node_index == 0:
                    if current_sequence:
                        sub_routes.append(current_sequence)
                        current_sequence = []
                else:
                    current_sequence.append(node_index)
            if current_sequence:
                sub_routes.append(current_sequence)

            for sub_idx, sub_route in enumerate(sub_routes):
                sequence_of_ids = []
                orders_in_this_route = []
                
                for node_index in sub_route:
                    db_order_id = algo_orders[node_index].id
                    sequence_of_ids.append(db_order_id)
                    
                    db_order = next((o for o in pending_orders if o.id == db_order_id), None)
                    if db_order:
                        orders_in_this_route.append(db_order)

                if not sequence_of_ids:
                    continue

                if existing_queue_count > 0:
                    route_status = all_models.RouteStatusEnum.scheduled
                else:
                    route_status = all_models.RouteStatusEnum.pending if sub_idx == 0 else all_models.RouteStatusEnum.scheduled
                
                new_route = all_models.Route(
                    driver_id=driver.id,
                    company_id=company.id,
                    status=route_status,
                    order_sequence=sequence_of_ids
                )
                db.add(new_route)
                db.flush()
                
                for order in orders_in_this_route:
                    order.route_id = new_route.id
                    order.driver_id = driver.id
                    order.status = all_models.OrderStatusEnum.assigned
                    
                routes_created += 1
                assigned_order_count += len(orders_in_this_route)

        db.commit()
        
        return {
            "message": f"Successfully optimized. {assigned_order_count} orders assigned across {routes_created} scheduled routes.",
            "routes_created": routes_created,
            "assigned_orders": assigned_order_count
        }

    except Exception as e:
        db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Transaction failed, rollback executed. Error: {str(e)}")


@router.get("/my", response_model=List[schemas.OrderResponse])
def get_my_orders(db: Session = Depends(get_db), current_user: all_models.Worker = Depends(get_current_user)):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    return db.query(all_models.Order).filter(all_models.Order.driver_id == current_user.id).all()

@router.patch("/{order_id}/status")
def update_order_status(
    order_id: int, 
    status_update: OrderStatusUpdate,
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Not authorized")

    try:
        order = db.query(all_models.Order).filter(all_models.Order.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")
        
        is_authorized = order.driver_id == current_user.id
        if not is_authorized and order.route_id:
            route = db.query(all_models.Route).filter(all_models.Route.id == order.route_id).first()
            if route and route.driver_id == current_user.id:
                is_authorized = True

        if not is_authorized:
            raise HTTPException(status_code=403, detail="Not authorized for this order")

        # Assign status and force state synchronization with the database
        order.status = status_update.status
        db.flush() 

        driver = db.query(all_models.Worker).filter(all_models.Worker.id == current_user.id).first()
        car = db.query(all_models.Car).filter(all_models.Car.driver_id == current_user.id).first()

        if status_update.status == all_models.OrderStatusEnum.in_progress:
            driver.status = all_models.WorkerStatusEnum.working
            if car:
                car.status = all_models.CarStatusEnum.working
                
        elif status_update.status in [all_models.OrderStatusEnum.delivered, all_models.OrderStatusEnum.canceled]:
            # Explicitly exclude the current order ID from the remaining active count
            active_orders = db.query(all_models.Order).filter(
                all_models.Order.route_id == order.route_id,
                all_models.Order.id != order.id, 
                all_models.Order.status.in_([
                    all_models.OrderStatusEnum.new, 
                    all_models.OrderStatusEnum.assigned,
                    all_models.OrderStatusEnum.in_progress
                ])
            ).count()
            
            if active_orders == 0 and order.route_id:
                current_route = db.query(all_models.Route).filter(all_models.Route.id == order.route_id).first()
                if current_route:
                    current_route.status = all_models.RouteStatusEnum.completed
                    current_route.completed_at = datetime.now()

                next_route = db.query(all_models.Route).filter(
                    all_models.Route.driver_id == driver.id,
                    all_models.Route.status == all_models.RouteStatusEnum.scheduled
                ).order_by(all_models.Route.id.asc()).first()

                if next_route:
                    next_route.status = all_models.RouteStatusEnum.pending
                else:
                    driver.status = all_models.WorkerStatusEnum.free
                    if car:
                        car.status = all_models.CarStatusEnum.available

        db.commit()
        return {"message": "Order status updated"}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Transaction failed: {str(e)}")


@router.get("/my-active")
def get_my_active_route(
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Not authorized")

    active_route = db.query(all_models.Route).filter(
        all_models.Route.driver_id == current_user.id,
        all_models.Route.status.in_([
            all_models.RouteStatusEnum.pending, 
            all_models.RouteStatusEnum.in_progress
        ])
    ).first()

    if not active_route:
        raise HTTPException(status_code=404, detail="No active route assigned")

    route_orders = db.query(all_models.Order).filter(
        all_models.Order.route_id == active_route.id
    ).all()

    order_map = {order.id: order for order in route_orders}
    sorted_orders = []
    
    if active_route.order_sequence:
        for order_id in active_route.order_sequence:
            if order_id in order_map:
                sorted_orders.append(order_map[order_id])
    else:
        sorted_orders = route_orders 

    return {
        "route_id": active_route.id,
        "status": active_route.status,
        "orders": sorted_orders
    }

@router.delete("/{order_id}")
def delete_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    order = db.query(all_models.Order).filter(
        all_models.Order.id == order_id,
        all_models.Order.company_id == current_user.company_id,
        all_models.Order.status == all_models.OrderStatusEnum.new
    ).first()

    if not order:
        raise HTTPException(status_code=404, detail="Order not found or not in 'new' status")

    try:
        db.delete(order)
        db.commit()
        return {"message": "Order deleted"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database transaction failed: {str(e)}")