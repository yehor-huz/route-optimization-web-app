from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(prefix="/orders", tags=["orders"])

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