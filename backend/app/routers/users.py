from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.routers.auth import get_current_user
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.core.security import get_password_hash
from app.routers.auth import get_current_user # Переконайся, що get_current_user експортується з auth.py

router = APIRouter(
    prefix="/workers",
    tags=["workers"]
)

# Отримати список всіх працівників (тільки для менеджерів)
@router.get("/", response_model=List[schemas.UserResponse])
def read_workers(skip: int = 0, limit: int = 100, db: Session = Depends(get_db), current_user: all_models.Worker = Depends(get_current_user)):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    workers = db.query(all_models.Worker).offset(skip).limit(limit).all()
    return workers

# Створити нового працівника (тільки для менеджерів)
@router.post("/", response_model=schemas.UserResponse)
def create_worker(worker: schemas.WorkerCreate, db: Session = Depends(get_db), current_user: all_models.Worker = Depends(get_current_user)):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    db_user = db.query(all_models.Worker).filter(all_models.Worker.username == worker.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")

    hashed_password = get_password_hash(worker.password)
    
    db_worker = all_models.Worker(
        username=worker.username,
        hashed_password=hashed_password,
        full_name=worker.full_name,
        position=worker.position,
        company_id=worker.company_id,
        start_time=worker.start_time, 
        end_time=worker.end_time      
    )
    db.add(db_worker)
    db.commit()
    db.refresh(db_worker)

    if worker.car_id:
        car = db.query(all_models.Car).filter(all_models.Car.id == worker.car_id).first()
        if car:
            car.driver_id = db_worker.id
            db.commit()
            db.refresh(db_worker)

    return db_worker

@router.put("/{worker_id}", response_model=schemas.UserResponse)
def update_worker(worker_id: int, worker_update: schemas.WorkerUpdate, db: Session = Depends(get_db), current_user: all_models.Worker = Depends(get_current_user)):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    db_worker = db.query(all_models.Worker).filter(all_models.Worker.id == worker_id).first()
    if not db_worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    # Оновлюємо поля
    if worker_update.full_name: db_worker.full_name = worker_update.full_name
    if worker_update.username: db_worker.username = worker_update.username
    if worker_update.position: db_worker.position = worker_update.position
    if worker_update.start_time: db_worker.start_time = worker_update.start_time
    if worker_update.end_time: db_worker.end_time = worker_update.end_time
    
    # Оновлення пароля (тільки якщо передано новий)
    if worker_update.password:
        db_worker.hashed_password = get_password_hash(worker_update.password)

    # Оновлення авто (складна логіка перев'язки)
    if worker_update.car_id is not None:
        # 1. Знайти стару машину цього водія і відв'язати
        old_car = db.query(all_models.Car).filter(all_models.Car.driver_id == worker_id).first()
        if old_car:
            old_car.driver_id = None
        
        # 2. Якщо ID > 0, прив'язати нову
        if worker_update.car_id > 0:
            new_car = db.query(all_models.Car).filter(all_models.Car.id == worker_update.car_id).first()
            if new_car:
                new_car.driver_id = worker_id
    
    db.commit()
    db.refresh(db_worker)
    return db_worker

@router.delete("/{worker_id}")
def delete_worker(
    worker_id: int, 
    force: bool = False, # <--- Новий параметр
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    db_worker = db.query(all_models.Worker).filter(all_models.Worker.id == worker_id).first()
    if not db_worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    # Перевірка на активні замовлення
    active_orders_count = db.query(all_models.Order).filter(
        all_models.Order.driver_id == worker_id,
        all_models.Order.status != all_models.OrderStatusEnum.delivered # Тільки невиконані
    ).count()

    # ЯКЩО є активні замовлення І ми НЕ форсуємо видалення -> Помилка 409
    if active_orders_count > 0 and not force:
        raise HTTPException(
            status_code=409, 
            detail=f"У водія є {active_orders_count} невиконаних замовлень. Підтвердіть видалення."
        )

    # --- Якщо дійшли сюди, значить або замовлень немає, або force=True ---

    # 1. Відв'язуємо авто
    car = db.query(all_models.Car).filter(all_models.Car.driver_id == worker_id).first()
    if car:
        car.driver_id = None

    # 2. Відв'язуємо замовлення (активні та виконані)
    assigned_orders = db.query(all_models.Order).filter(all_models.Order.driver_id == worker_id).all()
    for order in assigned_orders:
        order.driver_id = None
        # Якщо замовлення було в процесі, повертаємо його в "нове", щоб інший водій міг взяти
        if order.status == all_models.OrderStatusEnum.in_progress:
            order.status = all_models.OrderStatusEnum.new

    # 3. Відв'язуємо створені замовлення
    created_orders = db.query(all_models.Order).filter(all_models.Order.worker_created_id == worker_id).all()
    for order in created_orders:
        order.worker_created_id = None

    db.delete(db_worker)
    db.commit()
    return {"message": "Worker deleted"}