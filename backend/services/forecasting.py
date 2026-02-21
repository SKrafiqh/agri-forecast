import ctypes
import os
import platform
from backend.core.config import settings

# Determine library path based on OS
lib_name = "forecast.dll" if platform.system() == "Windows" else "libforecast.so"
base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
lib_path = os.path.join(base_dir, "c_engine", lib_name)

if not os.path.exists(lib_path):
    # Fallback for development environments where paths might differ
    lib_path = os.path.join(os.getcwd(), "c_engine", lib_name)

try:
    lib = ctypes.CDLL(lib_path)
except OSError as e:
    print(f"Warning: Could not load C library at {lib_path}. Ensure it is compiled. Error: {e}")
    lib = None

class ForecastResult(ctypes.Structure):
    _fields_ = [
        ("predicted_price", ctypes.c_double),
        ("confidence_score", ctypes.c_double),
        ("trend_direction", ctypes.c_int),
    ]

if lib:
    lib.calculate_forecast.argtypes = [ctypes.POINTER(ctypes.c_double), ctypes.c_int]
    lib.calculate_forecast.restype = ForecastResult

def get_forecast(prices: list[float]) -> dict:
    if not lib:
        return {"error": "Forecasting engine not available"}
    
    length = len(prices)
    if length < 2:
        return {"error": "Not enough data points"}

    c_prices = (ctypes.c_double * length)(*prices)
    result = lib.calculate_forecast(c_prices, length)
    
    return {
        "predicted_price": round(result.predicted_price, 2),
        "confidence_score": round(result.confidence_score, 2),
        "trend_direction": result.trend_direction,
    }
