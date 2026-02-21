from fastapi import APIRouter, Depends, HTTPException
from backend.routers.auth import get_current_user
from backend.models import Bid
from backend.routers.farmers import _listings_store
from datetime import datetime

router = APIRouter()

_bids_store = [
    {
        "id": 1, "buyer_id": "buyer-001", "buyer_name": "Anita Sharma",
        "listing_id": 1, "bid_price": 2200.0, "message": "Interested in bulk purchase",
        "status": "pending", "created_at": "2026-02-21T09:00:00Z"
    }
]
_bid_counter = [2]

def require_buyer(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") not in ("buyer", "admin"):
        raise HTTPException(status_code=403, detail="Buyers only")
    return current_user

@router.get("/listings")
async def browse_listings(current_user: dict = Depends(get_current_user)):
    """All roles can browse listings"""
    active = [l for l in _listings_store if l["status"] == "active"]
    return active

@router.get("/listings/{listing_id}")
async def get_listing(listing_id: int, current_user: dict = Depends(get_current_user)):
    listing = next((l for l in _listings_store if l["id"] == listing_id), None)
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    bids = [b for b in _bids_store if b["listing_id"] == listing_id]
    return {"listing": listing, "bids": bids, "bid_count": len(bids)}

@router.post("/bid/{listing_id}")
async def place_bid(listing_id: int, bid: Bid, current_user: dict = Depends(require_buyer)):
    listing = next((l for l in _listings_store if l["id"] == listing_id), None)
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    new_bid = {
        "id": _bid_counter[0],
        "buyer_id": current_user["id"],
        "buyer_name": current_user.get("full_name", "Buyer"),
        "listing_id": listing_id,
        "bid_price": bid.bid_price,
        "message": bid.message,
        "status": "pending",
        "created_at": datetime.utcnow().isoformat() + "Z",
    }
    _bids_store.append(new_bid)
    _bid_counter[0] += 1
    return new_bid

@router.get("/bids/my")
async def my_bids(current_user: dict = Depends(require_buyer)):
    return [b for b in _bids_store if b["buyer_id"] == current_user["id"]]

@router.get("/stats")
async def buyer_stats(current_user: dict = Depends(require_buyer)):
    user_id = current_user["id"]
    my_bids = [b for b in _bids_store if b["buyer_id"] == user_id]
    return {
        "total_bids": len(my_bids),
        "pending_bids": len([b for b in my_bids if b["status"] == "pending"]),
        "total_listings": len([l for l in _listings_store if l["status"] == "active"]),
        "accepted_bids": len([b for b in my_bids if b["status"] == "accepted"]),
    }
