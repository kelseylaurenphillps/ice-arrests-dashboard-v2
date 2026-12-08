-- 1) Removal rate by arrest method and final-order status
SELECT apprehension_method_simple AS method,
       final_order_yes_no AS final_order,
       count(*) AS arrests,
       round(100.0 * avg(CASE WHEN departed_date IS NOT NULL THEN 1 ELSE 0 END), 1) AS pct_departed
FROM 'https://huggingface.co/datasets/kelseyphillipss/arrests-latest/resolve/main/arrests-latest.parquet'
WHERE duplicate_drop_row = false
GROUP BY ALL
ORDER BY arrests DESC;

-- 2) Removal rate by month of arrest (to see where recent months drop off)
SELECT strftime(apprehension_date_time, '%Y-%m') AS month,
       count(*) AS arrests,
       round(100.0 * avg(CASE WHEN departed_date IS NOT NULL THEN 1 ELSE 0 END), 1) AS pct_departed
FROM 'https://huggingface.co/datasets/kelseyphillipss/arrests-latest/resolve/main/arrests-latest.parquet'
WHERE duplicate_drop_row = false
GROUP BY ALL
ORDER BY month;
