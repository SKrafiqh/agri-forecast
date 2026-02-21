document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));

    if (!token) {
        window.location.href = 'index.html';
        return;
    }

    const userEmailEl = document.getElementById('user-email');
    if (userEmailEl && user) {
        userEmailEl.textContent = user.email;
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = 'index.html';
        });
    }

    const marketSelect = document.getElementById('market-select');
    const cropSelect = document.getElementById('crop-select');
    const forecastBtn = document.getElementById('forecast-btn');
    const forecastResult = document.getElementById('forecast-result');
    const predictedPrice = document.getElementById('predicted-price');
    const trendIndicator = document.getElementById('trend-indicator');
    const confidenceScore = document.getElementById('confidence-score');
    const ctx = document.getElementById('priceChart').getContext('2d');
    let chart;

    // Fetch Markets
    try {
        const res = await fetch('/api/forecast/markets', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const markets = await res.json();
            marketSelect.innerHTML = '<option value="" disabled selected>Select Market</option>';
            markets.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.id;
                opt.textContent = m.name;
                marketSelect.appendChild(opt);
            });
        }
    } catch (e) {
        console.error("Failed to load markets", e);
    }

    // Fetch Crops
    try {
        const res = await fetch('/api/forecast/crops', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
            const crops = await res.json();
            cropSelect.innerHTML = '<option value="" disabled selected>Select Crop</option>';
            crops.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id;
                opt.textContent = c.name;
                cropSelect.appendChild(opt);
            });
        }
    } catch (e) {
        console.error("Failed to load crops", e);
    }

    if (forecastBtn) {
        forecastBtn.addEventListener('click', async () => {
            const marketId = marketSelect.value;
            const cropId = cropSelect.value;

            if (!marketId || !cropId) {
                alert("Please select both market and crop");
                return;
            }

            forecastBtn.textContent = "Forecasting...";
            forecastBtn.disabled = true;

            try {
                // 1. Get Historical Data
                const histRes = await fetch(`/api/forecast/historical/${marketId}/${cropId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                
                if (!histRes.ok) throw new Error("Failed to fetch history");
                
                const prices = await histRes.json();

                // 2. Predict
                const predRes = await fetch('/api/forecast/predict', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        prices: prices,
                        market_id: parseInt(marketId),
                        crop_id: parseInt(cropId)
                    })
                });
                
                if (!predRes.ok) throw new Error("Prediction failed");
                
                const prediction = await predRes.json();

                // 3. Update UI
                forecastResult.style.display = 'block';
                // Trigger reflow for animation
                void forecastResult.offsetWidth;
                forecastResult.style.opacity = 1;

                predictedPrice.textContent = prediction.predicted_price.toFixed(2);
                
                if (prediction.trend_direction === 1) {
                    trendIndicator.textContent = "Rising Trend";
                    trendIndicator.className = "trend-indicator trend-up";
                } else if (prediction.trend_direction === -1) {
                    trendIndicator.textContent = "Falling Trend";
                    trendIndicator.className = "trend-indicator trend-down";
                } else {
                    trendIndicator.textContent = "Stable Trend";
                    trendIndicator.className = "trend-indicator trend-flat";
                }

                confidenceScore.textContent = `Confidence: ${(prediction.confidence_score * 100).toFixed(0)}%`;

                // 4. Update Chart
                updateChart(prices, prediction.predicted_price);

            } catch (e) {
                console.error(e);
                alert("Forecast failed. Please try again.");
            } finally {
                forecastBtn.textContent = "Generate Forecast";
                forecastBtn.disabled = false;
            }
        });
    }

    function updateChart(prices, predicted) {
        const labels = prices.map((_, i) => `Day ${i + 1}`);
        labels.push('Forecast');

        const data = [...prices, predicted];
        
        // Create gradient
        const gradient = ctx.createLinearGradient(0, 0, 0, 400);
        gradient.addColorStop(0, 'rgba(94, 159, 127, 0.5)'); // New primary #5E9F7F
        gradient.addColorStop(1, 'rgba(94, 159, 127, 0.0)');

        if (chart) {
            chart.destroy();
        }

        chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Price (INR/Quintal)',
                    data: data,
                    borderColor: '#5E9F7F', // New primary
                    backgroundColor: gradient,
                    tension: 0.4,
                    fill: true,
                    pointRadius: (ctx) => {
                        const index = ctx.dataIndex;
                        return index === data.length - 1 ? 8 : 5; // Larger points
                    },
                    pointBackgroundColor: (ctx) => {
                        const index = ctx.dataIndex;
                        return index === data.length - 1 ? '#219150' : '#5E9F7F'; // Success color or Primary
                    },
                    pointBorderWidth: 2,
                    pointBorderColor: '#fff' // White border for contrast
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: 'rgba(26, 37, 47, 0.9)', // Dark tooltip
                        titleFont: { size: 14, family: 'Inter' },
                        bodyFont: { size: 14, family: 'Inter' },
                        padding: 12,
                        cornerRadius: 8,
                        displayColors: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: false,
                        grid: {
                            color: 'rgba(0,0,0,0.08)' // Darker grid lines
                        },
                        ticks: {
                            font: { size: 12, family: 'Inter', weight: '500' },
                            color: '#4F5A5B'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        },
                        ticks: {
                            font: { size: 12, family: 'Inter', weight: '500' },
                            color: '#4F5A5B'
                        }
                    }
                },
                interaction: {
                    mode: 'nearest',
                    axis: 'x',
                    intersect: false
                }
            }
        });
    }
});
