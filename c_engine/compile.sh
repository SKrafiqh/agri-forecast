if command -v gcc >/dev/null 2>&1; then
    gcc -shared -o libforecast.so -fPIC forecast.c
else
    echo "gcc not found, skipping compilation"
fi
