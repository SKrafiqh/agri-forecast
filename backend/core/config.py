import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "")
    SUPABASE_KEY: str = os.getenv("SUPABASE_KEY", "")
    C_LIB_PATH: str = os.getenv("C_LIB_PATH", "./c_engine/forecast.dll")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "agriforecast-secret-2026")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    ENNAM_API_KEY: str = os.getenv("ENNAM_API_KEY", "579b464db66ec23bdd000001cdd3946e44ce4aad38d82be73ef62738")
    ENNAM_RESOURCE_ID: str = "9ef84268-d588-465a-a308-a864a43d0070"

settings = Settings()
