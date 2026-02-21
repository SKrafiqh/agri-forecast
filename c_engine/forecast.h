#ifndef FORECAST_H
#define FORECAST_H

typedef struct {
    double predicted_price;
    double confidence_score;
    int trend_direction;
} ForecastResult;

ForecastResult calculate_forecast(double* prices, int length);

#endif
