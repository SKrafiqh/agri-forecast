from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class UserLogin(BaseModel):
    email: str
    password: str

class UserRegister(BaseModel):
    full_name: str
    email: str
    password: str
    role: str = "farmer"  # farmer | buyer | admin

class ForecastRequest(BaseModel):
    prices: List[float]
    market_id: int
    crop_id: int

class ForecastResponse(BaseModel):
    predicted_price: float
    confidence_score: float
    trend_direction: int
    market_id: int
    crop_id: int
    timestamp: str

class HistoricalData(BaseModel):
    market_id: int
    crop_id: int
    prices: List[float]

class Listing(BaseModel):
    crop_name: str
    quantity_kg: float
    asking_price: float
    location: str
    description: Optional[str] = ""
    contact: Optional[str] = ""

class Bid(BaseModel):
    listing_id: int
    bid_price: float
    message: Optional[str] = ""

class PriceAlert(BaseModel):
    crop_name: str
    target_price: float
    condition: str = "above"  # above | below
