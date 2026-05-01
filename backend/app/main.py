import time
from app.routers import companies
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy.exc import OperationalError
from app.core.database import engine, SessionLocal
from app.models import all_models
from app.routers import auth, users, cars, orders, routes
from app.core.security import get_password_hash

app = FastAPI(title="ROS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(cars.router)
app.include_router(orders.router)
app.include_router(routes.router)
app.include_router(companies.router)

@app.on_event("startup")
def startup_event():
    MAX_RETRIES = 10
    for i in range(MAX_RETRIES):
        try:
            all_models.Base.metadata.create_all(bind=engine)
            print("--- УСПІШНЕ ПІДКЛЮЧЕННЯ ДО БД ---")
            break
        except OperationalError:
            print(f"--- БД ЩЕ НЕ ГОТОВА. СПРОБА {i+1}/{MAX_RETRIES}... ---")
            time.sleep(2) 
    else:
        print("--- НЕ ВДАЛОСЯ ПІДКЛЮЧИТИСЯ ДО БД ---")
        return

    db = SessionLocal()
    try:
        company = db.query(all_models.Company).first()
        if not company:
            print("----- СТВОРЮЮ ДЕМО ДАНІ... -----")
            
            new_company = all_models.Company(
                name="ТОВ Швидка доставка",
                warehouse_address="Bohdana Havrylyshyna St, 24, Kyiv, 02000",
                latitude=50.4556,  
                longitude=30.474, 
                work_day_start="08:00",
                work_day_end="20:00"
            )
            db.add(new_company)
            db.commit()
            db.refresh(new_company)

            car1 = all_models.Car(
                name="Renault Master", 
                number_plate="AA1111AA", 
                max_weight=15, 
                company_id=new_company.id,
                status=all_models.CarStatusEnum.available
            )
            car2 = all_models.Car(
                name="Ford Transit", 
                number_plate="KA5555AT", 
                max_weight=12, 
                company_id=new_company.id,
                status=all_models.CarStatusEnum.available
            )
            db.add_all([car1, car2])
            db.commit()
            db.refresh(car1)

            manager = all_models.Worker(
                username="manager",
                hashed_password=get_password_hash("manager123"),
                full_name="Петренко Іван",
                position=all_models.PositionEnum.manager,
                status=all_models.WorkerStatusEnum.working,
                company_id=new_company.id
            )

            driver = all_models.Worker(
                username="driver",
                hashed_password=get_password_hash("driver123"),
                full_name="Сидоренко Петро",
                position=all_models.PositionEnum.driver,
                status=all_models.WorkerStatusEnum.free,
                start_time="09:00",
                end_time="18:00",
                company_id=new_company.id,
                car=car1
            )


            
            
            db.add(manager)
            db.add(driver)
            db.commit()
            print("----- ДАНІ СТВОРЕНО! -----")
    except Exception as e:
        print(f"Помилка при ініціалізації: {e}")
    finally:
        db.close()