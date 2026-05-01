from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from app.models.all_models import PositionEnum, WorkerStatusEnum, CarStatusEnum, OrderStatusEnum

class CarBase(BaseModel):
    name: str
    number_plate: str
    max_weight: int
    status: CarStatusEnum = CarStatusEnum.available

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
    status: Optional[CarStatusEnum] = None

class UserBase(BaseModel):
    username: str
    full_name: Optional[str] = None
    position: PositionEnum
    status: WorkerStatusEnum = WorkerStatusEnum.free
    start_time: Optional[str] = None 
    end_time: Optional[str] = None  

class WorkerCreate(UserBase):
    password: str
    company_id: int = 1
    car_id: Optional[int] = None 

class UserResponse(UserBase):
    id: int
    car: Optional[CarResponse] = None
    
    class Config:
        from_attributes = True

class WorkerUpdate(BaseModel):
    full_name: Optional[str] = None
    username: Optional[str] = None
    password: Optional[str] = None 
    position: Optional[PositionEnum] = None
    status: Optional[WorkerStatusEnum] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    car_id: Optional[int] = None 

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

class OrderCreate(OrderBase):
    pass

class OrderResponse(OrderBase):
    id: int
    status: str
    company_id: int
    worker_created_id: int
    driver_id: Optional[int] = None
    
    # --- NEW FIELDS WE JUST ADDED ---
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    route_id: Optional[int] = None

    class Config:
        from_attributes = True

class CompanyBase(BaseModel):
    name: str
    warehouse_address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    work_day_start: Optional[str] = None
    work_day_end: Optional[str] = None

class CompanyUpdate(BaseModel):
    name: Optional[str] = None
    warehouse_address: Optional[str] = None
    work_day_start: Optional[str] = None
    work_day_end: Optional[str] = None

class CompanyResponse(CompanyBase):
    id: int

    class Config:
        from_attributes = True

class RouteBase(BaseModel):
    # Pydantic will automatically convert the MySQL JSON column into a Python List
    order_sequence: List[int] 
    status: str

class RouteResponse(RouteBase):
    id: int
    driver_id: int
    company_id: int
    created_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# This is the "God Object" for the Driver Dashboard
class RouteWithOrdersResponse(RouteResponse):
    orders: List[OrderResponse]
    
    class Config:
        from_attributes = True