# Assignment 1 — Campus drinks kiosk
Shivam Bajpai · 075042 · Individual submission

Read RUN_IN_COMPASS.txt. The executable generates all raw records, validates and cleans them, inserts BSON Date values, runs basic queries and the store relationship aggregation, and verifies outputs. Data/ contains matching datasets for inspection. The JS file alone can reproduce this exercise in a connected mongosh.

## Source, scope and generation
Original synthetic teaching data, created for this assignment. No actual business records or customer identifiers. Sixty candidate orders cover September 2026, two per day. Odd order numbers reference Market (M), even numbers reference Campus (K). Every fifth is cancelled, every third is Coffee (INR 50), otherwise Tea (INR 30). Quantity = 1 + order number modulo 4. A duplicate and six other deliberate defects produce 61 raw rows. Findings illustrate the generation rules and cannot justify real staffing decisions.

## Collections and dictionary
|Collection / field|Type|Meaning and domain|
|---|---|---|
|stores._id, name|string|K = Campus, M = Market|
|orders_raw._id|number|Unique source-row number 1–61|
|orders_raw.orderId|string|Business order ID, deliberately repeated once|
|orders._id|string|Unique business order ID O001–O060 after cleaning|
|store|string|Reference to stores._id, required|
|day|raw string / clean BSON date|Local calendar label in September 2026, stored at UTC midnight without time-of-day inference|
|status|string|sold or cancelled|
|item.sku|string|Tea or Coffee|
|item.qty|number|Integer 1–4 drinks|
|item.price|number|INR per drink, exactly 30 or 50 by SKU|

All clean fields are required. The raw duplicate uses a unique source-row _id so MongoDB can retain it for the demonstration. The repeated business key is orderId. Store details are referenced because many orders use one store. Item details are embedded because the line belongs to and is read with its order.

## Cleaning trail
Raw_Validation.json is run on orders_raw. It uses $lookup to check stores, trims and lowercases status, converts quantity and parses dates with invalid dates set to null. The script processes those staged rows in source order, records actions and retains valid documents. The original fields remain unchanged in orders_raw.

61 rows become 56. Fix one status and one numeric string. Remove one repeated business ID, one missing status, one unknown store, one impossible date and one negative quantity. Seven log entries include two corrections and five exclusions. Recheck the clean collection for date type, status, quantity and broken references. All pass. Four-drink orders are valid and remain.

## Queries and verified results
The script creates/inserts collections, counts records, filters sold orders with quantity >=3, projects selected fields, sorts by quantity descending then ID and limits to five. There are 22 matching orders. The largest-order list is a sample, not the full population.

Sales_by_store.json runs on orders. Match sold orders first, join stores using the reference, unwind the single match, multiply quantity by price and group by name. Market has 23 sold orders worth INR 2,440. Campus has 22 worth INR 1,580. The direct control over clean documents confirms 45 sales worth INR 4,020. The other 11 clean orders are cancelled. Clean_Totals includes their potential line value separately; only sold values represent revenue.

## Files and submission
- Main JS — generation, cleaning, import, query commands and checks.
- Data/orders_raw.json and CSV — 61 raw rows. CSV shows a missing status as a blank.
- Data/orders_clean.json — 56 clean documents in Extended JSON, preserving dates.
- Data/stores.json — two reference stores.
- Compass/ — arrays for the Aggregations Text editor. Raw_Validation and Raw_Duplicates use orders_raw. Clean_Orphans, Clean_Totals and Sales_by_store use orders.
- Evidence/ — earlier benchmark results and audit plus the new execution transcript. The new database log uses unique source-row identifiers to preserve raw duplicates.

Submit the executable and required supporting evidence according to faculty's file instructions. The course page also asks for a repository link, README, dictionary, model, cleaning evidence and outputs. No dashboard is required for this individual assignment. Capture your actual Compass execution if screenshots are requested.

AI disclosure — ChatGPT helped generate synthetic data, write and test MongoDB code, prepare documentation and explain results. The student must understand and defend the work.
