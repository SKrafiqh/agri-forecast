# AgriForecast

A production-quality Agricultural Market Forecasting Web Application.

## Architecture
- **Frontend**: HTML5, CSS3 (Glassmorphism), Vanilla JS.
- **Backend**: Python FastAPI.
- **Core Engine**: C (Linear Regression) compiled to Shared Library.
- **Database**: Supabase (PostgreSQL).

## Directory Structure
- `backend/`: FastAPI application.
- `frontend/`: Static web files.
- `c_engine/`: C source code for forecasting model.
- `database/`: SQL schema.

## Setup Instructions

### 1. Compile the C Engine
The backend relies on a compiled C library for calculations.

**Windows (MinGW):**
Open a terminal in `c_engine/` and run:
```cmd
compile.bat
```

**Linux/macOS:**
Open a terminal in `c_engine/` and run:
```bash
sh compile.sh
```

### 2. Install Python Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 3. Configure Environment
Create a `.env` file in the `backend/` directory with your Supabase credentials:
```env
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_anon_key
SECRET_KEY=your_secret_key
```
*Note: The app runs in "Mock Mode" if Supabase credentials are missing.*

### 4. Run the Application
```bash
cd backend
python main.py
```
The server will start at `http://localhost:3000`.

## Usage
1. Open `http://localhost:3000` in your browser.
2. Login with `farmer@example.com` / `password` (Demo credentials).
3. Select a Market and Crop to see the forecast.

## Future Roadmap
1. **Real-time Data**: Integrate with Mandi API for live prices.
2. **Advanced Models**: Implement ARIMA or LSTM in Python/C++.
3. **Mobile App**: Build a React Native app using the same API.
4. **SMS Alerts**: Integrate Twilio for price alerts.
