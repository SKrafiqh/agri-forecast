from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from backend.core.config import settings
from backend.models import UserLogin, UserRegister
import jwt
from datetime import datetime, timedelta

router = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

# Mock users database (role-aware)
MOCK_USERS = {
    "farmer@agriforecast.in": {
        "id": "farmer-001", "email": "farmer@agriforecast.in",
        "full_name": "Raju Patel", "role": "farmer", "password": "farmer123",
        "location": "Azadpur, Delhi", "avatar": "🌾"
    },
    "buyer@agriforecast.in": {
        "id": "buyer-001", "email": "buyer@agriforecast.in",
        "full_name": "Anita Sharma", "role": "buyer", "password": "buyer123",
        "company": "FreshMart Pvt Ltd", "avatar": "🛒"
    },
    "admin@agriforecast.in": {
        "id": "admin-001", "email": "admin@agriforecast.in",
        "full_name": "System Admin", "role": "admin", "password": "admin123",
        "avatar": "👑"
    },
    # Legacy demo user
    "farmer@example.com": {
        "id": "farmer-legacy", "email": "farmer@example.com",
        "full_name": "Demo Farmer", "role": "farmer", "password": "password",
        "avatar": "🌾"
    },
}

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(token: str = Depends(oauth2_scheme)) -> dict:
    # Try supabase first if configured
    supabase = _get_supabase()
    if supabase:
        try:
            user = supabase.auth.get_user(token)
            return {"id": user.user.id, "email": user.user.email, "role": "farmer"}
        except Exception:
            pass

    # Fall back to JWT mock
    payload = decode_token(token)
    user_email = payload.get("sub")
    if not user_email or user_email not in MOCK_USERS:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return MOCK_USERS[user_email]

def _get_supabase():
    if settings.SUPABASE_URL and settings.SUPABASE_KEY:
        try:
            from supabase import create_client
            return create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
        except Exception:
            return None
    return None

@router.post("/login")
async def login(user: UserLogin):
    supabase = _get_supabase()
    if supabase:
        try:
            response = supabase.auth.sign_in_with_password({"email": user.email, "password": user.password})
            user_data = {"id": response.user.id, "email": response.user.email, "role": "farmer"}
            return {"access_token": response.session.access_token, "token_type": "bearer", "user": user_data}
        except Exception as e:
            # Fall through to mock
            pass

    # Mock authentication
    mock_user = MOCK_USERS.get(user.email)
    if not mock_user or mock_user["password"] != user.password:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token({"sub": user.email, "role": mock_user["role"]})
    safe_user = {k: v for k, v in mock_user.items() if k != "password"}
    return {"access_token": token, "token_type": "bearer", "user": safe_user}

@router.post("/register")
async def register(user: UserRegister):
    if user.email in MOCK_USERS:
        raise HTTPException(status_code=400, detail="Email already registered")
    if user.role not in ("farmer", "buyer"):
        raise HTTPException(status_code=400, detail="Invalid role")

    new_user = {
        "id": f"{user.role}-{len(MOCK_USERS)+1:03}",
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "password": user.password,
        "avatar": "🌾" if user.role == "farmer" else "🛒"
    }
    MOCK_USERS[user.email] = new_user
    token = create_access_token({"sub": user.email, "role": user.role})
    safe_user = {k: v for k, v in new_user.items() if k != "password"}
    return {"access_token": token, "token_type": "bearer", "user": safe_user}

@router.get("/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user
