from fastapi import APIRouter, Depends, HTTPException
from typing import List
from backend.routers.auth import get_current_user
from backend.models import Listing, PriceAlert
from datetime import datetime

router = APIRouter()

# In-memory listings store (shared with buyers router)
_listings_store = [
    {
        "id": 1, "farmer_id": "farmer-001", "farmer_name": "Raju Patel",
        "crop_name": "Wheat", "quantity_kg": 500.0, "asking_price": 2250.0,
        "location": "Azadpur, Delhi", "description": "Grade A wheat, freshly harvested",
        "contact": "+91-9876543210", "status": "active",
        "created_at": "2026-02-20T08:00:00Z"
    },
    {
        "id": 2, "farmer_id": "farmer-001", "farmer_name": "Raju Patel",
        "crop_name": "Onion", "quantity_kg": 200.0, "asking_price": 1100.0,
        "location": "Azadpur, Delhi", "description": "Red onions, good quality",
        "contact": "+91-9876543210", "status": "active",
        "created_at": "2026-02-19T10:00:00Z"
    },
    {
        "id": 3, "farmer_id": "farmer-002", "farmer_name": "Suresh Kumar",
        "crop_name": "Tomato", "quantity_kg": 150.0, "asking_price": 650.0,
        "location": "Nashik, Maharashtra", "description": "Hybrid tomatoes, ripe",
        "contact": "+91-9123456789", "status": "active",
        "created_at": "2026-02-21T06:00:00Z"
    },
]

_alerts_store = []
_listing_counter = [4]

def require_farmer(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") not in ("farmer", "admin"):
        raise HTTPException(status_code=403, detail="Farmers only")
    return current_user

@router.get("/listings/my")
async def my_listings(current_user: dict = Depends(require_farmer)):
    user_id = current_user["id"]
    return [l for l in _listings_store if l["farmer_id"] == user_id]

@router.post("/listings")
async def create_listing(listing: Listing, current_user: dict = Depends(require_farmer)):
    new_listing = {
        "id": _listing_counter[0],
        "farmer_id": current_user["id"],
        "farmer_name": current_user.get("full_name", "Farmer"),
        "crop_name": listing.crop_name,
        "quantity_kg": listing.quantity_kg,
        "asking_price": listing.asking_price,
        "location": listing.location,
        "description": listing.description,
        "contact": listing.contact,
        "status": "active",
        "created_at": datetime.utcnow().isoformat() + "Z",
    }
    _listings_store.append(new_listing)
    _listing_counter[0] += 1
    return new_listing

@router.delete("/listings/{listing_id}")
async def delete_listing(listing_id: int, current_user: dict = Depends(require_farmer)):
    global _listings_store
    listing = next((l for l in _listings_store if l["id"] == listing_id), None)
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    if listing["farmer_id"] != current_user["id"] and current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Not your listing")
    _listings_store = [l for l in _listings_store if l["id"] != listing_id]
    return {"message": "Listing removed"}

@router.get("/alerts")
async def my_alerts(current_user: dict = Depends(require_farmer)):
    return [a for a in _alerts_store if a["user_id"] == current_user["id"]]

@router.post("/alerts")
async def create_alert(alert: PriceAlert, current_user: dict = Depends(require_farmer)):
    new_alert = {
        "id": len(_alerts_store) + 1,
        "user_id": current_user["id"],
        "crop_name": alert.crop_name,
        "target_price": alert.target_price,
        "condition": alert.condition,
        "created_at": datetime.utcnow().isoformat() + "Z",
        "triggered": False,
    }
    _alerts_store.append(new_alert)
    return new_alert

@router.get("/stats")
async def farmer_stats(current_user: dict = Depends(require_farmer)):
    user_id = current_user["id"]
    my = [l for l in _listings_store if l["farmer_id"] == user_id]
    total_qty = sum(l["quantity_kg"] for l in my)
    return {
        "total_listings": len(my),
        "active_listings": len([l for l in my if l["status"] == "active"]),
        "total_quantity_kg": total_qty,
        "avg_price": round(sum(l["asking_price"] for l in my) / max(len(my), 1), 2),
    }
