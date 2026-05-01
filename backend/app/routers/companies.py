from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models import all_models
from app.schemas import schemas
from app.routers.auth import get_current_user
from app.core.gmaps import get_coordinates

router = APIRouter(prefix="/companies", tags=["companies"])

@router.get("/me", response_model=schemas.CompanyResponse)
def get_my_company(
    db: Session = Depends(get_db), 
    current_user: all_models.Worker = Depends(get_current_user)
):
    company = db.query(all_models.Company).filter(all_models.Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company

@router.put("/me", response_model=schemas.CompanyResponse)
def update_my_company(
    company_update: schemas.CompanyUpdate,
    db: Session = Depends(get_db),
    current_user: all_models.Worker = Depends(get_current_user)
):
    if current_user.position != all_models.PositionEnum.manager:
        raise HTTPException(status_code=403, detail="Not authorized")

    company = db.query(all_models.Company).filter(all_models.Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    update_data = company_update.model_dump(exclude_unset=True)
    
    if "warehouse_address" in update_data and update_data["warehouse_address"] != company.warehouse_address:
        lat, lng = get_coordinates(update_data["warehouse_address"])
        company.latitude = lat
        company.longitude = lng

    for key, value in update_data.items():
        setattr(company, key, value)

    db.commit()
    db.refresh(company)
    return company