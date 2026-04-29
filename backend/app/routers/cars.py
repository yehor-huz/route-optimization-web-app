from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user

router = APIRouter(prefix="/cars", tags=["cars"])

@router.get("/", response_model=List[schemas.CarResponse])
def get_cars(
    status: Optional[all_models.CarStatusEnum] = Query(None, description="Filter cars by status"),
    db: Session = Depends(get_db)
):
    query = db.query(all_models.Car)
    if status:
        query = query.filter(all_models.Car.status == status)
    return query.all()

@router.post("/", response_model=schemas.CarResponse)
def create_car(car: schemas.CarCreate, db: Session = Depends(get_db)):
    db_car = all_models.Car(**car.model_dump())
    db.add(db_car)
    db.commit()
    db.refresh(db_car)
    return db_car

@router.put("/{car_id}", response_model=schemas.CarResponse)
def update_car(
    car_id: int, 
    car_update: schemas.CarUpdate, 
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
         raise HTTPException(status_code=403, detail="Not authorized")

    db_car = db.query(all_models.Car).filter(all_models.Car.id == car_id).first()
    if not db_car:
        raise HTTPException(status_code=404, detail="Car not found")

    if car_update.status == all_models.CarStatusEnum.unavailable and db_car.status == all_models.CarStatusEnum.working:
        raise HTTPException(status_code=400, detail="Cannot mark a working car as unavailable")

    update_data = car_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_car, key, value)

    db.commit()
    db.refresh(db_car)
    return db_car

@router.delete("/{car_id}")
def delete_car(
    car_id: int, 
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
         raise HTTPException(status_code=403, detail="Not authorized")

    db_car = db.query(all_models.Car).filter(all_models.Car.id == car_id).first()
    if not db_car:
        raise HTTPException(status_code=404, detail="Car not found")

    db.delete(db_car)
    db.commit()
    return {"message": "Car deleted"}