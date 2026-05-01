from datetime import datetime
import traceback

from app.algorithm.transportConfig import transportConfig
from app.algorithm.hybrid import HybridSolver
from app.algorithm.order import Order as AlgoOrder
from app.core.gmaps import build_distance_matrix
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(prefix="/orders", tags=["orders"])

def ensure_time_format(t_obj) -> str:
    """Forces any time input into a strict 'HH:MM:SS' string format."""
    if not t_obj:
        return "00:00:00"
    
    time_str = str(t_obj)
    parts = time_str.split(':')
    
    if len(parts) == 1:
        return f"{time_str}:00:00"
    elif len(parts) == 2:
        return f"{time_str}:00"
    else:
        # If it somehow has 3 or more parts, just take the first 3
        return f"{parts[0]}:{parts[1]}:{parts[2]}"
class OrderStatusUpdate(BaseModel):
    status: all_models.OrderStatusEnum

@router.post("/batch")
def create_order_batch(
    order_data: List[schemas.OrderBase], 
    driver_ids: List[int], 
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    if not driver_ids:
        raise HTTPException(status_code=400, detail="Must select at least one driver")

    drivers = db.query(all_models.Worker).filter(all_models.Worker.id.in_(driver_ids)).all()
    for driver in drivers:
        if driver.status != all_models.WorkerStatusEnum.free:
            raise HTTPException(status_code=400, detail=f"Driver {driver.id} is not free")
        
        car = db.query(all_models.Car).filter(all_models.Car.driver_id == driver.id).first()
        if not car or car.status != all_models.CarStatusEnum.available:
            raise HTTPException(status_code=400, detail=f"Car for driver {driver.id} is not available")

    created_orders = []
    for index, data in enumerate(order_data):
        driver_id = driver_ids[index % len(driver_ids)]
        
        new_order = all_models.Order(
            address=data.address,
            description=data.description,
            start_time=data.start_time,
            end_time=data.end_time,
            status=all_models.OrderStatusEnum.new,
            company_id=current_user.company_id,
            worker_created_id=current_user.id,
            driver_id=driver_id
        )
        db.add(new_order)
        created_orders.append(new_order)
    
    db.commit()
    return {"message": f"Created and distributed {len(created_orders)} orders"}

@router.post("/dispatch")
def dispatch_dynamic_routes(
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    # 1. Verify User is a Manager and get Company Data
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Only managers can dispatch routes.")
        
    company = db.query(all_models.Company).filter(all_models.Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found.")

    # 2. Fetch Available Resources (Drivers and Cars)
    available_drivers = db.query(all_models.Worker).filter(
        all_models.Worker.company_id == company.id,
        all_models.Worker.position == all_models.PositionEnum.driver,
        all_models.Worker.status == all_models.WorkerStatusEnum.free
    ).all()

    if not available_drivers:
        raise HTTPException(status_code=400, detail="No free drivers available for dispatch.")

    driver_ids = [d.id for d in available_drivers]
    available_cars = db.query(all_models.Car).filter(
        all_models.Car.driver_id.in_(driver_ids),
        all_models.Car.status == all_models.CarStatusEnum.available
    ).all()

    driver_car_map = {car.driver_id: car for car in available_cars}
    
    valid_drivers = [d for d in available_drivers if d.id in driver_car_map]
    if not valid_drivers:
        raise HTTPException(status_code=400, detail="Drivers are free, but no vehicles are available.")

    # 3. Fetch Pending Orders
    pending_orders = db.query(all_models.Order).filter(
        all_models.Order.company_id == company.id,
        all_models.Order.status == all_models.OrderStatusEnum.new
    ).all()

    if not pending_orders:
        raise HTTPException(status_code=400, detail="No new orders to dispatch.")

    # 4. Prepare Data for the Algorithm (FIXED INSTANTIATION)
    transport_configs = [
        transportConfig(capacity=driver_car_map[d.id].max_weight, reload_time=30)
        for d in valid_drivers
    ]

    algo_orders = []
    
    # Depot (Index 0)
    depot_coords = (company.latitude, company.longitude) if company.latitude else (50.4501, 30.5234)
    depot = AlgoOrder(
        x=depot_coords[0],
        y=depot_coords[1],
        timeWindowStart=ensure_time_format(company.work_day_start), # <-- FIX 1
        timeWindowEnd=ensure_time_format(company.work_day_end),     # <-- FIX 2
        db_id=0
    )
    algo_orders.append(depot)
    
    # Client Orders
    for db_order in pending_orders:
        coords = (db_order.latitude, db_order.longitude) if db_order.latitude and db_order.longitude else (50.4501, 30.5234)
        
        algo_order = AlgoOrder(
            x=coords[0],
            y=coords[1],
            timeWindowStart=ensure_time_format(db_order.start_time), # <-- FIX 3
            timeWindowEnd=ensure_time_format(db_order.end_time),     # <-- FIX 4
            db_id=db_order.id
        )
        algo_orders.append(algo_order)

    # 5. Initialize and Run Solver
    try:
        from datetime import datetime
        current_time_str = datetime.now().strftime("%H:%M:%S") # <-- Strict 3-part time
        
        solver = HybridSolver(
            workStartTime=ensure_time_format(company.work_day_start), 
            workEndTime=ensure_time_format(company.work_day_end), 
            orderList=algo_orders, 
            transportConfigList=transport_configs
        )
        
        best_routes, best_fitness, _ = solver.run(
            currentTimeForHybrid=current_time_str 
        )
        
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Algorithm routing failed: {str(e)}")

    # 6. Parse Results and Create the Route Entities
    assigned_order_count = 0
    routes_created = 0

    for route_idx, route_nodes in enumerate(best_routes):
        if route_idx >= len(valid_drivers): 
            break
            
        driver = valid_drivers[route_idx]
        sequence_of_ids = []
        orders_in_this_route = []
        
        for node_index in route_nodes:
            if node_index == 0: 
                continue
            
            db_order_id = algo_orders[node_index].id
            sequence_of_ids.append(db_order_id)
            
            db_order = next((o for o in pending_orders if o.id == db_order_id), None)
            if db_order:
                orders_in_this_route.append(db_order)

        if sequence_of_ids:
            new_route = all_models.Route(
                driver_id=driver.id,
                company_id=company.id,
                status=all_models.RouteStatusEnum.pending,
                order_sequence=sequence_of_ids
            )
            db.add(new_route)
            db.flush()
            
            for order in orders_in_this_route:
                order.route_id = new_route.id
                order.status = all_models.OrderStatusEnum.in_progress
                
            routes_created += 1
            assigned_order_count += len(orders_in_this_route)

    db.commit()

    return {
        "message": f"Successfully calculated routes. {assigned_order_count} orders assigned across {routes_created} drivers.",
        "routes_created": routes_created,
        "assigned_orders": assigned_order_count,
        "unassigned_orders": len(pending_orders) - assigned_order_count
    }


@router.get("/my", response_model=List[schemas.OrderResponse])
def get_my_orders(db: Session = Depends(get_db), current_user: all_models.Worker = Depends(get_current_user)):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    orders = db.query(all_models.Order).filter(
        all_models.Order.driver_id == current_user.id
    ).all()
    
    return orders

@router.patch("/{order_id}/status")
def update_order_status(
    order_id: int, 
    status_update: OrderStatusUpdate,
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Not authorized")

    order = db.query(all_models.Order).filter(all_models.Order.id == order_id).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    if order.driver_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized for this order")

    order.status = status_update.status

    driver = db.query(all_models.Worker).filter(all_models.Worker.id == current_user.id).first()
    car = db.query(all_models.Car).filter(all_models.Car.driver_id == current_user.id).first()

    if status_update.status == all_models.OrderStatusEnum.in_progress:
        driver.status = all_models.WorkerStatusEnum.working
        if car:
            car.status = all_models.CarStatusEnum.working
            
    elif status_update.status in [all_models.OrderStatusEnum.delivered, all_models.OrderStatusEnum.canceled]:
        active_orders = db.query(all_models.Order).filter(
            all_models.Order.driver_id == current_user.id,
            all_models.Order.status.in_([
                all_models.OrderStatusEnum.new, 
                all_models.OrderStatusEnum.in_progress
            ])
        ).count()
        
        if active_orders == 0:
            driver.status = all_models.WorkerStatusEnum.free
            if car:
                car.status = all_models.CarStatusEnum.available

    db.commit()
    
    return {"message": "Order status updated"}

@router.get("/my-active")
def get_my_active_route(
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    # 1. Verify User is a Driver
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Only drivers can request their active route.")

    # 2. Find the active route for this specific driver
    # Assuming your Route model uses something like 'pending' or 'in_progress'
    active_route = db.query(all_models.Route).filter(
        all_models.Route.driver_id == current_user.id,
        all_models.Route.status.in_([
            all_models.RouteStatusEnum.pending, 
            all_models.RouteStatusEnum.in_progress
        ])
    ).first()

    # If the driver has no route right now, 404 is the correct response!
    if not active_route:
        raise HTTPException(status_code=404, detail="No active route assigned.")

    # 3. Fetch all orders tied to this route
    route_orders = db.query(all_models.Order).filter(
        all_models.Order.route_id == active_route.id
    ).all()

    # 4. CRITICAL STEP: Sort the orders to match the Algorithm's sequence!
    # The database usually returns rows in random order. If we don't sort them 
    # using the JSON array we saved earlier, the driver's map will be completely scrambled.
    order_map = {order.id: order for order in route_orders}
    sorted_orders = []
    
    # active_route.order_sequence looks like [105, 102, 108]
    if active_route.order_sequence:
        for order_id in active_route.order_sequence:
            if order_id in order_map:
                sorted_orders.append(order_map[order_id])
    else:
        # Fallback just in case sequence wasn't saved properly
        sorted_orders = route_orders 

    return {
        "route_id": active_route.id,
        "status": active_route.status,
        "orders": sorted_orders
    }