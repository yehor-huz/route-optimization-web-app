from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm, OAuth2PasswordBearer # <--- Додано імпорт
from sqlalchemy.orm import Session
from jose import JWTError, jwt
from app.core import database, security
from app.models import all_models
from app.schemas import schemas
from app.core.security import SECRET_KEY, ALGORITHM

router = APIRouter(tags=["Authentication"])

# --- ОСЬ ЦЬОГО РЯДКА НЕ ВИСТАЧАЛО ---
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

@router.post("/token", response_model=schemas.Token)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(database.get_db)):
    user = db.query(all_models.Worker).filter(all_models.Worker.username == form_data.username).first()
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    
    access_token = security.create_access_token(data={"sub": user.username, "role": user.position.value})
    return {
        "access_token": access_token, 
        "token_type": "bearer", 
        "role": user.position.value,
        "name": user.full_name
    }

# Функція для отримання поточного користувача з токена
async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(database.get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = db.query(all_models.Worker).filter(all_models.Worker.username == username).first()
    if user is None:
        raise credentials_exception
    return user