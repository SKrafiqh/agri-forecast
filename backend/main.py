from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from backend.routers import auth, forecast, admin
from backend.routers import prices, farmers, buyers
from backend.core.config import settings
import os

app = FastAPI(
    title="AgriForecast API",
    version="2.0.0",
    description="Agricultural Market Forecasting & Marketplace Platform"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register all routers
app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(forecast.router, prefix="/api/forecast", tags=["Forecast"])
app.include_router(prices.router, prefix="/api/prices", tags=["Prices"])
app.include_router(farmers.router, prefix="/api/farmer", tags=["Farmer"])
app.include_router(buyers.router, prefix="/api/buyer", tags=["Buyer"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])

@app.get("/api/health")
async def health_check():
    return {"status": "ok", "version": "2.0.0", "mode": "production"}

# Serve frontend (must be last)
frontend_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=3000)
