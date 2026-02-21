# C Forecasting Engine

This directory contains the C source code for the forecasting logic.

## Compilation

### Linux/macOS
Run `sh compile.sh` to generate `libforecast.so`.

### Windows (MinGW)
Run `compile.bat` to generate `forecast.dll`.

## Usage
The Python backend will load the shared library using `ctypes`.
Ensure the compiled `.dll` or `.so` file is in the same directory as the Python script or in the system path.
