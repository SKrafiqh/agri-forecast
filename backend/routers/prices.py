from fastapi import APIRouter, Depends, Query
from backend.routers.auth import get_current_user
from backend.core.config import settings
import httpx
from datetime import datetime, timedelta

router = APIRouter()

# In-memory cache for e-NAM prices
_price_cache = {"data": [], "last_updated": None}
CACHE_TTL_MINUTES = 30

MOCK_PRICES = [
    {"commodity": "Wheat", "market": "Azadpur Mandi", "state": "Delhi", "min_price": 2100, "max_price": 2350, "modal_price": 2210, "date": "21/02/2026"},
    {"commodity": "Rice", "market": "Vashi APMC", "state": "Maharashtra", "min_price": 1750, "max_price": 1950, "modal_price": 1840, "date": "21/02/2026"},
    {"commodity": "Onion", "market": "Nashik APMC", "state": "Maharashtra", "min_price": 800, "max_price": 1200, "modal_price": 980, "date": "21/02/2026"},
    {"commodity": "Tomato", "market": "Kolar APMC", "state": "Karnataka", "min_price": 400, "max_price": 900, "modal_price": 620, "date": "21/02/2026"},
    {"commodity": "Potato", "market": "Agra Market", "state": "Uttar Pradesh", "min_price": 700, "max_price": 1100, "modal_price": 890, "date": "21/02/2026"},
    {"commodity": "Maize", "market": "Davangere APMC", "state": "Karnataka", "min_price": 1500, "max_price": 1800, "modal_price": 1640, "date": "21/02/2026"},
    {"commodity": "Soybean", "market": "Indore APMC", "state": "Madhya Pradesh", "min_price": 4200, "max_price": 4800, "modal_price": 4500, "date": "21/02/2026"},
    {"commodity": "Cotton", "market": "Rajkot APMC", "state": "Gujarat", "min_price": 6000, "max_price": 6800, "modal_price": 6400, "date": "21/02/2026"},
    {"commodity": "Sugarcane", "market": "Pune APMC", "state": "Maharashtra", "min_price": 280, "max_price": 320, "modal_price": 295, "date": "21/02/2026"},
    {"commodity": "Mango", "market": "Chennai Koyambedu", "state": "Tamil Nadu", "min_price": 2500, "max_price": 4500, "modal_price": 3200, "date": "21/02/2026"},
    {"commodity": "Wheat", "market": "Hapur Market", "state": "Uttar Pradesh", "min_price": 2050, "max_price": 2250, "modal_price": 2150, "date": "21/02/2026"},
    {"commodity": "Rice", "market": "Kolkata Koley", "state": "West Bengal", "min_price": 1800, "max_price": 2100, "modal_price": 1950, "date": "21/02/2026"},
    {"commodity": "Groundnut", "market": "Junagadh APMC", "state": "Gujarat", "min_price": 4500, "max_price": 5200, "modal_price": 4800, "date": "21/02/2026"},
    {"commodity": "Chilli", "market": "Guntur APMC", "state": "Andhra Pradesh", "min_price": 8000, "max_price": 12000, "modal_price": 9500, "date": "21/02/2026"},
    {"commodity": "Turmeric", "market": "Nizamabad APMC", "state": "Telangana", "min_price": 7000, "max_price": 9000, "modal_price": 7800, "date": "21/02/2026"},
]

async def fetch_ennam_prices(commodity: str = "", state: str = "") -> list:
    now = datetime.utcnow()
    if (_price_cache["last_updated"] and
            now - _price_cache["last_updated"] < timedelta(minutes=CACHE_TTL_MINUTES) and
            _price_cache["data"]):
        data = _price_cache["data"]
        if commodity:
            data = [p for p in data if commodity.lower() in p.get("commodity","").lower()]
        if state:
            data = [p for p in data if state.lower() in p.get("state","").lower()]
        return data

    try:
        url = f"https://api.data.gov.in/resource/{settings.ENNAM_RESOURCE_ID}"
        params = {
            "api-key": settings.ENNAM_API_KEY,
            "format": "json",
            "limit": 100,
        }
        if commodity:
            params["filters[commodity]"] = commodity
        if state:
            params["filters[state]"] = state

        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.get(url, params=params)
            if response.status_code == 200:
                raw = response.json()
                records = raw.get("records", [])
                prices = [{
                    "commodity": r.get("commodity", ""),
                    "market": r.get("market", ""),
                    "state": r.get("state", ""),
                    "min_price": float(r.get("min_price", 0)),
                    "max_price": float(r.get("max_price", 0)),
                    "modal_price": float(r.get("modal_price", 0)),
                    "date": r.get("arrival_date", ""),
                } for r in records]
                _price_cache["data"] = prices
                _price_cache["last_updated"] = now
                return prices
    except Exception:
        pass

    # Fallback to mock data
    result = MOCK_PRICES.copy()
    if commodity:
        result = [p for p in result if commodity.lower() in p["commodity"].lower()]
    if state:
        result = [p for p in result if state.lower() in p["state"].lower()]
    return result

@router.get("/live")
async def get_live_prices(
    commodity: str = Query("", alias="commodity"),
    state: str = Query("", alias="state"),
    current_user: dict = Depends(get_current_user)
):
    prices = await fetch_ennam_prices(commodity, state)
    return {"prices": prices, "count": len(prices), "source": "e-NAM / data.gov.in"}

@router.get("/public/live")
async def get_live_prices_public(
    commodity: str = Query("", alias="commodity"),
    state: str = Query("", alias="state"),
):
    """Public endpoint — no auth required for landing page ticker"""
    prices = await fetch_ennam_prices(commodity, state)
    return {"prices": prices[:10], "count": len(prices)}

@router.get("/commodities")
async def get_commodities(current_user: dict = Depends(get_current_user)):
    all_prices = await fetch_ennam_prices()
    commodities = list(set(p["commodity"] for p in all_prices))
    return sorted(commodities)
