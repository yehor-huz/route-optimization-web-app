from pydantic import BaseModel
from typing import Optional, List
from enum import Enum
from datetime import datetime

class PositionEnum(str, Enum):
    manager = "manager"
    driver = "driver"

class CarBase(BaseModel):
    name: str
    number_plate: str
    max_weight: int

class CarCreate(CarBase):
    company_id: int = 1

class CarResponse(CarBase):
    id: int
    driver_id: Optional[int] = None
    class Config:
        from_attributes = True

class CarUpdate(BaseModel):
    name: Optional[str] = None
    number_plate: Optional[str] = None
    max_weight: Optional[int] = None
    driver_id: Optional[int] = None

class UserBase(BaseModel):
    username: str
    full_name: Optional[str] = None
    position: PositionEnum
    start_time: Optional[str] = None # Нове
    end_time: Optional[str] = None   # Нове

class WorkerCreate(UserBase):
    password: str
    company_id: int = 1
    car_id: Optional[int] = None # ID машини, яку прив'язуємо

class UserResponse(UserBase):
    id: int
    car: Optional[CarResponse] = None # Повертаємо і авто
    class Config:
        from_attributes = True

class WorkerUpdate(BaseModel):
    full_name: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None # Якщо пустий - не міняємо
    position: Optional[PositionEnum] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    car_id: Optional[int] = None # Можна змінити авто

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    name: str

class OrderBase(BaseModel):
    address: str
    description: Optional[str] = None
    start_time: str
    end_time: str
    status: str = "new"

class OrderResponse(OrderBase):
    id: int
    driver_id: Optional[int] = None
    creation_date: datetime
    class Config:
        from_attributes = True