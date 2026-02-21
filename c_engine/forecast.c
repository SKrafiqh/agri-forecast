#include <stdio.h>
#include <stdlib.h>
#include <math.h>

#ifdef _WIN32
#define EXPORT __declspec(dllexport)
#else
#define EXPORT
#endif

typedef struct {
    double predicted_price;
    double confidence_score;
    int trend_direction; // 1: Up, -1: Down, 0: Flat
} ForecastResult;

// Simple Linear Regression
// y = mx + c
// Predict next value at x = length
EXPORT ForecastResult calculate_forecast(double* prices, int length) {
    ForecastResult result = {0.0, 0.0, 0};

    if (length < 2) {
        return result;
    }

    double sum_x = 0.0;
    double sum_y = 0.0;
    double sum_xy = 0.0;
    double sum_xx = 0.0;

    for (int i = 0; i < length; i++) {
        sum_x += i;
        sum_y += prices[i];
        sum_xy += i * prices[i];
        sum_xx += i * i;
    }

    double slope = (length * sum_xy - sum_x * sum_y) / (length * sum_xx - sum_x * sum_x);
    double intercept = (sum_y - slope * sum_x) / length;

    // Predict next value (at index = length)
    result.predicted_price = slope * length + intercept;

    // Trend
    if (slope > 0.01) result.trend_direction = 1;
    else if (slope < -0.01) result.trend_direction = -1;
    else result.trend_direction = 0;

    // Confidence (R-squared)
    double mean_y = sum_y / length;
    double ss_tot = 0.0;
    double ss_res = 0.0;

    for (int i = 0; i < length; i++) {
        double y_pred = slope * i + intercept;
        ss_tot += pow(prices[i] - mean_y, 2);
        ss_res += pow(prices[i] - y_pred, 2);
    }

    if (ss_tot == 0) {
        result.confidence_score = 1.0; // Perfect fit if all values are same
    } else {
        result.confidence_score = 1.0 - (ss_res / ss_tot);
    }
    
    // Clamp confidence
    if (result.confidence_score < 0) result.confidence_score = 0;

    return result;
}
