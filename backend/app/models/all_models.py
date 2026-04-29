
from sqlalchemy.orm import relationship
from sqlalchemy import Column, Integer, String, ForeignKey, Enum, Boolean, DateTime, Text, Date # Додай Text, Date
from sqlalchemy.sql import func
from datetime import datetime
import enum
from app.core.database import Base

class PositionEnum(str, enum.Enum):
    manager = "manager"
    driver = "driver"

class OrderStatusEnum(str, enum.Enum):
    new = "new"
    in_progress = "in_progress"
    delivered = "delivered"
    canceled = "canceled"

class CarStatusEnum(str, enum.Enum):
    working = "working"
    available = "available"
    unavailable = "unavailable"

class WorkerStatusEnum(str, enum.Enum):
    working = "working"
    free = "free"
    unavailable = "unavailable"

class Company(Base):
    __tablename__ = "companies"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(256), nullable=False)
    warehouse_address = Column(String(512), nullable=True)
    work_day_start = Column(String(10), default="08:00")
    work_day_end = Column(String(10), default="18:00")
    
    workers = relationship("Worker", back_populates="company")
    cars = relationship("Car", back_populates="company")

class Worker(Base):
    __tablename__ = "workers"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True)
    hashed_password = Column(String(256), nullable=False)
    full_name = Column(String(256))
    position = Column(Enum(PositionEnum), default=PositionEnum.driver)
    status = Column(Enum(WorkerStatusEnum), default=WorkerStatusEnum.free)
    
    start_time = Column(String(10), nullable=True) 
    end_time = Column(String(10), nullable=True)

    company_id = Column(Integer, ForeignKey("companies.id"))
    
    company = relationship("Company", back_populates="workers")

    car = relationship("Car", back_populates="driver", uselist=False)

class Car(Base):
    __tablename__ = "cars"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(256))
    number_plate = Column(String(50), unique=True)
    max_weight = Column(Integer)
    company_id = Column(Integer, ForeignKey("companies.id"))
    driver_id = Column(Integer, ForeignKey("workers.id"), nullable=True, unique=True)
    status = Column(Enum(CarStatusEnum), default=CarStatusEnum.available)

    company = relationship("Company", back_populates="cars")
    driver = relationship("Worker", back_populates="car")

class Order(Base):
    __tablename__ = "orders"
    id = Column(Integer, primary_key=True, index=True)
    address = Column(String(512), nullable=False)
    description = Column(Text, nullable=True)
    start_time = Column(String(10), nullable=False) 
    end_time = Column(String(10), nullable=False)   
    status = Column(Enum(OrderStatusEnum), default=OrderStatusEnum.new)
    creation_date = Column(DateTime(timezone=True), server_default=func.now())
    
    company_id = Column(Integer, ForeignKey("companies.id"))
    worker_created_id = Column(Integer, ForeignKey("workers.id"), nullable=True) 
    driver_id = Column(Integer, ForeignKey("workers.id"), nullable=True)         

    driver = relationship("Worker", foreign_keys=[driver_id])
    creator = relationship("Worker", foreign_keys=[worker_created_id])