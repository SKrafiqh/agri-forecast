from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from backend.routers.auth import get_current_user, MOCK_USERS
from backend.routers.farmers import _listings_store
import csv
import io
from datetime import datetime

router = APIRouter()

def require_admin(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admins only")
    return current_user

@router.get("/users")
async def list_users(current_user: dict = Depends(require_admin)):
    users = [{k: v for k, v in u.items() if k != "password"} for u in MOCK_USERS.values()]
    return users

@router.get("/stats")
async def platform_stats(current_user: dict = Depends(require_admin)):
    total_users = len(MOCK_USERS)
    farmers = len([u for u in MOCK_USERS.values() if u["role"] == "farmer"])
    buyers = len([u for u in MOCK_USERS.values() if u["role"] == "buyer"])
    admins = len([u for u in MOCK_USERS.values() if u["role"] == "admin"])
    return {
        "total_users": total_users,
        "farmers": farmers,
        "buyers": buyers,
        "admins": admins,
        "active_listings": len([l for l in _listings_store if l["status"] == "active"]),
        "total_listings": len(_listings_store),
        "platform_value_inr": sum(l["asking_price"] * l["quantity_kg"] / 100 for l in _listings_store),
        "last_updated": datetime.utcnow().isoformat() + "Z",
    }

@router.post("/upload_csv")
async def upload_csv(file: UploadFile = File(...), current_user: dict = Depends(require_admin)):
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files allowed")
    content = await file.read()
    decoded = content.decode("utf-8")
    csv_reader = csv.DictReader(io.StringIO(decoded))
    rows = list(csv_reader)
    return {"message": f"Processed {len(rows)} rows successfully", "columns": csv_reader.fieldnames, "preview": rows[:5]}

@router.patch("/users/{user_id}/role")
async def update_user_role(user_id: str, new_role: str, current_user: dict = Depends(require_admin)):
    for email, user in MOCK_USERS.items():
        if user["id"] == user_id:
            if new_role not in ("farmer", "buyer", "admin"):
                raise HTTPException(status_code=400, detail="Invalid role")
            MOCK_USERS[email]["role"] = new_role
            return {"message": f"Role updated to {new_role}", "user_id": user_id}
    raise HTTPException(status_code=404, detail="User not found")

@router.get("/listings")
async def admin_all_listings(current_user: dict = Depends(require_admin)):
    return _listings_store
