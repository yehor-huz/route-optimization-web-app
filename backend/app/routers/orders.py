from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(prefix="/orders", tags=["orders"])

# --- ДЛЯ МЕНЕДЖЕРА: Створення доставки (саме цей код був відсутній) ---
@router.post("/batch")
def create_order_batch(
    order_data: List[schemas.OrderBase], 
    driver_ids: List[int], 
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Тільки менеджер може створювати замовлення")
    
    if not driver_ids:
        raise HTTPException(status_code=400, detail="Необхідно обрати хоча б одного водія")

    created_orders = []
    # Рівномірний розподіл (Round-robin)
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
    return {"message": f"Створено та розподілено {len(created_orders)} замовлень"}


# --- ДЛЯ ВОДІЯ: Отримання моїх замовлень ---
@router.get("/my", response_model=List[schemas.OrderResponse])
def get_my_orders(db: Session = Depends(get_db), current_user: all_models.Worker = Depends(get_current_user)):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Доступ лише для водіїв")
    
    # Показуємо замовлення водія (крім виконаних/скасованих, якщо треба історію - прибрати фільтр)
    orders = db.query(all_models.Order).filter(
        all_models.Order.driver_id == current_user.id
    ).all()
    
    return orders


# --- ДЛЯ ВОДІЯ: Виконання замовлення ---
@router.patch("/{order_id}/complete")
def complete_order(
    order_id: int, 
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.driver:
        raise HTTPException(status_code=403, detail="Тільки водій може виконувати замовлення")

    order = db.query(all_models.Order).filter(all_models.Order.id == order_id).first()
    
    if not order:
        raise HTTPException(status_code=404, detail="Замовлення не знайдено")
    
    if order.driver_id != current_user.id:
        raise HTTPException(status_code=403, detail="Це не ваше замовлення")

    order.status = all_models.OrderStatusEnum.delivered
    db.commit()
    
    return {"message": "Замовлення успішно виконано"}